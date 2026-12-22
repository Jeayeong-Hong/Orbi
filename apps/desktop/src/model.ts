export type Task = { id: string; date: string; title: string; completed: boolean; pinned: boolean; carriedFrom?: string; dueOn?: string };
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

export function isPlannerDate(date: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || date < "0001-01-01" || date > "9998-12-31") return false;
  const parsed = new Date(date);
  return !Number.isNaN(parsed.valueOf()) && parsed.toISOString().slice(0, 10) === date;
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

export function reorderTasks(tasks: Task[], sourceId: string, targetId: string, position: "before" | "after"): Task[] {
  if (sourceId === targetId) return tasks;
  const source = tasks.find((task) => task.id === sourceId);
  if (!source) return tasks;

  const inGroup = (task: Task) => task.date === source.date && task.pinned === source.pinned;
  const group = tasks.filter(inGroup);
  const sourceIndex = group.indexOf(source);
  const targetIndex = group.findIndex((task) => task.id === targetId);
  if (targetIndex === -1) return tasks;

  const targetAfterRemoval = sourceIndex < targetIndex ? targetIndex - 1 : targetIndex;
  const insertionIndex = position === "after" ? targetAfterRemoval + 1 : targetAfterRemoval;
  if (insertionIndex === sourceIndex) return tasks;

  group.splice(sourceIndex, 1);
  group.splice(insertionIndex, 0, source);
  const ordered = group.values();
  return tasks.map((task) => inGroup(task) ? (ordered.next().value ?? task) : task);
}

export function updateTask(tasks: Task[], id: string, fields: { title: string; date: string; dueOn?: string }): Task[] {
  const title = fields.title.trim();
  const { date, dueOn } = fields;
  if (!title || title.length > 240 || (dueOn !== undefined && !isPlannerDate(dueOn))) return tasks;

  const task = tasks.find((entry) => entry.id === id);
  if (!task) return tasks;
  const { dueOn: previousDueOn, ...record } = task;
  if (task.date === date && task.title === title && previousDueOn === dueOn) return tasks;
  if (task.date !== date) {
    if (task.completed || !isPlannerDate(date)) return tasks;
    const duplicate = tasks.some((entry) => entry.date === date && (
      entry.id === task.carriedFrom || entry.carriedFrom === task.id ||
      (task.carriedFrom !== undefined && entry.carriedFrom === task.carriedFrom)
    ));
    if (duplicate) return tasks;
  }

  const updated = { ...record, title, date, ...(dueOn === undefined ? {} : { dueOn }) };
  return tasks.map((entry) => entry === task ? updated : entry);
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
