# CLAUDE.md — 바삭점수 (basakscore)

낙엽 밟는 영상을 올리면 분석 AI **CRISP**가 소리를 채점해 **바삭점수(100점 만점) + 등급(A+~F)**을 매기고, 인스타 스토리·릴스에 붙일 **감열지 영수증 스티커 PNG**를 만들어 주는 시즌 한정 웹앱. 2026-11-01 조용한 출시 → 11/16~19 본격 홍보 → 12월 중순 종료 (`docs/LAUNCH-PLAN.md`).

## 문서 (작업 전에 해당 문서를 먼저 읽는다)

| 문서 | 언제 읽나 |
|---|---|
| **`docs/TASKS.md`** | **세션 시작 시 항상. 다음 작업과 완료 조건** |
| `docs/PRD.md` | 기능 범위·우선순위·일정을 판단할 때 |
| `docs/DESIGN.md` | **모든 UI·영수증 작업 전에.** 토큰·금지 목록·레이아웃 |
| `docs/SCORING.md` | `packages/scoring` 작업, 점수·등급·해시 관련 |
| `docs/ARCHITECTURE.md` | 구조·디코딩·공유·GA4·광고·배포 |
| `docs/COPY.md` | 화면·영수증의 모든 문구 (문구를 지어내지 말 것) |
| **`docs/LAUNCH-PLAN.md`** | 출시 이후 일정(조용한 출시 → 본격 홍보 → 종료), 재보정·판단 시점 |
| **`docs/RELEASE.md`** | **배포 모드가 `LIVE`일 때 모든 변경·배포 전에.** 브랜치+PR, 미리보기 확인, 롤백, 점수 변경은 버전 릴리스로 |
| `docs/DECISIONS.md` | "왜 이렇게 했지?"가 궁금할 때. 결정을 바꾸면 여기에 추가 |
| `docs/design/*.png` | 시각 기준. 화면 구현 후 비교 |

## 절대 규칙

1. **서버를 만들지 않는다.** 백엔드·DB·Pages Functions·외부 API 호출 금지 (GA4, 애드핏, ffmpeg.wasm CDN만 예외).
2. **영상과 소리를 기기 밖으로 보내지 않는다.**
3. **채점 코드는 `packages/scoring`에만 있다.** 앱·보정 스크립트는 이 모듈을 import만 한다. 같은 로직을 다른 곳에 다시 구현하지 않는다.
4. **결정성**: 채점·렌더링 경로에 `Math.random()`, `Date.now()`, 환경 의존 값 금지. 난수가 필요하면 분석 해시를 시드로 쓴다.
5. **디자인 빈칸을 기본값으로 채우지 않는다.** DESIGN.md에 없는 색·폰트·간격·그림자·그라디언트를 쓰지 않는다. 금지 목록(DESIGN.md §2) 위반 금지. 정해지지 않은 디자인 결정이 필요하면 멈추고 묻는다.
6. **문구는 COPY.md에서만.** 새 문구가 필요하면 COPY.md에 먼저 추가하고 `copy.ts`에 반영한다.
7. **GA4는 `lib/analytics.ts`에서만 호출**하고, 이벤트·매개변수 이름은 ARCHITECTURE.md §6 표와 정확히 같아야 한다.
8. **비밀 값을 커밋하지 않는다.** `samples/`는 절대 커밋하지 않는다 (.gitignore).
9. 영수증은 `packages/receipt`의 `renderReceipt()` 하나로 그린다. 미리보기·저장 PNG·랜딩 샘플 모두 같은 함수.
10. 저장·공유는 3단계 대비책(Web Share 파일 → 길게 눌러 저장 → 외부 브라우저 안내)을 항상 유지한다.

## 스택

pnpm workspaces · Vite · React 18 + TypeScript(strict) · Tailwind(기본 팔레트 비활성, `styles/tokens.css` 변수만) · fft.js · @ffmpeg/ffmpeg(단일 스레드 core, CDN 지연 로드) · Vitest · Playwright · GA4(`G-V454DDVGMH`) · 카카오 애드핏 · Cloudflare Pages

