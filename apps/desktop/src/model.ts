export type Task = { id: string; date: string; title: string; completed: boolean; pinned: boolean; carriedFrom?: string };
export type Note = { id: string; date: string; text: string; forReview: boolean };
export type Routine = { id: string; title: string; startsOn: string; endsOn?: string; weekdays: number[] };
export type Completion = { routineId: string; date: string };
export type Review = { week: string; wins: string; change: string; next: string };
export type PlannerData = { tasks: Task[]; notes: Note[]; routines: Routine[]; completions: Completion[]; reviews: Review[] };

export function localDate(now = new Date()) {
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${now.getFullYear()}-${month}-${day}`;
}

// Use UTC only for arithmetic on civil dates, independent of local DST transitions.
export function offsetDate(date: string, days: number) {
  const value = new Date(date);
  value.setUTCDate(value.getUTCDate() + days);
  return value.toISOString().slice(0, 10);
}

function weekday(date: string) {
  return new Date(date).getUTCDay() || 7;
}

export function weekStart(date: string) {
  return offsetDate(date, 1 - weekday(date));
}

export function weekDates(date: string) {
  const start = weekStart(date);
  return Array.from({ length: 7 }, (_, day) => offsetDate(start, day));
}

export function isScheduled(routine: Routine, date: string) {
  return date >= routine.startsOn && (!routine.endsOn || date < routine.endsOn) && routine.weekdays.includes(weekday(date));
}

export function carryTask(data: PlannerData, taskId: string, date: string): PlannerData {
  const source = data.tasks.find((task) => task.id === taskId);
  if (!source || source.completed || source.date >= date) return data;
  if (data.tasks.some((task) => task.date === date && task.carriedFrom === source.id)) return data;

  const carried = { ...source, id: globalThis.crypto.randomUUID(), date, pinned: false, carriedFrom: source.id };
  return { ...data, tasks: [...data.tasks, carried] };
}

export function toggleCompletion(data: PlannerData, routineId: string, date: string, today = localDate()): PlannerData {
  const routine = data.routines.find((entry) => entry.id === routineId);
  if (!routine || date > today || !isScheduled(routine, date)) return data;

  const matches = (entry: Completion) => entry.routineId === routineId && entry.date === date;
  const completions = data.completions.some(matches)
    ? data.completions.filter((entry) => !matches(entry))
    : [...data.completions, { routineId, date }];
  return { ...data, completions };
}

export function progress(data: PlannerData, start: string, end: string, today = localDate()) {
  const days: { date: string; scheduled: number; completed: number }[] = [];
  const completionKeys = new Set(data.completions.map(({ routineId, date }) => `${routineId}:${date}`));
  let scheduled = 0;
  let completed = 0;
  for (let date = start; date <= end; date = offsetDate(date, 1)) {
    const routines = date <= today ? data.routines.filter((routine) => isScheduled(routine, date)) : [];
    const count = routines.filter(({ id }) => completionKeys.has(`${id}:${date}`)).length;
    days.push({ date, scheduled: routines.length, completed: count });
    scheduled += routines.length;
    completed += count;
  }
  const tasks = data.tasks.filter(({ date }) => date >= start && date <= end && date <= today);
  return { scheduled, completed, taskTotal: tasks.length, taskCompleted: tasks.filter((task) => task.completed).length, days };
}
