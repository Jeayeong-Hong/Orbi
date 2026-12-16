import { useState, type CSSProperties } from "react";
import { ArrowUpRight, ChartNoAxesColumnIncreasing } from "lucide-react";
import { progress, type PlannerData } from "./model";

export function AchievementSummary({ data, today, open }: { data: PlannerData; today: string; open: (annual: boolean) => void }) {
  const [annual, setAnnual] = useState(false);
  const start = annual ? `${today.slice(0, 4)}-01-01` : `${today.slice(0, 7)}-01`;
  const { scheduled, completed, taskTotal, taskCompleted } = progress(data, start, today, today);
  const rate = scheduled ? Math.round(100 * completed / scheduled) : null;

  return (
    <section className="orbi-panel orbi-achievement-summary" aria-labelledby="orbi-achievement-summary">
      <div className="orbi-panel-heading">
        <h2 id="orbi-achievement-summary"><ChartNoAxesColumnIncreasing aria-hidden="true" />달성 기록</h2>
        <button className="orbi-subtle-button" type="button" onClick={() => open(annual)}>자세히 <ArrowUpRight size={14} aria-hidden="true" /></button>
      </div>
      <div className="orbi-summary-period" role="group" aria-label="달성 기록 기간">
        <button type="button" aria-pressed={!annual} onClick={() => setAnnual(false)}>이번 달</button>
        <button type="button" aria-pressed={annual} onClick={() => setAnnual(true)}>올해</button>
      </div>
      <div className="orbi-summary-metrics">
        <div className="orbi-summary-routine">
          <div className="orbi-summary-ring" style={{ "--orbi-rate": `${rate ?? 0}%` } as CSSProperties}>
            <strong className="orbi-motion-region" key={rate} aria-label={rate === null ? "기록 없음" : undefined}>{rate === null ? "—" : `${rate}%`}</strong>
          </div>
          <div><span>루틴 달성률</span><br /><span>{completed} / {scheduled}회</span></div>
        </div>
        <div className="orbi-summary-tasks">
          <strong className="orbi-motion-region" key={`${taskCompleted}/${taskTotal}`}>{taskCompleted} / {taskTotal}</strong>
          <span>완료한 할 일</span>
        </div>
      </div>
    </section>
  );
}
