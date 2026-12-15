/**
 * Production server: Next.js plus the visitor's real IP address.
 * `next start` does not pass the IP on to the API, so the API saw every visitor as one
 * person and they all shared one rate limit.
 * Set BEHIND_PROXY=true when nginx or a load balancer in front already sets X-Forwarded-For.
 */
const http = require('http');
const next = require('next');

const port = Number(process.env.PORT) || 3000;
const behindProxy = process.env.BEHIND_PROXY === 'true';
const app = next({ dev: false, dir: __dirname, port });

app.prepare().then(() => {
  const handle = app.getRequestHandler();
  http
    .createServer((req, res) => {
      if (!behindProxy) req.headers['x-forwarded-for'] = req.socket.remoteAddress;
      handle(req, res);
    })
    .listen(port, () => console.log(`Website ready on http://localhost:${port}`));
});
