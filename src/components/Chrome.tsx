import { Link, useRouter } from '../lib/router';
import { META, SOURCE_LINE, BODY_ORDER, EVIDENCE, REGIONS } from '../lib/data';
import { ALL_CHECK_ITEMS, CHECKLIST, DOCTOR_QUESTIONS, STAGE_META } from '../lib/stages';
import { TRACK_A, TRACK_B } from '../lib/tracks';
import { addDays, kstDateLabel } from '../lib/ics';
import { ApiStatusBadge } from './ApiStatusBadge';
import { FAC_META, facAppRegion } from '../lib/facilities';
import buildInfo from '../data/build-info.json';

export function Masthead() {
  const { href } = useRouter();
  return (
    <header className="masthead">
      <div className="wrap mast-in">
        <Link to="/" className="brand" aria-label="수술 다음 — 홈">
          <span className="brand-ko">수술 다음</span>
          <span className="brand-en">SURGERY, NEXT</span>
        </Link>
        <nav className="nav" aria-label="주요 메뉴">
          <a href={href('/') + '#chart'}>부위 차트</a>
          <a href={href('/') + '#timeline'}>회복 일정</a>
          <a href={href('/') + '#region'}>내 동네</a>
          <Link to="/regions/">지역 72</Link>
          <Link to="/facilities/">기관 찾기</Link>
          <Link to="/evidence/">근거</Link>
        </nav>
        <ApiStatusBadge />
        <span className="mast-stamp" aria-hidden="true">
          제 2026-53주 · v{META.methodology}
        </span>
      </div>
    </header>
  );
}

export function SourceLine({ className = '' }: { className?: string }) {
  return <p className={`src-line ${className}`}>{SOURCE_LINE}</p>;
}

export function Footer() {
  return (
    <footer className="footer">
      <div className="wrap footer-grid">
        <div>
          <p className="foot-brand">수술 다음</p>
          <p className="foot-tag">수술 잘하는 병원은 물었는데, 그다음(재활)은 비어 있었다.</p>
          <p className="foot-note">
            이 사이트는 진단·치료 처방이 아닌 재활 준비 정보입니다. 응급 상황은 119 또는 가까운 응급실로. 수술·재활
            결정은 담당 의사와 상의하세요.
          </p>
          <p className="foot-note">
            GenRank.com 개발·영상 공모전 2027 출품작. GenRank.com의 AI 추천 순위는 품질·판매 순위가 아니며 특정 병원의
            우열을 보증하지 않습니다.
          </p>
        </div>
        <div>
          <p className="foot-h">데이터 출처</p>
          <ul className="foot-list">
            <li>
              출처: <strong>GenRank.com</strong> API v2 · 에디션 {META.weekStart} · 방법론 {META.methodology} · 언어 ko
            </li>
            <li>
              <a href="https://www.genrank.com/ko-kr/c/services-health-orthopedics" target="_blank" rel="noopener noreferrer">
                정형외과 순위 (GenRank.com) ↗
              </a>
            </li>
            <li>
              <a href="https://www.genrank.com/ko-kr/c/services-health-spine" target="_blank" rel="noopener noreferrer">
                척추관절 병원 순위 (GenRank.com) ↗
              </a>
            </li>
            <li>
              <a href="https://www.genrank.com/ko-kr/c/places-healthcare" target="_blank" rel="noopener noreferrer">
                병원 및 클리닉 순위 (GenRank.com) ↗
              </a>
            </li>
            <li>
              <a href="https://www.genrank.com/ko-kr/c/services-fitness-pt" target="_blank" rel="noopener noreferrer">
                PT 스튜디오 순위 (GenRank.com) ↗
              </a>
            </li>
            <li>
              {FAC_META.source} ({FAC_META.as_of} 기준) ·{' '}
              <a href={FAC_META.url} target="_blank" rel="noopener noreferrer">
                공공데이터포털 ↗
              </a>{' '}
              — 진료과목 ‘재활의학과’ 등재 의료기관 {FAC_META.count.toLocaleString('ko-KR')}곳
            </li>
            <li>
              수술 후 재활: Track A 건강보험 급여 재활치료(의사 처방) · Track B 도수치료 관리급여: {EVIDENCE.policy.notices.join('·')} (
              {EVIDENCE.policy.effective} 시행) ·{' '}
              <a href={EVIDENCE.policy.sources[0].url} target="_blank" rel="noopener noreferrer">
                보건복지부 보도자료 ↗
              </a>{' '}
              ·{' '}
              <a href={EVIDENCE.policy.sources[1].url} target="_blank" rel="noopener noreferrer">
                심평원 안내 ↗
              </a>
            </li>
          </ul>
        </div>
        <div>
          <p className="foot-h">더 보기</p>
          <ul className="foot-list foot-cols">
            {BODY_ORDER.map((b) => (
              <li key={b.id}>
                <Link to={`/body/${b.id}/`}>{b.label} 상세 차트</Link>
              </li>
            ))}
            <li>
              <Link to="/regions/">지역 {REGIONS.length}곳 전체</Link>
            </li>
            <li>
              <Link to="/facilities/">지역별 재활·물리치료 기관 찾기</Link>
            </li>
            <li>
              <Link to="/evidence/">근거 · 방법론 · 한계</Link>
            </li>
          </ul>
          <p className="foot-note">측정은 매주 일요일(KST) 새 에디션으로 갱신됩니다. 화면의 숫자는 {META.weekStart} 스냅샷입니다.</p>
        </div>
      </div>
      <div className="wrap foot-bottom">
        <span>출처: GenRank.com · 측정 주 {META.weekStart} (방법론 {META.methodology}) · 심평원 공공데이터 {FAC_META.as_of}</span>
        <span>
          v{buildInfo.version} · {buildInfo.shortSha}
          {buildInfo.branch && buildInfo.branch !== 'HEAD' ? ` (${buildInfo.branch})` : ''} · 빌드 {buildInfo.builtAtLabel}
          {buildInfo.commitUrl ? (
            <>
              {' '}
              ·{' '}
              <a href={buildInfo.commitUrl} target="_blank" rel="noopener noreferrer">
                커밋 {buildInfo.shortSha} ↗
              </a>
            </>
          ) : null}
        </span>
        <span>AI 코딩 도구(Claude) 활용 제작 · 수치는 GenRank.com API v2 응답에서 집계</span>
      </div>
    </footer>
  );
}

