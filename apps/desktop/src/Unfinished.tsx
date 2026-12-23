import { ArrowUpRight, ListTodo } from 'lucide-react';
import { useRef, useState } from 'react';
import { EditRecord } from './EditRecord';
import { updateTask } from './model';
import { formatDate, type PlannerViewProps } from './planner-ui';
import { TaskDeadline } from './TaskDeadline';

type Filter = 'all' | 'overdue' | 'upcoming';

const filters: { id: Filter; label: string }[] = [
  { id: 'all', label: '전체' },
  { id: 'overdue', label: '마감 지남' },
  { id: 'upcoming', label: '미래 계획' },
];

export function Unfinished({ data, today, saving, save, openDate }: PlannerViewProps & { openDate: (date: string) => void }) {
  const [filter, setFilter] = useState<Filter>('all');
  const [editing, setEditing] = useState<string | null>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const tasks = data.tasks.filter((task) => !task.completed)
    .sort((a, b) => (a.dueOn ?? a.date).localeCompare(b.dueOn ?? b.date) || a.date.localeCompare(b.date));
  const visible = tasks.filter((task) => {
    if (task.id === editing) return true;
    if (filter === 'overdue') return Boolean(task.dueOn && task.dueOn < today);
    return filter === 'all' || task.date > today;
  });

  function focusHeadingIfNeeded() {
    requestAnimationFrame(() => {
      if (document.activeElement === document.body) heading.current?.focus({ preventScroll: true });
    });
  }

  return (
    <>
      <header className="orbi-page-header">
        <h1 ref={heading} tabIndex={-1}>미완료 할 일</h1>
        <div className="orbi-period orbi-record-modes" role="group" aria-label="미완료 할 일 필터">
          {filters.map(({ id, label }) => (
            <button key={id} className="orbi-day-option" type="button" aria-pressed={filter === id}
              onClick={() => setFilter(id)}>{label}</button>
          ))}
        </div>
      </header>
      <section className="orbi-panel orbi-unfinished" aria-label="미완료 목록">
        <p role="status" className="orbi-sr-only">{visible.length}개 표시</p>
        {visible.length === 0 ? (
          <div className="orbi-empty">
            <span className="orbi-empty-mark"><ListTodo size={21} aria-hidden="true" /></span>
            <p>{tasks.length ? '이 필터에 해당하는 할 일이 없어요.' : '미완료 할 일이 없어요.'}</p>
          </div>
        ) : (
          <ul className="orbi-list">
            {visible.map((task) => (
              <li key={task.id} className="orbi-task-row">
                <label className="orbi-task-label">
                  <input className="orbi-check" type="checkbox" aria-label={task.title} checked={task.completed}
                    aria-describedby={`orbi-unfinished-dates-${task.id}`}
                    disabled={task.date > today} aria-disabled={saving}
                    title={task.date > today ? '예정일에 완료할 수 있어요' : undefined}
                    onChange={async () => {
                      if (saving) return;
                      const saved = await save({
                        ...data, tasks: data.tasks.map((item) => item.id === task.id ? { ...item, completed: true } : item),
                      });
                      if (saved) focusHeadingIfNeeded();
                    }} />
                  <span className="orbi-task-text">{task.title}
                    <span className="orbi-task-dates" id={`orbi-unfinished-dates-${task.id}`}>
                      <time dateTime={task.date}>{formatDate(task.date, true)} 계획</time>
                      <TaskDeadline task={task} today={today} />
                    </span>
                  </span>
                </label>
                <EditRecord kind="할 일" task={task} saving={saving}
                  onEditingChange={(open) => {
                    setEditing(open ? task.id : null);
                    if (!open) focusHeadingIfNeeded();
                  }}
                  submit={async (fields) => {
                    const next = updateTask(data.tasks, task.id, fields);
                    if (next === data.tasks) return 'invalid-date';
                    return save({ ...data, tasks: next });
                  }} />
                <button className="orbi-icon" type="button" aria-label={`${task.title} 계획일 열기`}
                  title="계획일 열기" onClick={() => openDate(task.date)}>
                  <ArrowUpRight size={15} aria-hidden="true" />
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>
    </>
  );
}
