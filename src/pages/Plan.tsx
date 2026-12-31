import { useEffect, useState } from 'react';
import { Masthead, Footer } from '../components/Chrome';
import { BODY_ORDER, REGIONS } from '../lib/data';
import { FACILITIES, facAppRegion, FAC_META } from '../lib/facilities';
import { dischargeIcs, downloadText } from '../lib/ics';
import { Link } from '../lib/router';

const questions = [
  '수술 후 해당 부위의 재활 진료를 받을 수 있나요?',
  '첫 진료를 언제 예약할 수 있나요?',
  '진료의뢰서나 수술 기록 등 준비할 서류가 있나요?',
  '예상 비용과 보험 적용 범위를 확인할 수 있나요?',
];

export default function Plan({ embedded = false }: { embedded?: boolean } = {}) {
  const [part,setPart] = useState('');
  const [date,setDate] = useState('');
  const [slug,setSlug] = useState('');
  const [search,setSearch] = useState('');
  const [selected,setSelected] = useState('');
  const [done,setDone] = useState<string[]>([]);
  const key = 'surgery-next.plan.v1';
  const [loaded,setLoaded] = useState(false);
  const [notice,setNotice] = useState('');
  const region = facAppRegion(slug);
  const local = region ? FACILITIES.filter(f=>f.s===region.hiraSido && f.g.startsWith(region.prefix || '')) : [];
  const facility = local.find(f=>f.n+'|'+f.a===selected);
  const ready = Boolean(part && date && region);
  function resetCalls() { setSelected(''); setDone([]); }
  useEffect(()=>{
    const initial = new URLSearchParams(window.location.search).get('region');
    const target = !embedded && initial && facAppRegion(initial) ? initial : '';
    try {
      const draft = JSON.parse(localStorage.getItem(key) || '{}');
      if (BODY_ORDER.some(b=>b.label===draft.part)) setPart(draft.part);
      if (/^\d{4}-\d{2}-\d{2}$/.test(draft.date)) setDate(draft.date);
      if (!target || target===draft.slug) {
        if (facAppRegion(draft.slug)) setSlug(draft.slug);
        if (typeof draft.selected==='string') setSelected(draft.selected);
        if (Array.isArray(draft.done)) setDone(questions.filter(q=>draft.done.includes(q)));
      }
    } catch { setNotice('저장된 내용을 열 수 없습니다.'); }
    if (target) setSlug(target);
    setLoaded(true);
    const clear = () => document.body.classList.remove('printing-plan');
    window.addEventListener('afterprint',clear);
    return ()=>{clear();window.removeEventListener('afterprint',clear)};

  },[]);
  useEffect(()=>{
    if (!loaded) return;
    try {
      if (!part && !date && !slug) { localStorage.removeItem(key); setNotice(''); return; }
      localStorage.setItem(key,JSON.stringify({part,date,slug,selected,done}));
      setNotice('이 기기에 자동 저장됨');
    } catch { setNotice('자동 저장 불가 · 인쇄해 보관하세요.'); }
  },[loaded,part,date,slug,selected,done]);
  const sheet = ready && <>
    <h2>{part} · 퇴원 준비표</h2>
    <p>퇴원 예정일 {date} · {region.sido} {region.name}</p>
    {facility && <><h3>{facility.n}</h3><p>{facility.a}</p>
    {facility.t ? <a href={'tel:'+facility.t}>{facility.t}</a> : '전화번호 미등록 · 기관 홈페이지에서 확인하세요.'}</>}
    <p>심평원 재활의학과 등재 목록 · {FAC_META.as_of} 기준. 진료 가능 여부는 기관에 문의하시고 치료 일정은 담당 의료진과 결정하세요.</p>
  </>;
  function save() {
    const details = [facility?.n || '기관 미선택', facility?.a || '', facility?.t || '',
      ...questions.map(q=>(done.includes(q)?'[확인] ':'[미확인] ')+q)].join('\n');
    downloadText('discharge-'+date+'.ics', dischargeIcs(date,part+' 퇴원 준비 · 기관 전화 확인',details),'text/calendar;charset=utf-8');
  }
  return <>
    <div className="app-screen">{!embedded && <Masthead/>}
      <div className="wrap quick-plan">
        <section className="prep">
          <p className="kicker">수술 다음　/　퇴원 준비</p>
          <h1>내 퇴원 준비표 만들기</h1>
          <p>부위와 퇴원일, 지역을 고르면 전화 확인표가 열립니다.</p>
          <div className="prep-grid">
            <label>수술 부위<select value={part} onChange={e=>{setPart(e.target.value);setDone([])}}>
              <option value="">부위 선택</option>{BODY_ORDER.map(b=><option key={b.id}>{b.label}</option>)}
            </select></label>
            <label>퇴원 예정일<input type="date" value={date} onChange={e=>setDate(e.target.value)}/></label>
            <label>지역<select value={slug} onChange={e=>{setSlug(e.target.value);setSearch('');resetCalls()}}>
              <option value="">지역 선택</option>{REGIONS.map(r=><option key={r.slug} value={r.slug}>{r.sido} {r.name}</option>)}
            </select></label>
            <label>기관 검색<input type="search" disabled={!region} placeholder="이름 또는 주소" value={search} onChange={e=>{setSearch(e.target.value);resetCalls()}}/></label>
          </div>
          <label>문의할 기관<select disabled={!region} value={selected} onChange={e=>{setSelected(e.target.value);setDone([])}}>
            <option value="">기관 선택</option>
            {local.map((f,i)=>(f.n+f.a).includes(search.trim()) && <option value={f.n+'|'+f.a} key={i}>{f.n} · {f.a}</option>)}
          </select></label>
          {region && !local.some(f=>(f.n+f.a).includes(search.trim())) && <p className="plan-alert" role="status">검색 결과가 없습니다. 검색어를 줄여 보세요. <button onClick={()=>setSearch('')}>검색 초기화</button></p>}
          <div className="draft-note">부위·퇴원일·지역·기관·확인 내역은 이 브라우저에 자동 저장됩니다. {notice}
          <button onClick={()=>{setPart('');setDate('');setSlug('');setSearch('');resetCalls()}}>저장 내용 지우기</button></div>
          {ready ? <div className="call-sheet">
            {sheet}
            <h3>전화 확인표 · {done.length}/{questions.length}</h3>
            {questions.map(q=><label key={q}><input type="checkbox" checked={done.includes(q)} onChange={e=>setDone(e.target.checked?[...done,q]:done.filter(x=>x!==q))}/>{q}</label>)}
            <p>캘린더에는 부위와 기관 정보, 확인 내역이 포함됩니다. 퇴원일에 종일 알림용 일정 한 건을 만듭니다. 진료 예약은 별도로 진행하세요.</p>
            <div className="prep-actions"><button onClick={()=>{document.body.classList.add("printing-plan"); window.print()}}>준비표 인쇄</button><button onClick={save}>퇴원일 일정 저장 (.ics)</button></div>
          </div> : <p role="status">기관은 나중에 선택해도 됩니다.</p>}
          <Link to="/regions/">72개 지역 정보 격차 보기 →</Link>
        </section>
      </div>{!embedded && <Footer/>}</div>
    {ready && <section className="print-sheet plan-print">{sheet}<h3>전화 확인표</h3>
      {questions.map(q=><p key={q}>{done.includes(q)?'[확인]':'[      ]'} {q}<br/>메모 ___________________________________________</p>)}
    </section>}
  </>;
}
