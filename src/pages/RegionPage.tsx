import { useEffect, useState } from 'react';
import { Masthead, Footer } from '../components/Chrome';
import { RegionPanel } from '../components/RegionPanel';
import { Link } from '../lib/router';
import { META, REGIONS, HOOK } from '../lib/data';
import { copyText } from '../lib/ics';
import { regionMemo } from '../lib/memo';

export default function RegionPage({ region }: { region: any }) {
  const [copyStatus, setCopyStatus] = useState('');
  const idx = REGIONS.findIndex((r) => r.slug === region.slug);
  const prev = REGIONS[(idx - 1 + REGIONS.length) % REGIONS.length];
  const next = REGIONS[(idx + 1) % REGIONS.length];
  const nearby = REGIONS.filter((r) => r.sido === region.sido && r.slug !== region.slug).slice(0, 12);

  useEffect(() => {
    setCopyStatus('');
  }, [region.slug]);

  const onCopy = async () => {
    const ok = await copyText(regionMemo(region));
    setCopyStatus(ok ? `${region.name} 재활 메모를 복사했습니다.` : '복사에 실패했습니다.');
  };

  return (
    <div className="app-screen">
      <Masthead />
      <main className="wrap page">
        <nav className="crumbs" aria-label="위치">
          <Link to="/">홈</Link>
          <span aria-hidden="true">/</span>
          <Link to="/regions/">지역 {REGIONS.length}곳</Link>
          <span aria-hidden="true">/</span>
          <span aria-current="page">{region.name}</span>
        </nav>

        <header className="page-hero">
          <p className="kicker">지역별 정형외과 차트 · {region.sido}</p>
          <h1>
            {region.name} 정형외과 — AI 6곳의 답과 <span className="hl-red">재활 공백</span>
          </h1>
          <p className="lede">
            “{region.questionText}” — AI {region.answers}편 중 재활·물리·도수치료 낱말이 나온 답 {region.any}편, 답변 본문에
            재활 시설 이름이 직접 나온 답 {region.named}편. 이 동네 정형외과 지역 질문은 전국 {HOOK.regional.orth.regions}개 지역 중
            하나입니다.
          </p>
          <p className="src-line">
            출처: GenRank.com · 측정 주 {META.weekStart} (방법론 {META.methodology})
          </p>
        </header>

        <RegionPanel region={region} detailLink={false} onCopyMemo={onCopy} copyStatus={copyStatus} />

        <section className="nearby" aria-labelledby="nearby-title">
          <h2 id="nearby-title">{region.sido}의 다른 지역</h2>
          <ul className="nearby-list">
            {nearby.map((r: any) => (
              <li key={r.slug}>
                <Link to={`/regions/${r.slug}/`}>
                  {r.name} <span>재활 낱말 {r.any}/{r.answers} · 본문 이름 {r.named}</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>

        <nav className="pager" aria-label="이전·다음 지역">
          <Link className="btn" to={`/regions/${prev.slug}/`}>
            ← {prev.name}
          </Link>
          <Link className="btn" to="/regions/">
            지역 전체
          </Link>
          <Link className="btn" to={`/regions/${next.slug}/`}>
            {next.name} →
          </Link>
        </nav>
      </main>
      <Footer />
    </div>
  );
}
