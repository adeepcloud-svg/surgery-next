import Plan from './Plan';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Masthead, Footer, PrintSheet } from '../components/Chrome';
import { AnatomyFigure } from '../components/AnatomyFigure';
import { BodyDossier } from '../components/BodyDossier';
import { Timeline } from '../components/Timeline';
import { RegionPanel } from '../components/RegionPanel';
import { Link, useRouter } from '../lib/router';
import { BODY_PARTS, EVIDENCE, HOOK, META, REGIONS, bodyById, regionBySlug, pctText, num } from '../lib/data';
import { FAC_META } from '../lib/facilities';
import { CM_SURGERY, QUESTIONS } from '../lib/crossmatch';
import { ALL_CHECK_ITEMS, DOCTOR_QUESTIONS } from '../lib/stages';
import { buildIcs, copyText, downloadText, addDays, kstDateLabel } from '../lib/ics';
import { doctorMemo, regionMemo } from '../lib/memo';

const SIDO_ORDER = ['서울', '부산', '대구', '인천', '광주', '대전', '울산', '세종', '경기', '강원', '충북', '충남', '전북', '전남', '경북', '경남', '제주', '기타'];
const QUICK = ['seoul-eunpyeong', 'gangneung', 'seoul-gangnam', 'busan-haeundae', 'daegu-suseong', 'gg-bundang'];
const STORAGE_KEY = 'surgery-next:v1';
const DEFAULT_DATE = '2026-12-29';

