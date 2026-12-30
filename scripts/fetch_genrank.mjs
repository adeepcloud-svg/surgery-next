#!/usr/bin/env node
/**
 * GenRank.com API v2 fetcher / edition checker for 수술 다음 v2.0.
 *
 * - Uses the official read API: https://www.genrank.com/api/v2 (GET only, language=ko)
 * - Auth: Authorization: Bearer $GENRANK_API_KEY  (never printed, never written to disk)
 * - Limits (docs): 10 req/min · 100 req/day · 1,000 req/month per key (contest: higher)
 * - Calls this script makes: 4 per run
 *     1) GET /runs?language=ko&weeks=2                     → latest completed edition
 *     2) GET /categories/services-health-orthopedics/rankings?language=ko&limit=3
 *     3) GET /categories/services-health-spine/rankings?language=ko&limit=1
 *     4) GET /categories/places-healthcare/rankings?language=ko&limit=1
 * - Compares the live edition with the committed snapshot (src/data/app-data.json).
 * - Writes public/data/genrank-live.json + src/data/genrank-live.json (both committed).
 *   The static site reads this file for its "SNAPSHOT FALLBACK" badge; the optional
 *   live proxy (scripts/live-server.mjs) answers the badge's LIVE API call.
 * - Exit codes: 0 ok · 1 API/network error (data/live/last-error.json written) · 2 no key
 *
 * No response is fabricated: on any failure the previous committed JSON stays in place.
 */
import fs from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const API = 'https://www.genrank.com/api/v2';
const LIVE_OUT = path.join(ROOT, 'public', 'data', 'genrank-live.json');
const SRC_OUT = path.join(ROOT, 'src', 'data', 'genrank-live.json');
const ERR_OUT = path.join(ROOT, 'data', 'live', 'last-error.json');
const APP_DATA = path.join(ROOT, 'src', 'data', 'app-data.json');

const key = process.env.GENRANK_API_KEY;
if (!key) {
  console.error(
    '[fetch_genrank] GENRANK_API_KEY is not set. Nothing fetched, no files changed.\n' +
      '  Set it in the environment (never commit it) or add it as a repository secret named GENRANK_API_KEY.',
  );
  process.exit(2);
}

function kstLabel(d = new Date()) {
  const k = new Date(d.getTime() + 9 * 3600 * 1000);
  const p = (n) => String(n).padStart(2, '0');
  return `${k.getUTCFullYear()}-${p(k.getUTCMonth() + 1)}-${p(k.getUTCDate())} ${p(k.getUTCHours())}:${p(k.getUTCMinutes())} KST`;
}

const requests = [];

class ApiError extends Error {
  constructor(message, info) {
    super(message);
    Object.assign(this, info);
  }
}

async function getJSON(pathname, params) {
  const url = new URL(API + pathname);
  for (const [k, v] of Object.entries(params || {})) url.searchParams.set(k, String(v));
  const t0 = Date.now();
  let res;
  try {
    res = await fetch(url, {
      headers: {
        Authorization: `Bearer ${key}`,
        Accept: 'application/json',
        'User-Agent': 'surgery-next-genrank-refresh/2.0 (https://github.com/adeepcloud-svg/surgery-next)',
      },
    });
  } catch (e) {
    requests.push({ path: pathname, query: params || {}, status: 0, ms: Date.now() - t0, bytes: 0 });
    throw new ApiError(`network error: ${e && e.message ? e.message : String(e)}`, {
      code: 'NETWORK_ERROR',
      http_status: 0,
      path: pathname,
    });
  }
  const text = await res.text();
  const ms = Date.now() - t0;
  requests.push({ path: pathname, query: params || {}, status: res.status, ms, bytes: text.length });
  let data = null;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    /* non-JSON error page */
  }
  if (!res.ok) {
    const code = data && data.code ? data.code : `HTTP_${res.status}`;
    const msg = data && data.error ? data.error : text.slice(0, 200).replace(/\s+/g, ' ');
    const err = new ApiError(`${pathname} → HTTP ${res.status} ${code}: ${msg}`, {
      code,
      http_status: res.status,
      path: pathname,
      retry_after: res.headers.get('retry-after'),
    });
    if (res.status === 429) {
      err.message =
        `${pathname} → HTTP 429 RATE_LIMITED` +
        (err.retry_after ? ` (Retry-After ${err.retry_after}s)` : '') +
        ': 10 requests/min · 100/day limit reached; try again later.';
    } else if (res.status === 401 || res.status === 403) {
      err.message = `${pathname} → HTTP ${res.status} ${code}: API key missing, stopped or forbidden (${msg}).`;
    } else if (res.status === 503) {
      err.message = `${pathname} → HTTP 503 ${code}: GenRank.com is temporarily unavailable (${msg}).`;
    }
    throw err;
  }
  return { data, etag: res.headers.get('etag'), status: res.status, ms };
}

