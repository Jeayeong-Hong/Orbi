import { assert, describe, expect, it } from "vitest";
import {
  carryTask, isPlannerDate, isScheduled, latestRoutines, localDate, offsetDate, progress, reorderTasks, restartRoutine,
  reviseRoutine, routineRevisionDate, routineSeries, toggleCompletion, updateTask, weekStart,
  type PlannerData, type Task,
} from "./model";

const open: Task = { id: "open", title: "Read", date: "2025-12-31", dueOn: "2026-01-02", completed: false, pinned: true };
const done: Task = { id: "done", title: "Review", date: "2026-01-01", completed: true, pinned: false };
const closedRoutine = { id: "old", title: "Walk", weekdays: [3, 5], startsOn: "2025-12-01", endsOn: "2026-01-03" };
const activeRoutine = { id: "new", title: "Read", weekdays: [4, 7], startsOn: "2026-01-01" };

const data: PlannerData = {
  tasks: [
    open,
    done,
    { id: "future", title: "Plan", date: "2026-01-05", completed: false, pinned: false },
  ],
  routines: [closedRoutine, activeRoutine],
  completions: [
    { routineId: "old", date: "2025-12-31" },
    { routineId: "new", date: "2026-01-01" },
  ],
  notes: [],
  reviews: [],
};

