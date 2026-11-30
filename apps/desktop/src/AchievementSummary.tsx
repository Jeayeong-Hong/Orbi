import { useState } from "react";
import { ArrowUpRight, ChartNoAxesColumnIncreasing } from "lucide-react";
import { progress, type PlannerData } from "./model";

export function AchievementSummary({ data, today, open }: { data: PlannerData; today: string; open: (annual: boolean) => void }) {
  const [annual, setAnnual] = useState(false);
  const start = annual ? `${today.slice(0, 4)}-01-01` : `${today.slice(0, 7)}-01`;
  const { scheduled, completed, taskTotal, taskCompleted } = progress(data, start, today, today);
  const rate = scheduled ? `${Math.round(100 * completed / scheduled)}%` : "—";

  return (
    <section className="orbi-panel orbi-achievement-summary" aria-labelledby="orbi-achievement-summary">
      <div className="orbi-panel-heading">
        <h2 id="orbi-achievement-summary"><ChartNoAxesColumnIncreasing aria-hidden="true" />달성 기록</h2>
        <div className="orbi-record-controls">
          <div className="orbi-period orbi-record-modes" role="group" aria-label="달성 기록 기간">
            <button className="orbi-day-option" type="button" aria-pressed={!annual} onClick={() => setAnnual(false)}>이번 달</button>
            <button className="orbi-day-option" type="button" aria-pressed={annual} onClick={() => setAnnual(true)}>올해</button>
          </div>
          <button className="orbi-subtle-button" type="button" onClick={() => open(annual)}>자세히 <ArrowUpRight size={14} aria-hidden="true" /></button>
        </div>
      </div>
      <div className="orbi-metrics">
        <div className="orbi-metric">
          <span>루틴 달성률</span>
          <strong className="orbi-motion-region" key={rate} aria-label={scheduled ? undefined : "기록 없음"}>{rate}</strong>
          <span>{completed} / {scheduled}회 완료</span>
        </div>
        <div className="orbi-metric">
          <span>할 일</span>
          <strong className="orbi-motion-region" key={`${taskCompleted}/${taskTotal}`}>{taskCompleted}<small> / {taskTotal}</small></strong>
          <span>계획한 할 일 중 완료</span>
        </div>
      </div>
    </section>
  );
}