## 구조

```
apps/web/            Vite 앱 (screens/, components/, lib/, worker/, styles/)
packages/scoring/    순수 TS 채점 (DOM 의존 금지)
packages/receipt/    순수 Canvas 영수증·미니 배지 렌더러
calibration/         run.ts(Node 보정) · explore.ipynb(Python 시각화)
scripts/             subset-fonts.py
samples/             보정용 영상 — git 제외
docs/                기획·설계 문서
```

## 명령

```bash
pnpm install
pnpm dev                          # apps/web 개발 서버
pnpm test                         # 전체 Vitest
pnpm --filter scoring test        # 채점 모듈만
pnpm e2e                          # Playwright (iPhone 13 / Pixel 7)
pnpm calibrate                    # samples/ → packages/scoring/src/calibration.json
pnpm fonts                        # COPY 기준 폰트 서브셋 (처음엔 python3 -m venv .venv && .venv/bin/pip install fonttools brotli). 빌드의 prebuild는 --check만
pnpm og                           # apps/web/public/og.png 재생성
pnpm --filter web build           # 배포 빌드 → apps/web/dist
pnpm --filter web build:toss      # 앱인토스 번들 → apps/web/basakscore.ait (D-48)
```

## 작업 방식

- **작업 하나 = 세션 하나.** TASKS.md의 작업 규칙을 따른다. 작업에 필요한 문서만 읽는다 (토큰 절약).

- 작업 단위마다: 관련 문서 읽기 → 구현 → 테스트 → (UI면) Playwright 캡처를 `docs/design/` 시안과 비교 → 커밋.
- 채점 로직이나 `calibration.json`을 바꾸면 골든 테스트를 **의도적으로** 갱신하고 이유를 커밋 메시지에 쓴다.
- 문서와 코드가 어긋나면 코드를 문서에 맞춘다. 문서가 틀렸다고 판단되면 고치기 전에 이지원에게 묻는다.
- **배포 모드: `LIVE`** ← 이 한 줄이 스위치다. 날짜로 바뀌지 않는다. (2026-10-22 이지원이 디스코드 서버 소프트 런칭과 함께 `LIVE`로 전환. 되돌리라고 하기 전까지 유지)
  - `PRE-LAUNCH`: main에 바로 푸시해도 된다 (지금까지 방식).
  - `LIVE`: `docs/RELEASE.md`를 따른다. main에 직접 푸시하지 않고 브랜치+PR, 미리보기 실기기 확인, 롤백 위치 확인, 점수 변경은 CRISP 버전을 올려서(동결 아님).
  - 이지원이 공유·홍보를 시작하며 "라이브로 돌린다"고 말하면 이 줄을 `LIVE`로 바꾸고 커밋한다. 소프트 런칭(디스코드 서버)부터 `LIVE`다 (D-47). 되돌리라고 하기 전까지 `LIVE`를 유지한다.
  - 세션을 시작할 때 이 줄을 확인하고 모드에 맞게 일한다.
- 모바일 우선. 기준 화면 390×844. PC는 폭 420px 가운데 정렬.
- 기본 개발 환경에서 GA4는 `debug_mode`로만 전송. 실서버에서 직접 테스트할 때는 `?internal=1`로 접속 (내부 트래픽 표시 + debug_mode라 DebugView에서 보인다).

## 우선순위 (일정이 밀리면 이 순서로 지킨다)

1. 결정적 채점 + 영수증 스티커 저장 (인스타 앱 내 브라우저 포함)
2. 예외 처리, GA4 이벤트
3. 미니 배지, 도전 링크
4. 이스터에그 (골드·S등급·기념일·재감정)
5. 광고, 정적 페이지
6. (선택) CRISP 디버그 모드

## 현재 상태

