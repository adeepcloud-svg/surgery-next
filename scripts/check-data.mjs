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

console.log('\n[5] Crossmatch — 69 vs 63 root cause, P0-2 three metrics, HIRA 재활의학과 breakthrough');
const norm = (s) => String(s || '').replace(/\s+/g, '');
const nq = readJSON('data/snapshot/national_questions.json');
const rent = readJSON('data/snapshot/response_entities.json');
const cm = readJSON('src/data/crossmatch.json');
const qidx = readJSON('src/data/questions-index.json');
const buildInfo = readJSON('src/data/build-info.json');

// 5 surgery questions = text includes '수술' and not '비수술' within orthopedics_spine
const surgeryQs = nq.orthopedics_spine.filter((q) => q.text.includes('수술') && !q.text.includes('비수술'));
ok(surgeryQs.length === 5, `surgery questions = ${surgeryQs.length} (expected 5)`);
ok(surgeryQs.reduce((a, q) => a + q.answers, 0) === 30, 'surgery answers = 30');
// A. 재활 관련 표현 언급 — 4-word integrated 25/30, single word '재활' 24/30 (two definitions kept apart)
ok(surgeryQs.reduce((a, q) => a + q.any_term_answers, 0) === 25, 'metric A: surgery rehab-concept answers (4-word integrated) = 25/30');
ok(surgeryQs.reduce((a, q) => a + (q.terms.재활 || 0), 0) === 24, "metric A: surgery '재활' single-word answers = 24/30");
ok(cm.surgery.rehabConceptAnswers === 25 && cm.surgery.rehabWordAnswers === 24, 'crossmatch.surgery keeps both A definitions (25 vs 24)');

// full per-response entity counts (69 / 164) from the committed D0 raw summary
const sNames = new Map();
for (const q of surgeryQs) {
  const rq = rent.questions[q.slug];
  for (const e of rq.entities) sNames.set(e.name, (sNames.get(e.name) || 0) + e.count);
}
const sNormSet = new Set([...sNames.keys()].map(norm));
ok(sNames.size === 69 && sNormSet.size === 69, `surgery unique entity names (full per-response) = ${sNames.size} / ${sNormSet.size} (expected 69)`);
const sMentions = [...sNames.values()].reduce((a, b) => a + b, 0);
ok(sMentions === 164, `surgery entity mentions = ${sMentions} (expected 164)`);
ok(rent.meta.surgery5.distinctEntities === 69 && rent.meta.surgery5.entityMentions === 164, 'response_entities.json meta.surgery5 = 69/164');
ok(cm.surgery.namedEntities === 69 && cm.surgery.namedEntityMentions === 164, 'crossmatch.surgery official = 69/164');
ok(app.hook.surgery5.distinctEntities === 69 && app.hook.surgery5.entityMentions === 164, 'app-data surgery5 = 69/164');
ok(app.hook.wide.distinctEntities === 198 && app.hook.wide.entityMentions === 462, 'app-data wide = 198/462');

