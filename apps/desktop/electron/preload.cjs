const { contextBridge, ipcRenderer } = require("electron");

contextBridge.exposeInMainWorld("orbi", {
  load: () => ipcRenderer.invoke("planner:load"),
  save: (data) => ipcRenderer.invoke("planner:save", data),
  backup: () => ipcRenderer.invoke("planner:backup"),
  restore: () => ipcRenderer.invoke("planner:restore"),
  update: {
    getState: () => ipcRenderer.invoke("update:get-state"),
    check: () => ipcRenderer.invoke("update:check"),
    download: () => ipcRenderer.invoke("update:download"),
    install: () => ipcRenderer.invoke("update:install"),
    subscribe: (listener) => {
      if (typeof listener !== "function") throw new TypeError("Update listener must be a function");
      const onState = (_event, state) => listener(state);
      ipcRenderer.on("update:state", onState);
      return () => ipcRenderer.removeListener("update:state", onState);
    },
  },
});
