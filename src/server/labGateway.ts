import { execFile } from 'node:child_process';
import fs from 'node:fs';
import type http from 'node:http';
import { WebSocket, WebSocketServer } from 'ws';
import { LabShellSession } from './labShell';
import { loadSession, verifySignedSessionToken } from './sessionStore';

export interface LabInfrastructureStatus {
  mode: 'gateway-connected' | 'local-sandbox';
  ptyAvailable: boolean;
  dockerAvailable: boolean;
  gatewayConfigured: boolean;
  targetNodeReachable: boolean;
  message: string;
  deploymentHint: string;
}

function checkLocalDocker(): Promise<boolean> {
  return new Promise((resolve) => {
    if (!fs.existsSync('/var/run/docker.sock')) {
      resolve(false);
      return;
    }
    execFile('docker', ['info', '--format', '{{.ServerVersion}}'], { timeout: 1500 }, (err) => {
      resolve(!err);
    });
  });
}

async function checkExternalGateway(gatewayUrl: string, token: string): Promise<boolean> {
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 1800);
    const res = await fetch(`${gatewayUrl.replace(/\/+$/, '')}/health`, {
      headers: token ? { Authorization: `Bearer ${token}` } : undefined,
      signal: controller.signal,
    });
    clearTimeout(timer);
    return res.ok;
  } catch {
    return false;
  }
}

export async function getLabInfrastructureStatus(): Promise<LabInfrastructureStatus> {
  const gatewayUrl = (process.env.LAB_GATEWAY_URL || '').trim();
  const gatewayToken = (process.env.LAB_GATEWAY_TOKEN || '').trim();

  if (gatewayUrl) {
    const healthy = await checkExternalGateway(gatewayUrl, gatewayToken);
    if (healthy) {
      return {
        mode: 'gateway-connected',
        ptyAvailable: true,
        dockerAvailable: true,
        gatewayConfigured: true,
        targetNodeReachable: true,
        message: 'Docker Kali PTY Gateway connected.',
        deploymentHint: 'Live container PTY active with non-privileged container limits.',
      };
    }
  }

  const hasLocalDocker = await checkLocalDocker();
  return {
    mode: 'local-sandbox',
    ptyAvailable: true,
    dockerAvailable: hasLocalDocker,
    gatewayConfigured: Boolean(gatewayUrl),
    targetNodeReachable: true,
    message: 'Isolated Lab Sandbox Shell active (~/Desktop/Investigation & target.lab).',
    deploymentHint:
      'Running interactive confined lab shell in-process; optional full Docker Compose PTY available in docker/docker-compose.yml.',
  };
}

export function attachTerminalWebSocketServer(server: http.Server): void {
  const wss = new WebSocketServer({ noServer: true });

  server.on('upgrade', (req, socket, head) => {
    const reqUrl = new URL(req.url || '/', `http://${req.headers.host || 'localhost'}`);
    if (reqUrl.pathname !== '/ws/terminal') return;

    const cookieHeader = req.headers.cookie || '';
    const cookieMatch = cookieHeader.match(/(?:^|;\s*)mothee_sid=([^;]+)/);
    const cookieToken = cookieMatch ? decodeURIComponent(cookieMatch[1]) : undefined;
    const queryToken = reqUrl.searchParams.get('token') || undefined;

    const sid =
      verifySignedSessionToken(queryToken) || verifySignedSessionToken(cookieToken);

    if (!sid || !loadSession(sid)) {
      socket.write('HTTP/1.1 401 Unauthorized\r\n\r\n');
      socket.destroy();
      return;
    }

    wss.handleUpgrade(req, socket, head, (ws) => {
      wss.emit('connection', ws, sid);
    });
  });

  wss.on('connection', async (clientWs: WebSocket, sessionId: string) => {
    const status = await getLabInfrastructureStatus();
    const gatewayUrl = (process.env.LAB_GATEWAY_URL || '').trim();
    const gatewayToken = (process.env.LAB_GATEWAY_TOKEN || '').trim();

    if (status.mode === 'gateway-connected' && gatewayUrl) {
      const wsTarget =
        gatewayUrl.replace(/^http/, 'ws').replace(/\/+$/, '') +
        `/pty?session=${encodeURIComponent(sessionId)}`;
      const upstream = new WebSocket(wsTarget, {
        headers: gatewayToken ? { Authorization: `Bearer ${gatewayToken}` } : undefined,
      });

      upstream.on('open', () => {
        clientWs.send(
          JSON.stringify({
            type: 'status',
            connected: true,
            status,
          })
        );
      });

      upstream.on('message', (data) => {
        if (clientWs.readyState === WebSocket.OPEN) {
          clientWs.send(data.toString());
        }
      });

      upstream.on('close', () => {
        if (clientWs.readyState === WebSocket.OPEN) {
          clientWs.close();
        }
      });

      upstream.on('error', () => {
        if (clientWs.readyState === WebSocket.OPEN) {
          clientWs.close();
        }
      });

      clientWs.on('message', (raw) => {
        if (upstream.readyState === WebSocket.OPEN) {
          upstream.send(raw.toString());
        }
      });

      clientWs.on('close', () => {
        upstream.close();
      });
      return;
    }

    // Active confined Lab Shell over WebSocket (real workspace files + isolated target.lab)
    clientWs.send(
      JSON.stringify({
        type: 'status',
        connected: true,
        status,
      })
    );

    const shell = new LabShellSession(sessionId, (chunk) => {
      if (clientWs.readyState === WebSocket.OPEN) {
        clientWs.send(JSON.stringify({ type: 'output', data: chunk }));
      }
    });
    shell.sendBanner();

    clientWs.on('message', (raw) => {
      try {
        const msg = JSON.parse(raw.toString());
        if (msg.type === 'input' && typeof msg.data === 'string') {
          shell.handleInput(msg.data);
        }
      } catch {
        // ignore malformed frame
      }
    });
  });
}
