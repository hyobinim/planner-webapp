# daycirclet — 사용법 사이트

최종 승인된 `daycirclet-site.zip`을 `site/` 아래에 보관한다. 라벤더·블루·미드나잇의 화면, 디자인, 시연 자료와 글꼴은 제공된 파일을 사용한다.

- 운영 경로: https://daycirclet-sync-dev.hyobinim18.workers.dev/guide/ (기존 Cloudflare Workers 배포)
- `node scripts/build-public.mjs`는 `site/`를 `dist-public/guide/`로 복사한다. `/guide/`의 공개 파일 요청은 로그인과 DB 조회 없이 처리한다.
- 실제 웹앱과 데모/빈 플래너에 작은 사용법 링크를 추가한다. 새 탭에서 열리며 계정·일정·동기화 로직은 변경하지 않는다.
- 소개 사이트의 체험 앱은 `planner_guide_demo_`와 `planner_guide_blank_` 저장 공간을 사용해 기존 체험 및 실제 계정과 분리한다.
- `develop`은 기존 Cloudflare 연동 브랜치다. `main`과 이전 HTML, 이전 소개 시안은 보존한다. GitHub Pages를 별도로 활성화하지 않는다.
- 로컬 검증: `node scripts/build-public.mjs && node --test tests/*.test.mjs`.
