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
  title: `수술 다음 — 수술 잘하는 병원은 물었지만, AI는 재활 시설 이름을 0곳 댔다 | GenRank ${META.weekStart}`,
  description: `수술 질문 5개에 대한 AI 6곳의 답 ${s5.N}편 중 ${s5.any}편(${pct(s5.any, s5.N)})이 재활을 말했지만 답변 본문에 재활 시설 이름이 나온 답은 ${s5.namedAnswers}편. 질문 편향 3중 대조(수술 5문항 → 전체 15질문 → 순위표), 일곱 부위 인체 차트, 수술 후 4주/8주/12주 일정(급여 재활치료 vs 도수치료 관리급여), 전국 72개 지역 조회, .ics 캘린더 저장. 출처: GenRank.com (측정 주 ${META.weekStart}, 방법론 ${META.methodology}).`,
  image: '/og-image.png',
  extra: { 'article:modified_time': `${META.weekStart}T00:00:00+09:00` },
});

routes.push({
  route: '/evidence/',
  title: `근거와 방법론 — AI 15질문 90답의 재활 공백 | 수술 다음`,
  description: `정형외과·척추 활성 질문 15개 × AI 6곳 = 90편. ${wd.any}편(${pct(wd.any, wd.N)})이 재활을 말했고 답변 본문에 재활 시설 이름이 나온 답은 ${wd.named}편. 질문 편향 3중 대조(수술 5문항 25/30→0/30 · 전체 15질문 65/90→4/90 · places-healthcare 순위표 Top 20 3곳), 순위 Top 20 ‘재활’ 0곳, 인용 출처 역전(전국 병원 홈페이지 51.3% vs 지역 네이버 44.3%), Track A 급여 재활치료·Track B 도수치료 관리급여 2026-07-01 기준까지. 출처: GenRank.com.`,
  image: '/og-image.png',
});

routes.push({
  route: '/regions/',
  title: `지역별 정형외과·재활 AI 답변 — 전국 72개 지역 | 수술 다음`,
  description: `GenRank.com 정형외과 지역 질문 72곳 432답 중 ${HOOK.regional.orth.any}답(${pct(HOOK.regional.orth.any, HOOK.regional.orth.answers)})이 재활을 말했지만 답변 본문에 재활 시설 이름이 나온 답은 ${HOOK.regional.orth.namedAnswers}답. 지역별 AI가 부른 병원, 재활 시설, PT 스튜디오 측정 여부. 측정 주 ${META.weekStart}.`,
  image: '/og-image.png',
});

routes.push({
  route: '/facilities/',
  title: `지역별 재활·물리치료 기관 찾기 — AI 0곳 vs 심평원 재활의학과 ${FM.count.toLocaleString('ko-KR')}곳 | 수술 다음`,
  description: `AI 30답 중 재활 시설 이름은 0곳. 건강보험심사평가원 「전국 병의원 및 약국 현황」(${FM.as_of} 기준)에는 진료과목 ‘재활의학과’를 둔 의료기관이 전국 ${FM.count.toLocaleString('ko-KR')}곳. 시·도·시·군·구와 수술·재활 유형(외래·입원·요양병원·전문병원·물리치료실 병상)으로 찾고 전화번호·지도·AI 기록을 함께 봅니다. 출처: 건강보험심사평가원(공공데이터포털) · GenRank.com.`,
  image: '/og-image.png',
});

for (const b of data.bodyParts) {
  const namedText = b.named === 0 ? `답변 본문에 재활 시설 이름이 나온 답은 0편` : `답변 본문에 재활 시설 이름이 나온 답은 ${b.named}편`;
  routes.push({
    route: `/body/${b.id}/`,
    title: `${b.label} 수술 후 재활 — AI 6곳의 답과 본문에 재활 시설 이름이 나온 답 ${b.named}/${b.answers}편 | 수술 다음`,
    description: `${b.label} 관련 정형외과·척추 질문 ${b.questionCount}개, AI 6곳의 답 ${b.answers}편 중 ${b.any}편(${pct(b.any, b.answers)})이 재활·물리·도수치료를 언급했고 ${namedText}. AI 답변 원문 인용과 AI가 이름을 부른 병원 목록. 출처: GenRank.com (측정 주 ${META.weekStart}, 방법론 ${META.methodology}).`,
    image: '/og-image.png',
  });
}

for (const r of data.regions) {
  const ptText = r.pt ? `PT 스튜디오 ${r.pt.answers}편 중 재활 언급 ${r.pt.any}편.` : 'PT 스튜디오는 이 동네 미측정.';
  routes.push({
    route: `/regions/${r.slug}/`,
    title: `${r.name}(${r.sido}) 정형외과 — AI 6곳의 답과 재활 시설 공백 | 수술 다음`,
    description: `“${r.questionText}” — AI ${r.answers}편 중 재활 언급 ${r.any}편, 답변 본문에 재활 시설 이름이 나온 답 ${r.named}편. AI가 4주간 이름을 올린 ${r.name} 병원, 재활 시설, 인용 출처. ${ptText} 출처: GenRank.com (측정 주 ${META.weekStart}).`,
    image: '/og-image.png',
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
    const name = route === '/evidence/' ? '근거 · 방법론' : route === '/regions/' ? '지역 72곳' : route === '/facilities/' ? '재활 기관 찾기' : title.split('—')[0].trim();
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
      `  <url><loc>${esc(SITE + r.route)}</loc><lastmod>${today}</lastmod><changefreq>${r.route === '/' ? 'daily' : 'weekly'}</changefreq><priority>${r.route === '/' ? '1.0' : r.route.startsWith('/facilities/') ? '0.9' : r.route.startsWith('/regions/') || r.route.startsWith('/body/') ? '0.7' : '0.8'}</priority></url>`,
  ),
  '</urlset>',
  '',
].join('\n');
fs.writeFileSync(path.join(dist, 'sitemap.xml'), sitemap);
fs.writeFileSync(path.join(dist, 'robots.txt'), `User-agent: *\nAllow: /\n\nSitemap: ${SITE}/sitemap.xml\n`);
fs.writeFileSync(path.join(dist, '.nojekyll'), '');

console.log(`prerendered ${count} routes + 404, sitemap (${routes.length} urls), robots.txt · base=${BASE} · site=${SITE}`);
