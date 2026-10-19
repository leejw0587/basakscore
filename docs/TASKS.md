# 바삭점수 — 작업 목록 (TASKS)

> 출시(2026-11-01)까지의 작업 순서와 완료 조건. **Claude Code는 이 파일을 기준으로 일한다.**
> 상태 표시: `[ ]` 대기 · `[~]` 진행 중 · `[x]` 완료 · `[!]` 막힘(사유 기록)

---

## 사용법 (이지원 → Claude Code)

- 시작: **"TASKS.md의 다음 미완료 작업 진행해"** 한 줄이면 된다.
- **작업 하나 = 세션 하나.** 작업이 끝나면 `/clear` 후 다음 작업을 시작한다. 한 세션에서 여러 작업을 이어 하지 않는다.
- 권장 모델이 적혀 있으면 시작 전에 `/model`로 바꾼다.
- 🧑 표시는 이지원이 직접 해야 하는 단계다. Claude Code는 그 지점에서 멈추고 무엇을 해 달라고 할지 짧게 안내한다.

## Claude Code 작업 규칙

1. 시작할 때 `CLAUDE.md`와 해당 작업의 **"읽을 문서"만** 읽는다. 다른 문서는 필요할 때 해당 절만 찾아 읽는다.
2. 작업 시작 시 상태를 `[~]`로, 끝나면 `[x]`로 바꾸고 `CLAUDE.md`의 "현재 상태"를 갱신한다.
3. **완료 조건을 모두 만족해야 `[x]`.** 하나라도 못 지키면 `[!]`와 사유를 적고 멈춘다.
4. 문서와 구현이 충돌하거나, 문서에 없는 디자인·문구·정책 결정이 필요하면 **추측하지 말고 묻는다.**
5. 커밋은 의미 단위로, 작업 끝에 푸시한다. 푸시 후 Pages 배포 성공 여부를 확인한다(`gh` 또는 배포 URL 접속).
6. 최종 보고는 짧게: ① 완료 조건별 결과 ② 문서와 다르게 한 것과 이유 ③ 이지원이 할 일. 긴 로그·코드 전문은 보고에 붙이지 않는다.
7. 같은 실패가 3번 반복되면 멈추고 보고한다.

---

## [x] 01 · 저장소 연결 + 뼈대 (10/19)
- 지시문: `docs/prompts/01-bootstrap.md` (완료)

## [x] 01b · 후속 정리 (10/19)
- 읽을 문서: DESIGN.md §3.2, ARCHITECTURE.md §9
- 범위: `.node-version`을 22로 · 헤더 `CRISP v1.0`을 Galmuri11 11px로 · Pages 첫 앱 빌드 성공 확인
- 완료 조건: 테스트·빌드 통과, `https://basakscore.online`에 헤더 화면 표시
- 권장 모델: Sonnet

## [x] 02 · 영수증 렌더러 (10/19)
- 읽을 문서: DESIGN.md §4·§6, COPY.md §2·§4, SCORING.md §6·§8.2·§11
- 범위
  - `packages/receipt`: `renderReceipt(ctx, data, options)`, `renderBadge(...)` 구현. 레이아웃·막대·도장(잉크 번짐 포함)·장식 바코드·지그재그 가장자리·노이즈 타일
  - 변형: 등급 9종, 골드, ERR(S), 기념일 도장 3종, 재감정 표시, 골드+기념일 동시
  - `ReceiptData` 타입 확정 (ScoreResult + 앱 계층 값: 영수증 번호, 시각, 코멘트 3줄, 기념일, 재감정)
  - 출력: 폭 750px PNG, `transparent` 옵션
  - 개발 전용 미리보기 페이지 `/dev/receipts` (프로덕션 빌드에서 제외): 모든 변형을 한 화면에
- 완료 조건
  - `/dev/receipts` 캡처가 `docs/design/receipt-variants.png`와 레이아웃·색·폰트가 일치 (차이점은 보고)
  - 같은 데이터 → 같은 PNG 해시 테스트 통과 (`@napi-rs/canvas`)
  - PNG 1장 1.5MB 이하
- 권장 모델: Sonnet (도장·노이즈 표현에서 막히면 Opus)

## [x] 03 · 저장·공유 + 실기기 검증 (10/19) — 이지원 실기기 검증 통과
- 읽을 문서: ARCHITECTURE.md §5, DESIGN.md §5.3, COPY.md §5.4
- 범위
  - `lib/share.ts`: 이미지 복사(클립보드) · Web Share 파일 공유 · 길게 눌러 저장 · 외부 브라우저 안내(iOS 문구 / Android intent 링크)
  - `lib/env.ts`: 플랫폼·인앱 브라우저 감지
  - 임시 결과 화면: 샘플 데이터 영수증 + 버튼 4개(스티커 저장, 이미지 복사, 미니 배지 저장, 캡션 복사)
  - 배포 후 실기기 점검표를 `docs/device-check.md`로 작성
- 🧑 이지원: 점검표대로 iOS Safari · Android Chrome · 인스타 앱 내 브라우저(iOS·Android) · 카카오톡 인앱에서 테스트 후 결과 기입
- 완료 조건: 모든 환경에서 **최소 한 가지 경로로** 영수증을 인스타 스토리에 붙일 수 있음. 실패 환경이 있으면 대응안을 제시하고 이지원 승인 후 반영
- 권장 모델: Sonnet

