const { contextBridge, ipcRenderer } = require("electron");

contextBridge.exposeInMainWorld("orbi", {
  load: () => ipcRenderer.invoke("planner:load"),
  save: (data) => ipcRenderer.invoke("planner:save", data),
  backup: () => ipcRenderer.invoke("planner:backup"),
  restore: () => ipcRenderer.invoke("planner:restore"),
});
