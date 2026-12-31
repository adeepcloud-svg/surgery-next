import { useCallback, useEffect, useState } from 'react';
import { useRouter } from '../lib/router';
import liveJson from '../data/genrank-live.json';

/**
 * GenRank.com API 상태 배지.
 *
 * 1) 브라우저는 먼저 같은 출처의 서버 프록시 `/api/genrank/status`를 호출합니다.
 *    (scripts/live-server.mjs — 서버가 GENRANK_API_KEY로 GenRank.com API v2를 대신 호출, 1콜)
 *      → 성공하면 LIVE API, 당시 응답 시각·에디션·1위를 표시.
 * 2) 정적 호스팅(GitHub Pages)처럼 프록시가 없으면(404/비JSON) 커밋된
 *    `data/genrank-live.json`(scripts/fetch_genrank.mjs가 실제 API로 만든 파일)으로
 *    SNAPSHOT FALLBACK을 표시합니다. 가짜 LIVE 표시는 하지 않습니다.
 * 3) 프록시가 응답했지만 오류(401/429/5xx/NO_KEY/네트워크)면 오류 코드·메시지를
 *    보여 주고, 화면 데이터는 저장된 스냅샷으로 계속 표시합니다.
 *
 * 한 화면에 배지가 둘 이상 있어도(마스트헤드 + 패널) API 호출은 한 번만 합니다
 * (모듈 수준 공유 캐시 60초). GenRank API 한도가 분당 10회이기 때문입니다.
 */

type Phase = 'snapshot' | 'live' | 'error';
export type LiveView = {
  phase: Phase;
  checkedLabel: string;
  edition: string;
  methodology: string;
  snapshotEdition: string;
  matches?: boolean;
  newEdition?: boolean;
  contentMismatch?: boolean;
  message?: string;
  errorCode?: string;
  errorStatus?: number;
  errorMessage?: string;
  proxyAbsent?: boolean;
  liveTop?: string[];
  liveTotal?: number;
  apiCalls?: number;
};

const STATIC: any = liveJson as any;

function comparison(data: any) {
  const saved = data.snapshot?.week_start;
  const live = data.edition?.week_start;
  const comparable = Boolean(saved && live);
  return {
    newEdition: comparable && saved !== live,
    contentMismatch: comparable && saved === live && data.snapshot?.matches === false,
  };
}

function staticFallback(): LiveView {
  if (STATIC?.status === 'ok') {
    const ed = STATIC.edition || {};
    return {
      phase: 'snapshot',
      checkedLabel: STATIC.fetched_at_label || '',
      edition: ed.week_start || '—',
      methodology: String(ed.methodology_version || '—'),
      snapshotEdition: STATIC.snapshot?.week_start || ed.week_start || '—',
      matches: !!STATIC.snapshot?.matches,
      ...comparison(STATIC),
      message: STATIC.message || '',
      proxyAbsent: false,
    };
  }
  return {
    phase: 'error',
    checkedLabel: STATIC?.failed_at_label || '',
    edition: '—',
    methodology: '—',
    snapshotEdition: '—',
    errorCode: STATIC?.error?.code || 'UNKNOWN',
    errorStatus: STATIC?.error?.http_status ?? undefined,
    errorMessage: STATIC?.error?.message || '상태 파일을 읽지 못했습니다.',
  };
}

const INITIAL = staticFallback();

// ---- shared probe cache (60s) so multiple badges on one page make one proxy call ----
const CACHE_MS = 60_000;
let cachedView: LiveView | null = null;
let cachedAt = 0;
let inflight: Promise<LiveView> | null = null;
const listeners = new Set<(v: LiveView) => void>();

