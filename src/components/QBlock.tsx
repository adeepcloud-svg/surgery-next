import { GR, META, naverMap } from '../lib/data';
import { Ticks } from './Ticks';
import { EntityList } from './EntityList';

export function QBlock({
  q,
  variant = 'compact',
  regionName,
}: {
  q: any;
  variant?: 'compact' | 'full';
  regionName?: string;
}) {
  const full = variant === 'full';
  const text = q.text || q.questionText;
  const slug = q.slug || q.questionSlug;
  const terms = q.terms || { 재활: 0, 물리치료: 0, 도수치료: 0 };
  const snippets = (q.snippets || []).slice(0, full ? 2 : 1);
  const entities = q.topEntities || [];
  const namedRehab: string[] = q.namedRehab || [];

  return (
    <article className={`qblock ${full ? 'full' : 'compact'}`}>
      <div className="qblock-top">
        <h3 className="qtext">{text}</h3>
        <a className="gr-link" href={GR.question(slug)} target="_blank" rel="noopener noreferrer">
          GenRank에서 이 질문 보기 ↗
        </a>
      </div>

      <div className="qblock-tickline">
        <Ticks answers={q.answers} any={q.any} named={q.named} />
        <div className="term-chips" aria-label="용어가 나온 답의 수">
          <span className="term-chip">
            재활 <b>{terms.재활}</b>
          </span>
          <span className="term-chip">
            물리치료 <b>{terms.물리치료}</b>
          </span>
          <span className="term-chip">
            도수치료 <b>{terms.도수치료}</b>
          </span>
          {typeof terms.운동치료 === 'number' && (
            <span className="term-chip">
              운동치료 <b>{terms.운동치료}</b>
            </span>
          )}
          {typeof terms.재활치료 === 'number' && (
            <span className="term-chip">
              재활치료 <b>{terms.재활치료}</b>
            </span>
          )}
          {typeof q.ok === 'number' && q.ok < q.answers && (
            <span className="term-chip muted">빈 응답 {q.answers - q.ok}편</span>
          )}
        </div>
      </div>

      {snippets.map((s: any, i: number) => (
        <figure className="snippet" key={i}>
          <blockquote>“{s.text}”</blockquote>
          <figcaption>
            — {s.model} · 답변 원문 · 측정 주 {META.weekStart}
          </figcaption>
        </figure>
      ))}

      <div className={`named-rehab ${q.named > 0 ? 'has' : 'zero'}`}>
        <p className="nr-head">
          <span className="nr-k">이번 주 AI 답변 본문에 재활 시설 이름이 직접 나온 답</span>
          <strong className="nr-v">{q.named}편</strong>
          <span className="nr-of">/ {q.answers}편</span>
        </p>
        {namedRehab.length > 0 ? (
          <>
            <p className="nr-list">
              <span className="nr-list-k">
                {q.named > 0 ? '질문 엔티티 기록에 잡힌 재활 시설' : '본문엔 없지만 엔티티 기록에 잡힌 재활 시설(상위 20곳 밖 포함)'}
              </span>{' '}
              {namedRehab.map((n, i) => (
                <span key={n + i}>
                  {i > 0 && ', '}
                  <a href={naverMap(n, regionName)} target="_blank" rel="noopener noreferrer">
                    {n}
                  </a>
                </span>
              ))}
            </p>
            {q.named === 0 && (
              <p className="nr-helper">
                이번 주 답변 본문에 이름이 나온 답은 0/{q.answers}편이지만, 질문의 엔티티 기록에는 {namedRehab.length}곳이 잡혀 있습니다.
              </p>
            )}
            {q.named > 0 && namedRehab.length > q.named && (
              <p className="nr-helper">
                본문에 이름이 나온 답은 {q.named}/{q.answers}편 · 엔티티 기록에는 {namedRehab.length}곳이 잡혀 있습니다(본문에 이름이 안 나온
                기록 포함).
              </p>
            )}
          </>
        ) : (
          <p className="nr-zero">0곳 — 재활이라는 말은 나왔지만, 병원 이름은 대지 않았습니다.</p>
        )}
      </div>

      <div className="ent-block">
        <p className="ent-head">
          <span>{full ? 'AI가 4주간 자주 부른 병원 (상위 10곳)' : 'AI가 4주간 자주 부른 병원'}</span>
          <span className="ent-src">GenRank.com · 4주 언급 수</span>
        </p>
        <EntityList items={entities} limit={full ? 10 : 5} regionName={regionName} />
      </div>

      {full && (
        <p className="qblock-foot">
          답변 {q.answers}편(정상 {q.ok}편) · 인용 {q.citationsTotal}건 ·{' '}
          <a href={GR.question(slug)} target="_blank" rel="noopener noreferrer">
            GenRank.com 질문 페이지에서 원문 확인 ↗
          </a>
        </p>
      )}
    </article>
  );
}