// P0-4: 69 vs 63 reconciliation — snapshot entities_this_week is capped at 20 per question
const snapNames = new Map();
for (const q of surgeryQs) for (const e of q.entities_this_week) snapNames.set(e.name, (snapNames.get(e.name) || 0) + e.answers);
ok(snapNames.size === 63 && [...snapNames.values()].reduce((a, b) => a + b, 0) === 156, `snapshot entities_this_week (capped) = ${snapNames.size} names / ${[...snapNames.values()].reduce((a, b) => a + b, 0)} mentions (63/156)`);
const capMissing = [...sNames.keys()].filter((n) => !snapNames.has(n));
ok(capMissing.length === 6 && sMentions - 156 === 8, `69 − 63 = ${capMissing.length} names, 164 − 156 = ${sMentions - 156} mentions`);
ok(cm.snapshotCap.surgery.missingNameCount === 6 && cm.snapshotCap.surgery.missingMentions === 8, 'crossmatch.snapshotCap records missing 6 names / 8 mentions');
const aff = cm.snapshotCap.surgery.affectedQuestion;
ok(aff.slug === 'health-spine-best-general-6' && aff.rawNames === 28 && aff.storedNames === 20 && aff.rawMentions === 41 && aff.storedMentions === 33, 'affected question = health-spine-best-general-6 (raw 28/41 → stored 20/33)');
ok(aff.rawOnlyNames.length === 8 && aff.rawOnlyNames.every((x) => rent.questions[aff.slug].entities.some((e) => e.name === x.name)), 'the 8 raw-only names of the capped question are listed from raw data');
ok(capMissing.includes('가톨릭대학교 은평성모병원'), 'the 21st confirmed match (가톨릭대학교 은평성모병원) comes from the raw-only names — no hospital erased');
// snapshot is a strict subset of the raw entity list for surgery
ok([...snapNames.keys()].every((n) => sNames.has(n)), 'snapshot capped list is a strict subset of full raw entity names (no extra/invented names)');
// wide reconciliation
const wSnap = new Set();
let wSnapMentions = 0;
for (const q of nq.orthopedics_spine) {
  const seen = new Set();
  for (const e of q.entities_this_week) {
    const k = norm(e.name);
    if (seen.has(k)) continue;
    seen.add(k); wSnap.add(k); wSnapMentions += e.answers;
  }
}
ok(wSnap.size === 172 && wSnapMentions === 422, `wide capped snapshot = ${wSnap.size}/${wSnapMentions} (172/422)`);
ok(cm.wide.namedEntities === 198 && cm.wide.namedEntityMentions === 462 && cm.wide.snapshotCapNames === 172 && cm.wide.snapshotCapMentions === 422, 'crossmatch.wide: full 198/462 vs capped 172/422');

// independent HIRA name index
const byName = new Map();
fac.facilities.forEach((f, i) => {
  const k = norm(f.n);
  if (!byName.has(k)) byName.set(k, []);
  byName.get(k).push(i);
});
let single = 0, ambNames = 0, ambCands = 0, nomatch = 0, rehabWord = 0;
for (const n of sNames.keys()) {
  if (n.includes('재활')) rehabWord++;
  const hits = byName.get(norm(n)) || [];
  if (hits.length === 1) single++;
  else if (hits.length > 1) { ambNames++; ambCands += hits.length; }
  else nomatch++;
}
ok(rehabWord === 0 && cm.surgery.namesWithRehabWord === 0, "metric B: surgery entity names containing '재활' = 0 / 69");
ok(single === 21, `metric C: HIRA single-name 재활의학과 matches = ${single} (expected 21)`);
ok(ambNames === 1 && ambCands === 4, `ambiguous homonym names = ${ambNames} with ${ambCands} candidates (expected 우리들병원 4)`);
ok(nomatch === 47, `no-name-match = ${nomatch} (expected 47)`);
ok(single + ambNames + nomatch === 69, 'single (21) + ambiguous name (1) + no-match (47) = 69');
ok(cm.surgery.matchedSingle === 21 && cm.surgery.ambiguousNameCount === 1 && cm.surgery.noNameMatch === 47, 'crossmatch.surgery breakdown matches independent recount');
ok(cm.surgery.matchedFacilities.length === 21 && cm.surgery.matchedFacilities.every((f) => fac.facilities.some((x) => norm(x.n) === norm(f.name) && x.s === f.s && x.g === f.g)), '21 confirmed matches all exist in facilities.json with same sido/sigungu');
ok(cm.surgery.matchedFacilities.every((f) => !f.name.includes('재활')), 'none of the 21 matched facility names contains 재활');
ok(cm.surgery.matchedFacilities.some((f) => f.name === '가톨릭대학교 은평성모병원'), '가톨릭대학교 은평성모병원 (raw-only, 21st) is in the confirmed list');
ok(cm.surgery.ambiguousNames[0].aiName === '우리들병원' && cm.surgery.ambiguousNames[0].candidates.length === 4, 'ambiguous name = 우리들병원 with 4 HIRA candidates');
// P0-3 five-way classification for the 69 surgery entities: zero auto-confirmation (no region context in national questions)
const sc = cm.surgery.classification;
ok(sc.identified === 0 && sc.singleCandidate === 21 && sc.ambiguous === 1 && sc.noMatch === 47 && sc.insufficient === 0, 'surgery 69 classification: 0 identified / 21 single candidate / 1 ambiguous / 47 no-match / 0 insufficient');
ok(sc.identified + sc.singleCandidate + sc.ambiguous + sc.noMatch + sc.insufficient === 69, 'surgery classification sums to 69');
ok(cm.surgery.perQuestion.length === 5, 'per-question crossmatch has 5 entries');
const pqSum = cm.surgery.perQuestion.reduce((a, x) => a + x.names, 0);
ok(cm.surgery.perQuestion.every((x) => x.names === x.confirmed.length + x.ambiguous.length + x.noMatch && x.names === rent.questions[x.slug].distinctEntities), 'every per-question crossmatch accounts for all its entities (full raw counts)');
ok(pqSum >= 69, `per-question entity counts (name×question pairs, duplicates across questions expected) = ${pqSum}`);

