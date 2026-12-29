// Tiny static server for dist/ that understands BASE_PATH (e.g. /surgery-next/).
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const dist = path.join(ROOT, 'dist');
const PORT = Number(process.env.PORT || 4173);
const BASE = process.env.BASE_PATH || '/';
const prefix = BASE.endsWith('/') ? BASE.slice(0, -1) : BASE;

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
  '.xml': 'application/xml; charset=utf-8',
  '.txt': 'text/plain; charset=utf-8',
  '.ics': 'text/calendar; charset=utf-8',
};

const server = http.createServer((req, res) => {
  try {
    let urlPath = decodeURIComponent(new URL(req.url, 'http://localhost').pathname);
    if (prefix && prefix !== '/') {
      if (urlPath === prefix) {
        res.writeHead(301, { Location: prefix + '/' });
        return res.end();
      }
      if (!urlPath.startsWith(prefix + '/')) {
        res.writeHead(404, { 'Content-Type': 'text/html; charset=utf-8' });
        return res.end('<h1>404 — not under base path ' + prefix + '/</h1>');
      }
      urlPath = urlPath.slice(prefix.length) || '/';
    }
    let file = path.normalize(path.join(dist, urlPath));
    if (!file.startsWith(dist)) {
      res.writeHead(403);
      return res.end();
    }
    if (fs.existsSync(file) && fs.statSync(file).isDirectory()) file = path.join(file, 'index.html');
    else if (!path.extname(file) && fs.existsSync(file + '/index.html')) file = path.join(file, 'index.html');
    if (!fs.existsSync(file)) {
      const nf = path.join(dist, '404.html');
      res.writeHead(404, { 'Content-Type': 'text/html; charset=utf-8' });
      return res.end(fs.existsSync(nf) ? fs.readFileSync(nf) : 'Not found');
    }
    const ext = path.extname(file);
    res.writeHead(200, { 'Content-Type': MIME[ext] || 'application/octet-stream', 'Cache-Control': 'no-store' });
    fs.createReadStream(file).pipe(res);
  } catch (e) {
    res.writeHead(500);
    res.end(String(e));
  }
});
server.listen(PORT, () => console.log(`serving dist at http://localhost:${PORT}${prefix}/`));
