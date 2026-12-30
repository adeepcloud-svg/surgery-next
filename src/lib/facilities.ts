import raw from '../data/facilities.json';

export const FAC: any = raw;
export const FAC_META: any = raw.meta;
export const FAC_SGG: Record<string, string[]> = raw.sgg;
export const FAC_APP_REGIONS: any[] = raw.appRegions;
export const FACILITIES: any[] = raw.facilities;

export const SIDO_ORDER: string[] = raw.meta.sidoOrder || [];

export function facAppRegion(slug: string | null | undefined): any | undefined {
  if (!slug) return undefined;
  return FAC_APP_REGIONS.find((r) => r.slug === slug);
}

export const FAC_TYPE_OPTIONS: { id: string; label: string; short: string; test: (f: any) => boolean }[] = [
  { id: 'all', label: '전체 기관', short: '전체', test: () => true },
  { id: 'clinic', label: '외래 재활 · 의원', short: '외래(의원)', test: (f) => f.l === '의원' },
  {
    id: 'inpatient',
    label: '입원 재활 · 병원급 이상',
    short: '입원(병원급)',
    test: (f) => f.l === '상급종합' || f.l === '종합병원' || f.l === '병원',
  },
  { id: 'nursing', label: '요양병원', short: '요양병원', test: (f) => f.l === '요양병원' },
  { id: 'specialized', label: '전문병원 지정', short: '전문병원', test: (f) => Array.isArray(f.sp) && f.sp.length > 0 },
  { id: 'beds', label: '물리치료실 병상 보유', short: '물리치료실 병상', test: (f) => Number(f.b) > 0 },
  {
    id: 'ai',
    label: 'AI 기록 이름 일치 (식별·후보·복수·부족)',
    short: 'AI 기록',
    test: (f) => f.ai === 1 || f.ai === 2 || f.ai === 3,
  },
];

// 전문병원 지정 분야 중 근골격계 재활과 직접 관련된 분야 (지정 기관만 해당)
export const FAC_SPECIALTY_FIELDS = ['관절', '척추', '뇌혈관', '수지접합'];

export function facilityTypeLabel(id: string): string {
  return FAC_TYPE_OPTIONS.find((t) => t.id === id)?.label || '전체 기관';
}