console.log('\n[6] AI record 94-row 5-way classification & 27-row homonym inspection (zero silent collisions)');
const aiSrc = new Map();
const addSrc = (n, s) => {
  if (!n) return;
  const k = norm(n);
  if (!aiSrc.has(k)) aiSrc.set(k, []);
  aiSrc.get(k).push(s);
};
for (const r of app.regions) for (const n of r.namedRehab || []) addSrc(n, ['region', r.slug]);
for (const b of app.bodyParts) for (const q of b.questions) {
  for (const n of q.namedRehab || []) addSrc(n, ['body', q.slug]);
  for (const e of q.topEntities || []) if (String(e.name).includes('재활')) addSrc(e.name, ['bodyTop', q.slug]);
}
for (const [k, rk] of Object.entries(app.rankings)) for (const e of rk.rehab || []) addSrc(e.name, ['rank', k]);
let matchedNames = 0, rowsBefore = 0, homNamesBefore = 0, homRowsBefore = 0;
for (const k of aiSrc.keys()) {
  const hits = byName.get(k);
  if (!hits) continue;
  matchedNames++; rowsBefore += hits.length;
  if (hits.length > 1) { homNamesBefore++; homRowsBefore += hits.length; }
}
ok(matchedNames === 75, `AI record matched names = ${matchedNames} (expected 75)`);
ok(rowsBefore === 94, `AI record name-match rows before = ${rowsBefore} (expected 94)`);
ok(homNamesBefore === 8 && homRowsBefore === 27, `homonym names/rows before = ${homNamesBefore}/${homRowsBefore} (expected 8/27)`);
ok(cm.aiRecords.rowsBefore === 94 && cm.aiRecords.homonymNamesBefore === 8 && cm.aiRecords.homonymRowsBefore === 27, 'crossmatch.aiRecords records 94 / 8 / 27');

const cls = cm.aiRecords.classification;
ok(cls.identified === 63 && cls.singleCandidate === 10 && cls.ambiguous === 4 && cls.noMatch === 16 && cls.insufficient === 1, 'AI record 94-row classification: 63 identified / 10 single / 4 ambiguous / 16 no-match / 1 insufficient');
ok(cls.identified + cls.singleCandidate + cls.ambiguous + cls.noMatch + cls.insufficient === 94, 'AI record classification sums to 94');
const ht = cm.aiRecords.homonymTable;
ok(ht.length === 27, `27-row homonym inspection table rows = ${ht.length}`);
const htCount = (res) => ht.filter((r) => r.result === res).length;
ok(htCount('기관 식별 확인') === 7 && htCount('동명 복수 후보') === 4 && htCount('일치 없음(지역 불일치 제외)') === 16, 'homonym table: 7 식별 확인 / 4 동명 복수 후보 / 16 지역 불일치 제외');
ok(ht.filter((r) => r.result === '기관 식별 확인').every((r) => r.ai === 1), 'homonym table: identified rows flagged ai=1');
ok(ht.filter((r) => r.result === '동명 복수 후보').every((r) => r.ai === 2 && (r.regionContext || []).length === 0), 'homonym table: ambiguous rows flagged ai=2 and have no region context (never auto-confirmed)');
ok(ht.filter((r) => r.result.startsWith('일치 없음')).every((r) => r.ai === 0), 'homonym table: region-mismatch rows excluded (ai=0)');
ok(cm.aiRecords.insufficient.length === 1 && cm.aiRecords.insufficient[0].name === '온트재활의학과의원', 'insufficient (데이터 부족) = 온트재활의학과의원 (region conflict)');

