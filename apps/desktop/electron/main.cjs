const { app, BrowserWindow, Menu, dialog, ipcMain } = require("electron");
const { randomUUID } = require("node:crypto");
const { existsSync } = require("node:fs");
const { mkdir, open, readFile, rename, unlink, writeFile } = require("node:fs/promises");
const path = require("node:path");
const { clearTimeout, setTimeout } = require("node:timers");
const { pathToFileURL } = require("node:url");
const { MAX_BYTES, openStore, recoverStore, validatePlanner } = require("./store.cjs");
const { saveBackup } = require("./auto-backup.cjs");
const { createUpdateController } = require("./update-controller.cjs");
const { orbiUpdateQa } = require("../package.json");

const indexPath = path.join(__dirname, "../dist/index.html");
const indexUrl = pathToFileURL(indexPath).href;
let window;
let store;
let databasePath;
let backupDirectory;
let lastBackupDay;
let pendingBackup;
let backupInProgress = false;
let updates;

function installInProgress() {
  return updates?.getState().status === "installing";
}

function getStore() {
  store ??= openStore(databasePath);
  return store;
}

function register(channel, handler) {
  ipcMain.handle(channel, (event, ...args) => {
    if (event.sender !== window?.webContents ||
      event.senderFrame !== window.webContents.mainFrame || event.senderFrame.url.split("#", 1)[0] !== indexUrl) {
      throw new Error("Unauthorized planner request");
    }
    return handler(...args);
  });
}

async function backup() {
  const selected = await dialog.showSaveDialog(window, {
    defaultPath: "Orbi-backup.json",
    filters: [{ name: "Orbi 백업", extensions: ["json"] }],
  });
  if (selected.canceled || !selected.filePath) return false;
  const data = JSON.stringify({ version: 1, planner: getStore().load() });
  const temporary = path.join(path.dirname(selected.filePath), `.orbi-${randomUUID()}.tmp`);
  const file = await open(temporary, "wx");
  try {
    try {
      await file.writeFile(data, "utf8");
    } finally {
      await file.close();
    }
    await rename(temporary, selected.filePath);
  } finally {
    await unlink(temporary).catch((error) => {
      if (error.code !== "ENOENT") throw error;
    });
  }
  return true;
}

async function restore() {
  const selected = await dialog.showOpenDialog(window, {
    defaultPath: backupDirectory,
    properties: ["openFile"],
    filters: [{ name: "Orbi 백업", extensions: ["json"] }],
  });
  if (selected.canceled) return null;
  const file = await open(selected.filePaths[0], "r");
  let backupData;
  try {
    const { size } = await file.stat();
    if (size > MAX_BYTES + 100) throw new Error("Backup is too large");
    const buffer = Buffer.alloc(size + 1);
    const { bytesRead } = await file.read(buffer, 0, buffer.length, 0);
    if (bytesRead !== size) throw new Error("Backup changed while reading");
    backupData = JSON.parse(buffer.toString("utf8", 0, bytesRead));
    if (backupData?.version !== 1) throw new Error("Unknown backup format");
    validatePlanner(backupData.planner);
  } finally {
    await file.close();
  }
  const { response } = await dialog.showMessageBox(window, {
    type: "warning",
    buttons: ["취소", "기록 복원"],
    defaultId: 0,
    cancelId: 0,
    title: "Orbi 백업 복원",
    message: "현재 기록을 선택한 백업으로 교체할까요?",
    detail: "읽을 수 있는 현재 기록은 복원 전에 자동 백업합니다. 작성 중인 초안은 백업에 포함되지 않으며 복원 시 삭제됩니다.",
  });
  if (response !== 1) return null;
  let current;
  try {
    current = getStore().load();
  } catch {
    store?.close();
    store = undefined;
    recoverStore(databasePath, backupData.planner);
    pendingBackup = undefined;
    return getStore().load();
  }
  // A failed safety copy must never be treated as a damaged database.
  saveBackup(backupDirectory, current, "restore");
  getStore().restore(backupData.planner);
  pendingBackup = undefined;
  return backupData.planner;
}

async function runBackup(action) {
  if (backupInProgress || installInProgress()) throw new Error("An operation is already running");
  backupInProgress = true;
  try {
    return await action();
  } finally {
    backupInProgress = false;
  }
}

