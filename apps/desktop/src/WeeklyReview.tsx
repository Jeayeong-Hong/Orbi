import { CalendarDays, ChevronLeft, ChevronRight, Flag, Save } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { offsetDate, progress, weekStart } from './model';
import { useDraft } from './Drafts';
import { formatDate, type PlannerViewProps } from './planner-ui';
import { ReviewFollowUp, ReviewPlan } from './ReviewPlan';

export function WeeklyReview(props: PlannerViewProps & { openDate: (date: string) => void }) {
  const { data, today } = props;
  const currentWeek = weekStart(today);
  const [week, setWeek] = useState(currentWeek);
  const end = offsetDate(week, 6);
  const summary = progress(data, week, end, today);
  const notes = data.notes.filter((note) => note.forReview && note.date >= week && note.date <= end)
    .sort((a, b) => a.date.localeCompare(b.date));

  return (
    <>
      <header className="orbi-page-header orbi-period-header">
        <div>
          <h1>주간 회고</h1>
          <p className="orbi-page-context">{formatDate(week, true)} – {formatDate(end)}</p>
        </div>
        <div className="orbi-period" role="group" aria-label="회고할 주 선택">
          <button className="orbi-icon" type="button" aria-label="이전 회고 주" onClick={() => setWeek(offsetDate(week, -7))}>
            <ChevronLeft size={18} aria-hidden="true" />
          </button>
          <span aria-live="polite"><CalendarDays size={15} aria-hidden="true" />{formatDate(week)} – {formatDate(end)}</span>
          <button className="orbi-icon" type="button" aria-label="다음 회고 주" disabled={week >= currentWeek} onClick={() => setWeek(offsetDate(week, 7))}>
            <ChevronRight size={18} aria-hidden="true" />
          </button>
        </div>
      </header>
      <section className="orbi-panel orbi-review-summary" aria-label="주간 기록 요약">
        <dl>
          <div><dt>완료한 할 일</dt><dd>{summary.taskCompleted} / {summary.taskTotal}개</dd></div>
          <div><dt>완료한 루틴</dt><dd>{summary.completed} / {summary.scheduled}회</dd></div>
        </dl>
      </section>
      <div className="orbi-review-layout orbi-motion-region" key={week}>
        <ReviewEditor {...props} week={week} />
        <aside className="orbi-review-sidebar" aria-label="회고 관련 기록">
          <ReviewFollowUp {...props} week={week} />
          <ReviewPlan {...props} week={week} />
          <section className="orbi-panel orbi-review-notes" aria-labelledby="orbi-review-notes">
            <div className="orbi-panel-heading">
              <h2 id="orbi-review-notes"><Flag aria-hidden="true" />표시한 메모</h2>
              <span className="orbi-panel-meta">{notes.length}개</span>
            </div>
            {notes.length === 0 ? (
              <p className="orbi-quiet-empty">이 주에 회고용으로 표시한 메모가 없어요.</p>
            ) : (
              <ul className="orbi-list orbi-review-note-list">
                {notes.map((note) => (
                  <li key={note.id}>
                    <time dateTime={note.date}>{formatDate(note.date)}</time>
                    <p>{note.text}</p>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </aside>
      </div>
    </>
  );
}

const fields = [
  { name: 'wins', label: '잘한 점', placeholder: '이번 주에 해낸 일을 돌아보세요.' },
  { name: 'change', label: '바꾸고 싶은 점', placeholder: '다르게 해 보고 싶은 점이 있나요?' },
  { name: 'next', label: '다음 주에 할 일', placeholder: '다음 주에 실천할 일을 적어 보세요.' },
] as const;

function ReviewEditor({ data, saving, save, week }: PlannerViewProps & { week: string }) {
  const persisted = data.reviews.find((item) => item.week === week);
  const { value: draft, change, status, submit } = useDraft('review', week, {
    wins: persisted?.wins ?? '', change: persisted?.change ?? '', next: persisted?.next ?? '',
  }, save);
  const [saved, setSaved] = useState(false);
  const changed = fields.some(({ name }) => draft[name] !== (persisted?.[name] ?? ''));

  async function saveReview(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!changed || saving) return;
    const review = { week, ...draft };
    const reviews = persisted
      ? data.reviews.map((item) => item.week === week ? review : item)
      : [...data.reviews, review];
    if (await submit({ ...data, reviews })) setSaved(true);
  }

  return (
    <form className="orbi-panel orbi-review-editor" onSubmit={saveReview} aria-label="주간 회고 작성">
      <fieldset disabled={saving}>
        {fields.map(({ name, label, placeholder }) => (
          <label className="orbi-review-field" key={name}>
            <span>{label}</span>
            <textarea
              rows={3}
              maxLength={12000}
              value={draft[name]}
              placeholder={placeholder}
              onChange={(event) => {
                setSaved(false);
                change({ ...draft, [name]: event.target.value });
              }}
            />
          </label>
        ))}
        <div className="orbi-review-actions">
          <span role="status">{saved && !changed ? '회고를 저장했어요.' : status}</span>
          <button className="orbi-button" type="submit" disabled={!changed}><Save size={16} aria-hidden="true" />회고 저장</button>
        </div>
      </fieldset>
    </form>
  );
}