- 2026-10-19: 작업 01·01b·02 완료 (뼈대, Node 22·헤더, 영수증·배지 렌더러와 `/dev/receipts`). 다음: 03 저장·공유 + 실기기 검증.
- 2026-10-19: 작업 03 코드 완료 (`lib/env.ts`, `lib/share.ts`, 임시 `/check` 화면, `docs/device-check.md`). 실기기 검증 통과. 다음: 04 영상 입력 + 디코딩 + Worker.
- 2026-10-19: 작업 04 코드 완료 (`lib/decode.ts`, `lib/analyze.ts`, `worker/score.worker.ts` 골격, 랜딩 입력 버튼). `/?debug=1`로 디코딩 경로 확인. 실기기 확인 통과. 다음: 05 채점 엔진 v0 (Opus 권장).
- 2026-10-19: 작업 05 완료 (`packages/scoring` ①~⑩, 임시 `calibration.json` v0-draft, Worker 연결, 테스트 23개, 15초 입력 약 50ms). 다음: 06 기준값 보정 v0 — 🧑 `samples/`에 영상 30개 이상 필요.
- 2026-10-19: 작업 06 완료 (샘플 36개, ρ 0.607 · 교차검증 0.535, 평균 66.5, 가중치 0.05/0.10/0.50/0.35, 골든 5개, `calibration/report-v0.md`). 다음: 07 화면 완성.
- 2026-10-19: ③ 바닥 소음을 무음 제외 p10으로 개정하고 다시 보정 (D-24). ρ 0.692 · 교차검증 0.653, 평균 66.9, 가중치 0.05/0.05/0.25/0.65, `NO_CRUNCH` 4→2.
- 2026-10-19: 작업 07 완료 (랜딩·분석 중·결과·예외 화면, `lib/` copy·receipt-data·history·easter·challenge·printer, 앱 테스트 16개, e2e 10개, 캡션 `docs/design/captures/`). 임시 `/check` 제거. 미룬 것은 D-25. 다음: 08 계측·광고·정적 페이지·성능.
- 2026-10-19: 점수 후하게(평균 80·표준편차 7.5, D-26), 분석 화면 5초 + `분석 결과 확인하기` 버튼(D-27), 낙엽 이미지 폐기(D-28). 다음: 08.
- 2026-10-20: 작업 08 코드 완료 (`lib/analytics.ts` 이벤트 8종·`?internal=1`, `AdSlot`, 소개·개인정보처리방침·문의, 폰트 서브셋 125KB, OG 이미지, e2e 20개). 🧑 GA4 DebugView 확인 · 애드핏 가입 · 정적 페이지 문구 확인(D-29). 다음: 09 출시 점검.
- 2026-10-20: 소개 문구 수정·촬영 팁 추가, 캡션 복사 폐기(D-30), 헤더 제목=첫 화면 링크. GA4 DebugView·내부 트래픽 필터 확인 완료. 다음: 09 출시 점검(404 페이지 등). 낮은 점수 샘플 수집 후 재보정 예정.
- 2026-10-20: 대표 밟기 상위 3개 평균 유지, ERR/S등급 이스터에그 폐기(D-32). 낮은 점수 샘플 수집 후 계산 로직 계속 다듬을 예정. 다음: 09 출시 점검.
- 2026-10-20: 점수 범위 50~100(아래쪽 σ 9.12, 50 미만은 표 최저보다 나쁜 영상만), S는 99.0 이상, 99.9 초과는 `99.9+`, 도전 문구 줄바꿈, favicon(`pnpm favicon`) (D-34). 추가 샘플 가져오면 재보정.
- 2026-10-20 (인계): favicon을 낙엽+음파 막대 디자인(앱 색)으로 교체(D-36), 도전 공유 `[바삭점수]`+url 별도(D-35). 08까지 완료. 다음: **09 출시 점검** — 시작 전 `docs/TASKS.md` 09의 "세션 시작 전 인계"를 읽는다.
- 2026-10-20: 09 코드 완료 (404 예외 영수증, e2e 콘솔 오류 0 상시 검사, e2e 24개, LCP 1.28s·15초 영상 처리 약 0.59s, 폰트 129KB). 남은 것은 🧑 실기기 점검표·BigQuery(10/31까지)·애드핏 단위 ID·애드센스·릴스.
- 2026-10-20: 낮은 점수 샘플 21개 추가로 재보정 v0.2 (하이패스 300Hz, 고역 판정 0.15, 57개 ρ 0.698·교차검증 0.656, D-37). 낮은 점수 구분력은 아직 약함 — 직접 촬영 통제 샘플을 모아 다시 보정할 예정.
- 2026-10-21: 미니 배지 등급 도장(D-38), 'AI'→'분석 알고리즘'·방침 보강(D-40), 예외 영수증 안내 줄(D-41), 점수 피드백 버튼 켬(D-42), 배포 모드 스위치(D-43). BigQuery·애드핏(노출 확인)·애드센스 신청·GA4 `rating` 완료. 테스트 35개·e2e 26개. 남은 것: 🧑 릴스·직접 촬영 샘플(10/28~29)·Android 점검·방침 보강 항목. 상세는 `docs/TASKS.md` 09의 "현재 상태".
- 2026-10-21: 눅눅한 영상 점수 하향(lowTail, 보정 v0.3)과 등급 경계 C 72·D 60·F 60 미만(D-44). 60점 미만 비율 1~2개→8개/57개. 샘플 `samples/Direct/` 읽기 추가.
- 2026-10-21: 출시·홍보 일정 재설계 (D-45, `docs/LAUNCH-PLAN.md`): 11/1 조용한 출시(`PRE-LAUNCH` 유지) → 11/12~14 재보정 → 11/16~19 본격 홍보 시작 시 `LIVE` → 12월 중순 종료. 문서만 변경, 코드 변경 없음.
- 2026-10-21 (마감): 방침 보강·이용 조건(`/terms`)·`robots.txt`/`sitemap.xml`, 푸터 여백·탭 영역, GitHub Actions CI(e2e는 동시 3개·reduced motion으로 약 14초). 단위 테스트 37개·e2e 28개. 배포 모드 `PRE-LAUNCH`, 11/1 조용한 출시 → 11/12~14 재보정 → 11/16~19 `LIVE`. 공개 전에 골든 `.f32`(타인 영상 소리) 교체 필요. 남은 🧑 항목은 `docs/TASKS.md` 09 "현재 상태".
- 2026-10-22: CRISP 버전 관리(D-46): `packages/scoring/src/version.ts`의 `CRISP_VERSION` 한 곳에서 헤더·영수증·재감정 기록이 읽고, 재감정 기록은 `해시@버전`. 업데이트 기록 페이지 `/updates`(헤더 버전·소개 페이지 링크). LIVE의 점수 동결은 버전 릴리스 규칙으로 바뀜. 단위 테스트 37+6+20개·e2e 34개.
- 2026-10-22: 배포 모드를 `LIVE`로 전환 (디스코드 서버 소프트 런칭, D-47). 이후 main 직접 푸시 금지(브랜치+PR), 점수 변경은 CRISP 버전 릴리스로. 릴스·본격 바이럴은 플라타너스 잎이 떨어지기 시작할 때.
- 2026-11-12: 앱인토스(토스 미니앱) 병행 시작 (D-48). `pnpm --filter web build:toss` → `apps/web/basakscore.ait`(동작 확인용, 광고 없음, `isTossHost()`). 다음: 🧑 콘솔에 `basakscore` 등록·번들 업로드·QR 테스트 → 결과에 따라 입력·저장·공유·헤더·주소 표기 분기.
- 2026-12-09~10: **시즌 종료** (D-49, D-50). 광고만 끄고(`SEASON_ENDED`) GA4·사이트·토스 미니앱은 유지, 방침에서 광고 문장 제거. 시즌 리포트 최종본(`docs/season-report.md`). 골든 입력을 합성음으로 바꾸고 git 기록에서 타인 소리를 지운 뒤 저장소 공개. 폰트 OFL 전문 추가. 다음 판단은 2027년 10월 (season-report §6).
