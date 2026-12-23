# Orbi

Orbi는 오늘 할 일과 루틴을 기록하고, 주간 회고와 월간·연간 달성 기록을 확인하는 개인용 데스크톱 앱입니다.

## Windows 앱

[GitHub Releases](https://github.com/Jeayeong-Hong/Orbi/releases)에서 Windows x64 설치 파일을 받을 수 있습니다. `Orbi-Setup-<버전>-x64.exe`를 실행해 설치하세요. 기존 ZIP으로 쓰던 기록은 같은 Windows 계정으로 설치형을 실행하면 이어서 사용할 수 있습니다. 설치 후 새 버전은 앱의 업데이트 메뉴에서 확인할 수 있습니다.

Node.js 22.19.0과 Corepack을 준비한 뒤 다음 명령을 실행합니다.

```powershell
corepack.cmd pnpm install --frozen-lockfile
corepack.cmd pnpm --filter @orbi/desktop package:win
```

빌드가 출력한 `.local/desktop/Orbi-win-x64-*/Orbi.exe`를 실행합니다. 다른 곳으로 옮길 때는 실행 파일이 들어 있는 폴더 전체를 복사하세요. 별도 패키징 없이 개발 결과를 실행하려면 `corepack.cmd pnpm --filter @orbi/desktop build`와 `corepack.cmd pnpm --filter @orbi/desktop start:desktop`를 순서대로 실행합니다.

### 데스크톱 사용법

주간 날짜 선택이나 달성 기록의 월간 달력에서 미래 날짜를 눌러 할 일을 미리 등록할 수 있습니다. 예정일이 되면 완료 표시가 가능하고 달성 기록 집계에 포함됩니다. **오늘** 메뉴를 누르면 현재 날짜로 돌아옵니다.

할 일의 연필 버튼에서 계획일을 옮기거나 마감일을 설정할 수 있습니다. 완료한 할 일의 계획일은 기록 보존을 위해 고정됩니다. **미완료**에서 남은 할 일을 모아보고 마감이 지난 항목이나 미래 계획을 골라볼 수 있습니다. 같은 날의 할 일은 손잡이를 드래그하거나 손잡이에 초점을 두고 위·아래 방향키를 눌러 정렬합니다. 고정한 항목은 목록 상단에서 따로 정렬됩니다.

새 할 일과 메모는 날짜별로, 회고는 주별로 초안을 자동 저장합니다. 제출하면 해당 초안이 지워집니다. 기존 할 일과 메모는 연필 버튼으로 수정하고, 편집창에서 Enter로 저장하거나 Esc로 취소합니다. 할 일·메모 삭제와 루틴 종료는 하단 알림에서 마지막 한 건을 되돌릴 수 있습니다. 알림을 닫거나 앱을 종료하면 실행 취소가 끝납니다.

루틴의 이름과 반복 요일은 연필 버튼에서 바꿀 수 있습니다. 새 규칙의 적용일은 편집 창에 표시되며, 기존 예정일과 완료 기록은 유지됩니다. 종료한 루틴은 목록 아래 **종료한 루틴**에서 다시 시작할 수 있습니다.

**주간 회고**에서 해당 주의 할 일·루틴 완료 건수를 확인할 수 있습니다. 다음 주에 할 일을 한 줄에 하나씩 적고 회고를 저장하면, **다음 주 계획 등록**에서 각 행동을 원하는 날짜에 추가할 수 있습니다. 다음 주 회고에서는 **지난 회고에서 등록**에 각 행동의 완료 여부가 표시됩니다.

**달성 기록**에서 월간·연간 보기를 바꾸면 루틴별 예정 횟수, 완료 횟수, 달성률도 함께 바뀝니다. 월간 달력의 화살표로 이전·다음 달을 열 수 있습니다. 이름이나 요일을 수정하거나 재시작한 루틴은 같은 루틴으로 집계됩니다.

앱은 기록을 Windows 사용자별 `%APPDATA%/Orbi/planner.sqlite`에 저장합니다. 상단 오른쪽의 **설정**에서 백업 내보내기, 백업 복원, 앱 업데이트를 열 수 있습니다. 기록을 읽을 수 없을 때는 복구 화면에서 백업 복원을 바로 사용할 수 있습니다.

- `%APPDATA%/Orbi/backups`에 하루 첫 변경 전 기록을 최대 7일분 보관합니다. 기록이 비어 있으면 첫 저장 결과를 보관합니다. 자동 백업 실패 시 기록은 그대로 저장되며, 앱을 닫기 전 다음 저장에서 백업을 재시도합니다.
- 복원은 기존 기록을 교체합니다. 읽을 수 있는 기존 기록은 복원 전에 별도로 최대 3개까지 보관하며, 이 백업에 실패하면 복원을 중단합니다. 초안은 JSON에 포함되지 않으며 복원 시 삭제됩니다.
- 자동 백업은 같은 기기의 일반 JSON 파일입니다. 기기 고장에 대비하려면 수동 백업을 별도 저장 장치에도 보관하세요.

## 기존 웹 프로젝트 실행

Node.js **22.19.0**, Git이 필요합니다. pnpm은 packageManager의 **11.28.10**으로 고정합니다. Corepack이 포함된 Node 설치에서는 전역 pnpm 설치 없이 시작할 수 있습니다.

```powershell
corepack pnpm install --frozen-lockfile
corepack pnpm dev
```

http://127.0.0.1:3000 에서 확인합니다. root postinstall은 `node_modules/.bin`에만 Corepack pnpm 런처를 만들어 Turbo가 pnpm을 찾도록 합니다. 전역 PATH나 전역 Codex/Git 설정은 변경하지 않습니다. 이미 pnpm이 준비된 환경에서는 아래 명령에서 `corepack`을 생략할 수 있습니다.

```powershell
corepack pnpm lint       # ESLint + FSD 구조/의존성 검사
corepack pnpm typecheck  # Next route typegen + workspace strict 타입 검사
corepack pnpm test       # Vitest, 외부 서비스 없음
corepack pnpm build     # 웹과 데스크톱 프로덕션 빌드
corepack pnpm --filter @orbi/web start  # 빌드 후 웹 프로덕션 서버
corepack pnpm --filter @orbi/web exec playwright install chromium
corepack pnpm run test:e2e --filter=@orbi/web  # Chromium desktop/mobile smoke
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

Windows 버전을 내릴 때는 `develop`에서 `release/<버전>`을 만들고 `main` 대상 PR에서 검증합니다. 병합된 `main` 커밋에 데스크톱 패키지 버전과 일치하는 `v<버전>` 태그를 붙이고, 그 커밋에서 빌드한 압축본과 SHA-256 체크섬을 GitHub Release에 첨부합니다.

- [PRD](docs/PRD.md): MVP와 제외 범위
- [Architecture](docs/ARCHITECTURE.md): 레이어·서버/클라이언트·캐시 경계
- [Data model](docs/DATA_MODEL.md): 사용자 격리와 반복 기록
- [Roadmap](docs/ROADMAP.md): 후속 기능과 브랜치
- [Verification](docs/VERIFICATION.md): 실제 검증 결과와 한계
- [Bootstrap plan](docs/plans/2026-11-03-orbi-bootstrap.md), [ADR](docs/decisions/)

프로젝트 자체 라이선스는 아직 선택하지 않았습니다(`UNLICENSED`, private). 공유 Button의 원본 MIT 고지는 [packages/ui/NOTICE.md](packages/ui/NOTICE.md)에 있습니다.
