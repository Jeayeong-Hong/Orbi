# Orbi Bootstrap Implementation Plan

> **For agentic workers:** Use `executing-plans` to implement this plan task by task after approval. Follow the installed Harness workflow; do not add another workflow bundle or automatically delegate work.

**Goal:** Harness 기반의 실행 가능한 Orbi 초기 개발 환경, pnpm/Turborepo 모노레포, FSD 경계, 품질 검사, private GitHub 저장소와 main/develop을 구축한다.

**Architecture:** Next.js 라우트는 프레임워크 진입점으로만 사용하고 FSD 코드는 `src/layers`에 둔다. 범용 UI만 `@orbi/ui` 패키지로 공유한다. Supabase 클라이언트와 서버 인증 경계는 준비하되 실제 인증 기능과 데이터베이스 적용은 후속 작업이다.

**Tech Stack:** Node.js 22.19.0, pnpm 11.28.10, Turborepo 2.11.10, Next.js 16.4.4, React 19.3.1, TypeScript 6.0.3, Tailwind CSS 4.3.4, Supabase, TanStack Query, ESLint 9, Vitest, Playwright.

**Spec:** 2026-11-03 사용자의 「Orbi — 프로젝트 초기 구축 및 Harness 통합」 요청. Phase 1~3 검토 후 사용자의 “계속해줘”로 로컬 구현을 승인받았다. GitHub 생성·push는 완성 결과 검토 후 별도 최종 승인 대기다. 실제 구조 조정과 증거는 `docs/IMPLEMENTATION_LOG.md`, `docs/VERIFICATION.md`를 따른다.

## Global Constraints

- 로컬 구축을 승인받았다. 원격 생성·push는 최종 결과를 보여준 뒤 별도 승인받는다. 아래 조사 당시 사실과 설치 예정 표는 계획 수립 시점의 기록이다.
- Harness 원본 소스, 전역 스킬, 전역 Git/Codex 설정을 변경하지 않는다. 설치된 공통 스킬을 중복 설치하지 않는다.
- TypeScript strict, 명시적 `any` 금지, trust boundary 입력 검증, 서버 전용 코드의 클라이언트 유입 금지.
- 사용자 데이터는 user_id와 RLS로 격리한다. Service Role/secret key를 앱의 public 환경 변수나 Git에 넣지 않는다.
- 실제 Supabase 프로젝트 생성·연결·DB 변경, 배포, 유료 리소스, release tag, force push, 기존 브랜치 삭제는 승인 범위에 포함하지 않는다.
- 초기 화면과 개발 기반만 구현한다. 로그인/회원가입 및 Dashboard/Calendar/Tasks/Routines CRUD는 후속 feature 브랜치에서 구현한다.
- 비어 있는 슬라이스, packages/config, 상태 관리 프레임워크, ORM, AI 기능, 알림 인프라를 미리 만들지 않는다.

## Review Focus

1. Supabase 환경 변수가 없어도 시작 화면과 build가 정상 동작하며, 인증이 필요한 helper는 설정 누락을 허용하지 않는다.
2. 인증된 응답이나 갱신된 쿠키가 공유 캐시에 들어가지 않으며, 서버가 세션 객체만으로 권한을 허용하지 않는다.
3. FSD 검사 설정이 실제 역방향·동일 레이어 교차 참조·public API 우회를 차단하며, 패키지가 앱 내부를 참조하지 않는다.
4. Harness 공통 파일과 Orbi 규칙을 구분하고 관리 파일을 편집하지 않는다. 알려진 doctor 경고를 성공으로 숨기지 않는다.
5. 기존 Git 커밋과 원격 내용을 보존한다. 저장소 생성 직전에 존재 여부를 재확인하며, 충돌이 있으면 자동 덮어쓰지 않는다.

## 1. 현재 확인된 사실과 증거

| 항목 | 확인 결과 |
| --- | --- |
| 작업 경로 | `C:\Users\hong6\dev\Orbi` |
| 실제 파일 | 최초 확인 당시 `.git`만 존재. 이 계획 문서가 이번 단계의 유일한 프로젝트 산출물이다. |
| Git | 이미 초기화됨. `master`, clean, 원격 없음. 빈 트리 초기 커밋 `ddd2973` 존재. 재초기화·히스토리 재작성 불필요. |
| Git 작성자 | 로컬 유효 설정은 `x-gnoey`, GitHub 사용자 ID 기반 noreply 이메일. 전역 설정을 자동 변경하지 않는다. |
| 도구 | Node `22.19.0`, npm `11.19.1`, Corepack `0.34.0`, Git `2.50.0.windows.1`, gh `2.103.3`, Codex CLI `0.166.0` |
| pnpm | PATH에 없음. 승인 후 Corepack으로 프로젝트 지정 버전을 사용한다. |
| GitHub 인증 | 일반 사용자 환경에서 `Jeayeong-Hong` 로그인 정상. 샌드박스 내 실패 결과와 구분했다. |
| Orbi 원격 | GitHub connector 404 및 인증된 `gh repo view`에서 저장소를 찾지 못함. 생성 전 재확인 필요. |
| Harness 원격 | 접근 가능한 private 저장소, 기본 브랜치 main. |
| Harness 로컬 | `C:\Users\hong6\dev\Harness`, clean, HEAD가 원격 main과 같은 `bfc37366138b547fb2624600f9bcf18957cc667f` |

