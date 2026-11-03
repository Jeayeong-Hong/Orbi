# Orbi

일정, 할 일, 루틴을 한곳에서 관리하는 개인 생산성 웹 애플리케이션입니다. 향후 다중 사용자 서비스를 고려하지만 현재는 개발 기반과 공개 시작 화면만 구축합니다. 로그인과 업무 데이터 기능은 후속 개발 범위입니다.

## 빠른 시작

Node.js **22.19.0**, Git이 필요합니다. pnpm은 packageManager의 **11.28.10**으로 고정합니다. Corepack이 포함된 Node 설치에서는 전역 pnpm 설치 없이 시작할 수 있습니다.

```powershell
corepack pnpm install --frozen-lockfile
corepack pnpm dev
```

http://127.0.0.1:3000 에서 확인합니다. root postinstall은 `node_modules/.bin`에만 Corepack pnpm 런처를 만들어 Turbo가 pnpm을 찾도록 합니다. 전역 PATH나 전역 Codex/Git 설정은 변경하지 않습니다. 이미 pnpm이 준비된 환경에서는 아래 명령에서 `corepack`을 생략할 수 있습니다.

```powershell
corepack pnpm lint       # ESLint + FSD 구조/의존성 검사
corepack pnpm typecheck  # Next route typegen + 두 workspace strict 타입 검사
corepack pnpm test       # Vitest, 외부 서비스 없음
corepack pnpm build     # Next 프로덕션 빌드
corepack pnpm start     # 빌드 후 프로덕션 서버
corepack pnpm --filter @orbi/web exec playwright install chromium
corepack pnpm test:e2e   # 빌드 후 Chromium desktop/mobile smoke
```

개발 서버와 E2E는 기본 포트 3000을 사용합니다. E2E 실행 전 기존 개발 서버를 종료하세요. E2E는 기존 서버를 재사용하지 않고 production 서버를 직접 띄웁니다.

## 기술 스택과 구조

Next.js 16.4.4 App Router, React 19.3.1, TypeScript 6.0.3 strict, Tailwind 4.3.4, shadcn/ui Button, TanStack Query 5, Supabase JS 2/SSR, pnpm workspace, Turborepo 2, ESLint 9, Steiger, Vitest 5, Playwright.

```text
apps/web/
  app/                    Next.js 라우팅과 layout 연결
  src/layers/
    _app/query/           앱 전역 Query provider
    _pages/               start, not-found 화면 조합
    widgets/app-shell/    두 화면에서 공유하는 제품 셸
    shared/api/           Supabase browser/server 진입점
    shared/config/        환경 설정 검증
  tests/                  unit, e2e
packages/ui/              범용 Button, cn, 디자인 토큰
docs/                     요구사항·아키텍처·모델·ADR·검증
.harness/                 Harness의 선택 및 관리 파일 해시
.github/                  CI와 PR template
```

`features`와 `entities`는 필요한 실제 기능을 개발할 때 추가합니다. 논리 App/Pages는 `_app`/`_pages`로 구분합니다. 앱 alias는 `@/layers/...`, 패키지는 `@orbi/ui`의 명시적 exports를 사용합니다. `packages/config`는 만들지 않습니다.

## Supabase 설정

공개 시작 화면은 Supabase 없이 실행됩니다. 인증 개발 시 `apps/web/.env.example`을 `apps/web/.env.local`로 복사하고 **publishable** key와 URL을 설정합니다. 둘 중 하나만 있거나 잘못된 값이면 오류로 처리합니다. 값은 커밋하지 마세요.

서버 진입점은 `shared/api/index.server.ts`, browser 진입점은 `shared/api/index.ts`입니다. `requireUser()`는 검증된 claims를 사용합니다. RSC client는 읽기 전용이고 Proxy가 갱신 쿠키와 cache headers를 전달합니다. 로그인/로그아웃 Action의 cookie writer, 보호 라우트, RLS/migration은 아직 구현하지 않았습니다. 실제 프로젝트 생성·연결·DB 적용은 별도 승인 후 진행합니다.

## Harness와 개발 규칙

[Harness](https://github.com/Jeayeong-Hong/Harness)의 `nextjs-supabase`를 config-only로 적용했습니다. 이미 설치된 공통 스킬은 복사하지 않습니다. 공통 정책은 `AGENTS.md`와 `docs/harness/`, Orbi 전용 정책은 `AGENTS.override.md`에 있습니다. override는 공통 파일 읽기를 명시적으로 요구합니다. 관리 파일은 수정하지 않습니다.

기본 checkout 배치는 `../Harness`이며 commit `bfc37366138b547fb2624600f9bcf18957cc667f`를 사용합니다. 다른 머신에서는 접근 권한으로 별도 checkout 후 해당 commit을 확인하세요. Harness 코드나 private 저장소 credential을 Orbi에 복사하지 않습니다. 출처·재사용 범위는 [integration 기록](docs/harness-integration.json)에 있습니다.

```powershell
node ../Harness/bin/harness.mjs doctor --target . --json
# 새 프로젝트에만 적용. 기존 Orbi는 이미 관리되므로 재설치 불필요.
node ../Harness/bin/harness.mjs init --preset nextjs-supabase --target C:/path/to/project --dry-run
```

doctor의 config-only/전역 스킬/의도한 override/monorepo 루트 의존성 경고는 문서화한 제한입니다. 관리 파일 무결성 오류는 허용하지 않습니다. private Harness에 접근할 별도 CI secret을 만들지 않으므로 앱 CI는 Harness checkout에 의존하지 않습니다.

## Gitflow와 문서

`main`은 안정 기준, `develop`은 통합 브랜치입니다. 기능은 `develop`에서 `feature/*`로 분기해 PR로 합칩니다. 실제 배포 준비 때만 release, 긴급 운영 수정 때만 hotfix를 만듭니다. Conventional Commits, PR 제목 검사, squash merge를 권장하며 force push는 금지합니다. Bootstrap은 main 직접 커밋 예외입니다.

- [PRD](docs/PRD.md): MVP와 제외 범위
- [Architecture](docs/ARCHITECTURE.md): 레이어·서버/클라이언트·캐시 경계
- [Data model](docs/DATA_MODEL.md): 사용자 격리와 반복 기록
- [Roadmap](docs/ROADMAP.md): 후속 기능과 브랜치
- [Verification](docs/VERIFICATION.md): 실제 검증 결과와 한계
- [Bootstrap plan](docs/plans/2026-11-03-orbi-bootstrap.md), [ADR](docs/decisions/)

프로젝트 자체 라이선스는 아직 선택하지 않았습니다(`UNLICENSED`, private). 공유 Button의 원본 MIT 고지는 [packages/ui/NOTICE.md](packages/ui/NOTICE.md)에 있습니다.
