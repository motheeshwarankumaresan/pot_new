import express from 'express';

export interface TargetInspectionResponse {
  url: string;
  status: number;
  statusText: string;
  headers: Record<string, string>;
  contentType: string;
  body: string;
}

const TARGET_HEADERS: Record<string, string> = {
  Server: 'MotheeNode/1.4-staging',
  'X-Powered-By': 'MotheeNode/1.4-staging',
  'X-Lab-Service': 'mothee-staging-archive',
  'X-Lab-Network': 'lab_internal (172.28.0.20)',
  'Cache-Control': 'no-store',
};

/**
 * Resolves ONLY internal target.lab URLs inside the isolated fictional target module.
 * Never fetches external URLs, preventing SSRF.
 */
export function handleIsolatedTargetQuery(
  rawUrl: string,
  customHeaders: Record<string, string> = {}
): TargetInspectionResponse {
  let parsed: URL;
  try {
    const normalized = rawUrl.startsWith('http')
      ? rawUrl
      : `http://target.lab${rawUrl.startsWith('/') ? '' : '/'}${rawUrl}`;
    parsed = new URL(normalized);
  } catch {
    return {
      url: rawUrl,
      status: 400,
      statusText: 'Bad Request',
      headers: { ...TARGET_HEADERS, 'Content-Type': 'text/plain' },
      contentType: 'text/plain',
      body: 'Invalid internal target URL. Allowed host: target.lab',
    };
  }

  if (parsed.hostname !== 'target.lab' && parsed.hostname !== '172.28.0.20') {
    return {
      url: parsed.toString(),
      status: 403,
      statusText: 'Forbidden — Scope Restricted',
      headers: { ...TARGET_HEADERS, 'Content-Type': 'application/json' },
      contentType: 'application/json',
      body: JSON.stringify(
        {
          error: 'Out-of-scope target blocked',
          allowedHost: 'http://target.lab',
          policy: 'Ethical lab browser permits internal isolated target.lab only.',
        },
        null,
        2
      ),
    };
  }

  const route = parsed.pathname;

  if (route === '/' || route === '/index.html') {
    const html = `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <title>MotheeNode — Staging Archive Portal</title>
</head>
<body>
  <header>
    <h1>MotheeNode Staging Portal</h1>
    <p>Node: 172.28.0.20 · Authorized Training Target Only</p>
  </header>
  <main>
    <p>Status: Online (Isolated Docker Bridge)</p>
    <ul>
      <li><a href="/robots.txt">/robots.txt</a></li>
      <li><a href="/api/health">/api/health</a></li>
    </ul>
  </main>
  <!-- debug note: unlinked staging manifest remains at /backup/manifest.json -->
</body>
</html>`;
    return {
      url: 'http://target.lab/',
      status: 200,
      statusText: 'OK',
      headers: { ...TARGET_HEADERS, 'Content-Type': 'text/html; charset=utf-8' },
      contentType: 'text/html',
      body: html,
    };
  }

  if (route === '/robots.txt') {
    return {
      url: 'http://target.lab/robots.txt',
      status: 200,
      statusText: 'OK',
      headers: { ...TARGET_HEADERS, 'Content-Type': 'text/plain; charset=utf-8' },
      contentType: 'text/plain',
      body: [
        'User-agent: *',
        'Disallow: /backup/',
        'Disallow: /api/internal/',
        '',
      ].join('\n'),
    };
  }

  if (route === '/api/health') {
    return {
      url: 'http://target.lab/api/health',
      status: 200,
      statusText: 'OK',
      headers: { ...TARGET_HEADERS, 'Content-Type': 'application/json; charset=utf-8' },
      contentType: 'application/json',
      body: JSON.stringify(
        {
          status: 'healthy',
          service: 'mothee-staging-archive',
          version: 'MotheeNode/1.4-staging',
          listeningPort: 8080,
          ip: '172.28.0.20',
        },
        null,
        2
      ),
    };
  }

  if (route === '/backup/manifest.json') {
    return {
      url: 'http://target.lab/backup/manifest.json',
      status: 200,
      statusText: 'OK',
      headers: { ...TARGET_HEADERS, 'Content-Type': 'application/json; charset=utf-8' },
      contentType: 'application/json',
      body: JSON.stringify(
        {
          archiveName: 'tiruchengode-staging-backup',
          maintainer: 'mothee-guest',
          diagnosticEndpoint: '/api/internal/preview',
          authNote:
            'Staging filter expects header X-Staging-Role set to auditor (TODO: replace with signed token before production)',
        },
        null,
        2
      ),
    };
  }

  if (route === '/api/internal/preview') {
    const roleHeader = Object.entries(customHeaders).find(
      ([k]) => k.toLowerCase() === 'x-staging-role'
    )?.[1];

    if (!roleHeader || roleHeader.trim().toLowerCase() !== 'auditor') {
      return {
        url: 'http://target.lab/api/internal/preview',
        status: 401,
        statusText: 'Unauthorized',
        headers: { ...TARGET_HEADERS, 'Content-Type': 'application/json; charset=utf-8' },
        contentType: 'application/json',
        body: JSON.stringify(
          {
            error: 'Missing or invalid staging role header',
            requiredHeader: 'X-Staging-Role',
            hint: 'Check /backup/manifest.json for the temporary staging role policy.',
          },
          null,
          2
        ),
      };
    }

    return {
      url: 'http://target.lab/api/internal/preview',
      status: 200,
      statusText: 'OK',
      headers: { ...TARGET_HEADERS, 'Content-Type': 'application/json; charset=utf-8' },
      contentType: 'application/json',
      body: JSON.stringify(
        {
          access: 'granted',
          shellContext: 'mothee-guest@target-node (restricted diagnostic view)',
          sealedArchive: '/var/evidence/identity.tar.enc',
          mirrorStatus:
            'Integrity manifest mirrored locally at ~/Desktop/Investigation/Recovered_Files/node_checksum.sha256',
        },
        null,
        2
      ),
    };
  }

  return {
    url: parsed.toString(),
    status: 404,
    statusText: 'Not Found',
    headers: { ...TARGET_HEADERS, 'Content-Type': 'text/plain; charset=utf-8' },
    contentType: 'text/plain',
    body: `404 Not Found: ${route}`,
  };
}

export function createTargetRouter(): express.Router {
  const router = express.Router();

  router.all('*', (req, res) => {
    const headers: Record<string, string> = {};
    for (const [key, val] of Object.entries(req.headers)) {
      if (typeof val === 'string') headers[key] = val;
    }
    const result = handleIsolatedTargetQuery(`http://target.lab${req.originalUrl.replace(/^\/api\/target/, '') || '/'}`, headers);
    for (const [hk, hv] of Object.entries(result.headers)) {
      res.setHeader(hk, hv);
    }
    res.status(result.status).send(result.body);
  });

  return router;
}