Harness의 `README.md`, `AGENTS.md`, package.json, CLI, 프리셋, 스킬 카탈로그, init/files/skills/doctor 모듈, workflow/review, 사용·복구 안내, 검증 및 smoke 스크립트를 읽었다. 로컬 Git 검사는 명령 한 번에만 적용되는 `-c safe.directory=...`로 수행했으며 전역 예외를 추가하지 않았다.

## 2. Harness 실행 방식 검토

기준: `personal-codex-harness@0.1.0`, Node `>=22.19.0`, runtime dependency 없음, `private: true`, `UNLICENSED`.

| 질문 | 확인 결과 |
| --- | --- |
| 실행 가능한 bin | `harness: bin/harness.mjs`, Node shebang 있음 |
| 실제 CLI | `bin/harness.mjs` → `lib/cli.mjs`; init, doctor, list, remove 구현, update 미지원 |
| GitHub 패키징 | `npm.cmd pack --dry-run --ignore-scripts --json` 성공. bin/lib/config/core/presets/templates가 포함됨. tarball은 생성하지 않음. |
| init 및 프리셋 | `init`, `nextjs-supabase` 모두 존재 |
| 필수 인자 | `--target` 필수. 사용자가 제시한 npx 명령은 이 인자가 없어 그대로는 실패함. |
| npm 공개 배포 | 저장소는 private 패키지로 설정되어 있고 README는 로컬 Node 실행을 공식 안내함. npm 공개 패키지 설치를 전제하지 않음. |
| npx 실증 범위 | 패키징 구조만 확인. private GitHub 다운로드를 포함한 npx end-to-end는 실행하지 않았으며 성공으로 보고하지 않음. |
| 실제 동작 검증 | 로컬 CLI `--help`, config-only `init ... --dry-run` 성공. 파일 쓰기 및 다운로드 없음. |
| 외부 코드 실행 | init 자체는 외부 설치 스크립트·훅·바이너리를 실행하지 않음. 스킬 선택 시 pinned raw 파일을 다운로드하고 SHA-256 검증함. |
| 덮어쓰기 | 기존 비관리 파일 또는 수정된 관리 파일과 충돌하면 실패. 강제 덮어쓰기 옵션 없음. symlink/junction 경로 쓰기를 거부함. |

**선택: README의 공식 로컬 CLI 방식.** 기존 검증된 checkout을 재사용하고 npx 경로를 추가하지 않는다.

```powershell
# 적용 직전 HEAD와 clean 상태 재확인
git -C C:/Users/hong6/dev/Harness rev-parse HEAD
git -C C:/Users/hong6/dev/Harness status --short

node C:/Users/hong6/dev/Harness/bin/harness.mjs init --preset nextjs-supabase --target C:/Users/hong6/dev/Orbi --dry-run
# 아래부터 승인 후에만 실행. --yes는 이미 받은 승인을 CLI에 전달한다.
node C:/Users/hong6/dev/Harness/bin/harness.mjs init --preset nextjs-supabase --target C:/Users/hong6/dev/Orbi --yes
node C:/Users/hong6/dev/Harness/bin/harness.mjs doctor --target C:/Users/hong6/dev/Orbi --json
```

### 스킬 선택과 추적

- config-only 적용. `--with-skills --dry-run`은 전역 스킬 3개와 충돌한다는 실제 오류로 중단됨.
- 기존 `systematic-debugging`, `test-driven-development`, `verification-before-completion`을 재사용한다. 해당 SKILL.md의 SHA-256은 Harness 카탈로그의 pinned 파일 해시와 모두 일치했다.
- 세 스킬의 카탈로그 버전은 `7.0.1`, upstream commit은 `2ce8aa15d05bd57213e6f746f953aafb7ded7a8b`. 개별 SKILL.md 일치가 전체 전역 스킬 폴더의 무결성을 증명하는 것은 아니다.
- `supabase-postgres-best-practices@1.1.1`은 현재 전역 경로에 없고 공식 CLI가 개별 스킬만 추가하는 옵션을 제공하지 않는다. 이번에는 설치하지 않고 SQL 구현 단계에서 재검토한다. DB 설계는 공식 Supabase 문서를 따른다.
- React 카탈로그 항목은 라이선스 고지 검토 사유로 disabled. 강제로 활성화하지 않는다. UI 작업에는 현재 사용 가능한 frontend-design 및 React 관련 스킬을 필요한 범위에서 활용한다.
- `docs/harness-integration.json`에 Harness 저장소·commit·version, config-only 선택, 실제 재사용 스킬 경로/출처/해시와 검증 범위를 기록한다. `.harness/config.json`에 스킬을 설치한 것처럼 기록하지 않는다.
- workflow의 범위 확인 → 계획 → 작은 구현 → 연결 경로 리뷰 → 실제 검증 순서를 각 작업에 적용한다. 오류 시 원인 조사, 동작 변경 시 의미 있는 테스트, 완료 전 실제 결과 확인을 수행한다.

