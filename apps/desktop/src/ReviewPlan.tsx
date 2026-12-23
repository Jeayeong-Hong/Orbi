import { ArrowUpRight, ListPlus } from 'lucide-react';
import { useRef, useState } from 'react';
import { localDate, offsetDate, weekDates, type Task } from './model';
import { formatDate, type PlannerViewProps } from './planner-ui';
import { linkedReviewTasks, reviewActionTitles, scheduleReviewAction } from './review-plan';

type Props = PlannerViewProps & { week: string; openDate: (date: string) => void };

export function ReviewPlan({ data, week, today, saving, save, openDate }: Props) {
  const dates = weekDates(offsetDate(week, 7)).filter((day) => day >= today);
  const [choice, setChoice] = useState('');
  const date = dates.includes(choice) ? choice : dates[0];
  const next = reviewActionTitles(data, week);
  const linked = linkedReviewTasks(data, week);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const dateLinks = useRef(new Map<string, HTMLButtonElement>());

  async function schedule(action: string) {
    if (!date || saving) return;
    const now = localDate();
    if (date < now) {
      setError('선택한 계획일이 지났어요. 날짜를 다시 선택해 주세요.');
      return;
    }
    setError('');
    const planned = scheduleReviewAction(data, week, action, date, now);
    if (await save(planned)) {
      setMessage(`${action} · ${formatDate(date)}에 등록했어요.`);
      requestAnimationFrame(() => {
        if (document.activeElement === document.body) dateLinks.current.get(action)?.focus();
      });
    }
  }

  if (!next.length) return null;
  return (
    <section className="orbi-panel" aria-labelledby="orbi-review-plan-title">
      <div className="orbi-panel-heading">
        <h2 id="orbi-review-plan-title"><ListPlus aria-hidden="true" />다음 주 계획 등록</h2>
      </div>
      {date ? (
        <label className="orbi-review-date">
          다음 주 계획일
          <select value={date} disabled={saving} onChange={(event) => { setChoice(event.target.value); setError(''); }}>
            {dates.map((day) => <option key={day} value={day}>{formatDate(day, true)}</option>)}
          </select>
        </label>
      ) : <p className="orbi-quiet-empty">계획할 주가 지났어요.</p>}
      <ul className="orbi-list orbi-review-plan-list">
        {next.map((action) => {
          const task = linked.get(action);
          return task
            ? <ReviewTaskRow key={action} task={task} openDate={openDate} linkRef={(node) => {
              if (node) dateLinks.current.set(action, node);
              else dateLinks.current.delete(action);
            }} />
            : (
              <li key={action}>
                <span>{action}{action.length > 240 && <small>회고에서 240자 이하로 줄여 주세요.</small>}</span>
                {date && <button type="button" className="orbi-subtle-button"
                  aria-label={`${action} 할 일로 추가`} disabled={saving || action.length > 240} onClick={() => void schedule(action)}>
                  할 일로 추가
                </button>}
              </li>
            );
        })}
      </ul>
      {error && <p role="alert" className="orbi-quiet-empty">{error}</p>}
      <p role="status" className="orbi-sr-only">{message}</p>
    </section>
  );
}

function ReviewTaskRow({ task, openDate, linkRef }: {
  task: Task;
  openDate: Props['openDate'];
  linkRef?: (node: HTMLButtonElement | null) => void;
}) {
  return (
    <li>
      <span><span>{task.title}</span>
        <small><time dateTime={task.date}>{formatDate(task.date, true)}</time> · <span>{task.completed ? '완료' : '미완료'}</span></small>
      </span>
      <button ref={linkRef} className="orbi-icon" type="button" aria-label={`${task.title} 계획일 열기`}
        title="계획일 열기" onClick={() => openDate(task.date)}>
        <ArrowUpRight size={16} aria-hidden="true" />
      </button>
    </li>
  );
}

export function ReviewFollowUp({ data, week, openDate }: Pick<Props, 'data' | 'week' | 'openDate'>) {
  const tasks = [...linkedReviewTasks(data, offsetDate(week, -7)).values()];
  if (!tasks.length) return null;
  return (
    <section className="orbi-panel" aria-labelledby="orbi-review-follow-up-title">
      <div className="orbi-panel-heading">
        <h2 id="orbi-review-follow-up-title">지난 회고에서 등록</h2>
        <span className="orbi-panel-meta">{tasks.filter((task) => task.completed).length} / {tasks.length} 완료</span>
      </div>
      <ul className="orbi-list orbi-review-plan-list">
        {tasks.map((task) => <ReviewTaskRow key={task.id} task={task} openDate={openDate} />)}
      </ul>
    </section>
  );
}
