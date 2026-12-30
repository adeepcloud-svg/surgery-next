import { useEffect, useMemo, useRef, useState } from 'react';
import { Masthead, Footer } from '../components/Chrome';
import { ApiStatusBadge } from '../components/ApiStatusBadge';
import { Link } from '../lib/router';
import { HOOK, META, REGIONS, naverMap, kakaoMap, num } from '../lib/data';
import { CM_SURGERY } from '../lib/crossmatch';
import {
  FACILITIES,
  FAC_META,
  FAC_SGG,
  SIDO_ORDER,
  FAC_TYPE_OPTIONS,
  FAC_SPECIALTY_FIELDS,
  facAppRegion,
} from '../lib/facilities';

const PAGE_SIZE = 20;
const SIDO_LABEL: Record<string, string> = {
  서울: '서울',
  부산: '부산',
  대구: '대구',
  인천: '인천',
  광주: '광주',
  대전: '대전',
  울산: '울산',
  세종: '세종',
  경기: '경기',
  강원: '강원',
  충북: '충북',
  충남: '충남',
  전북: '전북',
  전남: '전남',
  경북: '경북',
  경남: '경남',
  제주: '제주',
};

type Filters = {
  sido: string;
  sigungu: string;
  prefix: string;
  type: string;
  field: string;
  q: string;
  regionSlug: string;
};

const EMPTY: Filters = { sido: '', sigungu: '', prefix: '', type: 'all', field: '', q: '', regionSlug: '' };

function sameFilters(a: Filters, b: Filters): boolean {
  return a.sido === b.sido && a.sigungu === b.sigungu && a.prefix === b.prefix && a.type === b.type && a.field === b.field && a.q === b.q && a.regionSlug === b.regionSlug;
}

function readQuery(): Filters {
  const out: Filters = { ...EMPTY };
  try {
    const sp = new URLSearchParams(window.location.search);
    const region = sp.get('region');
    const ar = facAppRegion(region);
    if (ar) {
      out.sido = ar.hiraSido;
      const sggs = FAC_SGG[ar.hiraSido] || [];
      if (ar.prefix && sggs.includes(ar.prefix)) {
        // 시·군·구 이름이 정확히 하나로 떨어지면(예: 은평구) 시·군·구 선택값으로 보여 준다.
        out.sigungu = ar.prefix;
        out.prefix = '';
      } else {
        out.prefix = ar.prefix || '';
      }
      out.regionSlug = ar.slug;
    } else {
      const sido = sp.get('sido') || '';
      if (SIDO_ORDER.includes(sido)) out.sido = sido;
      const sigungu = sp.get('sigungu') || '';
      if (sido && (FAC_SGG[sido] || []).includes(sigungu)) out.sigungu = sigungu;
    }
    const type = sp.get('type') || 'all';
    if (FAC_TYPE_OPTIONS.some((t) => t.id === type)) out.type = type;
    const field = sp.get('field') || '';
    if (out.type === 'specialized' && FAC_SPECIALTY_FIELDS.includes(field)) out.field = field;
    const q = sp.get('q') || '';
    out.q = q.slice(0, 60);
  } catch {
    /* ignore */
  }
  return out;
}

const HOOK_S5 = HOOK.surgery5;