### 관리 파일과 Orbi 전용 규칙의 충돌 해결안

v0.1.0은 루트 `AGENTS.md` 전체를 관리하며 프로젝트 섹션 확장 API가 없다. 여기에 내용을 추가하면 doctor integrity error가 된다. lock 해시를 편집해서 이 상태를 숨기지 않는다.

**제안:** `AGENTS.md`는 공통 원본 그대로 유지하고, 루트 `AGENTS.override.md`에 Orbi 설명·FSD·Monorepo·Gitflow·검증 기준을 작성한다. 첫 지침은 반드시 `AGENTS.md`와 `docs/harness/workflow.md`, `docs/harness/review.md`를 읽고 준수하도록 한다. 공통 규칙을 복제하지 않는다.

Codex는 같은 디렉터리에서 override를 우선하므로 이 명시적 공통 파일 읽기가 필요하다. 이는 루트 AGENTS.md에 전용 규칙을 직접 추가한다는 요청에 대한 **승인 대상 호환성 조정**이다. Harness 소스를 수정하지 않으면서 전역 설정 변경 없이 루트 범위의 Orbi 규칙을 적용할 수 있다. 적용 후 새 Codex 세션에서 실제 지침 출처를 확인한다.

예상 doctor 경고: 의도한 override, config-only 선택 스킬 미설치, 기존 전역 스킬, monorepo 루트에 앱 의존성이 없다는 경고. doctor는 루트 package.json만 검사하므로 앱 패키지 의존성을 별도 확인한다. 경고를 없애려고 앱 의존성을 루트에 중복 설치하지 않는다. integrity/config/tool error는 허용하지 않는다.

### Harness가 생성하는 정확한 파일

dry-run의 8개 계획 파일과 적용 시 lock 1개, 총 9개:

```text
AGENTS.md
docs/harness/workflow.md
docs/harness/review.md
docs/harness/templates/PRD.md
docs/harness/templates/ARCHITECTURE.md
docs/harness/templates/TASK.md
.harness/.gitignore
.harness/config.json
.harness/lock.json
```

`.harness/transaction.json`은 적용 중 임시 저널이며 성공 시 제거된다. 이번 선택에서는 `.agents/skills`를 생성하지 않는다. Harness는 앱 소스·package.json·CI·에디터 설정을 생성하지 않는다.

## 3. 호환 버전 결정

2026-11-03 npm 공식 registry metadata의 버전·engines·peerDependencies를 조회했다. 다음은 **설치 예정 버전**이며 아직 설치/빌드로 검증한 조합은 아니다.

| 도구 | 선택 버전 | 이유 |
| --- | --- | --- |
| Node | 기존 22.19.0 | Harness 및 아래 도구의 최소 버전 충족. 시스템 런타임 교체 불필요. |
| pnpm | 11.28.10 | 유지되는 안정 11.x의 JS 배포, Node >=22.13. 최신 12.x의 native 설치 절차를 이번에 추가하지 않음. |
| Turbo | 2.11.10 | 안정 latest |
| Next / eslint-config-next | 16.4.4 | 버전 일치 |
| React / react-dom | 19.3.1 | Next 및 Query peer 범위 충족 |
| TypeScript | 6.0.3 | latest 7.0.2는 typescript-eslint 8.72.1의 `<6.1.0` 범위 밖 |
| ESLint | 9.39.5 | latest 10.14.0은 eslint-plugin-react 7.37.5 peer 범위 밖 |
| Tailwind / PostCSS adapter | 4.3.4 | 버전 일치 |
| shadcn CLI | 4.23.0 | 생성 도구로만 버전 지정 사용, 앱 런타임 의존성으로 추가하지 않음 |
| TanStack Query | 5.105.3 | React 19 지원 |
| supabase-js / ssr | 2.118.0 / 0.12.7 | ssr의 supabase-js ^2.114.0 요구 충족 |
| Vitest / Vite | 5.1.0 / 8.3.5 | Node 22.19.0 및 Vitest의 Vite ^8 peer 범위 충족 |
| Playwright | 1.64.1 | Node >=20 |
| Steiger / FSD plugin | 0.9.0 / 0.8.2 | FSD 전용 분석. beta 도구이므로 고정하고 검출 범위를 확인 |

