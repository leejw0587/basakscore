# 바삭점수 — 아키텍처 (ARCHITECTURE)

> 상태: **v0.1** · 2026-10-19
> 핵심 원칙: **서버 0개, 유지보수 0.** 정적 사이트 하나가 전부다. 영상은 기기 밖으로 나가지 않는다.

---

## 1. 전체 구조

```
[사용자 휴대폰 브라우저 / 인스타 앱 내 브라우저]
   │
   ├─ 영상 선택·촬영 (input file)
   ├─ 디코딩 (Web Audio → 실패 시 ffmpeg.wasm, CDN 지연 로드)
   ├─ Web Worker: packages/scoring (채점, 순수 TS)
   ├─ Canvas: packages/receipt (영수증·미니 배지 렌더링)
   ├─ 공유: Web Share API(파일) → 길게 눌러 저장 → 외부 브라우저 안내
   ├─ GA4 이벤트 전송 (gtag)
   └─ 광고 (카카오 애드핏)
   │
[Cloudflare Pages] ── 정적 파일만 제공 (HTML/JS/CSS/폰트/이미지)
   basakscore.online  +  basakscore.pages.dev (시즌 후에도 유지)
```

- 백엔드, DB, 서버 함수 없음. Pages Functions도 쓰지 않는다.
- 외부로 나가는 요청: GA4, 애드핏, (필요할 때만) ffmpeg.wasm CDN. 그 외 없음.

## 2. 기술 스택

| 영역 | 선택 | 비고 |
|---|---|---|
| 패키지 관리 | pnpm workspaces | Node 20 이상 |
| 빌드 | Vite | |
| UI | React 18 + TypeScript (strict) | |
| 스타일 | Tailwind CSS | **기본 팔레트 비활성화**, DESIGN.md 토큰(CSS 변수)만 참조 |
| 아이콘 | `@phosphor-icons/react` (Regular) | |
| FFT | `fft.js` | 채점 결정성을 위해 고정 |
| 디코딩 대비책 | `@ffmpeg/ffmpeg` + `@ffmpeg/core` (**단일 스레드판**) | jsDelivr에서 버전 고정 지연 로드 |
| 테스트 | Vitest (단위) + Playwright (모바일 화면 시나리오) | |
| 분석 | GA4 (gtag.js) | 측정 ID `G-V454DDVGMH` |
| 광고 | 카카오 애드핏 | 애드센스는 승인 후 추가 |
| 호스팅 | Cloudflare Pages (Git 연동 자동 배포) | |

**채택하지 않는 것**: Next.js(서버 렌더링 불필요), 상태 관리 라이브러리(화면 4개라 React 상태로 충분), UI 컴포넌트 라이브러리(DESIGN.md §2), 백엔드 일체.

## 3. 저장소 구조

```
Leaves/                         ← 저장소 루트
├─ CLAUDE.md
├─ package.json / pnpm-workspace.yaml
├─ apps/web/
│  ├─ index.html
│  ├─ public/
│  │  ├─ fonts/                 ← 서브셋된 폰트 (빌드 산출물)
│  │  ├─ textures/noise-128.png ← 감열지 노이즈 타일
│  │  └─ _headers               ← Cloudflare 캐시 헤더
│  └─ src/
│     ├─ main.tsx / App.tsx     ← 화면 상태 머신 (landing → analyzing → result | error)
│     ├─ screens/               ← Landing, Analyzing, Result, ErrorReceipt, About, Privacy, Terms, Updates, Contact
│     ├─ components/            ← Button, Header, AdSlot, ChallengeBanner, ReceiptPreview, DebugView
│     ├─ lib/
│     │  ├─ decode.ts           ← 디코딩 파이프라인 (§4)
│     │  ├─ analyze.ts          ← Worker 호출 + 단계별 진행 이벤트
│     │  ├─ share.ts            ← 저장·공유 경로 (§5)
│     │  ├─ analytics.ts        ← GA4 래퍼, 이벤트 스키마 고정 (§6)
│     │  ├─ challenge.ts        ← ?vs= 파싱·검증·링크 생성
│     │  ├─ history.ts          ← 재감정 판정용 localStorage 이력
│     │  ├─ easter.ts           ← 기념일 판정 (한국 시간)
│     │  ├─ env.ts              ← 플랫폼·인앱 브라우저 감지
│     │  └─ copy.ts             ← COPY.md 문구 상수
│     ├─ worker/score.worker.ts ← packages/scoring 실행
│     └─ styles/tokens.css      ← DESIGN.md §3 토큰
├─ packages/
│  ├─ scoring/                  ← 순수 TS 채점 모듈 (SCORING.md). DOM 의존 금지
│  │  ├─ src/ (index.ts, stft.ts, onset.ts, features.ts, mapping.ts, hash.ts, calibration.json)
│  │  └─ test/ (golden/, *.test.ts)
│  └─ receipt/                  ← 순수 Canvas 렌더러 (DESIGN.md §4)
│     └─ src/ (renderReceipt.ts, renderBadge.ts, barcode.ts, stamp.ts, layout.ts)
├─ calibration/
│  ├─ run.ts                    ← Node: samples/ 일괄 채점 → calibration.json
│  ├─ explore.ipynb             ← Python: 분포·상관 시각화
│  └─ report-v0.md
├─ scripts/subset-fonts.py      ← COPY 문구 기준 폰트 서브셋 (§8)
├─ samples/                     ← 보정용 영상 (.gitignore, 공개 저장소에도 올리지 않음)
└─ docs/                        ← PRD, DESIGN, SCORING, ARCHITECTURE, COPY, DECISIONS, SETUP-LOG, design/
```

