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

function encode(data) {
  const entryId = (entry) => entry.id;
  function validRoutine(routine) {
    return id(routine.id) && label(routine.title, 240) && date(routine.startsOn) &&
      (routine.endsOn === undefined || (date(routine.endsOn) && routine.endsOn >= routine.startsOn)) &&
      Array.isArray(routine.weekdays) && routine.weekdays.length > 0 &&
      new Set(routine.weekdays).size === routine.weekdays.length &&
      routine.weekdays.every((day) => Number.isInteger(day) && day >= 1 && day <= 7);
  }
  if (!data || !rows(data.tasks, (task) => id(task.id) && date(task.date) && label(task.title, 240) &&
    bool(task.completed) && bool(task.pinned) && (task.carriedFrom === undefined || id(task.carriedFrom)), entryId) ||
    !rows(data.notes, (note) => id(note.id) && date(note.date) && label(note.text, 2000) && bool(note.forReview), entryId) ||
    !rows(data.routines, validRoutine, entryId) ||
    !rows(data.completions, (entry) => id(entry.routineId) && date(entry.date), (entry) => `${entry.routineId}:${entry.date}`) ||
    !rows(data.reviews, (review) => date(review.week) && new Date(review.week).getUTCDay() === 1 &&
      text(review.wins, 12000) && text(review.change, 12000) && text(review.next, 12000), (review) => review.week)) {
    throw new Error("Invalid planner data");
  }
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

function openStore(databasePath) {
  const db = new DatabaseSync(databasePath);
  try {
    db.exec("CREATE TABLE IF NOT EXISTS planner (id INTEGER PRIMARY KEY CHECK (id = 1), data TEXT NOT NULL)");
    const read = db.prepare("SELECT data FROM planner WHERE id = 1");
    const write = db.prepare("INSERT INTO planner VALUES (1, ?) ON CONFLICT (id) DO UPDATE SET data = excluded.data");
    return {
      load: () => {
        const row = read.get();
        if (!row) return structuredClone(EMPTY);
        const data = JSON.parse(row.data);
        encode(data);
        return data;
      },
      save: (data) => write.run(encode(data)),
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
