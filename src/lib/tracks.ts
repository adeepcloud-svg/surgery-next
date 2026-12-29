import { EVIDENCE, num } from './data';

const pol = EVIDENCE.policy;

// Two distinct tracks for post-op rehabilitation. Never present Track B's
// numbers as the headline cost of "post-op rehab": Track A is the benefit
// rehabilitation pathway to check first; Track B (도수치료 관리급여) is a
// separate, optional scheme. Every sentence below is mirrored in the print
// sheet, .ics, checklist and EvidencePage #policy so the wording cannot drift.
export const TRACK_A = {
  code: 'Track A',
  tag: 'Track A · 먼저 확인',
  title: '건강보험 급여 재활치료',
  lead:
    '수술·골절 이후 기능 회복을 위해 의학적 필요성에 따라 시행하는 건강보험 급여 재활치료입니다. 치료 종류와 시작 시점, 횟수는 수술 종류와 환자 상태 및 의사의 처방에 따라 달라집니다.',
  short:
    '수술·골절 이후 기능 회복을 위해 의학적 필요성에 따라 시행하는 건강보험 급여 재활치료. 치료 종류와 시작 시점, 횟수는 수술 종류와 환자 상태 및 의사의 처방에 따라 달라집니다.',
  ask:
    '단순재활치료와 전문재활치료는 인정 기준과 시행 요건이 다릅니다(전문재활치료는 의료기관의 인력·시설 및 항목별 인정 기준 확인 필요). 세부 본인부담률·횟수는 진단, 기관 종별, 산정 기준에 따라 다르므로 담당 의사·원무과에 확인하세요.',
  askShort: '세부 본인부담률·횟수는 진단, 기관 종별, 산정 기준에 따라 다르므로 담당 의사·원무과에 확인하세요.',
};

export const TRACK_B = {
  code: 'Track B',
  tag: 'Track B · 선택(별도 제도)',
  title: '도수치료 관리급여',
  effective: pol.effective,
  notices: pol.notices.join(' · '),
  lead: `급여 재활치료와는 별도로, 의사가 필요하다고 판단할 때 받는 관리급여 제도입니다. 1회 ${pol.durationMin}분 기준으로 1일 ${pol.perDay}회·주 ${pol.perWeek}회·일반 연 ${pol.perYear}회 인정됩니다.`,
  cost: pol.costNote,
  principle: pol.prerequisite,
  earlyException: pol.earlyException,
  exception: pol.exceptionNote,
  overLimit: pol.overLimit,
  exceptionPerYear: pol.exceptionPerYear,
};

export const TRACK_B_FIGURES = [
  { n: `${num(pol.fee)}원`, l: `도수치료 1회 · ${pol.durationMin}분 · 1회 수가` },
  { n: `본인부담률 ${Math.round(pol.patientShare * 100)}%`, l: `단순 계산상 약 ${num(pol.patientPay)}원(반올림) · 실제 본인부담액은 의료기관 확인` },
  { n: `1일 ${pol.perDay}회 · 주 ${pol.perWeek}회 · 연 ${pol.perYear}회`, l: '일반 인정 기준 (도수치료 기준)' },
  { n: `연간 총 ${pol.exceptionPerYear}회`, l: '관절 구축·강직 뚜렷한 소견 시 · 기존 15회 포함(자동 인정 아님)' },
];
