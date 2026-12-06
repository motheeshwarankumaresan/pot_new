import http from 'node:http';

const PORT = Number(process.env.PORT || 8080);

const server = http.createServer((req, res) => {
  const url = new URL(req.url || '/', `http://${req.headers.host || 'localhost'}`);

  if (url.pathname === '/') {
    res.writeHead(200, {
      'Content-Type': 'text/html; charset=utf-8',
      'X-Powered-By': 'MotheeNode/1.4-staging',
      'X-Lab-Service': 'mothee-staging-archive',
    });
    res.end(`<!doctype html>
<html>
  <head><title>MotheeNode — Staging Archive</title></head>
  <body>
    <h1>MotheeNode Staging Portal</h1>
    <p>Authorized Ethical Training Target — Internal Lab Network Only</p>
    <!-- debug note: staging backup index exposed at /backup/manifest.json -->
  </body>
</html>`);
    return;
  }

  if (url.pathname === '/robots.txt') {
    res.writeHead(200, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('User-agent: *\nDisallow: /backup/\nDisallow: /api/internal/\n');
    return;
  }

  if (url.pathname === '/backup/manifest.json') {
    res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
    res.end(
      JSON.stringify({
        service: 'mothee-staging-archive',
        node: 'target.lab',
        maintainer: 'mothee-guest',
        notice: 'Synced training target running inside isolated Docker network',
      })
    );
    return;
  }

  res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
  res.end('Not Found');
});

server.listen(PORT, '0.0.0.0', () => {
  console.log(`Isolated target container listening on :${PORT}`);
});