async function registerUpdates(directory) {
  const supported = process.platform === "win32" && app.isPackaged &&
    existsSync(path.join(process.resourcesPath, "app-update.yml"));
  const version = app.getVersion();
  const attemptPath = path.join(directory, "pending-update-version");
  const previousVersion = supported ? await readFile(attemptPath, "utf8").catch(() => null) : null;
  if (previousVersion !== null) await unlink(attemptPath).catch(() => {});
  updates = createUpdateController({
    version,
    updater: supported ? require("electron-updater").autoUpdater : undefined,
    previousInstallInterrupted: previousVersion === version,
    recordInstall: () => writeFile(attemptPath, version, { mode: 0o600 }),
    notify: (state) => {
      if (window && !window.isDestroyed() && !window.webContents.isDestroyed()) {
        window.webContents.send("update:state", state);
      }
    },
    storageBusy: () => backupInProgress,
    confirmInstall: async () => {
      const { response } = await dialog.showMessageBox(window, {
        type: "question",
        title: "Orbi 업데이트",
        message: "Orbi를 재시작해 업데이트할까요?",
        detail: "저장된 기록은 유지됩니다. 저장하지 않은 입력 내용은 재시작하면 사라질 수 있습니다.",
        buttons: ["나중에", "재시작해 설치"],
        defaultId: 0,
        cancelId: 0,
      });
      return response === 1;
    },
  });
  register("update:get-state", updates.getState);
  register("update:check", updates.check);
  register("update:download", updates.download);
  register("update:install", updates.install);
}

async function createWindow() {
  const directory = app.getPath("userData");
  await mkdir(directory, { recursive: true });
  databasePath = path.join(directory, "planner.sqlite");
  backupDirectory = path.join(directory, "backups");
  register("planner:load", () => getStore().load());
  register("planner:drafts", () => getStore().drafts());
  register("planner:draft", (key, value) => {
    if (backupInProgress || installInProgress()) throw new Error("An operation is already running");
    getStore().writeDraft(key, value);
  });
  register("planner:save", (data, draftKey) => {
    if (backupInProgress || installInProgress()) throw new Error("An operation is already running");
    const now = new Date();
    const day = now.toDateString();
    const previous = lastBackupDay !== day && !pendingBackup ? getStore().load() : null;
    getStore().save(data, draftKey);
    if (previous) {
      const hasHistory = previous.tasks.length || previous.notes.length || previous.routines.length || previous.reviews.length;
      pendingBackup = { data: hasHistory ? previous : data, now };
    }
    if (pendingBackup) {
      try {
        saveBackup(backupDirectory, pendingBackup.data, "daily", pendingBackup.now);
        lastBackupDay = pendingBackup.now.toDateString();
        pendingBackup = undefined;
      } catch {
        return { backedUp: false };
      }
    }
    return { backedUp: true };
  });
  register("planner:backup", () => runBackup(backup));
  register("planner:restore", () => runBackup(restore));
  await registerUpdates(directory);
  Menu.setApplicationMenu(null);
  window = new BrowserWindow({
    title: "Orbi",
    width: 1336,
    height: 1000,
    minWidth: 460,
    minHeight: 520,
    backgroundColor: "#13141b",
    webPreferences: {
      preload: path.join(__dirname, "preload.cjs"),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  });
  window.webContents.setWindowOpenHandler(() => ({ action: "deny" }));
  window.webContents.on("will-navigate", (event) => event.preventDefault());
  window.webContents.session.setPermissionRequestHandler((_contents, _permission, callback) => callback(false));
  await window.loadFile(indexPath);
  if (updates.getState().status === "idle") {
    const checkOnStart = setTimeout(() => void updates.check(), 1500);
    window.once("closed", () => clearTimeout(checkOnStart));
  }
}

app.setName(orbiUpdateQa === true ? "Orbi Update QA" : "Orbi");
const profile = app.commandLine.getSwitchValue("user-data-dir");
if (profile && path.isAbsolute(profile)) app.setPath("userData", profile);
if (!app.requestSingleInstanceLock()) {
  app.quit();
} else {
  app.on("second-instance", () => {
    if (window?.isMinimized()) window.restore();
    window?.focus();
  });
  app.once("window-all-closed", () => app.quit());
  app.once("will-quit", () => store?.close());
  app.whenReady().then(createWindow).catch(() => {
    dialog.showErrorBox("Orbi", "Orbi를 시작하지 못했습니다. 앱 데이터 폴더에 접근할 수 있는지 확인해 주세요.");
    app.quit();
  });
}
