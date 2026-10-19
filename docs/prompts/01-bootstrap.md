# 작업 01 — 저장소 연결 + 프로젝트 뼈대

너는 바삭점수(basakscore) 프로젝트의 개발 담당이다. 이번 작업의 목표는 **코드가 한 줄도 없는 현재 상태에서, GitHub에 연결되고 빌드·테스트·배포 설정까지 통과하는 빈 뼈대**를 만드는 것이다. 기능(채점, 영수증, 화면 디자인)은 이번 작업 범위가 아니다.

## 시작 전 필독
1. `CLAUDE.md` 전체
2. `docs/ARCHITECTURE.md` §2(스택), §3(구조), §8(성능), §9(배포)
3. `docs/DESIGN.md` §2(금지 목록), §3(토큰)
4. `docs/SCORING.md` §11(ScoreResult 타입)
5. `docs/SETUP-LOG.md` (GitHub 저장소·Pages 정보)

문서와 이 지시가 충돌하면 작업을 멈추고 나에게 묻는다.

## 0단계 — 환경 점검
- `node -v`(20 이상), `pnpm -v`, `git --version`, `gh auth status`를 확인한다.
- pnpm이 없으면 `corepack enable` 후 `corepack prepare pnpm@latest --activate`로 설치한다.
- Node가 20 미만이거나 `gh`가 로그인되어 있지 않으면 **멈추고** 나에게 해결 방법을 안내한다 (`gh auth login`은 내가 직접 실행한다).

## 1단계 — GitHub 저장소 연결 (현재 폴더 = 저장소 루트)
- 원격 저장소: `https://github.com/leejw0587/basakscore.git` (비공개, 브랜치 `main`, README.md와 임시 index.html이 이미 있음)
- `.git`이 없으면: `git init -b main` → `git remote add origin ...` → `git fetch origin` → `git merge origin/main --allow-unrelated-histories`
- 충돌이 나면 내 로컬 파일(docs/, CLAUDE.md, .gitignore)을 우선하고, README.md는 원격 것을 유지한다.
- **첫 커밋 전에 반드시 확인**: `git status`와 `git check-ignore -v samples "Claude outputs" .DS_Store`로 `samples/`, `Claude outputs/`, `.DS_Store`가 스테이징되지 않는지 확인한다. 하나라도 걸리면 멈추고 보고한다.
- 커밋: `docs: 기획·설계 문서 v0.1` → `git push -u origin main`

## 2단계 — 뼈대 생성
ARCHITECTURE.md §3 구조를 그대로 따른다.

**루트**
- pnpm workspaces (`apps/*`, `packages/*`), 루트 `package.json`에 `"packageManager"` 필드로 pnpm 버전 고정, `.node-version`에 `20`
- 의존성 버전은 현재 안정 버전으로 설치하되 `pnpm-lock.yaml`을 커밋한다
- TypeScript strict 공통 설정(`tsconfig.base.json`), ESLint(flat config) + Prettier 최소 설정
- `.env.example`에 `VITE_GA_ID=G-V454DDVGMH`, `VITE_ADFIT_UNIT_ANALYZING=`, `VITE_ADFIT_UNIT_RESULT=`

**apps/web**
- Vite + React 18 + TypeScript strict
- Tailwind CSS v4: `@theme`에서 **기본 색상 팔레트를 초기화(`--color-*: initial`)**하고 DESIGN.md §3.1 색상 토큰만 등록. 폰트·글자 크기·간격도 §3.2~3.4 값만 등록
- `src/styles/tokens.css`에 DESIGN.md §3 토큰을 CSS 변수로 정의
- `docs/design/fonts/`의 Galmuri11(400·700), Galmuri9, IBM Plex Mono 600, Pretendard(400·700)를 `public/fonts/`로 복사하고 `@font-face` 등록 (서브셋은 이후 작업)
- ARCHITECTURE.md §3의 `src/` 폴더 구조를 만든다. 아직 구현하지 않는 파일은 만들지 말고 폴더만 둔다 (`.gitkeep`)
- 화면: 헤더만 있는 빈 랜딩. 왼쪽 `바삭점수`(Galmuri11 700 15px), 오른쪽 `CRISP v1.0`(Galmuri9), 배경 `--bg`, 콘텐츠 폭 최대 420px 가운데 정렬, 좌우 16px. **그 외 UI는 만들지 않는다**
- `<html lang="ko">`, `<title>`과 description은 COPY.md §7 문구, `color-scheme: light`
- `public/_headers`: ARCHITECTURE.md §9의 캐시 규칙
- 루트의 임시 `index.html`은 삭제한다 (apps/web/index.html로 대체)