직접 의존성은 정확한 버전, pnpm-lock.yaml을 커밋하고 CI는 frozen lockfile을 사용한다. React/Node 타입 패키지와 PostCSS, 실제 Button 구현에 필요한 작은 UI 의존성만 해당 호환 범위에서 설치한다.

Zustand, Zod, React Hook Form은 직접 추가하지 않는다. 현재는 전역 클라이언트 상태·복잡한 폼·공유 검증 스키마가 없기 때문이다. 도구의 전이 의존성에 Zod가 포함될 수 있으며 이는 제품에서 Zod를 채택했다는 뜻이 아니다. 환경 설정은 URL과 필수 문자열 검사로 충분하다.

## 4. 최종 구조 및 import 규칙

초기 구현에서 실제 파일이 필요한 디렉터리만 생성한다. 아래 트리의 config 파일은 기능을 가진 실제 설정이며 빈 placeholder가 아니다.

```text
Orbi/
├── apps/web/
│   ├── app/{layout.tsx,page.tsx,not-found.tsx}
│   ├── proxy.ts
│   ├── src/layers/
│   │   ├── _app/{providers/,styles/}
│   │   ├── _pages/start/{ui/,index.ts}
│   │   ├── widgets/app-shell/{ui/,index.ts}
│   │   └── shared/{api/supabase/,config/}
│   ├── tests/{unit/,e2e/}
│   ├── .env.example
│   ├── components.json
│   ├── next.config.ts
│   ├── postcss.config.mjs
│   ├── tsconfig.json
│   ├── vitest.config.ts
│   ├── playwright.config.ts
│   ├── steiger.config.mjs
│   └── package.json
├── packages/ui/
│   ├── src/{components/button.tsx,lib/utils.ts,styles/globals.css}
│   ├── components.json
│   ├── tsconfig.json
│   └── package.json
├── docs/
│   ├── plans/2026-11-03-orbi-bootstrap.md
│   ├── decisions/{0001-monorepo-fsd.md,0002-supabase-auth.md,0003-routine-history.md,0004-harness-integration.md}
│   ├── harness/                         # Harness 관리 원본
│   ├── harness-integration.json         # Orbi의 출처·재사용 증거
│   ├── {PRD.md,ARCHITECTURE.md,ROADMAP.md,DATA_MODEL.md,VERIFICATION.md}
├── .github/{workflows/ci.yml,workflows/e2e.yml,pull_request_template.md}
├── .harness/{.gitignore,config.json,lock.json}
├── {AGENTS.md,AGENTS.override.md,README.md}
├── {package.json,pnpm-workspace.yaml,pnpm-lock.yaml,turbo.json}
├── {eslint.config.mjs,tsconfig.base.json,.gitignore,.editorconfig,.gitattributes,.node-version}
```

FSD 공식 Next.js 가이드에 맞춰 논리 App/Pages를 `_app`/`_pages`로 이름 짓는다. `app/`는 라우팅·메타데이터·layout 연결만 담당한다. `src/layers` 하위 배치는 사용자의 참고 구조를 유지하는 프로젝트 선택이다. `src/app`, `src/pages`는 만들지 않는다.

- 의존성: `_app → _pages → widgets → features → entities → shared`. 중간 레이어를 건너 낮은 레이어로 접근할 수 있다. features/entities는 실제 구현 때 추가한다.
- 같은 레이어의 다른 slice 참조 금지. App/Shared는 slice 없는 segment 구조라는 공식 예외를 따른다.
- slice 외부는 `index.ts` public API만 사용. 서버 전용 공개 항목은 `index.server.ts` 또는 명시적 server entry로 분리하고 `server-only` 표시. 클라이언트 index에서 재수출하지 않는다.
- 앱 내부 alias는 `@/layers/...`, slice 내부는 상대 경로. UI package 내부 alias는 `#...`; 앱에서는 `@orbi/ui/components/button`, `@orbi/ui/lib/utils`, `@orbi/ui/globals.css`로 접근한다.
- `@orbi/ui`는 앱을 참조하지 않으며 제품 도메인·인증·Next 라우터를 포함하지 않는다. `workspace:*` 의존성과 제한된 public exports를 사용한다. Next가 TS 소스를 transpile한다.
- shadcn은 web/ui 각각 components.json으로 경로와 CSS를 지정한다. 범용 Button과 토큰만 추가한다. 제품 블록을 무분별하게 ui 패키지에 생성하지 않는다.
- Steiger로 FSD 레이어와 public API 규칙 검사. ESLint의 기존 import 플러그인 및 resolver로 순환 참조·패키지 경계 검사. 추가 범용 경계 라이브러리를 중복 설치하지 않는다.
- tsconfig.base.json은 두 workspace가 실제 공유하므로 루트에 둔다. packages/config로 패키징하지 않는다.

