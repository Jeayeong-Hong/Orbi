const { DatabaseSync } = require("node:sqlite");
const { randomUUID } = require("node:crypto");
const { closeSync, constants, copyFileSync, existsSync, openSync, renameSync, rmSync } = require("node:fs");

const MAX_BYTES = 16 * 1024 * 1024;
const EMPTY = { tasks: [], notes: [], routines: [], completions: [], reviews: [] };
const text = (value, limit) => typeof value === "string" && value.length <= limit;
const label = (value, limit) => text(value, limit) && value.trim().length > 0;
const id = (value) => typeof value === "string" && /^[\w-]{1,100}$/.test(value);
const bool = (value) => typeof value === "boolean";

function date(value) {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const parsed = new Date(value);
  return !Number.isNaN(parsed.valueOf()) && parsed.toISOString().slice(0, 10) === value;
}

function rows(values, validate, key) {
  return Array.isArray(values) && values.every((entry) => entry && validate(entry)) &&
    new Set(values.map(key)).size === values.length;
}

function reviewSource(value) {
  return value === undefined || (value && date(value.week) && new Date(value.week).getUTCDay() === 1 && label(value.action, 240));
}

function validateRoutineRanges(routines) {
  const ordered = routines.filter((routine) => routine.startsOn !== routine.endsOn)
    .sort((left, right) => left.startsOn.localeCompare(right.startsOn));
  const previousBySeries = new Map();
  for (const routine of ordered) {
    const series = routine.seriesId ?? routine.id;
    const previous = previousBySeries.get(series);
    if (previous && (previous.endsOn === undefined || routine.startsOn < previous.endsOn)) {
      throw new Error("Overlapping routine versions");
    }
    previousBySeries.set(series, routine);
  }
}

function encode(data) {
  const entryId = (entry) => entry.id;
  function validRoutine(routine) {
    return id(routine.id) && (routine.seriesId === undefined || id(routine.seriesId)) &&
      label(routine.title, 240) && date(routine.startsOn) &&
      (routine.endsOn === undefined || (date(routine.endsOn) && routine.endsOn >= routine.startsOn)) &&
      Array.isArray(routine.weekdays) && routine.weekdays.length > 0 &&
      new Set(routine.weekdays).size === routine.weekdays.length &&
      routine.weekdays.every((day) => Number.isInteger(day) && day >= 1 && day <= 7);
  }
  if (!data || !rows(data.tasks, (task) => id(task.id) && date(task.date) && label(task.title, 240) &&
    (task.dueOn === undefined || (date(task.dueOn) && task.dueOn >= "0001-01-01" && task.dueOn <= "9998-12-31")) &&
    reviewSource(task.reviewSource) &&
    bool(task.completed) && bool(task.pinned) && (task.carriedFrom === undefined || id(task.carriedFrom)), entryId) ||
    !rows(data.notes, (note) => id(note.id) && date(note.date) && label(note.text, 2000) && bool(note.forReview), entryId) ||
    !rows(data.routines, validRoutine, entryId) ||
    !rows(data.completions, (entry) => id(entry.routineId) && date(entry.date), (entry) => `${entry.routineId}:${entry.date}`) ||
    !rows(data.reviews, (review) => date(review.week) && new Date(review.week).getUTCDay() === 1 &&
      text(review.wins, 12000) && text(review.change, 12000) && text(review.next, 12000), (review) => review.week)) {
    throw new Error("Invalid planner data");
  }
  validateRoutineRanges(data.routines);
  const routines = new Map(data.routines.map((routine) => [routine.id, routine]));
  for (const completion of data.completions) {
    const routine = routines.get(completion.routineId);
    const weekday = new Date(completion.date).getUTCDay() || 7;
    if (!routine || completion.date < routine.startsOn || (routine.endsOn && completion.date >= routine.endsOn) ||
      !routine.weekdays.includes(weekday)) throw new Error("Invalid routine completion");
  }
  const json = JSON.stringify(data);
  if (Buffer.byteLength(json) > MAX_BYTES) throw new Error("Planner data is too large");
  return json;
}

