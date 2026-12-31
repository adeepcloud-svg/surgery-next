# 수술 다음 v2.3

수술 부위·퇴원일·지역을 선택하면 전화 확인표를 만들고 인쇄하거나 캘린더에 저장할 수 있습니다.

```sh
npm ci
npm run dev
```

## 실제 빌드 화면

| 모바일 홈 · 390×844 | 퇴원 준비표 · 390×844 |
|---|---|
| ![홈 입력 도구](docs/screenshots/mobile-home.png) | ![준비표와 전화 확인표](docs/screenshots/mobile-result.png) |

| 데스크톱 홈 · 1280px | 72개 지역 정보 격차 · 1280px |
|---|---|
| ![홈](docs/screenshots/desktop-home.png) | ![지역 비교](docs/screenshots/desktop-gap.png) |

홈과 `/plan/`은 같은 브라우저의 localStorage를 공유합니다. 부위·퇴원일·지역·기관·전화 확인 항목은 새로 열면 자동 복원됩니다. 공용 기기에서는 **저장 내용 지우기**를 누르세요. 인쇄물과 일정 파일에는 선택한 부위와 기관이 포함됩니다.

## GenRank API v2

`npm run fetch:genrank`는 서버 환경변수 GENRANK_API_KEY로 인증하여 https://www.genrank.com/api/v2 아래 네 경로를 조회합니다.

| GET 경로 | 확인 대상 |
|---|---|
| `/runs?language=ko&weeks=2` | 최근 측정 주 |
| `/categories/services-health-orthopedics/rankings?language=ko&limit=3` | 정형외과 상위 3개와 전체 수 |
| `/categories/services-health-spine/rankings?language=ko&limit=1` | 척추 순위와 전체 수 |
| `/categories/places-healthcare/rankings?language=ko&limit=1` | 병원·클리닉 순위와 전체 수 |

### API 응답에서 화면 대조까지

1. GenRank API 응답에서 추출한 고유 명칭과 횟수는 `data/snapshot/response_entities.json`, 질문 요약은 같은 폴더의 `national_questions.json`과 `questions.json`에 저장했습니다. 응답 본문부터 재집계하려면 비공개 원문 6개를 `data/snapshot/raw/`에 준비한 뒤 `npm run data`로 `src/data/app-data.json`을 생성합니다. 공개 저장소에는 이 단계의 결과가 포함됩니다.
2. **공개 재현** — `npm run crossmatch`가 위 응답 집계와 `src/data/facilities.json`의 심평원 목록을 대조합니다. `src/data/crossmatch.json`과 `src/data/questions-index.json`을 생성하고 시설별 표시를 갱신합니다. 69개 중 21개는 단일 명칭 후보이며 동일 기관 여부는 별도 확인해야 합니다.
3. `npm run verify`가 데이터·타입 검사 후 Pages 경로로 빌드하고 `dist/index.html`, `dist/q/<slug>/index.html` 등 정적 결과를 검사합니다. 근거 페이지의 질문과 기관 옆 ↗ 링크로 GenRank 원문을 확인할 수 있습니다.
4. 위 네 API 호출은 `src/data/genrank-live.json`과 `public/data/genrank-live.json`의 상태를 갱신합니다. 새 주차 전체 질문 분석은 별도 수집이 필요합니다.

### 예외 화면과 회귀 검사

| 기관 검색 0건 | API 지연 | API 오류 및 재시도 |
|---|---|---|
| ![검색 초기화](docs/screenshots/empty.png) | ![로딩](docs/screenshots/loading.png) | ![429 오류](docs/screenshots/error.png) |

실제 Pages 빌드를 Playwright로 촬영했습니다. 검색에는 결과가 없는 검색어를 입력했고 지연과 HTTP 429는 프록시 응답을 제어해 재현했습니다. 정적 호스팅에서 프록시가 없으면 저장된 자료를 표시합니다.

```sh
# npm run verify 이후 첫 터미널에서 실행
BASE_PATH=/surgery-next/ npm run serve
# 별도 터미널에서 실행
python3 -m pip install playwright
python3 -m playwright install chromium
python3 scripts/verify-home.py
python3 scripts/verify-plan.py
```

## 이전 버전 기록

> 이 앱은 진단·치료 처방이 아닌 **재활 준비 정보**입니다. 응급 상황은 119, 수술·재활 결정은 담당 의사와 상의하세요.


---

## ★ v2.1 (feat/v2.1-genrank) — GPT 팀장 감사 P0·P1 패치 + 반전 발견 검증 (2026-12-30)

기준 커밋 `fa55b41`(feat/v2.0)에서 분기한 **`feat/v2.1-genrank`** 브랜치 작업입니다. `feat/v2.0`(fa55b41)·`main`(22b91a6)은 그대로, `gh-pages` 배포·공모전 재제출 없음.

### P0-1 — 주간 상태 확인: API 상태 확인 시각 ≠ 분석 측정 주차
- `genrank-live.json`에 두 필드를 분리 저장: `api_status_checked_at_label`(API 상태를 확인한 시각) vs `analyzed_edition.week_start`(화면에 표시되는 수치의 측정 주차) + `api_latest_edition`.
- 실패하면 기존 `genrank-live.json`을 건드리지 않고 `data/live/last-error.json`만 남겨 마지막 정상 데이터를 유지합니다(`previous_committed_data_kept: true`).
- **⚠️ 워크플로 활성화 상태: 아직 ACTIVE 아님.** GitHub 연결 앱(OAuth)에 `workflows` 쓰기 권한이 없어 `.github/workflows/` 파일을 이 커밋으로 푸시할 수 없습니다. 템플릿은 `docs/weekly-refresh.workflow.yml`에 있으며, 활성화는 **사람이 GitHub 웹 UI에서**: ① Add file → Create new file → 경로 `.github/workflows/weekly-refresh.yml`에 템플릿 내용 붙여넣기 → commit ② Settings → Secrets and variables → Actions → New repository secret `GENRANK_API_KEY` 추가. 그 전까지는 활성화된 것처럼 표기하지 않습니다.

### P0-2 — 세 지표, 분모를 섞지 않음
| 지표 | 정의 | 수치 | 분모 |
|---|---|---|---|
| **A. 재활 관련 표현 언급** | 응답 원문에 4단어 통합(재활·물리치료·도수치료·운동치료) / ‘재활’ 단어만 | **25/30** (83.3%) · **24/30** (80.0%) — 둘 다 병기 | 수술 답 30편 |
| **B. 기관명에 ‘재활’ 문자열 포함** | API 엔티티 이름 문자열에 ‘재활’ 포함 (규칙 공개) | **0/69** (본문에 ‘재활’ 시설명 나온 답 0/30) | AI가 부른 고유 엔티티 69개 |
| **C. 재활의학과 등재 목록 대조** | 심평원 재활의학과 등재 목록(7,501곳)과 공백 제거 이름 완전 일치 | **21/69** 단일 명칭 후보 · 동명 복수 후보 1 · 일치 없음 47 | 같은 엔티티 69개 — **7,501곳은 전국 모집단 수이며 30답의 분모가 아님** |

### P0-3 — 엄격한 5분류 (지역·주소 없는 동명 자동 확정 0행)
- 수술 5질문 고유 엔티티 **69개**: 기관명·지역 일치 0 · 단일 명칭 후보 **21** · 동명 복수 후보 **1**(우리들병원, HIRA 4곳) · 일치 없음 **47** · 데이터 부족 0. (전국 질문에는 지역·주소 문맥이 없어 21곳도 ‘단일 명칭 후보’)
- AI 기록 이름 일치 **94행**(75개 이름, 동명 8개 이름·27행) → **기관명·지역 일치 63**(동명 지역해소 7 + 지역 일치 단독 56) · **단일 명칭 후보 10** · **동명 복수 후보 4**(서울본재활의학과의원×4) · **일치 없음 16**(지역 불일치 제외) · **데이터 부족 1**(온트재활의학과의원: GenRank 강남구 vs HIRA 서초구).
- 27행 전수 점검표를 `/evidence/#homonym-table`에 공개. `/facilities/` 배지: `AI 기록 · 기관명·지역 일치` / `AI 기록 · 단일 명칭 후보` / `동명 복수 후보(주소 확인 필요)` / `데이터 부족(확인 필요)`.

### P0-4 — 69 vs 63 원인 (원본 raw로 확인, 병원 삭제·추가 0)
- **69곳·164회 = 전체 수치**: D0 원본 raw 응답 30편 각각의 `entities[]`를 모두 센 값(164항목·고유 69). `data/snapshot/response_entities.json`으로 커밋.
- **63곳·156회 = 질문당 상위 20개 상한 목록**: `national_questions.json`의 `entities_this_week`는 질문당 20개 이름만 저장. 5질문 중 4개는 같았고 **무릎 인공관절 수술 질문만 raw 28개·41회 → 저장 20개·33회**로 잘려 6개 이름·8회가 빠짐(가톨릭대학교 은평성모병원, 건국대병원, 국민건강보험 일산병원, 부평힘찬병원, 인천사랑병원, 한림대동탄병원 + 다른 질문에도 있던 국제바로병원·분당서울대학교병원).
- 잘린 ‘가톨릭대학교 은평성모병원’이 심평원 재활의학과 등재 기관과 일치해 단일 명칭 후보가 20 → **21개**으로 늘었습니다. 15질문도 전체 **198/462** vs 상한 목록 172/422(차이 26개·40회).

### P0-5 — 빌드 버전·커밋 SHA 푸터/상태 표시
- `scripts/build-info.mjs` → `src/data/build-info.json`(버전 2.1.0 · commit SHA · 브랜치 · 빌드 시각 KST). 모든 페이지 푸터에 `v2.1.0 · <shortSha> (branch) · 빌드 시각 · 커밋 링크`.