async function doProbe(href: (to: string) => string): Promise<LiveView> {
  const fb = staticFallback();
  const ctrl = new AbortController();
  const timer = window.setTimeout(() => ctrl.abort(), 5000);
  try {
    const res = await fetch(href('/api/genrank/status'), {
      cache: 'no-store',
      signal: ctrl.signal,
      headers: { Accept: 'application/json' },
    });
    const ct = res.headers.get('content-type') || '';
    if (res.status === 404 || res.status === 405 || (res.ok && !ct.includes('json'))) {
      // 정적 호스팅: 서버 프록시 없음 → 저장된 실제 API 확인 기록으로 폴백
      return { ...fb, proxyAbsent: true };
    }
    let data: any = null;
    try {
      data = await res.json();
    } catch {
      data = null;
    }
    if (!data || typeof data !== 'object') {
      return {
        ...fb,
        phase: 'error',
        proxyAbsent: true,
        errorCode: `HTTP_${res.status}`,
        errorStatus: res.status,
        errorMessage: '프록시 응답을 해석하지 못했습니다.',
      };
    }
    if (data.ok) {
      return {
        phase: 'live',
        checkedLabel: data.checked_at_label || '',
        edition: data.edition?.week_start || '—',
        methodology: String(data.edition?.methodology_version || '—'),
        snapshotEdition: data.snapshot?.week_start || fb.edition,
        matches: !!data.snapshot?.matches,
        ...comparison(data),
        liveTotal: data.live?.orthopedics_total,
        liveTop: (data.live?.top3 || []).map((x: any) => x.name),
        apiCalls: data.api_calls,
        message:
          comparison(data).newEdition
            ? `저장된 스냅샷(${data.snapshot?.week_start})과 API 최신 에디션(${data.edition?.week_start})이 다릅니다.`
            : '',
      };
    }
    // 프록시는 응답했지만 API 오류 — 마지막 '성공' 확인 시각(fb.checkedLabel)은 그대로 둔다
    return {
      ...fb,
      phase: 'error',
      errorCode: data.code || `HTTP_${res.status}`,
      errorStatus: data.upstream_status ?? res.status,
      errorMessage: data.message || `API 오류 (HTTP ${res.status})`,
    };
  } catch (e: any) {
    return {
      ...fb,
      phase: 'error',
      errorCode: e?.name === 'AbortError' ? 'TIMEOUT' : 'NETWORK_ERROR',
      errorMessage:
        e?.name === 'AbortError'
          ? 'API 상태 확인이 5초 안에 끝나지 않았습니다.'
          : '서버 프록시에 연결하지 못했습니다. (네트워크 오류)',
    };
  } finally {
    window.clearTimeout(timer);
  }
}

function probe(href: (to: string) => string, force = false): Promise<LiveView> {
  if (!force && cachedView && Date.now() - cachedAt < CACHE_MS) return Promise.resolve(cachedView);
  if (!force && inflight) return inflight;
  if (force) inflight = null;
  const p = doProbe(href).then((v) => {
    cachedView = v;
    cachedAt = Date.now();
    if (inflight === p) inflight = null;
    listeners.forEach((fn) => fn(v));
    return v;
  });
  inflight = p;
  return p;
}

function shortKst(label: string): string {
  // "2026-12-30 18:41 KST" → "12-30 18:41 KST"
  const m = label.match(/^\d{4}-(\d{2}-\d{2} \d{2}:\d{2} KST)$/);
  return m ? m[1] : label;
}

