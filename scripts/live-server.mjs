// Static server for dist/ + same-origin GenRank.com API v2 status proxy.
//
//   GENRANK_API_KEY=... node scripts/live-server.mjs        → http://localhost:4174/
//
// GET /api/genrank/status   (server-side call; the API key never reaches the browser)
//   The GenRank.com API sends no CORS headers, so a page cannot call it directly and a key
//   placed in a page would be public (docs: https://www.genrank.com/api/v2/docs.md).
//   This proxy makes the "LIVE API" path of <ApiStatusBadge /> real on a server;
//   on static hosting (GitHub Pages) the endpoint is absent and the badge falls back to
//   the committed /data/genrank-live.json written by scripts/fetch_genrank.mjs.
//
// The proxy makes 1 API call per status request: the orthopedics rankings (limit 3),
// which carries week_start, methodology_version, total and the top 3 in one response.
// It never logs, returns, or stores the key and sends no-store.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const dist = path.join(ROOT, 'dist');
const PORT = Number(process.env.PORT || 4174);
const BASE = process.env.BASE_PATH || '/';
const prefix = BASE.endsWith('/') ? BASE.slice(0, -1) : BASE;
const API = 'https://www.genrank.com/api/v2';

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

function loadSnapshot() {
  try {
    const d = JSON.parse(fs.readFileSync(path.join(ROOT, 'src', 'data', 'app-data.json'), 'utf8'));
    const m = d.meta || {};
    return {
      week_start: m.weekStart,
      methodology: m.methodology,
      orthopedics_total: m.categories?.['services-health-orthopedics']?.totalRanked,
      orthopedics_top3: (d.rankings?.['services-health-orthopedics']?.top || []).slice(0, 3).map((x) => x.name),
    };
  } catch {
    return null;
  }
}
const SNAP = loadSnapshot();
// 같은 키로 여러 방문이 분당 10회 한도를 넘지 않도록 성공 응답을 30초 재사용합니다.
const STATUS_CACHE_MS = 30_000;
let lastStatus = null;
let lastStatusAt = 0;

function kstLabel(d = new Date()) {
  const k = new Date(d.getTime() + 9 * 3600 * 1000);
  const p = (n) => String(n).padStart(2, '0');
  return `${k.getUTCFullYear()}-${p(k.getUTCMonth() + 1)}-${p(k.getUTCDate())} ${p(k.getUTCHours())}:${p(k.getUTCMinutes())} KST`;
}

function sendJSON(res, status, obj) {
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    'Access-Control-Allow-Origin': 'same-origin',
  });
  res.end(JSON.stringify(obj));
}

async function genrankGet(pathname, params) {
  const url = new URL(API + pathname);
  for (const [k, v] of Object.entries(params || {})) url.searchParams.set(k, String(v));
  const t0 = Date.now();
  const key = process.env.GENRANK_API_KEY;
  let r;
  try {
    r = await fetch(url, {
      headers: {
        Authorization: `Bearer ${key}`,
        Accept: 'application/json',
        'User-Agent': 'surgery-next-live-status/2.0 (https://github.com/adeepcloud-svg/surgery-next)',
      },
      signal: AbortSignal.timeout(8000),
    });
  } catch (e) {
    return { ok: false, status: 0, code: 'NETWORK_ERROR', message: `GenRank.com 연결 실패: ${e?.message || e}`, ms: Date.now() - t0 };
  }
  const ms = Date.now() - t0;
  let body = null;
  const text = await r.text();
  try {
    body = text ? JSON.parse(text) : null;
  } catch {
    /* ignore */
  }
  if (!r.ok) {
    return {
      ok: false,
      status: r.status,
      code: body?.code || `HTTP_${r.status}`,
      message: body?.error || `GenRank.com API HTTP ${r.status}`,
      retry_after: r.headers.get('retry-after'),
      ms,
    };
  }
  return { ok: true, status: r.status, data: body, ms };
}

