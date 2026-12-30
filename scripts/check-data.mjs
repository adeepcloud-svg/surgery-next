#!/usr/bin/env node
// Data integrity checks for 수술 다음 v2.0 (no network, no dependencies).
// Run: npm test
import fs from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
let failures = 0;
let checks = 0;
function ok(cond, msg) {
  checks++;
  if (cond) console.log(`  ✓ ${msg}`);
  else {
    console.error(`  ✗ ${msg}`);
    failures++;
  }
}
function readJSON(p) {
  return JSON.parse(fs.readFileSync(path.join(ROOT, p), 'utf8'));
}
function walk(dir, out = []) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    if (e.name === 'node_modules' || e.name === 'dist' || e.name === 'dist-ssr' || e.name === '.git') continue;
    const p = path.join(dir, e.name);
    if (e.isDirectory()) walk(p, out);
    else out.push(p);
  }
  return out;
}

console.log('\n[1] GenRank snapshot app-data.json');
const app = readJSON('src/data/app-data.json');
ok(app.meta.weekStart === '2026-12-27', `snapshot edition = ${app.meta.weekStart}`);
ok(app.meta.methodology === '7.3', `snapshot methodology = ${app.meta.methodology}`);
ok(app.hook.surgery5.N === 30, `surgery5 answers = ${app.hook.surgery5.N}`);
ok(app.hook.surgery5.namedAnswers === 0, `surgery5 answers naming a rehab facility = ${app.hook.surgery5.namedAnswers}`);
ok(app.regions.length === 72, `regional questions = ${app.regions.length}`);
ok(app.bodyParts.length === 7, `body parts = ${app.bodyParts.length}`);

console.log('\n[2] HIRA public facilities facilities.json');
const fac = readJSON('src/data/facilities.json');
const M = fac.meta;
ok(M.as_of === '2026-09-30', `as_of = ${M.as_of}`);
ok(M.count === 7501 && fac.facilities.length === 7501, `facilities = ${fac.facilities.length}`);
ok(Object.values(M.byLevel).reduce((a, b) => a + b, 0) === 7501, 'byLevel sums to 7501');
ok(Object.values(M.bySido).reduce((a, b) => a + b, 0) === 7501, 'bySido sums to 7501');
ok(M.aiMatched === fac.facilities.filter((f) => f.ai === 1).length, `aiMatched flag count = ${M.aiMatched}`);
ok(fac.appRegions.length === 72 && fac.appRegions.every((r) => r.count > 0), 'all 72 GenRank regions map to ≥1 HIRA facility');
ok(fac.facilities.every((f) => f.n && f.a && f.s && f.g && f.l), 'every facility has name/address/sido/sgg/level');
ok(fac.facilities.every((f) => typeof f.x === 'number' && typeof f.y === 'number'), 'every facility has coordinates');
ok(fac.facilities.every((f) => f.l !== '약국' && !f.l.includes('한의원')), 'no pharmacy / Korean-medicine clinic rows');
ok(!fac.facilities.some((f) => /한방재활/.test(f.n) && f.l === '한의원'), 'no 한의원 rows (western 재활의학과 only)');
const eun = fac.appRegions.find((r) => r.slug === 'seoul-eunpyeong');
ok(eun && eun.count === 83, `은평구 mapped count = ${eun?.count} (expected 83)`);
const one = fac.facilities.find((f) => f.n === '강릉아산병원');
ok(!!one && one.l === '상급종합' && one.t === '033-610-3114', 'spot check 강릉아산병원 matches HIRA row');

console.log('\n[3] GenRank live status (genrank-live.json)');
const live = readJSON('src/data/genrank-live.json');
const livePub = readJSON('public/data/genrank-live.json');
ok(JSON.stringify(live) === JSON.stringify(livePub), 'src and public genrank-live.json are identical');
ok(live.status === 'ok', `status = ${live.status}`);
ok(live.edition?.week_start === app.meta.weekStart, `live edition ${live.edition?.week_start} === snapshot ${app.meta.weekStart}`);
ok(live.snapshot?.matches === true, 'live API response matches committed snapshot');
ok(Array.isArray(live.requests) && live.requests.length === 4 && live.requests.every((r) => r.status === 200), '4 recorded API calls, all HTTP 200');
ok(!!live.fetched_at, `fetched_at = ${live.fetched_at}`);

console.log('\n[4] Secret hygiene');
const files = walk(ROOT).filter((p) => !p.endsWith('package-lock.json'));
const leaked = [];
for (const p of files) {
  if (!/\.(ts|tsx|js|mjs|json|py|md|yml|yaml|css|html)$/.test(p)) continue;
  const t = fs.readFileSync(p, 'utf8');
  if (/grk_[A-Za-z0-9]{8,}/.test(t)) leaked.push(path.relative(ROOT, p));
  if (/Bearer\s+[A-Za-z0-9._-]{20,}/.test(t)) leaked.push(path.relative(ROOT, p));
}
ok(leaked.length === 0, `no API key pattern in repo files ${leaked.length ? JSON.stringify(leaked) : ''}`);
ok(!fs.existsSync('.env') && !fs.existsSync('.env.local'), 'no .env files in repo');

console.log(`\n${checks - failures}/${checks} checks passed`);
if (failures) process.exit(1);
