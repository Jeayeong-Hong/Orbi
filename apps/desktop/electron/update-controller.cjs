"use strict";

function createUpdateController({
  version, updater, notify = () => {}, storageBusy = () => false, confirmInstall,
  recordInstall = async () => {}, previousInstallInterrupted = false,
}) {
  let state = updater && previousInstallInterrupted
    ? { version, status: "error", error: "install-interrupted" }
    : { version, status: updater ? "idle" : "unsupported" };
  let downloadedVersion;

  function setState(status, details = {}) {
    state = { version, status, ...details };
    notify(state);
    return state;
  }

  if (updater) {
    updater.autoDownload = false;
    updater.autoInstallOnAppQuit = false;
    updater.allowPrerelease = false;
    updater.allowDowngrade = false;
    updater.disableWebInstaller = true;
    updater.logger = null;
    updater.on("download-progress", ({ percent }) => {
      if (state.status !== "downloading" || !Number.isFinite(percent)) return;
      const progress = Math.min(99, Math.max(0, Math.round(percent)));
      if (state.percent !== progress) setState("downloading", { nextVersion: state.nextVersion, percent: progress });
    });
    updater.on("error", () => {
      // Check/download errors are handled by the promises below. Install reports errors as events.
      if (state.status === "installing") setState("error", { error: "install", nextVersion: downloadedVersion });
    });
  }

  return {
    getState: () => state,
    async check() {
      if (!updater || !["idle", "current", "error"].includes(state.status)) return state;
      downloadedVersion = undefined;
      setState("checking");
      try {
        const result = await updater.checkForUpdates();
        if (!result) return setState("error", { error: "check" });
        if (!result.isUpdateAvailable) return setState("current");
        return setState("available", { nextVersion: result.updateInfo.version });
      } catch {
        return setState("error", { error: "check" });
      }
    },
    async download() {
      if (!updater || !(state.status === "available" || (state.status === "error" && state.error === "download"))) return state;
      const { nextVersion } = state;
      setState("downloading", { nextVersion, percent: 0 });
      try {
        const files = await updater.downloadUpdate();
        if (files.length === 0) return setState("error", { error: "download", nextVersion });
        downloadedVersion = nextVersion;
        return setState("ready", { nextVersion });
      } catch {
        return setState("error", { error: "download", nextVersion });
      }
    },
    async install() {
      const retry = state.status === "error" && (state.error === "install" || state.error === "storage-busy");
      if (!updater || !downloadedVersion || !(state.status === "ready" || retry)) return state;
      const nextVersion = downloadedVersion;
      if (storageBusy()) return setState("error", { error: "storage-busy", nextVersion });
      setState("installing", { nextVersion });
      try {
        if (!await confirmInstall()) return setState("ready", { nextVersion });
        if (storageBusy()) return setState("error", { error: "storage-busy", nextVersion });
        await recordInstall();
        updater.quitAndInstall(true, true);
        return state;
      } catch {
        return setState("error", { error: "install", nextVersion });
      }
    },
  };
}

module.exports = { createUpdateController };