Server Components가 기본이다. Query provider와 모바일 메뉴처럼 브라우저 상호작용이 필요한 작은 컴포넌트만 client 경계를 갖는다. 서버 데이터는 RSC에서 가져오고, 향후 상호작용형 목록만 Query가 소유한다. 캐시·invalidate 소유권은 기능별로 결정한다. 시작 화면을 Query 요청으로 감싸거나 가짜 API를 만들지 않는다.

## 5. Supabase 준비 범위 및 데이터 모델

환경 변수는 `apps/web/.env.local`, 예시는 `apps/web/.env.example`:

```dotenv
NEXT_PUBLIC_SUPABASE_URL=
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=
```

`shared/config`는 설정 없음과 잘못된 설정을 구분한다. 클라이언트 factory는 필요할 때 생성하고 서버 factory는 요청마다 cookie adapter를 연결한다. 서버 helper `requireUser()`는 검증된 getClaims의 subject를 반환하며 설정 없음·미인증은 거부한다. `getSession()` 반환값만으로 권한을 허용하지 않는다.

`proxy.ts`는 설정이 있을 때 세션 쿠키 갱신 경로를 연결한다. 공개 시작 화면은 설정 없이 동작한다. 이 경로를 나중에 보호 페이지에서 인증 우회로 사용하지 않는다. 인증 보호는 서버 페이지·Action/Handler·데이터 접근 지점에서 다시 확인한다. 쿠키 갱신 응답 헤더를 보존하며 인증 응답은 private/no-store, ISR/공유 캐시에서 제외한다.

이번에는 실제 회원가입·로그인 화면, OAuth callback, 보호된 Dashboard, DB CRUD, 세션 유지 성공을 구현·주장하지 않는다. 기능은 `feature/auth`에서 실제 Supabase 설정 후 검증한다.

### 문서화할 MVP 테이블

| 테이블 | 핵심 필드 및 제약 |
| --- | --- |
| profiles | user_id PK → auth.users, display_name, IANA timezone |
| events | id, user_id, title, starts_at/ends_at timestamptz, timezone; all-day는 local start_date/end_date로 별도 표현, 종료는 exclusive |
| tasks | id, user_id, title, due_date, priority, completed_at, timestamps |
| routines | id, user_id, title, archived_at, timestamps |
| recurrence_rules | id, user_id, routine_id, interval_weeks >=1, ISO weekdays 1..7, anchor_date, timezone, effective_from/effective_until |
| routine_completions | id, user_id, routine_id, rule_id, local_date, completed_at nullable; UNIQUE(routine_id, local_date) |

routine은 반복 대상의 정체성, recurrence_rules는 유효 기간을 가진 반복 규칙 버전이다. 소유자와 부모 관계는 composite FK/unique 제약으로 일치시켜 다른 사용자 부모 ID를 연결하지 못하게 한다. 실제 SQL 설계와 검증은 DB feature에서 수행한다.

반복 인스턴스 선생성은 cron·누락 복구·미래 인스턴스 재생성을 필요로 한다. **MVP는 조회 범위 내 날짜를 규칙에서 계산하고 완료/해제 시 날짜별 기록만 저장한다.** 주기는 anchor가 포함된 ISO 월요일 주를 기준으로 계산한다. IANA timezone의 local_date를 쓰고, UTC 하루를 24시간으로 더해서 날짜를 계산하지 않는다.

규칙 변경은 기존 버전의 effective_until을 닫고 새 버전을 추가한다. 과거 completion은 기존 rule_id를 보존하며 덮어쓰거나 cascade 삭제하지 않는다. 루틴 삭제는 archive로 처리한다. 이로써 기록이 없는 과거 날짜도 당시 규칙으로 재구성한다. 같은 routine/date의 완료 중복은 unique로 막으며 완료 해제는 같은 기록의 completed_at을 비운다. 연속 수행 횟수는 나중에 계산한다. 월말·연말·윤년·DST·주간격·과거 날짜는 기능 구현 때 테스트한다.

모든 노출 테이블에 RLS. SELECT/DELETE USING과 INSERT/UPDATE WITH CHECK를 각각 검토하고 `(select auth.uid()) = user_id`로 소유권을 제한한다. user_id는 서버에서 검증된 사용자로 결정하며 수정으로 소유권을 바꿀 수 없게 한다. 소유자 필터와 주요 날짜 조회에 맞춘 인덱스, FK 인덱스를 SQL 단계에서 검토한다.

