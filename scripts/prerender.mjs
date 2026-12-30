// Static pre-render: writes real HTML files for every route into dist/.
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const ROOT = process.cwd();
const BASE = process.env.BASE_PATH || '/';
const SITE = (process.env.SITE_URL || 'https://adeepcloud-svg.github.io/surgery-next/').replace(/\/+$/, '');
const dist = path.join(ROOT, 'dist');
const template = fs.readFileSync(path.join(dist, 'index.html'), 'utf8');
const { render } = await import(pathToFileURL(path.join(ROOT, 'dist-ssr', 'entry-server.js')).href);
const data = JSON.parse(fs.readFileSync(path.join(ROOT, 'src/data/app-data.json'), 'utf8'));
const fac = JSON.parse(fs.readFileSync(path.join(ROOT, 'src/data/facilities.json'), 'utf8'));
const FM = fac.meta;
const cm = JSON.parse(fs.readFileSync(path.join(ROOT, 'src/data/crossmatch.json'), 'utf8'));
const qidx = JSON.parse(fs.readFileSync(path.join(ROOT, 'src/data/questions-index.json'), 'utf8'));
const CMS = cm.surgery;

const META = data.meta;
const HOOK = data.hook;
const s5 = HOOK.surgery5;
const wd = HOOK.wide;
const pct = (a, b) => {
  const v = Math.round((a / b) * 1000) / 10;
  return `${Number.isInteger(v) ? v : v.toFixed(1)}%`;
};

const esc = (s) =>
  String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

const routes = [];

routes.push({
  route: '/',
  title: `수술 다음 — AI는 ‘재활’이라는 이름의 시설을 0곳 댔다. 심평원 등재 기관명 단일 일치 후보 ${CMS.matchedSingle}개 | GenRank ${META.weekStart}`,
  description: `수술 질문 5개에 대한 AI 6곳의 답 ${s5.N}편 중 ${s5.any}편(${pct(s5.any, s5.N)})이 재활을 말했지만 답변 본문에 재활 시설 이름이 나온 답은 ${s5.namedAnswers}편. AI가 이름을 부른 고유 엔티티 ${s5.distinctEntities}개 중 ‘재활’ 이름은 0곳 — 그러나 심평원 공공데이터(재활의학과 ${FM.count.toLocaleString('ko-KR')}곳)와 공백 제거 이름을 대조하니 단일 명칭 후보 ${CMS.matchedSingle}개가 나왔다(단일 명칭 일치 · 동명 복수 후보 ${CMS.ambiguousNameCount}개 · 명칭 불일치 ${CMS.noNameMatch}개). 질문별 근거 페이지 31개, 지역 재활 기관 찾기, 수술 후 4주/8주/12주 일정. 출처: GenRank.com (측정 주 ${META.weekStart}, 방법론 ${META.methodology}) · 건강보험심사평가원.`,
  image: '/og/home.png',
  extra: { 'article:modified_time': `${META.weekStart}T00:00:00+09:00` },
});

routes.push({
  route: '/evidence/',
  title: `근거와 방법론 — ‘재활’ 이름 0곳 vs 심평원 등재 기관명 단일 일치 후보 ${CMS.matchedSingle}개 · AI 15질문 90답의 재활 공백 | 수술 다음`,
  description: `정형외과·척추 활성 질문 15개 × AI 6곳 = 90편. ${wd.any}편(${pct(wd.any, wd.N)})이 재활을 말했고 답변 본문에 재활 시설 이름이 나온 답은 ${wd.named}편. 반전 검증: 수술 질문 5개의 고유 엔티티 ${CMS.namedEntities}개(언급 ${CMS.namedEntityMentions}회 · 공백 제거 기준) 중 이름에 ‘재활’ 0곳, 심평원 ‘재활의학과’ 등재 단일 명칭 후보 ${CMS.matchedSingle}곳 · 동명 복수 후보 ${CMS.ambiguousNameCount}개 · 일치 없음 ${CMS.noNameMatch}개. AI 기록 이름 일치 94행 5분류: 기관명·지역 일치 ${cm.aiRecords.classification.identified} · 단일 명칭 후보 ${cm.aiRecords.classification.singleCandidate} · 동명 복수 후보 ${cm.aiRecords.classification.ambiguous} · 일치 없음 ${cm.aiRecords.classification.noMatch} · 데이터 부족 ${cm.aiRecords.classification.insufficient}. 69 vs 63 차이는 질문당 상위 20개 상한 때문임을 원본 raw로 확인. 출처: GenRank.com · 건강보험심사평가원.`,
  image: '/og/evidence.png',
});

