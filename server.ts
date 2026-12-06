import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import express from 'express';
import { createServer as createViteServer } from 'vite';
import {
  attachTerminalWebSocketServer,
  getLabInfrastructureStatus,
} from './src/server/labGateway';
import {
  createSession,
  getPublicSessionSnapshot,
  listWorkspaceDirectory,
  loadSession,
  readWorkspaceFile,
  redeemTaskUnlockKeyword,
  signSessionId,
  submitTaskEvidenceForSession,
  updateSessionNotes,
  verifySignedSessionToken,
  writeWorkspaceFile,
} from './src/server/sessionStore';
import { createTargetRouter, handleIsolatedTargetQuery } from './src/server/targetApp';
import { getPublicTaskCatalog } from './src/server/tasks';

const PORT = Number(process.env.PORT || 3000);
const IS_PROD = process.env.NODE_ENV === 'production';

function parseCookies(header: string | undefined): Record<string, string> {
  const out: Record<string, string> = {};
  if (!header) return out;
  for (const part of header.split(';')) {
    const idx = part.indexOf('=');
    if (idx === -1) continue;
    const k = part.slice(0, idx).trim();
    const v = part.slice(idx + 1).trim();
    out[k] = decodeURIComponent(v);
  }
  return out;
}

function getRequestSession(req: express.Request) {
  const auth = req.headers.authorization;
  const bearer = auth && auth.startsWith('Bearer ') ? auth.slice(7).trim() : undefined;
  const cookies = parseCookies(req.headers.cookie);
  const token = bearer || cookies.mothee_sid;
  const sid = verifySignedSessionToken(token);
  if (!sid) return null;
  return loadSession(sid);
}