## 4. 분석 파이프라인

```
File
 → decode.ts
    1단계: file.arrayBuffer() → AudioContext.decodeAudioData()   (mp4/mov의 AAC: iOS Safari·Android Chrome 대부분 성공)
    2단계(1단계 실패 시): ffmpeg.wasm 지연 로드 → 오디오만 추출해 WAV → decodeAudioData()
 → OfflineAudioContext로 모노 22,050Hz 리샘플, 앞 15초
 → analyze.ts: Float32Array를 Worker로 전송 (Transferable, 복사 없음)
 → score.worker.ts: packages/scoring 실행 → 단계별 진행 메시지 → ScoreResult
 → App: 해시로 재감정·골드·기념일·영수증 번호·코멘트 결정 → packages/receipt로 렌더링
```

| 항목 | 규칙 |
|---|---|
| 디코딩 경로 기록 | `decode_path`: `webaudio` / `ffmpeg` / `failed` |
| ffmpeg.wasm | `@ffmpeg/core` **단일 스레드판**만 사용. 멀티 스레드판은 COOP/COEP 헤더가 필요해 GA4·광고 스크립트를 깨뜨린다 |
| 진행 표시 | Worker가 실제 단계 완료 시 메시지를 보냄 → 분석 화면의 인쇄 줄과 1:1 대응 (가짜 진행률 금지) |
| 최소 표시 시간 | 5초, 끝나면 `분석 결과 확인하기` 버튼으로 결과 이동 (DESIGN.md §5.2, D-27) |
| 메모리 | 15초 × 22,050Hz = 약 33만 샘플. 원본 ArrayBuffer는 디코딩 직후 참조 해제 |

## 5. 저장·공유 파이프라인 (`share.ts`)

| 순서 | 방법 | 조건 |
|---|---|---|
| 1 | `navigator.share({ files: [png] })` | `navigator.canShare({ files })`가 true |
| 2 | 결과 화면에 PNG를 `<img>`로 크게 표시 + "이미지를 길게 눌러 저장하세요" 안내 | 1이 불가하거나 실패 |
| 3 | "외부 브라우저에서 열기" 안내 띠 | 인스타 앱 내 브라우저에서 1·2 모두 어려울 때. Android는 `intent://` 링크로 Chrome 열기 버튼 제공, iOS는 "우측 상단 ··· → 외부 브라우저에서 열기" 안내 문구 |

- **이미지 복사** (결과 화면의 별도 버튼): `navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })])`. 성공하면 사용자가 인스타 스토리·릴스 편집 화면에서 붙여넣기로 바로 스티커를 붙일 수 있다. `ClipboardItem` 미지원·권한 거부·인앱 브라우저 실패 시 버튼을 숨기지 말고 "복사가 안 되면 스티커 저장을 이용하세요" 안내로 전환. 결과는 `sticker_saved`의 `share_method: 'clipboard'`로 기록.
- PNG 생성: `canvas.toBlob('image/png')` → `File` (파일명 규칙 DESIGN.md §4.4).
- 일반 다운로드(`<a download>`)는 인앱 브라우저에서 동작이 불안정하므로 1·2 이후의 보조 수단으로만.
- **도전 링크**: `https://basakscore.online/?vs=92.4` `navigator.share({ url, text })` → 실패 시 클립보드 복사.
  - 토스 미니앱에서는 `Share.createLink({ path: 'intoss://basakscore/?vs=92.4' })`로 만든 토스 공유 링크를 쓴다 (자사 사이트로 보내는 링크 금지, D-48). GA4와 광고도 토스 안에서는 끈다.
  - `?vs=` 검증: `^(\d{1,2}\.\d|err)$`, 0.0~99.9 범위. 벗어나면 무시.
