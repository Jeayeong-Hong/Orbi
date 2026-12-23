import { isPlannerDate, offsetDate, type PlannerData, type Task } from './model';

export function reviewActionTitles(data: PlannerData, week: string): string[] {
  const review = data.reviews.find((entry) => entry.week === week);
  if (!review) return [];
  const titles = review.next.split(/\r?\n/).map((line) => line.trim().replace(/^(?:[-*•]|\d+[.)])\s+/, '').trim());
  return [...new Set(titles.filter(Boolean))];
}

export function linkedReviewTasks(data: PlannerData, week: string): Map<string, Task> {
  const linked = new Map<string, Task>();
  for (const task of data.tasks) {
    if (task.reviewSource?.week !== week) continue;
    const key = task.reviewSource.action;
    const previous = linked.get(key);
    // A completed carryover represents the action even if the original day is still unchecked.
    if (!previous || (task.completed && !previous.completed) ||
      (task.completed === previous.completed && task.date > previous.date)) {
      linked.set(key, task);
    }
  }
  return linked;
}

export function scheduleReviewAction(data: PlannerData, week: string, action: string, date: string, today: string): PlannerData {
  if (!isPlannerDate(week) || !isPlannerDate(date) || date < today || action.length > 240) return data;
  if (date < offsetDate(week, 7) || date > offsetDate(week, 13)) return data;
  if (!reviewActionTitles(data, week).includes(action) || linkedReviewTasks(data, week).has(action)) return data;
  const task = {
    id: globalThis.crypto.randomUUID(), title: action, date, completed: false, pinned: false,
    reviewSource: { week, action },
  };
  return { ...data, tasks: [...data.tasks, task] };
}