function setSessionCookie(
  req: express.Request,
  res: express.Response,
  signedToken: string
): void {
  const isSecure =
    req.secure || req.headers['x-forwarded-proto'] === 'https';
  const attrs = [
    `mothee_sid=${encodeURIComponent(signedToken)}`,
    'Path=/',
    'HttpOnly',
    'Max-Age=604800',
    isSecure ? 'SameSite=None; Secure; Partitioned' : 'SameSite=Lax',
  ];
  res.setHeader('Set-Cookie', attrs.join('; '));
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '128kb' }));

  // Isolated fictional target routes (strictly confined to training endpoints)
  app.use('/api/target', createTargetRouter());

  // Anonymous session bootstrap & restore
  app.post('/api/game/session', (req, res) => {
    let session = getRequestSession(req);
    if (!session) {
      session = createSession();
    }
    const token = signSessionId(session.id);
    setSessionCookie(req, res, token);
    res.json({
      token,
      session: getPublicSessionSnapshot(session),
      tasks: getPublicTaskCatalog(),
    });
  });

  app.get('/api/game/session', (req, res) => {
    let session = getRequestSession(req);
    if (!session) {
      session = createSession();
    }
    const token = signSessionId(session.id);
    setSessionCookie(req, res, token);
    res.json({
      token,
      session: getPublicSessionSnapshot(session),
      tasks: getPublicTaskCatalog(),
    });
  });

  // Require valid anonymous session for all workspace/mission APIs
  const requireSession: express.RequestHandler = (req, res, next) => {
    const session = getRequestSession(req);
    if (!session) {
      res.status(401).json({ error: 'Active investigation session required.' });
      return;
    }
    (req as express.Request & { gameSession: typeof session }).gameSession = session;
    next();
  };

  app.get('/api/lab/status', requireSession, async (_req, res) => {
    const status = await getLabInfrastructureStatus();
    res.json(status);
  });

  // Workspace File Manager & Text Editor API (strictly path-confined per session)
  app.get('/api/game/fs/list', requireSession, (req, res) => {
    try {
      const session = (req as express.Request & { gameSession: NonNullable<ReturnType<typeof getRequestSession>> }).gameSession;
      const relPath = typeof req.query.path === 'string' ? req.query.path : '';
      const hidden = req.query.hidden === 'true';
      const entries = listWorkspaceDirectory(session.id, relPath, hidden);
      res.json({ path: relPath, entries });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Unable to list directory' });
    }
  });

  app.get('/api/game/fs/read', requireSession, (req, res) => {
    try {
      const session = (req as express.Request & { gameSession: NonNullable<ReturnType<typeof getRequestSession>> }).gameSession;
      const relPath = typeof req.query.path === 'string' ? req.query.path : '';
      const file = readWorkspaceFile(session.id, relPath);
      res.json(file);
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Unable to read file' });
    }
  });

  app.post('/api/game/fs/write', requireSession, (req, res) => {
    try {
      const session = (req as express.Request & { gameSession: NonNullable<ReturnType<typeof getRequestSession>> }).gameSession;
      const { path: relPath, content } = req.body ?? {};
      if (typeof relPath !== 'string' || typeof content !== 'string') {
        res.status(400).json({ error: 'path and content are required strings' });
        return;
      }
      const saved = writeWorkspaceFile(session.id, relPath, content);
      res.json(saved);
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Unable to save file' });
    }
  });

  // Investigation Notes
  app.put('/api/game/notes', requireSession, (req, res) => {
    const session = (req as express.Request & { gameSession: NonNullable<ReturnType<typeof getRequestSession>> }).gameSession;
    const notes = updateSessionNotes(session, req.body ?? {});
    res.json({ notes });
  });

  // Isolated Browser proxy (confines URL to target.lab only — blocks SSRF)
  app.post('/api/game/browser/fetch', requireSession, (req, res) => {
    const { url, headers } = req.body ?? {};
    if (typeof url !== 'string' || !url.trim()) {
      res.status(400).json({ error: 'URL is required' });
      return;
    }
    const cleanHeaders: Record<string, string> = {};
    if (headers && typeof headers === 'object') {
      for (const [k, v] of Object.entries(headers as Record<string, unknown>)) {
        if (typeof v === 'string' && k.length <= 64 && v.length <= 256) {
          cleanHeaders[k] = v;
        }
      }
    }
    const result = handleIsolatedTargetQuery(url.trim(), cleanHeaders);
    res.json(result);
  });

  // Task verification & single-use hashed keyword redemption
  app.post('/api/game/tasks/:taskNumber/verify', requireSession, (req, res) => {
    const session = (req as express.Request & { gameSession: NonNullable<ReturnType<typeof getRequestSession>> }).gameSession;
    const taskNumber = Number(req.params.taskNumber);
    const evidence = typeof req.body?.evidence === 'string' ? req.body.evidence : '';
    const result = submitTaskEvidenceForSession(session, taskNumber, evidence);
    res.status(result.ok ? 200 : 400).json(result);
  });

  app.post('/api/game/tasks/:taskNumber/unlock', requireSession, (req, res) => {
    const session = (req as express.Request & { gameSession: NonNullable<ReturnType<typeof getRequestSession>> }).gameSession;
    const taskNumber = Number(req.params.taskNumber);
    const keyword = typeof req.body?.keyword === 'string' ? req.body.keyword : '';
    const result = redeemTaskUnlockKeyword(session, taskNumber, keyword);
    res.status(result.ok ? 200 : 400).json(result);
  });

  // Backend-gated Resume PDF endpoint (requires verified Task 10 completion)
  app.get('/api/game/resume', requireSession, (req, res) => {
    const session = (req as express.Request & { gameSession: NonNullable<ReturnType<typeof getRequestSession>> }).gameSession;
    if (!session.finalFlagVerified || session.completedTasks.length < 10) {
      res.status(403).json({
        error: 'Resume locked. Complete all 10 tasks and verify the Final Flag first.',
      });
      return;
    }
    const pdfPath = path.resolve(
      process.cwd(),
      'public',
      'assets',
      'aistudio',
      'Motheeshwaran_04adab20.pdf'
    );
    if (!fs.existsSync(pdfPath)) {
      res.status(404).json({
        error: 'Approved Resume PDF file is missing on server.',
      });
      return;
    }
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader(
      'Content-Disposition',
      `${req.query.download === '1' ? 'attachment' : 'inline'}; filename="Motheeshwaran_Kumaresan_Resume.pdf"`
    );
    fs.createReadStream(pdfPath).pipe(res);
  });

  if (!IS_PROD) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.resolve(distDir, 'index.html'));
    });
  }

  const server = http.createServer(app);
  attachTerminalWebSocketServer(server);

  server.listen(PORT, '0.0.0.0', () => {
    console.log(`Motheeshwaran | Pentester's Room server listening on :${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Fatal server startup error:', err);
  process.exit(1);
});
