# Roadmap

| 순서 | 브랜치 | 산출물과 검증 |
| --- | --- | --- |
| 0 | bootstrap main 예외 | Harness, workspace, FSD, UI 셸, SSR 준비, 품질·CI·문서. GitHub 생성/푸시는 최종 승인 후 |
| 1 | feature/auth | Supabase 환경·프로젝트 승인, 이메일 인증, writable cookie adapter, 보호 라우트/redirect, 로그아웃·갱신 E2E. profiles migration과 RLS 권한 검증 |
| 2 | feature/tasks | task 모델/CRUD/완료·마감일·우선순위·필터. 입력 검증·RLS·실패 흐름·동시 변경 테스트 |
| 3 | feature/routines | 반복 규칙 버전·날짜 계산·완료 기록. DST/윤년/중복/과거 보존·RLS 검증 |
| 4 | feature/calendar | 월간 조회·날짜 상세·일정 CRUD. timed/all-day·timezone·키보드·모바일 검증 |
| 5 | feature/dashboard | 위 기능의 실제 데이터로 오늘 요약·완료 현황 조합. 캐시와 소유권 중복 방지 |

모든 기능은 develop에서 분기해 검증·리뷰 후 PR로 통합한다. release/hotfix는 실제 필요할 때만 생성한다. bootstrap 이후 main에서 직접 기능 개발하지 않는다.

목표·프로젝트/메모/재정/건강/알림/외부 연동은 MVP 완료와 사용 피드백 이후 우선순위를 정한다. AI 채팅·기억·Tool Calling은 MVP 범위가 아니다.
