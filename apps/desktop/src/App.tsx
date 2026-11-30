import { CalendarDays, ChartNoAxesColumnIncreasing, NotebookPen, Orbit, PanelLeft, PanelLeftClose } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { AchievementSummary } from './AchievementSummary';
import { Dashboard } from './Dashboard';
import { localDate, type PlannerData } from './model';
import { Records } from './Records';
import { WeeklyReview } from './WeeklyReview';
import './styles.css';

const destinations = [
  { id: 'today', label: '오늘', icon: CalendarDays },
  { id: 'review', label: '주간 회고', icon: NotebookPen },
  { id: 'records', label: '달성 기록', icon: ChartNoAxesColumnIncreasing },
] as const;

type Screen = (typeof destinations)[number]['id'];

export default function App({ data, commit }: {
  data: PlannerData;
  commit: (next: PlannerData) => Promise<boolean>;
}) {
  const [today, setToday] = useState(localDate);
  const [screen, setScreen] = useState<Screen>('today');
  const [historicalDate, setHistoricalDate] = useState<string | null>(null);
  const [expanded, setExpanded] = useState(false);
  const [annualRecords, setAnnualRecords] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState(false);
  const writeInProgress = useRef(false);
  const main = useRef<HTMLElement>(null);
  const date = historicalDate ?? today;

  useEffect(() => {
    const refresh = () => setToday(localDate());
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
    setHistoricalDate(day === today ? null : day);
  }

  async function save(next: PlannerData) {
    // Each write replaces the snapshot. A second write must use the committed data.
    if (writeInProgress.current || next === data) return false;
    writeInProgress.current = true;
    setSaving(true);
    setSaveError(false);
    try {
      const saved = await commit(next);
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
        <nav id="orbi-navigation" className="orbi-nav" aria-label="주 메뉴">
          {destinations.map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              type="button"
              className="orbi-rail-button"
              aria-label={label}
              aria-current={screen === id ? 'page' : undefined}
              title={expanded ? undefined : label}
              onClick={() => navigate(id)}
            >
              <Icon size={19} aria-hidden="true" />
              <span className="orbi-rail-label" aria-hidden="true">{label}</span>
            </button>
          ))}
        </nav>
        <button
          className="orbi-rail-button orbi-rail-toggle"
          type="button"
          aria-controls="orbi-navigation"
          aria-expanded={expanded}
          aria-label={expanded ? '메뉴 접기' : '메뉴 펼치기'}
          title={expanded ? '메뉴 접기' : '메뉴 펼치기'}
          onClick={() => setExpanded((open) => !open)}
        >
          {expanded ? <PanelLeftClose size={19} aria-hidden="true" /> : <PanelLeft size={19} aria-hidden="true" />}
          <span className="orbi-rail-label" aria-hidden="true">메뉴 접기</span>
        </button>
      </aside>
      <main id="orbi-main" className="orbi-main" ref={main} tabIndex={-1}>
        {saveError && <p className="orbi-save-error orbi-motion-region" role="alert">저장할 수 없어요. 다시 시도해 주세요.</p>}
        <div className="orbi-screen" data-screen={screen} key={screen}>
          {screen === 'today' && <>
            <Dashboard {...viewProps} date={date} draftKey={historicalDate ?? 'today'} selectDate={selectDate} />
            <AchievementSummary data={data} today={today} open={(annual) => {
              setAnnualRecords(annual);
              navigate('records');
            }} />
          </>}
          {screen === 'review' && <WeeklyReview {...viewProps} />}
          {screen === 'records' && <Records data={data} today={today} openDate={openRecordDate} initiallyAnnual={annualRecords} />}
        </div>
      </main>
    </div>
  );
}
