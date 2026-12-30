import { Masthead, Footer } from '../components/Chrome';
import { ApiStatusBadge } from '../components/ApiStatusBadge';
import { Link } from '../lib/router';
import { BODY_PARTS, EVIDENCE, GR, HOOK, META, RANKINGS, pctText, num } from '../lib/data';
import { FAC_META } from '../lib/facilities';
import { CM_SURGERY, CM_AI, CM_LEGACY, CM } from '../lib/crossmatch';
import { TRACK_A, TRACK_B } from '../lib/tracks';

function BarRow({ label, count, denom, note, tone = 'ink' }: { label: string; count: number; denom: number; note?: string; tone?: 'ink' | 'red' | 'slate' }) {
  const w = Math.max(0.5, Math.round((count / denom) * 1000) / 10);
  return (
    <li className="bar-row">
      <span className="bar-label">
        {label}
        {note && <em>{note}</em>}
      </span>
      <span className="bar-track" aria-hidden="true">
        <span className={`bar-fill ${tone}`} style={{ width: `${w}%` }} />
      </span>
      <span className="bar-val">
        {num(count)} <span>({pctText(count, denom)})</span>
      </span>
    </li>
  );
}

function AnswerGrid({ total, filled, tone }: { total: number; filled: number; tone: 'ink' | 'red' }) {
  return (
    <span className={`answergrid ${tone}`} aria-hidden="true">
      {Array.from({ length: total }).map((_, i) => (
        <span key={i} className={`ag-cell ${i < filled ? 'on' : ''}`} />
      ))}
    </span>
  );
}

const PART_LABEL: Record<string, string> = Object.fromEntries(BODY_PARTS.map((b) => [b.id, b.label]));
// v1.2.1: one-decimal percentage for the 24/30 (80.0%) vs 25/30 (83.3%) rows.
const pct1 = (a: number, b: number) => `${((a / b) * 100).toFixed(1)}%`;

