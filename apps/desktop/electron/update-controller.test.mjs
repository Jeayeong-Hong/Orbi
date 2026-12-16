import { EventEmitter } from "node:events";
import { describe, expect, it, vi } from "vitest";
import { createUpdateController } from "./update-controller.cjs";

const nextVersion = "0.1.2";

function fixture(previousInstallInterrupted = false) {
  const updater = new EventEmitter();
  updater.checkForUpdates = vi.fn(async () => ({ isUpdateAvailable: true, updateInfo: { version: nextVersion } }));
  updater.downloadUpdate = vi.fn(async () => ["cached-update.exe"]);
  updater.quitAndInstall = vi.fn();
  const notify = vi.fn();
  const storageBusy = vi.fn(() => false);
  const confirmInstall = vi.fn(async () => true);
  const recordInstall = vi.fn(async () => {});
  const controller = createUpdateController({
    version: "0.1.1", updater, notify, storageBusy, confirmInstall, recordInstall, previousInstallInterrupted,
  });
  return { controller, updater, notify, storageBusy, confirmInstall, recordInstall };
}

describe("Orbi updates", () => {
  it("reports the running version in a portable package", async () => {
    const controller = createUpdateController({ version: "0.1.1" });
    expect(await controller.check()).toEqual({ version: "0.1.1", status: "unsupported" });
    expect(await controller.install()).toEqual(controller.getState());
  });

  it("keeps checking and downloading separate and installs only after consent", async () => {
    const { controller, updater, notify, confirmInstall, recordInstall } = fixture();
    updater.downloadUpdate.mockImplementation(async () => {
      updater.emit("download-progress", { percent: 52.9 });
      return ["cached-update.exe"];
    });
    expect(updater.autoDownload).toBe(false);
    expect(updater.autoInstallOnAppQuit).toBe(false);
    expect(await controller.check()).toMatchObject({ status: "available", nextVersion });
    await controller.install();
    expect(updater.downloadUpdate).not.toHaveBeenCalled();
    expect(updater.quitAndInstall).not.toHaveBeenCalled();
    expect(await controller.download()).toMatchObject({ status: "ready", nextVersion });
    expect(notify).toHaveBeenCalledWith(expect.objectContaining({ status: "downloading", percent: 53 }));
    confirmInstall.mockResolvedValueOnce(false);
    expect(await controller.install()).toMatchObject({ status: "ready" });
    expect(updater.quitAndInstall).not.toHaveBeenCalled();
    expect(recordInstall).not.toHaveBeenCalled();
    expect(await controller.install()).toMatchObject({ status: "installing" });
    expect(recordInstall).toHaveBeenCalledOnce();
    expect(updater.quitAndInstall).toHaveBeenCalledWith(true, true);
  });

  it("deduplicates checks and retries after a download failure", async () => {
    const { controller, updater } = fixture();
    const check = controller.check();
    expect(await controller.check()).toMatchObject({ status: "checking" });
    expect(updater.checkForUpdates).toHaveBeenCalledTimes(1);
    await check;
    updater.downloadUpdate.mockRejectedValueOnce(new Error("sensitive upstream details"));
    expect(await controller.download()).toEqual({ version: "0.1.1", status: "error", error: "download", nextVersion });
    expect(await controller.download()).toMatchObject({ status: "ready" });
  });

  it("blocks installation while saving or backing up, including after confirmation", async () => {
    const { controller, updater, storageBusy, confirmInstall } = fixture();
    await controller.check();
    await controller.download();
    storageBusy.mockReturnValueOnce(true);
    expect(await controller.install()).toMatchObject({ error: "storage-busy" });
    expect(confirmInstall).not.toHaveBeenCalled();
    confirmInstall.mockImplementationOnce(async () => {
      storageBusy.mockReturnValueOnce(true);
      return true;
    });
    expect(await controller.install()).toMatchObject({ error: "storage-busy" });
    expect(updater.quitAndInstall).not.toHaveBeenCalled();
  });

  it("distinguishes latest version, failed check, and failed installation", async () => {
    const { controller, updater } = fixture();
    updater.checkForUpdates.mockRejectedValueOnce(new Error("offline"));
    expect(await controller.check()).toMatchObject({ status: "error", error: "check" });
    updater.checkForUpdates.mockResolvedValueOnce({ isUpdateAvailable: false });
    expect(await controller.check()).toMatchObject({ status: "current" });
    await controller.check();
    await controller.download();
    updater.quitAndInstall.mockImplementationOnce(() => updater.emit("error", new Error("installer refused")));
    expect(await controller.install()).toMatchObject({ status: "error", error: "install" });
  });

  it("reports an interrupted install on the next launch and allows checking again", async () => {
    const { controller, updater } = fixture(true);
    expect(controller.getState()).toMatchObject({ status: "error", error: "install-interrupted" });
    expect(await controller.install()).toMatchObject({ error: "install-interrupted" });
    expect(updater.quitAndInstall).not.toHaveBeenCalled();
    expect(await controller.check()).toMatchObject({ status: "available", nextVersion });
  });
});