export function ApiStatusBadge({ variant = 'compact' }: { variant?: 'compact' | 'panel' }) {
  const { href } = useRouter();
  const [view, setView] = useState<LiveView>(() => cachedView || INITIAL);
  const [busy, setBusy] = useState(false);

  const run = useCallback(
    async (force = false) => {
      setBusy(true);
      try {
        const v = await probe(href, force);
        setView(v);
      } finally {
        setBusy(false);
      }
    },
    [href],
  );

  useEffect(() => {
    const fn = (v: LiveView) => setView(v);
    listeners.add(fn);
    if (cachedView && Date.now() - cachedAt < CACHE_MS) {
      setView(cachedView);
    } else {
      run(false);
    }
    return () => {
      listeners.delete(fn);
    };
  }, [run]);

  const [slow,setSlow] = useState(false);
  useEffect(()=>{
    if (!busy) { setSlow(false); return; }
    const id = window.setTimeout(()=>setSlow(true),400);
    return ()=>window.clearTimeout(id);
  },[busy]);
  const label = busy ? '확인 중…' : view.phase === 'live' ? 'LIVE API' : view.phase === 'error' ? 'API ERROR' : 'SNAPSHOT FALLBACK';
  const tone = view.phase === 'live' ? 'live' : view.phase === 'error' ? 'error' : 'snapshot';
  // 두 시각을 섞지 않는다: 측정 주차(분석 에디션) ≠ API 상태 확인 시각
  const analyzedLabel = view.phase === 'live' ? view.edition : view.snapshotEdition;

  if (variant === 'compact') {
    return (
      <a
        className={`api-badge ${tone}`}
        href={href('/evidence/#api')}
        aria-label={`GenRank.com API 상태: ${label} · ${view.checkedLabel || '확인 시각 없음'}`}
        title={
          view.phase === 'live'
            ? `LIVE API — 방금 같은 출처 프록시가 GenRank.com API v2에 응답받음 (확인 시각 ${view.checkedLabel}) · 분석 측정 주차 ${view.snapshotEdition}`
            : view.phase === 'error'
              ? `API 오류 ${view.errorCode || ''} — 저장된 스냅샷(분석 측정 주차 ${view.snapshotEdition})으로 표시 중 · 마지막 API 확인 ${view.checkedLabel}`
              : `SNAPSHOT FALLBACK — 서버 프록시 없음 · 분석 측정 주차 ${view.snapshotEdition} · 마지막 API 상태 확인 ${view.checkedLabel}`
        }
      >
        <span className={`api-dot ${tone}`} aria-hidden="true" />
        <span className="api-label">{label}</span>
        <span className="api-time">{view.checkedLabel ? shortKst(view.checkedLabel) : ''}</span>
      </a>
    );
  }

  return (
    <div className={`api-panel ${tone}`} role="status" aria-live="polite">
      <div className="api-panel-head">
        <span className={`api-badge static ${tone}`}>
          <span className={`api-dot ${tone}`} aria-hidden="true" />
          <span className="api-label">{label}</span>
        </span>
        <span className="api-time">
          분석 측정 주차 <b>{analyzedLabel}</b> · API 상태 확인 {view.checkedLabel || '시각 없음'}
        </span>
        <button
          type="button"
          className="btn small api-retry"
          onClick={() => {
            cachedView = null;
            run(true);
          }}
          disabled={busy}
        >
          {busy ? '확인 중…' : '지금 다시 확인'}
        </button>
      </div>

      {busy && <p className="plan-alert">{slow ? '응답이 지연되고 있습니다. 저장된 자료를 먼저 볼 수 있습니다.' : 'GenRank API 응답을 기다리고 있습니다.'}</p>}
      {!busy && view.phase === 'live' && (
        <>
          <p className="api-main">
            <strong>LIVE API</strong> — 서버 프록시가 GenRank.com API v2에 직접 물어 받은 응답입니다. (
            {view.checkedLabel} · 호출 {view.apiCalls ?? 1}회)
          </p>
          <p className="api-detail">
            응답 에디션 <strong>{view.edition}</strong> (방법론 {view.methodology}) · 정형외과 {view.liveTotal ?? '—'}곳 · 1위{' '}
            {view.liveTop?.[0] || '—'}
            {view.matches === true ? ' · 커밋된 스냅샷과 일치' : ''}
          </p>
          <p className="api-detail">
            분석 측정 주차(화면 수치의 에디션) <strong>{view.snapshotEdition}</strong> · API 상태 확인 시각은 <strong>{view.checkedLabel}</strong> — 두 시각은
            다를 수 있습니다.
          </p>
          {view.contentMismatch && <p className="api-warn">측정 주는 같지만 방법론 또는 순위 데이터가 다릅니다.</p>}
          {view.newEdition && (
            <p className="api-warn">
              저장된 스냅샷(에디션 {view.snapshotEdition})과 API 최신 에디션({view.edition})이 다릅니다. 주간 갱신(fetch_genrank.mjs)과
              스냅샷 재수집이 필요합니다.
            </p>
          )}
        </>
      )}

      {!busy && view.phase === 'snapshot' && (
        <>
          <p className="api-main">
            <strong>SNAPSHOT FALLBACK</strong> — 지금은 서버 프록시가 없어(정적 배포) 저장된 스냅샷으로 표시 중입니다.
          </p>
          <p className="api-detail">
            분석 측정 주차(화면 수치의 에디션) <strong>{view.snapshotEdition}</strong> (방법론 {view.methodology}) · API 상태 마지막 확인{' '}
            <strong>{view.checkedLabel}</strong>
            {view.matches === true ? ' · 그때 API 최신 에디션과 스냅샷이 일치했습니다.' : ''} — API 상태를 확인한 시각과 화면 수치의 측정 주차는
            다른 개념입니다.
          </p>
          {view.contentMismatch && <p className="api-warn">측정 주는 같지만 방법론 또는 순위 데이터가 다릅니다.</p>}
          {view.newEdition && (
            <p className="api-warn">{view.message || '새 에디션이 발행되었습니다. 스냅샷 갱신이 필요합니다.'}</p>
          )}
          {view.proxyAbsent && (
            <p className="api-detail api-dim">
              프록시 엔드포인트 <code>/api/genrank/status</code> 없음 → 저장된 <code>data/genrank-live.json</code>으로 폴백.
              서버에서 <code>node scripts/live-server.mjs</code>로 실행하면 LIVE API로 바뀝니다.
            </p>
          )}
        </>
      )}

      {!busy && view.phase === 'error' && (
        <>
          <p className="api-main api-err" role="alert">
            <strong>
              API 오류 {view.errorCode ? `(${view.errorCode}${view.errorStatus ? ` · HTTP ${view.errorStatus}` : ''})` : ''}
            </strong>{' '}
            — {view.errorMessage || '알 수 없는 오류'}
          </p>
          <p className="api-detail">
            화면의 수치는 저장된 스냅샷(에디션 <strong>{view.edition}</strong> · 마지막 실제 API 확인{' '}
            <strong>{view.checkedLabel || '—'}</strong>)으로 계속 표시합니다. 지어낸 실시간 응답은 보여 주지 않습니다.
          </p>
        </>
      )}
    </div>
  );
}