routes.push({route: "/plan/", title: "내 퇴원 준비표 — 수술 다음", description: "수술 부위와 퇴원일을 선택하고 지역별 기관 전화 확인표를 인쇄하거나 일정으로 저장하세요.", image: "/og/facilities.png"});
routes.push({
  route: '/regions/',
  title: `지역별 정형외과·재활 AI 답변 — 전국 72개 지역 | 수술 다음`,
  description: `GenRank.com 정형외과 지역 질문 72곳 432답 중 ${HOOK.regional.orth.any}답(${pct(HOOK.regional.orth.any, HOOK.regional.orth.answers)})이 재활을 말했지만 답변 본문에 재활 시설 이름이 나온 답은 ${HOOK.regional.orth.namedAnswers}답. 지역별 AI가 부른 병원, 재활 시설, PT 스튜디오 측정 여부. 측정 주 ${META.weekStart}.`,
  image: '/og/regions.png',
});

routes.push({
  route: '/facilities/',
  title: `지역별 재활·물리치료 기관 찾기 — AI ‘재활’ 이름 0곳, 심평원 등재 기관명 단일 일치 후보 ${CMS.matchedSingle}개 · 심평원 ${FM.count.toLocaleString('ko-KR')}곳 | 수술 다음`,
  description: `AI 30답 본문에 재활 시설 이름은 0곳. 그런데 AI가 이름을 부른 병원 ${CMS.namedEntities}개 중 심평원 등재 기관명 단일 일치 후보는 ${CMS.matchedSingle}개였다. 건강보험심사평가원 「전국 병의원 및 약국 현황」(${FM.as_of} 기준) 재활의학과 ${FM.count.toLocaleString('ko-KR')}곳(전국 모집단). 시·도·시·군·구와 수술·재활 유형으로 찾고, AI 기록은 기관명·지역 일치 ${FM.aiIdentified} · 단일 명칭 후보 ${FM.aiSingleCandidate} · 동명 복수 후보 ${FM.aiAmbiguousRows}행(주소 확인 필요) · 데이터 부족 ${FM.aiInsufficientRows}행으로 표시합니다. 출처: 건강보험심사평가원 · GenRank.com.`,
  image: '/og/facilities.png',
});

for (const b of data.bodyParts) {
  const namedText = b.named === 0 ? `답변 본문에 재활 시설 이름이 나온 답은 0편` : `답변 본문에 재활 시설 이름이 나온 답은 ${b.named}편`;
  routes.push({
    route: `/body/${b.id}/`,
    title: `${b.label} 수술 후 재활 — AI 6곳의 답과 본문에 재활 시설 이름이 나온 답 ${b.named}/${b.answers}편 | 수술 다음`,
    description: `${b.label} 관련 정형외과·척추 질문 ${b.questionCount}개, AI 6곳의 답 ${b.answers}편 중 ${b.any}편(${pct(b.any, b.answers)})이 재활·물리·도수치료를 언급했고 ${namedText}. AI 답변 원문 인용과 AI가 이름을 부른 병원 목록. 출처: GenRank.com (측정 주 ${META.weekStart}, 방법론 ${META.methodology}).`,
    image: `/og/body-${b.id}.png`,
  });
}

