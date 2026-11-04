# 다음 컨텍스트 인계: 인증 연결·배포

## 사용자 의도와 운영 방식

- Docker/Supabase CLI 설치·연결, 변경 push 및 배포 요청.
- 추가 명시 승인: 새 무료 조직 `xgnoey` 안에 `orbi` 생성, profiles/RLS 적용,
  Hosted Auth 설정 및 feature/auth Preview 주소 연결. 기존 bat/batman 변경 금지.
- 2026-11-04 후속 선호: 긴 작업은 단계별 새 컨텍스트로 분리하고 관리자는
  범위·의존성·짧은 검증 결과만 유지한다. 원시 로그는 .local/에 둔다.
- 단계 구분: 환경 준비 → 구현 → 원격 연결·배포 → 독립 최종 검증.
  로그인·재부팅·산출물 확정 시점에 인계 기록을 갱신한다.

## 확인된 상태

- branch feature/auth, origin/feature/auth push 완료.
- 코드 커밋 f449c31: 기본 확인메일 PKCE 지원. 앞선 인증 구현은 66de512.
- 로컬 Node 22.23.4, pnpm 11.28.10. lint/typecheck/test(43)/build/smoke(12) 통과.
- Docker Desktop 4.98.0·WSL 3.0.3 설치 완료. VirtualMachinePlatform 활성화
  exit 3010, Windows 재부팅 필요. 자동 재부팅하지 않았다.
- Supabase CLI 3.0.0 workspace 의존성. 사용자 로그인 완료.
- Supabase org xgnoey/fyriihplngadumeayeyx, project orbi/zsqatiaycbkrgnyieews.
  서울, ACTIVE_HEALTHY, CLI linked. migration 20261104000000 적용/이력 일치.
  공개 키 익명 profiles 조회 HTTP401, 이메일 활성화/확인 필수 확인.
- 원격 Site URL은 아래 Preview의 /auth/confirm, 비밀번호 최소8, JWT3600.
  무료 기본메일 제한 때문에 template 변경/유료 upgrade 없이 PKCE 사용.
  로컬 테스트 config는 같은 callback 경로, JWT60으로 만료 갱신 검증.
- Vercel project orbi/prj_RhzZ1kxPcGNKaP9XuR5MPI9kGVuM,
  team team_D9TdUmkUtQrHaVY4oi7l1FmE. Node22, root apps/web, root Turbo build.
  Preview 환경에 Supabase URL/publishable 키, Corepack 설정 연결 완료.
- 최신 코드 Preview dpl_EprJTVg98NiYQ6pjG8PMRqBRZ3cv READY, git f449c31:
  https://orbi-ftsjzc5ag-x-gnoeys-projects.vercel.app
- 고정 Preview 주소:
  https://orbi-git-feature-auth-x-gnoeys-projects.vercel.app
- Vercel 보호 유지. 연결 도구 web_fetch_vercel_url로 앱 로그인 HTTP200 및
  no-store 확인. CLI curl은 SSO302였으므로 그 결과를 앱 성공으로 세지 않는다.
- 검증 중 실수로 만든 check-hosted 프로젝트는 사용자 승인 후 삭제 완료.
- main/develop merge나 PR 생성은 하지 않았다.

## 최종 검증과 남은 작업

- 이전 격리 CI 41795080227 성공: 실제 pgTAP41 + hash메일 브라우저2.
- 새 컨텍스트 작업자가 기본메일 PKCE CI 41798233436 성공 확인:
  https://github.com/Jeayeong-Hong/Orbi/actions/runs/41798233436
  실제 pgTAP41 + 기본메일 PKCE 브라우저2, retry0, build 성공.
- 고정 Preview 주소를 최신 f449c31 배포로 갱신했다. 앱 로그인 HTTP200,
  private/no-store 확인. 최종 변경은 이 검증·인계 문서 기록뿐이다.
  기록만 변경했으므로 앱 검사는 재실행하지 않는다.
- Hosted 실제 메일 전달은 별도 확인 대상. 기본 SMTP의 외부 수신자 제약은
  커스텀 SMTP 없이 SaaS 전체 공개용으로 해결됐다고 보고하지 않는다.
- 재개 시 이 파일과 배포 기록만 먼저 읽고 필요한 코드/검증만 추가로 읽는다.
  인증 정보/키/원시 로그는 인계 문서나 채팅에 붙이지 않는다.
