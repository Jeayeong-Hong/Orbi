# Auth 연결·push·배포

사용자가 2026-11-04 Docker/Supabase CLI 연결, 변경 push 및 배포를 명시 승인했다.
이 승인은 이전 작업 기록의 원격 변경 금지를 이번 작업 범위에서 대체한다.
대상 저장소: Jeayeong-Hong/Orbi, feature/auth (develop b1d5111 기반).

## 순서와 소유권

관리자: 도구 설치, 로컬 실검증, 원격 Supabase/배포 연결, 커밋과 push,
실제 배포 및 결과 기록. 새 내장 작업자는 읽기 전용 배포 준비 검토만 담당.
현재 모델 ID가 노출되지 않아 CLI 대신 모델 선택을 상속하는 새 컨텍스트 사용.
기존 Gitflow 유지: feature 브랜치의 배포는 Preview. main/develop 임의 merge 없음.
Harness 정책/lock, 기존 사용자 변경, 다른 서비스 프로젝트는 보존한다.

## 발견한 환경

- GitHub CLI는 Jeayeong-Hong 계정 인증됨.
- Vercel connector는 연결됨. 현재 계정의 5개 프로젝트에 Orbi는 없음.
- Supabase connector 및 CLI 인증은 아직 확인되지 않음.
- Docker와 WSL 미설치. 공식 설치 파일 다운로드 및 서명 검증 후 설치 진행.
- CLI는 공식 Supabase 3.0.0 Windows 릴리스와 체크섬 사용.
- 원격 Auth에 로컬 config.toml의 60초 JWT/loopback URL을 적용하지 않는다.
- Supabase UI 접근은 browser host unavailable 및 앱 승인 timeout으로 불가.

## 설치 결과

- 공식 서명 확인: Docker Inc 설치 파일 4.98.0, Microsoft WSL 3.0.3.
  WSL 설치 exit 0. VirtualMachinePlatform 활성화 exit 3010 (재부팅 필요).
  이어서 Docker Desktop per-user 설치 exit 0. Docker CLI 29.9.2 확인.
  Windows 재부팅 전 daemon은 실행되지 않음. 자동 재부팅하지 않음.
- Supabase 3.0.0 공식 zip SHA256 검증 및 workspace devDependency 고정.
  사용자가 CLI 로그인 완료, 프로젝트 목록 조회 성공. 기존 batman 프로젝트는
  다른 서비스이므로 수정하지 않는다. Orbi 전용 프로젝트를 별도 연결한다.
- 공식 Node v22.23.4 zip SHA256 검증, `.local/tools/node/`에서만 사용.
  시스템 Node나 전역 에이전트 설정은 변경하지 않았다.
- Vercel project create는 팀 grant 부족 403. 공식 authorize_team_access 링크로
  사용자 승인을 대기한다. 승인 없이 다른 팀으로 우회하지 않는다.
- 격리 Auth/RLS GitHub workflow 추가. 실제 실행 결과는 push 이후 기록한다.
- 새 워크플로 YAML은 설치된 yaml parser로 구문 검사 통과.
- 새 Node 환경 Harness doctor: Node/Git/integrity 정상(8 files).
  codex PATH 오류 1개, skills/global-skills/override/application 경고 4종.
- Node 22.23.4에서 root lint/typecheck/test(41)/build/test:e2e(12) 모두 exit 0.
- CI 구성은 새 컨텍스트의 읽기 전용 검토를 마쳤다. CLI3 명령 지원 확인,
  기존 의존성 변경 없음, 별도 secret-bearing artifact 업로드 없음.
- 자동 검토는 기존 bat 조직에 새 리소스 생성 요청을 특정 대상 미승인으로
  거부했다. 사용자 후속 지시로 대상 변경: 새 무료 조직 `xgnoey` 안의
  `orbi` 프로젝트. 무료 한도 내 생성만 명시 승인됨. 기존 조직 변경 금지.

## 완료 조건

실제 local Auth/pgTAP, root 품질 검사, secret scan, reviewed Conventional Commit,
feature/auth push 및 Vercel Preview READY/HTTP 검증. 외부 인증 또는 재부팅이
필요해 진행하지 못한 항목은 정확히 기록한다. 원격 Supabase는 대상·권한을
확인한 경우에만 연결하고, 개인정보나 secret을 로그/커밋에 남기지 않는다.

## 현재 원격 결과

- 사용자 지정대로 새 무료 Supabase 조직 `xgnoey`
  (`fyriihplngadumeayeyx`) 생성. 서울 리전 프로젝트 `orbi`
  (`zsqatiaycbkrgnyieews`) 생성 및 CLI link 완료.
