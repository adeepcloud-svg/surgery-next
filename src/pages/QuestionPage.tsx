import { useState } from 'react';
import { Masthead, Footer } from '../components/Chrome';
import { Link } from '../lib/router';
import { GR, META, bodyById, pctText, num, naverMap } from '../lib/data';
import { QUESTIONS, CM_SURGERY } from '../lib/crossmatch';
import { FAC_META } from '../lib/facilities';

const RESULT_CLASS: Record<string, string> = {
  '단일 명칭 후보': 'cand',
  '동명 복수 후보': 'amb',
  '일치 없음': 'none',
  '기관 식별 확인': 'ok',
};

/** Discovery #1 — interactive per-question explorer:
 *  AI 언급 기관 → 이름에 ‘재활’ 포함 여부 → 심평원 진료과 대조 → 사용자 확인 필요 사항 */
function Explorer({ q, cm }: { q: any; cm: any }) {
  const rows: any[] = cm.explorer || [];
  const [filter, setFilter] = useState<'all' | 'single' | 'amb' | 'none'>('all');
  const [open, setOpen] = useState<string | null>(null);
  const counts = {
    all: rows.length,
    single: rows.filter((r) => r.result === '단일 명칭 후보').length,
    amb: rows.filter((r) => r.result === '동명 복수 후보').length,
    none: rows.filter((r) => r.result === '일치 없음').length,
  };
  const shown = rows.filter((r) =>
    filter === 'all' ? true : filter === 'single' ? r.result === '단일 명칭 후보' : filter === 'amb' ? r.result === '동명 복수 후보' : r.result === '일치 없음',
  );
  return (
    <section className="q-explorer" id="explorer" aria-labelledby="qe-title">
      <h2 className="q-h2" id="qe-title">
        이 질문의 AI 언급 기관 {rows.length}개 — 이름 ‘재활’ 포함 여부 → 심평원 진료과 대조 → 내가 확인할 것
      </h2>
      <p className="ev-note" style={{ marginTop: 0 }}>
        필터를 골라 단계별로 확인하세요. ‘단일 명칭 후보’는 심평원 ‘재활의학과’ 등재 기관과 이름이 1곳만 일치한 것이고(지역 문맥이 없어 확정
        아님), ‘동명 복수 후보’는 같은 이름이 여러 곳이라 주소 확인이 필요한 경우입니다. ‘일치 없음’은 이 목록에 같은 이름이 없다는 뜻이지 재활의학과가
        없다는 뜻이 아닙니다.
      </p>
      <div className="qe-filters" role="group" aria-label="대조 결과 필터">
        {([
          ['all', '전체', counts.all],
          ['single', '재활의학과 등재 · 단일 명칭 후보', counts.single],
          ['amb', '동명 복수 후보(주소 확인 필요)', counts.amb],
          ['none', '일치 없음', counts.none],
        ] as const).map(([id, label, c]) => (
          <button key={id} type="button" className={`qe-btn ${filter === id ? 'on' : ''}`} aria-pressed={filter === id} onClick={() => setFilter(id)}>
            {label}
            <b>{c}</b>
          </button>
        ))}
      </div>
      <div className="tbl-wrap">
        <table className="qe-table">
          <thead>
            <tr>
              <th scope="col">① AI 언급 기관</th>
              <th scope="col">② 이름에 ‘재활’</th>
              <th scope="col">③ 심평원 진료과 대조</th>
              <th scope="col">④ 사용자 확인 필요 사항</th>
            </tr>
          </thead>
          <tbody>
            {shown.map((r) => (
              <tr key={r.name}>
                <td>
                  <span className="qe-name">{r.name}</span>
                  <span className="qe-step">답변 언급 {r.mentions}회</span>
                </td>
                <td>{r.hasRehabWord ? <span className="qe-badge amb">예</span> : <span className="qe-badge none">아니오</span>}</td>
                <td>
                  <span className={`qe-badge ${RESULT_CLASS[r.result] || 'none'}`}>{r.result}</span>
                  {r.hira && (
                    <span className="qe-step">
                      {r.hira.l} · {r.hira.s} {r.hira.g} · 재활의학과 등재
                    </span>
                  )}
                  {r.candidates && r.candidates.length > 1 && (
                    <>
                      <button type="button" className="qe-toggle" onClick={() => setOpen(open === r.name ? null : r.name)}>
                        {open === r.name ? '후보 닫기' : `후보 ${r.candidates.length}곳 보기`}
                      </button>
                      {open === r.name && (
                        <ul className="qe-cands">
                          {r.candidates.map((c: any) => (
                            <li key={c.a || c.name}>
                              {c.l} · {c.s} {c.g} · {c.a}
                              {c.t ? ` · ${c.t}` : ''}
                            </li>
                          ))}
                        </ul>
                      )}
                    </>
                  )}
                </td>
                <td className="qe-check">{r.check}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="qe-more">
        단일 명칭 후보 {counts.single} · 동명 복수 후보 {counts.amb} · 일치 없음 {counts.none} / 전체 {counts.all}개 · 공백 제거 이름 완전 일치 기준 ·
        심평원 {FAC_META.as_of}
      </p>
    </section>
  );
}

export default function QuestionPage({ q }: { q: any }) {
  const idx = QUESTIONS.findIndex((x) => x.slug === q.slug);
  const prev = QUESTIONS[(idx - 1 + QUESTIONS.length) % QUESTIONS.length];
  const next = QUESTIONS[(idx + 1) % QUESTIONS.length];
  const sameCat = QUESTIONS.filter((x) => x.cat === q.cat && x.slug !== q.slug).slice(0, 6);
  const body = q.bodyId ? bodyById(q.bodyId) : undefined;
  const terms = q.terms || {};
  const cm = q.crossmatch;
  const surgeryTotal = CM_SURGERY.namedEntities;

  return (
    <div className="app-screen">
      <Masthead />
      <main className="wrap page q-page">
        <nav className="crumbs" aria-label="위치">
          <Link to="/">홈</Link>
          <span aria-hidden="true">/</span>
          <Link to="/evidence/#breakthrough">질문별 근거</Link>
          <span aria-hidden="true">/</span>
          <span aria-current="page">{q.catLabel}</span>
        </nav>

        <header className="page-hero q-hero">
          <p className="kicker">
            {q.catLabel} · 질문별 근거 슬라이스 · 측정 주 {q.weekStart} (방법론 {q.methodology})
          </p>
          <h1>
            “{q.text}”
          </h1>
          <p className="lede">
            AI 6곳의 답 {q.answers}편(정상 {q.ok}편) 중 <strong>{q.any}편({pctText(q.any, q.answers)})</strong>이 재활·물리·도수·운동치료
            중 하나를 말했습니다. 그런데 이번 주 <b>답변 본문</b>에 재활 시설 이름이 직접 나온 답은{' '}
            <strong className={q.named > 0 ? '' : 'red'}>{q.named}편</strong>
            {q.named === 0 ? ' — 말은 했지만, 이름은 없었습니다.' : '였습니다.'}
          </p>
          <p className="src-line">
            출처: GenRank.com · 측정 주 {q.weekStart} (방법론 {q.methodology}) ·{' '}
            <a href={GR.question(q.slug)} target="_blank" rel="noopener noreferrer">
              GenRank.com 질문 원문 ↗
            </a>
          </p>
        </header>

        <section className="stat4 q-stats" aria-label="질문 핵심 숫자">
          <div className="stat-sheet">
            <span className="ss-n">
              {q.answers}
              <small>편</small>
            </span>
            <span className="ss-l">
              이 질문에 대한 AI 6곳의 답 <b>(정상 응답 {q.ok}편)</b>
            </span>
            <span className="ss-s">Claude · Gemini · GPT-6 Luna · Google AI Overviews · Naver AI Tab · Naver AI Briefing</span>
          </div>
          <div className="stat-sheet">
            <span className="ss-n">
              {q.any}
              <small>/{q.answers}편</small>
            </span>
            <span className="ss-l">
              재활·물리·도수·운동치료 중 하나를 <b>말한</b> 답
            </span>
            <span className="ss-s">
              {pctText(q.any, q.answers)} · ‘재활’ 낱말만 {terms.재활 ?? 0}/{q.answers}편
            </span>
          </div>
          <div className={`stat-sheet ${q.named > 0 ? '' : 'red'}`}>
            <span className="ss-n">
              {q.named}
              <small>/{q.answers}편</small>
            </span>
            <span className="ss-l">
              이번 주 <b>답변 본문</b>에 재활 시설 이름이 직접 나온 답
            </span>
            <span className="ss-s">
              질문 엔티티 기록에 잡힌 재활 시설 {q.namedRehab.length ? `${q.namedRehab.length}곳` : '없음'}
            </span>
          </div>
          <div className="stat-sheet slate">
            <span className="ss-n">
              {num(q.entityDistinct ?? q.entities.length)}
              <small>개</small>
            </span>
            <span className="ss-l">
              이번 주 AI가 이름을 부른 <b>고유 엔티티</b> (이 질문 · 응답별 엔티티 전체)
            </span>
            <span className="ss-s">공백 제거 후 고유 이름 · 엔티티 언급 {q.entityMentions ?? '—'}회</span>
          </div>
        </section>

        {q.isSurgery && cm && (
          <section className="ev-sec q-cm" id="crossmatch" aria-labelledby="q-cm-title">
            <div className="sec-head">
              <span className="sec-no">반전</span>
              <div>
                <h2 id="q-cm-title">
                  이 질문에서 AI가 이름을 부른 {cm.names}개 중 — ‘재활’ 이름은 0곳, 실제 ‘재활의학과’ 등재 기관은 {cm.confirmed.length}곳
                </h2>
                <p className="sec-sub">
                  이 질문의 답 {q.answers}편에서 AI가 이름으로 부른 고유 엔티티 {cm.names}개(언급 {cm.mentions}회)를 심평원
                  「전국 병의원 및 약국 현황」({FAC_META.as_of} 기준)의 진료과목 ‘재활의학과’ 등재 의료기관 {num(FAC_META.count)}곳과
                  공백을 제거한 이름 완전 일치로 대조했습니다. 이름에 ‘재활’이 들어간 곳은 0곳이지만, 이름이 달라도 실제로 재활의학과를 둔
                  곳은 {cm.confirmed.length}곳 확인됐습니다.
                </p>
              </div>
            </div>

            <div className="cm-mini">
              <div className="cm-mini-card red">
                <span className="cm-n">0</span>
                <span className="cm-l">이름에 ‘재활’이 들어간 곳</span>
              </div>
              <div className="cm-mini-card good">
                <span className="cm-n">{cm.confirmed.length}</span>
                <span className="cm-l">심평원 ‘재활의학과’ 등재 · 단일 명칭 일치 (확정)</span>
              </div>
              <div className="cm-mini-card warn">
                <span className="cm-n">{cm.ambiguous.length}</span>
                <span className="cm-l">동명 복수 후보(주소 확인 필요)</span>
              </div>
              <div className="cm-mini-card">
                <span className="cm-n">{cm.noMatch}</span>
                <span className="cm-l">명칭 불일치 (별칭 매칭 안 함)</span>
              </div>
            </div>

            {cm.confirmed.length > 0 ? (
              <>
                <p className="ev-k">이 질문에서 AI가 이름을 부른 곳 중 실제 ‘재활의학과’ 등재가 확인된 기관 ({cm.confirmed.length}곳)</p>
                <ul className="cm-fac-list">
                  {cm.confirmed.map((f: any) => (
                    <li key={f.name}>
                      <a href={naverMap(f.name, f.g)} target="_blank" rel="noopener noreferrer">
                        {f.name}
                      </a>
                      <span className="cm-fac-meta">
                        {f.l} · {f.s} {f.g}
                      </span>
                    </li>
                  ))}
                </ul>
              </>
            ) : (
              <p className="ev-note">이 질문에서 이름이 심평원 재활의학과 등재 기관과 단일 명칭 일치한 곳은 없었습니다.</p>
            )}

            {cm.ambiguous.length > 0 && (
              <p className="ev-note">
                동명 복수 후보:{' '}
                {cm.ambiguous.map((a: any) => `${a.aiName}(${a.candidates}곳 후보)`).join(', ')} — 어느 지점인지 주소로 확인해야 합니다.
              </p>
            )}
            <p className="ev-note">
              5개 수술 질문 전체로는 고유 엔티티 {surgeryTotal}개 중 {CM_SURGERY.matchedSingle}곳이 단일 명칭 일치(후보),{' '}
              {CM_SURGERY.ambiguousNameCount}개 이름이 동명 복수 후보, {CM_SURGERY.noNameMatch}개가 일치 없음입니다.{' '}
              <Link to="/evidence/#breakthrough">전체 검증 · 규칙 보기 →</Link>
            </p>
            <Explorer q={q} cm={cm} />
          </section>
        )}

        <div className="q-grid">
          <div className="q-main">
            {q.snippets.length > 0 && (
              <section className="ev-sec q-sec" aria-label="답변 원문 인용">
                <h2 className="q-h2">답변 원문 인용</h2>
                {q.snippets.map((s: any, i: number) => (
                  <figure className="snippet" key={i}>
                    <blockquote>“{s.text}”</blockquote>
                    <figcaption>
                      — {s.model} · 답변 원문 · 측정 주 {q.weekStart}
                    </figcaption>
                  </figure>
                ))}
              </section>
            )}

            <section className="ev-sec q-sec" aria-label="낱말이 나온 답">
              <h2 className="q-h2">이 질문에서 나온 재활 관련 낱말</h2>
              <ul className="bar-list tight">
                {(['재활', '물리치료', '도수치료', '운동치료', '재활치료'] as const).map((w) => {
                  const c = Number(terms[w] ?? 0);
                  const wPct = Math.max(0.5, Math.round((c / q.answers) * 1000) / 10);
                  return (
                    <li className="bar-row" key={w}>
                      <span className="bar-label">{w}</span>
                      <span className="bar-track" aria-hidden="true">
                        <span className="bar-fill ink" style={{ width: `${wPct}%` }} />
                      </span>
                      <span className="bar-val">
                        {c} <span>({pctText(c, q.answers)})</span>
                      </span>
                    </li>
                  );
                })}
              </ul>
              <p className="ev-note">
                답변 본문에 낱말이 나온 답 수입니다(답 기준). ‘재활의학과’라는 진료과 이름만 언급한 답은 시설 이름으로 세지 않습니다.
              </p>
            </section>

            <section className="ev-sec q-sec" aria-label="AI가 이름을 부른 병원">
              <h2 className="q-h2">이번 주 AI가 이름을 부른 엔티티 ({q.entities.length}개)</h2>
              <div className="tbl-wrap">
                <table className="tbl">
                  <caption>
                    {q.text} · 측정 주 {q.weekStart} · 엔티티별 답 수와 최고 순위
                  </caption>
                  <thead>
                    <tr>
                      <th scope="col">#</th>
                      <th scope="col">엔티티</th>
                      <th scope="col">이번 주 언급(답)</th>
                      <th scope="col">최고 순위</th>
                    </tr>
                  </thead>
                  <tbody>
                    {q.entities.map((e: any, i: number) => (
                      <tr key={e.name + i}>
                        <td>{i + 1}</td>
                        <th scope="row">{e.name}</th>
                        <td>{e.mentions}편</td>
                        <td>{e.bestRank ? `${e.bestRank}위` : '—'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>

            {q.entities4w.length > 0 && (
              <section className="ev-sec q-sec" aria-label="4주간 자주 부른 병원">
                <h2 className="q-h2">4주간 자주 부른 병원 (상위 {q.entities4w.length}곳)</h2>
                <ol className="ent-list">
                  {q.entities4w.map((e: any, i: number) => (
                    <li key={e.name + i}>
                      <span className="ent-rank">{String(i + 1).padStart(2, '0')}</span>
                      <span className="ent-main">
                        <a className="ent-name" href={GR.entity(e.name)} target="_blank" rel="noopener noreferrer">
                          {e.name}
                        </a>
                      </span>
                      <span className="ent-meta">
                        {e.mentions}회{e.meanRank ? ` · 평균 ${e.meanRank}위` : ''}
                      </span>
                    </li>
                  ))}
                </ol>
              </section>
            )}
          </div>

          <aside className="q-aside">
            <div className="aside-box">
              <p className="aside-k">이 질문의 재활 시설 기록</p>
              {q.namedRehab.length > 0 ? (
                <ul className="aside-list">
                  {q.namedRehab.map((n: string, i: number) => (
                    <li key={n + i}>
                      <a href={naverMap(n)} target="_blank" rel="noopener noreferrer">
                        {n} ↗
                      </a>
                    </li>
                  ))}
                </ul>
              ) : (
                <p>질문 엔티티 기록에 재활 시설 이름이 없습니다.</p>
              )}
              {q.namedRehab.length > 0 && q.named === 0 && (
                <p className="ev-note">답변 본문에 이름이 나온 답은 0/{q.answers}편이지만 엔티티 기록에는 {q.namedRehab.length}곳이 잡혀 있습니다.</p>
              )}
            </div>

            {q.citationsTop.length > 0 && (
              <div className="aside-box">
                <p className="aside-k">인용 출처 상위 (총 {q.citationsTotal}건)</p>
                <ul className="aside-list">
                  {q.citationsTop.slice(0, 8).map(([d, c]: [string, number]) => (
                    <li key={d}>
                      <span>{d}</span> <span className="cm-fac-meta">{c}건</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            <div className="aside-box">
              <p className="aside-k">이어서</p>
              <ul className="aside-list">
                {body && (
                  <li>
                    <Link to={`/body/${body.id}/`}>{body.label} 부위 상세 차트 →</Link>
                  </li>
                )}
                <li>
                  <Link to="/evidence/#breakthrough">‘재활’ 이름 0곳 vs 실제 재활의학과 검증 →</Link>
                </li>
                <li>
                  <Link to="/facilities/">지역별 재활·물리치료 기관 찾기 →</Link>
                </li>
                <li>
                  <Link to="/#timeline">수술 후 4주·8주·12주 일정 →</Link>
                </li>
                <li>
                  <a href={GR.question(q.slug)} target="_blank" rel="noopener noreferrer">
                    GenRank.com 질문 원문 ↗
                  </a>
                </li>
              </ul>
            </div>

            {sameCat.length > 0 && (
              <div className="aside-box">
                <p className="aside-k">{q.catLabel} 다른 질문</p>
                <ul className="aside-list">
                  {sameCat.map((x) => (
                    <li key={x.slug}>
                      <Link to={`/q/${x.slug}/`}>{x.text}</Link>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </aside>
        </div>

        <nav className="pager" aria-label="이전·다음 질문">
          <Link className="btn" to={`/q/${prev.slug}/`}>
            ← {prev.text.length > 22 ? prev.text.slice(0, 22) + '…' : prev.text}
          </Link>
          <Link className="btn" to="/">
            전체 차트
          </Link>
          <Link className="btn" to={`/q/${next.slug}/`}>
            {next.text.length > 22 ? next.text.slice(0, 22) + '…' : next.text} →
          </Link>
        </nav>
        <p className="ev-note">측정 주 {META.weekStart} · 방법론 {META.methodology} · 출처: GenRank.com · 심평원 공공데이터 {FAC_META.as_of}</p>
      </main>
      <Footer />
    </div>
  );
}
