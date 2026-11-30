import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";

export default function setup() {
  if (process.env.ORBI_TEST_EXE) return;
  const packageScript = fileURLToPath(new URL("../scripts/package-win.mjs", import.meta.url));
  const output = execFileSync(process.execPath, [packageScript], { encoding: "utf8", timeout: 180_000 });
  const executable = output.trim().split(/\r?\n/).at(-1);
  if (!executable) throw new Error("Windows packaging did not return an executable path.");
  process.env.ORBI_TEST_EXE = executable;
}
