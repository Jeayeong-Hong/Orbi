# Bootstrap verification

> 아래 bootstrap 기록은 당시 결과다. 2026-11-04 feature/auth 후속 구현 및
> 현재 PC 검증은 [작업 기록](work/2026-11-04-auth.md)을 따른다. 인증 코드와
> profiles migration/RLS/pgTAP 및 별도 live Auth Playwright가 추가됐다.
> lint/typecheck/test(43개)/build와 기본 Playwright(12개)가 통과했다.
> 이후 [격리 CI 41795080227](https://github.com/Jeayeong-Hong/Orbi/actions/runs/41795080227)에서
> 실제 DB pgTAP 41개와 이메일 확인·로그인·프로필·만료 갱신·로그아웃
> Playwright 2개도 통과했다. 원격 연결/배포 현황과 Windows 재부팅 필요 상태는
> [배포 기록](work/2026-11-04-auth-deploy.md)을 따른다.
> 무료 기본 확인메일 PKCE 전환 후 [최종 CI 41798233436](https://github.com/Jeayeong-Hong/Orbi/actions/runs/41798233436)도
> 실제 DB 41개/인증 2개를 통과했다. [후속 인계](work/2026-11-04-auth-handoff.md).

검증일: 2026-11-03~04, Windows / Node 22.19.0 / pnpm 11.28.10. 현재 범위는 로컬 bootstrap이다. GitHub 생성·push와 원격 CI는 최종 승인 전이며 Supabase 원격 리소스는 변경하지 않았다.

## 실제 결과

| 검사 | 실행/관찰 결과 |
| --- | --- |
| 의존성 설치 | `corepack pnpm install --ignore-scripts` 및 최종 `install --frozen-lockfile` exit 0 |
| 새 설치 재현 | `.local/install-check`에 manifest/lock만 복사해 frozen install: 444개 package 설치, root postinstall 성공, project-local pnpm.cmd 생성. 기존 node_modules를 삭제하지 않음 |
| dependency lifecycle 검토 | 설치된 고유 package metadata 442개 검사, preinstall/install/postinstall 선언 0개. root의 로컬 Corepack shim 생성만 직접 검토·실행 |
| lint | 루트 Turbo로 web/ui ESLint와 Steiger 통과. 알려진 alias spelling heuristic 외 dependency/public API 규칙 유지 |
| typecheck | ui `tsc --noEmit`, web `next typegen` + `tsc --noEmit` 모두 통과 |
| 단위 테스트 | 3 files, 20 tests 통과: config 11, requireUser 6, cookie/cache refresh 3 |
| production build | Next 16.4.4 Turbopack 성공. `/`, `/_not-found` 정적 렌더링 및 Proxy 생성. 최종 E2E가 같은 최종 소스의 build cache를 재사용 |
| production E2E | `corepack pnpm test:e2e` 최종 정상 사용자 실행 exit 0, 6 passed: desktop/390px 각각 공개 화면·공유 Button/앵커·키보드 skip/focus·404 |
| 실제 dev 화면 | root `dev`로 127.0.0.1:3000 시작. desktop 1440px/390px HTTP 200, pageerror 0, 가로 overflow 없음. 캡처 후 직접 시각 검토 |
| FSD/패키지 부정 검사 | 역방향, 동일 layer cross-slice, public API 우회, import cycle, UI→앱 import가 각각 의도한 lint rule로 실패 |
| server-only 부정 검사 | client route에서 server entry import 시 실제 Next build가 server-only 경계 오류로 실패. fixture 제거 후 정상 build 재확인 |
| CI 정적 검사 | 두 workflow YAML parse, contents:read, 모든 외부 action full commit SHA 확인. 원격 실행 검증은 아직 아님 |
| 민감 정보 | Git 포함 후보 파일에 credential/key 및 민감 파일명 패턴 검사. 알려진 키 패턴 발견 없음. placeholder와 테스트용 문자열만 사용. 휴리스틱의 한계가 있음 |
| Harness | 정상 사용자 `doctor --json`: exit 0, healthy true, payload 8개 해시 정상. 생성되는 파일은 lock 포함 9개. Harness 원본 checkout clean 유지 |
| Codex instruction trace | 새 ephemeral/read-only 세션에서 Orbi override를 초기 지침과 대조하고 common AGENTS/workflow/review를 읽어 규칙을 보고함. 구현·에이전트 위임 없음 |

스크린샷 및 부정 검사 상세 로그는 커밋하지 않는 `.local/orbi-desktop.png`, `.local/orbi-mobile.png`, `.local/*boundary*.log` 등에 있다. 일회성 검증 fixture/임시 설치는 제품 코드가 아니다.

## Harness 경고와 검증 한계

예상 warning 4종:

- skills: config-only라 외부 optional skills를 Harness가 관리하지 않음.
- global-skills: 기존 전역 항목 31개가 적용될 수 있으며 using-superpowers도 존재. 이를 삭제하거나 중복 설치하지 않음.
- override: 승인된 Orbi-specific 루트 override 사용. 해당 파일은 common policy 읽기를 명시함.
- application: doctor가 monorepo root manifest만 확인. 실제 Next/Supabase/Tailwind/Query/test 의존성은 apps/web에 있고 package build/typecheck로 별도 검증.

Windows 샌드박스의 Codex 검색/로그인 결과는 일반 사용자 환경과 달랐다. 정상 사용자에서는 Codex CLI 0.166.0과 ChatGPT 로그인이 확인되었다. 초기 sandbox E2E의 assertion은 통과했지만 서버 프로세스 정리가 지연되어 중단했으며, 이를 전체 성공으로 계산하지 않았다. 소유 프로세스를 확인해 정리한 뒤 일반 사용자 환경에서 전체 exit 0을 확인했다. 최종 UI 수정 후 한 번의 포트 점유 실패도 서버 정리 후 재검증했다.

pnpm이 deprecated로 표시한 ESLint 9는 현재 eslint-plugin-react의 peer 범위를 지키기 위한 고정 선택이다. 다음 도구 업그레이드 때 peer 지원 범위를 함께 확인한다. Playwright의 NO_COLOR/FORCE_COLOR warning은 테스트 실패가 아니다.

## 코드 리뷰

Harness review 정책과 React best-practices 체크리스트로 서버/클라이언트 entry, 요청별 client, 캐시 헤더, subject 검증, 타입, imports/exports, UI 의미·focus, package scripts 및 CI의 신뢰 경계를 검토했다. 발견한 연결·tooling 문제는 구현 로그에 기록하고 수정했다. 시각 검토에서 제목의 한 글자 줄바꿈을 수정하고 재캡처했다.

CI에서 PR 제목은 shell에 보간하지 않고 env로 전달하며, Node setup을 pnpm 설치보다 먼저 배치해 pnpm 11의 Node 버전을 보장한다. actions는 upstream tag에서 해석한 commit으로 고정했다. 일반 CI는 private Harness/Supabase credentials가 필요 없다.

CodeRabbit 정상 사용자 인증 확인은 `authenticated: false`. 자동 로그인·외부 코드 전송·리뷰 실행을 하지 않았다. 위 native review는 CodeRabbit 또는 독립 외부 리뷰의 통과를 의미하지 않는다.

## 이번에 검증하지 않은 것

실제 회원가입/로그인/로그아웃·원격 세션 갱신·보호 라우트·데이터 CRUD·RLS·DB migration·recurrence 계산·배포·실기기·원격 GitHub Actions 실행. 단위 테스트의 SDK mock과 doctor의 정적 검사는 이를 증명하지 않는다. 다음 개발 브랜치는 `feature/auth`다.