마이그레이션은 추후 `supabase/migrations`의 버전 SQL → 격리된 로컬 DB reset/pgTAP 소유자·타인·익명 테스트 → 검토 → 명시 승인 후 원격 적용 순서다. 이번에는 마이그레이션 전략과 모델 문서만 만든다. Supabase CLI/Docker/원격 프로젝트/DB 연결은 요구하지 않는다.

## 6. 승인 후 실행 작업

### Task 1 — Harness 적용과 프로젝트 규칙 연결

**Files:** 위 Harness 관리 9개 파일; 추가 `AGENTS.override.md`, `docs/harness-integration.json`, ADR 0004.

**Interfaces:** 관리 파일은 immutable. override는 공통 파일 읽기와 Orbi 전용 규칙을 제공한다. integration 기록은 실제 설치와 전역 재사용을 구분한다.

- [x] Harness checkout의 SHA/clean 상태와 Orbi 충돌 여부를 재확인하고 공식 dry-run을 실행한다.
- [x] config-only init을 적용한다. 외부 스킬 다운로드·전역 설정 수정 없음.
- [x] 전용 override와 출처 증거를 작성한다. 새 Codex 세션에서 Harness/Orbi 규칙을 모두 읽는지 확인한다.
- [x] doctor --json에서 integrity/config/tools 정상 확인, 예상 경고와 한계를 문서에 기록한다.

### Task 2 — Workspace와 실제 렌더링 가능한 앱 기반

**Files:** 루트 workspace/Turbo/TS/ESLint 설정, apps/web manifest/config/app/src, packages/ui manifest/config/src, components.json 두 개.

**Interfaces:** workspace 이름 `@orbi/web`, `@orbi/ui`; ui Button과 globals.css를 web이 실제 사용한다. `_pages/start`의 `StartPage`, `widgets/app-shell`의 `AppShell`이 각각 public API다.

- [x] 먼저 파일 구조/manifest를 작성한다. create-turbo/shadcn monorepo 전체 생성기를 중복 실행하지 않는다.
- [x] packageManager에 pnpm 11.28.10을 지정하고 Corepack으로 실행한다. `corepack enable` 및 전역 설치는 하지 않는다.
- [x] 설치 전 `--ignore-scripts`로 의존성을 해석·설치하고 lifecycle 스크립트 목록을 확인한다. 필요한 빌드 스크립트만 출처와 동작을 검토한 뒤 allowlist 처리한다. 미검토 스크립트의 실행이 필요하면 해당 작업만 별도 승인받는다.
- [x] 고정 shadcn CLI의 add --dry-run/--view로 Button 소스를 검토하고 최소 의존성에 맞게 수동 적용했다. 실제 CLI 적용 경로의 환경 문제와 조정은 구현 로그에 기록했다.
- [x] 기본 토큰·시맨틱 HTML·반응형 앱 셸·시작 화면·404를 구성한다. 구현하지 않은 기능으로 연결되는 깨진 링크나 가짜 사용자 데이터는 넣지 않는다.
- [x] root `dev/lint/typecheck/test/build`를 Turbo에 연결한다. dev는 persistent/cache false, build는 ^build 및 Next output, env 파일/공개 빌드 변수는 캐시 입력에 반영한다. Typecheck는 Next typegen 후 tsc로 새 checkout에서도 실행 가능하게 한다.
- [x] workspace resolve와 ui→app 금지, typecheck/lint/build를 확인한다. 테스트 없는 ui 패키지에 빈 테스트를 만들지 않는다.

### Task 3 — Supabase 서버/클라이언트 경계 및 FSD 검증

**Files:** `apps/web/src/layers/shared/config/{supabase.ts,index.ts}`, `shared/api/supabase/{client.ts,server.ts,session.ts,require-user.ts,index.ts,index.server.ts}`, `apps/web/proxy.ts`, `.env.example`, `steiger.config.mjs`, unit tests.

**Interfaces:** `getSupabaseConfig(): {url:string;publishableKey:string} | null` — 모두 비어 있으면 null, 일부만 있거나 URL이 잘못되면 명확한 오류. 서버 `requireUser(): Promise<{id:string}>` — 미설정/미인증은 거부한다. 클라이언트 진입점은 server entry를 재수출하지 않는다.

- [x] Vitest로 설정 없음/부분 누락/잘못된 URL/유효 설정과 requireUser의 미인증 거부 테스트를 먼저 작성하고 실패를 확인한다. SDK는 경계에서 mock하며 원격 인증 검증으로 보고하지 않는다.
- [x] 최소 설정 parser 및 SSR cookie adapters, lazy browser factory, 검증된 claims에 기반한 helper를 구현한다.
- [x] 쿠키 갱신 시 request/response cookie 및 SDK가 전달한 cache headers 보존을 테스트한다. 공개 화면의 환경 변수 없음 동작을 유지한다.
- [x] Steiger 권장 규칙을 연결한다. 임시 fixture에서 역방향 import, 동일 레이어 cross-import, public API 우회가 실패하는지 실제 확인한 뒤 fixture를 제거한다. 실제 규칙 위반을 blanket ignore하지 않는다.
- [x] ESLint import/no-cycle 및 ui→app 금지를 확인한다. client가 server-only helper를 import하는 부정 사례가 빌드에서 실패하는지 검증한다.
- [x] unit/typecheck/lint/build를 실행하고 실제 검증 범위를 문서화한다.

