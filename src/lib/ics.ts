// Minimal RFC 5545 .ics generator (UTC timestamps, Asia/Seoul 10:00 → 01:00Z).
import { TRACK_A, TRACK_B } from './tracks';

export interface IcsEvent {
  uid: string;
  date: string; // YYYY-MM-DD (KST)
  summary: string;
  description: string;
  location?: string;
}

function esc(s: string): string {
  return s.replace(/\\/g, '\\\\').replace(/\n/g, '\\n').replace(/,/g, '\\,').replace(/;/g, '\\;');
}

function fold(line: string): string {
  const enc = new TextEncoder();
  if (enc.encode(line).length <= 75) return line;
  let out: string[] = [];
  let cur = '';
  let curBytes = 0;
  for (const ch of line) {
    const b = enc.encode(ch).length;
    const limit = out.length === 0 ? 75 : 74;
    if (curBytes + b > limit) {
      out.push(cur);
      cur = ' ' + ch;
      curBytes = 1 + b;
    } else {
      cur += ch;
      curBytes += b;
    }
  }
  if (cur) out.push(cur);
  return out.join('\r\n');
}

export function addDays(iso: string, days: number): string {
  const [y, m, d] = iso.split('-').map(Number);
  if (!y || !m || !d) return iso;
  const dt = new Date(Date.UTC(y, m - 1, d + days));
  return dt.toISOString().slice(0, 10);
}

export function kstDateLabel(iso: string): string {
  const [y, m, d] = iso.split('-').map(Number);
  if (!y || !m || !d) return iso;
  const wd = ['일', '월', '화', '수', '목', '금', '토'][new Date(Date.UTC(y, m - 1, d)).getUTCDay()];
  return `${y}.${String(m).padStart(2, '0')}.${String(d).padStart(2, '0')} (${wd})`;
}

export function buildIcs(surgeryDate: string, regionName: string, regionSlug: string, siteUrl: string): string {
  const now = new Date();
  const stamp =
    now.getUTCFullYear().toString().padStart(4, '0') +
    String(now.getUTCMonth() + 1).padStart(2, '0') +
    String(now.getUTCDate()).padStart(2, '0') +
    'T' +
    String(now.getUTCHours()).padStart(2, '0') +
    String(now.getUTCMinutes()).padStart(2, '0') +
    String(now.getUTCSeconds()).padStart(2, '0') +
    'Z';

  const mk = (days: number, label: string, desc: string): string => {
    const d = addDays(surgeryDate, days);
    const ymd = d.replace(/-/g, '');
    // 10:00–10:30 KST == 01:00–01:30 UTC
    const lines = [
      'BEGIN:VEVENT',
      `UID:surgery-next-${days}d-${ymd}-${regionSlug}@surgery-next`,
      `DTSTAMP:${stamp}`,
      `DTSTART:${ymd}T010000Z`,
      `DTEND:${ymd}T013000Z`,
      `SUMMARY:${esc(label)}`,
      `DESCRIPTION:${esc(desc)}`,
      `LOCATION:${esc(regionName)}`,
      `URL:${esc(siteUrl)}`,
      'END:VEVENT',
    ];
    return lines.map(fold).join('\r\n');
  };

  const events: string[] = [];
  events.push(
    mk(
      28,
      `수술 후 4주 재활 점검 (${regionName})`,
      `퇴원일 ${surgeryDate} 기준 D+28. 담당 의사에게 확인할 3가지: 1) 언제부터 어느 범위까지 움직여도 되는지 2) 재활·물리치료를 어디서 몇 회 받아야 하는지 3) 재활은 건강보험 급여 재활치료로 받는지, 도수치료(별도 관리급여)도 필요한지. Track A 급여 재활치료: ${TRACK_A.short} Track B 도수치료 관리급여(${TRACK_B.effective} 시행): ${TRACK_B.lead} ${TRACK_B.cost} ${TRACK_B.principle} ${TRACK_B.earlyException} ${TRACK_B.exception} ${TRACK_B.overLimit} 출처: GenRank.com (측정 주 2026-12-27, 방법론 7.3)`,
    ),
  );
  events.push(
    mk(
      56,
      `수술 후 8주 재활 점검 (${regionName})`,
      `퇴원일 ${surgeryDate} 기준 D+56. AI 답변 본문에 재활 시설 이름이 나온 답은 거의 없었습니다(수술 질문 30편 중 0편). ${regionName}의 재활의학과·재활 시설을 직접 검색해 전화로 확인하세요. 출처: GenRank.com (측정 주 2026-12-27, 방법론 7.3)`,
    ),
  );
  events.push(
    mk(
      84,
      `수술 후 12주 회복 점검 (${regionName})`,
      `퇴원일 ${surgeryDate} 기준 D+84. 통증·감각 이상이 남아 있으면 수술 병원 외래로. GenRank.com 측정 주 2026-12-27 에디션의 AI 답변을 다시 확인하세요.`,
    ),
  );

  return [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//surgery-next//수술 다음//KO',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    'X-WR-CALNAME:수술 다음 — 재활 점검일',
    'X-WR-TIMEZONE:Asia/Seoul',
    ...events,
    'END:VCALENDAR',
    '',
  ].join('\r\n');
}

export function downloadText(filename: string, text: string, mime: string): void {
  const blob = new Blob([text], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}

export async function copyText(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    /* fall through */
  }
  try {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.setAttribute('readonly', '');
    ta.style.position = 'fixed';
    ta.style.top = '-1000px';
    document.body.appendChild(ta);
    ta.select();
    const ok = document.execCommand('copy');
    ta.remove();
    return ok;
  } catch {
    return false;
  }
}

// One all-day reminder. Never use discharge day as a proxy for surgery day.
export function dischargeIcs(date: string, summary: string, details: string) {
  const day = date.replace(/-/g, '');
  const stamp = new Date().toISOString().replace(/[-:]/g, '').slice(0,15) + 'Z';
  return ['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//Surgery Next//Discharge//KO',
    'BEGIN:VEVENT','UID:discharge-' + day + '-' + Date.now() + '@surgery-next',
    'DTSTAMP:' + stamp, 'DTSTART;VALUE=DATE:' + day,
    'DTEND;VALUE=DATE:' + addDays(date,1).replace(/-/g,''),
    'SUMMARY:' + esc(summary),'DESCRIPTION:' + esc(details),
    'END:VEVENT','END:VCALENDAR',''].map(fold).join('\r\n');
}