## [x] 04 · 영상 입력 + 디코딩 + Worker (10/23)
- 읽을 문서: ARCHITECTURE.md §4, SCORING.md §3·§7
- 범위: [바로 찍기]·[앨범에서 선택] 입력 · `lib/decode.ts` (Web Audio → ffmpeg.wasm 단일 스레드 CDN 지연 로드) · 모노 22,050Hz 리샘플 · 15초 자르기 · `TOO_SHORT`/`SILENT`/`DECODE_FAILED` 판정 · `score.worker.ts` 골격과 진행 메시지
- 🧑 이지원: 아이폰·안드로이드로 찍은 영상 각 1개로 디코딩 경로 확인
- 완료 조건: iOS mov · Android mp4 모두 PCM 추출 성공, 디코딩 경로가 로그에 남음, ffmpeg.wasm은 1단계 실패 시에만 로드됨
- 권장 모델: Sonnet

## [x] 05 · 채점 엔진 v0 (10/19)
- 읽을 문서: SCORING.md 전체
- 범위: `packages/scoring` 파이프라인 ①~⑩ 구현 (기본 파라미터, 임시 calibration.json) · 해시 · 등급 · ERR · 골드 판정 · 합성 신호·경계·결정성 테스트
- 완료 조건: SCORING.md §10 테스트 전부 통과 (골든 파일은 06에서 추가) · 15초 입력 처리 시간이 Node 기준 1초 이내
- 권장 모델: **Opus**

## [x] 06 · 기준값 보정 v0 (10/19) — ρ 0.607, 평균 66.5
- 선행 조건 🧑: `samples/`에 길거리 낙엽 영상 30개 이상, 파일명에 귀로 매긴 점수 (`park_dry_85.mp4`)
- 읽을 문서: SCORING.md §9
- 범위: `calibration/run.ts` (Node ffmpeg로 디코딩 → 같은 scoring 모듈) · CDF 표 · 가중치 격자 탐색 · `calibration.json` v0 · `calibration/report-v0.md` (Python 그래프 포함) · 골든 파일 5개
- 완료 조건: 사람 점수와 스피어만 ρ ≥ 0.5 (미달이면 원인 분석과 조정안을 보고하고 멈춤) · 점수 분포 평균 60~76
- 권장 모델: **Opus**

## [x] 07 · 화면 완성 (10/19) — Playwright iPhone 13·Pixel 7 통과, 캡션·접근성 포함. 실기기 저장 확인은 09에서
- 읽을 문서: DESIGN.md §5·§7·§8, COPY.md 전체, SCORING.md §8.2
- 범위: 랜딩(도전장 띠 포함) · 분석 중(실제 단계와 1:1 인쇄 애니메이션) · 결과 · 예외 영수증 · `lib/copy.ts` · 코멘트 조합(COPY.md §3) · 재감정 이력(`lib/history.ts`) · 기념일(`lib/easter.ts`) · 도전 링크(`lib/challenge.ts`) · 캡션 복사 · 접근성
- 완료 조건: 실제 영상 업로드 → 결과 → 저장까지 끊김 없이 동작 · DESIGN.md §2 금지 목록 위반 없음 · iPhone 13/Pixel 7 캡처 보고
- 권장 모델: Sonnet

## [x] 08 · 계측·광고·정적 페이지·성능 (10/20) — 코드 완료. 🧑 GA4 DebugView 확인·애드핏 가입·단위 ID 입력 남음
- 읽을 문서: ARCHITECTURE.md §6·§7·§8·§11, COPY.md §7·§8
- 범위: `lib/analytics.ts` (이벤트 표 그대로, `?internal=1`) · `AdSlot` (단위 ID 비어 있으면 점선 자리표시) · 소개·개인정보처리방침·문의 페이지 · `scripts/subset-fonts.py` + `pnpm fonts` · OG 이미지 · `_headers`
- 🧑 이지원: GA4 DebugView에서 이벤트 수신 확인 · 애드핏 가입·매체 등록(사이트 주소 필요) · 승인되면 단위 ID를 Pages 환경 변수에 입력
- 완료 조건: 성능 예산(ARCHITECTURE.md §8) 충족 수치 보고 · GA4 이벤트 8종 수신 확인
- 권장 모델: Sonnet

## [ ] 09 · 출시 점검 (10/30~31)
- 범위: 전체 Playwright 흐름 · `docs/device-check.md` 재점검 · 콘솔 오류 0 · 404 페이지 · 최종 배포
- 🧑 이지원: GA4 내부 트래픽 필터 활성화 · BigQuery 연결 · 애드센스 신청 · 시연 릴스 3~5개 준비
- 완료 조건: 점검표 전 항목 통과, `SETUP-LOG.md` 출시 전 항목 모두 체크

## 🚀 11/01 출시

## [ ] 10 · (선택) CRISP 디버그 모드 — 출시 후 여유가 있을 때
- 읽을 문서: DESIGN.md §5.6
- 권장 모델: Sonnet

## [ ] 11 · 7일 점검 + 재보정 판단 (11/08)
- 읽을 문서: PRD.md §3, SCORING.md §9.3
- 범위: GA4 지표 요약 · 중단/유지/확장 판단 자료 · 필요 시 재보정 v1
- 🧑 이지원: 판단 결정

## [ ] 12 · 시즌 종료 + 공개 준비 (11월 말)
- 읽을 문서: ARCHITECTURE.md §12
- 범위: 데이터 내보내기 · 광고·GA4 제거 배포 · `docs/season-report.md` · README · 공개 전 점검
