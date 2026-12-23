import { CalendarDays, ChartNoAxesColumnIncreasing, ChevronRight, ListTodo, NotebookPen, Orbit, PanelLeft, PanelLeftClose, Undo2, X } from 'lucide-react';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Dashboard } from './Dashboard';
import { localDate, progress, routineSeries, weekStart, type PlannerData } from './model';
import { Records } from './Records';
import { WeeklyReview } from './WeeklyReview';
import { Unfinished } from './Unfinished';
import type { SaveOptions, Undo } from './planner-ui';
import './styles.css';

const destinations = [
  { id: 'today', label: '오늘', icon: CalendarDays },
  { id: 'unfinished', label: '미완료', icon: ListTodo },
  { id: 'review', label: '주간 회고', icon: NotebookPen },
  { id: 'records', label: '달성 기록', icon: ChartNoAxesColumnIncreasing },
] as const;

type Screen = (typeof destinations)[number]['id'];

export default function App({ data, commit, settings, storageNotice }: {
  data: PlannerData;
  commit: (next: PlannerData, draftKey?: string) => Promise<boolean>;
  settings: ReactNode;
  storageNotice: ReactNode;
}) {
  const [{ today, selected }, setCalendar] = useState(() => ({ today: localDate(), selected: null as string | null }));
  const [screen, setScreen] = useState<Screen>('today');
  const [wide, setWide] = useState(() => window.matchMedia('(min-width: 1100px)').matches);
  const [railPreference, setRailPreference] = useState<boolean | null>(null);
  const [annualRecords, setAnnualRecords] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState(false);
  const [undo, setUndo] = useState<Undo | null>(null);
  const writeInProgress = useRef(false);
  const main = useRef<HTMLElement>(null);
  const date = selected ?? today;
  const expanded = railPreference ?? wide;
  const screenLabel = destinations.find(({ id }) => id === screen)?.label;
  const week = progress(data, weekStart(today), today, today);
  const weekRate = week.scheduled ? Math.round(100 * week.completed / week.scheduled) : null;

  useEffect(() => {
    const layout = window.matchMedia('(min-width: 1100px)');
    const syncLayout = () => setWide(layout.matches);
    syncLayout();
    layout.addEventListener('change', syncLayout);
    return () => layout.removeEventListener('change', syncLayout);
  }, []);

  useEffect(() => {
    const refresh = () => {
      const now = localDate();
      const editing = Boolean(document.querySelector('.orbi-editor[open]'));
      setCalendar((current) => {
        if (current.today === now) return current;
        const pinned = current.selected ?? (editing ? current.today : null);
        return { today: now, selected: pinned === now ? null : pinned };
      });
    };
    const timer = window.setInterval(refresh, 1000);
    window.addEventListener('focus', refresh);
    document.addEventListener('visibilitychange', refresh);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener('focus', refresh);
      document.removeEventListener('visibilitychange', refresh);
    };
  }, []);

  function selectDate(day: string) {
    setCalendar({ today, selected: day === today ? null : day });
  }

  async function save(next: PlannerData, options?: SaveOptions) {
    // Each write replaces the snapshot. A second write must use the committed data.
    if (writeInProgress.current || next === data) return false;
    writeInProgress.current = true;
    setSaving(true);
    setSaveError(false);
    try {
      const saved = await commit(next, options?.draftKey);
      if (saved && options?.undo) {
        setUndo(options.undo);
      } else if (saved && undo?.kind === 'task') {
        const { date: deletedDate, carriedFrom, reviewSource } = undo.item;
        const carriedAgain = carriedFrom && next.tasks.some((task) => task.date === deletedDate && task.carriedFrom === carriedFrom);
        const plannedAgain = reviewSource && next.tasks.some((task) => (
          !task.carriedFrom && task.reviewSource?.week === reviewSource.week && task.reviewSource.action === reviewSource.action &&
          !data.tasks.some((previous) => previous.id === task.id)
        ));
        if (carriedAgain || plannedAgain) setUndo(null);
      } else if (saved && undo?.kind === 'routine' &&
        next.routines.some((item) => !item.endsOn && routineSeries(item) === routineSeries(undo.item))) {
        setUndo(null);
      }
      setSaveError(!saved);
      return saved;
    } catch {
      setSaveError(true);
      return false;
    } finally {
      writeInProgress.current = false;
      setSaving(false);
    }
  }

  async function undoLast() {
    if (!undo || saving) return;
    const next = { ...data };
    if (undo.kind === 'task') {
      next.tasks = [...data.tasks];
      next.tasks.splice(undo.index, 0, undo.item);
    } else if (undo.kind === 'note') {
      next.notes = [...data.notes];
      next.notes.splice(undo.index, 0, undo.item);
    } else {
      next.routines = data.routines.map((item) => item.id === undo.item.id ? undo.item : item);
    }
    if (await save(next)) {
      setUndo(null);
      main.current?.focus({ preventScroll: true });
    }
  }

  function navigate(destination: Screen) {
    if (destination === screen) return;
    setScreen(destination);
    requestAnimationFrame(() => main.current?.focus());
  }

  function openRecordDate(day: string) {
    selectDate(day);
    navigate('today');
  }

  const viewProps = { data, today, saving, save };

  return (
    <div className="orbi-shell" lang="ko" data-expanded={expanded}>
      <a className="orbi-skip" href="#orbi-main">본문으로 건너뛰기</a>
      <aside className="orbi-rail">
        <div className="orbi-brand" aria-label="Orbi">
          <span className="orbi-brand-mark"><Orbit size={20} aria-hidden="true" /></span>
          <span className="orbi-rail-label" aria-hidden="true">Orbi</span>
        </div>
        {expanded && <p className="orbi-rail-caption">개인 플래너</p>}
        <nav id="orbi-navigation" className="orbi-nav" aria-label="주 메뉴">
          {destinations.map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              type="button"
              className="orbi-rail-button"
              aria-label={label}
              aria-current={screen === id ? 'page' : undefined}
              title={expanded ? undefined : label}
              onClick={() => {
                if (id === 'today') selectDate(today);
                navigate(id);
              }}
            >
              <span className="orbi-nav-icon"><Icon size={18} aria-hidden="true" /></span>
              <span className="orbi-rail-label" aria-hidden="true">{label}</span>
            </button>
          ))}
        </nav>
        {expanded && <div className="orbi-rail-progress">
          <p>이번 주 루틴</p>
          <div><strong>{weekRate === null ? '—' : `${weekRate}%`}</strong><span>{week.completed} / {week.scheduled}회</span></div>
          {weekRate !== null && <progress aria-label="이번 주 루틴 달성률" value={weekRate} max={100} />}
        </div>}
        <button
          className="orbi-rail-button orbi-rail-toggle"
          type="button"
          aria-controls="orbi-navigation"
          aria-expanded={expanded}
          aria-label={expanded ? '메뉴 접기' : '메뉴 펼치기'}
          title={expanded ? '메뉴 접기' : '메뉴 펼치기'}
          onClick={() => setRailPreference(!expanded)}
        >
          {expanded ? <PanelLeftClose size={19} aria-hidden="true" /> : <PanelLeft size={19} aria-hidden="true" />}
          <span className="orbi-rail-label" aria-hidden="true">{expanded ? '메뉴 접기' : '메뉴 펼치기'}</span>
        </button>
      </aside>
      <main id="orbi-main" className="orbi-main" ref={main} tabIndex={-1}>
        <header className="orbi-topbar">
          <p className="orbi-breadcrumb">
            <span>내 워크스페이스</span><ChevronRight size={14} aria-hidden="true" /><span>{screenLabel}</span>
          </p>
          {settings}
        </header>
        {storageNotice}
        {saveError && <p className="orbi-save-error orbi-motion-region" role="alert">저장할 수 없어요. 다시 시도해 주세요.</p>}
        <div className="orbi-screen" data-screen={screen} key={screen}>
          {screen === 'today' && <Dashboard {...viewProps} date={date} selectDate={selectDate} openRecords={(annual) => {
            setAnnualRecords(annual);
            navigate('records');
          }} />}
          {screen === 'review' && <WeeklyReview {...viewProps} openDate={openRecordDate} />}
          {screen === 'unfinished' && <Unfinished {...viewProps} openDate={openRecordDate} />}
          {screen === 'records' && <Records data={data} today={today} openDate={openRecordDate} initiallyAnnual={annualRecords} />}
        </div>
        {undo && (
          <div className="orbi-undo orbi-motion-region">
            <span role="status">{undo.kind === 'routine' ? '루틴을 종료했어요.' : undo.kind === 'note' ? '메모를 삭제했어요.' : '할 일을 삭제했어요.'}</span>
            <button type="button" className="orbi-subtle-button" disabled={saving} onClick={undoLast}>
              <Undo2 size={15} aria-hidden="true" />실행 취소
            </button>
            <button type="button" className="orbi-icon" aria-label="알림 닫기" onClick={() => {
              setUndo(null);
              main.current?.focus({ preventScroll: true });
            }}><X size={16} aria-hidden="true" /></button>
          </div>
        )}
      </main>
    </div>
  );
}
