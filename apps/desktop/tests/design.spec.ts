import { _electron as electron, expect, test as base, type Page } from "@playwright/test";
import { localDate, offsetDate, weekStart } from "../src/model";
import { formatDate } from "../src/planner-ui";

const test = base.extend<{ page: Page }>({
  page: async ({}, runWithPage, testInfo) => {
    const executablePath = process.env.ORBI_TEST_EXE;
    if (!executablePath) throw new Error("Windows package is required for the desktop tests.");
    const app = await electron.launch({
      executablePath,
      args: [`--user-data-dir=${testInfo.outputPath("profile")}`],
    });
    try {
      await runWithPage(await app.firstWindow());
    } finally {
      await app.close();
    }
  },
});

test("places the achievement summary to the right and keeps room around the routine button", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  const main = page.getByRole("main");
  const tasks = main.getByRole("region", { name: "할 일", exact: true });
  const routines = main.getByRole("region", { name: "주간 루틴", exact: true });
  const summary = main.getByRole("region", { name: "달성 기록", exact: true });
  const addRoutine = routines.getByRole("button", { name: "루틴 추가", exact: true });

  async function expectRoutineInset(minimum: number) {
    await expect(addRoutine).toBeVisible();
    const [cardRight, buttonRight] = await Promise.all([
      routines.evaluate((card) => card.getBoundingClientRect().right),
      addRoutine.evaluate((button) => button.getBoundingClientRect().right),
    ]);
    expect.soft(cardRight - buttonRight, "space to the right of the routine button").toBeGreaterThanOrEqual(minimum);
  }

  await test.step("1440px viewport uses two columns with at least 28px of button inset", async () => {
    await page.setViewportSize({ width: 1440, height: 960 });
    await expect(summary).toBeVisible();
    const [summaryLeft, tasksRight, routinesRight] = await Promise.all([
      summary.evaluate((card) => card.getBoundingClientRect().left),
      tasks.evaluate((card) => card.getBoundingClientRect().right),
      routines.evaluate((card) => card.getBoundingClientRect().right),
    ]);
    expect.soft(summaryLeft, "achievement summary starts to the right of both cards").toBeGreaterThanOrEqual(Math.max(tasksRight, routinesRight));
    await expectRoutineInset(28);
  });

  await test.step("460px viewport fits the app with at least 16px of button inset", async () => {
    await page.setViewportSize({ width: 460, height: 760 });
    await expectRoutineInset(16);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0);
  });
});

test("carries yesterday's task with a text-only button", async ({ page }) => {
  const title = "전날 미완료 항목";
  const today = localDate();
  const yesterday = offsetDate(today, -1);
  const tasks = page.getByRole("region", { name: "할 일", exact: true });
  const task = tasks.getByRole("checkbox", { name: title, exact: true });
  if (weekStart(yesterday) !== weekStart(today)) await page.getByRole("button", { name: "이전 주", exact: true }).click();
  await page.getByRole("button", { name: formatDate(yesterday, true), exact: true }).click();
  const input = tasks.getByRole("textbox", { name: "새 할 일" });
  await input.fill(title);
  await input.press("Enter");
  await expect(task).toBeVisible();
  await page.getByRole("button", { name: "오늘로 돌아가기" }).click();
  await expect(task).toHaveCount(0);

  const yesterdayRecords = page.getByRole("region", { name: "어제 기록", exact: true });
  const carry = yesterdayRecords.getByRole("button", { name: `${title} ${formatDate(today)}로 이월`, exact: true });
  await expect(carry).toHaveText("이월");
  expect.soft(await carry.locator("svg").count(), "carry button has no SVG").toBe(0);
  await carry.click();
  await expect(task).toBeVisible();
  await expect(yesterdayRecords.getByText("이월됨", { exact: true })).toBeVisible();
});
