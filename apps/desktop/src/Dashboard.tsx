import {
  Archive, Check, ChevronLeft, ChevronRight, Flag,
  History, ListChecks, NotebookPen, Pencil, Pin, Play, Plus, Repeat, Trash2,
} from 'lucide-react';
import { useEffect, useRef, useState, type DragEvent, type FormEvent } from 'react';
import { AchievementSummary } from './AchievementSummary';
import { useDraft } from './Drafts';
import { EditRecord } from './EditRecord';
import {
  carryTask, isScheduled, latestRoutines, offsetDate, reorderTasks, restartRoutine,
  reviseRoutine, routineRevisionDate, routineSeries, toggleCompletion, updateTask, weekDates, weekStart, type Routine, type Task,
} from './model';
import { TaskDeadline } from './TaskDeadline';
import { TaskOrder } from './TaskOrder';
import { allowsMotion, collapseRow, useReorderMotion } from './motion';
import { formatDate, weekdays, type PlannerViewProps } from './planner-ui';

type DayProps = PlannerViewProps & { date: string };

export function Dashboard({ date, selectDate, openRecords, ...props }: DayProps & {
  selectDate: (date: string) => void;
  openRecords: (annual: boolean) => void;
}) {
  const { today } = props;
  const days = weekDates(date);
  const isToday = date === today;
  const currentWeek = weekStart(date) === weekStart(today);
  const nextWeekDate = offsetDate(date, 7);
  const plannedDays = new Set(props.data.tasks.filter((task) => task.date > today).map((task) => task.date));

  return (
    <>
      <header className="orbi-page-header orbi-today-header">
        <div className="orbi-motion-region" key={date}>
          <h1>{isToday ? '오늘' : formatDate(date)}</h1>
          <p className="orbi-page-context"><time dateTime={date}>{formatDate(date, true)}</time></p>
          {!isToday && <button className="orbi-text-button" type="button" onClick={() => selectDate(today)}>오늘로 돌아가기</button>}
        </div>
        <div className="orbi-date-strip" role="group" aria-label="주간 날짜 선택">
          <button className="orbi-icon" type="button" aria-label="이전 주" title="이전 주" onClick={() => selectDate(offsetDate(date, -7))}>
            <ChevronLeft size={17} aria-hidden="true" />
          </button>
          {days.map((day, index) => (
            <button
              key={day}
              className="orbi-date-tile"
              type="button"
              aria-label={formatDate(day, true)}
              aria-current={day === today ? 'date' : undefined}
              aria-pressed={day === date}
              data-planned={plannedDays.has(day) || undefined}
              onClick={() => selectDate(day)}
            >
              <span>{weekdays[index]}</span>
              <strong>{Number(day.slice(8))}</strong>
            </button>
          ))}
          <button
            className="orbi-icon"
            type="button"
            aria-label="다음 주"
            title="다음 주"
            onClick={() => selectDate(nextWeekDate)}
          >
            <ChevronRight size={17} aria-hidden="true" />
          </button>
        </div>
      </header>
      <div className="orbi-dashboard">
        <div className="orbi-dashboard-primary">
          <Checklist key={date} {...props} date={date} />
          <Routines {...props} date={date} days={days} currentWeek={currentWeek && date <= today} />
        </div>
        <div className="orbi-dashboard-secondary">
          <AchievementSummary data={props.data} today={today} open={openRecords} />
          {date <= today && <Yesterday key={`previous-${date}`} {...props} date={date} />}
          <Notes key={date} {...props} date={date} />
        </div>
      </div>
    </>
  );
}