const flagged = fac.facilities.filter((f) => f.ai >= 1);
const idRows = flagged.filter((f) => f.ai === 1 && f.air === 'identified');
const singleRows = flagged.filter((f) => f.ai === 1 && f.air === 'single');
const ambRows = flagged.filter((f) => f.ai === 2);
const insRows = flagged.filter((f) => f.ai === 3);
ok(idRows.length === 63 && singleRows.length === 10 && ambRows.length === 4 && insRows.length === 1, `facilities flags: identified ${idRows.length}(63) · single ${singleRows.length}(10) · ambiguous ${ambRows.length}(4) · insufficient ${insRows.length}(1)`);
ok(flagged.length === 78, `flagged rows (ai>=1) = ${flagged.length} (78)`);
ok(M.aiMatched === 73 && M.aiIdentified === 63 && M.aiSingleCandidate === 10 && M.aiAmbiguousRows === 4 && M.aiInsufficientRows === 1 && M.aiBeforeRows === 94 && M.aiHomonymRowsBefore === 27, 'facilities.meta AI fields match (73 / 63 / 10 / 4 / 1 / 94 / 27)');
ok(flagged.every((f) => aiSrc.has(norm(f.n))), 'every flagged row name exists in GenRank stored data');
// ZERO SILENT HOMONYM COLLISIONS: a name with >1 HIRA facility may never have >1 ai>=1 row;
// any identified row in a homonym group must be air=identified with a region source; otherwise ai=2/3 only.
let collisions = 0;
for (const [k, idxs] of byName.entries()) {
  if (idxs.length <= 1) continue;
  if (!aiSrc.has(k)) continue;
  const cons = idxs.filter((i) => fac.facilities[i].ai === 1);
  if (cons.length > 1) collisions++; // more than one CONFIRMED/候选 row with the same homonym name
  if (cons.length === 1 && fac.facilities[cons[0]].air !== 'identified') collisions++; // homonym without region confirmation = silent collision
  if (idxs.some((i) => fac.facilities[i].ai === 1 && fac.facilities[i].air !== 'identified')) collisions++;
  const flaggedRows2 = idxs.filter((i) => fac.facilities[i].ai >= 1);
  if (flaggedRows2.length === 0) collisions++; // a homonym group cannot disappear silently: either 1 identified or ambiguous/insufficient tags
}
ok(collisions === 0, `zero silent homonym collisions (auto-confirmed homonyms without region/address = 0) [${collisions}]`);
ok(idRows.filter((f) => aiSrc.get(norm(f.n)).some((s) => s[0] === 'region')).length === 63, 'all 63 identified rows carry a GenRank region source (56 single-name region-consistent + 7 homonym-resolved)');
ok(singleRows.every((f) => !aiSrc.get(norm(f.n)).some((s) => s[0] === 'region')), 'all 10 single-candidate rows have no region source');
ok(ambRows.every((f) => f.n === '서울본재활의학과의원' && f.air === 'homonym'), 'ambiguous rows are 서울본재활의학과의원 ×4, air=homonym');
ok(insRows.every((f) => f.n === '온트재활의학과의원' && f.air === 'insufficient'), 'insufficient row is 온트재활의학과의원, air=insufficient');
ok(fac.facilities.every((f) => f.ai === 0 || f.ai === 1 || f.ai === 2 || f.ai === 3), 'ai flag only 0/1/2/3');

