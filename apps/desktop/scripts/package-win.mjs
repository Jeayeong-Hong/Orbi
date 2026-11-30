import { cp, mkdir, mkdtemp, readdir, rename, writeFile } from "node:fs/promises";
import { createRequire } from "node:module";
import { basename, dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

if (process.platform !== "win32" || process.arch !== "x64") {
  throw new Error("Run this packaging script on Windows x64.");
}

const require = createRequire(import.meta.url);
const root = fileURLToPath(new URL("../", import.meta.url));
const output = join(root, "../../.local/desktop");
const electron = require("electron");
await mkdir(output, { recursive: true });
const target = await mkdtemp(join(output, "Orbi-win-x64-"));
await cp(dirname(electron), target, { recursive: true });
await rename(join(target, basename(electron)), join(target, "Orbi.exe"));
const app = join(target, "resources/app");
await mkdir(app, { recursive: true });
await cp(join(root, "dist"), join(app, "dist"), { recursive: true });
await mkdir(join(app, "electron"));
for (const file of await readdir(join(root, "electron"))) {
  if (file.endsWith(".cjs")) await cp(join(root, "electron", file), join(app, "electron", file));
}
await writeFile(join(app, "package.json"), JSON.stringify({
  name: "orbi",
  productName: "Orbi",
  version: require("../package.json").version,
  main: "electron/main.cjs",
}, null, 2));
console.log(join(target, "Orbi.exe"));
