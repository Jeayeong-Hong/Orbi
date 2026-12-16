# Orbi Windows 앱 내 업데이트

- 기준은 develop에서 이어지는 데스크톱 모션과 Figma UI 커밋이다.
- 시작 후 새 안정 버전을 확인하고 상단에서 현재 버전과 상태를 알린다. 사용자 클릭으로 다운로드하고, 별도 재시작 확인으로 설치한다. 저장과 백업 중에는 설치를 막는다.
- Electron main과 제한된 preload API가 업데이트를 담당한다. 배포용 Windows x64 NSIS 패키지는 공개 Orbi GitHub Releases를 조회한다. 휴대용 패키지에는 현재 버전과 설치형 앱 안내를 표시한다.
- 별도 CLI 작업자가 관리하는 영역은 업데이트 UI 및 타입, CSS와 AppState 연결이다. 관리자는 업데이트 상태, IPC, 설치/패키징 명령과 릴리스 문서, 테스트를 담당한다.
- 우선 실행 파일에서 버전 표시와 기존 저장을 검증한다. 격리된 QA 빌드와 로컬 피드에서 확인, 다운로드, 설치, 재실행 및 데이터 유지까지 검증한다.

## Windows 배포 절차

1. 새 안정 버전을 배포할 때 `apps/desktop/package.json`의 버전을 높인다. `corepack.cmd pnpm --filter @orbi/desktop run package:win:installer`를 Windows x64에서 실행한다.
2. `.local/desktop-installers/release/<버전>/`에서 `Orbi-Setup-<버전>-x64.exe`, 해당 `.exe.blockmap`, `latest.yml`을 확인한다. `latest.yml` 안의 버전과 파일명이 설치 파일과 일치해야 한다.
3. 배포가 승인되면 동일 버전의 Git 태그 `v<버전>`으로 [Orbi Releases](https://github.com/Jeayeong-Hong/Orbi/releases)에 세 파일을 함께 올리고 안정 릴리스로 공개한다. 배포용 앱은 공개 피드를 사용하므로 사용자 기기에 GitHub 토큰이 필요 없다. 서명 인증서를 설정한 경우 이전 앱에 배포된 게시자 이름을 유지하고 새 설치 파일의 Authenticode 서명을 확인한다.
4. 기존 휴대용 ZIP 사용자는 새 설치 파일로 한 번 설치한다. 설치형과 휴대용 모두 기존 Windows 사용자별 Orbi 데이터 폴더를 사용한다. 이후 설치형에서는 앱 상단의 업데이트 버튼으로 설치할 수 있다.

QA 전용 패키지는 렌더러 빌드 후 `corepack.cmd pnpm --filter @orbi/desktop exec node scripts/package-installer.mjs --qa <버전> http://127.0.0.1:<포트>/`로 생성한다. 배포용과 설치 ID 및 데이터 폴더가 다르다. 공개 릴리스에는 `release` 경로의 산출물을 사용한다.

## 검증 결과

- Windows에 설치한 격리된 QA 앱에서 버전 0.1.1을 확인하고, 0.1.2를 앱 버튼으로 감지해 다운로드했다. 손상된 설치 파일은 거부했다. 설치 취소 후 다시 승인하자 자동 재실행했고 같은 SQLite 할 일을 확인했다.
- 설치 직전에 현재 버전을 기록한다. 실행이 중단돼 다음 시작에도 이전 버전이면 재시도 안내를 표시한다. 저장소 오류로 복원 화면에 머무는 경우에도 업데이트를 확인할 수 있다.
- 루트 Turbo 검사 10개, 단위 테스트 31개, 데스크톱 Playwright 5개, 웹 Playwright 6개가 통과했다. Harness doctor의 오류는 0개이고 기존 설정 경고는 4개였다.
- 로컬 배포용 0.1.1 설치 파일과 메타데이터를 생성하고 SHA-512를 비교했다. 현재 설치 파일에는 Authenticode 서명이 없다. GitHub의 최신 공개 릴리스는 휴대용 v0.1.0이며, 새 파일은 게시하지 않았다.
