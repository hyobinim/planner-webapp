# 배포 및 개발 워크플로

## 브랜치
| 브랜치 | 역할 |
| --- | --- |
| main | 승인된 실제 배포 기준 |
| develop | 기능 및 수정 검토; main과 동일한 최신 배포 후보에서 시작 |

향후 develop에서 수정 → 미리보기 및 QA → main으로 Pull Request → 승인 후 병합. 현재는 브랜치 구분을 완료했지만 GitHub 브랜치 보호 정책이 별도로 설정되어 있다고 가정하지 않는다.

## Cloudflare Workers 연결 (예정)
현재 프로젝트는 정적 HTML 기반이며 서버 백엔드가 없다. 저장소의 `wrangler.jsonc`는 정적 파일만 배포하도록 준비했다.

| 항목 | 설정 |
| --- | --- |
| GitHub 저장소 | hyobinim/planner-webapp |
| Worker 이름 | planner-webapp (다른 이름 선택 시 wrangler 설정도 일치시킬 것) |
| Production branch | main |
| Root directory | / (repository root) |
| Build command | mkdir -p dist && cp index.html dist/index.html |
| Deploy command | npx wrangler deploy |
| Preview builds | 검토용 develop 활성화 권장 |

`dist/`는 빌드 결과이며 커밋하지 않는다. 저장소의 문서/이미지/예시와 앱 배포물을 분리한다. 외부 주소는 실제 Cloudflare 최초 배포 성공 후 문서에 기록한다. [Cloudflare 공식 정적 사이트 가이드](https://developers.cloudflare.com/workers/static-assets/get-started/) · [브랜치 설정](https://developers.cloudflare.com/workers/ci-cd/builds/build-branches/)

## 배포 전/후 확인
- 새 브라우저에서 빈 일정이 보이는지 확인; 개인 일정은 절대 빌드에 포함하지 않는다.
- 일반 브라우저에서 도넛·입력·저장·분석·브리핑 미리보기 확인.
- 운영 기기에서 실제 알림 권한 및 수신 테스트. 앱이 열린 상태 기준이며 백그라운드 푸시·기기 동기화는 구현하지 않았다.
- 브라우저 localStorage는 주소와 기기별로 분리된다. 주소·프로젝트 이전 시 JSON 백업 후 복원 권장.
- 가계부는 별개의 Cloudflare 프로젝트와 GitHub 저장소를 사용한다. PLANNER 저장소에 혼합하지 않는다.
