const { app, BrowserWindow, Menu, dialog, ipcMain } = require("electron");
const { randomUUID } = require("node:crypto");
const { mkdir, open, rename, unlink } = require("node:fs/promises");
const path = require("node:path");
const { pathToFileURL } = require("node:url");
const { MAX_BYTES, openStore, recoverStore, validatePlanner } = require("./store.cjs");

const indexPath = path.join(__dirname, "../dist/index.html");
const indexUrl = pathToFileURL(indexPath).href;
let window;
let store;
let databasePath;
let backupInProgress = false;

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
    detail: "현재 기록을 보관하려면 먼저 백업을 내보내세요.",
  });
  if (response !== 1) return null;
  try {
    getStore().load();
  } catch {
    store?.close();
    store = undefined;
    recoverStore(databasePath, backupData.planner);
    return getStore().load();
  }
  getStore().save(backupData.planner);
  return backupData.planner;
}

async function runBackup(action) {
  if (backupInProgress) throw new Error("A backup operation is already running");
  backupInProgress = true;
  try {
    return await action();
  } finally {
    backupInProgress = false;
  }
}

async function createWindow() {
  const directory = app.getPath("userData");
  await mkdir(directory, { recursive: true });
  databasePath = path.join(directory, "planner.sqlite");
  register("planner:load", () => getStore().load());
  register("planner:save", (data) => {
    if (backupInProgress) throw new Error("Backup operation in progress");
    getStore().save(data);
  });
  register("planner:backup", () => runBackup(backup));
  register("planner:restore", () => runBackup(restore));
  Menu.setApplicationMenu(null);
  window = new BrowserWindow({
    title: "Orbi",
    width: 1336,
    height: 1000,
    minWidth: 460,
    minHeight: 520,
    backgroundColor: "#f4f4f4",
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
}

app.setName("Orbi");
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
