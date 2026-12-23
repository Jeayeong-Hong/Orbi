import { mkdtemp, readFile, readdir, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { _electron as electron, expect, test } from "@playwright/test";
import { localDate, offsetDate, weekStart } from "../src/model";
import { formatDate } from "../src/planner-ui";

function launch(profile: string) {
  const executablePath = process.env.ORBI_TEST_EXE;
  if (!executablePath) throw new Error("Windows package is required for the desktop tests.");
  return electron.launch({ executablePath, args: [`--user-data-dir=${profile}`] });
}

test("opens directly on Today, keeps records after restart, and covers backups and compact keyboard navigation", async ({}, testInfo) => {
  const profile = await mkdtemp(join(tmpdir(), "orbi-e2e-"));
  const backup = join(profile, "backup.json");
  let instance = await launch(profile);
  try {
    const page = await instance.firstWindow();
    await page.setViewportSize({ width: 1280, height: 960 });
    const errors: string[] = [];
    page.on("pageerror", (error) => errors.push(error.message));
    await expect(page.getByRole("heading", { name: "오늘", exact: true })).toBeVisible();
    await page.screenshot({ path: testInfo.outputPath("today-empty.png"), fullPage: true, animations: "disabled" });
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
    await expect(page.getByRole("heading", { name: "전날 기록", exact: true })).toHaveCount(1);
    await task.fill("전날 미완료 항목");
    await task.press("Enter");
    await expect(page.getByRole("checkbox", { name: "전날 미완료 항목" })).toBeVisible();
    await page.getByRole("button", { name: "오늘로 돌아가기" }).click();
    await expect(page.getByRole("heading", { name: "전날 기록", exact: true })).toHaveCount(0);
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
    await page.screenshot({ path: testInfo.outputPath("today.png"), fullPage: true, animations: "disabled" });

    await page.getByRole("button", { name: "메뉴 접기" }).click();
    await expect(page.getByRole("button", { name: "메뉴 펼치기" })).toHaveAttribute("aria-expanded", "false");
    await page.getByRole("button", { name: "메뉴 펼치기" }).click();
    await expect(page.getByRole("button", { name: "메뉴 접기" })).toHaveAttribute("aria-expanded", "true");
    await page.getByRole("navigation", { name: "주 메뉴" }).getByRole("button", { name: "주간 회고" }).click();
    await expect(page.getByText("먼저 예시를 작성했다", { exact: true })).toBeVisible();
    await page.getByRole("textbox", { name: "잘한 점" }).fill("꾸준히 기록했다");
    await page.getByRole("button", { name: "회고 저장" }).click();
    await expect(page.getByText("회고를 저장했어요.")).toBeVisible();
    await page.screenshot({ path: testInfo.outputPath("review.png"), fullPage: true, animations: "disabled" });
    await page.getByRole("navigation", { name: "주 메뉴" }).getByRole("button", { name: "달성 기록" }).click();
    await expect(page.getByRole("heading", { name: "달성 기록", exact: true })).toBeVisible();
    await expect(page.getByRole("button", { name: "올해", exact: true })).toBeVisible();
    await page.screenshot({ path: testInfo.outputPath("month.png"), fullPage: true, animations: "disabled" });
    await page.getByRole("button", { name: "올해", exact: true }).click();
    const annualHeading = `${today.slice(0, 4)}년 한눈에`;
    await expect(page.getByRole("heading", { name: annualHeading, exact: true })).toBeVisible();
    await page.screenshot({ path: testInfo.outputPath("year.png"), fullPage: true, animations: "disabled" });

    const settings = page.getByRole("button", { name: "설정", exact: true });
    const settingsDialog = page.getByRole("dialog", { name: "설정", exact: true });
    await expect(page.getByRole("button", { name: /백업 내보내기|백업 복원/ })).toHaveCount(0);
    await expect(page.getByRole("group", { name: "앱 업데이트" })).toHaveCount(0);
    await settings.press("Enter");
    await expect(settingsDialog.getByRole("group", { name: "앱 업데이트" })).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(settingsDialog).toBeHidden();
    await expect(settings).toBeFocused();

    const todayNav = page.getByRole("navigation", { name: "주 메뉴" }).getByRole("button", { name: "오늘", exact: true });
    const todayBounds = await todayNav.boundingBox();
    if (!todayBounds) throw new Error("Today navigation is outside the viewport");
    const backdropX = todayBounds.x + todayBounds.width / 2;
    const backdropY = todayBounds.y + todayBounds.height / 2;
    await settings.click();
    const dialogBounds = await settingsDialog.boundingBox();
    if (!dialogBounds) throw new Error("Settings dialog is outside the viewport");
    expect(backdropX).toBeLessThan(dialogBounds.x);
    await page.mouse.click(backdropX, backdropY);
    await page.keyboard.press("Escape");
    await expect(settingsDialog).toBeHidden();
    await expect(page.getByRole("heading", { name: annualHeading, exact: true })).toBeVisible();

    await instance.evaluate(({ dialog }, filePath) => {
      dialog.showSaveDialog = async () => ({ canceled: false, filePath });
      dialog.showOpenDialog = async () => ({ canceled: false, filePaths: [filePath] });
      dialog.showMessageBox = async () => ({ response: 1, checkboxChecked: false });
    }, backup);
    await settings.click();
    await settingsDialog.getByRole("button", { name: "백업 내보내기", exact: true }).click();
    await expect(settingsDialog.getByRole("status").filter({ hasText: "백업을 저장했습니다." })).toBeVisible();
    const contents = await readFile(backup, "utf8");
    expect(contents).toContain("Orbi 기록 확인");
    expect(contents).toContain("꾸준히 기록했다");
    expect((await readFile(join(profile, "planner.sqlite"))).toString("ascii", 0, 15)).toBe("SQLite format 3");

    await writeFile(backup, '{"version":1,"planner":{}}', "utf8");
    const restore = settingsDialog.getByRole("button", { name: "백업 복원", exact: true });
    await restore.click();
    await expect(settingsDialog.getByRole("status").filter({ hasText: "백업을 복원하지 못했습니다." })).toBeVisible();
    await writeFile(backup, contents.replace("Orbi 기록 확인", "복원한 기록 확인"), "utf8");
    await restore.click();
    await expect(settingsDialog).toBeHidden();
    await expect(page.getByRole("checkbox", { name: "복원한 기록 확인" })).toBeChecked();
    expect(errors).toEqual([]);
    await instance.close();

    instance = await launch(profile);
    const reopened = await instance.firstWindow();
    await expect(reopened.getByRole("checkbox", { name: "복원한 기록 확인" })).toBeChecked();
    await reopened.setViewportSize({ width: 480, height: 760 });
    await reopened.emulateMedia({ reducedMotion: "reduce" });
    await reopened.screenshot({ path: testInfo.outputPath("compact.png"), fullPage: true, animations: "disabled" });
    expect(await reopened.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0);
    await reopened.getByRole("button", { name: "설정", exact: true }).press("Enter");
    const compactDialog = reopened.getByRole("dialog", { name: "설정", exact: true });
    await expect(compactDialog).toBeVisible();
    expect(await compactDialog.evaluate((dialog) => dialog.scrollWidth - dialog.clientWidth)).toBeLessThanOrEqual(0);
    const compactBounds = await compactDialog.boundingBox();
    if (!compactBounds) throw new Error("Settings dialog is outside the viewport");
    expect(compactBounds.x).toBeGreaterThanOrEqual(0);
    expect(compactBounds.x + compactBounds.width).toBeLessThanOrEqual(480);
    await reopened.keyboard.press("Escape");
    await expect(compactDialog).toBeHidden();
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
  const instance = await launch(profile);
  try {
    const page = await instance.firstWindow();
    await expect(page.getByRole("group", { name: "로컬 저장 및 백업" }).getByRole("status")).toContainText("기록을 열 수 없습니다");
    await expect(page.getByRole("group", { name: "앱 업데이트" })).toBeVisible();
    await expect(page.getByRole("dialog", { name: "설정", exact: true })).toBeHidden();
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

test("animates navigation and task interactions while honoring reduced motion", async () => {
  const profile = await mkdtemp(join(tmpdir(), "orbi-motion-"));
  const instance = await launch(profile);
  try {
    const page = await instance.firstWindow();
    await page.emulateMedia({ reducedMotion: "no-preference" });
    const main = page.getByRole("main");
    const navigation = page.getByRole("navigation", { name: "주 메뉴" });
    const review = navigation.getByRole("button", { name: "주간 회고" });
    await expect(review).toHaveCSS("transition-property", /background-color/);
    await expect(review).toHaveCSS("transition-property", /transform/);
    await page.evaluate(() => {
      document.addEventListener("animationstart", (event) => {
        if (event.target instanceof HTMLElement && event.target.matches(".orbi-screen")) {
          document.documentElement.dataset.animatedScreen = event.target.dataset.screen;
        }
      });
      const taskMotion = new MutationObserver(() => {
        const rows = Array.from(document.querySelectorAll(".orbi-task-row"));
        if (rows.some((row) => row.getAnimations().some((animation) => animation.id === "orbi-reorder"))) {
          document.documentElement.dataset.reorderedTask = "true";
        }
      });
      taskMotion.observe(document.body, { childList: true, subtree: true });
    });
    await review.press("Enter");
    await expect(page.getByRole("heading", { name: "주간 회고" })).toBeVisible();
    await expect(main).toBeFocused();
    await expect(page.locator("html")).toHaveAttribute("data-animated-screen", "review");
    await navigation.getByRole("button", { name: "달성 기록" }).press("Enter");
    await page.locator(".orbi-screen").evaluate((screen) => Promise.allSettled(screen.getAnimations().map((motion) => motion.finished)));
    await page.setViewportSize({ width: 760, height: 760 });
    await page.evaluate(() => {
      const layout = document.querySelector(".orbi-records-layout");
      if (!layout) throw new Error("Missing records panels");
      const recordReorder = new MutationObserver(() => {
        const year = layout.querySelector("[data-motion-position='year']");
        const effect = year?.getAnimations().find((motion) => motion.id === "orbi-reorder")?.effect;
        if (effect instanceof KeyframeEffect) {
          document.documentElement.dataset.recordMotionX = effect.getKeyframes()[0]?.translate?.toString().split(" ")[0];
        }
      });
      recordReorder.observe(layout, { childList: true });
    });
    await page.getByRole("button", { name: "올해", exact: true }).press("Enter");
    await expect(page.locator("html")).toHaveAttribute("data-record-motion-x", /^0(?:px)?$/);
    await navigation.getByRole("button", { name: "오늘", exact: true }).press("Enter");
    await expect(main).toBeFocused();
    await expect(page.getByRole("heading", { name: "오늘", exact: true })).toBeVisible();

    const input = page.getByRole("textbox", { name: "새 할 일" });
    await input.fill("움직임 확인");
    await input.press("Enter");
    await expect(page.getByRole("checkbox", { name: "움직임 확인" })).toBeVisible();
    await input.fill("고정 위치 확인");
    await input.press("Enter");
    await page.getByRole("button", { name: "고정 위치 확인 고정" }).press("Enter");
    await expect(page.getByRole("region", { name: "할 일", exact: true }).getByRole("checkbox").first()).toHaveAccessibleName("고정 위치 확인");
    await expect(page.locator("html")).toHaveAttribute("data-reordered-task", "true");
    await page.getByRole("button", { name: "움직임 확인 삭제" }).press("Enter");
    await expect(page.getByRole("checkbox", { name: "움직임 확인" })).toHaveCount(0);
    await expect(page.getByRole("checkbox", { name: "고정 위치 확인" })).toBeFocused();
    await page.getByRole("button", { name: "고정 위치 확인 삭제" }).press("Enter");
    await expect(input).toBeFocused();

    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.setViewportSize({ width: 480, height: 760 });
    await page.getByRole("button", { name: "메뉴 펼치기" }).press("Enter");
    await expect(page.getByRole("button", { name: "메뉴 접기" })).toBeFocused();
    await review.press("Enter");
    await expect(page.locator(".orbi-screen")).toHaveCSS("animation-name", "none");
    await expect(review).toHaveCSS("transition-duration", "0s");
    await expect(main).toBeFocused();
    expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0);
  } finally {
    await instance.close();
    await rm(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
  }
});