- 인앱 브라우저 감지(`env.ts`): UA에 `Instagram`, `FBAN`/`FBAV`, `KAKAOTALK` 포함 여부. 결과는 `in_app` 매개변수로 기록.

## 6. 분석 이벤트 (GA4)

### 6.1 구현 규칙
- `analytics.ts` 한 파일에서만 `gtag`를 호출한다. 이벤트 이름과 매개변수는 아래 표의 **타입 정의로 고정**한다. 다른 파일에서 문자열로 이벤트를 보내지 않는다.
- gtag.js는 첫 화면 렌더링 후 비동기 로드. 로드 실패·차단돼도 앱 동작에 영향 없음.
- 개발 환경(`import.meta.env.DEV`)과 `?internal=1`로 접속한 기기는 `debug_mode: true`로 전송 (GA4 DebugView에서 확인용).
- **내부 트래픽 표시**: `?internal=1`로 접속하면 `localStorage.bsk_internal = '1'` 저장 → 이후 모든 이벤트에 `traffic_type: 'internal'` 설정. GA4의 내부 트래픽 데이터 필터로 제외한다. `?internal=0`으로 해제.

### 6.2 이벤트 목록

| 이벤트 | 매개변수 | 시점 |
|---|---|---|
| `analyze_start` | `source`(`camera`/`gallery`), `platform`, `in_app` | 영상 선택 직후 |
| `analyze_success` | `score`, `score_bucket`, `grade`, `is_gold`, `calib_version`, `decode_path`, `proc_ms`, `platform`, `in_app`, `f_crisp`, `f_impact`, `f_density`, `f_decay`, `valid_steps` | 결과 표시 직전 |
| `analyze_fail` | `fail_reason`(`DECODE_FAILED`/`TOO_SHORT`/`NO_CRUNCH`/`SILENT`), `decode_path`, `platform`, `in_app` | 예외 화면 표시 |
| `sticker_saved` | `sticker_type`(`receipt`/`badge`), `share_method`(`share_api`/`clipboard`/`long_press`/`download`) | 저장·공유 성공 추정 시 |
| `score_feedback` | `rating`(`low`/`ok`/`high`), `score`, `score_bucket`, `grade`, `calib_version`, `f_crisp`, `f_impact`, `f_density`, `f_decay`, `valid_steps`, `platform`, `in_app` | 결과 화면에서 점수 피드백 버튼을 누를 때 (첫 감정 결과에서만 표시되므로 영상 1건당 1회) |
| `challenge_created` | `score_bucket` | 도전 링크 공유 |
| `challenge_opened` | `score_bucket` | `?vs=` 있는 랜딩 진입 |
| `debug_opened` | — | 디버그 모드 진입 |

### 6.3 GA4 맞춤 정의 (관리 화면 등록 목록)

| 종류 | 매개변수 | 상태 |
|---|---|---|
| 측정기준 | `calib_version`, `decode_path`, `sticker_type`, `fail_reason`, `in_app`, `platform` | 등록 완료 |
| 측정기준 | `grade`, `score_bucket`, `is_gold` | **추가 필요** |
| 측정기준 | `rating` | 등록 완료 (2026-10-21) |
| 측정기준 | `tier` | **보관(archive) 필요** — 등급 체계 변경으로 미사용 |
| 측정항목 | `score`, `proc_ms`(밀리초) | **측정항목으로 등록 필요** — 현재 측정기준으로 등록됨 |

- `score_bucket`: 5점 단위 문자열(`"90-95"`). 점수 분포 히스토그램을 GA4 화면에서 바로 보기 위한 값.
- `f_*` 원시 특징값은 등록하지 않는다. BigQuery 내보내기에는 등록과 무관하게 모두 들어간다.

## 7. 광고

| 항목 | 규칙 |
|---|---|
| 제공자 | 카카오 애드핏 (승인 후 애드센스 병행) |
| 위치 | 분석 중 화면 하단 1개, 결과 화면 최하단 1개. **랜딩·정적 페이지에는 없음** |
| 레이아웃 | `AdSlot` 컴포넌트가 고정 높이를 먼저 확보 (레이아웃 흔들림 없음). 광고 미로드 시 빈 칸 대신 점선 테두리 + "광고" 라벨 |
| 정책 | 저장·공유 버튼과 최소 24px 간격. 버튼처럼 보이게 배치하지 않음 |
| 로딩 | 결과 표시 후 지연 로드. 광고 스크립트 실패가 앱에 영향 주지 않음 |
| 단위 ID | `VITE_ADFIT_UNIT_ANALYZING`, `VITE_ADFIT_UNIT_RESULT` 환경 변수 |

## 8. 성능 예산

