# MVP data model and migration strategy

상태: 설계 문서. 실제 테이블·migration 파일·원격 Supabase 프로젝트는 생성하지 않았다.

## 소유권

모든 사용자 소유 테이블에 `user_id uuid not null → auth.users(id)`를 둔다. profiles의 user_id는 PK다. 각 테이블에 RLS를 켜고 authenticated 역할의 SELECT/DELETE USING, INSERT/UPDATE WITH CHECK를 별도로 설계한다. 소유권 조건은 `(select auth.uid()) = user_id`; UPDATE에서도 유지해야 한다. 서버에서 검증한 사용자로 user_id를 결정한다.

부모/자식은 `UNIQUE(id, user_id)` 및 composite FK `(parent_id, user_id)`로 소유자를 일치시킨다. 이는 타인 routine ID를 내 completion에 연결하는 것 등을 방지한다. user_id와 날짜 조회, FK에 필요한 인덱스를 실제 SQL 단계에서 설계한다. service role 우회 접근은 기본 경로가 아니다.

completion의 규칙도 동일 routine에 속해야 한다. `recurrence_rules`의 `UNIQUE(id, routine_id, user_id)`와 completion의 composite FK `(rule_id, routine_id, user_id)`로, 같은 사용자의 다른 routine 규칙이 연결되는 것까지 막는다.

## 테이블

| 테이블 | 필드와 제약 |
| --- | --- |
| profiles | user_id PK, display_name, timezone(IANA), created_at/updated_at |
| events | id, user_id, title, kind(timed/all_day), starts_at/ends_at(timestamptz), start_date/end_date(date), timezone, timestamps. kind별 필드 조합 및 start < end CHECK |
| tasks | id, user_id, title, due_date(date nullable), priority(low/normal/high), completed_at(timestamptz nullable), timestamps |
| routines | id, user_id, title, archived_at(timestamptz nullable), timestamps |
| recurrence_rules | id, user_id, routine_id, interval_weeks >=1, weekdays(ISO 1..7, 중복 없음), anchor_date, timezone, effective_from(date), effective_until(date nullable exclusive) |
| routine_completions | id, user_id, routine_id, rule_id, local_date(date), completed_at(timestamptz nullable), timestamps; UNIQUE(routine_id, local_date) |

종일 일정은 날짜 범위이며 end_date는 exclusive다. 시간 일정은 UTC instant를 timestamptz로 저장하고 timezone으로 표시한다. 날짜만 있는 task 마감일을 임의로 UTC 자정으로 바꾸지 않는다. title은 서버 길이/공백 검증과 DB CHECK를 함께 적용한다. 상세 제한 값은 기능 요구사항 확정 시 문서와 SQL을 같이 갱신한다.

## 반복과 과거 기록

선생성 방식은 cron·누락 복구·미래 데이터 재생성이 필요하다. MVP는 **조회 날짜 범위에서 규칙을 계산**하고 완료/해제 상태만 날짜별로 기록한다. 이번 bootstrap에 계산 엔진을 미리 구현하지 않는다.

주간격은 anchor_date가 속한 ISO 월요일 주로부터 계산한다. 요일은 ISO 1~7이다. IANA timezone 기준 local_date를 계산하고 UTC에 24시간을 더하는 방법은 쓰지 않는다. 조회 결과와 completion은 routine_id/local_date로 결합한다.

규칙 수정은 유효 구간을 닫고 새 버전을 추가하는 한 transaction으로 처리한다. 같은 routine의 규칙 구간은 겹치지 않아야 한다. 과거 기록은 기존 rule_id를 보존한다. 새 규칙은 적용일부터 유효하며 기록이 없는 과거 날짜도 당시 규칙으로 재구성한다. 기록을 삭제하거나 미래 규칙으로 과거를 덮어쓰지 않는다.

routine 삭제는 archive로 처리하고 completion을 cascade 삭제하지 않는다. 완료 해제는 같은 날짜 row의 completed_at을 null로 만든다. 재완료는 그 row를 갱신한다. 순차적 UI 클릭뿐 아니라 동시 요청에서도 UNIQUE 제약으로 중복을 막는다. 전체 클릭 이력 감사 로그나 streak materialization은 현재 요구가 아니다.

timezone 변경도 규칙의 새 버전으로 처리한다. 과거 local_date/규칙 timezone을 일괄 변환하지 않는다. 해당 날짜에 유효하지 않은 규칙의 완료 기록 삽입은 서버에서 거부하고, SQL transaction/제약으로 보완할 범위를 migration 리뷰에서 확인한다.

## 마이그레이션 절차

1. 기능 브랜치에서 `supabase/migrations/<timestamp>_<purpose>.sql`과 필요한 타입/문서를 작성한다.
2. 격리 로컬 Supabase에서 reset 후 schema, CHECK/unique/FK, 익명·소유자·타인 접근을 pgTAP 등으로 검증한다.
3. SELECT/INSERT/UPDATE/DELETE와 ownership 재할당·cross-owner FK를 각각 확인한다.
4. 데이터 보존·잠금/호환성·백업·롤포워드/복구 절차를 PR에 기록한다. 이미 적용한 migration을 수정하지 않는다.
5. 검토와 **별도 원격 적용 승인** 후 대상 프로젝트를 명시해 배포한다. 초기 scaffold/CI에서는 원격 DB가 없어도 통과한다.

recurrence 기능의 필수 사례: 연말/연초, 윤년 2월, 월말, ISO 주 변경, 여러 주 간격, timezone/DST, 규칙 유효 경계, 완료 중복/해제/재완료, 규칙 수정 전후 과거 조회, archive 후 기록 조회.
