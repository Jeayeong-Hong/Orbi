import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { expect, it } from "vitest";
import { openStore, validatePlanner } from "./store.cjs";

it("isolates malformed drafts from healthy drafts and saved records", () => {
  const directory = mkdtempSync(join(tmpdir(), "orbi-drafts-"));
  const path = join(directory, "planner.sqlite");
  const db = openStore(path);
  try {
    db.writeDraft("task:2026-12-21", "옷 정리");
    const raw = new DatabaseSync(path);
    try {
      raw.exec("INSERT INTO drafts VALUES ('task:2026-12-22','{')");
    } finally { raw.close(); }
    expect(db.drafts()).toEqual({ entries: { "task:2026-12-21": "옷 정리" }, damaged: true });
    expect(db.load().tasks).toEqual([]);
  } finally {
    db.close();
    rmSync(directory, { recursive: true, force: true });
  }
});

it("keeps independent local drafts until their record is committed, then clears them on restore", () => {
  const db = openStore(":memory:");
  try {
    const note = { text: "메모", forReview: true };
    const key = "note:2026-12-22";
    db.writeDraft(key, note);
    db.writeDraft("task:2026-12-21", "준비");
    expect(() => db.writeDraft("note:2026-02-30", note)).toThrow();
    expect(() => db.writeDraft("review:2026-12-22", { wins: "", change: "", next: "" })).toThrow();
    expect(() => db.writeDraft(key, { ...note, text: "a".repeat(2001) })).toThrow();
    const empty = db.load();
    expect(() => db.save({ ...empty, tasks: [{}] }, key)).toThrow();
    expect(db.drafts().entries[key]).toEqual(note);
    db.save({ ...empty, notes: [{ ...note, id: "1", date: "2026-12-22" }] }, key);
    expect(db.drafts().entries).toEqual({ "task:2026-12-21": "준비" });
    db.restore(empty);
    expect(db.drafts().entries).toEqual({});
  } finally {
    db.close();
  }
});

it("persists planner data across connections and keeps the last valid snapshot after rejection", () => {
  const directory = mkdtempSync(join(tmpdir(), "orbi-db-"));
  const path = join(directory, "planner.sqlite");
  const original = {
    tasks: [{ id: "1", title: "주간 회고 읽기", date: "2026-11-30", dueOn: "2026-11-29", completed: true, pinned: false }],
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
      for (const dueOn of ["2026-02-30", "2026-2-01", "", null, 20260201, "0000-01-01", "9999-01-01"]) {
        expect(() => second.save({ ...original, tasks: [{ ...original.tasks[0], dueOn }] })).toThrow("Invalid planner data");
      }
      expect(second.load()).toEqual(original);
    } finally {
      second.close();
    }
  } finally {
    rmSync(directory, { recursive: true, force: true });
  }
});

it("restores a version 1 backup whose tasks have no deadline", () => {
  const backup = JSON.parse(`{
    "version": 1,
    "planner": {
      "tasks": [{"id":"legacy","title":"Review","date":"2026-01-01","completed":false,"pinned":true}],
      "notes": [], "routines": [], "completions": [], "reviews": []
    }
  }`);
  const db = openStore(":memory:");
  try {
    expect(() => validatePlanner(backup.planner)).not.toThrow();
    db.restore(backup.planner);
    expect(db.load()).toEqual(backup.planner);
    expect(db.load().tasks[0]).not.toHaveProperty("dueOn");
  } finally {
    db.close();
  }
});