| 항목 | 목표 |
|---|---|
| 첫 화면 JS (gzip) | 150KB 이하 |
| 폰트 합계 | 150KB 이하 (서브셋 후) |
| LCP (4G, 중급 안드로이드) | 2초 이하 |
| 분석 처리 시간 p95 | 15초 영상 기준 5초 이하 |

- **폰트 서브셋 (구현됨)**: `scripts/subset-fonts.py`(fonttools)가 `apps/web/src/lib/copy.ts`의 모든 문자열 + 숫자 + 영문 + 기호를 모아 Galmuri11/9, Plex Mono, Pretendard를 woff2로 서브셋한다. 문구를 바꾸면 다시 실행. 빌드 전 단계(`prebuild`)에 연결.
  - 글자는 `apps/web/src`와 `packages/receipt/src`의 문자열 리터럴·JSX 글자에서 모은다(주석·테스트·개발 화면 제외). 새 문구를 코드에 직접 쓰면 서브셋에 자동 포함되지만 `pnpm fonts`를 다시 돌려야 한다.
  - 파일 이름에 해시를 넣는다 (`/fonts/*`는 immutable 캐시). `styles/fonts.css`는 자동 생성물이다.
  - `apps/web`의 `prebuild`는 `--check`로 글자 집합이 커밋된 서브셋과 같은지만 확인하고 다르면 빌드를 멈춘다 (Pages 빌드에 fonttools를 설치하지 않으려는 구성).
  - 처음 한 번: `python3 -m venv .venv && .venv/bin/pip install fonttools brotli`
- 닉네임 등 자유 입력이 없으므로 서브셋으로 충분하다.

## 9. 배포

| 항목 | 값 |
|---|---|
| Pages 프로젝트 | `basakscore` |
| 빌드 명령 | `corepack enable && pnpm install --frozen-lockfile && pnpm --filter web build` |
| 출력 폴더 | `apps/web/dist` |
| 커스텀 도메인 | `basakscore.online` (+ 기본 `basakscore.pages.dev`) |
| 환경 변수 | `NODE_VERSION=22`, `VITE_GA_ID=G-V454DDVGMH`, `VITE_ADFIT_UNIT_ANALYZING`, `VITE_ADFIT_UNIT_RESULT` |
| Node 버전 | 로컬·`.node-version`·Pages 모두 **22**로 통일 |
| 캐시 (`_headers`) | `/assets/*`, `/fonts/*`: `Cache-Control: public, max-age=31536000, immutable`. `index.html`: `no-cache` |
| 미리보기 배포 | PR마다 자동 (Pages 기본 기능). 실기기 테스트에 사용 |

## 10. 테스트

| 층위 | 도구 | 내용 |
|---|---|---|
| 채점 | Vitest | SCORING.md §10 |
| 렌더러 | Vitest + `@napi-rs/canvas` | 같은 데이터 → 같은 PNG 해시. 등급 9종·골드·기념일·재감정 조합 스냅샷 |
| 화면 흐름 | Playwright (iPhone 13, Pixel 7 에뮬레이션) | 샘플 영상 업로드 → 결과 → 저장 버튼 표시. `?vs=` 랜딩. 예외 영수증 |
| 실기기 (수동) | 체크리스트 | iOS Safari, Android Chrome, **인스타 앱 내 브라우저(iOS·Android)**, 카카오톡 인앱. 항목: 촬영·선택, 분석, 스티커 저장, 미니 배지 저장, 캡션 복사, 도전 링크, 인스타 스토리 사진 스티커로 붙이기 |

## 11. 개인정보

- 서버에 저장하는 개인정보 없음. 영상·소리는 브라우저 메모리에서만 처리 후 폐기.
- GA4: 쿠키 사용, Google 신호 꺼짐, 세부 위치·기기 데이터 수집 켜짐. 이 사실을 개인정보처리방침에 명시한다.
- `localStorage`: 재감정 이력(분석 해시 최대 50개), 내부 트래픽 플래그. 개인 식별 정보 없음.

## 12. 시즌 종료 절차

1. GA4 보고서와 BigQuery 테이블을 CSV로 내보내기 (BigQuery 샌드박스는 60일 후 자동 삭제).
2. 광고 끄기(`SEASON_ENDED`) → 재배포. GA4는 유지한다 (D-49).
3. 사이트는 내리지 않는다 (D-49). 도메인은 결제된 기간까지 유지하고 자동 갱신만 끈다. 광고만 끄고 GA4는 유지하며, 방침·이용 조건에서 광고 문장을 뺀다.
4. Python으로 시즌 리포트 작성 → `docs/season-report.md`.
5. 저장소 공개 전 점검: `samples/` 미포함, 비밀 값 없음, README 작성.