console.log('\n[7] Per-question routes, Discovery #1 explorer, OG images, build info, P0-1 live status');
ok(qidx.meta.count === 31 && qidx.questions.length === 31, `question index count = ${qidx.questions.length} (expected 31)`);
ok(new Set(qidx.questions.map((q) => q.slug)).size === 31, 'question slugs are unique');
ok(qidx.questions.every((q) => /^[a-z0-9-]+$/.test(q.slug)), 'all question slugs are URL-safe');
ok(qidx.questions.every((q) => q.slug && q.text && typeof q.answers === 'number' && typeof q.any === 'number' && typeof q.named === 'number'), 'every question has slug/text/answers/any/named');
ok(qidx.questions.every((q) => Array.isArray(q.entities) && q.entities.every((e) => typeof e.mentions === 'number' && e.name)), 'every question has full entity list with mentions');
const qSurg = qidx.questions.filter((q) => q.isSurgery);
ok(qSurg.length === 5, `surgery question pages = ${qSurg.length} (expected 5)`);
ok(qSurg.every((q) => q.crossmatch && Array.isArray(q.crossmatch.explorer) && q.crossmatch.explorer.length === q.entityDistinct), 'every surgery question has a per-entity explorer covering all its entities (Discovery #1)');
ok(qSurg.every((q) => q.crossmatch.explorer.every((r) => typeof r.hasRehabWord === 'boolean' && ['단일 명칭 후보', '동명 복수 후보', '일치 없음'].includes(r.result) && typeof r.check === 'string' && r.check.length > 5)), 'explorer rows carry: 이름 재활 여부 → 심평원 대조 결과 → 사용자 확인 필요 사항');
ok(qSurg.every((q) => q.crossmatch.explorer.every((r) => r.hasRehabWord === false)), 'explorer: zero surgery entities with 재활 in the name');
ok(qSurg.reduce((a, q) => a + q.crossmatch.explorer.filter((r) => r.result === '단일 명칭 후보').length, 0) >= 21, 'explorer shows 재활의학과 single-name candidates across surgery questions');
ok(qidx.questions.some((q) => q.slug === 'healthcare-best-rehab') && qidx.questions.some((q) => q.slug === 'fitness-pt-best-rehabilitation-2'), 'rehab-specific question pages exist');

function pngSize(p) {
  const b = fs.readFileSync(p);
  if (b.length < 24 || b.toString('ascii', 1, 4) !== 'PNG') return null;
  return { w: b.readUInt32BE(16), h: b.readUInt32BE(20) };
}
const ogExpected = [
  'public/og/home.png', 'public/og/facilities.png', 'public/og/evidence.png', 'public/og/regions.png',
  ...app.bodyParts.map((b) => `public/og/body-${b.id}.png`),
  ...qidx.questions.map((q) => `public/og/q-${q.slug}.png`),
];
const ogMissing = ogExpected.filter((p) => !fs.existsSync(path.join(ROOT, p)));
ok(ogMissing.length === 0, `all ${ogExpected.length} OG image files exist ${ogMissing.slice(0, 3).join(',')}`);
ok(ogExpected.every((p) => { const s = pngSize(path.join(ROOT, p)); return s && s.w === 1200 && s.h === 630; }), 'every OG image is a real 1200×630 PNG');

// P0-1: API status check time vs analyzed edition week are separate fields
ok(!!live.api_status_checked_at_label && !!live.analyzed_edition?.week_start && !!live.api_latest_edition?.week_start, 'genrank-live: api_status_checked_at_label, analyzed_edition.week_start, api_latest_edition.week_start present');
ok(live.analyzed_edition.week_start === live.snapshot.week_start, 'genrank-live: analyzed_edition.week_start equals snapshot week (the week of the numbers on the site)');
ok(live.analyzed_edition.week_start === app.meta.weekStart, 'genrank-live: analyzed_edition === app-data weekStart');
ok(live.notes && live.notes.includes('다를 수 있습니다'), 'genrank-live: notes explicitly separate API status check time from analyzed edition');
ok(livePub.api_status_checked_at_label === live.api_status_checked_at_label && livePub.analyzed_edition?.week_start === live.analyzed_edition.week_start, 'public and src genrank-live carry the same P0-1 fields');

