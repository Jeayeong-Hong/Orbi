import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { expect, it } from "vitest";
import { openStore } from "./store.cjs";

it("persists planner data across connections and keeps the last valid snapshot after rejection", () => {
  const directory = mkdtempSync(join(tmpdir(), "orbi-db-"));
  const path = join(directory, "planner.sqlite");
  const original = {
    tasks: [{ id: "1", title: "주간 회고 읽기", date: "2026-11-30", completed: true, pinned: false }],
    notes: [],
    routines: [],
    completions: [],
    reviews: [],
  };
  try {
    const first = openStore(path);
    try {
      expect(first.load().tasks).toEqual([]);
      first.save(original);
    } finally {
      first.close();
    }
    const second = openStore(path);
    try {
      expect(second.load()).toEqual(original);
      expect(() => second.save({ ...original, tasks: [{ ...original.tasks[0], date: "2026-02-30" }] })).toThrow();
      expect(second.load()).toEqual(original);
    } finally {
      second.close();
    }
  } finally {
    rmSync(directory, { recursive: true, force: true });
  }
});
