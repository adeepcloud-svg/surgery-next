import { Link } from '../lib/router';
import { GR, HOOK, META, REGIONS, pctText, naverMap, kakaoMap } from '../lib/data';
import { Ticks } from './Ticks';
import { EntityList } from './EntityList';
import { facAppRegion } from '../lib/facilities';

const PT_SEOUL_NEARBY = ['seoul-seodaemun', 'seoul-gangbuk', 'seoul-yongsan'];

export function RegionPanel({
  region,
  detailLink = true,
  onCopyMemo,
  copyStatus,
}: {
  region: any;
  detailLink?: boolean;
  onCopyMemo?: () => void;
  copyStatus?: string;
}) {
  const fr = HOOK.regional.orth;
  const facRegion = facAppRegion(region.slug);
  const maxCite = Math.max(1, ...region.citationsTop.map((c: any) => c[1]));
  const rehabSearch = naverMap('재활의학과', region.name);

  return (
    <div className="region-panel">
      <div className="rp-head">
        <div>
          <p className="kicker">
            {region.sido} · {region.level === 'sido' ? '광역' : '시군구'} · 정형외과 지역 질문
          </p>
          <h3 className="rp-title">{region.name}</h3>
        </div>
        {detailLink && (
          <Link className="btn small" to={`/regions/${region.slug}/`}>
            {region.name} 상세 차트 →
          </Link>
        )}
      </div>

      <div className="rp-q">
        <div className="rp-q-head">
          <p className="rp-qtext">“{region.questionText}”</p>
          <a
            className="gr-link"
            href={GR.regionCategory('services-health-orthopedics', region.slug)}
            target="_blank"
            rel="noopener noreferrer"
          >
            GenRank.com {region.name} 페이지 ↗
          </a>
        </div>
        <div className="rp-q-grid">
          <Ticks answers={region.answers} any={region.any} named={region.named} />
          <div className="term-chips">
            <span className="term-chip">
              재활 <b>{region.terms?.재활 ?? 0}</b>
            </span>
            <span className="term-chip">
              물리치료 <b>{region.terms?.물리치료 ?? 0}</b>
            </span>
            <span className="term-chip">
              도수치료 <b>{region.terms?.도수치료 ?? 0}</b>
            </span>
            <span className="term-chip muted">인용 {region.citationsTotal}건</span>
          </div>
        </div>
      </div>

      <div className="rp-cols">
        <div className="rp-col">
          <p className="col-head">
            <span>AI가 4주간 이름을 올린 동네 병원</span>
            <span className="col-sub">상위 {Math.min(8, region.topEntities.length)}곳 · 언급 수</span>
          </p>
          <EntityList items={region.topEntities} limit={8} regionName={region.name} showMap />
          <p className="col-foot">
            개별 병원 페이지는 <a href={GR.entity(region.topEntities[0]?.slug || region.name)} target="_blank" rel="noopener noreferrer">GenRank.com ↗</a>에서
            확인합니다. AI 추천은 품질 순위가 아닙니다.
          </p>
        </div>

        <div className="rp-col">
          <div className={`rehab-box ${region.named > 0 ? 'has' : 'zero'}`}>
            <p className="rb-kicker">재활 시설은?</p>
            <p className="rb-big">
              이번 주 AI 답변 본문에 재활 시설 이름이 직접 나온 답 <strong>{region.named}</strong>
              <span> / {region.answers}편</span>
            </p>
            {region.namedRehab.length > 0 ? (
              <>
                <p className="rb-list">
                  <span className="rb-list-k">
                    {region.named > 0
                      ? '질문 엔티티 기록에 잡힌 재활 시설'
                      : '본문엔 없지만 엔티티 기록에 잡힌 재활 시설(상위 20곳 밖 포함)'}
                  </span>
                  <br />
                  {region.namedRehab.map((n: string, i: number) => (
                    <span key={n + i}>
                      {i > 0 && ' · '}
                      <a href={naverMap(n, region.name)} target="_blank" rel="noopener noreferrer">
                        {n}
                      </a>
                    </span>
                  ))}
                </p>
                {region.named === 0 && (
                  <p className="rb-helper">
                    본문에 이름이 나온 답은 0/{region.answers}편이지만, 질문의 엔티티 기록에는 {region.namedRehab.length}곳이 잡혀 있습니다.
                    ‘엔티티 기록’은 GenRank.com이 질문에 붙여 둔 병원 데이터로, 상위 20곳 밖 시설도 여기에 포함됩니다.
                  </p>
                )}
                {region.named > 0 && region.namedRehab.length > region.named && (
                  <p className="rb-helper">
                    본문에 이름이 나온 답은 {region.named}/{region.answers}편 · 엔티티 기록에는 {region.namedRehab.length}곳이 잡혀
                    있습니다(본문에 이름이 안 나온 기록 포함).
                  </p>
                )}
              </>
            ) : (
              <p className="rb-zero">이번 주 답변 본문에도, 엔티티 기록에도 재활 시설 이름이 없습니다.</p>
            )}
            <p className="rb-note">
              72개 지역 432답 중 답변 본문에 재활 시설 이름이 나온 답은 50편. 4주 상위 5곳 안에 ‘재활’ 시설이 든 지역은 3/72곳뿐입니다.
            </p>
          </div>

          <div className="pt-box">
            <p className="col-head">
              <span>PT 스튜디오 · 재활운동</span>
              <span className="col-sub">{region.pt ? `측정됨 · ${region.pt.answers}편` : '이 동네는 아직 PT 측정 전'}</span>
            </p>
            {region.pt ? (
              <>
                <p className="pt-qtext">“{region.pt.questionText}”</p>
                <Ticks answers={region.pt.answers} any={region.pt.any} named={region.pt.named} />
                <EntityList items={region.pt.topEntities} limit={3} regionName={region.name} showMap />
                <p className="col-foot">
                  <a
                    href={GR.regionCategory('services-fitness-pt', region.slug)}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    GenRank.com {region.name} PT 페이지 ↗
                  </a>
                </p>
              </>
            ) : (
              <div className="empty-state">
                <p>
                  이 동네는 아직 PT 측정 전입니다. GenRank 지역 PT 질문은 전국 <strong>{HOOK.regional.pt.regions}개 지역</strong>만
                  측정되어 {region.name}에는 질문이 없습니다. 정형외과 데이터는 위에 그대로 있습니다.
                </p>
                <p className="empty-links">
                  가까운 측정 지역:{' '}
                  {PT_SEOUL_NEARBY.map((s, i) => (
                    <span key={s}>
                      {i > 0 && ' · '}
                      <Link to={`/regions/${s}/`}>{regionName(s)}</Link>
                    </span>
                  ))}
                </p>
              </div>
            )}
          </div>

          <div className="cite-box">
            <p className="col-head">
              <span>이 동네 답변의 인용 출처</span>
              <span className="col-sub">상위 {region.citationsTop.length}개 도메인</span>
            </p>
            <ul className="cite-list">
              {region.citationsTop.map(([d, c]: [string, number]) => (
                <li key={d}>
                  <span className="cite-dom">{d}</span>
                  <span className="cite-bar" aria-hidden="true">
                    <span style={{ width: `${Math.round((c / maxCite) * 100)}%` }} />
                  </span>
                  <span className="cite-n">{c}</span>
                </li>
              ))}
            </ul>
            <p className="rb-note">
              전국 인용은 병원 홈페이지가 {pctText(268, 522)}, 지역은 네이버가 {pctText(1281, 2889)}·리뷰/중개가{' '}
              {pctText(409, 2889)}입니다. 지역으로 내려오면 출처가 뒤집힙니다.{' '}
              <Link to="/evidence/#f3">근거 보기 →</Link>
            </p>
          </div>
        </div>
      </div>

      <div className="rp-actions">
        {facRegion && (
          <Link className="btn primary" to={`/facilities/?region=${region.slug}`}>
            {region.name} 재활의학과 찾기 — 심평원 {facRegion.count}곳 →
          </Link>
        )}
        <a className="btn" href={rehabSearch} target="_blank" rel="noopener noreferrer">
          네이버지도에서 ‘재활의학과 {region.name}’ 검색
        </a>
        <a className="btn" href={kakaoMap('재활의학과', region.name)} target="_blank" rel="noopener noreferrer">
          카카오맵 검색
        </a>
        {onCopyMemo && (
          <button type="button" className="btn" onClick={onCopyMemo}>
            {region.name} 재활 메모 복사
          </button>
        )}
        <span className="action-status" role="status">
          {copyStatus}
        </span>
      </div>
      <p className="src-line">
        출처: GenRank.com · 측정 주 {META.weekStart} (방법론 {META.methodology}) ·{' '}
        {GR.regionCategory('services-health-orthopedics', region.slug)}
      </p>
    </div>
  );
}

function regionName(slug: string): string {
  const r = REGIONS.find((x: any) => x.slug === slug);
  return r ? r.name : slug;
}