function loadSnapshot() {
  try {
    const d = JSON.parse(fs.readFileSync(APP_DATA, 'utf8'));
    const m = d.meta || {};
    const cats = m.categories || {};
    return {
      week_start: m.weekStart,
      methodology: m.methodology,
      snapshot_updated_at: m.fetchedAt || null,
      orthopedics: {
        total: cats['services-health-orthopedics']?.totalRanked,
        top: (d.rankings?.['services-health-orthopedics']?.top || []).slice(0, 3).map((x) => x.name),
      },
      spine: { total: cats['services-health-spine']?.totalRanked },
      healthcare: { total: cats['places-healthcare']?.totalRanked },
    };
  } catch {
    return null;
  }
}

function writeJSON(file, obj) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, JSON.stringify(obj, null, 1) + '\n', 'utf8');
}

async function main() {
  const startedAt = new Date();
  const runsRes = await getJSON('/runs', { language: 'ko', weeks: 2 });
  const runs = Array.isArray(runsRes.data?.runs) ? runsRes.data.runs : [];
  const completed = runs.filter((r) => r.status === 'completed' && (!r.scope || r.scope === 'national'));
  const latestCompleted = completed.map((r) => r.week_start).sort().pop() || null;
  const latestWeek = runs.map((r) => r.week_start).sort().pop() || null;
  const thisWeekRuns = runs
    .filter((r) => r.week_start === latestWeek)
    .map((r) => ({
      week_start: r.week_start,
      scope: r.scope,
      status: r.status,
      questions_total: r.questions_total,
      questions_completed: r.questions_completed,
      completed_at: r.completed_at,
    }));

  const ortho = await getJSON('/categories/services-health-orthopedics/rankings', { language: 'ko', limit: 3 });
  const spine = await getJSON('/categories/services-health-spine/rankings', { language: 'ko', limit: 1 });
  const hc = await getJSON('/categories/places-healthcare/rankings', { language: 'ko', limit: 1 });

  const pickTop = (r) =>
    (r.data?.rankings || []).map((x) => ({ rank: x.rank, name: x.name, slug: x.slug, score: x.score }));

  const live = {
    orthopedics: {
      week_start: ortho.data?.week_start,
      previous_week: ortho.data?.previous_week,
      methodology_version: ortho.data?.methodology_version,
      total: ortho.data?.total,
      top: pickTop(ortho),
    },
    spine: {
      week_start: spine.data?.week_start,
      methodology_version: spine.data?.methodology_version,
      total: spine.data?.total,
      top: pickTop(spine),
    },
    healthcare: {
      week_start: hc.data?.week_start,
      methodology_version: hc.data?.methodology_version,
      total: hc.data?.total,
      top: pickTop(hc),
    },
  };

  const snap = loadSnapshot();
  const differences = [];
  if (snap) {
    if (snap.week_start !== live.orthopedics.week_start)
      differences.push(`edition: snapshot ${snap.week_start} ≠ live ${live.orthopedics.week_start}`);
    if (String(snap.methodology) !== String(live.orthopedics.methodology_version))
      differences.push(`methodology: snapshot ${snap.methodology} ≠ live ${live.orthopedics.methodology_version}`);
    if (snap.orthopedics.total !== live.orthopedics.total)
      differences.push(`orthopedics.total: snapshot ${snap.orthopedics.total} ≠ live ${live.orthopedics.total}`);
    if (snap.spine.total !== live.spine.total)
      differences.push(`spine.total: snapshot ${snap.spine.total} ≠ live ${live.spine.total}`);
    if (snap.healthcare.total !== live.healthcare.total)
      differences.push(`healthcare.total: snapshot ${snap.healthcare.total} ≠ live ${live.healthcare.total}`);
    const liveTop = live.orthopedics.top.map((x) => x.name);
    if (JSON.stringify(snap.orthopedics.top) !== JSON.stringify(liveTop))
      differences.push(`orthopedics.top3: snapshot [${snap.orthopedics.top.join(', ')}] ≠ live [${liveTop.join(', ')}]`);
  }
  const matches = !!snap && differences.length === 0;
  const newEdition = !!snap && live.orthopedics.week_start !== snap.week_start;

  const generatedAt = ortho.data?.meta?.generated_at || null;
  const out = {
    schema: 'surgery-next/genrank-live@1',
    source: 'GenRank.com API v2',
    endpoint_base: API,
    status: 'ok',
    // TWO DIFFERENT TIMES — never conflate them:
    //   api_status_checked_at_* : when we last called the API to check its status (a status probe)
    //   analyzed_edition        : the edition week the numbers SHOWN ON THIS SITE are analysed from
    //                             (the committed snapshot in src/data/app-data.json)
    api_status_checked_at: startedAt.toISOString(),
    api_status_checked_at_label: kstLabel(startedAt),
    fetched_at: startedAt.toISOString(),
    fetched_at_label: kstLabel(startedAt),
    analyzed_edition: snap
      ? {
          week_start: snap.week_start,
          methodology_version: snap.methodology,
          source: 'src/data/app-data.json 스냅샷 (화면에 표시되는 수치의 측정 주차)',
          snapshot_updated_at: snap.snapshot_updated_at || null,
        }
      : null,
    api_latest_edition: {
      week_start: live.orthopedics.week_start,
      methodology_version: live.orthopedics.methodology_version,
      orthopedics_total: live.orthopedics.total,
    },
    notes:
      'API 상태 확인 시각(api_status_checked_at_label)과 화면에 표시되는 분석 에디션(analyzed_edition.week_start)은 다를 수 있습니다. 새 에디션이 감지되면 new_edition_available=true로 알리고, 스냅샷 전체를 자동 재수집하지는 않습니다(스냅샷 갱신은 수동).',
    server_generated_at: generatedAt,
    edition: {
      week_start: live.orthopedics.week_start,
      previous_week: live.orthopedics.previous_week,
      methodology_version: live.orthopedics.methodology_version,
      latest_run_week: latestWeek,
      latest_completed_week: latestCompleted,
    },
    runs_this_week: thisWeekRuns,
    live,
    snapshot: snap
      ? { week_start: snap.week_start, methodology: snap.methodology, matches, differences }
      : { matches: false, differences: ['src/data/app-data.json not readable'] },
    new_edition_available: newEdition,
    message: newEdition
      ? `새 에디션 ${live.orthopedics.week_start}이(가) GenRank.com에 있습니다. 스냅샷(${snap.week_start}) 갱신이 필요합니다.`
      : matches
        ? `API 최신 에디션(${live.orthopedics.week_start}, 방법론 ${live.orthopedics.methodology_version})이 커밋된 스냅샷과 일치합니다.`
        : 'API 응답과 커밋된 스냅샷 사이에 차이가 있습니다. snapshot.differences를 확인하세요.',
    requests,
    api_calls: requests.length,
    error: null,
  };

  writeJSON(LIVE_OUT, out);
  writeJSON(SRC_OUT, out);
  try {
    fs.rmSync(ERR_OUT, { force: true });
  } catch {
    /* ignore */
  }
  console.log(`[fetch_genrank] ok · edition ${out.edition.week_start} · methodology ${out.edition.methodology_version}`);
  console.log(`[fetch_genrank] ${out.message}`);
  console.log(`[fetch_genrank] wrote ${path.relative(ROOT, LIVE_OUT)} and ${path.relative(ROOT, SRC_OUT)} (${requests.length} API calls)`);
}

main().catch((e) => {
  const errObj = {
    schema: 'surgery-next/genrank-live@1',
    source: 'GenRank.com API v2',
    status: 'error',
    api_status_checked_at: new Date().toISOString(),
    api_status_checked_at_label: kstLabel(new Date()),
    previous_committed_data_kept: true,
    failed_at: new Date().toISOString(),
    failed_at_label: kstLabel(new Date()),
    error: {
      code: e.code || 'UNKNOWN',
      http_status: e.http_status ?? null,
      message: e.message || String(e),
      path: e.path || null,
      retry_after: e.retry_after ?? null,
    },
    requests,
  };
  writeJSON(ERR_OUT, errObj);
  console.error(`[fetch_genrank] FAILED: ${errObj.error.message}`);
  console.error('[fetch_genrank] previous committed genrank-live.json left untouched. Error recorded at data/live/last-error.json');
  process.exit(1);
});
