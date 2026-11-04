# 컨텍스트 분리 작업 기록

## 목표와 범위

- 사용자 승인: Orbi 구현 요청에서 매번 분리 지시 없이 새 컨텍스트에 작업을 위임한다.
- 브랜치: `feature/context-isolation`, 기준 `origin/develop`의 `837bc34`.
- 변경 소유권: 관리자는 `AGENTS.override.md`, `docs/AGENT_WORKFLOW.md`, 이 기록만 수정한다. 검토 작업자는 읽기 전용이다.
- 완료 조건: 프로젝트 지침에 상시 위임 허용과 경계를 명시하고, 대화를 상속하지 않은 작업자가 파일만으로 이를 이해하는지 검증한다.
- Harness 공통 정책/lock, 앱 구현, 기존 미추적 `package-lock.json`은 이번 변경 범위 밖이다.

## 검증 계획

- 새 컨텍스트에서 지침과 워크플로를 읽어 위임/파일 소유권/원격 승인 규칙을 설명하고 문서 모순을 검토한다.
- 전체 diff와 whitespace, 변경 문서의 비밀 정보 패턴, Harness 관리 파일 해시를 확인한다.
- 문서/지침 변경이므로 앱의 lint/typecheck/test/build/E2E는 실행하지 않는다. 앱 실행 검증으로 보고하지 않는다.

## 노트북에서 확인한 제약

- `orca skills get orchestration`: `CommandNotFoundException`. Orca 터미널/워크트리 생성·종료를 검증하지 못했다.
- `node ../Harness/bin/harness.mjs doctor --target . --json`: exit 1, `MODULE_NOT_FOUND`. `../Harness` checkout이 없어 실제 doctor 진단은 받지 못했다. 오류 0/정상이라고 보고할 수 없다.
- 데스크탑 기록의 `verification-before-completion` 스킬이 노트북의 `.agents/skills`, `.codex/skills`에 없다. 공통 workflow/review를 직접 적용하며 다른 번들을 설치하지 않는다.
- 현재 Node는 22.15.0으로 package.json의 `>=22.19.0 <23`보다 낮다. 다음 앱 구현 전 환경을 맞춰야 한다.

## 결과 및 다음 시작점

### 후속 요청: 실제 프로세스 자동화

- 사용자가 실제 자동화 가능 여부를 요청하여, `codex.cmd exec --ephemeral` 기반 순차 실행기를 구현한다. CLI help에서 해당 옵션과 stdin/JSONL/최종 응답 파일 출력을 확인했고, 로그인 상태는 ChatGPT 인증이다.
- 관리자는 문서와 실환경 검증, 새 작업자 `fresh_process_runner`는 `scripts/Invoke-OrbiTasks.ps1` 및 테스트 파일만 소유한다. 전체 대화는 전달하지 않았다.
- 완료 조건: 계획을 검증하고, 각 brief를 새 Codex 프로세스에서 실행하며, 실패하면 후속 작업을 중단하고 로그/상태를 남긴다. 실제 읽기 전용 두 작업으로 별도 thread와 프로세스 종료를 확인한다.
- Git 브랜치/원격 변경과 관리자 대화 종료는 실행기의 자동화 범위에 포함하지 않는다. 기능 계획/통합은 관리자가 수행한다. 파일 접근은 공유되므로 대화 격리와 파일 격리를 혼동하지 않는다.
- 실행 코드 변경이 추가되어 root lint/typecheck/test/build와 해당 runner 테스트를 실행한다. 앱 E2E는 UI/앱 경로 변경이 없으므로 관련 시나리오가 없다. 환경 오류는 실제 결과로 기록한다.

### 초기 지침 단계 결과

