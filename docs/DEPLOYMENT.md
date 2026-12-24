# 배포 및 개발 워크플로

## 브랜치
| 브랜치 | 역할 |
| --- | --- |
| main | 승인된 최종 소스 보관 및 기본 브랜치 |
| develop | 현재 Cloudflare 개발용 서비스의 연결 브랜치 |

사용자 최종 승인 전에는 로컬/별도 미리보기만 수정한다. 2026-12-24 승인된 개발 코드를 main에 fast-forward로 반영하였다. 기존 Cloudflare 분기 및 브랜치 보호 정책은 변경하지 않았다.

## 현재 Cloudflare Workers 개발용 서비스

| 항목 | 설정 |
| --- | --- |
| GitHub 저장소 | hyobinim/planner-webapp |
| Worker 이름 | daycirclet-sync-dev |
| Production branch | develop |
| Root directory | / (repository root) |
| Build command | node scripts/build-public.mjs |
| Deploy command | npx wrangler deploy --config wrangler.public.jsonc |
| 웹앱 | https://daycirclet-sync-dev.hyobinim18.workers.dev/ |
| 사용법 사이트 | https://daycirclet-sync-dev.hyobinim18.workers.dev/guide/ |

`dist-public/`는 빌드 결과이며 커밋하지 않는다. 서버·Supabase 인증·동기화 설정은 [DAYCIRCLET_SYNC.md](DAYCIRCLET_SYNC.md), 소개 사이트 배포 구조는 [DAYCIRCLET_GUIDE.md](DAYCIRCLET_GUIDE.md) 참조. Google OAuth 테스트 단계이며 정식 공개 가입은 별도 검토가 필요하다. GitHub Pages는 활성화하지 않았다. [Cloudflare 공식 정적 사이트 가이드](https://developers.cloudflare.com/workers/static-assets/get-started/) · [브랜치 설정](https://developers.cloudflare.com/workers/ci-cd/builds/build-branches/)

## 배포 전/후 확인
- 새 브라우저에서 빈 일정이 보이는지 확인; 개인 일정은 절대 빌드에 포함하지 않는다.
- 일반 브라우저에서 도넛·입력·저장·분석·브리핑 미리보기 확인.
- 운영 기기에서 실제 알림 권한 및 수신 테스트. 알림은 앱·브라우저·OS 권한에 의존하며 백그라운드 푸시를 보장하지 않는다. 계정별 자동 동기화는 구현되었고, 다양한 기기 및 충돌 상황을 추가 검증한다.
- 로컬 전용·로그인 없는 체험·계정별 저장소는 분리된다. 주소·프로젝트 이전 및 기존 로컬 일정 이행 시 JSON 백업 후 복원 권장.
- 가계부는 별개의 Cloudflare 프로젝트와 GitHub 저장소를 사용한다. PLANNER 저장소에 혼합하지 않는다.