for (const r of data.regions) {
  const ptText = r.pt ? `PT 스튜디오 ${r.pt.answers}편 중 재활 언급 ${r.pt.any}편.` : 'PT 스튜디오는 이 동네 미측정.';
  routes.push({
    route: `/regions/${r.slug}/`,
    title: `${r.name}(${r.sido}) 정형외과 — AI 6곳의 답과 재활 시설 공백 | 수술 다음`,
    description: `“${r.questionText}” — AI ${r.answers}편 중 재활 언급 ${r.any}편, 답변 본문에 재활 시설 이름이 나온 답 ${r.named}편. AI가 4주간 이름을 올린 ${r.name} 병원, 재활 시설, 인용 출처. ${ptText} 출처: GenRank.com (측정 주 ${META.weekStart}).`,
    image: '/og/regions.png',
  });
}

// per-question static pages: /q/<slug>/
for (const q of qidx.questions) {
  const cmPart = q.crossmatch
    ? ` 이 질문에서 AI가 이름을 부른 ${q.crossmatch.names}개 중 ‘재활’ 이름은 0곳 — 심평원 ‘재활의학과’ 등재 단일 명칭 일치 ${q.crossmatch.confirmed.length}곳, 동명 복수 후보 ${q.crossmatch.ambiguous.length}개, 명칭 불일치 ${q.crossmatch.noMatch}개.`
    : '';
  routes.push({
    route: `/q/${q.slug}/`,
    title: `“${q.text}” — AI 6곳의 답 ${q.answers}편, 재활 언급 ${q.any}편 · 재활 시설 이름 ${q.named}편 | 수술 다음`,
    description: `${q.catLabel} 질문 “${q.text}”에 대한 AI 6곳의 답 ${q.answers}편 중 ${q.any}편(${pct(q.any, q.answers)})이 재활을 언급, 답변 본문에 재활 시설 이름이 나온 답은 ${q.named}편.${cmPart} 이번 주 AI가 이름을 부른 엔티티 ${q.entities.length}개와 4주 언급 상위, 인용 출처 ${q.citationsTotal}건. 출처: GenRank.com (측정 주 ${q.weekStart}, 방법론 ${q.methodology}).`,
    image: `/og/q-${q.slug}.png`,
  });
}

function ldJson(obj) {
  return `<script type="application/ld+json">${JSON.stringify(obj).replace(/</g, '\\u003c')}</script>`;
}