// P0-5: build version & commit SHA
ok(/^\d+\.\d+\.\d+$/.test(buildInfo.version) && /^[0-9a-f]{7,40}$/.test(buildInfo.sha), `build-info: v${buildInfo.version} · ${buildInfo.shortSha}`);

// if dist exists (after npm run build), verify prerendered routes + per-page og:image wiring
if (fs.existsSync(path.join(ROOT, 'dist'))) {
  const distQ = path.join(ROOT, 'dist', 'q');
  const qDirs = fs.existsSync(distQ) ? fs.readdirSync(distQ).filter((d) => fs.existsSync(path.join(distQ, d, 'index.html'))) : [];
  ok(qDirs.length === 31, `dist /q/<slug>/ pages = ${qDirs.length} (expected 31)`);
  const homeHtml = fs.readFileSync(path.join(ROOT, 'dist', 'index.html'), 'utf8');
  ok(homeHtml.includes('og:image" content="https://adeepcloud-svg.github.io/surgery-next/og/home.png"'), 'dist home og:image → /og/home.png');
  ok(homeHtml.includes(buildInfo.shortSha), 'dist home footer shows build commit SHA');
  ok(homeHtml.includes('세 지표의 분모는 서로 다릅니다'), 'dist home shows three-metric denominators block');
  ok(fs.readFileSync(path.join(ROOT, 'dist', 'facilities', 'index.html'), 'utf8').includes('/og/facilities.png'), 'dist /facilities/ og:image → /og/facilities.png');
  const evHtml = fs.readFileSync(path.join(ROOT, 'dist', 'evidence', 'index.html'), 'utf8');
  ok(evHtml.includes('/og/evidence.png'), 'dist /evidence/ og:image → /og/evidence.png');
  ok(evHtml.includes('69 vs 63'), 'dist evidence explains 69 vs 63 root cause');
  ok(evHtml.includes('동명 기관 27행 전수 점검표'), 'dist evidence renders the 27-row homonym inspection table');
  ok((evHtml.match(/동명 복수 후보\(주소 확인 필요\)/g) || []).length >= 1, 'dist evidence mentions 복수 후보(주소 확인 필요)');
  ok(evHtml.includes('미측정'), 'dist evidence marks Discovery #2 as 미측정 (no synthetic data)');
  const qSample = fs.readFileSync(path.join(distQ, 'health-spine-best-general', 'index.html'), 'utf8');
  ok(qSample.includes('/og/q-health-spine-best-general.png'), 'dist /q/health-spine-best-general/ wires its own og:image');
  ok(qSample.includes('‘재활’ 이름은 0곳'), 'surgery question page includes the reversal copy (0곳 이름 → N곳 재활의학과)');
  ok(qSample.includes('이 질문의 AI 언급 기관') && qSample.includes('사용자 확인 필요 사항'), 'surgery question page renders Discovery #1 interactive explorer (SSR rows included)');
  ok(qSample.includes(buildInfo.shortSha), 'dist question page footer shows build commit SHA');
  const sitemap = fs.readFileSync(path.join(ROOT, 'dist', 'sitemap.xml'), 'utf8');
  const qUrls = (sitemap.match(/\/q\/[a-z0-9-]+\//g) || []).length;
  ok(qUrls === 31, `sitemap /q/ URLs = ${qUrls} (expected 31)`);
  ok(fs.existsSync(path.join(ROOT, 'dist', 'og', 'q-health-spine-best-general.png')), 'dist/og/question OG image copied by build');
  const allOg = fs.readdirSync(path.join(ROOT, 'dist', 'og')).filter((f) => f.endsWith('.png')).length;
  ok(allOg === 42, `dist/og PNG count = ${allOg} (expected 42)`);
  ok(evHtml.includes(buildInfo.shortSha), 'dist evidence footer shows build commit SHA');
} else {
  console.log('  (dist/ not built yet — route/og wiring checks run after `npm run build`)');
}

console.log('\n[8] Secret hygiene');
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