export interface PrintSheetProps {
  region: any;
  surgeryDate: string;
  checks: Record<string, boolean>;
  selectedPart: any;
}

export function PrintSheet({ region, surgeryDate, checks, selectedPart }: PrintSheetProps) {
  const d = (days: number) => kstDateLabel(addDays(surgeryDate, days));
  return (
    <section className="print-sheet" aria-hidden="true">
      <header className="ps-head">
        <div>
          <p className="ps-kicker">퇴원 전 체크시트 · 수술 다음</p>
          <h1>수술 다음 날의 진료 차트</h1>
        </div>
        <div className="ps-meta">
          <p>기준일(수술·퇴원일) {kstDateLabel(surgeryDate)}</p>
          <p>
            측정 주 {META.weekStart} · 방법론 {META.methodology} · 출처: GenRank.com
          </p>
        </div>
      </header>

      <div className="ps-grid">
        <div>
          <h2>담당 의사에게 물을 3가지</h2>
          <ol className="ps-ol">
            {DOCTOR_QUESTIONS.map((q) => (
              <li key={q}>{q}</li>
            ))}
          </ol>

          <h2>내 동네 — {region.name} ({region.sido})</h2>
          <p className="ps-line">
            “{region.questionText}” · AI {region.answers}편 중 재활 관련 낱말이 나온 답 {region.any}편 · 이번 주 답변 본문에 재활 시설
            이름이 직접 나온 답 {region.named}편
          </p>
          <p className="ps-line">AI가 4주간 이름을 올린 동네 병원 (상위 3곳):</p>
          <ol className="ps-ol ps-tight">
            {region.topEntities.slice(0, 3).map((e: any) => (
              <li key={e.name}>
                {e.name} — {e.mentions}회
              </li>
            ))}
          </ol>
          <p className="ps-line">
            질문 엔티티 기록에 잡힌 재활 시설(상위 20곳 밖 포함): {region.namedRehab.length ? region.namedRehab.join(', ') : '없음'}
          </p>

          <h2>수술 후 재활 — 두 개의 제도</h2>
          <p className="ps-line">
            <strong>Track A · 먼저 확인 — {TRACK_A.title}:</strong> {TRACK_A.short} {TRACK_A.askShort}
          </p>
          <p className="ps-line">
            <strong>Track B · 선택(별도 제도) — {TRACK_B.title} ({TRACK_B.effective} 시행):</strong> {TRACK_B.lead} {TRACK_B.cost}{' '}
            {TRACK_B.principle} {TRACK_B.earlyException} {TRACK_B.exception} {TRACK_B.overLimit}
          </p>
        </div>
        <div>
          <h2>수술 후 일정 · 할 일</h2>
          <ol className="ps-ol">
            {STAGE_META.map((s, idx) => (
              <li key={s.code} className="ps-stage">
                <strong>
                  {s.code} ({s.label}) — {d(s.days)}
                </strong>
                <ul className="ps-checks">
                  {CHECKLIST[idx].map((it) => (
                    <li key={it.id}>
                      <span className="ps-box">{checks[it.id] ? '✓' : ''}</span>
                      {it.text}
                    </li>
                  ))}
                </ul>
              </li>
            ))}
          </ol>
          <p className="ps-line ps-small">
            선택한 부위: {selectedPart.label} — 질문 {selectedPart.questionCount}개 · 답 {selectedPart.answers}편 · 재활 관련 낱말이 나온 답{' '}
            {selectedPart.any}편 · 답변 본문에 재활 시설 이름이 나온 답 {selectedPart.named}편
          </p>
        </div>
      </div>

      <footer className="ps-foot">
        <p>
          출처: GenRank.com · 측정 주 {META.weekStart} (방법론 {META.methodology}) · 정형외과·척추 활성 질문 15개 × AI 6곳 = 90편(수술 질문
          5개는 30편). Track A 급여 재활치료는 담당 의사·원무과 확인, Track B 도수치료 기준: 보건복지부 고시 제2026-134~136호
          (2026-07-01 시행), 보건복지부 보도자료, 건강보험심사평가원 안내.
        </p>
        <p>
          이 시트는 진단·치료 처방이 아닌 재활 준비 정보입니다. 응급 상황은 119로. 수술·재활 결정은 담당 의사와 상의하세요.
        </p>
      </footer>
    </section>
  );
}

export function totalChecks() {
  return ALL_CHECK_ITEMS.length;
}