describe("desktop planner", () => {
  it("keeps civil dates across weeks, years and leap days", () => {
    expect(localDate(new Date(2026, 10, 30, 0, 15))).toBe("2026-11-30");
    expect(weekStart("2026-01-01")).toBe("2025-12-29");
    expect(offsetDate("2028-02-28", 1)).toBe("2028-02-29");
  });

  it("accepts real planner dates within the supported years", () => {
    for (const date of ["0001-01-01", "2000-02-29", "9998-12-31"]) expect(isPlannerDate(date), date).toBe(true);
    for (const date of ["0000-12-31", "1900-02-29", "2026-04-31", "2026-1-01", "2026-01-01\n", "9999-01-01"]) {
      expect(isPlannerDate(date), date).toBe(false);
    }
  });

  it("counts past scheduled occurrences after archive and excludes future activity", () => {
    const summary = progress(data, "2025-12-29", "2026-01-05", "2026-01-02");
    expect(summary).toMatchObject({ scheduled: 3, completed: 2, taskTotal: 2, taskCompleted: 1 });
    expect(summary.days.find((day) => day.date === "2026-01-02")).toMatchObject({ scheduled: 1, completed: 0 });
    expect(summary.days.find((day) => day.date === "2026-01-04")).toMatchObject({ scheduled: 0, completed: 0 });
    expect(progress(data, "2026-01-03", "2026-01-31", "2026-01-31").scheduled).toBe(8);
  });

  it("carries unfinished work without changing history or duplicating the destination", () => {
    const next = carryTask(data, "open", "2026-01-01");
    expect(next.tasks).toHaveLength(4);
    expect(next.tasks[0]).toEqual(data.tasks[0]);
    expect(next.tasks.at(-1)).toMatchObject({
      title: "Read", date: "2026-01-01", dueOn: "2026-01-02", completed: false, pinned: false, carriedFrom: "open",
    });
    expect(carryTask(next, "open", "2026-01-01")).toBe(next);
    expect(carryTask(data, "done", "2026-01-02")).toBe(data);
  });

  it("moves a task without changing its identity, pin or deadline and can clear the deadline", () => {
    const moved = updateTask(data.tasks, open.id, { title: "  Read again  ", date: "2026-01-03", dueOn: open.dueOn });
    expect(moved[0]).toEqual({ ...open, title: "Read again", date: "2026-01-03" });
    expect(moved[1]).toBe(done);
    const cleared = updateTask(moved, open.id, { title: "Read again", date: "2026-01-03" });
    expect(cleared[0]).not.toHaveProperty("dueOn");
    expect(updateTask(cleared, open.id, { title: " Read again ", date: "2026-01-03" })).toBe(cleared);
  });

  it("protects completion history while allowing other edits on a completed task", () => {
    const fields = { title: "Review notes", date: done.date, dueOn: "2025-12-30" };
    expect(updateTask(data.tasks, done.id, { ...fields, date: "2026-01-02" })).toBe(data.tasks);
    expect(updateTask(data.tasks, done.id, fields)[1]).toEqual({ ...done, ...fields });
    for (const invalid of [{ date: "2026-02-30" }, { dueOn: "2026-11-31" }, { title: "  " }, { title: "x".repeat(241) }]) {
      expect(updateTask(data.tasks, open.id, { ...fields, ...invalid })).toBe(data.tasks);
    }
    expect(updateTask(data.tasks, "missing", fields)).toBe(data.tasks);
  });

  it("rejects moving a carried task to a date that already has a copy of the same source", () => {
    const carried = { ...open, id: "first-copy", date: "2026-01-01", carriedFrom: open.id };
    const duplicate = { ...carried, id: "second-copy", date: "2026-01-02", completed: true };
    const tasks = [open, carried, duplicate];
    expect(updateTask(tasks, open.id, { ...open, date: carried.date })).toBe(tasks);
    expect(updateTask(tasks, carried.id, { ...carried, date: open.date })).toBe(tasks);
    expect(updateTask(tasks, carried.id, { ...carried, date: duplicate.date })).toBe(tasks);
    expect(updateTask(tasks, carried.id, { ...carried, date: "2026-01-03" })[1]).toEqual({ ...carried, date: "2026-01-03" });
  });

  it("reorders the same day and pin group without shifting unrelated tasks", () => {
    const sameDayUnpinned = { ...open, id: "unpinned", pinned: false };
    const middle = { ...open, id: "middle" };
    const last = { ...open, id: "last" };
    const tasks = [open, sameDayUnpinned, middle, done, last];
    const moved = reorderTasks(tasks, last.id, open.id, "before");
    [last, sameDayUnpinned, open, done, middle].forEach((task, index) => expect(moved[index]).toBe(task));
    const movedBack = reorderTasks(moved, last.id, middle.id, "after");
    tasks.forEach((task, index) => expect(movedBack[index]).toBe(task));
    expect(reorderTasks(tasks, middle.id, open.id, "after")).toBe(tasks);
    for (const invalidTarget of [open.id, sameDayUnpinned.id, done.id, "missing"]) {
      expect(reorderTasks(tasks, open.id, invalidTarget, "before")).toBe(tasks);
    }
  });

  it("toggles only scheduled dates that have arrived", () => {
    expect(toggleCompletion(data, "old", "2026-01-03", "2026-01-03")).toBe(data);
    expect(toggleCompletion(data, "new", "2026-01-04", "2026-01-03")).toBe(data);
    const next = toggleCompletion(data, "old", "2026-01-02", "2026-01-02");
    expect(next.completions).toContainEqual({ routineId: "old", date: "2026-01-02" });
    expect(toggleCompletion(next, "old", "2026-01-02", "2026-01-02").completions).toEqual(data.completions);
  });

  it("revises an active routine after today and re-edits its pending version in place", () => {
    const routine = activeRoutine;
    const fields = { title: "  Read again  ", weekdays: [4, 5] };
    const revised = reviseRoutine(data, routine.id, fields, "2026-01-01");
    const pending = latestRoutines(revised.routines)[1];
    assert(pending);

    expect(routineSeries(routine)).toBe(routine.id);
    expect(routineRevisionDate(data, routine, "2026-01-01")).toBe("2026-01-02");
    expect(revised.routines[1]).toEqual({ ...routine, endsOn: "2026-01-02" });
    expect(pending.id).not.toBe(routine.id);
    expect(pending).toMatchObject({ seriesId: routine.id, title: "Read again", weekdays: [4, 5], startsOn: "2026-01-02" });
    expect(revised.completions).toBe(data.completions);
    expect(progress(revised, "2026-01-01", "2026-01-01", "2026-01-01")).toEqual(
      progress(data, "2026-01-01", "2026-01-01", "2026-01-01"),
    );
    expect(routineRevisionDate(revised, pending, "2026-01-01")).toBe(pending.startsOn);
    expect(reviseRoutine(revised, pending.id, { ...fields, weekdays: [5, 4] }, "2026-01-01")).toBe(revised);

    const edited = reviseRoutine(revised, pending.id, { title: "Read more", weekdays: [5] }, "2026-01-01");
    expect(edited.routines).toEqual([
      closedRoutine, revised.routines[1], { ...pending, title: "Read more", weekdays: [5] },
    ]);
    expect(reviseRoutine(edited, routine.id, fields, "2026-01-01")).toBe(edited);
    for (const invalid of [{ title: " " }, { title: "a".repeat(241) }, { weekdays: [] }, { weekdays: [3, 3] }, { weekdays: [0, 8] }, { weekdays: [2.5] }]) {
      expect(reviseRoutine(edited, pending.id, { ...fields, ...invalid }, "2026-01-01")).toBe(edited);
    }

    const completed = toggleCompletion(edited, pending.id, "2026-01-02", "2026-01-02");
    const next = reviseRoutine(completed, pending.id, { title: "Read daily", weekdays: [5, 6, 7] }, "2026-01-02");
    const successor = latestRoutines(next.routines)[1];
    assert(successor);
    expect(successor.id).not.toBe(pending.id);
    expect(successor).toMatchObject({ seriesId: routine.id, startsOn: "2026-01-03" });
    expect(next.routines[2]).toMatchObject({ id: pending.id, title: "Read more", endsOn: "2026-01-03" });
    expect(next.completions).toContainEqual({ routineId: pending.id, date: "2026-01-02" });
  });

  it("splits after all stored completions even when the version has yet to start", () => {
    const routine = activeRoutine;
    const completions = [...data.completions, { routineId: routine.id, date: "2026-01-04" }];
    const original = { ...data, completions };
    const revised = reviseRoutine(original, routine.id, { title: "Read on Mondays", weekdays: [1] }, "2025-12-31");
    const successor = latestRoutines(revised.routines)[1];
    assert(successor);

    expect(routineRevisionDate(original, routine, "2025-12-31")).toBe("2026-01-05");
    expect(revised.completions).toBe(completions);
    expect(revised.routines[1]).toEqual({ ...routine, endsOn: "2026-01-05" });
    expect(successor).toMatchObject({ seriesId: routine.id, startsOn: "2026-01-05" });
    expect(successor.id).not.toBe(routine.id);
    expect(progress(revised, "2026-01-04", "2026-01-05", "2026-01-05")).toMatchObject({ scheduled: 2, completed: 1 });
  });

  it("restarts the latest closed version without scheduling dates in the gap", () => {
    const closed = closedRoutine;
    const restarted = restartRoutine(data, closed.id, "2026-01-08");
    const successor = latestRoutines(restarted.routines)[0];
    assert(successor);

    expect(restarted.routines[0]).toBe(closed);
    expect(restarted.completions).toBe(data.completions);
    expect(successor).toMatchObject({ seriesId: closed.id, title: closed.title, weekdays: closed.weekdays, startsOn: "2026-01-08" });
    expect(successor.id).not.toBe(closed.id);
    expect(successor.endsOn).toBeUndefined();
    expect(isScheduled(successor, "2026-01-07")).toBe(false);
    expect(isScheduled(successor, "2026-01-09")).toBe(true);
    expect(restartRoutine(restarted, closed.id, "2026-01-08")).toBe(restarted);
    expect(restartRoutine(restarted, successor.id, "2026-01-08")).toBe(restarted);
    expect(latestRoutines(restartRoutine(data, closed.id, "2026-01-02").routines)[0]?.startsOn).toBe(closed.endsOn);
  });

  it("selects versions by effective date while preserving the first position of each series", () => {
    const empty = { ...closedRoutine, startsOn: "2026-01-03", endsOn: "2026-01-03" };
    const unrelated = activeRoutine;
    const restarted = restartRoutine({ ...data, routines: [empty, unrelated], completions: [] }, empty.id, "2026-01-03");
    const [successor] = latestRoutines(restarted.routines);
    assert(successor);
    expect(successor).toMatchObject({ seriesId: empty.id, startsOn: empty.startsOn });
    expect(successor.id).not.toBe(empty.id);
    expect(latestRoutines([successor, unrelated, empty])).toEqual([successor, unrelated]);
    const emptyDuringSuccessor = { ...empty, startsOn: "2026-01-04", endsOn: "2026-01-04" };
    expect(latestRoutines([successor, unrelated, emptyDuringSuccessor])).toEqual([successor, unrelated]);
    const earlier = { ...empty, id: "earlier", seriesId: empty.id, startsOn: "2026-01-01" };
    expect(latestRoutines([empty, unrelated, earlier])).toEqual([empty, unrelated]);
  });

  it("summarizes each routine across rule changes and excludes the restart gap and future dates", () => {
    const first = { id: "walk", title: "Walk", startsOn: "2026-01-01", endsOn: "2026-01-03", weekdays: [4, 5] };
    const later = { id: "walk-new", seriesId: first.id, title: "Long walk", startsOn: "2026-01-05", weekdays: [1, 2, 3] };
    const snapshot: PlannerData = {
      ...data, tasks: [], routines: [first, later],
      completions: [{ routineId: first.id, date: "2026-01-01" }, { routineId: later.id, date: "2026-01-05" }],
    };
    expect(progress(snapshot, "2026-01-01", "2026-01-31", "2026-01-05").routineTotals)
      .toEqual([{ id: first.id, title: later.title, scheduled: 3, completed: 2 }]);
    expect(progress(snapshot, "2026-01-01", "2026-01-31", "2026-01-02").routineTotals)
      .toEqual([{ id: first.id, title: first.title, scheduled: 2, completed: 1 }]);
    expect(progress(snapshot, "2026-01-03", "2026-01-04", "2026-01-05").routineTotals).toEqual([]);
  });
});
