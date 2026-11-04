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