- 지침과 재사용 가능한 brief를 작성했다. 이 설정은 프로젝트 지침이며 별도 자동화 서비스 설치가 아니다.
- 내장 `spawn_agent`의 `fork_turns: "none"`으로 읽기 전용 검토자 `context_policy_check`를 실행했다. 전체 부모 대화를 전달하지 않고 6개 지침/작업 파일을 읽도록 했다. 검토자는 기본 위임, 공유 파일 경계, 원격 승인, 도구 부재 처리 방식을 설명했고 차단 문제를 발견하지 않았다.
- 검토에서 발견한 문서 전용 변경의 앱 검사 예외와 기존 지침 사이의 모호함을 `AGENTS.override.md`에 명시해 해결했다.
- Harness lock에 기재된 8개 파일의 SHA256이 모두 일치했다. 이는 실제 doctor 실행을 대신하지 않는다.
- `git diff --check`: exit 0. 변경 문서 3개의 private-key/token 패턴 검사(`rg`): 매치 없음(exit 1). 전체 문서와 변경 diff를 직접 검토했다.
- 앱 검사(lint/typecheck/test/build/E2E)는 실행하지 않았다. 인증/DB/앱 코드는 변경하지 않았다.
- 검토 작업자는 작업을 완료했다. 이 세션의 내장 도구에는 완료 에이전트를 삭제/close하는 API가 없어 컨텍스트 폐기나 터미널 종료를 주장하지 않는다.
- 커밋/push/PR/merge는 수행하지 않았다. 데스크탑으로 전달하려면 검토 후 이 브랜치의 변경을 커밋하고 승인된 원격 절차로 공유해야 한다.
- 다음 구현: 노트북 Node 버전과 Harness 경로를 준비하고, 원격 브랜치 상태를 확인한 뒤 `feature/auth` 계획을 작성한다. 이번 브랜치를 통합하기 전 다른 브랜치로 이동하면 이 지침 변경이 해당 브랜치에 포함되는지 확인해야 한다.

### 실제 실행기 검증 결과

- 검토한 로컬 스크립트 실행에 대해 승인된 프로세스 한정 `RemoteSigned`를 사용했다. 시스템/사용자 실행 정책은 변경하지 않았다.
- 초기 runner 테스트 8개 통과: 입력 검증, 경로 이탈, 모델/샌드박스 보존, 이전 결과 미전달, 실행별 출력 분리, 실패 중단과 응답 누락 처리.
- 실환경 읽기 전용 2개 작업: `.local/context-smoke/plan.json` → `.local/agent-runs/20261104T063529387Z-b2f6debcf6ac439184484a0b7e5e215f/`. 두 CLI 종료 코드 0, 실행기 exit 0, status completed.
- JSONL의 서로 다른 thread ID `01a1a545-1384-77c2-b718-ef369ff1ffd4`, `01a1a545-3313-74d3-854f-0ebf0fa9e45d`와 각각 turn.completed를 확인했다. 최종 응답은 FIRST_CONTEXT_OK, SECOND_CONTEXT_OK다. 이는 이 실행에서 서로 다른 세션을 사용했다는 증거이며 전체 토큰 감소나 앱 품질 개선의 측정 결과는 아니다.
- 별도 새 컨텍스트의 읽기 전용 검토자가 CMD shim 경로의 메타문자 처리 문제를 발견했다. 현재 경로는 영향이 없지만 메타문자가 있는 checkout/CLI/출력 경로의 실행을 차단하고 회귀 검사를 추가했다. 수정 후 전체 runner 테스트 9개 통과(exit 0). 실행 전 경로 검사 외의 CLI 호출 방식은 같고 유료 실환경 호출을 불필요하게 반복하지 않았다.
- root `lint`: exit 1, Next ESLint parser module 누락. `typecheck`: exit 1, UI 의존성 누락. `test`: exit 1, vitest 없음. `build`: exit 1, next 없음. pnpm 11.28.10 준비는 성공했으나 Node 22.15.0 버전 경고가 있다. 기존 불완전한 의존성 설치 때문에 앱 검증을 완료하지 못했다.
- 기존 Harness doctor의 MODULE_NOT_FOUND 제약은 여전히 남아 있다. 잠금의 8개 관리 파일은 해시 일치. 앱 환경 복구/원격 변경은 수행하지 않았다.
- 최종 문서/코드 검토 및 `git diff --check` 통과. 대상 문서/스크립트의 비밀 키 패턴 검색은 매치 없음. 실행기와 테스트가 완성되었고 이후 큰 구현 요청은 관리자가 작업 brief/계획을 준비해 이 실행기를 우선 사용한다. 자동 Git 통합이나 관리자 세션 교체까지 구현된 것은 아니다.