async function liveStatus() {
  if (lastStatus && Date.now() - lastStatusAt < STATUS_CACHE_MS) {
    return { http: 200, body: { ...lastStatus, cached: true, cache_age_ms: Date.now() - lastStatusAt } };
  }
  const checkedAt = new Date();
  const base = { source: 'genrank-api', checked_at: checkedAt.toISOString(), checked_at_label: kstLabel(checkedAt) };
  if (!process.env.GENRANK_API_KEY) {
    return {
      http: 503,
      body: {
        ok: false,
        ...base,
        code: 'NO_KEY',
        message: '서버에 GENRANK_API_KEY가 설정되지 않았습니다. (키는 브라우저로 보내지 않습니다)',
      },
    };
  }
  const ortho = await genrankGet('/categories/services-health-orthopedics/rankings', { language: 'ko', limit: 3 });
  if (!ortho.ok) {
    const failed = ortho;
    return {
      http: failed.status === 429 ? 429 : failed.status === 401 || failed.status === 403 ? failed.status : 502,
      body: {
        ok: false,
        ...base,
        code: failed.code,
        upstream_status: failed.status,
        retry_after: failed.retry_after ?? null,
        message: failed.status === 429
          ? `GenRank.com API 호출 한도(분당 10회)에 걸렸습니다.${failed.retry_after ? ` ${failed.retry_after}초 뒤 다시 시도하세요.` : ' 1분 뒤 다시 시도하세요.'}`
          : failed.message,
      },
    };
  }
  const week = ortho.data?.week_start || null;
  const methodology = ortho.data?.methodology_version || null;
  const total = ortho.data?.total ?? null;
  const top = (ortho.data?.rankings || []).map((x) => ({ rank: x.rank, name: x.name, score: x.score }));
  const differences = [];
  if (SNAP) {
    if (SNAP.week_start !== week) differences.push(`edition ${SNAP.week_start} ≠ ${week}`);
    if (String(SNAP.methodology) !== String(methodology)) differences.push(`methodology ${SNAP.methodology} ≠ ${methodology}`);
    if (SNAP.orthopedics_total !== total) differences.push(`orthopedics.total ${SNAP.orthopedics_total} ≠ ${total}`);
    const liveTop = top.map((x) => x.name);
    if (JSON.stringify(SNAP.orthopedics_top3) !== JSON.stringify(liveTop)) differences.push('orthopedics.top3 differs');
  }
  const okBody = {
    ok: true,
    ...base,
    latency_ms: ortho.ms || 0,
    api_calls: 1,
    cached: false,
    edition: { week_start: week, methodology_version: methodology },
    live: { orthopedics_total: total, top3: top },
    snapshot: {
      week_start: SNAP?.week_start ?? null,
      methodology: SNAP?.methodology ?? null,
      matches: differences.length === 0,
      differences,
    },
  };
  lastStatus = okBody;
  lastStatusAt = Date.now();
  return { http: 200, body: okBody };
}

const server = http.createServer(async (req, res) => {
  try {
    let urlPath = decodeURIComponent(new URL(req.url, 'http://localhost').pathname);
    if (prefix && prefix !== '/') {
      if (urlPath === prefix) {
        res.writeHead(301, { Location: prefix + '/' });
        return res.end();
      }
      if (urlPath.startsWith(prefix + '/')) urlPath = urlPath.slice(prefix.length) || '/';
    }
    if (urlPath === '/api/genrank/status') {
      const out = await liveStatus();
      return sendJSON(res, out.http, out.body);
    }
    if (prefix && prefix !== '/' && !new URL(req.url, 'http://localhost').pathname.startsWith(prefix + '/')) {
      res.writeHead(404, { 'Content-Type': 'text/html; charset=utf-8' });
      return res.end('<h1>404 — not under base path ' + prefix + '/</h1>');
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
    res.writeHead(500, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('server error');
  }
});
server.listen(PORT, () => console.log(`live server at http://localhost:${PORT}${prefix}/ (status proxy: /api/genrank/status)`));