### P1 — 질문별 정적 페이지·페이지별 OG 이미지
- `/q/<slug>/` **31개**(수술 5질문 포함 전국 질문 31) — 홈 반전 블록·근거 페이지 표에서 링크, sitemap 31 URL 추가(총 114 라우트).
- **Discovery #1**: 수술 질문 페이지에 상호작용 탐색기 — ① AI 언급 기관 → ② 이름에 ‘재활’ 포함 여부 → ③ 심평원 진료과 대조 결과 → ④ 사용자 확인 필요 사항(필터 + 동명 후보 펼치기).
- **Discovery #2**: 동일 조건 대조군(재활의학과 보유 여부별 AI 언급률) 데이터가 스냅샷에 없어 **미측정**으로 표시(합성 데이터 0).
- 페이지별 OG PNG **42개**(홈·기관찾기·근거·지역 + 부위 7 + 질문 31, `1200×630`, Pillow + Noto CJK, `scripts/build-og.py`) → `scripts/prerender.mjs`가 라우트별 `og:image` 연결.

### v2.1 검증 (2026-12-30)
- `npm run typecheck` 통과 · `npm test` **120/120** (69/63 재현·상한 차이, 21/1/47 대조, 94행 5분류, 동명 27행 표, 동명 무단 확정 0, 질문 31 라우트, OG 42개 1200×630, 빌드 SHA 푸터) · `npm run build` 114 라우트 · `npm run build:pages` 성공(BASE_PATH=/surgery-next/).
- 재현: `python3 scripts/build-facilities.py --download` → `python3 scripts/build-crossmatch.py` → `python3 scripts/build-og.py` → `node scripts/build-info.mjs` → `npm run build`.

---

## ★ v2.0 (feat/v2.0) — GenRank API 연결 · 심평원 공공데이터 기관 찾기 (2026-12-30)

v1.2.1이 GenRank Round 1에서 **47.2 / 80**(Claude 36 · GPT 52 · Gemini 51 · JEV 38 · Drex 47 · Liquid 59)을 받은 뒤, 점수를 잃은 두 지점을 정면으로 고쳤습니다. **main(v1.2.1)은 건드리지 않았고 모든 변경은 `feat/v2.0` 브랜치에 있습니다.**

| 잃은 지점 (v1.2.1) | v2.0에서 한 일 | 확인할 화면·코드 |
|---|---|---|
| API 기준 4항목 0점 — 실제 API 호출 코드·오류/폴백 UI·README API 경로·주간 갱신 워크플로가 없었음 | ① 실제 GenRank.com API v2를 호출하는 `scripts/fetch_genrank.mjs`(4콜) + 서버 프록시 `scripts/live-server.mjs`(1콜) ② 모든 페이지 마스트헤드·근거 페이지의 **LIVE API / SNAPSHOT FALLBACK / API ERROR** 상태 배지와 오류 UI ③ `.github/workflows/weekly-refresh.yml`(월요일 12:00 KST, 키 없으면 아무것도 안 하고 안내, 바뀐 JSON만 커밋) ④ 이 README의 엔드포인트·인증·한도·폴백 문서 | 마스트헤드 배지, `/evidence/#api`, `/facilities/`, `scripts/fetch_genrank.mjs`, `scripts/live-server.mjs`, `.github/workflows/weekly-refresh.yml` |
| 독창성 3.9/10 · “뜻밖의 발견” 0/5 — 정적 체크리스트라는 인상 | **AI 30답 재활 시설 이름 0곳 vs 심평원 공공데이터 재활의학과 7,501곳** 대조 + **지역별 재활·물리치료 기관 찾기** — 시·도 · 시·군·구 · 수술·재활 유형(외래·입원·요양병원·전문병원·물리치료실 병상) 필터, 전화·지도·홈페이지 연결, GenRank 저장 데이터에 이름이 오른 기관 ‘AI 기록’ 표시 | `/facilities/`, 홈 `#bias`, 4주·8주 타임라인, `/regions/*`, `/evidence/#public-data` |

### v2.0에서 실제로 확인한 것 (2026-12-30 18:41 KST)

- `GENRANK_API_KEY`(vault)로 `node scripts/fetch_genrank.mjs` 실행 → `GET /runs` · `/categories/services-health-orthopedics/rankings` · `/categories/services-health-spine/rankings` · `/categories/places-healthcare/rankings` **4콜 모두 HTTP 200**. 응답 에디션 **2026-12-27 · 방법론 7.3 · 정형외과 268 · 척추 200 · 병원·클리닉 214**, Top3 `서울대학교병원 · 서울아산병원 · 서울건우정형외과` — 커밋된 스냅샷과 **일치**(`snapshot.matches: true`). 결과는 `public/data/genrank-live.json`·`src/data/genrank-live.json`에 저장.
- `GENRANK_API_KEY`를 서버 환경변수로만 둔 `node scripts/live-server.mjs`에서 `/api/genrank/status` **HTTP 200 · LIVE API** 확인. 키가 없으면 `503 NO_KEY`, 한도 초과면 `429 RATE_LIMITED`, 그 외 오류는 `API ERROR` 배지와 오류 코드·메시지를 표시하고 **저장된 스냅샷으로 계속 표시**합니다.
- 정적 서버(`scripts/serve.mjs`, GitHub Pages와 동일 조건)에서는 프록시 404 → **SNAPSHOT FALLBACK**(마지막 실제 API 확인 시각 `2026-12-30 18:41 KST` · 에디션 2026-12-27)으로 자동 폴백.
- 건강보험심사평가원 「전국 병의원 및 약국 현황」(**2026-09-30 추출 · 2026-10-19 등록**, data.go.kr 15051059, 공공저작물 출처표시 제1유형)을 공공데이터포털에서 직접 내려받아(로그인·키 불필요) 파싱 → 진료과목 **‘재활의학과’ 등재 의료기관 7,501곳**(한방재활의학과 제외) 확인. 전국 17개 시·도, 시·군·구 240여 곳, 기관 종별·전화·주소·좌표·홈페이지·물리치료실 병상·전문병원 지정 분야 포함. **지어낸 기관·번호·주소 0건.**
- GenRank.com 저장 데이터(지역 72곳·부위 질문 엔티티 기록·순위표)에 이름이 오른 재활 시설과 기관명이 일치(공백 제거)하는 HIRA 기관 **94곳**을 ‘AI 기록’으로 표시. 예: **은평구 — AI 답변 본문 재활 시설 이름 0/6편 vs 심평원 재활의학과 83곳**. *(v2.1에서 이 94행을 엄격한 5분류로 재검증: 기관명·지역 일치 63 · 단일 명칭 후보 10 · 동명 복수 후보 4 · 일치 없음 16 · 데이터 부족 1 — 위 v2.1 섹션 참고)*
- 기존 기능 회귀 확인: Track A/B 문구·4주 체크 7항목·`.ics` 다운로드(VEVENT 3개, 파일명 `surgery-next-rehab-YYYY-MM-DD.ics`)·부위 차트·지역 72곳 정상.

### v2.0 GenRank.com API v2 연결 상세

| 항목 | 내용 |
|---|---|
| Base URL | `https://www.genrank.com/api/v2` (전부 GET, `language=ko` 필수) |
| 인증 | `Authorization: Bearer $GENRANK_API_KEY` — **서버/스크립트 환경변수에만**. 저장소·브라우저·응답 어디에도 키를 넣지 않습니다. 공개 저장소 시크릿 이름은 `GENRANK_API_KEY`. |
| 문서 | <https://www.genrank.com/api/v2/docs.md> · OpenAPI <https://www.genrank.com/api/v2/docs> |
| 한도(문서) | 분당 10회 · 하루 100회 · 한 달 1,000회 (공모전 등록 키는 상향). 프록시는 **성공 응답 30초 캐시** + 화면 내 배지 공유 캐시 60초로 방문 1회당 **1콜**, 주간 갱신 1회 **4콜**. |
| CORS | 없음 → 브라우저가 GenRank.com을 직접 부르지 않고 같은 출처 프록시 `/api/genrank/status`를 씁니다. 키를 페이지에 넣지 않습니다. |
| `scripts/fetch_genrank.mjs` | `GET /runs?language=ko&weeks=2` · `GET /categories/services-health-orthopedics/rankings?language=ko&limit=3` · `/categories/services-health-spine/rankings?language=ko&limit=1` · `/categories/places-healthcare/rankings?language=ko&limit=1` → 에디션·방법론·총수·Top3를 스냅샷(`src/data/app-data.json`)과 비교, `new_edition_available`·`snapshot.differences` 기록. 실패 시 이전 커밋 파일은 그대로 두고 `data/live/last-error.json` 기록 후 exit 1. |
| `scripts/live-server.mjs` | 정적 `dist/` 서빙 + `GET /api/genrank/status`(서버가 `GENRANK_API_KEY`로 정형외과 rankings 1콜). 응답: `ok`, `checked_at_label`, `edition`, `live.orthopedics_total/top3`, `snapshot.matches`, `api_calls: 1`. 키 미설정 `503 NO_KEY`. |
| 상태 배지 | `LIVE API`(프록시 200·`ok:true`) / `SNAPSHOT FALLBACK`(프록시 없음=정적 배포, `genrank-live.json`의 실제 API 확인 시각·에디션 표시) / `API ERROR`(401·429·503·타임아웃·네트워크, 코드·메시지 + 스냅샷 유지). 지어낸 응답은 표시하지 않습니다. |
| 주간 갱신 | `.github/workflows/weekly-refresh.yml` — 매주 월요일 03:00 UTC(12:00 KST) + 수동 `workflow_dispatch`. `GENRANK_API_KEY` 시크릿이 없으면 **아무것도 내려받지 않고** 안내 notice만 남기고 종료. 성공 시 `public/data/genrank-live.json`·`src/data/genrank-live.json`이 바뀐 경우에만 커밋. **설치 참고(⚠️ 아직 활성 아님):** Pickle GitHub 연결 앱에 `workflows` 쓰기 권한이 없어 이 파일은 푸시되지 않았습니다. 같은 파일을 저장소 **`docs/weekly-refresh.workflow.yml`** 에 템플릿으로 커밋해 두었으니, GitHub 웹(Add file → Create new file → `.github/workflows/weekly-refresh.yml`)에 그대로 복사하고 Secrets에 `GENRANK_API_KEY`를 추가해야 비로소 돕니다. |
| 키 없이 되는 것 | HIRA 파일데이터 다운로드·파싱(`python3 scripts/build-facilities.py --download`), `npm test`, `npm run build`. GenRank 라이브 호출만 `GENRANK_API_KEY`가 필요합니다. `DATA_GO_KR_KEY`는 **필요 없습니다**(파일데이터). |