function Checklist({ data, date, today, saving, save }: DayProps) {
  const { value: title, change: setTitle, status, submit } = useDraft('task', date, '', save);
  const [leaving, setLeaving] = useState<{ task: Task; index: number } | null>(null);
  const [announcement, setAnnouncement] = useState('');
  const [target, setTarget] = useState<{ id: string; position: 'before' | 'after' } | null>(null);
  const dragged = useRef<Task | null>(null);
  const taskInput = useRef<HTMLInputElement>(null);
  const [taskList, captureTaskPositions] = useReorderMotion<HTMLUListElement>();
  const tasks = data.tasks.filter((task) => task.date === date)
    .sort((a, b) => Number(b.pinned) - Number(a.pinned));
  const completed = tasks.filter((task) => task.completed).length;
  const visibleTasks = [...tasks];
  if (leaving?.task.date === date && !tasks.some((task) => task.id === leaving.task.id)) {
    visibleTasks.splice(leaving.index, 0, leaving.task);
  }

  async function addTask(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!title.trim() || saving) return;
    const task = { id: crypto.randomUUID(), title: title.trim(), date, completed: false, pinned: false };
    await submit({ ...data, tasks: [...data.tasks, task] });
  }

  async function removeTask(task: Task, index: number, row: HTMLElement | null) {
    if (saving || leaving) return;
    const next = { ...data, tasks: data.tasks.filter((item) => item.id !== task.id) };
    const remove = () => save(next, { undo: { kind: 'task', item: task, index: data.tasks.indexOf(task) } });
    if (row?.contains(document.activeElement)) {
      const nextControl = row.nextElementSibling?.querySelector<HTMLInputElement>(".orbi-check")
        ?? row.previousElementSibling?.querySelector<HTMLInputElement>(".orbi-check")
        ?? taskInput.current;
      nextControl?.focus();
    }
    if (!row || !allowsMotion()) {
      await remove();
      return;
    }

    const animation = collapseRow(row);
    const finished = animation.finished.catch(() => undefined);
    setLeaving({ task, index });
    try {
      if (await remove()) await finished;
      else animation.cancel();
    } finally {
      setLeaving(null);
    }
  }

  async function reorder(source: Task, neighbor: Task, position: 'before' | 'after', focus?: HTMLButtonElement | null) {
    if (saving || leaving) return;
    const next = reorderTasks(data.tasks, source.id, neighbor.id, position);
    if (next === data.tasks) return;
    captureTaskPositions();
    if (await save({ ...data, tasks: next })) {
      const index = next.filter((task) => task.date === date && task.pinned === source.pinned).findIndex((task) => task.id === source.id);
      setAnnouncement(`${source.title} · ${source.pinned ? '고정 ' : ''}목록에서 ${index + 1}번째`);
      if (focus) requestAnimationFrame(() => focus.focus({ preventScroll: true }));
    }
  }

  function allowDrop(event: DragEvent<HTMLLIElement>, task: Task) {
    const source = dragged.current;
    if (!source || saving || leaving || source.id === task.id || source.pinned !== task.pinned) {
      setTarget(null);
      return null;
    }
    event.preventDefault();
    const { top, height } = event.currentTarget.getBoundingClientRect();
    return { source, position: event.clientY < top + height / 2 ? 'before' as const : 'after' as const };
  }

  return (
    <section className="orbi-panel orbi-checklist orbi-motion-region" aria-labelledby="orbi-checklist-title">
      <div className="orbi-panel-heading">
        <h2 id="orbi-checklist-title"><ListChecks aria-hidden="true" />할 일</h2>
        {status && <span className="orbi-panel-meta">{status}</span>}
        {date > today
          ? <span className="orbi-count">예정 {tasks.length}개</span>
          : <span className="orbi-count" aria-label={`할 일 ${tasks.length}개 중 ${completed}개 완료`}>{completed} / {tasks.length}</span>}
      </div>
      <span role="status" className="orbi-sr-only">{announcement}</span>
      <p id="orbi-task-order-help" className="orbi-sr-only">드래그하거나 위·아래 방향키로 같은 그룹 안에서 이동</p>
      <div className="orbi-task-content">
        {visibleTasks.length === 0 ? (
          <div className="orbi-empty orbi-checklist-empty orbi-motion-region">
            <span className="orbi-empty-mark"><ListChecks size={22} strokeWidth={1.5} aria-hidden="true" /></span>
            <p>아직 할 일이 없어요</p>
            <span>아래에 첫 할 일을 적어 보세요.</span>
          </div>
        ) : (
          <ul className="orbi-list orbi-task-list" ref={taskList} onDragLeave={(event) => {
            if (!(event.relatedTarget instanceof Node) || !event.currentTarget.contains(event.relatedTarget)) setTarget(null);
          }}>
            {visibleTasks.map((task, index) => {
              const previous = tasks[index - 1];
              const next = tasks[index + 1];
              const canMoveUp = previous?.pinned === task.pinned;
              const canMoveDown = next?.pinned === task.pinned;
              return (
                <li
                  key={task.id}
                  className="orbi-task-row orbi-motion-item"
                  data-motion-position={task.id}
                  data-exiting={leaving?.task.id === task.id || undefined}
                  data-drop={target?.id === task.id ? target.position : undefined}
                  inert={leaving?.task.id === task.id}
                  onDragOver={(event) => {
                    const destination = allowDrop(event, task);
                    if (!destination) return;
                    event.dataTransfer.dropEffect = 'move';
                    if (target?.id !== task.id || target.position !== destination.position) {
                      setTarget({ id: task.id, position: destination.position });
                    }
                  }}
                  onDrop={(event) => {
                    const destination = allowDrop(event, task);
                    setTarget(null);
                    dragged.current = null;
                    if (destination) void reorder(destination.source, task, destination.position);
                  }}
                >
                  {(canMoveUp || canMoveDown) && <TaskOrder title={task.title} busy={saving || Boolean(leaving)}
                    canMoveUp={canMoveUp} canMoveDown={canMoveDown}
                    move={async (position, grip) => {
                      const neighbor = position === 'before' ? previous : next;
                      if (neighbor) await reorder(task, neighbor, position, grip);
                    }}
                    startDrag={(event) => {
                      dragged.current = task;
                      event.dataTransfer.effectAllowed = 'move';
                      event.dataTransfer.setData('application/x-orbi-task', task.id);
                      const row = event.currentTarget.closest('li');
                      if (row) event.dataTransfer.setDragImage(row, 18, row.offsetHeight / 2);
                    }}
                    endDrag={() => { dragged.current = null; setTarget(null); }} />}
                  <label className="orbi-task-label" data-completed={task.completed}>
                    <input
                      type="checkbox"
                      className="orbi-check"
                      aria-label={task.title}
                      checked={task.completed}
                      disabled={date > today}
                      title={date > today ? '예정일에 완료할 수 있어요' : undefined}
                      aria-disabled={saving}
                      onChange={(event) => {
                        if (saving) return;
                        const completed = event.currentTarget.checked;
                        void save({ ...data, tasks: data.tasks.map((item) => item.id === task.id ? { ...item, completed } : item) });
                      }}
                    />
                    <span className="orbi-task-text">{task.title}<TaskDeadline task={task} today={today} /></span>
                  </label>
                  <EditRecord kind="할 일" task={task} saving={saving} submit={async (fields) => {
                    const next = updateTask(data.tasks, task.id, fields);
                    if (next === data.tasks) return 'invalid-date';
                    const saved = await save({ ...data, tasks: next });
                    if (saved && fields.date !== task.date) requestAnimationFrame(() => taskInput.current?.focus({ preventScroll: true }));
                    return saved;
                  }} />
                  <button
                    className="orbi-icon"
                    type="button"
                    aria-label={`${task.title} 고정`}
                    aria-pressed={task.pinned}
                    aria-disabled={saving}
                    title={task.pinned ? '고정 해제' : '고정'}
                    onClick={() => {
                      if (saving) return;
                      if (!leaving) captureTaskPositions();
                      void save({ ...data, tasks: data.tasks.map((item) => item.id === task.id ? { ...item, pinned: !item.pinned } : item) });
                    }}
                  >
                    <Pin size={15} aria-hidden="true" />
                  </button>
                  <button
                    className="orbi-icon"
                    type="button"
                    aria-label={`${task.title} 삭제`}
                    aria-disabled={saving || Boolean(leaving)}
                    title="삭제"
                    onClick={(event) => void removeTask(task, index, event.currentTarget.closest<HTMLElement>('.orbi-task-row'))}
                  >
                    <Trash2 size={15} aria-hidden="true" />
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </div>
      <form className="orbi-inline-form orbi-task-form" onSubmit={addTask}>
        <Plus size={18} aria-hidden="true" />
        <input ref={taskInput} value={title} onChange={(event) => setTitle(event.target.value)} aria-label="새 할 일" placeholder="새 할 일" maxLength={240} required />
        <button className="orbi-button" type="submit" aria-disabled={saving}>추가</button>
      </form>
    </section>
  );
}

function Yesterday({ data, date, today, saving, save }: DayProps) {
  const yesterday = offsetDate(date, -1);
  const tasks = data.tasks.filter((task) => task.date === yesterday);
  const lastNote = data.notes.filter((note) => note.date === yesterday).at(-1);
  const carriedIds = new Set(data.tasks.filter((task) => task.date === date).map((task) => task.carriedFrom));
  const groups = [
    { label: '미완료', tasks: tasks.filter((task) => !task.completed) },
    { label: '완료', tasks: tasks.filter((task) => task.completed) },
  ];

  return (
    <section className="orbi-panel orbi-motion-region" aria-labelledby="orbi-yesterday-title">
      <div className="orbi-panel-heading">
        <h2 id="orbi-yesterday-title"><History aria-hidden="true" />{date === today ? '어제 기록' : '전날 기록'}</h2>
        <time className="orbi-panel-meta" dateTime={yesterday}>{formatDate(yesterday)}</time>
      </div>
      {tasks.length === 0 ? (
        <p className="orbi-quiet-empty">남겨진 할 일이 없어요.</p>
      ) : groups.map((group) => (
        <div key={group.label} className="orbi-task-group">
          <h3>{group.label} <span>{group.tasks.length}</span></h3>
          <ul className="orbi-list">
            {group.tasks.map((task) => (
              <li key={task.id} className="orbi-yesterday-row" data-completed={task.completed}>
                {task.completed && <Check size={15} aria-hidden="true" />}
                <span>{task.title}</span>
                {!task.completed && (carriedIds.has(task.id) ? (
                  <span className="orbi-carried">이월됨</span>
                ) : (
                  <button
                    className="orbi-subtle-button"
                    type="button"
                    aria-disabled={saving}
                    aria-label={`${task.title} ${formatDate(date)}로 이월`}
                    onClick={() => void save(carryTask(data, task.id, date))}
                  >
                    이월
                  </button>
                ))}
              </li>
            ))}
          </ul>
        </div>
      ))}
      {lastNote && <div className="orbi-task-group">
        <h3>마지막 메모</h3>
        <p className="orbi-yesterday-note">{lastNote.text}</p>
      </div>}
    </section>
  );
}

const emptyNote = { text: '', forReview: false };

function Notes({ data, date, saving, save }: DayProps) {
  const { value: draft, change: setDraft, status, submit } = useDraft('note', date, emptyNote, save);
  const noteInput = useRef<HTMLInputElement>(null);
  const notes = data.notes.filter((note) => note.date === date);

  async function addNote(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!draft.text.trim() || saving) return;
    const note = { ...draft, id: crypto.randomUUID(), text: draft.text.trim(), date };
    await submit({ ...data, notes: [...data.notes, note] });
  }

  return (
    <section className="orbi-panel orbi-motion-region" aria-labelledby="orbi-notes-title">
      <div className="orbi-panel-heading">
        <h2 id="orbi-notes-title"><NotebookPen aria-hidden="true" />한 줄 메모</h2>
        {status && <span className="orbi-panel-meta">{status}</span>}
      </div>
      {notes.length === 0 ? (
        <p className="orbi-quiet-empty">기억해 둘 일을 한 줄로 남겨 보세요.</p>
      ) : (
        <ul className="orbi-list orbi-note-list">
          {notes.map((note) => (
            <li className="orbi-note-row orbi-motion-item" key={note.id}>
              <span>{note.text}</span>
              <EditRecord kind="메모" text={note.text} saving={saving} submit={(text) =>
                save({ ...data, notes: data.notes.map((item) => item.id === note.id ? { ...item, text } : item) })} />
              <button
                className="orbi-icon orbi-flag"
                type="button"
                aria-label={`${note.text} 주간 회고에 표시`}
                aria-pressed={note.forReview}
                aria-disabled={saving}
                title={note.forReview ? '주간 회고 표시 해제' : '주간 회고에 표시'}
                onClick={() => void save({ ...data, notes: data.notes.map((item) => item.id === note.id ? { ...item, forReview: !item.forReview } : item) })}
              >
                <Flag size={16} aria-hidden="true" />
              </button>
              <button className="orbi-icon" type="button" aria-label={`${note.text} 삭제`} title="메모 삭제"
                aria-disabled={saving} onClick={(event) => {
                  if (saving) return;
                  if (event.currentTarget === document.activeElement) noteInput.current?.focus({ preventScroll: true });
                  void save({ ...data, notes: data.notes.filter((item) => item.id !== note.id) },
                    { undo: { kind: 'note', item: note, index: data.notes.indexOf(note) } });
                }}>
                <Trash2 size={15} aria-hidden="true" />
              </button>
            </li>
          ))}
        </ul>
      )}
      <form className="orbi-inline-form orbi-note-form" onSubmit={addNote}>
        <input ref={noteInput} value={draft.text} onChange={(event) => setDraft({ ...draft, text: event.target.value })} aria-label="새 한 줄 메모" placeholder="한 줄 남기기" maxLength={2000} required />
        <button
          className="orbi-icon orbi-flag"
          type="button"
          aria-pressed={draft.forReview}
          aria-label="새 메모를 주간 회고에 표시"
          title="주간 회고에 표시"
          onClick={() => setDraft({ ...draft, forReview: !draft.forReview })}
        >
          <Flag size={16} aria-hidden="true" />
        </button>
        <button className="orbi-button" type="submit" aria-disabled={saving}>저장</button>
      </form>
    </section>
  );
}

function Routines({ data, today, date, saving, save, days, currentWeek }: DayProps & {
  days: string[];
  currentWeek: boolean;
}) {
  const [adding, setAdding] = useState(false);
  const [editing, setEditing] = useState<Routine | null>(null);
  const [formVersion, setFormVersion] = useState(0);
  const latestForm = useRef(0);
  const disclosure = useRef<HTMLButtonElement>(null);
  const formWrap = useRef<HTMLDivElement>(null);
  const latest = latestRoutines(data.routines);
  const active = new Set(latest.filter((routine) => !routine.endsOn).map((routine) => routine.id));
  const activeSeries = new Set(latest.filter((routine) => !routine.endsOn).map(routineSeries));
  const archived = latest.filter((routine) => routine.endsOn);
  const routines = data.routines.filter((routine) => (
    days.some((day) => isScheduled(routine, day)) ||
    (currentWeek && active.has(routine.id))
  ));
  const completed = new Set(data.completions.map(({ routineId, date }) => `${routineId}/${date}`));

  return (
    <section className="orbi-panel orbi-routines" aria-labelledby="orbi-routines-title">
      <div className="orbi-panel-heading">
        <h2 id="orbi-routines-title"><Repeat aria-hidden="true" />주간 루틴</h2>
        {currentWeek && (
          <button
            className="orbi-subtle-button"
            type="button"
            aria-expanded={adding}
            aria-controls="orbi-routine-disclosure"
            ref={disclosure}
            onClick={() => {
              if (!adding) {
                latestForm.current += 1;
                setFormVersion(latestForm.current);
              }
              setAdding(!adding);
            }}
          >
            {adding ? '닫기' : '루틴 추가'}
          </button>
        )}
      </div>
      {currentWeek && <div ref={formWrap} className="orbi-routine-disclosure" id="orbi-routine-disclosure" data-open={adding} inert={!adding}>
        <div>
          <RoutineForm key={formVersion} data={data} date={date} saving={saving} save={save} close={() => {
            if (formVersion !== latestForm.current) return;
            if (formWrap.current?.contains(document.activeElement)) disclosure.current?.focus({ preventScroll: true });
            setAdding(false);
          }} />
        </div>
      </div>}
      <div className="orbi-table-wrap orbi-motion-region" key={days[0]}>
        <table className="orbi-routine-table">
          <caption className="orbi-sr-only">월요일부터 일요일까지의 루틴 완료 상태</caption>
          <thead>
            <tr>
              <th scope="col">루틴</th>
              {days.map((day, index) => <th scope="col" key={day} data-current={day === today}>{weekdays[index]}</th>)}
            </tr>
          </thead>
          <tbody>
            {routines.length === 0 && <tr><td className="orbi-routine-empty" colSpan={8}>이 주에 예정된 루틴이 없어요.</td></tr>}
            {routines.map((routine) => (
              <tr key={routine.id} className="orbi-motion-item">
                <th scope="row">
                  <span className="orbi-routine-name">
                    <span>{routine.title}
                      {currentWeek && active.has(routine.id) && routine.startsOn > today && <small>{formatDate(routine.startsOn)} 시작</small>}
                      {currentWeek && !active.has(routine.id) && activeSeries.has(routineSeries(routine)) && <small>이전 규칙</small>}
                    </span>
                    {currentWeek && active.has(routine.id) && (
                      <span className="orbi-routine-controls">
                        <button className="orbi-icon" type="button" aria-label={`${routine.title} 루틴 수정`}
                          aria-disabled={saving} title="루틴 수정" onClick={() => { if (!saving) setEditing(routine); }}>
                          <Pencil size={14} aria-hidden="true" />
                        </button>
                        <button className="orbi-icon" type="button" aria-label={`${routine.title} 루틴 종료`}
                          aria-disabled={saving} title="루틴 종료" onClick={(event) => {
                            if (saving) return;
                            if (event.currentTarget === document.activeElement) disclosure.current?.focus({ preventScroll: true });
                            // Keep any already recorded dates, even after a clock change or backup restore.
                            const startsAfterToday = routine.startsOn > today;
                            const hasCompletions = data.completions.some((item) => item.routineId === routine.id);
                            const endsOn = startsAfterToday && !hasCompletions ? routine.startsOn : routineRevisionDate(data, routine, today);
                            void save({
                              ...data, routines: data.routines.map((item) => item.id === routine.id ? { ...item, endsOn } : item),
                            }, { undo: { kind: 'routine', item: routine } });
                          }}>
                          <Archive size={14} aria-hidden="true" />
                        </button>
                      </span>
                    )}
                  </span>
                </th>
                {days.map((day) => {
                  const done = completed.has(`${routine.id}/${day}`);
                  return (
                    <td key={day} data-current={day === today}>
                      {!isScheduled(routine, day) ? (
                        <span className="orbi-routine-dash"><span className="orbi-sr-only">일정 없음</span></span>
                      ) : (
                        <button
                          className="orbi-routine-cell"
                          type="button"
                          title={day > today ? '예정' : done ? '완료 해제' : '완료 표시'}
                          aria-label={`${routine.title} ${formatDate(day, true)} 완료`}
                          aria-pressed={done}
                          aria-disabled={saving || undefined}
                          disabled={day > today}
                          onClick={() => void save(toggleCompletion(data, routine.id, day, today))}
                        >
                          <Check size={14} aria-hidden="true" />
                        </button>
                      )}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {currentWeek && archived.length > 0 && (
        <details className="orbi-routine-archive">
          <summary>종료한 루틴 <span>{archived.length}개</span></summary>
          <ul className="orbi-list">
            {archived.map((routine) => (
              <li key={routine.id}>
                <span>{routine.title}</span>
                <button type="button" className="orbi-subtle-button" disabled={saving}
                  aria-label={`${routine.title} 루틴 다시 시작`} onClick={async () => {
                    const next = restartRoutine(data, routine.id, today);
                    if (await save(next)) disclosure.current?.focus({ preventScroll: true });
                  }}>
                  <Play size={13} aria-hidden="true" />다시 시작
                </button>
              </li>
            ))}
          </ul>
        </details>
      )}
      {editing && <RoutineEditor data={data} routine={editing} today={today} saving={saving} save={save} close={() => {
        setEditing(null);
        requestAnimationFrame(() => {
          if (document.activeElement === document.body) disclosure.current?.focus({ preventScroll: true });
        });
      }} />}
    </section>
  );
}

const allWeekdays = [1, 2, 3, 4, 5, 6, 7];

function RoutineWeekdays({ selected, select }: { selected: number[]; select: (days: number[]) => void }) {
  return (
    <div className="orbi-weekday-picker" role="group" aria-label="반복 요일">
      <button className="orbi-day-option" type="button" aria-pressed={selected.length === 7} onClick={() => select(allWeekdays)}>매일</button>
      {allWeekdays.map((day, index) => (
        <button
          key={day}
          className="orbi-day-option"
          type="button"
          aria-pressed={selected.includes(day)}
          aria-label={`${weekdays[index]}요일`}
          onClick={() => select(selected.includes(day) ? selected.filter((item) => item !== day) : [...selected, day].sort((a, b) => a - b))}
        >
          {weekdays[index]}
        </button>
      ))}
    </div>
  );
}

function RoutineEditor({ data, routine, today, saving, save, close }: PlannerViewProps & { routine: Routine; close: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [title, setTitle] = useState(routine.title);
  const [selected, select] = useState(routine.weekdays);
  const [error, setError] = useState(false);
  const applyOn = routineRevisionDate(data, routine, today);
  const changed = title.trim() !== routine.title || allWeekdays.some((day) => selected.includes(day) !== routine.weekdays.includes(day));
  const canSave = changed && Boolean(title.trim()) && selected.length > 0;

  useEffect(() => {
    dialog.current?.showModal();
    dialog.current?.querySelector('input')?.select();
  }, []);

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (saving || !canSave) return;
    const next = reviseRoutine(data, routine.id, { title, weekdays: selected }, today);
    if (await save(next)) dialog.current?.close();
    else setError(true);
  }

  return (
    <dialog ref={dialog} className="orbi-editor" aria-label="루틴 수정" onClose={close}
      onCancel={(event) => { if (saving) event.preventDefault(); }}>
      <form onSubmit={submit}>
        <h2>루틴 수정</h2>
        <div className="orbi-inline-form">
          <input aria-label="루틴 이름" value={title} onChange={(event) => setTitle(event.target.value)} readOnly={saving} maxLength={240} required />
        </div>
        <fieldset disabled={saving}><RoutineWeekdays selected={selected} select={select} /></fieldset>
        <p className="orbi-panel-meta">{formatDate(applyOn, true)}부터 적용</p>
        {error && <p role="alert">변경 사항을 저장하지 못했어요. 다시 시도해 주세요.</p>}
        <div className="orbi-editor-actions">
          <button type="button" className="orbi-subtle-button" disabled={saving} onClick={() => dialog.current?.close()}>취소</button>
          <button type="submit" className="orbi-button" disabled={saving || !canSave}>변경 저장</button>
        </div>
      </form>
    </dialog>
  );
}

function RoutineForm({ data, date, saving, save, close }: Omit<DayProps, 'today'> & { close: () => void }) {
  const [title, setTitle] = useState('');
  const [selected, select] = useState(allWeekdays);

  async function addRoutine(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!title.trim() || selected.length === 0 || saving) return;
    const routine = { id: crypto.randomUUID(), title: title.trim(), startsOn: date, weekdays: selected };
    if (await save({ ...data, routines: [...data.routines, routine] })) close();
  }

  return (
    <form className="orbi-routine-form" id="orbi-routine-form" onSubmit={addRoutine}>
      <fieldset disabled={saving}>
        <p className="orbi-panel-meta">{formatDate(date, true)}부터 시작</p>
        <div className="orbi-inline-form">
          <input value={title} onChange={(event) => setTitle(event.target.value)} aria-label="루틴 이름" placeholder="루틴 이름" maxLength={240} required />
          <button className="orbi-button" type="submit" disabled={selected.length === 0}>만들기</button>
        </div>
        <RoutineWeekdays selected={selected} select={select} />
      </fieldset>
    </form>
  );
}
