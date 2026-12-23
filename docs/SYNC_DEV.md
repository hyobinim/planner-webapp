# PLANNER · 개인 기기 동기화 개발 기록

상태: 개발용 프로토타입. 실제 Cloudflare 배포 및 iOS/PC 교차 기기 실사용 검증 전. 기존 배포 HTML과 main의 동작은 변경하지 않는다.

## 목표
- iPad, iPhone, PC에서 동일한 개인 일정을 사용할 수 있는 기반.
- 기존 메모장 입력, 도넛, 템플릿, 체크리스트, 식단·착장, 분석, 알림과 기존 UI 유지.
- 연결하지 않거나 인터넷이 끊겨도 기존 localStorage 방식 유지.
- 계정별 서버 저장, 로그인 및 접근 검증, 날짜별 3-way merge.
- 같은 날짜나 같은 설정의 동시 수정은 사용자가 비교하고 해결. 삭제도 변경으로 처리.
- 15초 단위 포그라운드 동기화, 온라인 복귀 및 화면 복귀 시 확인. 원격 변경은 편집 중 보류하고 적용 시 새로고침. 앱 종료 상태의 동기화 또는 푸시 전송은 제공하지 않음.

## 개발용 배포
기존 Cloudflare 프로젝트 또는 main을 덮어쓰지 않는다. 별도 Worker 및 D1을 마련하고 Cloudflare Access 개인 이메일 정책으로 보호한 다음에만 테스트 데이터를 넣는다. 공개 저장소에는 이메일, JWT, 실제 일정, D1 데이터 또는 인증 비밀을 넣지 않는다.

- `node --test tests/sync.test.mjs`
- `node scripts/build-sync.mjs` (기존 index.html에 별도 모듈을 추가한 dist 생성)
- 별도 D1 생성. `wrangler.sync.example.jsonc`를 로컬 전용 설정으로 복제해 DB ID를 채운다. 운영 main의 wrangler.jsonc는 그대로 둔다.
- `npx wrangler d1 migrations apply planner-sync-dev --remote --config wrangler.sync.local.jsonc`
- 별도 Worker에 Access 애플리케이션 정책과 이메일 허용 목록을 설정하고 `TEAM_DOMAIN`, `POLICY_AUD`, `ALLOWED_EMAILS`를 Cloudflare 변수로 설정. 값은 공개 GitHub에 커밋하지 않는다.
- `npx wrangler deploy --config wrangler.sync.local.jsonc`. Worker가 JWT를 검증하므로 구성되지 않은 API는 503, 권한 없는 API는 401. Access 보호 범위는 별도 Worker 전체를 권장한다.
- 기존 HTML/기존 사이트 데이터는 호스트별 localStorage에 남는다. 새 URL에서 자동으로 가져올 수 없다. 기존 설정 → 데이터 백업에서 JSON을 내려받고 새 URL에서 복원 후 연결한다.
- `settings → 기기 간 동기화`에서 명시적으로 연결한 후에만 서버 업로드. 기존 클라우드를 가진 신규 기기는 처음 연결 시 데이터 비교.
- 안전 백업은 적용 이전 raw localStorage 키의 개발자용 체크포인트. 기존 앱의 일반 JSON 백업과 별개로, 실사용 전 일반 백업도 따로 저장한다.

## 검증
Node 테스트: 가상 일정 추출, 날짜 분리 병합, 동일 날짜 충돌, 삭제, 삭제 대 편집 충돌, 오프라인 복귀, 초기 연결, 기기별 알림 권한 보존, 인증/동일 출처/계정 일치, DB revision stale write, JWT 실제 RSA 서명·만료·audience 검증. DB는 인메모리 모형으로 검증하였다.
미검증: 실제 Cloudflare D1·Access 환경, 기기 두 대의 통합 테스트, 사파리 장시간 저장, 동시 탭 원본 앱의 메모리 상태, 모든 기능 회귀. 한 브라우저에서 한 탭으로 먼저 시험. 자동 적용은 여유 시간에 페이지를 새로고침할 수 있다. 소프트웨어 보안 감사와 일반 사용자 가입은 별도 범위.

## 참고 자료
- https://developers.cloudflare.com/cloudflare-one/identity/authorization-cookie/validating-json/
- https://developers.cloudflare.com/d1/
- https://developers.cloudflare.com/workers/static-assets/
