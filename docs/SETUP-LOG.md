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
- [ ] 내부 트래픽 필터 활성화 — `?internal=1` 구현 완료(2026-10-20). 내 기기에서 한 번 `?internal=1`로 접속하고, GA4 관리 → 데이터 스트림 → 태그 설정 → 내부 트래픽 정의에서 매개변수 `traffic_type` = `internal` 규칙을 만든 뒤 데이터 필터를 활성화
- [ ] BigQuery 링크 (무료 샌드박스, 일일 내보내기) — 출시 전날까지
- [ ] 시즌 종료 시: BigQuery 테이블 60일 자동 삭제 전에 CSV 내보내기

## 광고
- 코드 상태: `AdSlot` 구현 완료 (2026-10-20). 단위 ID 환경 변수가 비어 있으면 점선 '광고' 자리표시가 나온다.
- 광고 단위는 분석 중 화면용·결과 화면용 두 개를 **320×100**으로 만든다 (코드의 `AD_W`·`AD_H`와 같아야 한다). 다른 크기로 만들면 `AdSlot.tsx`의 상수도 바꾼다.
- 승인되면 Cloudflare Pages 환경 변수 `VITE_ADFIT_UNIT_ANALYZING`, `VITE_ADFIT_UNIT_RESULT`에 단위 ID(`DAN-...`)를 넣고 재배포.
- [ ] 카카오 애드핏 가입·매체 등록 (사이트 주소 `https://basakscore.online`)
- [ ] 애드센스 신청 (소개·개인정보처리방침·문의 페이지 배포 후)