- 사용자 별도 승인 후 원격 migration `20261104000000` 적용/이력 일치.
  원격 publishable 키만 사용한 익명 profiles 조회 HTTP 401 확인.
- 전체 키 목록 저장 방식은 자동 검토에서 거부되어 실행하지 않음.
  CLI의 기본 secret 마스킹을 유지하고 publishable 키만 필터링해 로컬 보관.
- `66de512 feat(auth): add Supabase authentication and profile isolation`
  커밋 및 origin/feature/auth push 완료.
- 실제 격리 CI 실행 41795080227 성공:
  https://github.com/Jeayeong-Hong/Orbi/actions/runs/41795080227
  pgTAP 41 tests, 실제 이메일 확인/로그인/프로필/만료 갱신/로그아웃
  Playwright desktop/mobile 2 tests 모두 통과. 원격 프로덕션 테스트와 구분.
- Vercel 승인 후 `orbi` 생성 (`prj_RhzZ1kxPcGNKaP9XuR5MPI9kGVuM`),
  팀 `team_D9TdUmkUtQrHaVY4oi7l1FmE`, Node 22.x와 workspace 외부 소스 사용 설정.
- Vercel connector의 환경 변수 쓰기는 403 권한 제한.
  안내된 공식 CLI 65.10.0 경로로 전환, 사용자 로그인을 대기 중.
- Vercel CLI 로그인 후 Preview public client env 및 Corepack 설정 완료.
  기본 API 요청이 production target으로 반환되어 첫 빌드를 즉시 취소했다.
  API `preview` 인자는 지원되지 않았고 `staging` 요청도 자동 검토로 실행되지
  않았다. 이후 정확한 커밋 git archive를 CLI `--environment preview`로 배포해
  target null(Preview), READY를 확인했다. custom environment 생성 없음.
- 배포 `dpl_9XCW5rjzFWKjQrz6ss2nKjoYGorM`:
  https://orbi-6vpoabk65-x-gnoeys-projects.vercel.app
  승인된 고정 주소: https://orbi-git-feature-auth-x-gnoeys-projects.vercel.app
- 무료 기본 메일 제공자는 template 변경을 400으로 거부한다. 업그레이드 없이
  기본 메일 PKCE code 확인을 추가했다. 실패 회귀 테스트 2개 확인 후 구현,
  code와 token_hash 혼합 거부 및 고정 목적지 검사. 단위 43개 통과.
  가입한 브라우저에서 확인하도록 안내하고, 이미 이메일을 확인한 경우 로그인 안내.
- Hosted Auth에는 확인메일 기본 template을 유지하고, Site URL을 승인된
  Preview의 /auth/confirm으로, 비밀번호 최소 길이를 8로 설정했다.
  선언되지 않은 원격 설정은 보존했으며 JWT는 3600초다. 로컬 테스트는 60초.
- `vercel curl`의 응답은 앱 대신 Vercel SSO 302였다. 후속 env-run 검증
  명령이 의도치 않게 check-hosted 임시 프로젝트를 생성해 사용자에게 알렸고,
  사용자의 명시 삭제 승인 후 해당 임시 프로젝트·배포만 삭제했다.
- PKCE 변경 root lint/typecheck/test(43)/build/test:e2e(12) 통과.
  기본메일 실제 CI와 최종 redeploy 결과는 다음 단계에서 확인한다.
- main/develop merge 없음. Vercel 보호 설정을 해제하지 않았다.

## 최종 확인

- 사용자 컨텍스트 분리 피드백 반영: 최종 CI 확인을 새 컨텍스트 작업자에게
  위임하고 관리자 로그 재탐색을 멈췄다. 후속 단계는
  [최소 인계 기록](2026-11-04-auth-handoff.md)을 먼저 읽는다.
- 코드 f449c31, 실제 기본메일 PKCE CI 41798233436 성공:
  https://github.com/Jeayeong-Hong/Orbi/actions/runs/41798233436
  pgTAP41, desktop/mobile2, retry0, build 성공.
- 최신 Git Preview dpl_EprJTVg98NiYQ6pjG8PMRqBRZ3cv READY.
  고정 feature/auth 주소를 이 배포로 갱신하고 로그인 HTTP200/no-store 확인.
- 외부 사용자 메일 전달은 기본 SMTP 제약이 남고, Windows 로컬 Docker는
  설치된 VirtualMachinePlatform 적용을 위한 재부팅 후 실행 확인이 필요하다.
