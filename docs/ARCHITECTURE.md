# Architecture

## Windows 데스크톱 앱

`apps/desktop`은 React와 Vite로 화면을 번들링하고 Electron으로 실행한다. 렌더러에는 Node 접근 권한을 부여하지 않는다. Preload의 제한된 IPC를 통해 메인 프로세스에서만 값을 검증하고 사용자별 SQLite에 저장한다. 저장은 스냅샷 하나를 원자적으로 교체하며 백업 파일에 형식 버전을 기록한다.

`apps/desktop/src/model.ts`의 날짜, 루틴 일정과 달성률 계산은 TypeScript로 작성했고 Electron·DOM·SQLite에 의존하지 않는다. 추후 모바일 앱에서 실행 환경에 맞는 저장 계층을 연결하고 모델을 공유할 수 있다. 기기 간 동기화에는 별도의 데이터 및 충돌 처리 설계가 필요하다.

## 기존 웹 프로젝트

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
