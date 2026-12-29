import { Masthead, Footer } from '../components/Chrome';
import { QBlock } from '../components/QBlock';
import { Link } from '../lib/router';
import { BODY_PARTS, META, pctText } from '../lib/data';

export default function BodyPage({ part }: { part: any }) {
  const idx = BODY_PARTS.findIndex((b) => b.id === part.id);
  const prev = BODY_PARTS[(idx - 1 + BODY_PARTS.length) % BODY_PARTS.length];
  const next = BODY_PARTS[(idx + 1) % BODY_PARTS.length];
  const namedText = part.named === 0 ? '0편 — 답변 본문에 재활 시설 이름이 나오지 않았습니다' : `${part.named}편`;

  return (
    <div className="app-screen">
      <Masthead />
      <main className="wrap page">
        <nav className="crumbs" aria-label="위치">
          <Link to="/">홈</Link>
          <span aria-hidden="true">/</span>
          <span>부위 차트</span>
          <span aria-hidden="true">/</span>
          <span aria-current="page">{part.label}</span>
        </nav>

        <header className="body-hero">
          <div>
            <p className="kicker">부위별 상세 차트 · 질문 {part.questionCount}개 · AI 6곳</p>
            <h1>
              {part.label} — AI는 재활 시설 <span className="hl-red">이름</span>을 댔나
            </h1>
            <p className="lede">
              {part.label} 관련 정형외과·척추 질문 {part.questionCount}개에 대한 AI 6곳의 답 {part.answers}편을 전부 읽었습니다.
              그중 {part.any}편({pctText(part.any, part.answers)})이 재활·물리치료·도수치료 낱말을 썼고, 이번 주 답변 본문에 재활 시설 이름이
              직접 나온 답은 <strong>{namedText}</strong>.
            </p>
            <p className="src-line">
              출처: GenRank.com · 측정 주 {META.weekStart} (방법론 {META.methodology})
            </p>
          </div>
          <dl className="body-stats">
            <div>
              <dt>AI 답</dt>
              <dd>{part.answers}편</dd>
            </div>
            <div>
              <dt>재활 낱말 쓴 답</dt>
              <dd>{part.any}편</dd>
            </div>
            <div className={part.named > 0 ? 'hot' : 'zero'}>
              <dt>본문에 재활 시설명 나온 답</dt>
              <dd>{part.named}편</dd>
            </div>
          </dl>
        </header>

        <div className="body-grid">
          <div className="body-questions">
            {part.questions.map((q: any) => (
              <QBlock key={q.slug} q={q} variant="full" />
            ))}
          </div>

          <aside className="body-aside">
            <div className="aside-box">
              <p className="aside-k">이 부위, 한 줄로</p>
              <p>
                {part.label} 질문 {part.questionCount}개 · AI 답 {part.answers}편 중 재활 낱말 쓴 답 <b>{part.any}편</b>, 답변 본문에 재활 시설
                이름이 나온 답 <b className={part.named > 0 ? 'red' : ''}>{part.named}편</b>.
                {part.named === 0
                  ? ' 재활이 필요하다고 말하면서도, 그 재활을 어디서 받는지는 이름으로 알려 주지 않았습니다.'
                  : ' 답변 본문에 이름이 나온 곳도 있지만 수술을 권하는 답의 주인공은 아닙니다.'}
              </p>
            </div>
            <div className="aside-box">
              <p className="aside-k">이어서 할 일</p>
              <ul className="aside-list">
                <li>
                  <Link to="/#timeline">퇴원 D+0 → 4주 → 8주 체크리스트 보기 →</Link>
                </li>
                <li>
                  <Link to="/#region">내 동네의 재활 시설 이름 확인 →</Link>
                </li>
                <li>
                  <Link to="/evidence/">방법론과 한계 보기 →</Link>
                </li>
              </ul>
            </div>
            <div className="aside-box">
              <p className="aside-k">다른 부위</p>
              <ul className="aside-list aside-parts">
                {BODY_PARTS.filter((b) => b.id !== part.id).map((b) => (
                  <li key={b.id}>
                    <Link to={`/body/${b.id}/`}>
                      {b.label} <span>{b.named}편 이름</span>
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          </aside>
        </div>

        <nav className="pager" aria-label="이전·다음 부위">
          <Link className="btn" to={`/body/${prev.id}/`}>
            ← {prev.label}
          </Link>
          <Link className="btn" to="/">
            전체 차트
          </Link>
          <Link className="btn" to={`/body/${next.id}/`}>
            {next.label} →
          </Link>
        </nav>
      </main>
      <Footer />
    </div>
  );
}
