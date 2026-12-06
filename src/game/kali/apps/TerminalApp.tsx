import '@xterm/xterm/css/xterm.css';
import { FitAddon } from '@xterm/addon-fit';
import { Terminal } from '@xterm/xterm';
import { useEffect, useRef, useState } from 'react';
import { RefreshCw, Terminal as TermIcon } from 'lucide-react';
import {
  getStoredSessionToken,
  LabInfrastructureStatus,
} from '../types';

interface TerminalAppProps {
  labStatus: LabInfrastructureStatus | null;
  onRefreshStatus: () => void;
}

export function TerminalApp({ labStatus, onRefreshStatus }: TerminalAppProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const termRef = useRef<Terminal | null>(null);
  const wsConnectedRef = useRef(false);
  const [wsState, setWsState] = useState<'connecting' | 'connected' | 'offline'>(
    'connecting'
  );
  const [statusBanner, setStatusBanner] = useState<string>(
    'Connecting to isolated Kali lab shell...'
  );

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const term = new Terminal({
      cursorBlink: true,
      fontFamily: '"JetBrains Mono", monospace',
      fontSize: 13,
      theme: {
        background: '#090d16',
        foreground: '#e2e8f0',
        cursor: '#38bdf8',
        selectionBackground: '#1e3a5f',
      },
      convertEol: true,
    });
    const fit = new FitAddon();
    term.loadAddon(fit);
    term.open(el);
    try {
      fit.fit();
    } catch {
      // ignore initial layout before paint
    }
    term.focus();
    termRef.current = term;

    const token = getStoredSessionToken();
    const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const wsUrl = `${proto}//${window.location.host}/ws/terminal${
      token ? `?token=${encodeURIComponent(token)}` : ''
    }`;
    const ws = new WebSocket(wsUrl);

    ws.onmessage = (event) => {
      try {
        const msg = JSON.parse(String(event.data));
        if (msg.type === 'status') {
          if (msg.connected) {
            wsConnectedRef.current = true;
            setWsState('connected');
            setStatusBanner(
              msg.status?.mode === 'gateway-connected'
                ? 'Docker Kali PTY Connected'
                : 'Isolated Lab Shell Ready (~/Desktop/Investigation)'
            );
          } else {
            wsConnectedRef.current = false;
            setWsState('offline');
            setStatusBanner(msg.status?.message || 'Shell disconnected');
          }
          return;
        }
        if (msg.type === 'output' && typeof msg.data === 'string') {
          term.write(msg.data);
        }
      } catch {
        term.write(String(event.data));
      }
    };

    ws.onerror = () => {
      wsConnectedRef.current = false;
      setWsState('offline');
      setStatusBanner('Unable to reach /ws/terminal');
    };

    ws.onclose = () => {
      wsConnectedRef.current = false;
      setWsState('offline');
    };

    const dataDisposable = term.onData((data) => {
      if (ws.readyState === WebSocket.OPEN && wsConnectedRef.current) {
        ws.send(JSON.stringify({ type: 'input', data }));
      }
    });

    const observer = new ResizeObserver(() => {
      try {
        fit.fit();
        if (ws.readyState === WebSocket.OPEN && wsConnectedRef.current) {
          ws.send(
            JSON.stringify({
              type: 'resize',
              cols: term.cols,
              rows: term.rows,
            })
          );
        }
      } catch {
        // ignore resize before visible
      }
    });
    observer.observe(el);

    return () => {
      observer.disconnect();
      dataDisposable.dispose();
      ws.close();
      term.dispose();
    };
  }, []);

  const modeLabel =
    labStatus?.mode === 'gateway-connected'
      ? 'Docker PTY Online'
      : 'Lab Shell Ready';

  return (
    <div
      className="flex h-full flex-col bg-[#090d16] text-slate-200"
      onClick={() => termRef.current?.focus()}
    >
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 bg-[#0d1422] px-3 py-2 text-xs">
        <div className="flex items-center gap-2 font-mono">
          <TermIcon
            className={`h-3.5 w-3.5 ${
              wsState === 'connected' ? 'text-emerald-400' : 'text-amber-400'
            }`}
          />
          <span
            className={
              wsState === 'connected' ? 'text-emerald-300' : 'text-amber-300'
            }
          >
            {wsState === 'connected' ? modeLabel : 'Connecting...'}
          </span>
          <span className="hidden text-slate-400 sm:inline">· {statusBanner}</span>
        </div>

        <button
          type="button"
          onClick={onRefreshStatus}
          className="inline-flex cursor-pointer items-center gap-1 rounded border border-slate-700 bg-slate-900 px-2 py-1 font-mono text-[11px] text-slate-300 hover:border-sky-500"
        >
          <RefreshCw className="h-3 w-3" />
          <span>Recheck</span>
        </button>
      </div>

      <div ref={containerRef} className="min-h-0 flex-1 p-2" />
    </div>
  );
}
