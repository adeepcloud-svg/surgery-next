import GapExplorer from '../components/GapExplorer';
import { Masthead, Footer } from '../components/Chrome';
import { Link } from '../lib/router';
import { HOOK, META, REGIONS, pctText } from '../lib/data';

const SIDO_ORDER = ['서울', '부산', '대구', '인천', '광주', '대전', '울산', '세종', '경기', '강원', '충북', '충남', '전북', '전남', '경북', '경남', '제주', '기타'];

export default function RegionsIndex() {
  const groups: Record<string, any[]> = {};
  for (const r of REGIONS) (groups[r.sido] = groups[r.sido] || []).push(r);
  const fr = HOOK.regional.orth;

  return (
    <div className="app-screen">
      <Masthead />
      <main className="wrap page">
        <nav className="crumbs" aria-label="위치">
          <Link to="/">홈</Link>
          <span aria-hidden="true">/</span>
          <span aria-current="page">지역 {REGIONS.length}곳</span>
        </nav>

        <header className="page-hero">
          <p className="kicker">지역별 정형외과 · PT 스튜디오</p>
          <h1>
            AI에게 ‘우리 동네 정형외과’를 물으면 — <span className="hl-red">{fr.regions}개 지역</span>
          </h1>
          <p className="lede">
            {fr.regions}개 지역의 정형외과 지역 질문 {fr.answers}답 중 {fr.any}답({pctText(fr.any, fr.answers)})이
            재활·물리·도수치료 낱말을 썼지만, 답변 본문에 재활 시설 이름이 직접 나온 답은 {fr.namedAnswers}답뿐이고 4주 상위 5곳 안에 ‘재활’ 시설이 든
            지역은 {fr.top5RehabRegions}/{fr.regions}곳입니다. 지역을 고르면 그 동네의 답을 볼 수 있습니다.
          </p>
          <p className="src-line">
            출처: GenRank.com · 측정 주 {META.weekStart} (방법론 {META.methodology})
          </p>
        </header>
        <GapExplorer />

        {SIDO_ORDER.filter((s) => groups[s]).map((s) => (
          <section key={s} className="sido-group" aria-labelledby={`sido-${s}`}>
            <h2 id={`sido-${s}`}>
              {s} <span>{groups[s].length}곳</span>
            </h2>
            <ul className="region-index">
              {groups[s].map((r: any) => (
                <li key={r.slug}>
                  <Link to={`/regions/${r.slug}/`}>
                    <span className="ri-name">{r.name}</span>
                    <span className="ri-stats">
                      재활 낱말 {r.any}/{r.answers} · 본문 이름 <b className={r.named > 0 ? 'red' : ''}>{r.named}</b> · PT{' '}
                      {r.pt ? `${r.pt.any}/${r.pt.answers}` : '미측정'}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </main>
      <Footer />
    </div>
  );
}
