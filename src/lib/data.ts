import raw from '../data/app-data.json';

export const DATA: any = raw;
export const META = DATA.meta;
export const HOOK = DATA.hook;
export const BODY_PARTS: any[] = DATA.bodyParts;
export const REGIONS: any[] = DATA.regions;
export const RANKINGS = DATA.rankings;
export const EVIDENCE = DATA.evidence;

export const GR = {
  base: 'https://www.genrank.com/ko-kr',
  category: (key: string) => `https://www.genrank.com/ko-kr/c/${key}`,
  question: (slug: string) => `https://www.genrank.com/ko-kr/q/${slug}`,
  entity: (slug: string) => `https://www.genrank.com/ko-kr/e/${encodeURIComponent(slug)}`,
  regionCategory: (key: string, region: string) => `https://www.genrank.com/ko-kr/c/${key}/r/${region}`,
};

export const SOURCE_LINE = `출처: GenRank.com · 측정 주 ${META.weekStart} (방법론 ${META.methodology})`;

export function pct(a: number, b: number): number {
  if (!b) return 0;
  return Math.round((a / b) * 1000) / 10;
}

export function pctText(a: number, b: number): string {
  const v = pct(a, b);
  return `${Number.isInteger(v) ? v : v.toFixed(1)}%`;
}

export function num(n: number): string {
  return n.toLocaleString('ko-KR');
}

export function regionBySlug(slug: string): any | undefined {
  return REGIONS.find((r) => r.slug === slug);
}

export function bodyById(id: string): any | undefined {
  return BODY_PARTS.find((b) => b.id === id);
}

export function shortQuestion(slug: string): any | undefined {
  for (const b of BODY_PARTS) {
    for (const q of b.questions) if (q.slug === slug) return q;
  }
  return undefined;
}

export function naverMap(name: string, region?: string): string {
  const q = region ? `${name} ${region}` : name;
  return `https://map.naver.com/p/search/${encodeURIComponent(q)}`;
}

export function kakaoMap(name: string, region?: string): string {
  const q = region ? `${name} ${region}` : name;
  return `https://map.kakao.com/?q=${encodeURIComponent(q)}`;
}

export const BODY_ORDER = BODY_PARTS.map((b) => ({ id: b.id, label: b.label }));
