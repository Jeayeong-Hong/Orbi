import { expect, it } from "vitest";
import { carryTask, type PlannerData } from "./model";
import { linkedReviewTasks, reviewActionTitles, scheduleReviewAction } from "./review-plan";

const week = "2026-12-28";
const planner: PlannerData = {
  tasks: [], notes: [], routines: [], completions: [],
  reviews: [{ week, wins: "", change: "", next: "- 자료 읽기\n1. 정리하기\n• 자료 읽기\n\n  준비하기  " }],
};

it("reads distinct next-week actions from the saved review", () => {
  expect(reviewActionTitles(planner, week)).toEqual(["자료 읽기", "정리하기", "준비하기"]);
  expect(reviewActionTitles(planner, "2026-12-21")).toEqual([]);
});

it("schedules a saved action once and validates the next week's date across a year boundary", () => {
  expect(scheduleReviewAction(planner, week, "자료 읽기", "2027-01-03", "2027-01-03")).toBe(planner);
  expect(scheduleReviewAction(planner, week, "자료 읽기", "2027-01-11", "2027-01-01")).toBe(planner);
  expect(scheduleReviewAction(planner, week, "자료 읽기", "2027-01-04", "2027-01-05")).toBe(planner);
  expect(scheduleReviewAction(planner, week, "초안에만 적음", "2027-01-04", "2027-01-01")).toBe(planner);
  const next = scheduleReviewAction(planner, week, "자료 읽기", "2027-01-04", "2027-01-01");
  expect(next.tasks).toHaveLength(1);
  expect(next.tasks[0]).toMatchObject({ title: "자료 읽기", date: "2027-01-04", reviewSource: { week, action: "자료 읽기" } });
  expect(scheduleReviewAction(next, week, "자료 읽기", "2027-01-05", "2027-01-01")).toBe(next);
});

it("links follow-up completion even after carrying and renaming a task", () => {
  const scheduled = scheduleReviewAction(planner, week, "자료 읽기", "2027-01-04", "2027-01-04");
  const task = scheduled.tasks[0];
  if (!task) throw new Error("Expected a scheduled task");
  const carried = carryTask(scheduled, task.id, "2027-01-05");
  const done = { ...carried, tasks: carried.tasks.map((item) => item.id === task.id ? item : { ...item, completed: true, title: "읽기 마무리" }) };
  expect([...linkedReviewTasks(done, week).values()]).toMatchObject([{ date: "2027-01-05", completed: true, title: "읽기 마무리" }]);
});
