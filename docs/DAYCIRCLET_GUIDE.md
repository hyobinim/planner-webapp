# daycirclet — 사용법 사이트

최종 승인된 `daycirclet-site(1).zip`을 `site/` 아래에 보관한다. 라벤더·블루·미드나잇의 화면, 디자인, 시연 자료와 글꼴은 제공된 파일을 사용한다.

- 운영 경로: https://daycirclet-sync-dev.hyobinim18.workers.dev/guide/ (기존 Cloudflare Workers 배포)
- `node scripts/build-public.mjs`는 `site/`를 `dist-public/guide/`로 복사한다. `/guide/`의 공개 파일 요청은 로그인과 DB 조회 없이 처리한다.
- 실제 웹앱과 데모/빈 플래너에 작은 사용법 링크를 추가한다. 새 탭에서 열리며 계정·일정·동기화 로직은 변경하지 않는다.
- 소개 사이트의 체험 앱은 `planner_guide_demo_`와 `planner_guide_blank_` 저장 공간을 사용해 기존 체험 및 실제 계정과 분리한다.
- `develop`은 기존 Cloudflare 연동 브랜치다. 2026-12-24 승인된 최종 코드를 `main`에도 반영했으며, 이전 HTML과 소개 시안은 기존 파일 및 Git 기록에 보존한다. GitHub Pages를 별도로 활성화하지 않는다.
- 로컬 검증: `node scripts/build-public.mjs && node --test tests/*.test.mjs`.

## 2026-12-24 수정본

사용자가 최종 지정한 `daycirclet-site(1).zip`의 변경된 12개 파일을 `site/`에 반영했다. 시연 뒤 같은 위치에서 실제 체험 앱으로 전환하고, 큰 화면 열기 및 넓은 직접 체험 구간을 제공한다. 체험 앱의 저장 키만 운영 앱과 분리한 기존 방식을 유지했다. 나머지 세 독립 테마 ZIP은 Notion에 보관하며, 운영 사이트는 통합본 하나만 사용한다. 이전 커밋의 소스는 보존한다.
