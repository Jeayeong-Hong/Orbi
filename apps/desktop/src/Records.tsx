import { CalendarDays, ChartNoAxesColumnIncreasing, ChevronLeft, ChevronRight } from 'lucide-react';
import { useState } from 'react';
import { offsetDate, progress, weekDates, type RoutineTotal } from './model';
import { useReorderMotion } from './motion';
import { formatDate, weekdays, type PlannerViewProps } from './planner-ui';

const calendarStates = [
  { id: 'empty', label: '일정 없음' },
  { id: 'missed', label: '미완료' },
  { id: 'partial', label: '일부 완료' },
  { id: 'complete', label: '모두 완료' },
] as const;

function monthStart(year: number, month: number) {
  return `${String(year).padStart(4, '0')}-${String(month).padStart(2, '0')}-01`;
}

function percentage(completed: number, total: number) {
  return total === 0 ? null : Math.round(completed * 100 / total);
}

export function Records({ data, today, openDate, initiallyAnnual }: Pick<PlannerViewProps, 'data' | 'today'> & {
  openDate: (date: string) => void;
  initiallyAnnual: boolean;
}) {
  const currentYear = Number(today.slice(0, 4));
  const [period, setPeriod] = useState({ year: currentYear, month: Number(today.slice(5, 7)) });
  const [view, setView] = useState<'month' | 'year'>(initiallyAnnual ? 'year' : 'month');
  const [layout, captureLayout] = useReorderMotion<HTMLDivElement>();
  function showView(next: 'month' | 'year') {
    if (view !== next) captureLayout();
    setView(next);
  }
  const { year, month } = period;
  const firstMonth = year <= 1 && month === 1;
  const lastMonth = year >= 9998 && month === 12;

  function shiftMonth(direction: -1 | 1) {
    const next = month + direction;
    if (next < 1) setPeriod({ year: year - 1, month: 12 });
    else if (next > 12) setPeriod({ year: year + 1, month: 1 });
    else setPeriod({ year, month: next });
  }

  const summaries = Array.from({ length: 12 }, (_, index) => {
    const month = index + 1;
    const start = monthStart(year, month);
    const next = month === 12 ? monthStart(year + 1, 1) : monthStart(year, month + 1);
    return { month, start, ...progress(data, start, offsetDate(next, -1), today) };
  });
  const selected = summaries[month - 1];
  if (!selected) return null;
  const planned = new Map<string, number>();
  for (const task of data.tasks) {
    if (task.date > today) planned.set(task.date, (planned.get(task.date) ?? 0) + 1);
  }

  const annual = summaries.reduce((total, summary) => ({
    scheduled: total.scheduled + summary.scheduled,
    completed: total.completed + summary.completed,
    taskTotal: total.taskTotal + summary.taskTotal,
    taskCompleted: total.taskCompleted + summary.taskCompleted,
  }), { scheduled: 0, completed: 0, taskTotal: 0, taskCompleted: 0 });

  const byYear = new Map<string, RoutineTotal>();
  if (view === 'year') {
    for (const row of summaries.flatMap((summary) => summary.routineTotals)) {
      const previous = byYear.get(row.id);
      byYear.set(row.id, {
        ...row, scheduled: (previous?.scheduled ?? 0) + row.scheduled, completed: (previous?.completed ?? 0) + row.completed,
      });
    }
  }
  const routineTotals = view === 'year' ? [...byYear.values()] : selected.routineTotals;

  const firstWeekOffset = weekDates(selected.start).indexOf(selected.start);
  const calendar = [ ...Array<undefined>(firstWeekOffset).fill(undefined), ...selected.days ];
  const weeks = Array.from({ length: Math.ceil(calendar.length / 7) }, (_, index) => calendar.slice(index * 7, index * 7 + 7));

  const calendarPanel = (
        <section key="month" className="orbi-panel" data-motion-position="month" aria-labelledby="orbi-month-title">
          <div className="orbi-panel-heading">
            <h2 id="orbi-month-title" className="orbi-motion-region" key={selected.start}><CalendarDays aria-hidden="true" />{year}년 {month}월</h2>
            <div className="orbi-period" role="group" aria-label="달력 월 선택">
              <button className="orbi-icon" type="button" aria-label="이전 달" disabled={firstMonth}
                onClick={() => { shiftMonth(-1); showView('month'); }}>
                <ChevronLeft size={16} aria-hidden="true" />
              </button>
              <button className="orbi-icon" type="button" aria-label="다음 달" disabled={lastMonth}
                onClick={() => { shiftMonth(1); showView('month'); }}>
                <ChevronRight size={16} aria-hidden="true" />
              </button>
            </div>
          </div>
          <div className="orbi-metrics">
            <Metric label="루틴 달성률" completed={selected.completed} total={selected.scheduled} />
            <Metric label="할 일 완료율" completed={selected.taskCompleted} total={selected.taskTotal} />
          </div>
          <table className="orbi-calendar">
            <caption className="orbi-sr-only">{year}년 {month}월의 루틴 기록과 예정된 할 일</caption>
            <thead><tr>{weekdays.map((day) => <th key={day} scope="col">{day}</th>)}</tr></thead>
            <tbody className="orbi-motion-region" key={selected.start}>
              {weeks.map((week, weekIndex) => (
                <tr key={weekIndex}>
                  {weekdays.map((weekday, dayIndex) => {
                    const day = week[dayIndex];
                    if (!day) return <td key={weekday} />;
                    const future = day.date > today;
                    const count = planned.get(day.date) ?? 0;
                    let state: (typeof calendarStates)[number] = calendarStates[0];
                    if (day.scheduled > 0) {
                      if (day.completed === 0) state = calendarStates[1];
                      else if (day.completed === day.scheduled) state = calendarStates[3];
                      else state = calendarStates[2];
                    }

                    return (
                      <td key={weekday}>
                        <button type="button" className="orbi-calendar-day orbi-calendar-button" aria-current={day.date === today ? 'date' : undefined} data-future={future} onClick={() => openDate(day.date)}>
                          <time dateTime={day.date} aria-hidden="true">{Number(day.date.slice(8))}</time>
                          {count > 0 && <span className="orbi-planned-count" aria-hidden="true">예정 {count}</span>}
                          {!future && <span className="orbi-calendar-detail" aria-hidden="true">
                            <span className="orbi-calendar-mark" data-state={state.id} />
                            {day.scheduled > 0 && <span>{day.completed}/{day.scheduled}</span>}
                          </span>}
                          <span className="orbi-sr-only">{formatDate(day.date, true)} {future ? `예정된 할 일 ${count}개` : `${state.label}${day.scheduled > 0 ? `, ${day.scheduled}회 중 ${day.completed}회 완료` : ''}`}</span>
                        </button>
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
          <ul className="orbi-list orbi-calendar-legend">
            {calendarStates.map(({ id, label }) => <li key={id}><span className="orbi-calendar-mark" data-state={id} aria-hidden="true" />{label}</li>)}
          </ul>
        </section>
  );
  const yearPanel = (
        <section key="year" className="orbi-panel" data-motion-position="year" aria-labelledby="orbi-year-title">
          <div className="orbi-panel-heading">
            <h2 id="orbi-year-title"><ChartNoAxesColumnIncreasing aria-hidden="true" />{year}년 한눈에</h2>
          </div>
          <div className="orbi-metrics">
            <Metric label="연간 루틴 달성률" completed={annual.completed} total={annual.scheduled} />
            <Metric label="연간 할 일 완료율" completed={annual.taskCompleted} total={annual.taskTotal} />
          </div>
          <div className="orbi-year-chart" role="group" aria-label="월별 루틴 달성률과 달력 월 선택">
            {summaries.map((summary) => {
              const rate = percentage(summary.completed, summary.scheduled);
              return (
                <button
                  type="button"
                  key={summary.month}
                  className="orbi-year-month"
                  aria-pressed={summary.month === month}
                  aria-label={`${summary.month}월, ${rate === null ? '루틴 일정 없음' : `루틴 달성률 ${rate}%`}`}
                  title={rate === null ? `${summary.month}월 · 일정 없음` : `${summary.month}월 · ${rate}%`}
                  onClick={() => {
                    setPeriod({ year, month: summary.month });
                    showView('month');
                  }}
                >
                  <span className="orbi-year-bar" aria-hidden="true">
                    <span className="orbi-year-fill" style={{ height: `${rate ?? 0}%` }} data-empty={rate === null} />
                  </span>
                  <span>{summary.month}월</span>
                </button>
              );
            })}
          </div>
        </section>
  );

  return (
    <>
      <header className="orbi-page-header orbi-period-header">
        <div>
          <h1>달성 기록</h1>
          <p className="orbi-page-context">{year}년 {view === 'month' ? `${month}월` : '한눈에'}</p>
        </div>
        <div className="orbi-record-controls">
          <div className="orbi-period orbi-record-modes" role="group" aria-label="기록 보기">
            <button className="orbi-day-option" type="button" aria-pressed={view === 'month'} onClick={() => showView('month')}>월간</button>
            <button className="orbi-day-option" type="button" aria-pressed={view === 'year'} onClick={() => showView('year')}>{year === currentYear ? '올해' : '연간'}</button>
          </div>
          <div className="orbi-period" role="group" aria-label="기록 연도 선택">
            <button className="orbi-icon" type="button" aria-label="이전 해" disabled={year <= 1} onClick={() => setPeriod({ year: year - 1, month })}>
              <ChevronLeft size={18} aria-hidden="true" />
            </button>
            <span aria-live="polite">{year}년</span>
            <button className="orbi-icon" type="button" aria-label="다음 해" disabled={year >= 9998} onClick={() => setPeriod({ year: year + 1, month })}>
              <ChevronRight size={18} aria-hidden="true" />
            </button>
          </div>
        </div>
      </header>
      <div className="orbi-records-layout" ref={layout}>
        {view === 'month' ? [calendarPanel, yearPanel] : [yearPanel, calendarPanel]}
      </div>
      <RoutineBreakdown rows={routineTotals} period={view === 'year' ? `${year}년` : `${year}년 ${month}월`} />
    </>
  );
}

function RoutineBreakdown({ rows, period }: { rows: RoutineTotal[]; period: string }) {
  return (
    <section className="orbi-panel orbi-routine-breakdown" aria-labelledby="orbi-routine-breakdown-title">
      <div className="orbi-panel-heading">
        <h2 id="orbi-routine-breakdown-title">루틴별 달성</h2>
        <span className="orbi-panel-meta" aria-live="polite">{period}</span>
      </div>
      {rows.length === 0 ? <p className="orbi-quiet-empty">이 기간에 예정된 루틴이 없어요.</p> : (
        <ul className="orbi-list">
          {rows.map(({ id, title, scheduled, completed }) => (
            <li key={id}>
              <span>{title}</span>
              <progress aria-label={`${title} 달성률`} value={completed} max={scheduled} />
              <span>{completed} / {scheduled}회</span>
              <strong>{percentage(completed, scheduled)}%</strong>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function Metric({ label, completed, total }: { label: string; completed: number; total: number }) {
  const rate = percentage(completed, total);

  return (
    <div className="orbi-metric">
      <span>{label}</span>
      <strong className="orbi-motion-region" key={rate} aria-label={rate === null ? '기록 없음' : undefined}>{rate === null ? '—' : <>{rate}<small>%</small></>}</strong>
      <span>{completed} / {total} 완료</span>
      {rate !== null && <progress aria-label={label} value={rate} max={100} />}
    </div>
  );
}
