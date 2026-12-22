import { mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, expect, it } from "vitest";
import { saveBackup } from "./auto-backup.cjs";
import { validatePlanner } from "./store.cjs";

let root;
let directory;

beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), "orbi-backup-test-"));
  directory = join(root, "backups");
});

afterEach(() => {
  rmSync(root, { recursive: true, force: true });
});

function planner(title) {
  return {
    tasks: [{ id: "task", date: "2026-12-22", title, completed: false, pinned: false }],
    notes: [],
    routines: [],
    completions: [],
    reviews: [],
  };
}

function backups(kind) {
  return readdirSync(directory, { withFileTypes: true })
    .filter((file) => file.isFile() && file.name.startsWith(`orbi-${kind}-`) && file.name.endsWith(".json"))
    .map((file) => file.name)
    .sort()
    .map((name) => JSON.parse(readFileSync(join(directory, name), "utf8")));
}

it("writes a version 1 backup once per local date and keeps the first snapshot", () => {
  const first = planner("오늘 기록");
  const next = planner("내일 기록");
  expect(saveBackup(directory, first, "daily", new Date(2026, 11, 22, 23, 58))).toBeUndefined();
  saveBackup(directory, planner("Skipped"), "daily", new Date(2026, 11, 22, 23, 59));
  saveBackup(directory, next, "daily", new Date(2026, 11, 23, 0, 1));

  expect(backups("daily")).toEqual([{ version: 1, planner: first }, { version: 1, planner: next }]);
  for (const backup of backups("daily")) expect(() => validatePlanner(backup.planner)).not.toThrow();
});

it("keeps seven daily snapshots and the latest three distinct restore snapshots", () => {
  for (const day of [1, 8, 2, 3, 4, 5, 6, 7, 9]) {
    saveBackup(directory, planner(`Daily ${day}`), "daily", new Date(2026, 11, day));
  }
  const sameInstant = new Date(2026, 11, 22);
  for (let index = 1; index <= 5; index++) {
    saveBackup(directory, planner(`Restore ${index}`), "restore", sameInstant);
  }

  expect(backups("daily").map((backup) => backup.planner.tasks[0].title)).toEqual(
    [3, 4, 5, 6, 7, 8, 9].map((day) => `Daily ${day}`),
  );
  expect(backups("restore").map((backup) => backup.planner.tasks[0].title)).toEqual([
    "Restore 3", "Restore 4", "Restore 5",
  ]);
});

it("preserves unrelated files and directories during rotation", () => {
  mkdirSync(directory);
  const names = ["Orbi-backup.json", "orbi-daily-2000-01-01.json.old", "orbi-restore-not-a-backup.json"];
  for (const name of names) writeFileSync(join(directory, name), "keep");
  const nested = join(directory, "orbi-daily-2000-01-01.json");
  mkdirSync(nested);
  writeFileSync(join(nested, "keep.txt"), "keep");

  for (let day = 1; day <= 9; day++) {
    saveBackup(directory, planner("Snapshot"), "daily", new Date(2026, 11, day));
    saveBackup(directory, planner("Snapshot"), "restore", new Date(2026, 11, day));
  }

  for (const name of names) expect(readFileSync(join(directory, name), "utf8")).toBe("keep");
  expect(readFileSync(join(nested, "keep.txt"), "utf8")).toBe("keep");
  expect(readdirSync(directory)).toHaveLength(14);
});

it("rejects invalid planner data without creating a backup directory", () => {
  expect(() => saveBackup(directory, planner(""), "restore")).toThrow("Invalid planner data");
  expect(readdirSync(root)).toEqual([]);
});

it("propagates publication failures without pruning old snapshots or leaving a temporary file", () => {
  for (let day = 1; day <= 7; day++) {
    saveBackup(directory, planner(`Daily ${day}`), "daily", new Date(2026, 11, day));
  }
  mkdirSync(join(directory, "orbi-daily-2026-12-08.json"));
  const before = readdirSync(directory);

  expect(() => saveBackup(directory, planner("Blocked"), "daily", new Date(2026, 11, 8))).toThrow();
  expect(readdirSync(directory)).toEqual(before);
  expect(backups("daily").map((backup) => backup.planner.tasks[0].title)).toEqual(
    [1, 2, 3, 4, 5, 6, 7].map((day) => `Daily ${day}`),
  );
});
