const { randomUUID } = require("node:crypto");
const { closeSync, fsyncSync, linkSync, lstatSync, mkdirSync, openSync, readdirSync, rmSync, writeFileSync } = require("node:fs");
const { join } = require("node:path");
const { validatePlanner } = require("./store.cjs");

const DAILY = /^orbi-daily-\d{4}-\d{2}-\d{2}\.json$/;
const RESTORE = /^orbi-restore-\d{8}T\d{9}Z-\d{6}\.json$/;

function backupFiles(directory, pattern) {
  return readdirSync(directory, { withFileTypes: true })
    .filter((entry) => entry.isFile() && pattern.test(entry.name))
    .map((entry) => entry.name)
    .sort();
}

function publishBackup(directory, destination, content) {
  const temporary = join(directory, `.orbi-backup-${randomUUID()}.tmp`);
  const file = openSync(temporary, "wx", 0o600);
  try {
    try {
      writeFileSync(file, content, "utf8");
      fsyncSync(file);
    } finally {
      closeSync(file);
    }
    // Publish the complete file without replacing a destination created by another writer.
    linkSync(temporary, destination);
  } finally {
    rmSync(temporary, { force: true });
  }
}

function saveDaily(directory, content, now) {
  const year = String(now.getFullYear()).padStart(4, "0");
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  const destination = join(directory, `orbi-daily-${year}-${month}-${day}.json`);
  if (lstatSync(destination, { throwIfNoEntry: false })?.isFile()) return;
  try {
    publishBackup(directory, destination, content);
  } catch (error) {
    if (error.code !== "EEXIST" || !lstatSync(destination, { throwIfNoEntry: false })?.isFile()) throw error;
  }
}

function saveRestore(directory, content, now) {
  const stamp = now.toISOString().replace(/[-:.]/g, "");
  const prefix = `orbi-restore-${stamp}-`;
  const latest = backupFiles(directory, RESTORE).filter((name) => name.startsWith(prefix)).at(-1);
  const next = latest ? Number(latest.slice(prefix.length, -5)) + 1 : 0;
  for (let sequence = next; sequence < 1_000_000; sequence++) {
    const destination = join(directory, `${prefix}${String(sequence).padStart(6, "0")}.json`);
    try {
      publishBackup(directory, destination, content);
      return;
    } catch (error) {
      if (error.code !== "EEXIST") throw error;
    }
  }
  throw new Error("No available restore backup filename");
}

function saveBackup(directory, data, kind, now = new Date()) {
  if (kind !== "daily" && kind !== "restore") throw new TypeError("Unknown backup kind");
  if (!Number.isFinite(now.getTime())) throw new RangeError("Invalid backup date");
  const content = `{"version":1,"planner":${validatePlanner(data)}}`;
  mkdirSync(directory, { recursive: true });

  const daily = kind === "daily";
  if (daily) saveDaily(directory, content, now);
  else saveRestore(directory, content, now);

  const files = backupFiles(directory, daily ? DAILY : RESTORE);
  const limit = daily ? 7 : 3;
  for (const name of files.slice(0, Math.max(0, files.length - limit))) {
    rmSync(join(directory, name), { force: true });
  }
}

module.exports = { saveBackup };
