import rawCm from '../data/crossmatch.json';
import rawQ from '../data/questions-index.json';

// Verified cross-match data (scripts/build-crossmatch.py) — all derived from committed files.
export const CM: any = rawCm;
export const CM_META: any = rawCm.meta;
export const CM_SURGERY: any = rawCm.surgery;
export const CM_AI: any = rawCm.aiRecords;
export const CM_WIDE: any = rawCm.wide;
export const CM_LEGACY: any = rawCm.meta.legacy;

export const Q_INDEX: any = rawQ;
export const QUESTIONS: any[] = rawQ.questions;
export const QUESTION_COUNT: number = rawQ.meta.count;

export function questionBySlug(slug: string): any | undefined {
  return QUESTIONS.find((q) => q.slug === slug);
}

// Global surgery answers that name a hospital = single HIRA 재활의학과 facility.
export const CM_CONFIRMED: any[] = CM_SURGERY.matchedFacilities || [];
export const CM_AMBIGUOUS: any[] = CM_SURGERY.ambiguousNames || [];
export const CM_NO_MATCH: any[] = CM_SURGERY.noMatchAll || [];
