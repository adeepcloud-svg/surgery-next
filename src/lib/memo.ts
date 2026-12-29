import { META, naverMap } from './data';
import { DOCTOR_QUESTIONS } from './stages';

export function doctorMemo(region: any, surgeryDate: string): string {
  return [
    '[수술 다음] 담당 의사에게 물을 3가지',
    `기준일(수술·퇴원일): ${surgeryDate}`,
    '',
    ...DOCTOR_QUESTIONS.map((q, i) => `${i + 1}. ${q}`),
    '',
    `내 동네: ${region.name} (${region.sido}) — AI ${region.answers}편 중 답변 본문에 재활 시설 이름이 직접 나온 답 ${region.named}편`,
    `Track A 건강보험 급여 재활치료가 먼저 · Track B 도수치료 관리급여는 별도 제도`,
    `출처: GenRank.com · 측정 주 ${META.weekStart} (방법론 ${META.methodology})`,
    '진단·치료 처방이 아닌 재활 준비 정보입니다.',
  ].join('\n');
}

export function regionMemo(region: any): string {
  const top = region.topEntities.slice(0, 3).map((e: any) => `${e.name}(${e.mentions}회)`).join(', ');
  const lines = [
    `[수술 다음] ${region.name}(${region.sido}) 재활 메모`,
    `지역 질문: "${region.questionText}" — AI ${region.answers}편 중 재활 낱말이 나온 답 ${region.any}편 · 답변 본문에 재활 시설 이름이 직접 나온 답 ${region.named}편`,
    region.named === 0 && region.namedRehab.length > 0
      ? `(답변 본문에는 이름이 나온 답이 0편이지만, 질문의 엔티티 기록에는 ${region.namedRehab.length}곳이 잡혀 있음)`
      : '',
    top ? `AI가 4주간 이름을 올린 곳: ${top}` : '',
    region.namedRehab.length ? `질문 엔티티 기록에 잡힌 재활 시설(상위 20곳 밖 포함): ${region.namedRehab.join(', ')}` : '',
    `재활의학과 검색: ${naverMap('재활의학과', region.name)}`,
    `재활은 Track A 건강보험 급여 재활치료가 먼저 — 본인부담률·횟수는 담당 의사·원무과에 확인`,
    `출처: GenRank.com · 측정 주 ${META.weekStart} (방법론 ${META.methodology})`,
  ];
  return lines.filter(Boolean).join('\n');
}
