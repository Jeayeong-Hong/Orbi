import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { build, Platform } from "electron-builder";

if (process.platform !== "win32" || process.arch !== "x64") {
  throw new Error("Run this packaging script on Windows x64.");
}

const require = createRequire(import.meta.url);
const projectDir = fileURLToPath(new URL("../", import.meta.url));
const [mode, qaVersion, qaFeed, ...extra] = process.argv.slice(2);
const qa = mode === "--qa";
if (extra.length || (mode && (!qa || !/^\d+\.\d+\.\d+$/.test(qaVersion ?? "") ||
    !/^http:\/\/127\.0\.0\.1:[1-9]\d{0,4}\/$/.test(qaFeed ?? "")))) {
  throw new Error("Use no arguments for the release installer or --qa <version> <loopback feed> for a QA installer.");
}

const version = qa ? qaVersion : require("../package.json").version;
const output = join(projectDir, "../../.local/desktop-installers", qa ? "qa" : "release", version);
const files = await build({
  projectDir,
  targets: Platform.WINDOWS.createTarget(["nsis"]),
  publish: "never",
  config: {
    appId: qa ? "app.orbi.desktop.update-qa" : "app.orbi.desktop",
    productName: qa ? "Orbi Update QA" : "Orbi",
    artifactName: "Orbi-Setup-${version}-${arch}.${ext}",
    directories: { output },
    extraMetadata: {
      name: qa ? "orbi-update-qa" : "orbi",
      version,
      orbiUpdateQa: qa,
    },
    electronDist: dirname(require("electron")),
    npmRebuild: false,
    files: ["dist/**/*", "electron/*.cjs", "package.json"],
    nsis: {
      oneClick: true,
      perMachine: false,
      allowElevation: false,
      createDesktopShortcut: false,
      createStartMenuShortcut: !qa,
      runAfterFinish: !qa,
    },
    publish: qa
      ? { provider: "generic", url: qaFeed }
      : { provider: "github", owner: "Jeayeong-Hong", repo: "Orbi", releaseType: "release" },
  },
});
console.log(files.join("\n"));
