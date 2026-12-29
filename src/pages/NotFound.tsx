import { Masthead, Footer } from '../components/Chrome';
import { Link } from '../lib/router';

export default function NotFound() {
  return (
    <div className="app-screen">
      <Masthead />
      <main className="wrap page notfound">
        <p className="kicker">404</p>
        <h1>이 차트는 없습니다.</h1>
        <p className="lede">주소가 바뀌었거나 잘못 입력되었습니다. 부위 차트나 지역 목록에서 다시 찾아 주세요.</p>
        <div className="hero-actions">
          <Link className="btn primary" to="/">
            홈 차트로
          </Link>
          <Link className="btn" to="/regions/">
            지역 72곳
          </Link>
          <Link className="btn" to="/evidence/">
            근거
          </Link>
        </div>
      </main>
      <Footer />
    </div>
  );
}
