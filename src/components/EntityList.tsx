import { GR, naverMap, kakaoMap } from '../lib/data';

export interface EntityRow {
  name: string;
  mentions: number;
  meanRank?: number | null;
  slug: string;
}

export function EntityList({
  items,
  regionName,
  showMap = false,
  limit,
  startAt = 1,
}: {
  items: EntityRow[];
  regionName?: string;
  showMap?: boolean;
  limit?: number;
  startAt?: number;
}) {
  const rows = limit ? items.slice(0, limit) : items;
  if (!rows.length) return <p className="empty-line">이번 주 기록된 병원이 없습니다.</p>;
  return (
    <ol className="ent-list">
      {rows.map((e, i) => (
        <li key={e.name + i}>
          <span className="ent-rank">{String(startAt + i).padStart(2, '0')}</span>
          <span className="ent-main">
            <a className="ent-name" href={GR.entity(e.slug)} target="_blank" rel="noopener noreferrer">
              {e.name}
            </a>
            {showMap && (
              <span className="ent-map">
                <a href={naverMap(e.name, regionName)} target="_blank" rel="noopener noreferrer">
                  네이버지도
                </a>
                <a href={kakaoMap(e.name, regionName)} target="_blank" rel="noopener noreferrer">
                  카카오맵
                </a>
              </span>
            )}
          </span>
          <span className="ent-meta">
            {e.mentions}회{e.meanRank ? ` · 평균 ${e.meanRank}위` : ''}
          </span>
        </li>
      ))}
    </ol>
  );
}
