# 공개형 PLANNER 동기화 — 발전 방향

사용자 결정: 누구나 가입하고 자신의 플래너만 동기화할 수 있는 서비스. 개인 이메일에 한정된 Cloudflare Access 방식은 개발 비교용으로만 유지하고 공개 배포에는 사용하지 않는다.

## 권장 구조
- Cloudflare Workers: HTML 서비스와 인증된 API.
- Supabase Auth: 이메일 또는 소셜 로그인, 가입 및 세션 검증. 서비스 계정별 인증 제공.
- Cloudflare D1: 인증 서비스가 검증한 고유 사용자 ID를 해시한 키로 스냅샷 저장. 요청 본문에 전달된 사용자 ID로 읽기/쓰기 권한을 결정하지 않는다.
- 기존 스냅샷·revision·날짜 단위 병합과 localStorage 기반 오프라인 기능을 재사용한다.

## 공개 배포 전에 필요한 개발
- 가입 및 로그인 UI, 세션 갱신, 로그아웃 및 계정 변경 시 데이터 격리. 세션 토큰 관리와 기존 HTML의 XSS 검토.
- SMTP 설정 및 이메일 인증 또는 Google OAuth 등 소셜 공급자 설정. Supabase 기본 메일은 일반 공개 가입에 부적합하며 custom SMTP가 필요하다.
- 비인증 요청 차단, 다른 계정 데이터 읽기/쓰기 불가, 로그아웃 후 로컬 민감 데이터 처리, 새 기기 초기 병합.
- 스팸 가입/요청 방어, 용량 제한, 삭제·내보내기, 데이터 처리 안내와 개별 사용자 계정 삭제.
- 실제 DB 및 두 개의 서로 다른 가입 계정에서 기기 교차 검증 후 main 승격.
- 공개 시연은 가상 데이터만, 개인 계정과 분리.

참고: https://supabase.com/docs/reference/javascript/auth-getuser
https://supabase.com/docs/guides/auth/auth-smtp
https://supabase.com/docs/guides/auth/rate-limits

아직 가입 시스템을 배포하거나 실제 일정 데이터를 서버에 저장하지 않았다.

## 포트폴리오 체험 경로

로그인 없이 열리는 동일한 앱의 두 모드. 현재 개발 코드에서 `node scripts/build-guest.mjs`를 실행하면 생성된다.
- `dist/blank/index.html`: 빈 플래너. 브라우저 내에서 기능을 사용 가능.
- `dist/demo/index.html`: 오늘 기준 8일 가상 대학 수업·공부·식단·착장·체크리스트·루틴 템플릿. 예시 데이터는 최초 방문 시만 생성한다.
- 실제 계정용 저장 키와 두 체험용 저장 키를 각각 분리. 게스트에 동기화 모듈을 넣지 않는다.
- 최종 Cloudflare 경로 예정: /blank/, /demo/. 아직 공개 URL이 생성된 것은 아니다. Notion·GitHub README·A/B/D 소개 웹사이트에 두 링크를 상단 배치하며 가입 화면은 별도 제공한다.
- 두 HTML은 로컬로 빌드했지만 기기별 렌더링 검증은 아직이다. GitHub 소스에는 생성 스크립트와 가상 데이터만 보관하고, 배포 시 자동 생성하여 복제된 HTML 유지보수를 피한다.