> **아직 안 된 것(솔직히):** `fetch_genrank.mjs`는 최신 에디션·스냅샷 일치 여부를 확인하고 `genrank-live.json`을 갱신합니다. 새 에디션(다음 2027-01-03)이 나왔을 때 `data/snapshot/`과 `src/data/app-data.json`의 90답 수치 전체를 자동 재수집하는 단계는 원본 수집 스크립트와 `raw/`(저장소 제외)가 필요해 이번 범위에 넣지 않았습니다. 배지는 새 에디션이 감지되면 `새 에디션 … 스냅샷 갱신 필요` 경고를 표시합니다.

### v2.0 HIRA 공공데이터 상세

| 항목 | 내용 |
|---|---|
| 출처 | 건강보험심사평가원 「전국 병의원 및 약국 현황」 — `건강보험심사평가원_전국 병의원 및 약국 현황_20260930` |
| 주소·이용 | <https://www.data.go.kr/data/15051059/fileData.do> · 무료 · 공공저작물 출처표시 제1유형(상업적 이용·2차적 저작물 허용) |
| 기준일 | 2026-09-30 추출 · 2026-10-19 등록 · 2026-12-30 내려받음 |
| 거르기 | `의료기관별상세정보서비스_03_진료과목정보`에서 **진료과목코드명 = ‘재활의학과’**(양방) → `병원정보서비스`와 암호화요양기호로 결합. 한방재활의학과·약국·치과 제외. 결과 **7,501곳**(의원 5,862 · 요양병원 699 · 병원 509 · 종합병원 215 · 상급종합 47 · 한방병원 127 · 공공보건기관·정신병원 등 42). |
| 추가 필드 | 시설정보의 `물리치료실병상수`(1개 이상 6,614곳), 진료과목정보의 `과목별 전문의수`(신고값), 전문병원지정분야 `검색코드명`(관절 5 · 척추 8 · 뇌혈관 4 · 수지접합 3 등 지정 기관만). |
| 재현 | `python3 scripts/build-facilities.py --download` 또는 `--zip <파일>` / `--src <CSV 폴더>` → `src/data/facilities.json`(1.8MB) → `npm run build` |
| 한계 | 품질·실력 순위 아님 · 2026-09-30 분기 자료라 이후 개원·폐업·전화번호 변동 가능 · 부위별(무릎/어깨 등) 세부 전문 분야 데이터 없음 · ‘과목별 전문의수’는 0으로 신고된 기관이 많아 필터에 쓰지 않음 · ‘AI 기록’은 이름 문자열 일치 기준(본문 언급 아님) · 한방재활의학과 제외. 앱 `/evidence/#public-data`·`/facilities/` 하단에 동일 게시. |

### v2.0 변경 파일

- 신규: `scripts/fetch_genrank.mjs`, `scripts/live-server.mjs`, `scripts/build-facilities.py`, `scripts/check-data.mjs`, `.github/workflows/weekly-refresh.yml`, `src/components/ApiStatusBadge.tsx`, `src/pages/FacilityPage.tsx`, `src/lib/facilities.ts`, `src/data/facilities.json`, `src/data/genrank-live.json`, `public/data/genrank-live.json`
- 수정: `src/App.tsx`(라우트 `/facilities/`), `src/lib/router.tsx`(쿼리 문자열 링크 지원), `src/components/Chrome.tsx`(마스트헤드 배지·기관 찾기 메뉴·푸터 HIRA 출처), `src/pages/Home.tsx`(`#bias` 아래 공공데이터 대조·기관 찾기 링크), `src/components/Timeline.tsx`(4주·8주 → 기관 찾기 링크), `src/components/RegionPanel.tsx`(지역별 기관 찾기 버튼), `src/pages/EvidencePage.tsx`(`#public-data`, `#api`), `scripts/prerender.mjs`(`/facilities/` 라우트·sitemap 83 URL), `src/styles.css`, `public/fonts/*.woff2`(새 글자 포함 재서브셋, 합계 약 356KB), `package.json`(version 2.0.0, `npm test`·`facilities`·`fetch:genrank`·`serve:live`), `README.md`
- 바뀌지 않은 것: v1.2.1 스냅샷 수치(`src/data/app-data.json`), Track A/B 문구, 82개 기존 라우트, `main` 브랜치·`gh-pages` 배포.

### v2.0 검증 결과 (2026-12-30)

| 검사 | 명령 | 결과 |
|---|---|---|
| 타입 검사 | `npm run typecheck` | 통과 |
| 데이터 무결성 | `npm test` (`scripts/check-data.mjs`) | **26/26 통과** — 시설 7,501·byLevel/bySido 합 7,501·AI 일치 94·72개 지역 매핑·좌표 전부 존재·은평구 83·강릉아산병원 스팟체크·live JSON 4콜 200·스냅샷 일치·키 패턴 0 |
| 정적 빌드 | `npm run build` | **83개 라우트 + 404** · sitemap 83 URL (기존 82 + `/facilities/`) |
| 브라우저 검증 | `LD_LIBRARY_PATH=… python3 scratch/verify_v2.py` (Playwright, desktop 1440×900 · mobile 390×844) | **38/38 통과** — LIVE API(프록시) / SNAPSHOT FALLBACK(정적) / API ERROR(모킹 429) 상태, 시설 20개 초기 표시, 지역·유형·검색 필터, 빈 결과, 모바일 가로 넘침 없음, 홈·타임라인·지역 페이지 링크 이동, Track A/B·체크 7항목·`.ics`(VEVENT 3) 유지 |
| 스크린샷 | `screenshots/` (이 핸드오프 폴더) | `01`·`02` 기관 찾기 LIVE, `03`·`03b` 은평구 필터, `04` 전문병원 척추, `05`·`06` 모바일, `07` 스냅샷 폴백, `08` API 오류, `09` 홈 대조, `10` 4주 타임라인, `11` 지역 페이지, `12`·`13` 근거 페이지, `14` 모바일 홈 |

> 브라우저 콘솔 오류 2건은 의도한 상태 검증에서 나온 것입니다: 정적 서버의 `/api/genrank/status` 404(폴백 경로)와 모킹한 429(오류 UI 경로).

### v2.0 자체 점수 추정 (80점 기준 — 냉정하게)

| 항목 | v1.2.1(추정) | v2.0 추정 | 근거·남은 약점 |
|---|---:|---:|---|
| 독창성 | 3.9 | **5.0** | 0곳 vs 7,501곳 대조와 반대편을 실제로 찾아 주는 화면은 새롭지만, ‘재활’이라는 단일 주제·정적 차트 인상은 남음 |
| 데이터의 새 쓰임 | 4.0 | **6.5** | GenRank + HIRA + 회복 일정·지도·전화 연결. 다만 HIRA 밀도와 AI 언급률의 통계적 관계 분석까지는 안 감 |
| 사용자와 문제 | 5.0 | **6.5** | 퇴원 전날 밤 → 0/30 확인 → 4주 재활 → 내 동네 기관 전화. 실사용자 검증 수치는 여전히 없음 |
| 핵심 기능 | 5.0 | **6.5** | 필터·검색·빈 결과·지도·`.ics` 모두 실제 작동. 지역 72곳 한정 AI 대조의 표본 한계 |
| 디자인과 만듦새 | 6.0 | **7.0** | 기존 크림·주홍 차트 시스템 유지, 카드 격자 대신 편집형 목록. 모바일 마스트헤드가 2줄로 늘어남 |
| 검색 노출 | 6.5 | **7.0** | 83개 SSG 라우트·고유 title/description/JSON-LD·sitemap. 시설 개별 페이지는 없음 |
| GenRank.com 연결 | 6.0 | **7.5** | 모든 데이터 블록 링크·측정 주·실제 API 상태 배지·주간 워크플로. 새 에디션의 스냅샷 자동 재수집은 미완 |
| 안정성 | 5.5 | **8.0** | 키 미노출·오류/빈 결과/폴백 UI·README API 경로·테스트 스크립트. 서버 프록시는 로컬 실행 전용 |
| **합계** | **~47** | **~54–58** | 70+까지는 (1) 새 에디션 전체 스냅샷 자동 재수집, (2) 배포(`gh-pages`) 반영·실사용 반응/스타, (3) HIRA 데이터를 더 깊게 활용한 새 발견(예: 지역별 AI 언급률과 재활의학과 밀도 격차)이 필요합니다. |

---

## 0. v1.1 보강 — 자체 감사에서 나온 결함 3건과 수정 (2026-12-29)

공개 배포 전 자체 감사에서 나온 실질 결함 3건만 고쳤습니다. 수치는 하나도 새로 만들지 않았고, GenRank.com API 호출·배포·푸시도 하지 않았습니다(모든 수정은 로컬).