export default function Home() {
  const { base, href } = useRouter();
  const [partId, setPartId] = useState('back');
  const [regionSlug, setRegionSlug] = useState('seoul-eunpyeong');
  const [surgeryDate, setSurgeryDate] = useState(DEFAULT_DATE);
  const [stage, setStage] = useState(0);
  const [checks, setChecks] = useState<Record<string, boolean>>({});
  const [status, setStatus] = useState('');
  const [copyStatus, setCopyStatus] = useState('');
  const hydrated = useRef(false);

  // after hydration: restore saved state / URL params / today's date
  useEffect(() => {
    let part = 'back';
    let region = 'seoul-eunpyeong';
    let date = '';
    let savedChecks: Record<string, boolean> = {};
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const sv = JSON.parse(raw);
        if (sv.part && bodyById(sv.part)) part = sv.part;
        if (sv.region && regionBySlug(sv.region)) region = sv.region;
        if (sv.date && /^\d{4}-\d{2}-\d{2}$/.test(sv.date)) date = sv.date;
        if (sv.checks && typeof sv.checks === 'object') savedChecks = sv.checks;
      }
    } catch {
      /* ignore */
    }
    try {
      const sp = new URLSearchParams(window.location.search);
      const qp = sp.get('part');
      const qr = sp.get('region');
      if (qp && bodyById(qp)) part = qp;
      if (qr && regionBySlug(qr)) region = qr;
    } catch {
      /* ignore */
    }
    if (!date) {
      const now = new Date();
      date = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
    }
    setPartId(part);
    setRegionSlug(region);
    setSurgeryDate(date);
    setChecks(savedChecks);
    hydrated.current = true;
  }, []);

  // persist + mirror in URL query
  useEffect(() => {
    if (!hydrated.current) return;
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify({ part: partId, region: regionSlug, date: surgeryDate, checks }));
    } catch {
      /* ignore */
    }
    try {
      const sp = new URLSearchParams(window.location.search);
      sp.set('part', partId);
      sp.set('region', regionSlug);
      window.history.replaceState(window.history.state, '', `${window.location.pathname}?${sp.toString()}${window.location.hash}`);
    } catch {
      /* ignore */
    }
  }, [partId, regionSlug, surgeryDate, checks]);

  const part = bodyById(partId) || BODY_PARTS[0];
  const region = regionBySlug(regionSlug) || REGIONS[0];

  const grouped = useMemo(() => {
    const g: Record<string, any[]> = {};
    for (const r of REGIONS) {
      (g[r.sido] = g[r.sido] || []).push(r);
    }
    return g;
  }, []);

  const selectPart = useCallback((id: string) => {
    setPartId(id);
    if (typeof window !== 'undefined' && window.matchMedia('(max-width: 960px)').matches) {
      window.setTimeout(() => {
        document.getElementById('dossier')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }, 60);
    }
  }, []);

  const toggleCheck = useCallback((id: string) => {
    setChecks((prev) => ({ ...prev, [id]: !prev[id] }));
  }, []);

  const siteUrl = typeof window !== 'undefined' ? window.location.origin + href('/') : 'https://www.genrank.com/ko-kr/contest';

  const onIcs = useCallback(() => {
    const ics = buildIcs(surgeryDate, region.name, region.slug, siteUrl);
    downloadText(`surgery-next-rehab-${surgeryDate}.ics`, ics, 'text/calendar;charset=utf-8');
    setStatus(
      `캘린더 파일(.ics)을 내려받았습니다 — 4주 ${kstDateLabel(addDays(surgeryDate, 28))} · 8주 ${kstDateLabel(addDays(surgeryDate, 56))} · 12주 ${kstDateLabel(addDays(surgeryDate, 84))}`,
    );
  }, [surgeryDate, region, siteUrl]);

  const onCopy = useCallback(async () => {
    const ok = await copyText(doctorMemo(region, surgeryDate));
    setStatus(ok ? '의사에게 물을 3가지 + 내 동네 요약을 복사했습니다.' : '복사에 실패했습니다. 아래 체크리스트를 직접 확인해 주세요.');
  }, [region, surgeryDate]);

  const onCopyRegion = useCallback(async () => {
    const ok = await copyText(regionMemo(region));
    setCopyStatus(ok ? `${region.name} 재활 메모를 복사했습니다.` : '복사에 실패했습니다.');
  }, [region]);

  const onPrint = useCallback(() => {
    if (typeof window !== 'undefined') window.print();
  }, []);

  const s5 = HOOK.surgery5;
  const wd = HOOK.wide;
  const fr = EVIDENCE.f2;
  const cmS = CM_SURGERY;
  const cmConfirmed: any[] = cmS.matchedFacilities || [];
  const cmAmb: any[] = cmS.ambiguousNames || [];
  const surgeryQs: any[] = QUESTIONS.filter((q) => q.isSurgery);
  const cmSeg = (n: number) => `${((n / cmS.namedEntities) * 100).toFixed(2)}%`;

  return (
    <>
      <div className="app-screen"><Masthead /></div>
      <Plan embedded />
      <div className="app-screen">
        <main>
          {/* ---------------- HERO ---------------- */}
          <section className="hero wrap" aria-labelledby="hero-title">
            <div className="hero-copy">
              <p className="kicker">근거 · AI 답변 30편과 심평원 등재 기관명 대조</p>
              <h2 id="hero-title">
                수술 잘하는 병원을 물었다.
                <br />
                AI 30답 중 <span className="hl-ink">25편</span>이 재활을 말했다.
                <br />
                ‘재활’이라는 이름이 붙은 곳은, <span className="hl-red">0곳</span>.
              </h2>
              <p className="lede">
                정형외과·척추 ‘수술’ 질문 5개 × AI 6곳 = 30편을 전부 읽었습니다. 25편이 재활·물리치료·도수치료를
                언급했지만(‘재활’만 24편), AI가 이름을 부른 고유 엔티티 {s5.distinctEntities}곳 중 ‘재활’이 들어간 곳은 0곳이었습니다. 그런데 그{' '}
                {s5.distinctEntities}개를 대조한 결과는 <strong>심평원 등재 기관명 단일 일치 후보 {cmS.matchedSingle}개</strong>, 동명 복수 후보 {cmS.ambiguousNameCount}개, 명칭 불일치 {cmS.noNameMatch}개였습니다. 수술을 앞둔 사람과 가족이 퇴원 다음 날 무엇을
                물어야 하는지 이 차트에 담았습니다.
              </p>
              <div className="hero-actions">
              <div className="prep-actions"><Link to="/plan/">내 퇴원 준비표 만들기 →</Link><Link to="/regions/">72개 지역 정보 격차 보기</Link></div>
                <a className="btn primary" href="#chart">
                  부위 차트부터 보기 ↓
                </a>
                <a className="btn" href="#timeline">
                  퇴원 D+0 → 12주 일정
                </a>
              </div>
              <p className="src-line">출처: GenRank.com · 측정 주 {META.weekStart} (방법론 {META.methodology}) · 2026-12-29 조회</p>
            </div>

            <aside className="hero-side" aria-label="이번 주 측정 결과 요약">
              <div className="hero-sheet">
                <div className="hs-top">
                  <span>GENRANK.COM · KO · AI 6곳</span>
                  <span>{META.weekStart}</span>
                </div>
                <div className="hs-row">
                  <span className="hs-n">25</span>
                  <span className="hs-d">/30편</span>
                  <span className="hs-l">
                    재활을 <b>말한</b> 답
                  </span>
                </div>
                <div className="hs-row red">
                  <span className="hs-n">0</span>
                  <span className="hs-d">/30편</span>
                  <span className="hs-l">
                    답변 본문에 재활 시설 <b>이름이 나온</b> 답
                  </span>
                </div>
                <dl className="hs-facts">
                  <div>
                    <dt>질문</dt>
                    <dd>수술 질문 5개 × AI 6곳</dd>
                  </div>
                  <div>
                    <dt>AI가 이름을 부른 고유 엔티티</dt>
                    <dd>{s5.distinctEntities}곳 · {s5.entityMentions}회</dd>
                  </div>
                  <div>
                    <dt>그중 ‘재활’ 이름</dt>
                    <dd className="red">0곳</dd>
                  </div>
                  <div>
                    <dt>심평원 등재 기관명 단일 일치 후보</dt>
                    <dd>{cmS.matchedSingle}개</dd>
                  </div>
                </dl>
                <p className="hs-foot">
                  15질문·90편으로 넓히면: 재활·물리·도수 언급 <b>{wd.any}편({pctText(wd.any, wd.N)})</b>, 답변 본문에 재활 시설 이름이 나온 답은{' '}
                  <b>{wd.named}편(4.4%)</b>뿐.
                </p>
              </div>
              <div className="hero-stamp" aria-hidden="true">
                <div className="stamp">
                  <span className="stamp-top">측정 주</span>
                  <strong className="stamp-date">{META.weekStart}</strong>
                  <span className="stamp-mid">방법론 {META.methodology}</span>
                  <span className="stamp-brand">GENRANK.COM 실측</span>
                </div>
              </div>
            </aside>
          </section>

          {/* ---------------- BIAS CHECK ---------------- */}
          <section className="bias wrap" id="bias" aria-labelledby="bias-title">
            <div className="bias-box">
              <div className="bias-head">
                <p className="kicker">먼저, 가장 날카로운 반론</p>
                <h2 id="bias-title">
                  “수술 잘하는 병원을 물었으니, 재활 시설이 안 나오는 건 질문 편향 아닌가?”
                </h2>
              </div>
              <div className="bias-body">
                <div className="bias-copy">
                  <p>
                    <strong>맞는 지적입니다.</strong> ‘수술 잘하는 병원’이라고 물으면 AI가 수술 병원을 먼저 부르는 것은 자연스럽고,
                    그것만으로는 실패가 아닙니다. 이 차트가 세는 빈칸은 그다음입니다 — <strong>{s5.N}편 중 {s5.any}편이 스스로 “수술 후
                    재활이 중요합니다”라고 말했는데, 그 재활을 어디서 받는지 시설 이름을 댄 답은 {s5.namedAnswers}편</strong>이었습니다.
                    조언은 있는데 다음 장소가 없었습니다.
                  </p>
                  <p>
                    질문을 바꿔도 같았습니다. 비수술·통증까지 넓힌 {wd.Q}질문 {wd.N}편에서 재활을 말한 답은 {wd.any}편(
                    {pctText(wd.any, wd.N)})이지만 답변 본문에 시설 이름이 나온 답은 {wd.named}편({pctText(wd.named, wd.N)}). 순위표도
                    같습니다 — 정형외과·척추 Top 20·50에는 ‘재활’ 이름이 0곳(최고 #{fr.ortho.highest})인데, 병원·클리닉 Top 20에는
                    3곳(#6 국립재활원·#17 서울재활병원·#20 명지춘혜재활병원)이 있습니다.
                  </p>
                  <a className="btn small" href={href('/evidence/#control')}>
                    3중 대조표 · 반론 검증 보기 →
                  </a>
                </div>
                <div className="bias-controls" aria-label="질문 편향 3중 대조 요약">
                  <div className="bias-card">
                    <p className="bc-tag">
                      대조 ① · 수술 질문 {s5.Q}개 · {s5.N}답
                    </p>
                    <p className="bc-line">
                      <span>재활을 말한 답</span>
                      <b>
                        {s5.any}/{s5.N} <i>{pctText(s5.any, s5.N)}</i>
                      </b>
                    </p>
                    <p className="bc-line red">
                      <span>본문에 재활 시설 이름 나온 답</span>
                      <b>
                        {s5.namedAnswers}/{s5.N} <i>0%</i>
                      </b>
                    </p>
                    <p className="bc-line">
                      <span>이름을 댄 병원 {s5.distinctEntities}곳 중 ‘재활’</span>
                      <b>{s5.rehabNamedDistinct}곳</b>
                    </p>
                  </div>
                  <div className="bias-card">
                    <p className="bc-tag">
                      대조 ② · 비수술·통증·전체 {wd.Q}질문 · {wd.N}답
                    </p>
                    <p className="bc-line">
                      <span>재활을 말한 답</span>
                      <b>
                        {wd.any}/{wd.N} <i>{pctText(wd.any, wd.N)}</i>
                      </b>
                    </p>
                    <p className="bc-line red">
                      <span>본문에 재활 시설 이름 나온 답</span>
                      <b>
                        {wd.named}/{wd.N} <i>{pctText(wd.named, wd.N)}</i>
                      </b>
                    </p>
                    <p className="bc-line">
                      <span>이름을 댄 병원 {wd.distinctEntities}곳 중 ‘재활’</span>
                      <b>4곳</b>
                    </p>
                  </div>
                  <div className="bias-card">
                    <p className="bc-tag">대조 ③ · GenRank.com 순위표 Top 20</p>
                    <p className="bc-line red">
                      <span>
                        정형외과({fr.ortho.total})·척추({fr.spine.total})
                      </span>
                      <b>
                        ‘재활’ 0곳 <i>최고 #{fr.ortho.highest}</i>
                      </b>
                    </p>
                    <p className="bc-line good">
                      <span>병원·클리닉({fr.healthcare.total}) Top 20</span>
                      <b>‘재활’ 3곳</b>
                    </p>
                    <p className="bc-names">#6 국립재활원 · #17 서울재활병원 · #20 명지춘혜재활병원</p>
                  </div>
                </div>
              </div>

              <div className="bias-reversal" id="reversal">
                <p className="bp-kicker">반전 발견 — “이름에 ‘재활’이 없으면, 정말 재활의학과도 없을까?”</p>
                <h3 className="br-h">
                  ‘재활’이라는 이름이 붙은 곳은 0곳 — 심평원 등재 기관명 단일 일치 후보{' '}
                  <span className="hl-ink">{cmS.matchedSingle}개</span>
                </h3>
                <p className="bp-text">
                  AI가 수술 질문 5개에서 이름으로 부른 고유 엔티티 <strong>{cmS.namedEntities}개</strong>(언급 {cmS.namedEntityMentions}회)를 건강보험심사평가원
                  「전국 병의원 및 약국 현황」({FAC_META.as_of} 기준)의 진료과목 ‘재활의학과’ 등재 의료기관 {num(FAC_META.count)}곳과 공백을 제거한
                  <strong> 이름 완전 일치</strong>로 대조했습니다. 이름에 ‘재활’이 들어간 곳은 0곳이었지만, 심평원 등재 기관명 단일 일치 후보는 <strong>{cmS.matchedSingle}곳</strong>이었습니다. 같은 이름의 기관이 여러 곳인 {cmS.ambiguousNameCount}개
                  이름은 확정하지 않고 ‘복수 후보(주소 확인 필요)’로 표시했으며, 이름이 다른 {cmS.noNameMatch}개는 별칭 매칭을 하지 않아 확정하지 않았습니다.
                </p>

                <div className="cm-bar" role="img" aria-label={`AI가 이름을 부른 고유 엔티티 ${cmS.namedEntities}개: 재활의학과 등재 명칭 후보 ${cmS.matchedSingle}곳, 동명 복수 후보 ${cmS.ambiguousNameCount}개, 명칭 불일치 ${cmS.noNameMatch}개`}>
                  <span className="cm-seg good" style={{ width: cmSeg(cmS.matchedSingle) }}>
                    <b>{cmS.matchedSingle}</b> 재활의학과 등재 명칭 후보
                  </span>
                  <span className="cm-seg warn" style={{ width: cmSeg(cmS.ambiguousNameCount) }} title={`동명 복수 후보 ${cmS.ambiguousNameCount}개(${cmS.ambiguousCandidateRows}곳 후보)`} />
                  <span className="cm-seg muted" style={{ width: cmSeg(cmS.noNameMatch) }}>
                    <b>{cmS.noNameMatch}</b> 명칭 불일치
                  </span>
                </div>
                <ul className="cm-legend">
                  <li>
                    <i className="dot good" /> 심평원 ‘재활의학과’ 등재 · 단일 명칭 일치 <b>{cmS.matchedSingle}곳</b> (분모: AI가 부른 고유 엔티티{' '}
                    {cmS.namedEntities}개)
                  </li>
                  <li>
                    <i className="dot warn" /> 동명 복수 후보(주소 확인 필요) <b>{cmS.ambiguousNameCount}개</b> —{' '}
                    {cmAmb.map((a: any) => `${a.aiName}(${a.candidates.length}곳 후보)`).join(', ')}
                  </li>
                  <li>
                    <i className="dot muted" /> 이름 불일치(별칭 매칭 안 함) <b>{cmS.noNameMatch}개</b> — 예: {cmS.noMatchExamples.slice(0, 4).join(', ')}
                  </li>
                </ul>

                <details className="cm-details">
                  <summary>확인된 {cmS.matchedSingle}곳 목록 보기 (이름에는 ‘재활’이 없지만 심평원에 재활의학과가 등재된 기관)</summary>
                  <ul className="cm-chips">
                    {cmConfirmed.map((f: any) => (
                      <li key={f.name}>
                        <b>{f.name}</b>
                        <span>
                          {f.l} · {f.s} {f.g}
                        </span>
                      </li>
                    ))}
                  </ul>
                </details>

                <div className="cm-details" style={{ border: '1px solid var(--rule)', background: 'var(--paper)', padding: '9px 12px', margin: '0 0 12px', fontSize: 13 }}>
                  <p style={{ margin: '0 0 6px', fontFamily: 'var(--mono)', fontSize: 10.5, letterSpacing: '0.06em', color: 'var(--ink-3)' }}>
                    세 지표의 분모는 서로 다릅니다 — 섞지 않습니다
                  </p>
                  <ul className="limits" style={{ margin: 0 }}>
                    <li>
                      <b>A. 재활 관련 표현 언급</b> — 답 {s5.N}편 기준: 4단어 통합(재활·물리치료·도수치료·운동치료) {s5.any}/{s5.N} · ‘재활’
                      낱말만 {s5.재활}/{s5.N}
                    </li>
                    <li>
                      <b>B. 기관명에 ‘재활’ 문자열</b> — AI가 부른 고유 엔티티 {cmS.namedEntities}개 기준: {cmS.namesWithRehabWord}개 (본문에 ‘재활’ 시설명이 나온 답
                      도 {s5.namedAnswers}/{s5.N})
                    </li>
                    <li>
                      <b>C. 재활의학과 등재 목록 대조</b> — 같은 {cmS.namedEntities}개 기준: 단일 명칭 일치 {cmS.matchedSingle} · 동명 복수 후보{' '}
                      {cmS.ambiguousNameCount} · 일치 없음 {cmS.noNameMatch}. 심평원 {num(FAC_META.count)}곳은 전국 모집단 수이며 30답의 분모가 아닙니다.
                    </li>
                  </ul>
                </div>

                <div className="br-actions">
                  <Link className="btn primary" to="/evidence/#breakthrough">
                    검증 방식 · 63 vs 69 해소 · 94행 동명 정리 보기 →
                  </Link>
                  <Link className="btn" to="/facilities/">
                    지역별 재활·물리치료 기관 찾기 →
                  </Link>
                </div>
                <p className="br-qlinks">
                  <span>질문별 근거 슬라이스:</span>
                  {surgeryQs.map((q: any) => (
                    <Link key={q.slug} to={`/q/${q.slug}/`}>
                      {q.text.replace(' 추천해 줘', '').replace(' 추천해줘', '')}
                    </Link>
                  ))}
                </p>

                <div className="bias-public">
                  <div>
                    <p className="bp-kicker">0곳의 반대편 — 심평원 공공데이터</p>
                    <p className="bp-text">
                      건강보험심사평가원 「전국 병의원 및 약국 현황」({FAC_META.as_of} 기준)에는 진료과목 ‘재활의학과’를 둔 의료기관이 전국{' '}
                      <strong>{num(FAC_META.count)}곳</strong> 있습니다. AI가 이름을 댄 0곳 대신, 시·도·시·군·구로 내 동네 재활의학과를 찾고
                      방문 전 확인할 전화번호까지 이어서 볼 수 있습니다.
                    </p>
                  </div>
                  <Link className="btn primary" to="/facilities/">
                    지역별 재활·물리치료 기관 찾기 →
                  </Link>
                </div>
              </div>
            </div>
          </section>

          {/* ---------------- 01 CHART ---------------- */}
          <section id="chart" className="section wrap" aria-labelledby="chart-title">
            <div className="sec-head">
              <span className="sec-no">01</span>
              <div>
                <h2 id="chart-title">어디를 수술하나요? — 일곱 부위 차트</h2>
                <p className="sec-sub">
                  몸의 관절을 누르면 그 부위 질문에 AI 6곳이 어떻게 답했는지 — 재활 낱말이 나온 답은 몇 편인지, 답변 본문에 재활 시설 이름이
                  직접 나온 답은 몇 편인지 — 바로 열립니다.
                </p>
              </div>
            </div>

            <div className="chart-grid">
              <div className="plate figure-plate">
                <div className="plate-head">
                  <span>FIG. 01 — 뒤에서 본 몸통</span>
                  <span>일곱 관절 · 누르세요</span>
                </div>
                <AnatomyFigure selected={partId} onSelect={selectPart} />
                <div className="joint-tabs" role="tablist" aria-label="부위 선택">
                  {BODY_PARTS.map((b) => (
                    <button
                      key={b.id}
                      type="button"
                      role="tab"
                      aria-selected={partId === b.id}
                      className={`joint-tab ${partId === b.id ? 'on' : ''}`}
                      onClick={() => selectPart(b.id)}
                    >
                      <span className="jt-label">{b.label}</span>
                      <span className="jt-num">
                        {b.any}/{b.answers}
                      </span>
                      <span className={`jt-named ${b.named > 0 ? 'has' : ''}`}>이름 {b.named}</span>
                    </button>
                  ))}
                </div>
                <p className="plate-foot">
                  검정 숫자 = AI 답 중 ‘재활·물리·도수’ 낱말이 나온 편 수 / 빨강 = 답변 본문에 재활 시설 이름이 나온 편 수. 출처: GenRank.com · 측정 주{' '}
                  {META.weekStart} (방법론 {META.methodology})
                </p>
              </div>

              <BodyDossier part={part} />
            </div>
          </section>

          {/* ---------------- 02 TIMELINE ---------------- */}
          <section id="timeline" className="section wrap" aria-labelledby="timeline-title">
            <div className="sec-head">
              <span className="sec-no">02</span>
              <div>
                <h2 id="timeline-title">수술 후 D+0 → 4주 → 8주 → 12주</h2>
                <p className="sec-sub">
                  스크러버를 움직이면 그 시점에 해야 할 일이 바뀝니다. 수술·퇴원일을 넣으면 4주·8주·12주 점검일이 계산되고,
                  캘린더 파일(.ics)로 저장할 수 있습니다.
                </p>
              </div>
            </div>
            <Timeline
              stage={stage}
              setStage={setStage}
              surgeryDate={surgeryDate}
              setSurgeryDate={setSurgeryDate}
              region={region}
              checks={checks}
              toggleCheck={toggleCheck}
              onIcs={onIcs}
              onCopy={onCopy}
              onPrint={onPrint}
              status={status}
            />
          </section>

          {/* ---------------- 03 REGION ---------------- */}
          <section id="region" className="section wrap" aria-labelledby="region-title">
            <div className="sec-head">
              <span className="sec-no">03</span>
              <div>
                <h2 id="region-title">내 동네는 어떤가요? — 지역 72곳</h2>
                <p className="sec-sub">
                  정형외과 지역 질문은 전국 {REGIONS.length}개 지역에서 측정됐습니다. 동네를 고르면 AI가 이름을 올린 병원,
                  답변 본문에 재활 시설 이름이 나온 곳, 인용 출처, PT 스튜디오 측정 여부를 보여 줍니다.
                </p>
              </div>
            </div>

            <div className="region-tools">
              <div className="quick-regions" role="group" aria-label="빠른 지역 선택">
                {QUICK.map((slug) => {
                  const r = regionBySlug(slug);
                  if (!r) return null;
                  return (
                    <button
                      key={slug}
                      type="button"
                      className={`quick-btn ${regionSlug === slug ? 'on' : ''}`}
                      aria-pressed={regionSlug === slug}
                      onClick={() => setRegionSlug(slug)}
                    >
                      {r.name} <span>{r.sido}</span>
                    </button>
                  );
                })}
              </div>
              <div className="select-row">
                <label className="select-label" htmlFor="region-select">
                  지역 직접 고르기
                </label>
                <select
                  id="region-select"
                  className="region-select"
                  value={regionSlug}
                  onChange={(e) => setRegionSlug(e.target.value)}
                >
                  {SIDO_ORDER.filter((s) => grouped[s]).map((s) => (
                    <optgroup key={s} label={s}>
                      {grouped[s].map((r: any) => (
                        <option key={r.slug} value={r.slug}>
                          {r.name} · {r.sido}
                        </option>
                      ))}
                    </optgroup>
                  ))}
                </select>
                <span className="region-count">
                  정형외과 {HOOK.regional.orth.regions}곳 측정 · PT 스튜디오 {HOOK.regional.pt.regions}곳 측정
                </span>
              </div>
            </div>

            <RegionPanel region={region} detailLink onCopyMemo={onCopyRegion} copyStatus={copyStatus} />
          </section>

          {/* ---------------- METHOD STRIP ---------------- */}
          <section className="method-strip wrap" aria-label="방법론 요약">
            <div>
              <p className="kicker">어떻게 셌나</p>
              <h2>한 주, AI 6곳, 질문 15개, 답 90편.</h2>
              <p className="sec-sub">
                GenRank.com API v2가 저장한 한국어 응답 원문(response_text)에서 ‘재활·물리치료·도수치료·운동치료·재활치료’를
                낱말로 세었고, 응답에 붙은 병원 엔티티 이름 중 ‘재활’이 들어간 곳을 따로 셌습니다. 공식 기준(Track A 급여 재활치료 · Track B
                도수치료 관리급여)은 GenRank 데이터와 섞지 않고 출처를 따로 적었습니다.
              </p>
            </div>
            <div className="method-links">
              <a className="btn" href={href('/evidence/')}>
                근거·방법론·한계 보기 →
              </a>
              <a className="btn" href={href('/regions/')}>
                지역 72곳 전체 보기 →
              </a>
              <p className="ms-disclaimer">
                진단·치료 처방이 아닌 재활 준비 정보입니다. 응급 상황은 119로. 수술·재활 결정은 담당 의사와 상의하세요.
              </p>
            </div>
          </section>
        </main>
        <Footer />
      </div>

      <PrintSheet region={region} surgeryDate={surgeryDate} checks={checks} selectedPart={part} />
      <span className="sr-only" data-doctor-questions={DOCTOR_QUESTIONS.length} data-checks={ALL_CHECK_ITEMS.length} />
    </>
  );
}
