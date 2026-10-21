# 인프라 설정 기록

> 외부 서비스 설정 값과 진행 상태. 비밀 값(API 키, 토큰)은 절대 이 파일에 적지 않는다.

## 도메인
- 도메인: `basakscore.online`
- 등록처: Namecheap (Domain Privacy 켬, Auto-Renew 끔)
- DNS: Cloudflare (네임서버 변경·활성화 완료 — 2026-10-19)

## 이메일
- 문의 주소: `support@basakscore.online` → `leejw0587@gmail.com`으로 전달 (Cloudflare Email Routing, 수신 전용)
- [x] Email Routing 활성화, 대상 주소 등록 (2026-10-19)
- [x] 라우팅 규칙 `support` 추가, 전체 수신(catch-all)은 비활성 유지 (2026-10-19)
- [x] 테스트 메일 수신 확인 (2026-10-19)

## 호스팅
- GitHub 저장소: `leejw0587/basakscore` (비공개), 프로덕션 브랜치 `main`
- Cloudflare Pages 프로젝트: `basakscore` → `https://basakscore.pages.dev` (Git 연동, 2026-10-19 첫 배포 성공 — 임시 index.html)
- 현재 빌드 설정: 프리셋 없음, 빌드 명령·출력 디렉터리 비움 → 앱 코드가 생기면 ARCHITECTURE.md §9 값으로 변경
- 커스텀 도메인 `basakscore.online`: DNS CNAME(→ basakscore.pages.dev, 프록시) 자동 추가 완료, Pages 측 상태 "확인 중" (2026-10-19). 활성화되면 체크
- [x] `https://basakscore.online` 활성화·접속 확인 (2026-10-19)
- 시즌 종료 후에도 pages.dev 데모는 유지

## Google Analytics 4
- 속성 이름: 바삭점수
- 측정 ID: `G-V454DDVGMH` (공개 값, 코드에 넣어도 됨)
- 웹 스트림 ID: `16158759857` (코드에 불필요, 기록용)
- 설치 방식: 제공된 gtag 스니펫을 그대로 붙이지 않는다. 앱의 analytics 모듈에서 로드한다 (내부 트래픽 플래그, 이벤트 스키마 고정 — ARCHITECTURE.md 참고)

### GA4 체크리스트
- [x] 데이터 보관 기간 14개월 (2026-10-19)
- [x] 데이터 수집: 세부 위치·기기 데이터만 켬, Google 신호 등 나머지 끔 (2026-10-19)
- [x] 맞춤 측정기준 등록: calib_version, decode_path, sticker_type, fail_reason, in_app, platform (2026-10-19)
- [x] 맞춤 측정항목: `score`(일반), `proc_ms`(밀리초) (2026-10-19)
- [x] `tier` 보관 완료 (2026-10-19)
- [x] 맞춤 측정기준 추가: `grade`, `score_bucket`, `is_gold` (2026-10-19) → 측정기준 총 9개
- [x] 내부 트래픽 필터 활성화 (2026-10-20). `?internal=1` 접속은 `traffic_type=internal` + `debug_mode`로 전송. DebugView 이벤트 수신 확인 완료. 이벤트는 gtag.js가 약 5초씩 모아 보내서 클릭 후 몇 초 뒤에 보인다
- [x] BigQuery 링크 (무료 샌드박스, 일일 내보내기) — 2026-10-20 연결
- [ ] 시즌 종료 시: BigQuery 테이블 60일 자동 삭제 전에 CSV 내보내기

## 광고
- 코드 상태: `AdSlot` 구현 완료 (2026-10-20). 단위 ID 환경 변수가 비어 있으면 점선 '광고' 자리표시가 나온다.
- 광고 단위는 분석 중 화면용·결과 화면용 두 개를 **320×100**으로 만든다 (코드의 `AD_W`·`AD_H`와 같아야 한다). 다른 크기로 만들면 `AdSlot.tsx`의 상수도 바꾼다.
- 승인되면 Cloudflare Pages 환경 변수 `VITE_ADFIT_UNIT_ANALYZING`, `VITE_ADFIT_UNIT_RESULT`에 단위 ID(`DAN-...`)를 넣고 재배포.
- 애드핏 단위 `analyzing` = `DAN-T3e0lF6hYz7FHBY9` (320×100, 2026-10-20 생성). 스크립트는 애드핏 가이드의 `t1.kakaocdn.net/kas/static/ba.min.js`. `result` = `DAN-J3oPCgkecFzCjXfG` (320×100, 2026-10-20 생성). 남은 것: Pages 환경 변수 입력·재배포.
- [x] 카카오 애드핏 가입·매체 등록 (매체 승인 2026-10-20). 단위 ID는 Pages 환경 변수에 입력·배포 완료. Chrome에서 분석·결과 화면 모두 실제 광고 노출 확인 (2026-10-20, 이지원) (사이트 주소 `https://basakscore.online`)
- [x] 애드센스 신청 (2026-10-20, 소유 확인은 `ads.txt`, 심사 대기). 승인되면 광고 자리 결정(애드핏과의 관계) 필요

## 보안 (Cloudflare 보안 인사이트, 2026-10-21)
- [x] HSTS: `apps/web/public/_headers`에 `Strict-Transport-Security: max-age=15552000`(180일, includeSubDomains·preload 없음)
- [x] `security.txt`: `/.well-known/security.txt` (연락처 `support@basakscore.online`, 만료 2027-10-21)
- [ ] 🧑 Cloudflare 계정 MFA(2단계 인증) 켜기 — 계정이 탈취되면 DNS·Pages·광고 스크립트를 바꿀 수 있어 가장 중요
- [ ] 🧑 DMARC 레코드: 이 도메인은 메일을 받기만 하므로 `_dmarc` TXT에 `v=DMARC1; p=reject; adkim=s; aspf=s` (Cloudflare 이메일 보안 마법사). 이 도메인에서 메일을 보내지 않는 경우에만
- 보류: Bot Fight 모드(정적 사이트라 이득이 작고 인앱 브라우저·링크 미리보기 봇을 막을 수 있음), AI 라비린스, Turnstile(폼 없음)
- 참고: `bamsam.site`(다른 프로젝트) 항목은 이 서비스와 무관 (항상 HTTPS, 최소 TLS 1.2 권장)