function breadcrumb(route, name) {
  const items = [{ '@type': 'ListItem', position: 1, name: '홈', item: SITE + '/' }];
  if (route.startsWith('/regions/') && route !== '/regions/') {
    items.push({ '@type': 'ListItem', position: 2, name: '지역 72곳', item: SITE + '/regions/' });
  } else if (route.startsWith('/body/')) {
    items.push({ '@type': 'ListItem', position: 2, name: '부위 차트', item: SITE + '/#chart' });
  } else if (route.startsWith('/q/')) {
    items.push({ '@type': 'ListItem', position: 2, name: '질문별 근거', item: SITE + '/evidence/#breakthrough' });
  } else if (route === '/facilities/') {
    items.push({ '@type': 'ListItem', position: 2, name: '지역별 재활·물리치료 기관 찾기', item: SITE + '/facilities/' });
  }
  items.push({ '@type': 'ListItem', position: items.length + 1, name, item: SITE + route });
  return { '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: items };
}

function headTags({ title, description, route, image = '/og-image.png', extra = {} }) {
  const url = SITE + route;
  const img = SITE + image;
  const tags = [
    `<title>${esc(title)}</title>`,
    `<meta name="description" content="${esc(description)}" />`,
    `<link rel="canonical" href="${esc(url)}" />`,
    `<meta property="og:type" content="website" />`,
    `<meta property="og:site_name" content="수술 다음" />`,
    `<meta property="og:locale" content="ko_KR" />`,
    `<meta property="og:title" content="${esc(title)}" />`,
    `<meta property="og:description" content="${esc(description)}" />`,
    `<meta property="og:url" content="${esc(url)}" />`,
    `<meta property="og:image" content="${esc(img)}" />`,
    `<meta property="og:image:width" content="1200" />`,
    `<meta property="og:image:height" content="630" />`,
    `<meta name="twitter:card" content="summary_large_image" />`,
    `<meta name="twitter:title" content="${esc(title)}" />`,
    `<meta name="twitter:description" content="${esc(description)}" />`,
    `<meta name="twitter:image" content="${esc(img)}" />`,
    `<meta name="application-name" content="수술 다음" />`,
    `<meta name="generator" content="surgery-next static SSG (Vite + React)" />`,
  ];
  for (const [k, v] of Object.entries(extra)) tags.push(`<meta property="${k}" content="${esc(v)}" />`);
  if (route === '/') {
    tags.push(
      ldJson({
        '@context': 'https://schema.org',
        '@type': 'WebSite',
        name: '수술 다음',
        alternateName: 'SURGERY, NEXT',
        url: SITE + '/',
        description,
        inLanguage: 'ko',
        isBasedOn: { '@type': 'WebSite', name: 'GenRank.com', url: 'https://www.genrank.com/ko-kr' },
      }),
    );
  } else if (!route.endsWith('404.html')) {
    const name = route === '/evidence/' ? '근거 · 방법론' : route === '/regions/' ? '지역 72곳' : route === '/facilities/' ? '재활 기관 찾기' : route.startsWith('/q/') ? '질문별 근거' : title.split('—')[0].trim();
    tags.push(ldJson(breadcrumb(route, name)));
  }
  return tags.join('\n    ');
}

let count = 0;
for (const r of routes) {
  const markup = render(r.route, BASE);
  let html = template;
  html = html.replace(/<title>[\s\S]*?<\/title>/, headTags(r));
  html = html.replace('<div id="root"></div>', `<div id="root">${markup}</div>`);
  const outDir = r.route === '/' ? dist : path.join(dist, r.route.replace(/^\/|\/$/g, ''));
  fs.mkdirSync(outDir, { recursive: true });
  fs.writeFileSync(path.join(outDir, 'index.html'), html);
  count++;
}

// 404 page
{
  const markup = render('/__not_found__', BASE);
  let html = template;
  html = html.replace(
    /<title>[\s\S]*?<\/title>/,
    headTags({
      title: '페이지를 찾을 수 없습니다 | 수술 다음',
      description: '요청한 차트를 찾을 수 없습니다. 부위 차트와 지역 72곳 목록에서 다시 찾아 주세요.',
      route: '/404.html',
    }) + '\n    <meta name="robots" content="noindex" />',
  );
  html = html.replace('<div id="root"></div>', `<div id="root">${markup}</div>`);
  fs.writeFileSync(path.join(dist, '404.html'), html);
}

// sitemap + robots
const today = '2026-12-30';
const sitemap = [
  '<?xml version="1.0" encoding="UTF-8"?>',
  '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
  ...routes.map(
    (r) =>
      `  <url><loc>${esc(SITE + r.route)}</loc><lastmod>${today}</lastmod><changefreq>${r.route === '/' ? 'daily' : 'weekly'}</changefreq><priority>${r.route === '/' ? '1.0' : r.route.startsWith('/facilities/') ? '0.9' : r.route.startsWith('/q/') ? '0.8' : r.route.startsWith('/regions/') || r.route.startsWith('/body/') ? '0.7' : '0.8'}</priority></url>`,
  ),
  '</urlset>',
  '',
].join('\n');
fs.writeFileSync(path.join(dist, 'sitemap.xml'), sitemap);
fs.writeFileSync(path.join(dist, 'robots.txt'), `User-agent: *\nAllow: /\n\nSitemap: ${SITE}/sitemap.xml\n`);
fs.writeFileSync(path.join(dist, '.nojekyll'), '');

console.log(`prerendered ${count} routes + 404, sitemap (${routes.length} urls), robots.txt · base=${BASE} · site=${SITE}`);
