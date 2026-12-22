export type Task = {
  id: string;
  date: string;
  title: string;
  completed: boolean;
  pinned: boolean;
  carriedFrom?: string;
  dueOn?: string;
  reviewSource?: { week: string; action: string };
};
export type Note = { id: string; date: string; text: string; forReview: boolean };
export type Routine = { id: string; seriesId?: string; title: string; startsOn: string; endsOn?: string; weekdays: number[] };
export type Completion = { routineId: string; date: string };
export type RoutineTotal = { id: string; title: string; scheduled: number; completed: number };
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

export function routineSeries(routine: Routine): string {
  return routine.seriesId ?? routine.id;
}

export function latestRoutines(routines: Routine[]): Routine[] {
  const latest = new Map<string, Routine>();
  for (const routine of routines) {
    const series = routineSeries(routine);
    const previous = latest.get(series);
    // A zero-length historical record cannot replace a version effective beyond it.
    const endsLater = previous?.endsOn !== undefined && (routine.endsOn === undefined ||
      routine.endsOn > previous.endsOn || (routine.endsOn === previous.endsOn && routine.startsOn >= previous.startsOn));
    if (!previous || endsLater) {
      latest.set(series, routine);
    }
  }
  return [...latest.values()];
}

export function routineRevisionDate(data: PlannerData, routine: Routine, today: string): string {
  let lastCompletion: string | undefined;
  for (const completion of data.completions) {
    if (completion.routineId === routine.id && (lastCompletion === undefined || completion.date > lastCompletion)) {
      lastCompletion = completion.date;
    }
  }
  if (routine.startsOn > today && lastCompletion === undefined) return routine.startsOn;

  // A restored backup or a clock change can leave completions after today.
  return offsetDate(lastCompletion !== undefined && lastCompletion > today ? lastCompletion : today, 1);
}

export function reviseRoutine(data: PlannerData, id: string, fields: { title: string; weekdays: number[] }, today: string): PlannerData {
  const routine = latestRoutines(data.routines).find((entry) => entry.id === id);
  if (!routine || routine.endsOn !== undefined) return data;

  const title = fields.title.trim();
  const weekdays = [...fields.weekdays];
  if (!title || title.length > 240 || weekdays.length === 0 || new Set(weekdays).size !== weekdays.length ||
    weekdays.some((day) => !Number.isInteger(day) || day < 1 || day > 7)) return data;
  if (title === routine.title && weekdays.length === routine.weekdays.length &&
    weekdays.every((day) => routine.weekdays.includes(day))) return data;

  const startsOn = routineRevisionDate(data, routine, today);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(startsOn)) return data;
  if (startsOn === routine.startsOn) {
    const updated = { ...routine, title, weekdays };
    return { ...data, routines: data.routines.map((entry) => entry === routine ? updated : entry) };
  }

  const successor = { id: globalThis.crypto.randomUUID(), seriesId: routineSeries(routine), title, startsOn, weekdays };
  const history = data.routines.map((entry) => entry === routine ? { ...entry, endsOn: startsOn } : entry);
  return { ...data, routines: [...history, successor] };
}

export function restartRoutine(data: PlannerData, id: string, today: string): PlannerData {
  const routine = latestRoutines(data.routines).find((entry) => entry.id === id);
  if (!routine?.endsOn) return data;

  const startsOn = routine.endsOn > today ? routine.endsOn : today;
  const successor = {
    id: globalThis.crypto.randomUUID(), seriesId: routineSeries(routine),
    title: routine.title, startsOn, weekdays: routine.weekdays,
  };
  return { ...data, routines: [...data.routines, successor] };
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
  const totals = new Map<string, RoutineTotal>();
  let scheduled = 0;
  let completed = 0;
  for (let date = start; date <= end; date = offsetDate(date, 1)) {
    const routines = date <= today ? data.routines.filter((routine) => isScheduled(routine, date)) : [];
    let count = 0;
    for (const routine of routines) {
      const id = routineSeries(routine);
      const total = totals.get(id) ?? { id, title: routine.title, scheduled: 0, completed: 0 };
      total.title = routine.title;
      total.scheduled += 1;
      if (completionKeys.has(`${routine.id}:${date}`)) {
        count += 1;
        total.completed += 1;
      }
      totals.set(id, total);
    }
    days.push({ date, scheduled: routines.length, completed: count });
    scheduled += routines.length;
    completed += count;
  }
  const tasks = data.tasks.filter(({ date }) => date >= start && date <= end && date <= today);
  return {
    scheduled,
    completed,
    taskTotal: tasks.length,
    taskCompleted: tasks.filter((task) => task.completed).length,
    routineTotals: [...totals.values()],
    days,
  };
}