### Task 4 — 브라우저 smoke, CI 및 유지보수 문서

**Files:** Vitest/Playwright config, `tests/e2e/start.spec.ts`, `.github` 두 workflows 및 PR template, README, PRD/ARCHITECTURE/ROADMAP/DATA_MODEL/VERIFICATION, ADR 0001~0003.

**Interfaces:** E2E는 외부 서비스 없는 시작 화면을 검증한다. 일반 CI는 private Harness checkout이나 Supabase secret에 의존하지 않는다.

- [x] Playwright로 `/` 제목·랜드마크·공유 Button 렌더링, 모바일 390px overflow, 키보드 focus, 404 상태를 검증한다. 브라우저 binary 다운로드는 승인된 로컬 도구 설치 범위다.
- [x] 일반 CI: push(main/develop), PR(main/develop), read-only contents 권한, Node 고정, pnpm frozen install, typecheck/lint(구조 검사 포함)/test/build, 중복 실행 취소. 액션은 공식 배포의 검증된 commit으로 고정한다.
- [x] E2E workflow는 수동 실행과 main/develop 대상 PR의 관련 소스·lockfile 변경 시 Chromium smoke만 실행하고 실패 trace를 보관한다. 실제 Auth/RLS E2E는 feature/auth 이후 격리 환경으로 별도 구성한다.
- [x] Conventional Commit 형식은 PR 제목을 CI에서 검사하고 squash merge를 권장한다. commit hook/commitlint 패키지는 초기에는 추가하지 않는다.
- [x] 문서는 실제 생성 파일·명령·버전·검증 상태와 맞춘다. Harness 원본 템플릿은 수정하지 않고 실제 프로젝트 문서를 별도로 작성한다.
- [x] 도메인 recurrence 코드는 이번에 만들지 않는다. 단위 테스트를 채우기 위한 미래 기능 구현을 하지 않는다.

### Task 5 — 전체 검증 및 Gitflow/GitHub 연결

**Files:** 기능 파일 추가 없음. 최종 diff/문서/lockfile 점검과 기존 .git의 승인된 브랜치·원격 변경.

- [x] 루트에서 아래 검증 명령을 실행하고 결과를 `docs/VERIFICATION.md`에 기록한다. clean install, 실제 dev HTTP/브라우저, production build를 구분한다.
- [x] 전체 diff/미추적 파일/민감 파일/키 패턴을 검사한다. 미설정 env placeholder만 허용한다. `git diff --check`를 실행한다.
- [x] 연결된 호출 경로·서버/클라이언트 경계·FSD·캐시·설치 스크립트를 코드 리뷰한다. Harness의 review checklist를 사용하고 결과/미검증 사항을 기록한다.
- [ ] 검증된 최종 파일 목록, 커밋 요약, 실제 실행할 원격 명령을 사용자에게 제시하고 GitHub 생성·push의 최종 승인을 받는다. 현재 계획 승인만으로 최종 원격 승인을 대체하지 않는다.
- [x] 기존 master의 초기 커밋을 보존한 채 `git branch -m main`. 이미 main이 있으면 중단·확인한다. `git init`을 다시 실행하지 않는다.
- [ ] main에서 bootstrap 예외로 목적별 커밋: `chore: integrate harness policies`, `chore: bootstrap orbi workspace`, `chore: add quality gates and project docs`. 필요하면 검증 가능한 작업 단위로만 조정한다.
- [ ] 인증된 `gh repo view`를 다시 실행한다. auth/network 오류는 저장소 없음으로 취급하지 않는다. 존재하면 내용·visibility·브랜치를 읽고 자동 생성/덮어쓰기/merge하지 않는다.
- [ ] 부재가 확인되고 승인된 경우 `gh repo create Jeayeong-Hong/Orbi --private --source . --remote origin`을 실행한다. 로컬 main push 후 원격 default branch를 main으로 확인/설정한다.
- [ ] `git push -u origin main`, `git switch -c develop`, `git push -u origin develop`. 최종 작업 브랜치는 develop.
- [ ] 원격 visibility private, default main, 두 브랜치 SHA/upstream, 로컬 상태를 재확인한다. 실제 GitHub Actions 결과를 조회하고 로컬 통과와 구분한다.

## 7. 검증 명령과 통과 기준

아래는 승인 후 구성하고 실행할 명령이며 이번 Phase 1~3에서 실행한 결과가 아니다.

