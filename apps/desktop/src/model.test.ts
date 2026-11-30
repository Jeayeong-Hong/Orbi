import { describe, expect, it } from "vitest";
import { carryTask, localDate, offsetDate, progress, toggleCompletion, weekStart, type PlannerData } from "./model";

const data: PlannerData = {
  tasks: [
    { id: "open", title: "Read", date: "2025-12-31", completed: false, pinned: true },
    { id: "done", title: "Review", date: "2026-01-01", completed: true, pinned: false },
    { id: "future", title: "Plan", date: "2026-01-05", completed: false, pinned: false },
  ],
  routines: [
    { id: "old", title: "Walk", weekdays: [3, 5], startsOn: "2025-12-01", endsOn: "2026-01-03" },
    { id: "new", title: "Read", weekdays: [4, 7], startsOn: "2026-01-01" },
  ],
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
    expect(next.tasks.at(-1)).toMatchObject({ title: "Read", date: "2026-01-01", completed: false, carriedFrom: "open" });
    expect(carryTask(next, "open", "2026-01-01")).toBe(next);
    expect(carryTask(data, "done", "2026-01-02")).toBe(data);
  });

  it("toggles only scheduled dates that have arrived", () => {
    expect(toggleCompletion(data, "old", "2026-01-03", "2026-01-03")).toBe(data);
    expect(toggleCompletion(data, "new", "2026-01-04", "2026-01-03")).toBe(data);
    const next = toggleCompletion(data, "old", "2026-01-02", "2026-01-02");
    expect(next.completions).toContainEqual({ routineId: "old", date: "2026-01-02" });
    expect(toggleCompletion(next, "old", "2026-01-02", "2026-01-02").completions).toEqual(data.completions);
  });
});