| # | 결함 (v1.0) | 수정 (v1.1) |
|---|---|---|
| 1 | **질문 편향 반론에 취약** — “수술 잘하는 병원을 물었으니 재활 시설이 안 나오는 건 당연”이라는 반론을 본문에서 다루지 않고 0/30만 강조 | `/` 히어로 아래에 **반론 블록** 추가(질문 편향은 인정, 그래도 25/30편이 스스로 재활을 말했는데 0/30편만 이름을 댔다는 빈칸), `/evidence/#control`에 **3중 대조 패널** — ① 수술 질문 5개(30답) 25/30(83.3%) 언급 → 이름 0/30 · 병원 69곳 중 0곳 ② 비수술·통증·전체 15질문(90답) 65/90(72.2%) → 4/90(4.4%) · 병원 198곳 중 4곳 (그중 수술 질문을 뺀 비수술·통증 10질문 60답만 보면 40/60(66.7%) → 4/60(6.7%)) ③ 순위표: 정형외과(268)·척추(200) Top 20·50 ‘재활’ 0곳(최고 #63) vs places-healthcare(214) Top 20 3곳(#6 국립재활원·#17 서울재활병원·#20 명지춘혜재활병원) |
| 2 | **급여 재활치료와 도수치료 관리급여 혼동** — D+4주 스크러버·인쇄 체크시트가 `43,850원 · 본인부담 95% · 연 15회`를 수술 후 재활의 헤드라인 비용처럼 표시 (물리치료 전공 심사위원이 바로 지적할 결함) | D+4주를 **두 트랙**으로 분리 — **Track A · 먼저 확인: 건강보험 급여 재활치료**(의사 처방 기반 단순·전문재활치료, 문구는 v1.2에서 교체 — 0-B 참조) / **Track B · 선택(별도 제도): 도수치료 관리급여**(2026-07-01 시행, 1회 30분 43,850원·본인부담률 95%·단순 계산 약 41,658원·1일 1회·주 2회·일반 연 15회, 관절 구축·강직 소견 시 연간 총 24회 — 0-B에서 예외·비용·초과 처리 문구 교체). Timeline·EvidencePage·PrintSheet·`.ics`·README 전부 반영 |
| 3 | **지표 라벨이 어려움** — “재활 시설 이름을 댄 답”과 “순위권 밖 엔티티에 기록된 재활 시설”의 차이가 한눈에 안 읽힘 | 라벨을 평이한 말로 통일 — **“이번 주 AI 답변 본문에 재활 시설 이름이 직접 나온 답”** vs **“본문엔 없지만 엔티티 기록에 잡힌 재활 시설(상위 20곳 밖 포함)”**. 두 수가 다를 때 1줄 해설 표시(예: 은평구 — 본문 0/6편, 엔티티 기록 2곳: 연신내아산온재활의학과의원·은평스타재활의학과의원). RegionPanel·BodyDossier·QBlock·Ticks·EvidencePage·RegionPage·RegionsIndex·인쇄 시트·메모 반영 |

바뀌지 않은 것: 데이터(에디션 2026-12-27 · 방법론 7.3 · 스냅샷 그대로), 82개 정적 라우트, 모든 수치. 폰트 서브셋만 새 글자 8개(꼭·꿔·냄·럽·률·빼·셉·썼)를 포함해 다시 생성했습니다(합계 약 286KB).

---

## 0-B. v1.2 — 의료 문구 예외·재현성 최종마감 (2026-12-29)

외부 심사 검수(첨부 `attachments/2026-12-29/Pasted text-833b593910d44b5da94e45c2b7fab772.txt`)의 의료·제도 정확성 지적과 재현성 보강 요청만 반영했습니다. **새 기능·새 데이터·새 수치는 없습니다.** GenRank API 호출·푸시·배포 없음(로컬만).

| # | 요청 | 반영 (v1.2) |
|---|---|---|
| 1 | Track A 문구 교체 | v1.1의 Track A 요약 문구를 삭제 → “수술·골절 이후 기능 회복을 위해 의학적 필요성에 따라 시행하는 건강보험 급여 재활치료입니다. 치료 종류와 시작 시점, 횟수는 수술 종류와 환자 상태 및 의사의 처방에 따라 달라집니다.” + 단순재활치료·전문재활치료는 인정 기준·시행 요건이 다름(전문재활치료는 인력·시설·항목별 기준 확인) 명시. `tracks.ts`·Timeline·EvidencePage `#policy`·PrintSheet·`.ics`·`stages.ts` 체크리스트·README 반영 |
| 2 | Track B 조기 치료 예외 | “다만 수술 후 관절운동범위 제한 등 조기 치료가 필요한 경우에는 의사의 의학적 판단에 따라 기본치료(2주·4회)를 먼저 시행하지 않고 도수치료를 시행할 수 있습니다.” 추가 — 2주·4회 선행을 예외 없는 의무로 표기하던 문구 제거 |
| 3 | 24회 표현 | “단순히 수술을 받았다는 이유만으로 자동 인정되지 않으며, 관절 구축·강직의 뚜렷한 소견이 있는 경우 기존 15회를 포함한 ‘연간 총 24회’까지 인정됩니다.” — 24회를 추가분처럼 쓰지 않고 기존 15회를 포함한 연간 총 횟수로 명시 |
| 4 | 비용 표현 | “1회 수가 43,850원, 본인부담률 95%. 단순 계산상 환자 부담 약 41,658원(반올림). 실제 본인부담액은 의료기관에 확인하세요.” |
| 5 | 초과분 규칙 | “관리급여 인정 횟수를 초과한 경우 해당 초과분은 건강보험 급여로 산정할 수 없습니다. 환자 부담으로 치료를 이용할 수 있는 경우에도 건강보험 및 실손보험 적용 여부는 별도로 확인해야 합니다.” (v1.2.1에서 팀장 권고 고정 문장으로 교체 — 0-C 참조) |
| 6 | 질문별 분포·판정 기준·표본 주의 | `/evidence/#control`에 수술 질문 5개 각각의 표(‘재활’ 낱말 X/6편 · 시설명 0/6편) + “시설명 판정 기준” 상자(build-data.py·스냅샷 스크립트가 실제로 센 방식 그대로: 답변에 붙은 API 엔티티 이름에 ‘재활’ 포함 여부, 프로그램·진료과 명칭 제외, 이름 기준 중복 제거) + “0/30이 말하는 범위”·표본 독립성 주의 |
| 7 | F3 검증 범위 | `/evidence/#f3`에 수집 단위·중복 URL 처리(URL 단위 제거 없음, 고유 도메인만 제거)·출처 분류 기준(전국 9버킷·지역 4버킷 입도 차이)·지역별 인용량 차이(지역당 26~60건, 중앙값 40) 주의 명시 |
| 8 | 사용자 검증·시연 메시지 | README §9에 `USER_VALIDATION_REPORT_v1.0` 빈 템플릿·프로토콜(5~8명·3과제) 추가 — 결과는 아직 미실시(지어내지 않음). §6·§9에 중심 문장(안) “수술은 끝났지만, 회복은 이제 시작입니다.” 반영 |

폰트 서브셋: 새 글자 9개(값·견·눠·델·될·셨·총·칭·킷)가 서브셋에 없어 `subset-fonts.py`로 다시 생성했습니다(합계 약 289KB).

---

## 0-C. v1.2.1 — 수치 표기 정리·GitHub 공개배포 (2026-12-29)

팀장(`surgery-next v1.2`) 검수 판정은 **“공개 배포 진행 권고 (단, 25/30 vs 24/30 정합성 확인 후)”**였습니다. 원자료(`src/data/app-data.json`) 실측 결과 오타가 아니라 **집계 기준이 두 가지**였음을 확인해 화면 표기를 정리한 뒤 공개 저장소·GitHub Pages에 배포했습니다. **새 기능·새 데이터·GenRank API 재호출 없음.**

| # | 정리 내용 | 반영 |
|---|---|---|
| 1 | `25/30`과 `24/30`은 오타가 아니라 두 기준 — **‘재활’ 낱말만** `5+4+4+5+6 = 24/30(80.0%)`, **4단어 통합(재활·물리·도수·운동)** `5+5+4+5+6 = 25/30(83.3%)`. 차이 1건은 손목·손가락 질문에서 ‘재활’ 대신 ‘물리치료’를 언급한 1편 | `/evidence/#control` 질문별 표에 두 열을 나란히 표시(합계 `24/30 (80.0%)` / `25/30 (83.3%)` / `0/30 (0%)`) + 표 아래 주석 “차이 1건: 손목·손가락 질문의 1편은 ‘재활’ 대신 ‘물리치료’를 언급함” + 대조① 카드·F1 문구에도 두 기준 병기 |
| 2 | Track B 초과분 고정 문장(팀장 권고) | “관리급여 인정 횟수를 초과한 경우 해당 초과분은 건강보험 급여로 산정할 수 없습니다. 환자 부담으로 치료를 이용할 수 있는 경우에도 건강보험 및 실손보험 적용 여부는 별도로 확인해야 합니다.” — `build-data.py`→`app-data.json`→`tracks.ts` 경유로 `/evidence/#policy`·D+4주 Timeline·인쇄 시트·`.ics`·`stages.ts`·README에 일관 반영. 초과분을 일률적 비급여라고 단정하던 기존 문장 제거 |
| 3 | `/evidence/#f3` 분모 구분 고정 문장 | “본 분석의 출처 비율은 인용 발생 건수 기준이며 동일 URL의 반복 인용을 독립적인 출처로 간주하지 않습니다. 별도로 고유 URL 및 고유 도메인 수를 공개하여 출처 다양성과 인용 빈도를 구분합니다. 지역별 인용량 차이도 존재하므로 전국 단위와 지역 단위의 비율을 동일한 모집단의 직접 비교로 해석하지 않습니다.” + 비율 상자 머리에 고유 URL(444·2,633) 병기 |
| 4 | `0/30` 해석 문장 유지·강조 | `/evidence/#control` “0/30 해석 — 이 숫자가 말하는 범위”·“표본 독립성 주의” 제목으로 강조. 30편을 독립 표본으로 오해하게 하는 표현은 0건(서로 독립적인 30개 관측치가 아니라는 주의 문구 유지) |
| 5 | 공개 배포 | GitHub 공개 저장소 `https://github.com/adeepcloud-svg/surgery-next` · GitHub Pages `https://adeepcloud-svg.github.io/surgery-next/` — 로컬 `npm run build:pages` 결과물을 `gh-pages` 브랜치로 푸시해 배포(Pages Source: Deploy from a branch → `gh-pages` / root). `.gitignore`에 `.env*`·`raw/` 제외 추가 |

---

## 1. 한 줄 발견

> 수술 잘하는 병원을 물은 질문 5개. AI 6곳의 답 **30편 중 25편(83.3%)** 이 재활·물리·도수·운동치료 중 하나를 말했습니다(‘재활’ 낱말만 **24/30 · 80.0%** — 4단어 통합 기준이 25/30 · 83.3%, 차이 1건은 손목·손가락 질문에서 ‘재활’ 대신 ‘물리치료’를 언급). 그런데 재활 시설을 **이름으로 부른 답은 0편**, 이름을 댄 병원 **69곳(164회) 중 ‘재활’이 들어간 곳도 0곳**이었습니다.

질문 15개·답 90편으로 넓혀도: 재활 언급 **65/90(72.2%)** → 재활 시설 이름 **4/90(4.4%)**, 이름을 댄 병원 198곳 중 4곳(2.0%).

| 근거 | 숫자 | 화면 |
|---|---|---|
| **F1** 수술 질문 5개 × AI 6곳 | 25/30편 재활 언급 · **0/30편** 시설 이름 · 69곳 중 0곳 | 홈 히어로 · D+0 · `/evidence/#f1-surgery` |
| **F1+** 정형외과·척추 15질문 90편 | 65/90 언급 · **4/90** 이름 · 198곳 중 4곳 | `/evidence/#f1-wide` |
| **반론** 질문 편향 3중 대조 | ① 수술 5질문 30답: 4단어 통합 25/30(83.3%) · ‘재활’ 낱말만 24/30(80.0%) → 이름 0/30(0%) · 69곳 중 0곳 ② 전체 15질문 90답 65/90(72.2%) → 4/90(4.4%) · 198곳 중 4곳 ③ 정형외과(268)·척추(200) Top 20·50 ‘재활’ 0곳(최고 #63) vs places-healthcare(214) Top 20 3곳(#6 국립재활원·#17 서울재활병원·#20 명지춘혜재활병원) | 홈 반론 블록 · `/evidence/#control` |
| **F2** GenRank.com 순위 | 정형외과 268·척추 200 중 ‘재활’ 이름 25개, **Top 20·50에 0곳**(최고 #63) vs 병원·클리닉 Top 20에 **3곳**(#6 국립재활원, #17 서울재활병원, #20 명지춘혜재활병원) | `/evidence/#f2` |
| **F3** 인용 출처 역전 | 전국 522건: 병원 홈페이지 **51.3%** · 리뷰/중개 3.6%(my-doctor.io 0) → 지역 72곳 2,889건: 네이버 **44.3%** · 리뷰/중개 **14.2%**. 수집 단위·중복 URL·분류 입도·지역별 수집량 차이는 `/evidence/#f3`의 검증 범위 상자에 명시 | `/evidence/#f3` |
| **F4** 지역 | 72개 지역 432답 중 재활 언급 291답(67.4%) · 본문에 이름이 나온 답 50답 · 4주 Top 5에 ‘재활’ 시설이 든 지역 3/72 | `/evidence/#regional`, `/regions/*` |
| **공식 Track A** 건강보험 급여 재활치료 | 먼저 확인 — 수술·골절 이후 기능 회복을 위해 의학적 필요성에 따라 시행하는 건강보험 급여 재활치료(단순재활치료·전문재활치료). 치료 종류와 시작 시점, 횟수는 수술 종류와 환자 상태 및 의사의 처방에 따라 달라짐. 세부 본인부담률·횟수는 담당 의사·원무과 확인 | 홈 D+4주 · `/evidence/#policy` |
| **공식 Track B** 도수치료 관리급여 (별도 제도) | 2026-07-01 시행(고시 제2026-134~136호) · 1회 30분 **1회 수가 43,850원** · **본인부담률 95%** · 단순 계산상 환자 부담 약 41,658원(반올림, 실제 본인부담액은 의료기관 확인) · 1일 1회·주 2회·일반 연 15회 · 기본적으로 기본물리치료·단순재활치료를 최소 2주·4회 이상 우선 시행하되, **수술 후 관절운동범위 제한 등 조기 치료가 필요한 경우에는 의사의 의학적 판단에 따라 기본치료(2주·4회)를 먼저 시행하지 않고 도수치료를 시행할 수 있음** · 관절 구축·강직의 뚜렷한 소견이 있으면 기존 15회를 포함한 **연간 총 24회**까지 인정(수술 받았다는 이유만으로 자동 인정되지 않음) · 관리급여 인정 횟수를 초과한 경우 해당 초과분은 건강보험 급여로 산정할 수 없음(환자 부담으로 치료를 이용할 수 있는 경우에도 건강보험 및 실손보험 적용 여부는 별도 확인) | 홈 D+4주 · `/evidence/#policy` |

공식 기준(보건복지부·심평원)은 GenRank.com 데이터와 **섞지 않고 출처를 따로** 표기했습니다.

---

## 2. 무엇을 하는 앱인가

**여는 순간(3초)**: “수술 잘하는 병원을 물었다. AI 30답 중 25편이 재활을 말했다. 재활 시설 이름은, 0곳.” — 빨간 측정 도장(측정 주 2026-12-27 · 방법론 7.3). 그 아래 **반론 블록**에서 “질문 편향 아닌가?”를 먼저 꺼내 3중 대조로 답합니다.

1. **01 일곱 부위 인체 차트** — 뒤에서 본 몸통 SVG(목·어깨·허리·무릎·발목·손목·고관절). 관절을 누르면(키보드 Enter/Space 가능) 그 부위의 실제 질문·AI 6곳 답 집계, 답변 원문 인용, 4주간 이름이 오른 병원, 이번 주 답변 본문에 재활 시설 이름이 나온 답 0편/1편을 오른쪽(모바일은 아래) 도시에(dossier)로 엽니다.
2. **02 수술 후 D+0 → 4주 → 8주 → 12주 스크러버** — 시점을 움직이면 그 시점의 사실과 체크리스트가 바뀝니다.
   - D+0: 퇴원 전 의사에게 물을 3가지 포함 체크 5
   - 4주: **Track A 건강보험 급여 재활치료(먼저 확인)** · **Track B 도수치료 관리급여(선택·별도 제도)** 두 트랙과 확인 7(조기 치료 예외·연간 총 24회·초과분 원칙·실손보험 포함)
   - 8주: 선택한 동네의 AI 답 재확인 + 재활 시설 직접 검색 4
   - 12주: 다음 주 에디션 확인 3
   - 수술·퇴원일을 넣으면 4주/8주/12주 날짜가 계산되고 **`.ics` 캘린더 파일**을 내려받습니다(VEVENT 3개, UTC·KST 10:00).
   - **“의사에게 물을 3가지” 복사**, **인쇄용 임상 체크시트**(`@media print` — 선택 지역·날짜·체크 표시까지).
3. **03 내 동네 — 전국 72개 지역** — 빠른 버튼(은평구·강릉시·강남구·해운대구·수성구·분당구)과 시·도별 드롭다운. 선택 즉시: 지역 질문의 재활 낱말이 나온 답/답변 본문에 재활 시설 이름이 나온 답 편 수, AI가 4주간 이름을 올린 병원 상위 8곳(GenRank.com 엔티티 링크 + 네이버지도/카카오맵 검색), 질문 엔티티 기록에 잡힌 재활 시설(상위 20곳 밖 포함, 두 수가 다르면 1줄 해설), 인용 출처 미니 차트, PT 스튜디오 측정 여부.
   - PT 스튜디오는 53개 지역만 측정 → **은평구처럼 미측정 지역은 “이 동네는 아직 PT 측정 전”** 상태를 솔직하게 표시하고 가까운 측정 지역으로 안내합니다.
   - 상태는 `localStorage`와 URL 쿼리(`?region=seoul-eunpyeong&part=knee`)에 보존됩니다.
4. **부위별 7개 상세 페이지** `/body/{neck,shoulder,back,knee,ankle,wrist,hip}/` — 질문별 전체 차트(답변 원문 인용 2개, 낱말 칩, 상위 10곳, 재활 시설 이름, GenRank.com 질문 링크).
5. **지역별 72개 상세 페이지** `/regions/{slug}/` + 전체 목록 `/regions/`.
6. **근거·방법론** `/evidence/` — **질문 편향 반론과 3중 대조(`#control`)**, F1/F1+/F2/F3/F4, 인용 역전 차트, Track A/B 공식 기준, 측정 패널, **한계**를 전부 공개.

### 정적 라우트 (v2.1 114개 + 404, 모두 초기 HTML에 본문 포함)

| 경로 | 수 | 내용 |
|---|---:|---|
| `/` | 1 | 메인 차트 · 스크러버 · 지역 조회 · 반전 검증(`#bias`/`#reversal`) |
| `/evidence/` | 1 | 근거·방법론·한계 · 반전 검증(`#breakthrough`) · 동명 27행 표(`#homonym-table`) |
| `/regions/` | 1 | 지역 72곳 인덱스 |
| `/facilities/` | 1 | 심평원 재활의학과 7,501곳 기관 찾기 (AI 기록 5분류 배지) |
| `/body/{part}/` | 7 | 부위별 상세 (목·어깨·허리·무릎·발목·손목·고관절) |
| `/q/{slug}/` | 31 | **v2.1** 질문별 독립 정적 페이지(전국 질문 31개 · 수술 5질문은 반전 대조 + Discovery #1 상호작용 탐색기) |
| `/regions/{slug}/` | 72 | 지역별 상세 (정형외과 72곳, 그중 53곳 PT 포함) |
| `404.html` | 1 | 없는 주소 안내 |

각 라우트에 고유 `<title>`, `<meta name="description">`, `canonical`, `og:title/description/image/url`, `twitter:card`, JSON-LD(WebSite/BreadcrumbList)가 들어가고, **v2.1부터 페이지별 `og:image`**(`/og/*.png`, 42개 `1200×630`)가 라우트별로 연결됩니다. 새 파일: `scripts/build-crossmatch.py`, `scripts/build-og.py`, `scripts/build-info.mjs`, `src/data/crossmatch.json`, `src/data/questions-index.json`, `data/snapshot/response_entities.json`, `public/og/*.png`, `src/pages/QuestionPage.tsx`, `src/lib/crossmatch.ts`.

각 라우트에 고유 `<title>`, `<meta name="description">`, `canonical`, `og:title/description/image/url`, `twitter:card`, JSON-LD(WebSite / BreadcrumbList)를 심었고, `sitemap.xml`(82 URL)·`robots.txt`(전체 허용)를 생성합니다.

---

## 3. GenRank.com API v2 사용 범위

- **API 호출은 D0 스냅샷 수집 때만** 했고(2026-12-29 13:36~13:43 KST, `GET` 71회, `language=ko`), 응답을 `data/snapshot/`에 저장해 빌드에 사용합니다. **브라우저와 저장소에 API 키가 없습니다**(키는 수집 스크립트 환경변수에만 두었고 저장소에는 포함하지 않음).
- 사용한 엔드포인트: `GET /api/v2/runs`, `/regions`, `/categories/{key}/questions`, `/categories/{key}/rankings`, `/categories/{key}/citations`, `/questions/results`, `/entities/{id}` — 카테고리 4종 `services-health-orthopedics`, `services-health-spine`, `places-healthcare`, `services-fitness-pt`와 지역 질문(정형외과 72 + PT 53).
- 앱 화면의 모든 데이터 블록은 해당 GenRank.com 페이지로 직접 링크합니다:
  - 카테고리 `https://www.genrank.com/ko-kr/c/{key}`
  - 질문 `https://www.genrank.com/ko-kr/q/{slug}`
  - 엔티티 `https://www.genrank.com/ko-kr/e/{slug}`
  - 지역 카테고리 `https://www.genrank.com/ko-kr/c/{key}/r/{region_slug}`
- 주간 갱신(v1.2.1까지 수동): `/runs`에서 최신 `completed` 에디션의 `week_start`가 바뀌면 같은 수집 스크립트를 다시 돌려 `data/snapshot/`을 갱신하고 `npm run data && npm run build` (매주 일요일 KST는 한도가 낮아지므로 월요일 낮 권장). **v2.1 기준 워크플로 템플릿(`docs/weekly-refresh.workflow.yml`)은 아직 활성화되지 않았습니다** — GitHub 웹 UI로 `.github/workflows/weekly-refresh.yml`에 옮기고 `GENRANK_API_KEY` 시크릿을 넣어야 매주 월요일 12:00 KST 상태 확인이 시작됩니다. 활성화되면 새 에디션 감지 시 배지에 경고를 띄웁니다(전체 스냅샷 자동 재수집은 수동).
- 데이터 라이선스(Terms §3): 출처를 **“GenRank.com”**으로 명시, 지수 전체·상당 부분 재배포 금지, 브랜드 보증 암시 금지 — 이 앱은 집계 수치와 개별 질문·엔티티 링크만 사용합니다.

---

## 4. 데이터 재현 · 폴더 구조

```
surgery-next/
├─ data/snapshot/            # D0에서 저장한 GenRank API v2 응답(정규화 12개; 발췌 raw/는 .gitignore로 공개 저장소 제외)
├─ scripts/
│  ├─ build-data.py          # 스냅샷 → src/data/app-data.json (350KB, 앱 데이터)
│  ├─ build-facilities.py    # HIRA 공공데이터 zip/CSV → src/data/facilities.json (v2.0, 7,501곳)
│  ├─ fetch_genrank.mjs      # GenRank API v2 상태·에디션 확인 → public/data/genrank-live.json (v2.0)
│  ├─ live-server.mjs        # 정적 서버 + /api/genrank/status 라이브 프록시 (v2.0)
│  ├─ check-data.mjs         # 데이터 무결성·키 노출 검사 (npm test, v2.0)
│  ├─ subset-fonts.py        # 사용 글자만 서브셋해 public/fonts/*.woff2 생성
│  ├─ prerender.mjs          # 83개 라우트 정적 HTML + sitemap.xml + robots.txt + 404
│  └─ serve.mjs              # BASE_PATH를 이해하는 로컬 정적 서버(프록시 없음)
├─ .github/workflows/weekly-refresh.yml  # 주간 GenRank API 상태 갱신 (v2.0)
├─ src/
│  ├─ data/app-data.json     # GenRank 스냅샷 화면 숫자의 단일 출처
│  ├─ data/facilities.json   # HIRA 재활의학과 기관 목록 (v2.0)
│  ├─ data/genrank-live.json # 마지막 실제 GenRank API 확인 기록 (v2.0)
│  ├─ lib/                   # data.ts · facilities.ts · router.tsx · ics.ts · memo.ts · stages.ts
│  ├─ components/            # AnatomyFigure · BodyDossier · Timeline · RegionPanel · QBlock · Chrome · ApiStatusBadge
│  ├─ pages/                 # Home · BodyPage · RegionPage · RegionsIndex · FacilityPage · EvidencePage · NotFound
│  ├─ styles.css             # 크림 종이·잉크·주홍·슬레이트 디자인 시스템 + 반응형 + @media print
│  ├─ entry-server.tsx       # SSG 렌더 진입점
│  └─ main.tsx               # hydrateRoot
├─ public/                   # og-image.png · favicon.svg · fonts/*.woff2 · .nojekyll
└─ dist/                     # 빌드 결과(main에는 올리지 않음 — gh-pages 브랜치 루트로 배포)
```

```bash
# 1) 의존성 (Node 20+)
npm install
# 2) 데이터 다시 만들기(선택 — 커밋된 app-data.json과 동일 결과)
python3 scripts/build-data.py
# 3) 폰트 서브셋(선택 — UI 문구를 바꿨다면; 원본 TTF는 저장소 밖에 둠)
#    python3 scripts/subset-fonts.py --src-dir /path/to/fonts-src
# 4) 무결성 검사·로컬 빌드 (루트 기준 '/')
npm test
npm run build
# 5) 로컬 미리보기 → http://localhost:4173/ (정적, SNAPSHOT FALLBACK 배지)
node scripts/serve.mjs
# 5-L) 라이브 프록시 포함 미리보기 → http://localhost:4174/ (LIVE API 배지, 키는 서버 환경변수에만)
GENRANK_API_KEY=... node scripts/live-server.mjs
# 6) (v2.0) 공공데이터·API 상태 다시 만들기
python3 scripts/build-facilities.py --download   # HIRA 최신 zip → src/data/facilities.json
GENRANK_API_KEY=... node scripts/fetch_genrank.mjs  # → public/data/genrank-live.json
```

### GitHub Pages용 빌드

```bash
# 프로젝트 페이지: https://<user>.github.io/surgery-next/
BASE_PATH=/surgery-next/ SITE_URL=https://<user>.github.io/surgery-next npm run build

# 사용자 페이지(저장소 이름이 <user>.github.io)라면
BASE_PATH=/ SITE_URL=https://<user>.github.io npm run build
```

- `BASE_PATH`는 Vite `base`·자산 URL·내부 링크·사전 렌더 경로에 일괄 반영됩니다.
- `SITE_URL`은 canonical·og:image·sitemap의 절대 주소에 쓰입니다.
- `dist/`에는 `.nojekyll`, `404.html`, `sitemap.xml`, `robots.txt`가 포함됩니다.

---

## 5. GitHub 공개 저장소 + GitHub Pages 배포 (완료 — 2026-12-29)

- 공개 저장소: <https://github.com/adeepcloud-svg/surgery-next> (public)
- 배포 주소: <https://adeepcloud-svg.github.io/surgery-next/> (GitHub Pages — `gh-pages` 브랜치, Deploy from a branch)
- `main`에는 소스만 두고, `npm run build:pages`로 만든 `dist/` 내용을 `gh-pages` 브랜치 루트로 푸시합니다. (`dist/`에는 `.nojekyll`, `404.html`, `sitemap.xml`, `robots.txt` 포함)
- 참고: GitHub Actions 워크플로 파일(`.github/workflows/*.yml`)은 GitHub 연결 앱에 `workflows` 쓰기 권한이 없으면 푸시가 거부되므로, 이번 배포는 브랜치 배포를 사용했습니다.

다음은 동일한 절차를 다시 밟을 때를 위한 명령 기록입니다.

```bash
cd /workspace/surgery-next
# 1) main 소스 커밋·푸시
git push -u origin main
# 2) 프로젝트 페이지용 정적 빌드 (BASE_PATH=/surgery-next/)
npm run build:pages
# 3) dist/ 내용을 gh-pages 브랜치로 푸시 (별도 폴더에서 깨끗한 루트 브랜치 생성)
rm -rf ../handoffs/gh-pages-build && cp -r dist ../handoffs/gh-pages-build
cd ../handoffs/gh-pages-build && git init -b gh-pages && git add -A \
  && git commit -m "deploy: 수술 다음 v1.2.1" \
  && git push --force https://github.com/adeepcloud-svg/surgery-next.git gh-pages
```

- 저장소 **Settings → Pages → Source: Deploy from a branch → `gh-pages` / (root)** 로 설정하면 `gh-pages` 푸시마다 자동 반영됩니다.
- 커밋 전 확인: `git status`에 `node_modules/`, `dist/`, `dist-ssr/`, `.env*`, `raw/`가 없어야 하고, 저장소 어디에도 GenRank 발급 API 키 문자열이 없어야 합니다(키는 수집 스크립트 환경변수에만 두고 저장소에는 넣지 않음).
- 제출물: ① 배포 주소 ② GitHub **커밋 주소**(`github.com/adeepcloud-svg/surgery-next/commit/<sha>`) ③ 시연 영상 주소(YouTube 공개) ④ 작품 설명 ⑤ 소개 게시물 최대 3개.
- 공모전 제출 페이지: <https://www.genrank.com/ko-kr/contest/entry>

---

## 6. 시연 영상 대본 (60~75초, 1440×900 화면 녹화 권장)

> **중심 문장(안)**: “수술은 끝났지만, 회복은 이제 시작입니다.” — 70초 시연 영상과 소개 게시물 3개(#9-3 참조)의 메시지를 이 한 문장으로 통일하는 안입니다(검수 의견).

| 컷 | 초 | 화면 | 자막/나레이션 |
|---|---:|---|---|
| 1 | 0–4 | 홈 히어로 | “수술 잘하는 병원을 물었습니다. AI 30답 중 25편이 재활을 말했는데 — 재활 시설 이름은 **0곳**.” |
| 2 | 4–12 | 히어로 → **반론 블록** | “먼저 가장 날카로운 반론부터 — 수술 잘하는 병원을 물었으니 당연하다? 맞습니다. 그런데 그 30편 중 25편이 스스로 ‘수술 후 재활이 중요하다’고 말했는데, 어디서 받는지는 0편이 이름을 댔습니다.” |
| 3 | 12–24 | 인체 차트에서 관절 ‘목’ → ‘무릎’ 클릭 | “관절을 누르면 그 부위 질문에 AI가 뭐라고 답했는지, 이름을 댄 병원은 어디인지 바로 보입니다. ‘목’은 5/6편이 재활을 말했는데 답변 본문에 재활 시설 이름이 나온 답은 1편.” |
| 4 | 24–36 | 스크러버를 D+0 → 4주로 | “퇴원일부터 4주, 8주, 12주. 4주에는 두 트랙을 나눠 보여 줍니다 — 먼저 건강보험 급여 재활치료, 그리고 별도 제도인 도수치료 관리급여: 1회 수가 43,850원, 본인부담률 95%, 주 2회·일반 연 15회. 다만 수술 후 관절운동범위 제한 등 조기 치료가 필요한 경우에는 의사의 판단으로 기본치료 없이 바로 시행할 수 있고, 관절 구축·강직 소견이 있으면 기존 15회를 포함한 연간 총 24회까지 인정됩니다.” |
| 5 | 36–46 | 체크박스 2개 체크 → 퇴원일 입력 → `.ics` 다운로드 → 캘린더 알림 미리보기(또는 파일명) | “퇴원일을 넣으면 4주·8주 점검일이 계산되고, 캘린더 파일로 저장됩니다.” |
| 6 | 46–52 | “의사에게 물을 3가지 복사” → 메모 붙여넣기 → “체크시트 인쇄” → 인쇄 미리보기 | “의사에게 물을 3가지 복사, 인쇄용 체크시트까지.” |
| 7 | 52–64 | 지역 ‘은평구’ → ‘강릉시’ | “우리 동네 72곳. 은평구는 재활 시설 이름 0편이고, 강릉시는 PT 스튜디오까지 측정돼 있습니다. 은평구는 PT 미측정이라고 솔직하게 표시합니다.” |
| 8 | 64–72 | `/evidence/` 스크롤(3중 대조 → 인용 역전 차트) | “질문을 넓힌 15질문 90편에서도 이름은 4편. 순위표는 정형·척추 Top 20에 0곳인데 병원·클리닉 Top 20에는 3곳. 전국은 병원 홈페이지 51%, 지역은 네이버 44% — 출처가 뒤집힙니다. 근거와 한계를 모두 공개합니다.” |
| 9 | 72–75 | 홈 엔딩 | “수술은 끝났지만, 회복은 이제 시작입니다. 수술 다음 — 퇴원 다음 날의 진료 차트. GenRank.com 개발·영상 공모전 2027.” |

촬영 팁: 브라우저 확대 100%, 시크릿 창(로컬스토리지 초기화), 마우스 커서 크게, 자막에 `출처: GenRank.com` 상시 노출. 커서가 흔들리지 않게 Playwright로 녹화하거나 OS 화면 기록 사용.

---

## 7. AI 도구 사용 고지 (공모전 FAQ 요구)

- **AI 코딩 도구**: Anthropic Claude를 기획 정리·코드 작성(React/TypeScript/CSS/SSG 스크립트)·테스트 스크립트 작성·문구 초안에 활용했습니다. 사람이 방향을 정하고, 수치는 스크립트로 실측·검증했습니다.
- **AI 생성 이미지/음악/영상**: 없음. OG 이미지는 이 앱의 HTML/CSS를 브라우저로 렌더해 캡처했고, 인체도는 손으로 작성한 SVG입니다.
- **폰트**: Gowun Batang(류양희), Noto Sans KR(Google), IBM Plex Mono(IBM) — 모두 SIL Open Font License 1.1, 이 사이트에 쓰인 글자만 서브셋(합계 약 289KB · v1.2에서 새 글자 9개 추가).
- **데이터**: GenRank.com API v2 응답(2026-12-29 조회, 에디션 2026-12-27). 공식 기준은 보건복지부 고시 제2026-134~136호·보건복지부 보도자료(2026-07-01, korea.kr newsId=148967461)·건강보험심사평가원 공지(2026-06-29, bblrNo=12133).
- **코드 라이선스**: MIT. 데이터는 위 GenRank.com 약관(Terms §3)을 따릅니다.

---

## 8. 한계 (앱의 `/evidence/#method`에도 동일 게시)

- 한 주(2026-12-27 에디션) 스냅샷입니다. AI 답변은 매주 다시 측정되어 문장과 순위가 달라질 수 있습니다.
- **질문 편향**: ‘수술 잘하는 병원’을 물으면 AI가 수술 병원을 먼저 부르는 것은 자연스럽고, 그것만으로는 실패가 아닙니다. 이 앱이 세는 것은 그 30편 중 25편이 스스로 “재활이 중요하다”고 말한 뒤에도 시설 이름은 0편이었다는 점이며, 수술 질문 5개(30답)·전체 15질문(90답)·places-healthcare 순위표의 3중 대조를 함께 봅니다(`/evidence/#control`).
- 표본은 수술 질문 30편, 전체 15질문 90편(정상 88·빈 응답 2)으로 작습니다. “AI 답변에서 이름이 오르는가”를 본 것이지, 임상 실력·치료 결과의 순위가 아닙니다.
- **`0/30`이 말하는 것**: `0/30`은 “AI가 재활시설을 전혀 추천하지 않는다”는 뜻이 아니라, “해당 주간(2026-12-27)·해당 질문 5개·응답 표본 30편의 본문에 재활시설명이 직접 등장하지 않았다”는 뜻입니다. **표본 독립성 주의**: 30편은 같은 AI 6곳에 유사 질문을 반복한 응답이라 서로 독립적인 관측치가 아니며, 이 비율을 전체 AI·전체 질문으로 확대하지 않습니다.
- **25/30 vs 24/30**: 수술 질문 5개 30편에서 ‘재활’ 낱말만 나온 답은 `5+4+4+5+6 = 24/30(80.0%)`, 4단어 통합(재활·물리·도수·운동)은 `5+5+4+5+6 = 25/30(83.3%)`입니다. 차이 1건은 손목·손가락 질문의 1편이 ‘재활’ 대신 ‘물리치료’를 언급한 경우이며 `/evidence/#control` 질문별 표에 두 열로 공개합니다.
- 낱말 검색은 응답 원문의 ‘재활·물리치료·물리 치료·도수치료·도수 치료·운동치료·운동 치료·재활치료·재활 치료’ 문자열 기준이며 띄어쓰기 변형을 포함합니다.
- **시설명 판정 기준**: ‘이번 주 AI 답변 본문에 재활 시설 이름이 직접 나온 답’은 각 답변에 GenRank.com API가 붙인 엔티티 목록 중 **이름에 ‘재활’이 들어간 엔티티가 1곳 이상인 답**을 셉니다(사람이 원문을 수동 판정하지 않고 이름 문자열로 자동 판정). 정식 의료기관명·약칭·원내 재활센터명 등 명칭에 ‘재활’이 있으면 포함하고, ‘재활 프로그램·재활 시스템·재활의학과’ 같은 일반 프로그램·진료과 명칭은 제외합니다. 같은 답변의 반복 언급은 1편으로, 여러 답변의 같은 시설은 이름 기준 고유 집합으로 중복 제거합니다. 이름에 ‘재활’이 없는 재활 시설은 잡히지 않을 수 있습니다. 질문별 수술 5질문 표(‘재활’ 낱말 X/6편·시설명 0/6편)와 이 기준은 `/evidence/#control`에 함께 공개합니다.
- **두 지표의 차이**: 화면에 함께 보이는 ‘질문 엔티티 기록에 잡힌 재활 시설(상위 20곳 밖 포함)’은 질문 단위 엔티티 목록에서 이름에 ‘재활’이 들어간 곳을 모은 것으로, 두 수가 다르면 1줄 해설을 붙입니다(예: 은평구 — 본문 0/6편, 엔티티 기록 2곳). 진료과 ‘재활의학과’만 언급한 답 11편은 별도로 셉니다.
- **F3 분모 구분**: 본 분석의 출처 비율은 인용 발생 건수 기준이며 동일 URL의 반복 인용을 독립적인 출처로 간주하지 않습니다. 별도로 고유 URL 및 고유 도메인 수를 공개하여 출처 다양성과 인용 빈도를 구분합니다. 지역별 인용량 차이도 존재하므로 전국 단위와 지역 단위의 비율을 동일한 모집단의 직접 비교로 해석하지 않습니다(`/evidence/#f3-denominator`).
- **F3 인용 출처 검증 범위**: 답변 1편의 `citations[]` 항목 1건을 인용 1건으로 세며 URL 단위 중복 제거는 하지 않았습니다(답변 안 중복 URL 0건, 전국 522건 중 고유 URL 444개, 지역 2,889건 중 고유 URL 2,633개). 고유 도메인만 도메인 이름 기준으로 중복 제거(전국 215·지역 582)했습니다. 분류는 도메인 단위 수동 규칙으로 전국 9버킷·지역 4버킷(네이버·리뷰/중개·유튜브·그 외)이라 입도가 다르며, 지역은 72곳 각 6답으로 같지만 지역당 인용 수가 26~60건(중앙값 40)으로 달라 가중치 보정을 하지 않았습니다. 인용 출처 분류는 API type(other 301/522)과 교차 확인했습니다.
- **공식 기준의 범위**: Track B 도수치료 관리급여 숫자(1회 수가 43,850원·본인부담률 95%·연 15회·연간 총 24회 등)는 도수치료에만 적용되는 별도 제도 기준입니다. 단순 계산상 환자 부담 약 41,658원은 반올림 값이며 실제 본인부담액은 의료기관에 확인해야 합니다. 기본물리치료·단순재활치료 최소 2주·4회 이상 우선 시행은 원칙이며, 수술 후 관절운동범위 제한 등 조기 치료가 필요하면 의사의 의학적 판단에 따라 기본치료 없이 도수치료를 시행할 수 있습니다. 관절 구축·강직의 뚜렷한 소견이 있는 경우에만 기존 15회를 포함한 연간 총 24회까지 인정되며 수술 받았다는 이유만으로 자동 인정되지 않습니다. 관리급여 인정 횟수를 초과한 경우 해당 초과분은 건강보험 급여로 산정할 수 없습니다. 환자 부담으로 치료를 이용할 수 있는 경우에도 건강보험 및 실손보험 적용 여부는 별도로 확인해야 합니다. Track A 건강보험 급여 재활치료(단순재활치료·전문재활치료)의 본인부담률·횟수는 진단·기관 종별·산정 기준에 따라 다르므로 숫자로 대신하지 않고 담당 의사·원무과 확인으로 안내합니다.
- GenRank.com의 AI 추천 순위는 품질·판매 순위가 아니며 특정 병원의 우열을 보증하지 않습니다.

---

## 9. 사용자 검증(`USER_VALIDATION_REPORT`) — 아직 미실시 · 공란 템플릿

> **현재 상태: 미실시.** 아래는 실제 환자·가족 테스트를 할 때 그대로 쓰는 빈 프로토콜이며, 결과 수치·참여자 발언은 아직 하나도 기록되지 않았습니다. 실시하지 않은 테스트를 실시한 것처럼 쓰지 않습니다.

### 9-1. 최소 검증 실험 프로토콜 (5~8명)

- **대상**: 수술을 경험한 환자 또는 가족 5~8명. 개인정보를 수집하지 않는 범위에서 익명 표기(P1~P8 · 연령대 · 수술 부위 · 환자/가족 여부만).
- **방식**: 1인당 15~20분, 통제된 환경에서 3개 과제를 순서대로 수행하고 발화를 기록.
- **핵심 수행 과제 (3개)**:
  1. **부위 찾기** — 본인(또는 가족)의 수술 부위에 맞는 정보를 찾으십시오.
  2. **확인 질문 찾기** — 퇴원 후 의료진에게 확인해야 할 사항(‘의사에게 물을 3가지’)을 찾아보십시오.
  3. **`.ics`·인쇄 정리** — 캘린더(.ics) 다운로드 또는 인쇄 체크시트로 다음 행동을 정리하십시오.
- **측정 지표**: 과제 완료 여부 · 과제 완료까지 걸린 시간 · 잘못 이해한 의료정보 · 가장 도움이 된 기능 · 사용 중 막힌 지점 · 사용 전후 이해도 변화.
- **기록 원칙**: 실제 발언과 개발자의 해석을 구분해 적고, 참여자가 5명 미만이면 ‘탐색적 사용성 평가’라고 명시합니다. 결과를 과장하지 않습니다.

### 9-2. `USER_VALIDATION_REPORT_v1.0` 빈 템플릿 (공란)

| 항목 | 기록 내용 (아직 공란) |
|---|---|
| 실시 날짜·방법 | |
| 참여자 수 | __명 (5명 미만이면 ‘탐색적 사용성 평가’) |
| 참여자 특성 (익명) | P1: __ · P2: __ · P3: __ … (연령대·수술 부위·환자/가족) |
| 과제 1 · 부위 찾기 | 완료 __/__명 · 평균 __초 |
| 과제 2 · 확인 질문 찾기 | 완료 __/__명 · 평균 __초 |
| 과제 3 · `.ics`·인쇄 정리 | 완료 __/__명 · 평균 __초 |
| 잘못 이해한 의료정보 | |
| 가장 도움이 된 기능 | |
| 사용 중 막힌 지점 | |
| 사용 전후 이해도 변화 | |
| 실제 발언 (원문) | (발언 그대로 — 해석과 분리) |
| 개발자 해석·한계 | |

### 9-3. 시연 영상·소개 게시물 메시지 메모 (70초)

- **중심 문장(안)**: **“수술은 끝났지만, 회복은 이제 시작입니다.”** — 70초 시연 영상(§6)과 소개 게시물 3개의 메시지를 이 문장으로 통일하는 안입니다.
- **70초 시연 영상 구성(안)**: 0~8초 문제 제기 → 8~20초 실측 데이터(`0/30`) → 20~34초 해결(인체 차트) → 34~48초 타임라인·Track A/B → 48~60초 체크시트·의사 질문 → 60~70초 중심 문장·서비스 주소.
- **소개 게시물 3개(안)**: ① 문제 발견 ― “AI는 수술할 병원은 알려주지만, 수술 다음은 알려주고 있을까요?” ② 해결책 ― “수술 이후의 시간을 준비하는 웹서비스, surgery-next” ③ 참여 유도 ― “여러분은 수술 후 재활을 어디서부터 알아보셨나요?”. 같은 문구를 여러 커뮤니티에 반복 게시하지 말고, 게시 전 커뮤니티 규칙을 확인합니다.
- **배포 전 별도 필수**: 공개 전 재활의학과 전문의 등 의료전문가에게 Track A/B와 D+0~12주 타임라인 의료정보를 검토받습니다(검수 의견). 이 검토와 위 사용성 테스트는 **아직 실시 전**입니다.

## v2.1.1 공개 데이터 재현 범위

Git으로 복제한 뒤 `npm ci`와 `npm run verify`를 순서대로 실행합니다. `npm test`와 `npm run test:data`는 빌드 전 저장 데이터만 검사합니다. `npm run test:build`는 Pages용 정적 파일을 로컬에서 생성한 뒤 검사합니다. 배포는 실행하지 않습니다.

- 원문 없이 가능 — 커밋된 질문별 집계, 시설 목록과 앱 데이터를 사용한 `npm run crossmatch`, 69개와 63개 비교, 94행 분류, 페이지 빌드와 검증. OG 재생성에는 Pillow와 Noto CJK가 필요합니다.
- 원문 필요 — 응답 본문에서 단어와 엔티티를 최초 추출하거나 `npm run data`로 앱 데이터를 재생성하려면 비공개 `data/snapshot/raw/` 응답 6개가 필요합니다. API 상태 확인은 전체 분석을 갱신하지 않습니다. 주간 상태 확인 설정은 `.github/workflows/weekly-refresh.yml`에 있습니다.

## v2.2 지역 비교와 퇴원 준비표

- `/regions/`에서 72개 지역을 검색하고 시설명 언급이 없는 지역, 본문에 없지만 엔티티 기록에 있는 지역을 비교합니다. 기관 수는 행정구역별 등재 수입니다. 지역이 겹치므로 합산하지 않습니다.
- 지역별 준비표 링크에서 `/plan/`으로 이동하면 해당 지역이 선택됩니다. 부위·퇴원일·기관을 선택하고 전화 확인 내역을 인쇄하거나 퇴원일 종일 일정으로 저장합니다. 수술일 기준 기존 일정과 분리했습니다. v2.3부터는 이 브라우저에 자동 저장됩니다. 일정 파일에는 선택한 부위와 기관 정보가 들어갑니다.
- `npm run verify` 후 `BASE_PATH=/surgery-next/ npm run serve`를 실행하고 별도 터미널에서 Python Playwright 및 Chromium 환경으로 `python3 scripts/verify-plan.py`를 실행합니다. 선택적으로 CHROMIUM에 브라우저 실행 파일 경로를 지정합니다.