```powershell
corepack pnpm --version
corepack pnpm install --frozen-lockfile
corepack pnpm lint
corepack pnpm typecheck
corepack pnpm test
corepack pnpm build
corepack pnpm test:e2e
corepack pnpm dev
node ../Harness/bin/harness.mjs doctor --target . --json
git diff --check
```

Corepack shim이 준비된 일반 환경에서는 `pnpm dev`, `pnpm lint`, `pnpm typecheck`, `pnpm test`, `pnpm build`, `pnpm test:e2e`도 같은 root scripts를 사용한다. 현재 PATH에 pnpm이 없으므로 초기 진입은 corepack pnpm으로 안내한다.

기본 품질 게이트는 모두 exit 0. 브라우저는 desktop 및 390px, 개발 서버의 실제 응답과 렌더링을 확인한다. doctor는 error 0과 개별 관리 파일 integrity 정상, 예상 경고 목록 공개가 기준이다. Auth 로그인·보호 라우팅·원격 RLS·recurrence 도메인·실기기·배포는 이번 검증에 포함되지 않는다.

## 8. Gitflow와 후속 순서

- main: 검증된 안정 기준. 이번 bootstrap만 직접 커밋 예외.
- develop: 기능 통합, 이후 feature는 develop에서 분기하고 PR로 합친다.
- release/*: 실제 배포 준비 때만 생성해 main/develop 반영.
- hotfix/*: main에서 긴급 수정 후 main/develop 반영.
- force push/기존 브랜치 임의 삭제 없음. 서버 브랜치 보호 규칙은 이번에 임의로 설정하지 않는다.

후속 순서: `feature/auth` → `feature/tasks` → `feature/routines` → `feature/calendar` → `feature/dashboard`. Dashboard는 실제 기능 데이터가 준비된 뒤 조합한다. 최초 인증 기능에서 Supabase 프로젝트·환경 변수·redirect URL·원격 적용 승인을 별도로 다룬다.

## 9. 승인 경계와 현재 단계의 결론

현재 단계에서 수행한 것은 도구·소스·공식 문서·registry 조회, 안전한 help/dry-run, npm packaging dry-run, 그리고 이 계획 문서 작성뿐이다. npm metadata/pack 조회는 사용자 캐시에 접근할 수 있으나 앱 의존성 설치나 외부 lifecycle 실행은 하지 않았다.

**다음 승인 요청 범위:** Harness config-only 적용, AGENTS.override 호환성 조정, 위 로컬 workspace/UI/SSR 준비/품질/문서 구축, 검토된 패키지와 Playwright browser 다운로드, 로컬 검증. 외부 스크립트는 검토한 필요한 것만 실행하고 새로운 위험이 발견되면 해당 작업을 따로 확인한다.

**완성 결과 확인 후 별도 최종 승인:** private GitHub Orbi 생성, origin 연결, main/develop push와 default branch 확인. Supabase 원격 변경·배포·전역 설정 변경은 두 승인 범위 모두에서 제외한다.

## 10. 주요 근거

- [Harness README (검토한 commit)](https://github.com/Jeayeong-Hong/Harness/blob/bfc37366138b547fb2624600f9bcf18957cc667f/README.md)
- [Harness init 구현](https://github.com/Jeayeong-Hong/Harness/blob/bfc37366138b547fb2624600f9bcf18957cc667f/lib/init.mjs)
- [Harness skills catalog](https://github.com/Jeayeong-Hong/Harness/blob/bfc37366138b547fb2624600f9bcf18957cc667f/config/skills.json)
- [Next.js installation](https://nextjs.org/docs/app/getting-started/installation)
- [FSD Next.js 연동](https://feature-sliced.design/docs/guides/tech/with-nextjs)
- [FSD layers 및 import 규칙](https://feature-sliced.design/docs/reference/layers)
- [Steiger 공식 저장소](https://github.com/feature-sliced/steiger)
- [shadcn monorepo](https://ui.shadcn.com/docs/monorepo)
- [Supabase SSR clients](https://supabase.com/docs/guides/auth/server-side/creating-a-client)
- [Supabase SSR caching](https://supabase.com/docs/guides/auth/server-side/advanced-guide)
- [Supabase RLS](https://supabase.com/docs/guides/database/postgres/row-level-security)
- [Turborepo configuration](https://turborepo.dev/docs/reference/configuration)
- [pnpm installation](https://pnpm.io/installation/)
- [Codex AGENTS discovery — OpenAI 공식 문서](https://learn.chatgpt.com/docs/agent-configuration/agents-md)
- 버전 근거: npm registry의 각 package `/latest` 및 `/` metadata. 특히 `typescript-eslint@8.72.1`, `eslint-plugin-react@7.37.5`의 peer 범위로 TypeScript/ESLint 선택을 조정했다.
