# Architecture

## feature/auth 구현 상태 (2026-11-04)

`_pages/auth`가 인증 화면과 해당 Server Actions/Route Handler의 업무 경계를
소유한다. `/login`, `/signup`, `/account`, `/auth/confirm`은 동적 렌더링이며
인증 응답에 private/no-store를 적용한다. 변경 작업은 writable cookie adapter를
사용하고, 보호 페이지와 프로필 쓰기/로그아웃은 각각 서버에서 신원을 검증한다.
프로필 조회/쓰기는 검증한 user_id로 제한하며 DB의 CRUD RLS를 함께 적용한다.
기본 확인메일의 PKCE code를 브라우저 verifier cookie로 교환하거나,
선택적 template의 email token_hash를 검증한다. 두 입력이 섞이면 거부하며
성공 목적지는 `/account`로 고정한다. 기본메일은 가입한 브라우저에서 확인한다.
프로필은 가입 trigger 대신 본인이 계정 페이지에서 저장한다.
스키마·격리 환경·복구·실제 검증 명령은 [로컬 Supabase 안내](../supabase/README.md),
현재 PC의 검증 한계는 [작업 기록](work/2026-11-04-auth.md)에 있다.
아래 초기 구조 설명에서 feature/auth 후속으로 남겼던 항목의 구현은 추가됐지만,
실제 Auth/RLS는 이후 격리 CI에서 pgTAP 41개/브라우저 2개를 통과했다.
Hosted 배포와 이메일 전달 검증은 작업 기록에서 별도로 추적한다.

## 실행 구조

브라우저 → Next.js App Router(RSC 중심) → 요청별 Supabase SSR client → Auth/PostgreSQL/RLS. 브라우저용 Supabase factory는 별도 client entry로 공개한다. 현재 공개 페이지는 DB를 호출하지 않는다.

`apps/web`와 `packages/ui` 두 workspace만 둔다. UI는 TS 소스를 explicit exports로 제공하고 Next의 transpilePackages로 사용한다. 루트 tsconfig.base와 ESLint는 두 workspace가 실제 공유한다. Turbo는 루트 설정·lockfile·workspace 코드 변경을 캐시에 반영하고 build의 공개 환경 변수/환경 파일을 입력으로 포함한다. dev/start/E2E는 cache하지 않는다.

## FSD

Next `app`는 route adapter다. 실제 화면은 `src/layers/_pages`, 전역 Query는 `_app/query`, 공유 제품 셸은 widgets, 기술 연동은 shared에 둔다. feature/entity는 실제 필요할 때 생성한다. slice는 public index로 접근하며 lower layer만 import한다. App/Shared segment 간 참조는 공식 예외다.

`shared/api/index.ts`는 browser factory만 공개하고 `index.server.ts`는 server helpers만 공개한다. 서버 구현은 `server-only`를 선언한다. 클라이언트 entry에서 서버 entry를 재수출하지 않는다. shared/api는 기술 연동만 담당하며 향후 task/routine 비즈니스 로직은 entities/features에 둔다.

Steiger 0.9.0/FSD plugin 0.8.2로 forbidden-imports/public API 등을 검사한다. `_app`/`_pages`를 의미상 지원하지만 spelling heuristic이 오탐하므로 `typo-in-layer-name`만 비활성화한다. ESLint import/no-cycle과 ui→apps/Next 금지로 보완한다. 비정상 fixture로 실제 검출 범위를 확인한다. 도구가 모든 아키텍처 의미를 증명하는 것은 아니다.

## 서버/클라이언트와 인증 경계

페이지·셸은 Server Components다. QueryProvider만 브라우저 context를 위해 client로 둔다. 브라우저 원격 목록이 생길 때 Query key·invalidate와 캐시 소유권을 기능에서 정한다. 초기 화면에 가짜 fetch는 없다.

환경 변수가 모두 없으면 공개 화면이 동작하고, 부분 설정·부적절한 URL·publishable이 아닌 key는 거부한다. 신규 Supabase publishable key만 지원한다. 로컬 테스트용 loopback HTTP 이외에는 HTTPS origin을 요구한다. key/세션값은 로그에 출력하지 않는다.

Proxy는 getClaims를 호출해 갱신을 끝낸 뒤 응답을 만든다. request cookie, response cookie options, SDK가 제공하는 캐시 헤더를 모두 보존한다. 설정된 인증 응답은 private/no-store다. 이것은 접근 제어가 아니며 모든 보호 페이지/Action/Handler가 requireUser와 해당 데이터 소유권을 검사해야 한다.

requireUser는 검증된 claims의 sub만 반환한다. user_metadata나 클라이언트 ID는 권한 근거가 아니다. RSC factory는 요청별 read-only cookie adapter를 사용한다. 로그인·로그아웃 Action의 writable adapter, redirect 검증, 보호 route 및 동적/no-store 경로는 feature/auth에서 추가한다. 인증 페이지에 ISR이나 공유 캐시를 적용하지 않는다.

## UI

shadcn Button을 packages/ui에 두고 local cn 및 Radix Slot만 사용한다. new-york 구성·공통 CSS 변수·공유 components.json aliases를 제공한다. 밝은 회색/청록색 기본 테마와 확장용 dark 변수를 둔다. 테마 전환 기능은 없다. 시스템 폰트를 사용해 빌드 중 외부 폰트 다운로드를 피한다.

## 검증과 CI

Vitest: 설정·검증된 subject·세션 cookie/cache 경계. Playwright: 외부 서비스 없는 production 시작 화면/404·desktop/390px·키보드. 일반 GitHub CI는 install/typecheck/lint/test/build를 검증한다. E2E는 수동 또는 관련 코드 PR에서만 실행한다. Actions commit은 upstream tag 해석 결과로 고정한다. private Harness와 Supabase secret은 앱 CI에 필요 없다.

Harness 공통 파일은 immutable이며 프로젝트 override에서 명시적으로 로딩한다. 전체 코드 리뷰는 common review 정책과 실제 연결 경로를 기준으로 수행한다. migration과 회복 전략은 DATA_MODEL 및 ADR에 있다.