**packages/scoring**
- 순수 TS 패키지. `src/index.ts`에 SCORING.md §11의 `Grade`, `ScoreResult` 타입만 export
- DOM 타입을 쓰지 않도록 tsconfig `lib`에서 DOM 제외
- Vitest 설정 + 타입이 export되는지 확인하는 테스트 1개

**packages/receipt**
- 순수 TS 패키지. `src/index.ts`에 `renderReceipt`, `renderBadge` 함수 시그니처만 두고 본문은 `throw new Error('not implemented')`
- Vitest 설정 + 시그니처 존재 확인 테스트 1개

**스크립트 (CLAUDE.md "명령" 섹션과 정확히 일치)**
- `pnpm dev`, `pnpm test`, `pnpm --filter scoring test`, `pnpm e2e`, `pnpm --filter web build`
- `pnpm calibrate`, `pnpm fonts`: 아직 구현하지 않으므로 "not implemented" 메시지를 출력하고 0으로 종료하는 자리표시자
- Playwright: `apps/web`에 설정, 프로젝트 2개(iPhone 13, Pixel 7), 헤더에 `바삭점수`가 보이는지 확인하는 스모크 테스트 1개. 브라우저가 없으면 `pnpm exec playwright install chromium webkit`

## 3단계 — 검증 (모두 통과해야 다음 단계로)
1. `pnpm install` (경고 외 오류 없음)
2. `pnpm test`
3. `pnpm --filter web build` → `apps/web/dist` 생성 확인, 첫 화면 JS gzip 크기 보고
4. `pnpm e2e`
5. 금지 목록 점검: 빌드 결과물 CSS에 Tailwind 기본 색상(`--color-red-500` 등)이 남아 있지 않은지 확인

실패하면 원인을 고치고 다시 검증한다. 같은 실패가 3번 반복되면 멈추고 보고한다.

## 4단계 — 커밋·푸시
- 의미 단위로 나눠 커밋한다. 예: `chore: pnpm workspace 구성`, `feat(web): Vite 앱과 디자인 토큰`, `feat(scoring): 패키지 뼈대와 결과 타입`, `feat(receipt): 패키지 뼈대`, `test: Vitest·Playwright 설정`
- 푸시 전 다시 `git status`로 `samples/`, `.env`가 포함되지 않았는지 확인한다.
- `git push`. 푸시하면 Cloudflare Pages가 자동 배포를 시도하지만, 빌드 설정이 아직 옛날 값이라 **실패하거나 빈 페이지가 나와도 정상**이다. 고치려고 하지 말 것.

## 5단계 — 마무리
- `CLAUDE.md`의 "현재 상태" 섹션만 갱신한다: 오늘 날짜, "작업 01 완료: 저장소 연결·뼈대", 다음 작업 "영수증 렌더러 + 인앱 브라우저 저장 검증". 다른 문서는 수정하지 않는다.
- 최종 보고 형식:
  1. 단계별 결과 (통과/실패)
  2. 설치한 주요 의존성과 버전
  3. 첫 화면 JS gzip 크기
  4. **Cloudflare Pages에 넣을 값**: 빌드 명령, 빌드 출력 디렉터리, 루트 디렉터리, 필요한 환경 변수(`NODE_VERSION` 포함)
  5. 문서와 다르게 처리한 부분이 있으면 그 내용과 이유

## 하지 말 것
- 채점 로직, 영수증 그리기, 랜딩 헤더 외 화면 구현
- DESIGN.md에 없는 색·폰트·그림자·그라디언트 사용, UI 컴포넌트 라이브러리 설치
- 백엔드·서버 함수·DB 추가
- `docs/` 문서 수정 (CLAUDE.md 현재 상태 제외)
- `samples/` 접근·커밋, 비밀 값 커밋
- `git push --force`, 원격 브랜치 삭제, 히스토리 재작성