function validateDraft(key, value) {
  const match = typeof key === "string" && /^(task|note|review):(\d{4}-\d{2}-\d{2})$/.exec(key);
  if (!match || !date(match[2]) || (match[1] === "review" && new Date(match[2]).getUTCDay() !== 1)) {
    throw new Error("Invalid draft key");
  }
  if (value === null) return;
  if (match[1] === "task" && text(value, 240)) return;
  if (!value || typeof value !== "object" || Array.isArray(value)) throw new Error("Invalid draft");
  const size = Object.keys(value).length;
  if (match[1] === "note" && size === 2 && text(value.text, 2000) && bool(value.forReview)) return;
  if (match[1] === "review" && size === 3 && text(value.wins, 12000) &&
    text(value.change, 12000) && text(value.next, 12000)) return;
  throw new Error("Invalid draft");
}

function openStore(databasePath) {
  const db = new DatabaseSync(databasePath);
  try {
    db.exec("CREATE TABLE IF NOT EXISTS planner (id INTEGER PRIMARY KEY CHECK (id = 1), data TEXT NOT NULL)");
    db.exec("CREATE TABLE IF NOT EXISTS drafts (key TEXT PRIMARY KEY, value TEXT NOT NULL)");
    const read = db.prepare("SELECT data FROM planner WHERE id = 1");
    const write = db.prepare("INSERT INTO planner VALUES (1, ?) ON CONFLICT (id) DO UPDATE SET data = excluded.data");
    const putDraft = db.prepare("INSERT OR REPLACE INTO drafts VALUES (?, ?)");
    const removeDraft = db.prepare("DELETE FROM drafts WHERE key = ?");
    function commit(data, draftKey, restoring) {
      const json = encode(data);
      if (draftKey !== undefined) validateDraft(draftKey, null);
      db.exec("BEGIN IMMEDIATE");
      try {
        write.run(json);
        if (restoring) db.exec("DELETE FROM drafts");
        else if (draftKey !== undefined) removeDraft.run(draftKey);
        db.exec("COMMIT");
      } catch (error) {
        db.exec("ROLLBACK");
        throw error;
      }
    }
    return {
      load: () => {
        const row = read.get();
        if (!row) return structuredClone(EMPTY);
        const data = JSON.parse(row.data);
        encode(data);
        return data;
      },
      drafts: () => {
        const entries = {};
        let damaged = false;
        for (const row of db.prepare("SELECT key, value FROM drafts").all()) {
          try {
            const value = JSON.parse(row.value);
            validateDraft(row.key, value);
            if (value !== null) entries[row.key] = value;
          } catch {
            damaged = true;
          }
        }
        return { entries, damaged };
      },
      writeDraft: (key, value) => {
        validateDraft(key, value);
        if (value === null) removeDraft.run(key);
        else putDraft.run(key, JSON.stringify(value));
      },
      save: (data, draftKey) => commit(data, draftKey, false),
      restore: (data) => commit(data, undefined, true),
      close: () => db.close(),
    };
  } catch (error) {
    db.close();
    throw error;
  }
}

function recoverStore(databasePath, data) {
  const token = randomUUID();
  const temporary = `${databasePath}.recovery-${token}`;
  const preserved = `${databasePath}.damaged-${token}`;
  closeSync(openSync(temporary, "wx"));
  const moved = [];
  try {
    const replacement = openStore(temporary);
    try {
      replacement.save(data);
    } finally {
      replacement.close();
    }
    if (existsSync(databasePath)) copyFileSync(databasePath, preserved, constants.COPYFILE_EXCL);
    for (const suffix of ["-journal", "-wal", "-shm"]) {
      if (!existsSync(databasePath + suffix)) continue;
      renameSync(databasePath + suffix, preserved + suffix);
      moved.push(suffix);
    }
    renameSync(temporary, databasePath);
  } catch (error) {
    for (const suffix of moved) renameSync(preserved + suffix, databasePath + suffix);
    throw error;
  } finally {
    rmSync(temporary, { force: true });
  }
}

module.exports = { openStore, recoverStore, validatePlanner: encode, MAX_BYTES };
