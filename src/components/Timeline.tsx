import { Link } from '../lib/router';
import { GR, EVIDENCE, HOOK, RANKINGS } from '../lib/data';
import { STAGE_META, CHECKLIST } from '../lib/stages';
import { TRACK_A, TRACK_B } from '../lib/tracks';
import { addDays, kstDateLabel } from '../lib/ics';
import { facAppRegion } from '../lib/facilities';

function mmdd(iso: string): string {
  const [, m, d] = iso.split('-');
  return `${m}.${d}`;
}

export interface TimelineProps {
  stage: number;
  setStage: (n: number) => void;
  surgeryDate: string;
  setSurgeryDate: (s: string) => void;
  region: any;
  checks: Record<string, boolean>;
  toggleCheck: (id: string) => void;
  onIcs: () => void;
  onCopy: () => void;
  onPrint: () => void;
  status: string;
}

export function Timeline(props: TimelineProps) {
  const { stage, setStage, surgeryDate, setSurgeryDate, region, checks, toggleCheck } = props;
  const items = CHECKLIST[stage];
  const done = items.filter((it) => checks[it.id]).length;
  const policy = EVIDENCE.policy;
  const s5 = HOOK.surgery5;
  const rehabQ = HOOK.contrast['healthcare-best-rehab'];
  const facRegion = facAppRegion(region.slug);

  let big: React.ReactNode = null;
  let body: React.ReactNode = null;

  if (stage === 0) {
    big = (
      <>
        {s5.any} / {s5.N}편이 재활을 말했지만, 재활 시설 이름은 <span className="red">0곳</span>
      </>
    );
    body = (
      <>
        <p>
          수술 질문 5개 × AI 6곳 = {s5.N}편. {s5.any}편이 재활·물리치료·도수치료를 언급했고(‘재활’만 {s5.재활}편),
          이름을 댄 병원 {s5.distinctEntities}곳({s5.entityMentions}회) 중 ‘재활’이 들어간 곳은 <strong>0곳</strong>이었습니다.
          그래서 퇴원 당일에는 병원 이름이 아니라 ‘다음’을 물어야 합니다.
        </p>
        <p className="stage-src">
          GenRank.com · 측정 주 2026-12-27 · 질문 5개:{' '}
          {s5.questions.map((q: any, i: number) => (
            <span key={q.slug}>
              {i > 0 && ' · '}
              <a href={GR.question(q.slug)} target="_blank" rel="noopener noreferrer">
                {q.text.replace(/\?$/, '')} ↗
              </a>
            </span>
          ))}
        </p>
      </>
    );
  } else if (stage === 1) {
    big = (
      <>
        재활은 <span className="hl-ink">Track A 급여 재활치료</span>가 먼저 · 도수치료는{' '}
        <span className="hl-ink">Track B 별도 제도</span>
      </>
    );
    body = (
      <>
        <div className="track-split">
          <div className="track-card a">
            <p className="track-tag">{TRACK_A.tag}</p>
            <p className="track-h">{TRACK_A.title}</p>
            <p className="track-p">{TRACK_A.lead}</p>
            <p className="track-p ask">{TRACK_A.ask}</p>
          </div>
          <div className="track-card b">
            <p className="track-tag">{TRACK_B.tag}</p>
            <p className="track-h">
              {TRACK_B.title} <span className="track-date">{TRACK_B.effective} 시행</span>
            </p>
            <p className="track-p">{TRACK_B.lead}</p>
            <p className="track-p">{TRACK_B.cost}</p>
            <p className="track-p ex">
              {TRACK_B.principle} <strong>{TRACK_B.earlyException}</strong>
            </p>
            <p className="track-p ex">{TRACK_B.exception}</p>
            <p className="track-p">{TRACK_B.overLimit}</p>
          </div>
        </div>
        <p className="stage-src">
          Track B {TRACK_B.notices} ({TRACK_B.effective} 시행) ·{' '}
          <a href={policy.sources[0].url} target="_blank" rel="noopener noreferrer">
            보건복지부 보도자료 ↗
          </a>{' '}
          ·{' '}
          <a href={policy.sources[1].url} target="_blank" rel="noopener noreferrer">
            심평원 안내 ↗
          </a>
          {' '}· <Link to="/evidence/#policy">공식 기준 전체 보기 →</Link>
        </p>
        <p className="stage-fac-link">
          <Link to={`/facilities/?region=${region.slug}`}>
            4주 재활 시작 — {region.name} 재활의학과를 심평원 공공데이터에서 찾기{facRegion ? ` (${facRegion.count}곳)` : ''} →
          </Link>
        </p>
      </>
    );
  } else if (stage === 2) {
    big = (
      <>
        {region.name} — 답변 본문에 재활 시설 이름이 나온 답 <span className="red">{region.named}편</span> / {region.answers}편
      </>
    );
    body = (
      <>
        <p>
          “{region.questionText}” — AI {region.answers}편 중 재활 관련 낱말이 나온 답 {region.any}편,{' '}
          이번 주 답변 본문에 재활 시설 이름이 직접 나온 답 {region.named}편.
          {region.named === 0 && region.namedRehab.length > 0 && (
            <> 질문의 엔티티 기록(상위 20곳 밖 포함)에는 {region.namedRehab.length}곳이 잡혀 있습니다.</>
          )}
          {region.pt ? (
            <>
              {' '}
              PT 스튜디오는 {region.pt.answers}편 중 재활 관련 낱말 {region.pt.any}편 · 본문에 재활 시설 이름이 나온 답{' '}
              {region.pt.named}편.
            </>
          ) : (
            ' 이 동네 PT 스튜디오는 아직 측정 전입니다.'
          )}
        </p>
        <p className="stage-mini-list">
          <span className="stage-mini-h">AI가 4주간 이름을 올린 곳:</span>{' '}
          {region.topEntities.slice(0, 3).map((e: any, i: number) => (
            <span key={e.name}>
              {i > 0 && ' · '}
              <a href={GR.entity(e.slug)} target="_blank" rel="noopener noreferrer">
                {e.name}
              </a>{' '}
              {e.mentions}회
            </span>
          ))}
        </p>
        {region.namedRehab.length > 0 && (
          <p className="stage-mini-list">
            <span className="stage-mini-h">
              {region.named > 0 ? '질문 엔티티 기록에 잡힌 재활 시설:' : '본문엔 없지만 엔티티 기록에 잡힌 재활 시설:'}
            </span>{' '}
            {region.namedRehab.join(', ')}
          </p>
        )}
        <p className="stage-src">
          <Link to={`/regions/${region.slug}/`}>[{region.name}] 지역 상세 차트 →</Link> ·{' '}
          <a href={GR.regionCategory('services-health-orthopedics', region.slug)} target="_blank" rel="noopener noreferrer">
            GenRank.com {region.name} 정형외과 페이지 ↗
          </a>
        </p>
        <p className="stage-fac-link">
          <Link to={`/facilities/?region=${region.slug}`}>
            8주 재활 점검 — {region.name} 재활의학과 {facRegion ? `${facRegion.count}곳` : ''}을 공공데이터로 확인 →
          </Link>
        </p>
      </>
    );
  } else {
    big = <>매주 일요일, 답은 다시 측정된다</>;
    body = (
      <>
        <p>
          이 화면의 숫자는 <strong>2026-12-27 에디션(방법론 7.3)</strong> 스냅샷입니다. GenRank.com은 매주 새 에디션을
          확정합니다. ‘재활 전문병원’ 질문의 답은 {rehabQ.top.slice(0, 3).map((e: any) => `${e.name}(${e.mentions})`).join(' · ')}을
          이름으로 부르지만, 정형외과 {RANKINGS['services-health-orthopedics'].total}곳·척추 {RANKINGS['services-health-spine'].total}곳
          순위 Top 20에는 ‘재활’ 시설이 0곳입니다.
        </p>
        <p className="stage-src">
          <Link to="/evidence/">근거·방법론·한계 전체 보기 →</Link> ·{' '}
          <a href={GR.question(rehabQ.slug)} target="_blank" rel="noopener noreferrer">
            재활 전문병원 질문 (GenRank.com) ↗
          </a>
        </p>
      </>
    );
  }

  return (
    <div className="timeline">
      <div className="date-bar">
        <label className="date-label" htmlFor="surgery-date">
          수술·퇴원일
        </label>
        <input
          id="surgery-date"
          className="date-input"
          type="date"
          value={surgeryDate}
          min="2025-01-01"
          max="2031-12-31"
          onChange={(e) => setSurgeryDate(e.target.value)}
        />
        <div className="date-chips" aria-live="polite">
          {STAGE_META.map((s, i) => (
            <button
              key={s.code}
              type="button"
              className={`date-chip ${stage === i ? 'on' : ''}`}
              onClick={() => setStage(i)}
            >
              <span className="dc-code">{s.code}</span>
              <span className="dc-date">{kstDateLabel(addDays(surgeryDate, s.days))}</span>
            </button>
          ))}
        </div>
      </div>

      <div className="tl-scale" role="tablist" aria-label="수술 후 시점">
        {STAGE_META.map((s, i) => (
          <button
            key={s.code}
            type="button"
            role="tab"
            aria-selected={stage === i}
            className={`tl-stop ${stage === i ? 'on' : ''}`}
            onClick={() => setStage(i)}
          >
            <span className="tl-tick" aria-hidden="true" />
            <span className="tl-code">{s.code}</span>
            <span className="tl-label">{s.label}</span>
          </button>
        ))}
      </div>
      <input
        className="tl-range"
        type="range"
        min={0}
        max={3}
        step={1}
        value={stage}
        onChange={(e) => setStage(Number(e.target.value))}
        aria-label="수술 후 시점 스크러버 — 좌우로 움직여 D+0, 4주, 8주, 12주를 고릅니다"
      />
      <div className="tl-hint">
        <span>◂ D+0</span>
        <span>스크러버를 움직이거나 위 시점을 누르세요</span>
        <span>12주 ▸</span>
      </div>

      <div className="stage-card" role="tabpanel" aria-label={`${STAGE_META[stage].code} ${STAGE_META[stage].label}`}>
        <div className="stage-fact">
          <p className="kicker">
            {STAGE_META[stage].code} · {STAGE_META[stage].label} — {kstDateLabel(addDays(surgeryDate, STAGE_META[stage].days))}
          </p>
          <h3 className="stage-big">{big}</h3>
          <div className="stage-body">{body}</div>
        </div>
        <div className="stage-todo">
          <div className="todo-head">
            <h4>{STAGE_META[stage].label} 체크리스트</h4>
            <span className="todo-progress">
              확인 {done}/{items.length}
            </span>
          </div>
          <ul className="checklist">
            {items.map((it) => (
              <li key={it.id}>
                <label className="check-row">
                  <input type="checkbox" checked={!!checks[it.id]} onChange={() => toggleCheck(it.id)} />
                  <span className="check-box" aria-hidden="true" />
                  <span className="check-text">{it.text}</span>
                </label>
              </li>
            ))}
          </ul>
        </div>
      </div>

      <div className="actions">
        <button type="button" className="btn primary" onClick={props.onIcs}>
          4주·8주 점검일 캘린더 저장 (.ics)
        </button>
        <button type="button" className="btn" onClick={props.onCopy}>
          의사에게 물을 3가지 복사
        </button>
        <button type="button" className="btn" onClick={props.onPrint}>
          체크시트 인쇄
        </button>
        <span className="action-status" role="status">
          {props.status}
        </span>
      </div>
    </div>
  );
}
