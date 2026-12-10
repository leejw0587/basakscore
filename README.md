# 바삭점수 (basakscore)

낙엽 밟는 영상을 올리면 분석 알고리즘 **CRISP**가 소리만 듣고 **바삭점수(100점 만점)와 등급(A+~F)**을 매겨, 인스타 스토리·릴스에 붙일 **감열지 영수증 스티커**를 만들어 주는 시즌 한정 웹앱입니다.

**데모**: [basakscore.online](https://basakscore.online) · [basakscore.pages.dev](https://basakscore.pages.dev)

<p>
  <img src="docs/design/captures/iPhone%2013-landing.png" alt="첫 화면: 낙엽 밟고, 점수 받고, 자랑하기" width="260">
  <img src="docs/design/captures/iPhone%2013-result.png" alt="결과 화면: 86.2점 B등급 영수증과 저장·공유 버튼" width="260">
</p>

2026년 10월 22일부터 12월 9일까지 운영했습니다. 서버 없이 정적 파일만으로 동작해서 시즌이 끝난 지금도 그대로 써 볼 수 있습니다.

## 핵심 설계

- **서버가 없습니다.** 영상 디코딩, 채점, 영수증 렌더링이 모두 사용자의 브라우저 안에서 끝납니다. 영상과 소리는 기기 밖으로 나가지 않고, 백엔드·DB·서버 함수도 없습니다.
- **같은 영상이면 같은 점수입니다.** 채점 경로에 난수·현재 시각·환경 의존 값을 쓰지 않고, 필요한 무작위성(코멘트, 영수증 번호 등)은 분석 해시를 시드로 씁니다. 골든 테스트가 이를 지킵니다.
- **인앱 브라우저에서도 저장됩니다.** 인스타·카카오톡 앱 안의 브라우저는 파일 저장이 불안정해서, Web Share(파일) → 길게 눌러 저장 → 외부 브라우저 안내의 3단계 대비책을 항상 유지했습니다.
- **점수 기준이 바뀌면 버전을 올립니다.** 이미 퍼진 영수증과 도전 링크(`?vs=92.4`)의 의미가 흔들리지 않도록, 점수가 달라지는 변경은 CRISP 버전 릴리스와 [업데이트 기록](https://basakscore.online/updates)으로만 했습니다.
- **"AI"라고 부르지 않았습니다.** CRISP는 신호 처리와 통계 보정 알고리즘이라 학습 모델이 아닙니다. 홍보에 유리해도 사실과 다른 표현은 쓰지 않았습니다 ([D-40](docs/DECISIONS.md)).

## 채점 파이프라인

```
영상 파일
  → [apps/web] 오디오 디코딩 (Web Audio, 실패하면 ffmpeg.wasm 지연 로드)
               → 모노 22,050Hz 리샘플 → 앞 15초 → Web Worker로 전송
  → [packages/scoring] 전처리 → STFT → 바닥 소음 측정 → 밟기(onset) 검출
               → 바삭 판정 → 밟기별 특징값 → 대표 밟기 선택
               → 과목 점수(바삭도·타격감·파열 밀도·여운) → 바삭점수 → 등급
  → [packages/receipt] Canvas로 영수증·미니 배지 PNG 렌더링
```

- 과목 점수는 보정 샘플에서 만든 경험적 누적분포 표로 0~99.9 사이 값이 됩니다. 바삭점수는 가중 합의 분위를 정규분포 점수(평균 80)로 바꿔서, 기준값을 다시 맞춰도 등급 비율이 유지됩니다.
- 기준값은 사람이 점수를 매긴 샘플 59개로 보정했습니다 (보정 v0.3, 사람 점수와 순위 상관 ρ 0.712, 교차 검증 0.660). 자세한 내용은 [SCORING.md](docs/SCORING.md)에 있습니다.
- 15초 영상 처리는 약 0.6초, 첫 화면 LCP는 약 1.3초였습니다 (출시 점검 측정).

## 저장소 구조

```
apps/web/            Vite + React 앱 (화면, 디코딩, Worker, 공유, GA4)
packages/scoring/    순수 TypeScript 채점 엔진 (DOM 의존 없음, 앱과 보정 스크립트가 같이 씀)
packages/receipt/    순수 Canvas 영수증·미니 배지 렌더러
calibration/         기준값 보정 스크립트(run.ts)와 보정 결과
scripts/             폰트 서브셋 생성
docs/                기획·설계·결정 기록
```

**스택**: pnpm workspaces · Vite · React 18 · TypeScript(strict) · Tailwind · fft.js · ffmpeg.wasm(단일 스레드판) · Vitest · Playwright · GA4 · Cloudflare Pages

## 실행

Node 22 이상, pnpm이 필요합니다.

```bash
pnpm install
pnpm dev                    # 개발 서버
pnpm test                   # 단위 테스트 (Vitest)
pnpm e2e                    # 화면 시나리오 테스트 (Playwright, iPhone 13 · Pixel 7)
pnpm --filter web build     # 배포 빌드 → apps/web/dist
```

기준값 보정(`pnpm calibrate`)은 `samples/`의 영상이 필요한데, 타인의 영상이 섞여 있어 저장소에 포함하지 않았습니다. 골든 테스트 입력도 같은 이유로 코드로 만든 합성음을 씁니다 ([D-50](docs/DECISIONS.md)).

## 테스트와 운영

- 단위 테스트 66개(채점 37 · 영수증 6 · 앱 23)와 Playwright 시나리오 34개를 GitHub Actions CI가 PR마다 돌립니다.
- 소프트 런칭 이후에는 main에 직접 푸시하지 않고 브랜치와 PR, Cloudflare 미리보기 배포 확인, 롤백 절차를 따랐습니다 ([RELEASE.md](docs/RELEASE.md)).
- 미리보기 배포에서는 GA4와 광고를 코드로 막아 운영 통계에 섞이지 않게 했습니다.

## 시즌 결과

솔직히 말하면 시즌은 열리지 않았습니다. 올해는 높은 기온과 습도, 겨울장마로 낙엽이 바삭하게 마르지 않았고, 따라 할 만한 낙엽 릴스도 작년보다 적었습니다.

| 지표 (10/22~12/9) | 값 |
|---|---|
| 활성 사용자 | 161명 (한국 43명, 나머지 상당수는 데이터센터 트래픽으로 추정) |
| 분석한 사람 / 분석 수 | 5명 / 22건 |
| 스티커 저장 | 8건 |
| 토스 미니앱 이용자 | 16명 |

무엇이 맞았고 무엇이 틀렸는지는 [시즌 리포트](docs/season-report.md)에 정리했습니다.

## 문서

| 문서 | 내용 |
|---|---|
| [PRD.md](docs/PRD.md) | 기능 범위와 우선순위 |
| [ARCHITECTURE.md](docs/ARCHITECTURE.md) | 구조, 디코딩, 공유, GA4, 배포 |
| [SCORING.md](docs/SCORING.md) | 채점 알고리즘과 보정 |
| [DESIGN.md](docs/DESIGN.md) | 디자인 토큰, 영수증 레이아웃 |
| [DECISIONS.md](docs/DECISIONS.md) | 결정 기록 (D-01~D-50) |
| [LAUNCH-PLAN.md](docs/LAUNCH-PLAN.md) | 출시·홍보 일정과 판단 기준 |
| [season-report.md](docs/season-report.md) | 시즌 결과와 회고 |

개발은 [Claude Code](https://claude.com/claude-code)와 함께 했습니다. 작업 규칙은 [CLAUDE.md](CLAUDE.md)에 있습니다.

## 라이선스

- 코드: 별도 라이선스를 두지 않았습니다 (모든 권리 보유).
- 폰트: Galmuri, IBM Plex, Pretendard 모두 SIL Open Font License 1.1을 따릅니다. 라이선스 전문은 `docs/design/fonts/`와 `apps/web/public/fonts/`의 `OFL-*.txt`에 있습니다. 사이트에서는 쓰는 글자만 남긴 서브셋을 씁니다.
