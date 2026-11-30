import { mkdtemp, readFile, readdir, rm, writeFile } from "node:fs/promises";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { _electron as electron, expect, test } from "@playwright/test";
import { localDate, offsetDate, weekStart } from "../src/model";
import { formatDate } from "../src/planner-ui";

const root = fileURLToPath(new URL("../", import.meta.url));
const require = createRequire(import.meta.url);

test("opens directly on Today, keeps records after restart, and covers backups and compact keyboard navigation", async ({}, testInfo) => {
  const profile = await mkdtemp(join(tmpdir(), "orbi-e2e-"));
  const backup = join(profile, "backup.json");
  const executablePath: string = process.env.ORBI_TEST_EXE || require("electron");
  const appArgs = process.env.ORBI_TEST_EXE ? [] : [root];
  const launch = () => electron.launch({ executablePath, args: [...appArgs, `--user-data-dir=${profile}`] });
  let instance = await launch();
  try {
    const page = await instance.firstWindow();
    const errors: string[] = [];
    page.on("pageerror", (error) => errors.push(error.message));
    await expect(page.getByRole("heading", { name: "오늘", exact: true })).toBeVisible();
    await page.screenshot({ path: testInfo.outputPath("today-empty.png"), fullPage: true });
    await page.keyboard.press("Tab");
    await expect(page.getByRole("link", { name: "본문으로 건너뛰기" })).toBeFocused();
    await page.keyboard.press("Enter");
    await expect(page.getByRole("main")).toBeFocused();

    const task = page.getByRole("textbox", { name: "새 할 일" });
    await task.fill("Orbi 기록 확인");
    await task.press("Enter");
    const checkbox = page.getByRole("checkbox", { name: "Orbi 기록 확인" });
    await expect(checkbox).toBeVisible();
    await checkbox.click();
    await expect(checkbox).toBeChecked();
    await page.getByRole("button", { name: "Orbi 기록 확인 고정" }).click();
    await expect(page.getByRole("button", { name: "Orbi 기록 확인 고정" })).toHaveAttribute("aria-pressed", "true");
    const today = localDate();
    const yesterday = offsetDate(today, -1);
    if (weekStart(yesterday) !== weekStart(today)) await page.getByRole("button", { name: "이전 주", exact: true }).click();
    await page.getByRole("button", { name: formatDate(yesterday, true), exact: true }).click();
    await task.fill("전날 미완료 항목");
    await task.press("Enter");
    await expect(page.getByRole("checkbox", { name: "전날 미완료 항목" })).toBeVisible();
    await page.getByRole("button", { name: "오늘로 돌아가기" }).click();
    await page.getByRole("button", { name: /전날 미완료 항목 .*이월/ }).click();
    await expect(page.getByRole("checkbox", { name: "전날 미완료 항목" })).toBeVisible();
    await expect(page.getByText("이월됨")).toBeVisible();
    await page.getByRole("button", { name: "루틴 추가" }).click();
    await page.getByRole("textbox", { name: "루틴 이름" }).fill("책 읽기");
    await page.getByRole("button", { name: "만들기" }).click();
    const todayRoutine = page.getByRole("button", { name: /^책 읽기 .* 완료$/ }).filter({ visible: true });
    const enabledRoutine = page.locator("button:not(:disabled)").and(todayRoutine);
    await expect(enabledRoutine).toHaveCount(1);
    await enabledRoutine.click();
    await expect(enabledRoutine).toHaveAttribute("aria-pressed", "true");

    await page.getByRole("textbox", { name: "새 한 줄 메모" }).fill("먼저 예시를 작성했다");
    await page.getByRole("button", { name: "새 메모를 주간 회고에 표시" }).click();
    await page.getByRole("region", { name: "한 줄 메모" }).getByRole("button", { name: "저장" }).click();
    await expect(page.getByText("먼저 예시를 작성했다", { exact: true })).toBeVisible();
    await expect(page.getByRole("region", { name: "달성 기록" }).getByText("100%")).toBeVisible();
    await page.screenshot({ path: testInfo.outputPath("today.png"), fullPage: true });

    await page.getByRole("button", { name: "메뉴 펼치기" }).click();
    await expect(page.getByRole("button", { name: "메뉴 접기" })).toHaveAttribute("aria-expanded", "true");
    await page.getByRole("navigation", { name: "주 메뉴" }).getByRole("button", { name: "주간 회고" }).click();
    await expect(page.getByText("먼저 예시를 작성했다", { exact: true })).toBeVisible();
    await page.getByRole("textbox", { name: "잘한 점" }).fill("꾸준히 기록했다");
    await page.getByRole("button", { name: "회고 저장" }).click();
    await expect(page.getByText("회고를 저장했어요.")).toBeVisible();
    await page.getByRole("navigation", { name: "주 메뉴" }).getByRole("button", { name: "달성 기록" }).click();
    await expect(page.getByRole("heading", { name: "달성 기록", exact: true })).toBeVisible();
    await expect(page.getByRole("button", { name: "올해", exact: true })).toBeVisible();
    await page.getByRole("button", { name: "올해", exact: true }).click();
    await expect(page.getByRole("heading", { name: `${today.slice(0, 4)}년 한눈에`, exact: true })).toBeVisible();
    await page.screenshot({ path: testInfo.outputPath("year.png"), fullPage: true });

    await instance.evaluate(({ dialog }, filePath) => {
      dialog.showSaveDialog = async () => ({ canceled: false, filePath });
      dialog.showOpenDialog = async () => ({ canceled: false, filePaths: [filePath] });
      dialog.showMessageBox = async () => ({ response: 1, checkboxChecked: false });
    }, backup);
    await page.getByRole("button", { name: "백업 내보내기" }).click();
    await expect(page.getByRole("status").filter({ hasText: "백업을 저장했습니다." })).toBeVisible();
    const contents = await readFile(backup, "utf8");
    expect(contents).toContain("Orbi 기록 확인");
    expect(contents).toContain("꾸준히 기록했다");
    expect((await readFile(join(profile, "planner.sqlite"))).toString("ascii", 0, 15)).toBe("SQLite format 3");

    await writeFile(backup, '{"version":1,"planner":{}}', "utf8");
    await page.getByRole("button", { name: "백업 복원" }).click();
    await expect(page.getByRole("status").filter({ hasText: "백업을 복원하지 못했습니다." })).toBeVisible();
    await writeFile(backup, contents.replace("Orbi 기록 확인", "복원한 기록 확인"), "utf8");
    await page.getByRole("button", { name: "백업 복원" }).click();
    await expect(page.getByRole("checkbox", { name: "복원한 기록 확인" })).toBeChecked();
    expect(errors).toEqual([]);
    await instance.close();

    instance = await launch();
    const reopened = await instance.firstWindow();
    await expect(reopened.getByRole("checkbox", { name: "복원한 기록 확인" })).toBeChecked();
    await reopened.setViewportSize({ width: 480, height: 760 });
    await reopened.emulateMedia({ reducedMotion: "reduce" });
    await reopened.screenshot({ path: testInfo.outputPath("compact.png"), fullPage: true });
    expect(await reopened.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0);
    const tomorrow = offsetDate(today, 1);
    await reopened.clock.setFixedTime(new Date(`${tomorrow}T08:00:00`));
    await reopened.evaluate(() => window.dispatchEvent(new Event("focus")));
    await expect(reopened.getByRole("button", { name: formatDate(tomorrow, true), exact: true })).toHaveAttribute("aria-pressed", "true");
    await expect(reopened.getByRole("checkbox", { name: "복원한 기록 확인" })).toHaveCount(0);
  } finally {
    await instance.close();
    await rm(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
  }
});

test("restores a valid backup even when the database cannot open", async () => {
  const profile = await mkdtemp(join(tmpdir(), "orbi-recovery-"));
  const corrupt = "contents of damaged database";
  const backup = join(profile, "recovery.json");
  await writeFile(join(profile, "planner.sqlite"), corrupt);
  await writeFile(backup, JSON.stringify({ version: 1, planner: {
    tasks: [{ id: "recovered", title: "복구한 할 일", date: localDate(), completed: false, pinned: false }],
    notes: [], routines: [], completions: [], reviews: [],
  } }));
  const executablePath: string = process.env.ORBI_TEST_EXE || require("electron");
  const appArgs = process.env.ORBI_TEST_EXE ? [] : [root];
  const instance = await electron.launch({ executablePath, args: [...appArgs, `--user-data-dir=${profile}`] });
  try {
    const page = await instance.firstWindow();
    await expect(page.getByRole("status")).toContainText("기록을 열 수 없습니다");
    await instance.evaluate(({ dialog }, filePath) => {
      dialog.showOpenDialog = async () => ({ canceled: false, filePaths: [filePath] });
      dialog.showMessageBox = async () => ({ response: 1, checkboxChecked: false });
    }, backup);
    await page.getByRole("button", { name: "백업 복원" }).click();
    await expect(page.getByRole("checkbox", { name: "복구한 할 일" })).toBeVisible();
    const files = await readdir(profile);
    const damaged = files.find((file) => file.startsWith("planner.sqlite.damaged-"));
    if (!damaged) throw new Error("Damaged database file was not preserved");
    expect(await readFile(join(profile, damaged), "utf8")).toBe(corrupt);
  } finally {
    await instance.close();
    await rm(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
  }
});