export default function FacilityPage() {
  const [f, setF] = useState<Filters>(EMPTY);
  const [visible, setVisible] = useState(PAGE_SIZE);
  const hydrated = useRef(false);

  useEffect(() => {
    const apply = () => setF(readQuery());
    apply();
    hydrated.current = true;
    window.addEventListener('popstate', apply);
    return () => window.removeEventListener('popstate', apply);
  }, []);

  // mirror filters in the URL (replaceState; no extra history entries)
  useEffect(() => {
    if (!hydrated.current) return;
    try {
      const sp = new URLSearchParams();
      if (f.regionSlug) sp.set('region', f.regionSlug);
      else {
        if (f.sido) sp.set('sido', f.sido);
        if (f.sigungu) sp.set('sigungu', f.sigungu);
      }
      if (f.type !== 'all') sp.set('type', f.type);
      if (f.field) sp.set('field', f.field);
      if (f.q) sp.set('q', f.q);
      const qs = sp.toString();
      window.history.replaceState(window.history.state, '', `${window.location.pathname}${qs ? `?${qs}` : ''}${window.location.hash}`);
    } catch {
      /* ignore */
    }
  }, [f]);

  // reset page size whenever filters change
  const fKey = `${f.sido}|${f.sigungu}|${f.prefix}|${f.type}|${f.field}|${f.q}|${f.regionSlug}`;
  useEffect(() => {
    setVisible(PAGE_SIZE);
  }, [fKey]);

  const regionInfo = f.regionSlug ? REGIONS.find((r: any) => r.slug === f.regionSlug) : null;
  const appRegion = f.regionSlug ? facAppRegion(f.regionSlug) : null;

  // 1) region + text search (ignores type)
  const baseList = useMemo(() => {
    const q = f.q.trim().toLowerCase();
    return FACILITIES.filter((x: any) => {
      if (f.sido && x.s !== f.sido) return false;
      if (f.sigungu && x.g !== f.sigungu) return false;
      if (f.prefix && !x.g.startsWith(f.prefix)) return false;
      if (q && !(x.n.toLowerCase().includes(q) || x.a.toLowerCase().includes(q) || x.g.toLowerCase().includes(q))) return false;
      return true;
    });
  }, [f.sido, f.sigungu, f.prefix, f.q]);

  const typeCounts = useMemo(() => {
    const c: Record<string, number> = {};
    for (const t of FAC_TYPE_OPTIONS) c[t.id] = baseList.filter(t.test).length;
    return c;
  }, [baseList]);

  const fieldCounts = useMemo(() => {
    const c: Record<string, number> = {};
    for (const fld of FAC_SPECIALTY_FIELDS) c[fld] = baseList.filter((x: any) => Array.isArray(x.sp) && x.sp.includes(fld)).length;
    return c;
  }, [baseList]);

  const list = useMemo(() => {
    const opt = FAC_TYPE_OPTIONS.find((t) => t.id === f.type) || FAC_TYPE_OPTIONS[0];
    let out = baseList.filter(opt.test);
    if (f.type === 'specialized' && f.field) out = out.filter((x: any) => Array.isArray(x.sp) && x.sp.includes(f.field));
    return out;
  }, [baseList, f.type, f.field]);

  const shown = list.slice(0, visible);
  const sggOptions = f.sido ? FAC_SGG[f.sido] || [] : [];

  const clearToOne = (patch: Partial<Filters>) => setF((prev) => ({ ...prev, ...patch }));

  const onSido = (v: string) => setF((prev) => ({ ...prev, sido: v, sigungu: '', prefix: '', regionSlug: '' }));
  const onSigungu = (v: string) => setF((prev) => ({ ...prev, sigungu: v, prefix: '', regionSlug: '' }));
  const onType = (id: string) => setF((prev) => ({ ...prev, type: id, field: '' }));
  const onField = (fld: string) => setF((prev) => ({ ...prev, field: fld }));

  const activeRegionLabel = appRegion
    ? `${appRegion.name}${appRegion.prefix && appRegion.prefix !== appRegion.name ? '' : ''}`
    : f.sido
      ? `${SIDO_LABEL[f.sido] || f.sido} ${f.sigungu || '전체'}`
      : '전국';

  const aiFlagged = (x: any) => x.ai === 1 || x.ai === 2 || x.ai === 3;
  const aiMatchedHere = f.regionSlug ? list.filter(aiFlagged).length : null;
  const aiIdBase = baseList.filter((x: any) => x.ai === 1 && x.air === 'identified').length;
  const aiSingleBase = baseList.filter((x: any) => x.ai === 1 && x.air === 'single').length;
  const aiAmbigBase = baseList.filter((x: any) => x.ai === 2).length;
  const aiInsuffBase = baseList.filter((x: any) => x.ai === 3).length;
  const aiIdList = list.filter((x: any) => x.ai === 1 && x.air === 'identified').length;
  const aiSingleList = list.filter((x: any) => x.ai === 1 && x.air === 'single').length;
  const aiAmbigList = list.filter((x: any) => x.ai === 2).length;
  const aiInsuffList = list.filter((x: any) => x.ai === 3).length;
  const cmS = CM_SURGERY;

  return (
    <div className="app-screen">
      <Masthead />
      <main className="wrap page fac-page">
        <nav className="crumbs" aria-label="위치">
          <Link to="/">홈</Link>
          <span aria-hidden="true">/</span>
          <span aria-current="page">지역별 재활·물리치료 기관 찾기</span>
        </nav>

        <header className="page-hero">
          <p className="kicker">공공데이터 대조 · 건강보험심사평가원 2026.9 기준</p>
          <h1>
            AI는 ‘재활’이라는 이름의 시설을 <span className="hl-red">0곳</span> 댔다.
            <br />
            그런데 AI가 이름을 댄 병원 <span className="hl-ink">{cmS.matchedSingle}곳</span>은 실제로 ‘재활의학과’를 두고 있었다.
            <br />
            심평원 공공데이터에는 <span className="hl-ink">{num(FAC_META.count)}곳</span>이 있다.
          </h1>
          <p className="lede">
            수술 질문 5개에 대한 AI 6곳의 답 {HOOK_S5.N}편 중 답변 본문에 재활 시설 이름이 나온 답은 {HOOK_S5.namedAnswers}편이었습니다.
            AI가 이름으로 부른 고유 엔티티 {cmS.namedEntities}개를 심평원 「전국 병의원 및 약국 현황」({FAC_META.as_of} 추출)과 공백 제거
            이름 완전 일치로 대조하니, 이름에 ‘재활’이 들어간 곳은 0곳이지만 <strong>{cmS.matchedSingle}곳은 실제로 진료과목 ‘재활의학과’를 둔
            의료기관</strong>이었습니다(단일 명칭 일치 · 동명 복수 후보 {cmS.ambiguousNameCount}개 · 명칭 불일치 {cmS.noNameMatch}개).
            심평원에 ‘재활의학과’가 등재된 의료기관은 전국{' '}
            <strong>{num(FAC_META.count)}곳</strong>입니다. 시·도와 시·군·구, 수술·재활 유형으로 좁혀 내 동네 기관을 찾고,
            GenRank.com 저장 데이터와 이름이 맞는 곳은 ‘AI 기록’으로 표시했습니다.
          </p>
          <p className="src-line">
            출처: {FAC_META.source}({FAC_META.as_of} 기준 · {FAC_META.registered} 등록) · 공공데이터포털{' '}
            <a href={FAC_META.url} target="_blank" rel="noopener noreferrer">
              data.go.kr/data/15051059 ↗
            </a>{' '}
            · {FAC_META.license}
          </p>
        </header>

        <section className="stat4 fac-stats" aria-label="핵심 숫자 넷">
          <div className="stat-sheet red">
            <span className="ss-n">
              {HOOK_S5.namedAnswers}
              <small>/{HOOK_S5.N}편</small>
            </span>
            <span className="ss-l">
              수술 질문 5개 · AI 6곳 답변 <b>본문</b>에 재활 시설 이름이 나온 답
            </span>
            <span className="ss-s">출처: GenRank.com · 측정 주 {META.weekStart}</span>
          </div>
          <div className="stat-sheet">
            <span className="ss-n">
              {num(FAC_META.count)}
              <small>곳</small>
            </span>
            <span className="ss-l">
              심평원 공공데이터에 진료과목 <b>‘재활의학과’</b>가 등재된 의료기관 (한방 제외)
            </span>
            <span className="ss-s">
              {FAC_META.dataset_title} · {FAC_META.as_of} 기준 · 17개 시·도
            </span>
          </div>
          <div className="stat-sheet slate">
            <span className="ss-n">
              {num(FAC_META.aiMatched)}
              <small>곳</small>
            </span>
            <span className="ss-l">
              위 기관 중 GenRank.com 저장 데이터 이름과 <b>공백 제거 완전 일치</b>한 ‘AI 기록’ — 기관 식별 확인 + 단일 명칭 후보
            </span>
            <span className="ss-s">
              기관 식별 확인 {num(FAC_META.aiIdentified)} · 단일 명칭 후보 {num(FAC_META.aiSingleCandidate)} · 동명 복수 후보{' '}
              {num(FAC_META.aiAmbiguousRows)}행 · 데이터 부족 {num(FAC_META.aiInsufficientRows)}행 · 지역 불일치 제외 16행 (대조 전{' '}
              {num(FAC_META.aiBeforeRows)}행)
            </span>
          </div>
          <div className="stat-sheet">
            <span className="ss-n">
              {num(FAC_META.bedsPositive)}
              <small>곳</small>
            </span>
            <span className="ss-l">
              물리치료실 병상을 <b>1개 이상</b> 신고한 기관
            </span>
            <span className="ss-s">의원 {num(FAC_META.byLevel['의원'])} · 요양병원 {num(FAC_META.byLevel['요양병원'])} · 병원 {num(FAC_META.byLevel['병원'])} · 종합 {num(FAC_META.byLevel['종합병원'])} · 상급 {num(FAC_META.byLevel['상급종합'])}</span>
          </div>
        </section>

        <div className="fac-api-box">
          <ApiStatusBadge variant="panel" />
        </div>

        {/* ---------------- FILTERS ---------------- */}
        <section className="fac-controls" aria-label="지역·재활 유형 필터">
          <div className="fac-filter-head">
            <h2>내 동네 재활의학과 찾기</h2>
            <p className="fac-filter-note">
              시·도 → 시·군·구 → 수술·재활 유형 순으로 좁힙니다. 목록은 진료 품질 순위가 아니라 심평원 공공데이터의 순서(병원급 우선, 같은
              종별은 이름순)입니다.
            </p>
          </div>

          <div className="fac-filter-row">
            <label className="fac-field" htmlFor="fac-sido">
              <span>시·도</span>
              <select id="fac-sido" value={f.sido} onChange={(e) => onSido(e.target.value)}>
                <option value="">전국 ({num(FAC_META.count)}곳)</option>
                {SIDO_ORDER.map((s) => (
                  <option key={s} value={s}>
                    {SIDO_LABEL[s] || s} ({num(FAC_META.bySido[s] || 0)}곳)
                  </option>
                ))}
              </select>
            </label>

            <label className="fac-field" htmlFor="fac-sgg">
              <span>시·군·구</span>
              <select id="fac-sgg" value={f.sigungu} onChange={(e) => onSigungu(e.target.value)} disabled={!f.sido}>
                <option value="">{f.sido ? `${SIDO_LABEL[f.sido] || f.sido} 전체` : '시·도를 먼저 고르세요'}</option>
                {sggOptions.map((g) => (
                  <option key={g} value={g}>
                    {g}
                  </option>
                ))}
              </select>
            </label>

            <label className="fac-field fac-field-search" htmlFor="fac-q">
              <span>기관명·주소 검색</span>
              <input
                id="fac-q"
                type="search"
                value={f.q}
                placeholder="예: 은평, 재활, 00로"
                onChange={(e) => setF((prev) => ({ ...prev, q: e.target.value.slice(0, 60) }))}
                autoComplete="off"
              />
            </label>
          </div>

          <div className="fac-type-chips" role="group" aria-label="수술·재활 유형">
            {FAC_TYPE_OPTIONS.map((t) => (
              <button
                key={t.id}
                type="button"
                className={`fac-type ${f.type === t.id ? 'on' : ''}`}
                aria-pressed={f.type === t.id}
                onClick={() => onType(t.id)}
              >
                <span>{t.label}</span>
                <b>{num(typeCounts[t.id] || 0)}</b>
              </button>
            ))}
          </div>

          {f.type === 'specialized' && (
            <div className="fac-spec-chips" role="group" aria-label="전문병원 지정 분야">
              <span className="fac-spec-label">지정 분야</span>
              <button type="button" className={`fac-spec ${f.field === '' ? 'on' : ''}`} aria-pressed={f.field === ''} onClick={() => onField('')}>
                전체 <b>{num(typeCounts.specialized || 0)}</b>
              </button>
              {FAC_SPECIALTY_FIELDS.map((fld) => (
                <button
                  key={fld}
                  type="button"
                  className={`fac-spec ${f.field === fld ? 'on' : ''}`}
                  aria-pressed={f.field === fld}
                  onClick={() => onField(fld)}
                  disabled={!fieldCounts[fld]}
                >
                  {fld} <b>{num(fieldCounts[fld] || 0)}</b>
                </button>
              ))}
            </div>
          )}
        </section>

        {/* ---------------- REGION CONTRAST ---------------- */}
        {regionInfo && (
          <section className="fac-region-banner" aria-label={`${regionInfo.name} 대조`}>
            <div>
              <p className="kicker">선택한 동네 · GenRank 지역 질문과 대조</p>
              <h3>
                {regionInfo.name} — AI 답변 본문 재활 시설 이름 <span className="red">{regionInfo.named}/{regionInfo.answers}편</span> · 심평원
                재활의학과 <strong>{num(appRegion?.count ?? 0)}곳</strong>
              </h3>
              <p className="fac-region-sub">
                “{regionInfo.questionText}” — AI {regionInfo.answers}편 중 재활 관련 낱말 {regionInfo.any}편, 답변 본문에 재활 시설 이름이
                직접 나온 답 {regionInfo.named}편. 질문 엔티티 기록에 잡힌 재활 시설은 {regionInfo.namedRehab.length}곳입니다. 아래 목록은
                심평원 공공데이터에 ‘재활의학과’가 등재된 기관을 그대로 보여 줍니다.
              </p>
              <p className="fac-region-links">
                <Link to={`/regions/${regionInfo.slug}/`}>{regionInfo.name} AI 답변 상세 차트 →</Link>
                <button
                  type="button"
                  className="fac-linkbtn"
                  onClick={() => {
                    setF({ ...EMPTY });
                  }}
                >
                  전국 목록으로 초기화
                </button>
              </p>
            </div>
          </section>
        )}

        {/* ---------------- RESULT HEAD ---------------- */}
        <section className="fac-results" aria-labelledby="fac-result-title">
          <div className="fac-result-head">
            <h2 id="fac-result-title">
              {activeRegionLabel} · {FAC_TYPE_OPTIONS.find((t) => t.id === f.type)?.label}
              {f.type === 'specialized' && f.field ? ` · ${f.field}` : ''}
              {f.q ? ` · “${f.q}”` : ''}
            </h2>
            <p className="fac-count" role="status">
              <strong>{num(list.length)}곳</strong> 중 {num(Math.min(visible, list.length))}곳 표시
              {aiMatchedHere !== null
                ? ` · 이 동네 AI 기록 ${aiMatchedHere}곳(식별 ${aiIdList} · 후보 ${aiSingleList} · 복수 ${aiAmbigList} · 부족 ${aiInsuffList})`
                : aiIdBase + aiSingleBase + aiAmbigBase + aiInsuffBase > 0
                  ? ` · AI 기록 식별 ${num(aiIdBase)} · 후보 ${num(aiSingleBase)} · 복수 후보 ${num(aiAmbigBase)} · 데이터 부족 ${num(aiInsuffBase)}`
                  : ''}
            </p>
          </div>

          <p className="fac-ai-key">
            <span className="fac-ai">기관 식별 확인</span> = 이름이 1곳만 일치하고 GenRank 지역(시·도·시·군·구) 문맥과 소재가 맞거나 동명 중 지역으로 1곳만 남음 ·{' '}
            <span className="fac-ai">단일 명칭 후보</span> = 이름이 1곳만 일치하지만 지역 문맥 없음(확정 아님) ·{' '}
            <span className="fac-ai amb">동명 복수 후보(주소 확인 필요)</span> = 같은 이름이 여러 곳 ·{' '}
            <span className="fac-ai ins">데이터 부족</span> = 지역 문맥과 HIRA 소재지가 어긋나 확인 불가. AI <b>답변 본문</b>에 이름이 나온 것은 아닙니다.
          </p>

          {f.prefix && (
            <p className="fac-prefix-note">
              {appRegion?.name || f.prefix} 지역 필터가 적용되어 있습니다 ({f.sido} · ‘{f.prefix}’로 시작하는 시·군·구). 시·군·구를
              직접 고르면 더 좁힐 수 있습니다.
            </p>
          )}

          {list.length === 0 ? (
            <div className="empty-state fac-empty">
              <p>
                <strong>이 조건에 맞는 기관이 없습니다.</strong> 공공데이터에 등재된 기관만 표시하므로, 조건을 넓히면 찾을 수 있습니다.
              </p>
              <p className="empty-links">
                {f.type !== 'all' && (
                  <button type="button" className="fac-linkbtn" onClick={() => onType('all')}>
                    재활 유형 ‘전체’로 넓히기
                  </button>
                )}
                {(f.sigungu || f.prefix || f.sido) && (
                  <button type="button" className="fac-linkbtn" onClick={() => setF({ ...EMPTY, q: f.q })}>
                    지역 필터 지우기 (전국)
                  </button>
                )}
                {f.q && (
                  <button type="button" className="fac-linkbtn" onClick={() => clearToOne({ q: '' })}>
                    검색어 지우기
                  </button>
                )}
              </p>
              <p className="fac-empty-tip">방문 전 전화로 재활의학과 진료·수술 후 재활 프로그램 운영 여부를 확인하세요.</p>
            </div>
          ) : (
            <>
              <ol className="fac-list">
                {shown.map((it: any, i: number) => (
                  <li key={`${it.n}-${it.a}-${i}`} className="fac-card">
                    <div className="fac-card-top">
                      <h3>{it.n}</h3>
                      <span className="fac-level">{it.l}</span>
                      {Array.isArray(it.sp) && it.sp.length > 0 && (
                        <span className="fac-tag spec">전문병원 {it.sp.join('·')}</span>
                      )}
                      {it.ai === 1 && it.air === 'identified' && (
                        <span className="fac-ai id" title="이름이 1곳만 일치하고 GenRank 지역 문맥과 소재가 맞음 (또는 동명 중 지역으로 1곳만 남음)">
                          AI 기록 · 기관 식별 확인
                        </span>
                      )}
                      {it.ai === 1 && it.air === 'single' && (
                        <span className="fac-ai" title="이름이 1곳만 일치하지만 GenRank 지역·주소 문맥이 없어 확정하지 않았습니다. 방문 전 전화 확인이 필요합니다.">
                          AI 기록 · 단일 명칭 후보
                        </span>
                      )}
                      {it.ai === 2 && (
                        <span className="fac-ai amb" title="같은 이름의 심평원 기관이 여러 곳이라 GenRank 지역 문맥만으로는 1곳을 고를 수 없습니다. 주소·전화로 확인하세요.">
                          동명 복수 후보(주소 확인 필요)
                        </span>
                      )}
                      {it.ai === 3 && (
                        <span className="fac-ai ins" title="이름은 1곳과 일치하지만 GenRank 지역 문맥과 HIRA 소재지가 달라 동일 기관 여부를 확인할 수 없습니다.">
                          데이터 부족(확인 필요)
                        </span>
                      )}
                    </div>
                    <p className="fac-addr">{it.a}</p>
                    <p className="fac-meta">
                      {it.t ? (
                        <a href={`tel:${it.t.replace(/[^0-9+]/g, '')}`} className="fac-tel">
                          {it.t}
                        </a>
                      ) : (
                        <span className="fac-muted">전화번호 미등재</span>
                      )}
                      {it.b > 0 && <span>물리치료실 병상 {it.b}</span>}
                      {it.sd > 0 && <span>재활의학과 전문의 신고 {it.sd}명</span>}
                      <span className="fac-muted">
                        {it.s} {it.g}
                      </span>
                    </p>
                    <div className="fac-card-links">
                      <a href={naverMap(it.n, it.g)} target="_blank" rel="noopener noreferrer">
                        네이버지도 ↗
                      </a>
                      <a href={kakaoMap(it.n, it.g)} target="_blank" rel="noopener noreferrer">
                        카카오맵 ↗
                      </a>
                      {it.h && /^https?:\/\//i.test(it.h) && (
                        <a href={it.h} target="_blank" rel="noopener noreferrer">
                          기관 홈페이지 ↗
                        </a>
                      )}
                    </div>
                  </li>
                ))}
              </ol>

              {list.length > visible && (
                <div className="fac-more">
                  <button type="button" className="btn" onClick={() => setVisible((v) => v + PAGE_SIZE)}>
                    더 보기 — 남은 {num(list.length - visible)}곳
                  </button>
                </div>
              )}
            </>
          )}
        </section>

        {/* ---------------- METHOD & SOURCE ---------------- */}
        <section className="fac-source" aria-labelledby="fac-source-title">
          <div className="sec-head">
            <span className="sec-no">출처</span>
            <div>
              <h2 id="fac-source-title">이 목록은 어떻게 만들었나 — 지어낸 기관은 0곳</h2>
              <p className="sec-sub">
                기관 이름·종별·주소·전화번호·좌표·홈페이지·물리치료실 병상수는 모두 심평원 공공데이터 원본 값입니다. 주소나 전화번호가 비어 있으면
                ‘미등재’로 표시하며 임의로 채우지 않습니다.
              </p>
            </div>
          </div>
          <div className="ev-split">
            <div className="ev-box">
              <p className="ev-k">데이터 출처</p>
              <ul className="fac-source-list">
                <li>
                  <strong>{FAC_META.source}</strong> — {FAC_META.dataset_title}
                </li>
                <li>기준일 {FAC_META.as_of} 추출 · {FAC_META.registered} 등록 · {FAC_META.downloaded} 내려받음</li>
                <li>
                  <a href={FAC_META.url} target="_blank" rel="noopener noreferrer">
                    data.go.kr/data/15051059 ↗
                  </a>{' '}
                  (공공데이터포털 파일데이터, CSV 12개)
                </li>
                <li>이용허락: {FAC_META.license}</li>
                <li>거르기 기준: {FAC_META.criteria} → {num(FAC_META.count)}곳</li>
                <li>좌표는 원본의 좌표(X)·좌표(Y) 값을 그대로 사용했습니다.</li>
              </ul>
            </div>
            <div className="ev-box">
              <p className="ev-k">한계 — 이 목록이 말하지 않는 것</p>
              <ul className="limits">
                {FAC_META.limitations.map((l: string, i: number) => (
                  <li key={i}>{l}</li>
                ))}
                <li>
                  AI 기록 표시는 기관 식별 확인 {num(FAC_META.aiIdentified)}곳 · 단일 명칭 후보 {num(FAC_META.aiSingleCandidate)}곳 · 동명 복수 후보{' '}
                  {num(FAC_META.aiAmbiguousRows)}행 · 데이터 부족 {num(FAC_META.aiInsufficientRows)}행입니다. 대조 전 이름 일치 {num(FAC_META.aiBeforeRows)}행 중
                  동명 기관 {num(FAC_META.aiHomonymRowsBefore)}행을 지역 문맥으로 재검증해, 지역 불일치 16행은 제외했습니다. 동명 기관은 지역·주소 없이
                  자동 확정하지 않았고, 이름이 다른 기관은 별칭으로 이어 붙이지 않았습니다.
                </li>
              </ul>
              <p className="ev-note">
                다시 만들기: <code>python3 scripts/build-facilities.py --download</code> (또는 내려받은 zip을 <code>--zip</code>으로 지정) →{' '}
                <code>src/data/facilities.json</code> 갱신 → <code>npm run build</code>
              </p>
            </div>
          </div>
          <div className="ev-cta">
            <Link className="btn primary" to="/#timeline">
              4주 재활 일정으로 돌아가기
            </Link>
            <Link className="btn" to="/#reversal">
              AI 0곳 → 재활의학과 {cmS.matchedSingle}곳 대조 보기
            </Link>
            <Link className="btn" to="/evidence/#public-data">
              방법론·한계 전체
            </Link>
          </div>
        </section>
      </main>
      <Footer />
    </div>
  );
}
