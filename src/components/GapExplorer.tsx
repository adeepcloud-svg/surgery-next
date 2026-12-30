import { useState } from 'react';
import { REGIONS } from '../lib/data';
import { facAppRegion, FAC_META } from '../lib/facilities';
import { Link } from '../lib/router';

const rows = REGIONS.map(r => ({ ...r, count: facAppRegion(r.slug).count }));
const modes = [
  { label: '전체', test: () => true },
  { label: '본문에 시설명 없음', test: (r: any) => r.named === 0 },
  { label: '본문에 없고 기록에 있음', test: (r: any) => !r.named && r.namedRehab.length > 0 },
];

export default function GapExplorer() {
  const [mode, setMode] = useState(0);
  const [query, setQuery] = useState('');
  const [sort, setSort] = useState('name');
  const visible = rows.filter(modes[mode].test)
    .filter(r => (r.sido + r.name).includes(query.replace(/\s/g, '')))
    .sort((a,b) => (sort === 'count' ? b.count-a.count : sort === 'terms' ? b.any-a.any : 0)
      || a.name.localeCompare(b.name,'ko'));
  return <section className="prep" id="gap">
    <h2>우리 동네 재활 정보 격차</h2>
    <p>정형외과 추천 답변에서 재활을 언급한 횟수와 재활 시설 이름까지 나온 횟수를 비교합니다. 막대는 각 지역 답변 중 해당 답변의 비율입니다.</p>
    <p className="src-line">심평원 재활의학과 등재 기관 수는 {FAC_META.as_of} 기준입니다. 지역 범위가 겹칠 수 있으며 진료 가능 여부나 지역별 의료 접근성을 뜻하지 않습니다.</p>
    <div className="prep-actions">{modes.map((m,i) =>
      <button key={m.label} aria-pressed={mode===i} onClick={()=>setMode(i)}>{m.label} · {rows.filter(m.test).length}</button>)}</div>
    <div className="prep-grid">
      <label>지역 검색<input type="search" placeholder="예시  수원" value={query} onChange={e=>setQuery(e.target.value)} /></label>
      <label>정렬<select value={sort} onChange={e=>setSort(e.target.value)}>
        <option value="name">가나다순</option><option value="terms">재활 언급 많은 순</option><option value="count">등재 기관 많은 순</option>
      </select></label>
    </div>
    <p role="status">{visible.length}개 지역 {visible.length===0 && '· 검색어나 필터를 바꿔 주세요.'}</p>
    <div className="gap-list">{visible.map(r=>
      <article className="gap-row" key={r.slug}>
        <h3><Link to={'/regions/'+r.slug+'/'}>{r.sido} {r.name} ↗</Link></h3>
        <span>재활 언급 {r.any}/{r.answers}<meter aria-label="재활 언급" max={r.answers} value={r.any}/></span>
        <span>시설명 {r.named}/{r.answers}<meter aria-label="시설명 언급" max={r.answers} value={r.named}/></span>
        <small>엔티티 기록 {r.namedRehab.length}개</small>
        <Link to={'/facilities/?region='+r.slug}>등재 {r.count}곳</Link>
        <Link to={'/plan/?region='+r.slug}>준비표 만들기 →</Link>
      </article>)}</div>
  </section>;
}