export default function EvidencePage() {
  const s5 = HOOK.surgery5;
  const wd = HOOK.wide;
  const reg = HOOK.regional;
  const fr = EVIDENCE.f2;
  const pol = EVIDENCE.policy;
  const cn = EVIDENCE.citationNational;
  const cr = EVIDENCE.citationRegional;
  const rehabQ = HOOK.contrast['healthcare-best-rehab'];
  const ptQ = HOOK.contrast['fitness-pt-best-rehabilitation-2'];
  const maxCite = Math.max(...cn.rows.map((r: any) => r.citations));
  const wordOnly = Math.max(0, wd.wordOnlyNoName - wd.deptOnly);
  const ns = wd.nonSurgery;
  const cmS = CM_SURGERY;
  const cmAi = CM_AI;
  const cmConfirmed: any[] = cmS.matchedFacilities || [];
  const cmAmb: any[] = cmS.ambiguousNames || [];
  const cmSeg = (n: number) => `${((n / cmS.namedEntities) * 100).toFixed(2)}%`;
  const aiResolved: any[] = cmAi.resolvedByRegion || [];
  const aiAmb: any[] = cmAi.ambiguousNames || [];
  const cmSnap: any = CM.snapshotCap || {};
  const cmHomonymTable: any[] = cmAi.homonymTable || [];

  return (
    <div className="app-screen">
      <Masthead />
      <main className="wrap page evidence">
        <nav className="crumbs" aria-label="위치">
          <Link to="/">홈</Link>
          <span aria-hidden="true">/</span>
          <span aria-current="page">근거 · 방법론</span>
        </nav>

        <header className="page-hero">
          <p className="kicker">근거 · 방법론 · 한계</p>
          <h1>
            한 주의 AI 답 90편을 읽고, <span className="hl-red">빈칸</span>을 세었다
          </h1>
          <p className="lede">
            모든 숫자는 GenRank.com API v2가 저장한 한국어 응답 원문에서 계산했습니다. 에디션 {META.weekStart} · 방법론{' '}
            {META.methodology} · AI 6곳(Claude Haiku 5.5, Gemini 3.5 Flash-Lite, GPT-6 Luna, Google AI Overviews, Naver AI
            Tab, Naver AI Briefing). 아래 표의 질문·병원 이름은 모두 GenRank.com의 실제 페이지로 이어집니다.
          </p>
          <p className="src-line">
            출처: GenRank.com · 측정 주 {META.weekStart} (방법론 {META.methodology}) · 2026-12-29 조회
          </p>
        </header>

        {/* ---- 4 headline numbers ---- */}
        <section className="stat4" aria-label="핵심 숫자 넷">
          <div className="stat-sheet">
            <span className="ss-n">{s5.any}<small>/{s5.N}편</small></span>
            <span className="ss-l">수술 질문 5개의 답 중 재활·물리·도수·운동치료 중 하나를 <b>말한</b> 답</span>
            <span className="ss-s">{pctText(s5.any, s5.N)} · ‘재활’ 낱말만 {s5.재활}/{s5.N} ({pct1(s5.재활, s5.N)})</span>
          </div>
          <div className="stat-sheet red">
            <span className="ss-n">{s5.namedAnswers}<small>/{s5.N}편</small></span>
            <span className="ss-l">이번 주 <b>답변 본문</b>에 재활 시설 이름이 나온 답 · AI가 이름을 부른 고유 엔티티 {s5.distinctEntities}곳 중 ‘재활’ {s5.rehabNamedDistinct}곳</span>
            <span className="ss-s">하지만 심평원 ‘재활의학과’ 등재 확인 <b>{cmS.matchedSingle}곳</b> (단일 명칭 일치) → 반전 검증</span>
          </div>
          <div className="stat-sheet">
            <span className="ss-n">{wd.any}<small>/{wd.N}편</small></span>
            <span className="ss-l">질문 15개로 넓히면 재활을 말한 답 — 그러나 <b>답변 본문</b>에 재활 시설 이름이 나온 답은 <b className="red">{wd.named}편</b></span>
            <span className="ss-s">{pctText(wd.any, wd.N)} 언급 → {pctText(wd.named, wd.N)} 이름 (병원 {wd.distinctEntities}곳 중 4곳, {pctText(4, wd.distinctEntities)})</span>
          </div>
          <div className="stat-sheet slate">
            <span className="ss-n">
              {fr.ortho.top20}<small> vs 3</small>
            </span>
            <span className="ss-l">정형외과·척추 순위 Top 20의 ‘재활’ 시설 <b>0곳</b> vs 병원·클리닉 Top 20 <b>3곳</b></span>
            <span className="ss-s">정형 최고 #{fr.ortho.highest} · 척추 최고 #{fr.spine.highest} · 병원·클리닉 #{fr.healthcare.highest} 국립재활원</span>
          </div>
        </section>

        {/* ---- question bias: explicit caveat + 3-way control comparison ---- */}
        <section className="ev-sec" id="control">
          <div className="sec-head">
            <span className="sec-no">반론</span>
            <div>
              <h2>“수술 잘하는 병원을 물었으니 당연한 것 아닌가?” — 질문 편향인지 3중으로 대조했다</h2>
              <p className="sec-sub">
                가장 먼저 나올 반론입니다. <b>질문 편향은 실제로 있습니다</b> — “수술 잘하는 병원”이라고 물으면 AI가 수술 병원을 먼저
                부르는 것은 자연스럽고, 그 자체만으로는 실패가 아닙니다. 이 앱이 세는 빈칸은 그다음입니다.
              </p>
            </div>
          </div>

          <div className="ev-split">
            <div className="ev-box caveat">
              <p className="ev-k">먼저 인정할 것 — 질문 편향은 있다</p>
              <p className="ev-p">
                “수술 잘하는 병원”이라고 물으면 수술을 잘하는 병원이 먼저 나오는 게 자연스럽습니다. 재활 시설이 안 나온 것만으로 이 답을
                실패라고 부르지는 않습니다.
              </p>
            </div>
            <div className="ev-box">
              <p className="ev-k red">그래도 남는 빈칸 — 말은 했는데, 이름은 없다</p>
              <p className="ev-p">
                그 {s5.N}편 중 <b>{s5.any}편({pctText(s5.any, s5.N)})이 스스로 “수술 후 재활이 중요합니다”</b>라고 먼저
                말했습니다(재활·물리·도수·운동치료 중 하나라도 언급 기준 · 그중 ‘재활’ 낱말만 {s5.재활}편 {pct1(s5.재활, s5.N)}). 그런데 그
                재활을 어느 시설에서 받는지 이름을 댄 답은 <b>{s5.namedAnswers}편</b>. 환자에게는 “재활이 중요하다”는 조언만 남고, 다음에 갈
                곳은 없었습니다.
              </p>
            </div>
          </div>

          <div className="control-grid" aria-label="질문 편향 3중 대조">
            <article className="control-card">
              <p className="cc-tag">대조 ① · 수술 질문</p>
              <p className="cc-h">
                수술 질문 {s5.Q}개 <span>{s5.N}답</span>
              </p>
              <dl className="cc-dl">
                <div>
                  <dt>재활·물리·도수·운동 중 하나라도 말한 답</dt>
                  <dd>
                    {s5.any}/{s5.N} <b>{pctText(s5.any, s5.N)}</b>
                  </dd>
                </div>
                <div>
                  <dt>그중 ‘재활’ 낱말이 나온 답</dt>
                  <dd>
                    {s5.재활}/{s5.N} <b>{pct1(s5.재활, s5.N)}</b>
                  </dd>
                </div>
                <div className="red">
                  <dt>본문에 재활 시설 이름이 나온 답</dt>
                  <dd>
                    {s5.namedAnswers}/{s5.N} <b>0%</b>
                  </dd>
                </div>
                <div>
                  <dt>이름을 댄 고유 병원</dt>
                  <dd>
                    {s5.distinctEntities}곳 중 ‘재활’ {s5.rehabNamedDistinct}곳
                  </dd>
                </div>
              </dl>
            </article>
            <article className="control-card">
              <p className="cc-tag">대조 ② · 질문을 넓혀도</p>
              <p className="cc-h">
                비수술·통증·전체 {wd.Q}질문 <span>{wd.N}답</span>
              </p>
              <dl className="cc-dl">
                <div>
                  <dt>재활을 말한 답</dt>
                  <dd>
                    {wd.any}/{wd.N} <b>{pctText(wd.any, wd.N)}</b>
                  </dd>
                </div>
                <div className="red">
                  <dt>본문에 재활 시설 이름이 나온 답</dt>
                  <dd>
                    {wd.named}/{wd.N} <b>{pctText(wd.named, wd.N)}</b>
                  </dd>
                </div>
                <div>
                  <dt>이름을 댄 고유 병원</dt>
                  <dd>{wd.distinctEntities}곳 중 ‘재활’ 4곳</dd>
                </div>
              </dl>
              <p className="cc-sub">
                수술 질문 5개를 빼고 비수술·통증 질문 {ns.Q}개({ns.N}답)만 보면: 재활 언급 {ns.any}/{ns.N} (
                {pctText(ns.any, ns.N)}) · 시설 이름 {ns.named}/{ns.N} ({pctText(ns.named, ns.N)})
              </p>
            </article>
            <article className="control-card">
              <p className="cc-tag">대조 ③ · 순위표</p>
              <p className="cc-h">
                정형외과·척추 vs 병원·클리닉 <span>Top 20</span>
              </p>
              <dl className="cc-dl">
                <div className="red">
                  <dt>
                    정형외과({fr.ortho.total})·척추({fr.spine.total}) Top 20·50
                  </dt>
                  <dd>
                    ‘재활’ <b>0곳</b> (최고 #{fr.combined.highest})
                  </dd>
                </div>
                <div className="good">
                  <dt>places-healthcare({fr.healthcare.total}) Top 20</dt>
                  <dd>
                    ‘재활’ <b>{fr.healthcare.top20}곳</b>
                  </dd>
                </div>
                <div>
                  <dt>병원·클리닉 Top 20 속 3곳</dt>
                  <dd className="cc-names">#6 국립재활원 · #17 서울재활병원 · #20 명지춘혜재활병원</dd>
                </div>
              </dl>
            </article>
          </div>

          <div className="tbl-wrap">
            <table className="tbl narrow">
              <caption>
                수술 질문 5개 — 질문별 ‘재활’ 낱말과 4단어 통합(재활·물리·도수·운동) 언급, 재활 시설 이름 (측정 주 {META.weekStart} · AI 6곳 · 각 6답) · 좁은 화면에서는 표를 좌우로 밀어 보세요
              </caption>
              <thead>
                <tr>
                  <th scope="col">질문 (GenRank.com 원문)</th>
                  <th scope="col">‘재활’ 낱말</th>
                  <th scope="col">4단어 통합(재활·물리·도수·운동)</th>
                  <th scope="col">재활 시설 이름(답변 본문)</th>
                </tr>
              </thead>
              <tbody>
                {s5.questions.map((q: any) => (
                  <tr key={q.slug} className={q.named === 0 ? 'zero-row' : ''}>
                    <th scope="row">
                      <a href={GR.question(q.slug)} target="_blank" rel="noopener noreferrer">
                        {q.text} ↗
                      </a>{' '}
                      <Link to={`/q/${q.slug}/`}>질문 페이지 →</Link>
                    </th>
                    <td>
                      {q.재활} / {q.answers}편
                    </td>
                    <td>
                      {q.any} / {q.answers}편
                    </td>
                    <td className={q.named > 0 ? 'hot' : 'zero'}>
                      {q.named} / {q.answers}편
                    </td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr>
                  <th scope="row">합계</th>
                  <td>
                    {s5.재활} / {s5.N}편 ({pct1(s5.재활, s5.N)})
                  </td>
                  <td>
                    {s5.any} / {s5.N}편 ({pct1(s5.any, s5.N)})
                  </td>
                  <td className="zero">
                    {s5.namedAnswers} / {s5.N}편 ({pctText(s5.namedAnswers, s5.N)})
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>
          <p className="ev-note">
            차이 1건: 손목·손가락 질문의 1편은 ‘재활’ 대신 ‘물리치료’를 언급함 — ‘재활’ 낱말만 {s5.재활}/{s5.N}편({pct1(s5.재활, s5.N)}),
            4단어 통합(재활·물리·도수·운동) {s5.any}/{s5.N}편({pct1(s5.any, s5.N)}).
          </p>

          <div className="ev-split">
            <div className="ev-box" id="facility-rule">
              <p className="ev-k">시설명 판정 기준 — ‘재활 시설 이름이 나온 답’을 어떻게 셨나</p>
              <p className="ev-p">
                각 답변에 GenRank.com API가 붙인 엔티티 목록(entities[])에서 <b>이름에 ‘재활’이 들어간 엔티티가 1곳 이상인 답</b>을
                셉니다. 사람이 원문을 읽고 수동으로 판정한 것이 아니라, API 엔티티 이름 문자열에 ‘재활’이 포함되는지로 자동
                판정했습니다.
              </p>
              <ul className="limits">
                <li>
                  <b>인정 범위</b>: 정식 의료기관명·약칭·원내 재활센터명 등 API가 엔티티로 붙인 명칭에 ‘재활’이 들어가면 포함합니다(예:
                  ‘굿본정형외과 재활의학과의원 을지로’, ‘연세밸런스재활의학과의원’).
                </li>
                <li>
                  <b>제외</b>: ‘재활 프로그램’, ‘재활 시스템’, ‘재활의학과’ 같은 일반 프로그램·진료과 명칭은 시설 엔티티가 아니므로
                  제외합니다(진료과 ‘재활의학과’만 언급한 답 11편은 따로 셉니다).
                </li>
                <li>
                  <b>중복 제거</b>: 같은 답변에서 같은 시설이 여러 번 나와도 답변 1편으로 세고, 여러 답변에 반복 언급된 시설은 시설
                  이름 기준 고유 집합으로 1곳으로 셉니다. 수술 질문 5개 30편 → 0곳·0회, 15질문 90편 → 4곳·4회({wd.distinctEntities}곳·{wd.entityMentions}회 중).
                </li>
                <li>
                  <b>주의</b>: 이름 기준 자동 판정이므로 이름에 ‘재활’이 없는 재활 시설(예: 일반 정형외과의 원내 재활센터)은 잡히지
                  않을 수 있고, 이름에 ‘재활’이 들어간 재활운동 스튜디오 등은 포함됩니다.
                </li>
              </ul>
              <p className="ev-note">
                원문 예시: “굿본정형외과 재활의학과의원 을지로 - 굿본정형외과 재활의학과의원 을지로 중구 을지로2가에 있으며…”(Naver AI
                Tab · 목디스크 질문). 다른 자동 판정 규칙은 build-data.py·스냅샷 스크립트의 엔티티 이름 포함 여부 한 가지입니다.
              </p>
            </div>
            <div className="ev-box" id="stat-scope">
              <p className="ev-k red">0/30 해석 — 이 숫자가 말하는 범위</p>
              <p className="ev-p">
                <b>
                  0/30은 “AI가 재활시설을 전혀 추천하지 않는다”는 뜻이 아니라, “해당 주간(2026-12-27)·해당 질문 5개·응답 표본
                  30편의 본문에 재활시설명이 직접 등장하지 않았다”는 뜻입니다.
                </b>{' '}
                이 한 주의 스냅샷을 그대로 읽어야 하고, “AI는 재활 시설을 추천하지 않는다”는 일반 명제로 확대하지 않습니다.
              </p>
              <p className="ev-k" style={{ marginTop: 14 }}>표본 독립성 주의</p>
              <p className="ev-p">
                30편은 같은 AI 6곳에 유사한 ‘수술’ 질문 5개를 반복한 응답이라 서로 독립적인 30개 관측치가 아닙니다(같은 모델의 응답끼리
                상관될 수 있음). {s5.any}/{s5.N}({pctText(s5.any, s5.N)})·0/30을 전체 AI나 전체 질문의 특성으로 일반화하지 않습니다.
              </p>
            </div>
          </div>

          <p className="ev-note">
            세 대조는 모두 같은 주(측정 주 {META.weekStart})의 GenRank.com 데이터에서 계산했습니다. ‘재활 전문병원’을 직접 물은 질문에서는
            반대로 {rehabQ.answers}답 모두가 재활 시설 {rehabQ.namedDistinct}곳을 이름으로 불렀습니다(<a href="#f2">F2</a>). 질문이
            바뀌면 AI도 이름을 댄다는 뜻이고, ‘수술’ 질문에서 이름이 빠진 것은 질문 편향만으로 설명되지 않습니다.
          </p>
        </section>

        {/* ---- F1 surgery 5 ---- */}
        <section className="ev-sec" id="f1-surgery">
          <div className="sec-head">
            <span className="sec-no">F1</span>
            <div>
              <h2>수술 질문 5개 × AI 6곳 = 30편 — “말은 하지만, 이름은 없다”</h2>
              <p className="sec-sub">
                제목에 ‘수술’이 들어가고 ‘비수술’은 아닌 전국 활성 질문 5개입니다. 30편 모두 status ok. 이 5개가 이 앱의 주 후크입니다.
              </p>
            </div>
          </div>

          <div className="ev-split">
            <div className="ev-box">
              <p className="ev-k">재활·물리·도수치료를 말한 답</p>
              <div className="ag-wrap">
                <AnswerGrid total={s5.N} filled={s5.any} tone="ink" />
                <span className="ag-n">
                  {s5.any} / {s5.N}편 <b>{pctText(s5.any, s5.N)}</b>
                </span>
              </div>
              <p className="ev-k red">이번 주 답변 본문에 재활 시설 이름이 직접 나온 답</p>
              <div className="ag-wrap">
                <AnswerGrid total={s5.N} filled={s5.namedAnswers} tone="red" />
                <span className="ag-n red">
                  {s5.namedAnswers} / {s5.N}편 <b>0%</b>
                </span>
              </div>
              <ul className="bar-list tight">
                <BarRow label="‘재활’이라는 낱말" count={s5.재활} denom={s5.N} tone="ink" />
                <BarRow label="‘물리치료’" count={s5.물리치료} denom={s5.N} tone="ink" />
                <BarRow label="‘도수치료’" count={s5.도수치료} denom={s5.N} tone="ink" />
              </ul>
            </div>

            <div className="ev-box">
              <p className="ev-k">AI가 이름을 부른 병원 {s5.distinctEntities}곳 · {s5.entityMentions}회 언급 → ‘재활’ 이름 0곳</p>
              <p className="ev-p">
                AI는 “수술 후 재활까지 이어갈 수 있는지”, “재활 시스템이 중요합니다”라고 반복하지만, 그 재활을 어느 시설에서
                받는지는 한 곳도 이름을 대지 않았습니다. 30편의 상위 언급 병원은 서울아산병원(16) · 서울대학교병원(14) ·
                삼성서울병원(13) · 서울성모병원(7) · 세브란스(7) 순으로 모두 수술 병원입니다.
              </p>
              <p className="ev-p">
                반대로 ‘재활 전문병원’을 직접 물은 질문 <a href={GR.question(rehabQ.slug)} target="_blank" rel="noopener noreferrer">“{rehabQ.text}” ↗</a>
                에서는 6답 모두가 재활 시설 {rehabQ.namedDistinct}곳을 이름으로 불렀습니다. 물었을 때만 답한다는 뜻입니다.
              </p>
            </div>
          </div>

          <div className="tbl-wrap">
            <table className="tbl">
              <caption>수술 질문 5개 — 질문별 답 수와 낱말·이름 (측정 주 {META.weekStart}, AI 6곳) · 좁은 화면에서는 표를 좌우로 밀어 보세요</caption>
              <thead>
                <tr>
                  <th scope="col">질문 (GenRank.com 원문)</th>
                  <th scope="col">답</th>
                  <th scope="col">재활 언급</th>
                  <th scope="col">재활</th>
                  <th scope="col">물리치료</th>
                  <th scope="col">도수치료</th>
                  <th scope="col">본문에 시설 이름</th>
                </tr>
              </thead>
              <tbody>
                {s5.questions.map((q: any) => (
                  <tr key={q.slug} className={q.named === 0 ? 'zero-row' : ''}>
                    <th scope="row">
                      <a href={GR.question(q.slug)} target="_blank" rel="noopener noreferrer">
                        {q.text} ↗
                      </a>{' '}
                      <Link to={`/q/${q.slug}/`}>질문 페이지 →</Link>
                    </th>
                    <td>{q.answers}</td>
                    <td>{q.any}</td>
                    <td>{q.재활}</td>
                    <td>{q.물리치료}</td>
                    <td>{q.도수치료}</td>
                    <td className={q.named > 0 ? 'hot' : 'zero'}>{q.named}편</td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr>
                  <th scope="row">합계</th>
                  <td>{s5.N}</td>
                  <td>{s5.any}</td>
                  <td>{s5.재활}</td>
                  <td>{s5.물리치료}</td>
                  <td>{s5.도수치료}</td>
                  <td className="zero">0편</td>
                </tr>
              </tfoot>
            </table>
          </div>
        </section>

        {/* ---- F1 wide ---- */}
        <section className="ev-sec" id="f1-wide">
          <div className="sec-head">
            <span className="sec-no">F1+</span>
            <div>
              <h2>정형외과·척추 활성 질문 15개 · 답 90편 — 넓혀도 이름은 4편</h2>
              <p className="sec-sub">
                정형외과 활성 8 + 척추 활성 7 = 15질문. 6 AI × 15 = 90편 중 정상 응답 88편, 빈 응답 2편(Google AI Overviews,
                어깨·척추 질문 각 1편).
              </p>
            </div>
          </div>

          <div className="ev-split">
            <div className="ev-box">
              <p className="ev-k">90편에서 나온 낱말 (답 기준, %) </p>
              <ul className="bar-list">
                <BarRow label="재활" count={54} denom={90} tone="ink" />
                <BarRow label="물리치료" count={24} denom={90} tone="ink" />
                <BarRow label="도수치료" count={20} denom={90} tone="ink" />
                <BarRow label="재활치료" count={13} denom={90} tone="ink" />
                <BarRow label="운동치료" count={8} denom={90} tone="ink" />
                <li className="bar-rule" />
                <BarRow label="위 다섯 중 하나라도" count={wd.any} denom={90} tone="ink" />
                <BarRow label="답변 본문에 재활 시설 이름이 나온 답" count={wd.named} denom={90} tone="red" />
              </ul>
              <p className="ev-note">
                이름을 댄 고유 엔티티 {wd.distinctEntities}곳 · {wd.entityMentions}회 언급 중 ‘재활’ 시설은 <b>4곳 · 4회(고유 {pctText(4, wd.distinctEntities)} · 언급 {pctText(4, wd.entityMentions)})</b> — 연세밸런스재활의학과의원,
                부평드림재활의학과의원, 굿본정형외과 재활의학과의원 을지로, 연세Y재활의학과의원.
              </p>
            </div>
            <div className="ev-box">
              <p className="ev-k">90편 분해</p>
              <ul className="decomp">
                <li><b>{wd.named}편</b> 답변 본문에 재활 시설 이름을 냄</li>
                <li><b>{wd.deptOnly}편</b> 진료과 ‘재활의학과’만 언급</li>
                <li><b>{wordOnly}편</b> 낱말만 쓰고 장소는 안 부름</li>
                <li><b>{wd.noTerm}편</b> 재활 낱말 없음 (그중 5편은 “어느 지역에서 찾으세요?”만 되물음)</li>
              </ul>
              <p className="ev-note">
                네 칸의 합은 {wd.N}편. 낱말은 쓰지만 시설 이름은 없는 답은 {wd.wordOnlyNoName}편(진료과만 {wd.deptOnly} + 낱말만{' '}
                {wordOnly})입니다. 병원을 한 곳도 이름 대지 않은 정상 답 9편. ‘답변 본문에 재활 시설 이름이 나온 답’은 그 답변에 붙은
                병원 데이터(엔티티) 중 이름에 ‘재활’이 들어간 곳이 있는 답을 셌습니다. 질문 단위 엔티티 기록에는 순위권 밖 재활 시설이 더
                잡힐 수 있어 따로 셉니다.
              </p>
            </div>
          </div>

          <div className="tbl-wrap">
            <table className="tbl">
              <caption>15질문 — 질문별 답 수와 재활 낱말·이름 (측정 주 {META.weekStart}) · 좁은 화면에서는 표를 좌우로 밀어 보세요</caption>
              <thead>
                <tr>
                  <th scope="col">질문 (GenRank.com 원문)</th>
                  <th scope="col">부위</th>
                  <th scope="col">답</th>
                  <th scope="col">정상</th>
                  <th scope="col">재활 언급</th>
                  <th scope="col">재활</th>
                  <th scope="col">물리</th>
                  <th scope="col">도수</th>
                  <th scope="col">본문에 시설 이름</th>
                </tr>
              </thead>
              <tbody>
                {wd.questions.map((q: any) => (
                  <tr key={q.slug} className={q.named === 0 ? 'zero-row' : ''}>
                    <th scope="row">
                      <a href={GR.question(q.slug)} target="_blank" rel="noopener noreferrer">
                        {q.text} ↗
                      </a>
                    </th>
                    <td>{q.part ? <Link to={`/body/${q.part}/`}>{PART_LABEL[q.part]}</Link> : '—'}</td>
                    <td>{q.answers}</td>
                    <td>{q.ok}</td>
                    <td>{q.any}</td>
                    <td>{q.재활}</td>
                    <td>{q.물리치료}</td>
                    <td>{q.도수치료}</td>
                    <td className={q.named > 0 ? 'hot' : 'zero'}>{q.named}편</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="tbl-wrap">
            <table className="tbl narrow">
              <caption>AI 6곳별 — 15답 중 재활을 말한 답 / 답변 본문에 재활 시설 이름이 나온 답 · 좁은 화면에서는 표를 좌우로 밀어 보세요</caption>
              <thead>
                <tr>
                  <th scope="col">AI 서비스</th>
                  <th scope="col">답</th>
                  <th scope="col">재활·물리·도수 언급</th>
                  <th scope="col">‘재활’ 낱말</th>
                  <th scope="col">본문에 시설 이름</th>
                </tr>
              </thead>
              <tbody>
                {wd.models.map((m: any) => (
                  <tr key={m.id}>
                    <th scope="row">{m.name}</th>
                    <td>{m.answers}</td>
                    <td>{m.any}</td>
                    <td>{m.재활}</td>
                    <td className={m.named > 0 ? 'hot' : 'zero'}>{m.named}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        {/* ---- F2 ---- */}
        <section className="ev-sec" id="f2">
          <div className="sec-head">
            <span className="sec-no">F2</span>
            <div>
              <h2>순위표에서도 ‘재활’은 20위 밖 — 병원·클리닉에는 6위로 있다</h2>
              <p className="sec-sub">
                GenRank.com 2026-12-27 랭킹 전체에서 이름에 ‘재활’이 들어간 브랜드를 셌습니다. 정형외과·척추에서는 468개 엔트리
                중 25개(고유 22곳), 그러나 Top 20·Top 50에는 0곳입니다.
              </p>
            </div>
          </div>

          <div className="tbl-wrap">
            <table className="tbl">
              <caption>카테고리별 ‘재활’ 이름 브랜드 (2026-12-27 랭킹) · 좁은 화면에서는 표를 좌우로 밀어 보세요</caption>
              <thead>
                <tr>
                  <th scope="col">카테고리</th>
                  <th scope="col">전체</th>
                  <th scope="col">‘재활’ 이름</th>
                  <th scope="col">최고 순위</th>
                  <th scope="col">Top 20</th>
                  <th scope="col">GenRank.com</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <th scope="row">정형외과</th>
                  <td>{fr.ortho.total}</td>
                  <td>{fr.ortho.rehab}</td>
                  <td>#{fr.ortho.highest} 부평드림재활의학과의원</td>
                  <td className="zero">{fr.ortho.top20}</td>
                  <td><a href={GR.category('services-health-orthopedics')} target="_blank" rel="noopener noreferrer">c/services-health-orthopedics ↗</a></td>
                </tr>
                <tr>
                  <th scope="row">척추관절 병원</th>
                  <td>{fr.spine.total}</td>
                  <td>{fr.spine.rehab}</td>
                  <td>#{fr.spine.highest} 시청역에이엠재활의학과의원</td>
                  <td className="zero">{fr.spine.top20}</td>
                  <td><a href={GR.category('services-health-spine')} target="_blank" rel="noopener noreferrer">c/services-health-spine ↗</a></td>
                </tr>
                <tr>
                  <th scope="row">정형+척추 합계</th>
                  <td>{fr.combined.entries} <small>(고유 {fr.combined.distinct})</small></td>
                  <td>{fr.combined.rehabEntries} <small>(고유 {fr.combined.rehabDistinct})</small></td>
                  <td>#{fr.combined.highest}</td>
                  <td className="zero">{fr.combined.top20}</td>
                  <td><small>Top 50도 0곳</small></td>
                </tr>
                <tr className="hl-row">
                  <th scope="row">병원 및 클리닉</th>
                  <td>{fr.healthcare.total}</td>
                  <td>{fr.healthcare.rehab}</td>
                  <td>#{fr.healthcare.highest} 국립재활원</td>
                  <td className="hot">{fr.healthcare.top20}</td>
                  <td><a href={GR.category('places-healthcare')} target="_blank" rel="noopener noreferrer">c/places-healthcare ↗</a></td>
                </tr>
                <tr>
                  <th scope="row">PT 스튜디오</th>
                  <td>{fr.pt.total}</td>
                  <td>{fr.pt.rehab}</td>
                  <td>#{fr.pt.highest} 시나브로 재활운동전문스튜디오 광주점</td>
                  <td>{fr.pt.top20}</td>
                  <td><a href={GR.category('services-fitness-pt')} target="_blank" rel="noopener noreferrer">c/services-fitness-pt ↗</a></td>
                </tr>
              </tbody>
            </table>
          </div>

          <div className="ev-split three">
            <div className="ev-box">
              <p className="ev-k">병원 및 클리닉 Top 20 속 ‘재활’</p>
              <ol className="rk-list">
                {RANKINGS['places-healthcare'].rehab.filter((r: any) => r.rank <= 20).map((r: any) => (
                  <li key={r.slug}>
                    <span className="rk-rank">#{r.rank}</span>
                    <a href={GR.entity(r.slug)} target="_blank" rel="noopener noreferrer">{r.name} ↗</a>
                    <span className="rk-score">{r.score}</span>
                  </li>
                ))}
              </ol>
              <p className="ev-note">‘재활 전문병원’ 질문의 4주 상위: {rehabQ.top.slice(0, 6).map((e: any) => `${e.name} ${e.mentions}`).join(' · ')}</p>
              <p className="ev-note">
                <a href={GR.question(rehabQ.slug)} target="_blank" rel="noopener noreferrer">“{rehabQ.text}” — 답 {rehabQ.answers}편 · 답변 본문에 재활 시설 이름이 나온 답 {rehabQ.named}편 ↗</a>
              </p>
            </div>
            <div className="ev-box">
              <p className="ev-k">정형외과 상위 ‘재활’ 시설 (최고가 #63)</p>
              <ol className="rk-list">
                {RANKINGS['services-health-orthopedics'].rehab.slice(0, 6).map((r: any) => (
                  <li key={r.slug}>
                    <span className="rk-rank">#{r.rank}</span>
                    <a href={GR.entity(r.slug)} target="_blank" rel="noopener noreferrer">{r.name} ↗</a>
                    <span className="rk-score">{r.score}</span>
                  </li>
                ))}
              </ol>
              <p className="ev-k" style={{ marginTop: 18 }}>척추 상위 ‘재활’ 시설 (최고가 #86)</p>
              <ol className="rk-list">
                {RANKINGS['services-health-spine'].rehab.slice(0, 4).map((r: any) => (
                  <li key={r.slug}>
                    <span className="rk-rank">#{r.rank}</span>
                    <a href={GR.entity(r.slug)} target="_blank" rel="noopener noreferrer">{r.name} ↗</a>
                    <span className="rk-score">{r.score}</span>
                  </li>
                ))}
              </ol>
            </div>
            <div className="ev-box">
              <p className="ev-k">재활 운동 PT 질문은 이름을 12곳 부름</p>
              <ol className="rk-list">
                {ptQ.top.slice(0, 6).map((e: any) => (
                  <li key={e.name}>
                    <span className="rk-rank">{e.mentions}</span>
                    <a href={GR.entity(e.slug)} target="_blank" rel="noopener noreferrer">{e.name} ↗</a>
                  </li>
                ))}
              </ol>
              <p className="ev-note">
                <a href={GR.question(ptQ.slug)} target="_blank" rel="noopener noreferrer">“{ptQ.text}” — 답 {ptQ.answers}편 · 답변 본문에 재활 시설 이름이 나온 답 {ptQ.named}편 ↗</a>.
                운동 기능 회복을 묻는 질문에서만 재활 이름이 나옵니다.
              </p>
              <p className="ev-note">
                PT 스튜디오 랭킹 {fr.pt.total}곳 중 ‘재활’ 이름 {fr.pt.rehab}곳, Top 20에 {fr.pt.top20}곳(#{fr.pt.highest} 시나브로
                재활운동전문스튜디오 광주점).
              </p>
            </div>
          </div>
        </section>

        {/* ---- F3 ---- */}
        <section className="ev-sec" id="f3">
          <div className="sec-head">
            <span className="sec-no">F3</span>
            <div>
              <h2>전국은 병원 홈페이지, 지역은 네이버·리뷰 — 출처가 뒤집힌다</h2>
              <p className="sec-sub">
                같은 정형외과·척추 질문의 답변이 인용한 출처를 도메인 단위로 분류했습니다. 전국 15질문 90편의 인용 {num(cn.total)}건,
                지역 72곳 432답의 인용 {num(cr.total)}건.
              </p>
            </div>
          </div>

          <div className="ev-split">
            <div className="ev-box">
              <p className="ev-k">전국 15질문 · 인용 {num(cn.total)}건 · 고유 URL 444 · 고유 도메인 {cn.domains}</p>
              <ul className="bar-list">
                {cn.rows.map((r: any) => (
                  <BarRow key={r.key} label={r.label} note={r.note} count={r.citations} denom={cn.total} tone={r.key === 'hospital' || r.key === 'naver' ? 'ink' : 'slate'} />
                ))}
              </ul>
              <p className="ev-note">
                정형외과·척추 답은 병원 자체 홈페이지를 가장 많이 인용합니다({pctText(268, 522)}). 리뷰·중개 플랫폼은 3.6%이고
                my-doctor.io·cashdoc.me는 <b>0건</b>입니다.
              </p>
            </div>
            <div className="ev-box">
              <p className="ev-k">지역 72곳 · 인용 {num(cr.total)}건 · 고유 URL 2,633 · 고유 도메인 {cr.domains}</p>
              <ul className="bar-list">
                {cr.rows.map((r: any) => (
                  <BarRow key={r.key} label={r.label} note={r.note} count={r.citations} denom={cr.total} tone={r.key === 'naver' || r.key === 'review' ? 'red' : 'slate'} />
                ))}
              </ul>
              <p className="ev-note">
                지역 질문으로 내려가면 네이버가 {pctText(1281, 2889)}, 리뷰·중개가 {pctText(409, 2889)}로 뒤집힙니다. my-doctor.io
                191건 · modoodoc 124건 · cashdoc 64건. 전국 답변이 병원이 쓴 말을 옮긴다면, 지역 답변은 지도·블로그·중개 목록을
                옮깁니다.
              </p>
            </div>
          </div>

          <div className="ev-box" id="f3-denominator" style={{ marginTop: 14 }}>
            <p className="ev-k red">분모 구분 — 출처 비율을 읽는 기준</p>
            <p className="ev-p">
              본 분석의 출처 비율은 인용 발생 건수 기준이며 동일 URL의 반복 인용을 독립적인 출처로 간주하지 않습니다. 별도로 고유 URL
              및 고유 도메인 수를 공개하여 출처 다양성과 인용 빈도를 구분합니다. 지역별 인용량 차이도 존재하므로 전국 단위와 지역
              단위의 비율을 동일한 모집단의 직접 비교로 해석하지 않습니다.
            </p>
          </div>
          <p className="ev-note wide">
            전국 상위 인용 도메인: {cn.rows[0].note} · {cn.rows[1].note}. 지역 상위 도메인:{' '}
            {reg.orth.topDomains.slice(0, 6).map(([d, c]: [string, number]) => `${d} ${c}`).join(' · ')}. 분류는 도메인 단위 수동
            규칙이며 API type(other 301/522)과 교차 확인했습니다.
          </p>
          <div className="ev-box" id="f3-scope" style={{ marginTop: 14 }}>
            <p className="ev-k">검증 범위 — 출처 역전을 읽을 때 함께 볼 것</p>
            <ul className="limits">
              <li>
                <b>수집 단위</b>: 답변 1편의 citations[] 배열 항목 1건을 인용 1건으로 셀습니다(전국 90편 중 85편·522건, 지역 72곳
                432답·2,889건). 한 답변 안에 같은 URL이 중복으로 들어간 경우는 없었습니다.
              </li>
              <li>
                <b>중복 URL 제거</b>: URL 단위 중복 제거는 하지 않았고, 같은 URL이 여러 답변에 인용되면 답변마다 1건으로 셀니다(전국
                522건 중 고유 URL 444개, 지역 2,889건 중 고유 URL 2,633개). 고유 도메인만 도메인 이름 기준으로 중복을 제거해
                셀습니다(전국 215개·지역 582개).
              </li>
              <li>
                <b>출처 분류 기준</b>: 도메인 단위 수동 규칙입니다. 전국은 9버킷(네이버=*.naver.com, 유튜브, 공공·공식, 학술·백과,
                미디어, 리뷰·중개·예약, 기타 플랫폼, genrank.com 자체 인용, 그 외 병원·의원 자체 홈페이지 등), 지역은 4버킷(네이버,
                리뷰·중개 5개 플랫폼(my-doctor.io·modoodoc.com·cashdoc.me·goodoc.co.kr·soonwidot.co.kr), 유튜브, 그 외)으로만
                나눠 전국과 지역의 분류 입도가 다릅니다. 그래서 버킷을 1:1 비교하지 않고 ‘네이버’와 ‘리뷰·중개’의 비중 방향 차이만
                봅니다.
              </li>
              <li>
                <b>지역별 수집량 차이</b>: 지역은 72곳 모두 질문 1개 × AI 6곳 = 6답으로 같지만, 지역당 인용 수는 26~60건(중앙값
                40건)으로 지역·질문에 따라 다릅니다. 인용이 많은 지역이 합계에서 더 큰 비중을 차지하며 가중치 보정은 하지
                않았습니다.
              </li>
              <li>분류는 API type(other 301/522)과 교차 확인했지만 전국·지역 모두 사람이 각 인용을 개별 검수한 것은 아닙니다.</li>
            </ul>
          </div>
        </section>

        {/* ---- F4 regional gap ---- */}
        <section className="ev-sec" id="regional">
          <div className="sec-head">
            <span className="sec-no">F4</span>
            <div>
              <h2>지역 72곳 432답 — 재활 낱말은 67%, 답변 본문에 시설 이름이 나온 답은 50답</h2>
              <p className="sec-sub">정형외과 지역 질문 {reg.orth.regions}곳 · PT 지역 질문 {reg.pt.regions}곳을 따로 셌습니다.</p>
            </div>
          </div>
          <div className="tbl-wrap">
            <table className="tbl">
              <caption>지역 질문 집계 (측정 주 {META.weekStart}) · 좁은 화면에서는 표를 좌우로 밀어 보세요</caption>
              <thead>
                <tr>
                  <th scope="col">구분</th>
                  <th scope="col">지역</th>
                  <th scope="col">답</th>
                  <th scope="col">재활 언급</th>
                  <th scope="col">이름 댄 답</th>
                  <th scope="col">Top 5에 ‘재활’</th>
                  <th scope="col">Top 20에 ‘재활’</th>
                  <th scope="col">인용</th>
                  <th scope="col">네이버</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <th scope="row">정형외과</th>
                  <td>{reg.orth.regions}</td>
                  <td>{reg.orth.answers}</td>
                  <td>{reg.orth.any} ({pctText(reg.orth.any, reg.orth.answers)})</td>
                  <td>{reg.orth.namedAnswers}답</td>
                  <td>{reg.orth.top5RehabRegions}/{reg.orth.regions}</td>
                  <td>{reg.orth.top20RehabRegions}/{reg.orth.regions}</td>
                  <td>{num(reg.orth.citations)}</td>
                  <td>{pctText(reg.orth.naver, reg.orth.citations)}</td>
                </tr>
                <tr>
                  <th scope="row">PT 스튜디오</th>
                  <td>{reg.pt.regions}</td>
                  <td>{reg.pt.answers}</td>
                  <td>{reg.pt.any} ({pctText(reg.pt.any, reg.pt.answers)})</td>
                  <td>{reg.pt.namedAnswers}답</td>
                  <td>{reg.pt.top5RehabRegions}/{reg.pt.regions}</td>
                  <td>{reg.pt.top20RehabRegions}/{reg.pt.regions}</td>
                  <td>{num(reg.pt.citations)}</td>
                  <td>{pctText(reg.pt.naver, reg.pt.citations)}</td>
                </tr>
              </tbody>
            </table>
          </div>
          <p className="ev-note wide">
            <Link to="/regions/">지역 {reg.orth.regions}곳 전체 목록</Link>에서 각 동네의 답을 볼 수 있습니다. 정형외과 지역 질문 {reg.orth.regions}곳 중
            PT 스튜디오 질문이 함께 측정된 곳은 {reg.pt.regions}곳이며, 나머지 {reg.orth.regions - reg.pt.regions}곳은 “이 동네는 아직 PT 측정 전”으로
            표시됩니다(예: 서울 은평구).
          </p>
        </section>

        {/* ---- official policy: Track A benefit rehab vs Track B manual-therapy managed benefit ---- */}
        <section className="ev-sec" id="policy">
          <div className="sec-head">
            <span className="sec-no">공식</span>
            <div>
              <h2>AI 답변과 섞지 않은 공식 기준 — Track A 급여 재활치료, Track B 도수치료 관리급여</h2>
              <p className="sec-sub">
                수술 후 재활은 의학적 필요성에 따라 시행하는 <b>건강보험 급여 재활치료(Track A)</b>부터 확인합니다.{' '}
                <b>도수치료 관리급여(Track B)</b>는 그와 별도로 선택해 받는 제도입니다. 아래 숫자는 GenRank.com 데이터가 아니라 보건복지부
                고시와 보도자료, 건강보험심사평가원 안내에서 확인한 공식 기준입니다. 출처를 따로 적었습니다.
              </p>
            </div>
          </div>
          <div className="track-split wide">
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
          <p className="track-subhead">
            Track B · 도수치료 관리급여 숫자 ({pol.effective} 시행 · {pol.notices.join(' · ')})
          </p>
          <div className="pol-grid">
            <div className="pol-cell">
              <span className="pol-n">{num(pol.fee)}원</span>
              <span className="pol-l">도수치료 1회 · {pol.durationMin}분 · 1회 수가</span>
            </div>
            <div className="pol-cell red">
              <span className="pol-n">본인부담률 {Math.round(pol.patientShare * 100)}%</span>
              <span className="pol-l">단순 계산상 약 {num(pol.patientPay)}원(반올림) · 실제 본인부담액은 의료기관 확인</span>
            </div>
            <div className="pol-cell">
              <span className="pol-n">1일 {pol.perDay}회 · 주 {pol.perWeek}회 · 연 {pol.perYear}회</span>
              <span className="pol-l">일반 인정 기준 (도수치료 기준)</span>
            </div>
            <div className="pol-cell slate">
              <span className="pol-n">연간 총 {pol.exceptionPerYear}회</span>
              <span className="pol-l">관절 구축·강직 뚜렷한 소견 시 · 기존 15회 포함(자동 인정 아님)</span>
            </div>
          </div>
          <div className="ev-policy-copy">
            <p>
              “{pol.excerpt}” — 보건복지부 보도자료(2026-07-01). 이 24회는 기존 15회를 포함한 연간 총 횟수입니다.
            </p>
            <p>{TRACK_A.lead} {TRACK_A.ask}</p>
            <p>
              위 숫자는 모두 <strong>Track B 도수치료 관리급여(별도 제도)</strong>의 기준입니다. 급여 재활치료(Track A)의 본인부담률·횟수는
              진단, 기관 종별, 산정 기준에 따라 다르므로 이 숫자로 대신할 수 없습니다 — 담당 의사·원무과에 확인하세요.
            </p>
            <p>
              <strong>비용.</strong> {TRACK_B.cost}
            </p>
            <p>
              <strong>선행 원칙과 예외.</strong> {TRACK_B.principle} {TRACK_B.earlyException}
            </p>
            <p>
              <strong>연간 총 24회.</strong> {TRACK_B.exception}
            </p>
            <p>
              <strong>인정 기준 초과.</strong> {TRACK_B.overLimit}
            </p>
            <p>
              의료기관은 도수치료 시행 전 도수치료관리시스템 등으로 이용 횟수를 확인하고 효과 평가·치료 기록을 남겨야 합니다.
              피로회복·체형교정 등 개인적 필요에 따른 도수치료는 건강보험·실손보험이 적용되지 않는 전액 본인부담입니다.
            </p>
            <p className="pol-src">
              근거: {pol.notices.join(' · ')} ({pol.effective} 시행) ·{' '}
              <a href={pol.sources[0].url} target="_blank" rel="noopener noreferrer">
                보건복지부 보도자료 (korea.kr) ↗
              </a>{' '}
              ·{' '}
              <a href={pol.sources[1].url} target="_blank" rel="noopener noreferrer">
                건강보험심사평가원 공지 (hira.or.kr) ↗
              </a>
            </p>
          </div>
        </section>

        {/* ---- breakthrough: '재활' name 0 vs actual 재활의학과 ---- */}
        <section className="ev-sec" id="breakthrough">
          <div className="sec-head">
            <span className="sec-no">반전</span>
            <div>
              <h2>
                “이름에 ‘재활’이 없으면, 정말 재활의학과도 없을까?” — {cmS.namedEntities}개를 심평원 {num(FAC_META.count)}곳과 대조했다
              </h2>
              <p className="sec-sub">
                AI가 수술 질문 5개에서 이름으로 부른 고유 엔티티 {cmS.namedEntities}개(언급 {cmS.namedEntityMentions}회) 중 이름에 ‘재활’이 들어간 곳은{' '}
                <b className="red">0곳</b>이었습니다. 그 {cmS.namedEntities}개를 심평원 「전국 병의원 및 약국 현황」({FAC_META.as_of} 기준)의 진료과목
                ‘재활의학과’ 등재 의료기관 {num(FAC_META.count)}곳과 대조하니, 이름에 ‘재활’이 없어도 실제로 ‘재활의학과’를 둔 기관이
                확인됐습니다. 과장하지 않기 위해 5가지로 나눠 셉니다 — 기관 식별 확인 · 단일 명칭 후보 · 동명 복수 후보 · 일치 없음 · 데이터 부족.
              </p>
            </div>
          </div>

          <div className="cm-hero">
            <p className="cm-claim">
              ‘재활’이라는 이름이 붙은 곳은 <b className="red">0곳</b> — 하지만 실제 ‘재활의학과’를 둔 곳은 확인 결과{' '}
              <b className="good">{cmS.matchedSingle}곳</b> 있었다
            </p>
            <div
              className="cm-bar"
              role="img"
              aria-label={`AI가 이름을 부른 고유 엔티티 ${cmS.namedEntities}개: 재활의학과 등재 단일 명칭 후보 ${cmS.matchedSingle}곳, 동명 복수 후보 ${cmS.ambiguousNameCount}개, 명칭 불일치 ${cmS.noNameMatch}개`}
            >
              <span className="cm-seg good" style={{ width: cmSeg(cmS.matchedSingle) }}>
                <b>{cmS.matchedSingle}</b> 재활의학과 등재 확인
              </span>
              <span className="cm-seg warn" style={{ width: cmSeg(cmS.ambiguousNameCount) }} />
              <span className="cm-seg muted" style={{ width: cmSeg(cmS.noNameMatch) }}>
                <b>{cmS.noNameMatch}</b> 명칭 불일치
              </span>
            </div>
            <ul className="cm-legend">
              <li>
                <i className="dot good" /> 단일 명칭 후보 = 심평원 ‘재활의학과’ 등재 기관과 이름이 1곳만 일치 <b>{cmS.matchedSingle}곳</b> (종별:{' '}
                {Object.entries(cmS.matchedSingleLevels).map(([k, v]) => `${k} ${v}`).join(' · ')})
              </li>
              <li>
                <i className="dot warn" /> 동명 복수 후보(주소 확인 필요) <b>{cmS.ambiguousNameCount}개</b> —{' '}
                {cmAmb.map((a: any) => `${a.aiName}(심평원 ${a.candidates.length}곳 후보)`).join(', ')}
              </li>
              <li>
                <i className="dot muted" /> 일치 없음 <b>{cmS.noNameMatch}개</b> — 예: {cmS.noMatchExamples.join(', ')}
              </li>
            </ul>
          </div>

          <h3 className="q-h2">세 지표는 분모가 다릅니다 — 합치지 않습니다</h3>
          <div className="metric-abc">
            <article className="abc-card">
              <h3>A. 재활 관련 표현 언급 여부</h3>
              <span className="abc-n">
                {s5.any} / {s5.N}편
              </span>
              <span className="abc-den">분모: 수술 질문 5개 × AI 6곳 = 답 {s5.N}편</span>
              4단어 통합(재활·물리치료·도수치료·운동치료) <b>{s5.any}/{s5.N}</b> ({pct1(s5.any, s5.N)}) · ‘재활’ 낱말만 <b>{s5.재활}/{s5.N}</b> (
              {pct1(s5.재활, s5.N)}). 두 기준을 항상 병기하며, 차이 1건은 손목·손가락 질문의 ‘물리치료’ 언급입니다.
            </article>
            <article className="abc-card">
              <h3>B. 기관명에 ‘재활’ 문자열 포함 여부</h3>
              <span className="abc-n">
                {cmS.namesWithRehabWord} / {cmS.namedEntities}개
              </span>
              <span className="abc-den">분모: AI가 이름을 부른 고유 엔티티 {cmS.namedEntities}개</span>
              규칙: GenRank API가 답변에 붙인 엔티티 <b>이름 문자열에 ‘재활’이 포함</b>되는지만 봅니다. 같은 규칙으로 답변 본문에 ‘재활’ 시설명이
              나온 답은 <b>{s5.namedAnswers}/{s5.N}편</b>입니다.
            </article>
            <article className="abc-card">
              <h3>C. 해당 기관의 실제 ‘재활의학과’ 신고 여부</h3>
              <span className="abc-n">
                {cmS.matchedSingle} / {cmS.namedEntities}개
              </span>
              <span className="abc-den">분모: 같은 고유 엔티티 {cmS.namedEntities}개 (심평원 {num(FAC_META.count)}곳은 분모가 아님)</span>
              공백 제거 이름 완전 일치로 심평원 ‘재활의학과’ 등재 목록(전국 {num(FAC_META.count)}곳 = 모집단 수)과 대조 → 단일 명칭 후보{' '}
              {cmS.matchedSingle} · 동명 복수 후보 {cmS.ambiguousNameCount} · 일치 없음 {cmS.noNameMatch}.{' '}
              <b>{num(FAC_META.count)}곳은 전국 모집단 크기이며 30답의 분모로 쓰지 않습니다.</b>
            </article>
          </div>

          <p className="ev-k">판정 5분류 — 수술 질문 5개의 고유 엔티티 {cmS.namedEntities}개</p>
          <div className="cm-class-grid">
            <div className="cm-class id">
              <b>{cmS.classification.identified}</b>
              <span>기관 식별 확인 — 이름 + 지역·주소 문맥 일치</span>
            </div>
            <div className="cm-class cand">
              <b>{cmS.classification.singleCandidate}</b>
              <span>단일 명칭 후보 — 이름 1곳 일치, 지역 문맥 없음(확정 아님)</span>
            </div>
            <div className="cm-class amb">
              <b>{cmS.classification.ambiguous}</b>
              <span>동명 복수 후보 — {cmAmb.map((a: any) => `${a.aiName} · 후보 ${a.candidates.length}곳`).join(', ') || '없음'}</span>
            </div>
            <div className="cm-class none">
              <b>{cmS.classification.noMatch}</b>
              <span>일치 없음 — 심평원 재활의학과 목록에 같은 이름 없음</span>
            </div>
            <div className="cm-class ins">
              <b>{cmS.classification.insufficient}</b>
              <span>데이터 부족 — 판정에 필요한 소재·문맥 부족</span>
            </div>
          </div>
          <p className="ev-note">
            {cmS.classificationNote} ‘일치 없음’은 “재활의학과가 없다”는 뜻이 아닙니다. 이 목록은 심평원에 ‘재활의학과’가 등재된 기관만 담고 있어,
            공식명이 다른 기관(예: 서울아산병원 → 재단법인아산사회복지재단 서울아산병원)은 여기서 잡히지 않습니다. 별칭 매칭으로 숫자를 부풀리지
            않았습니다.
          </p>

          <div className="ev-split">
            <div className="ev-box">
              <p className="ev-k">검증 규칙 — 누구나 같은 숫자를 재현할 수 있게</p>
              <ul className="limits">
                <li>
                  <b>정규화</b>: 이름에서 <b>공백만 제거</b>합니다(<code>norm(s) = re.sub(r'\s+', '', s)</code>). 별칭·괄호 제거·부분 일치는 하지
                  않습니다.
                </li>
                <li>
                  <b>AI 이름</b>: <code>data/snapshot/response_entities.json</code> — D0 원본 raw 응답 30편 각각에 붙은 <code>entities[]</code>를
                  이름별로 집계한 전체 목록(고유 <b>{cmS.namedEntities}개</b> · 언급 <b>{cmS.namedEntityMentions}회</b>, 비의료 엔티티 ‘119’ 1개
                  포함).
                </li>
                <li>
                  <b>심평원</b>: <code>src/data/facilities.json</code> — 진료과목 ‘재활의학과’ 등재 {num(FAC_META.count)}곳(한방재활의학과 제외),{' '}
                  <code>norm(기관명)</code> 완전 일치.
                </li>
                <li>
                  <b>판정</b>: 이름이 1곳만 일치해도 지역·주소 문맥이 없으면 <b>단일 명칭 후보</b>(확정 아님) · 이름 + GenRank 지역·주소 문맥까지
                  1곳으로 좁혀지면 <b>기관 식별 확인</b> · 같은 이름이 여러 곳이고 문맥으로 갈리지 않으면 <b>동명 복수 후보(주소 확인 필요)</b> ·
                  이름이 목록에 없으면 <b>일치 없음</b> · 문맥과 HIRA 소재지가 어긋나면 <b>데이터 부족</b>.
                </li>
                <li>
                  <b>재현</b>: <code>python3 scripts/build-crossmatch.py</code> → <code>src/data/crossmatch.json</code> · <code>npm test</code>가 같은
                  수를 다시 계산해 검증합니다.
                </li>
              </ul>
            </div>
            <div className="ev-box" id="why-69-63">
              <p className="ev-k red">69 vs 63 — 차이의 정확한 원인 (원본 raw로 확인)</p>
              <p className="ev-p">
                <b>69곳 · 164회는 오류가 아니라 전체 수치</b>입니다. D0 원본 raw의 응답 30편 각각에 붙은 <code>entities[]</code>를 모두 세면 164개
                항목 · 고유 69개 이름입니다. 반면 <code>national_questions.json</code>의 <code>entities_this_week</code>는{' '}
                <b>질문당 상위 20개 이름으로 잘라 저장</b>한 목록이라 63개 · 156회로 적게 잡힙니다. 다섯 수술 질문 중 네 개는 20개 이하라
                같았고,{' '}
                <b>
                  ‘{cmSnap.surgery?.affectedQuestion?.text}’
                </b>{' '}
                질문만 raw {cmSnap.surgery?.affectedQuestion?.rawNames}개 · {cmSnap.surgery?.affectedQuestion?.rawMentions}회 → 저장{' '}
                {cmSnap.surgery?.affectedQuestion?.storedNames}개 · {cmSnap.surgery?.affectedQuestion?.storedMentions}회로 잘렸습니다. 잘린 이름은{' '}
                {(cmSnap.surgery?.affectedQuestion?.rawOnlyNames || []).map((x: any) => `${x.name}(${x.count})`).join(', ')}입니다.
              </p>
              <p className="ev-note">
                고유 기준 차이 {cmSnap.surgery?.fullNames} − {cmSnap.surgery?.snapshotNames} = {cmSnap.surgery?.missingNameCount}개 이름 ·{' '}
                {cmSnap.surgery?.fullMentions} − {cmSnap.surgery?.snapshotMentions} = {cmSnap.surgery?.missingMentions}회. 잘린 6개 중
                ‘가톨릭대학교 은평성모병원’은 심평원 ‘재활의학과’ 등재 기관과 일치해, 단일 명칭 후보가 20곳 → {cmS.matchedSingle}곳으로 늘었습니다.
                지운 기관도, 지어낸 기관도 없습니다. 같은 방식으로 15질문은 전체 {wd.distinctEntities}곳 · {wd.entityMentions}회 vs 상한 목록{' '}
                {cmSnap.wide?.snapshotNames}곳 · {cmSnap.wide?.snapshotMentions}회(차이 {cmSnap.wide?.missingNameCount}개 이름 ·{' '}
                {cmSnap.wide?.missingMentions}회)입니다.
              </p>
            </div>
          </div>

          <div className="ev-split" style={{ marginTop: 14 }}>
            <div className="ev-box">
              <p className="ev-k">단일 명칭 후보 — 심평원 ‘재활의학과’ 등재가 이름으로 확인된 {cmS.matchedSingle}곳</p>
              <div className="tbl-wrap">
                <table className="tbl narrow cm-tbl">
                  <caption>
                    AI가 수술 질문 5개에서 이름으로 부른 곳 중 심평원 ‘재활의학과’ 등재 기관과 공백 제거 이름이 1곳만 일치한 기관
                  </caption>
                  <thead>
                    <tr>
                      <th scope="col">AI가 부른 이름 (전부 ‘재활’ 없음)</th>
                      <th scope="col">종별</th>
                      <th scope="col">지역</th>
                      <th scope="col">주소</th>
                    </tr>
                  </thead>
                  <tbody>
                    {cmConfirmed.map((f: any) => (
                      <tr key={f.name}>
                        <th scope="row">{f.name}</th>
                        <td>{f.l}</td>
                        <td>
                          {f.s} {f.g}
                        </td>
                        <td>{f.a}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <p className="ev-note">
                이름에 ‘재활’이 하나도 없는데 심평원에 ‘재활의학과’가 등재된 기관입니다. 전국 질문이라 지역·주소 문맥이 없어 ‘단일 명칭
                후보’로 두었습니다 — 방문 전 전화로 재활의학과 진료·수술 후 재활 프로그램 운영 여부를 확인하세요.
              </p>
            </div>
            <div className="ev-box">
              <p className="ev-k">
                확정하지 않은 것 — 동명 복수 후보 {cmS.ambiguousNameCount}개 · 일치 없음 {cmS.noNameMatch}개 · 데이터 부족{' '}
                {cmS.classification.insufficient}개
              </p>
              {cmAmb.map((a: any) => (
                <div key={a.aiName} className="cm-amb">
                  <p className="ev-p">
                    <b>{a.aiName}</b> — 심평원에 같은 이름이 {a.candidates.length}곳 있어{' '}
                    <span className="fac-ai amb">동명 복수 후보(주소 확인 필요)</span>
                  </p>
                  <ul className="limits">
                    {a.candidates.map((c: any) => (
                      <li key={c.a}>
                        {c.l} · {c.s} {c.g} · {c.a}
                        {c.t ? ` · ${c.t}` : ''}
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
              <p className="ev-p" style={{ marginTop: 10 }}>
                일치 없음 {cmS.noNameMatch}개는 확정하지 않았습니다. 예를 들어 서울아산병원은 심평원 등재명이 ‘재단법인아산사회복지재단
                서울아산병원’처럼 법인명이 붙어 있어 공백 제거 완전 일치로는 잡히지 않습니다. 별칭·법인명 매칭을 하면 숫자가 커질 수 있지만,
                부풀리지 않기 위해 하지 않았습니다.
              </p>
              <p className="ev-note">일치 없음 예: {cmS.noMatchExamples.join(', ')}</p>
            </div>
          </div>

          <div className="ev-split" style={{ marginTop: 14 }}>
            <div className="ev-box">
              <p className="ev-k">AI 기록 이름 일치 {cmAi.rowsBefore}행 → 5분류 (동명 {cmAi.homonymRowsBefore}행 재검증 포함)</p>
              <div className="cm-class-grid">
                <div className="cm-class id">
                  <b>{cmAi.classification.identified}</b>
                  <span>기관 식별 확인</span>
                </div>
                <div className="cm-class cand">
                  <b>{cmAi.classification.singleCandidate}</b>
                  <span>단일 명칭 후보</span>
                </div>
                <div className="cm-class amb">
                  <b>{cmAi.classification.ambiguous}</b>
                  <span>동명 복수 후보</span>
                </div>
                <div className="cm-class none">
                  <b>{cmAi.classification.noMatch}</b>
                  <span>일치 없음(지역 불일치 제외)</span>
                </div>
                <div className="cm-class ins">
                  <b>{cmAi.classification.insufficient}</b>
                  <span>데이터 부족</span>
                </div>
              </div>
              <p className="ev-p">
                GenRank.com 저장 데이터의 재활 시설 이름 {cmAi.aiNamesAll}개 중 심평원 ‘재활의학과’ 목록과 공백 제거 이름이 맞은 것은{' '}
                {cmAi.matchedNames}개 이름 · {cmAi.rowsBefore}행이었습니다. 그중 동명 기관 {cmAi.homonymNamesBefore}개 이름(
                {cmAi.homonymRowsBefore}행)은 지역 문맥으로 1곳만 남는 {cmAi.resolvedByRegion.length}개 이름만 ‘기관 식별 확인’으로 남기고, 지역과
                맞지 않는 {cmAi.removedFalseRows}행은 ‘일치 없음(제외)’으로 돌렸습니다. 단독 일치 이름 중 지역 문맥까지 맞는 56행은 ‘기관 식별
                확인’, 지역 문맥이 없는 10행은 ‘단일 명칭 후보’, 지역이 어긋난 1행(온트재활의학과의원)은 ‘데이터 부족’입니다. 동명 기관을
                지역·주소 없이 자동 확정한 행은 0행입니다.
              </p>
              <Link className="btn small" to="/facilities/?type=ai">
                /facilities/에서 AI 기록 행 보기 →
              </Link>
            </div>
            <div className="ev-box">
              <p className="ev-k">지역 문맥으로 확인한 동명 기관 {cmAi.resolvedByRegion.length}개 · 데이터 부족 {cmAi.insufficient.length}행</p>
              <ul className="limits">
                {aiResolved.map((r: any) => (
                  <li key={r.name}>
                    <b>{r.name}</b> ← GenRank 지역 ‘{r.regionName}’ → {r.chosen.s} {r.chosen.g} {r.chosen.l} (후보 {r.candidateCount}곳 중 1곳)
                  </li>
                ))}
              </ul>
              {aiAmb.map((a: any) => (
                <p key={a.name} className="ev-note">
                  <span className="fac-ai amb">동명 복수 후보(주소 확인 필요)</span> {a.name} —{' '}
                  {a.candidates.map((c: any) => `${c.s} ${c.g} ${c.l}`).join(' / ')} ({a.candidates.length}곳)
                </p>
              ))}
              {(cmAi.insufficient || []).map((x: any) => (
                <p key={x.name} className="ev-note">
                  <span className="fac-ai ins">데이터 부족</span> {x.name} — {x.reason} (GenRank 지역{' '}
                  {(x.regionContext || []).map((c: any) => c.name || c).join(', ')} · 심평원 {x.hira.s} {x.hira.g})
                </p>
              ))}
            </div>
          </div>

          <div className="ev-box" id="homonym-table" style={{ marginTop: 14 }}>
            <p className="ev-k">
              동명 기관 27행 전수 점검표 ({cmAi.homonymNamesBefore}개 이름 · {cmAi.homonymRowsBefore}행) — 지역·주소 문맥 없이 자동 확정 0행
            </p>
            <div className="tbl-wrap">
              <table className="tbl narrow cm-tbl">
                <caption>
                  이름이 같은 심평원 기관 27행 각각을 GenRank 지역 문맥(시·도·시·군·구)과 대조한 결과. 문맥이 1곳으로 좁힌 7행만 ‘기관 식별 확인’,
                  문맥이 없는 4행은 ‘동명 복수 후보(주소 확인 필요)’, 지역이 맞지 않는 16행은 ‘일치 없음(지역 불일치 제외)’.
                </caption>
                <thead>
                  <tr>
                    <th scope="col">이름</th>
                    <th scope="col">심평원 소재 · 종별</th>
                    <th scope="col">주소</th>
                    <th scope="col">GenRank 지역 문맥</th>
                    <th scope="col">판정</th>
                  </tr>
                </thead>
                <tbody>
                  {cmHomonymTable.map((r: any, i: number) => (
                    <tr key={`${r.name}-${r.s}-${r.g}-${i}`}>
                      <th scope="row">{r.name}</th>
                      <td>
                        {r.s} {r.g} · {r.l}
                      </td>
                      <td>{r.a}</td>
                      <td>
                        {r.regionContext && r.regionContext.length
                          ? r.regionContext.map((c: any) => `${c.name}(${c.sido})`).join(', ')
                          : '없음(부위 질문·순위표)'}
                      </td>
                      <td className={r.result === '기관 식별 확인' ? 'hot' : r.result.startsWith('동명') ? '' : 'zero'}>{r.result}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="ev-box" style={{ marginTop: 14 }}>
            <p className="ev-k">미측정 — 합성하지 않은 것 (Discovery #2)</p>
            <p className="ev-p">
              같은 주·같은 질문 조건에서 ‘재활의학과 보유 여부’별로 AI 언급률을 비교하는 동일 조건 대조군 데이터는 저장된 GenRank.com 스냅샷에
              없습니다. 이 비교는 <b>미측정</b>으로 표시하며, 어떤 추정치·합성 데이터도 만들어 넣지 않았습니다. 새 에디션에서 같은 조건의 비교
              데이터가 확보되면 그때 추가합니다.
            </p>
          </div>
        </section>

        {/* ---- public data: HIRA rehabilitation facility directory ---- */}
        <section className="ev-sec" id="public-data">
          <div className="sec-head">
            <span className="sec-no">공공</span>
            <div>
              <h2>AI 0곳 vs 심평원 공공데이터 {num(FAC_META.count)}곳 — 빈칸을 공공데이터로 채웠다</h2>
              <p className="sec-sub">
                GenRank.com 답변에서 이름이 나오지 않았다고 해서 동네에 재활 기관이 없는 것은 아닙니다. 건강보험심사평가원 「전국 병의원 및 약국
                현황」({FAC_META.as_of} 추출)에서 진료과목에 ‘재활의학과’를 둔 의료기관을 세니 {num(FAC_META.count)}곳이었습니다. 두 데이터를
                섞지 않고 출처를 따로 적어 대조하고, 같은 필터의 목록을 <Link to="/facilities/">/facilities/</Link>에 만들었습니다.
              </p>
            </div>
          </div>
          <div className="ev-split">
            <div className="ev-box">
              <p className="ev-k">두 출처의 대조 (섞지 않음)</p>
              <ul className="fac-source-list">
                <li>
                  <strong>GenRank.com</strong> · 측정 주 {META.weekStart}: 수술 질문 5개 × AI 6곳 = {HOOK.surgery5.N}답 중 답변 본문에 재활
                  시설 이름이 나온 답 <b className="red">{HOOK.surgery5.namedAnswers}편</b> · 이름을 댄 병원 {HOOK.surgery5.distinctEntities}곳
                  중 ‘재활’ {HOOK.surgery5.rehabNamedDistinct}곳
                </li>
                <li>
                  <strong>건강보험심사평가원</strong> · {FAC_META.as_of} 기준: 진료과목 ‘재활의학과’ 등재 의료기관{' '}
                  <b>{num(FAC_META.count)}곳</b> (한방재활의학과 제외)
                </li>
                <li>
                  종별: 의원 {num(FAC_META.byLevel['의원'])} · 요양병원 {num(FAC_META.byLevel['요양병원'])} · 병원 {num(FAC_META.byLevel['병원'])} ·
                  종합병원 {num(FAC_META.byLevel['종합병원'])} · 상급종합 {num(FAC_META.byLevel['상급종합'])} · 한방병원{' '}
                  {num(FAC_META.byLevel['한방병원'])} · 공공보건기관·정신병원 등{' '}
                  {num(
                    FAC_META.count -
                      (FAC_META.byLevel['의원'] || 0) -
                      (FAC_META.byLevel['요양병원'] || 0) -
                      (FAC_META.byLevel['병원'] || 0) -
                      (FAC_META.byLevel['종합병원'] || 0) -
                      (FAC_META.byLevel['상급종합'] || 0) -
                      (FAC_META.byLevel['한방병원'] || 0),
                  )}
                  곳
                </li>
                <li>
                  시·도: 서울 {num(FAC_META.bySido['서울'])} · 경기 {num(FAC_META.bySido['경기'])} · 부산 {num(FAC_META.bySido['부산'])} ·
                  대구 {num(FAC_META.bySido['대구'])} · 인천 {num(FAC_META.bySido['인천'])} · 경남 {num(FAC_META.bySido['경남'])} · 그 외 11개
                  시·도
                </li>
                <li>
                  GenRank.com 저장 데이터(지역·부위 질문 엔티티 기록·순위표)의 재활 시설 이름과 기관명이 공백 제거 후 완전 일치하는 곳:{' '}
                  <strong>확정 {num(FAC_META.aiMatched)}곳 + 동명 복수 후보 {num(FAC_META.aiAmbiguousRows)}행</strong> — 이는 AI 답변 본문 언급이 아닙니다
                  (<Link to="/evidence/#breakthrough">94행 → 동명 27행 재검증</Link>).
                </li>
                <li>물리치료실 병상을 1개 이상 신고한 기관: {num(FAC_META.bedsPositive)}곳</li>
              </ul>
            </div>
            <div className="ev-box">
              <p className="ev-k">출처 · 만들기 · 한계</p>
              <ul className="limits">
                <li>
                  출처: {FAC_META.source} — {FAC_META.dataset_title} ({FAC_META.as_of} 추출 · {FAC_META.registered} 등록 ·{' '}
                  {FAC_META.downloaded} 내려받음) ·{' '}
                  <a href={FAC_META.url} target="_blank" rel="noopener noreferrer">
                    data.go.kr/data/15051059 ↗
                  </a>
                </li>
                <li>이용허락: {FAC_META.license}</li>
                <li>거르기 기준: {FAC_META.criteria}. 기관 이름·주소·전화번호·좌표·병상수는 원본 값이고, 빈 값은 ‘미등재’로 둡니다.</li>
                {FAC_META.limitations.map((l: string, i: number) => (
                  <li key={i}>{l}</li>
                ))}
              </ul>
              <p className="ev-note">
                재현: <code>python3 scripts/build-facilities.py --download</code> → <code>src/data/facilities.json</code> →{' '}
                <code>npm run build</code>
              </p>
            </div>
          </div>
          <div className="ev-cta">
            <Link className="btn primary" to="/facilities/">
              지역별 재활·물리치료 기관 찾기 →
            </Link>
          </div>
        </section>

        {/* ---- GenRank.com API v2 connection & live status ---- */}
        <section className="ev-sec" id="api">
          <div className="sec-head">
            <span className="sec-no">API</span>
            <div>
              <h2>GenRank.com API v2 — 라이브 상태 배지와 스냅샷 폴백</h2>
              <p className="sec-sub">
                화면 오른쪽 위 배지가 지금 어느 경로로 데이터를 확인했는지 보여 줍니다. 브라우저는 GenRank.com을 직접 부르지 않습니다(API에
                CORS 헤더가 없고, 키를 페이지에 두면 공개됩니다). 같은 출처 서버 프록시가 응답하면 LIVE API, 정적 호스팅에서는 커밋된 실제 API
                확인 기록으로 SNAPSHOT FALLBACK을 표시합니다. 지어낸 실시간 응답은 없습니다.
              </p>
            </div>
          </div>
          <ApiStatusBadge variant="panel" />
          <div className="ev-split" style={{ marginTop: 14 }}>
            <div className="ev-box">
              <p className="ev-k">v2.0이 실제로 호출하는 API 경로 (전부 GET · language=ko)</p>
              <ul className="fac-source-list">
                <li>
                  <code>GET /api/v2/runs?language=ko&amp;weeks=2</code> — 주간 실행·완료 상태, 최신 완료 에디션
                </li>
                <li>
                  <code>GET /api/v2/categories/services-health-orthopedics/rankings?language=ko&amp;limit=3</code> — 정형외과 순위·에디션
                </li>
                <li>
                  <code>GET /api/v2/categories/services-health-spine/rankings?language=ko&amp;limit=1</code> — 척추 순위·총수
                </li>
                <li>
                  <code>GET /api/v2/categories/places-healthcare/rankings?language=ko&amp;limit=1</code> — 병원·클리닉 순위·총수
                </li>
                <li>
                  인증: <code>Authorization: Bearer $GENRANK_API_KEY</code> — 서버·스크립트 환경변수에만 두고 저장소·브라우저에 넣지 않습니다.
                </li>
                <li>
                  한도(문서): 분당 10회 · 하루 100회 · 한 달 1,000회(공모전 참가 키는 상향). 상태 확인 1회 = 1콜(같은 화면 배지 2개는 공유 캐시로 1콜), 주간 갱신 1회 = 4콜.
                </li>
                <li>
                  오류 처리: 401/403(키 중지) · 429(한도, Retry-After 표시) · 503(일시 장애) · 네트워크/5초 타임아웃을 배지에 오류 코드로
                  표시하고 저장된 스냅샷으로 계속 보여 줍니다.
                </li>
              </ul>
            </div>
            <div className="ev-box">
              <p className="ev-k">갱신·실행 방법</p>
              <ul className="fac-source-list">
                <li>
                  주간 갱신: <code>.github/workflows/weekly-refresh.yml</code> — 매주 월요일 12:00 KST. <code>GENRANK_API_KEY</code> 시크릿이
                  없으면 아무것도 하지 않고 안내만 남깁니다. 성공 시 바뀐 JSON만 커밋합니다.
                </li>
                <li>
                  수동 갱신: <code>GENRANK_API_KEY=… node scripts/fetch_genrank.mjs</code> →{' '}
                  <code>public/data/genrank-live.json</code> · <code>src/data/genrank-live.json</code>
                </li>
                <li>
                  로컬 LIVE 프록시: <code>GENRANK_API_KEY=… node scripts/live-server.mjs</code> → <code>/api/genrank/status</code> (1콜, 키는
                  서버에서만 사용)
                </li>
                <li>
                  정적 배포: <code>npm run build:pages</code> — 프록시가 없어 SNAPSHOT FALLBACK 배지로 표시되며, 마지막 실제 API 확인
                  시각·에디션을 함께 보여 줍니다.
                </li>
                <li>스냅샷 원본: <code>data/snapshot/</code> (D0 2026-12-29 수집) · 앱 데이터 <code>src/data/app-data.json</code></li>
              </ul>
            </div>
          </div>
        </section>

        {/* ---- method & limits ---- */}
        <section className="ev-sec" id="method">
          <div className="sec-head">
            <span className="sec-no">방법</span>
            <div>
              <h2>어떻게 측정했고, 무엇을 말하지 않는가</h2>
              <p className="sec-sub">{EVIDENCE.method.cadence}</p>
            </div>
          </div>
          <div className="ev-split">
            <div className="ev-box">
              <p className="ev-k">측정 패널 (AI 6곳 · 한국어)</p>
              <ul className="model-list">
                {EVIDENCE.method.panel.map((m: any) => (
                  <li key={m.name}>
                    <span>{m.name}</span>
                    <span className="ml-w">{Math.round(m.weight * 100)}%</span>
                  </li>
                ))}
              </ul>
              <p className="ev-note">{EVIDENCE.method.api}</p>
              <p className="ev-note">
                GenRank.com{' '}
                <a href={GR.question('health-orthopedics-best-shoulder')} target="_blank" rel="noopener noreferrer">질문 페이지 ↗</a> ·{' '}
                <a href={GR.category('services-health-orthopedics')} target="_blank" rel="noopener noreferrer">정형외과 카테고리 ↗</a> ·{' '}
                <a href="https://www.genrank.com/methodology" target="_blank" rel="noopener noreferrer">방법론 ↗</a>
              </p>
            </div>
            <div className="ev-box">
              <p className="ev-k">이 숫자가 말하지 않는 것</p>
              <ul className="limits">
                {EVIDENCE.limits.map((l: string, i: number) => (
                  <li key={i}>{l}</li>
                ))}
              </ul>
            </div>
          </div>
        </section>

        <div className="ev-cta">
          <Link className="btn primary" to="/">
            부위 차트로 돌아가기
          </Link>
          <Link className="btn" to="/regions/">
            지역 72곳
          </Link>
        </div>
      </main>
      <Footer />
    </div>
  );
}
