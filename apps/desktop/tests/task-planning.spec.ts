import { _electron, expect, test, type Page } from "@playwright/test";
import { formatDate } from "../src/planner-ui";

const button = (page: Page, name: string) => page.getByRole("button", { name, exact: true });

async function addTask(page: Page, title: string) {
  const input = page.getByRole("textbox", { name: "새 할 일" });
  await input.fill(title);
  await input.press("Enter");
  await expect(page.getByRole("checkbox", { name: title, exact: true })).toBeVisible();
}

test("moves a task and keeps its independent deadline after restarting", async ({}, info) => {
  const launch = () => _electron.launch({
    executablePath: process.env.ORBI_TEST_EXE,
    args: [`--user-data-dir=${info.outputPath("profile")}`],
  });
  let app = await launch();
  try {
    const page = await app.firstWindow();
    await page.getByRole("textbox", { name: "새 할 일" }).waitFor();
    await page.clock.setFixedTime(new Date("2026-12-22T12:00:00"));
    await page.evaluate(() => window.dispatchEvent(new Event("focus")));
    await addTask(page, "오늘 계획");
    await addTask(page, "자료 읽기");
    await button(page, "자료 읽기 고정").click();
    await expect(button(page, "자료 읽기 고정")).toHaveAttribute("aria-pressed", "true");
    await button(page, "자료 읽기 수정").click();
    await page.getByLabel("계획일", { exact: true }).fill("2026-12-23");
    await page.getByLabel("마감일", { exact: true }).fill("2026-12-21");
    await button(page, "수정 저장").click();
    await expect(page.getByRole("checkbox", { name: "자료 읽기" })).toHaveCount(0);
    await button(page, "미완료").click();
    await page.setViewportSize({ width: 460, height: 760 });
    const heading = page.getByRole("heading", { name: "미완료 할 일" });
    await expect(heading).toBeVisible();
    expect((await heading.boundingBox())?.y).toBeLessThan(240);
    await expect(page.getByRole("region", { name: "미완료 목록" }).getByText("마감 지남", { exact: true })).toBeVisible();
    await expect(page.getByRole("checkbox", { name: "오늘 계획" })).toBeEnabled();
    await button(page, "마감 지남").click();
    await expect(page.getByRole("checkbox", { name: "오늘 계획" })).toHaveCount(0);
    await expect(page.getByRole("checkbox", { name: "자료 읽기" })).toBeDisabled();
    await button(page, "미래 계획").click();
    await expect(page.getByRole("checkbox", { name: "자료 읽기" })).toBeDisabled();
    await button(page, "자료 읽기 계획일 열기").click();
    await expect(button(page, formatDate("2026-12-23", true))).toHaveAttribute("aria-pressed", "true");
    await app.close();
    app = await launch();
    const reopened = await app.firstWindow();
    await reopened.getByRole("textbox", { name: "새 할 일" }).waitFor();
    await reopened.clock.setFixedTime(new Date("2026-12-23T12:00:00"));
    await reopened.evaluate(() => window.dispatchEvent(new Event("focus")));
    await button(reopened, "미완료").click();
    await reopened.getByRole("checkbox", { name: "자료 읽기" }).click();
    await expect(reopened.getByRole("checkbox", { name: "자료 읽기" })).toHaveCount(0);
    await reopened.getByRole("checkbox", { name: "오늘 계획" }).click();
    await expect(reopened.getByText("미완료 할 일이 없어요.")).toBeVisible();
    await button(reopened, "오늘").click();
    await expect(button(reopened, "자료 읽기 고정")).toHaveAttribute("aria-pressed", "true");
    await button(reopened, "자료 읽기 수정").click();
    await expect(reopened.getByLabel("계획일", { exact: true })).toBeDisabled();
    const due = reopened.getByLabel("마감일", { exact: true });
    await expect(due).toHaveValue("2026-12-21");
    await due.fill("");
    await button(reopened, "수정 저장").click();
    await expect(reopened.getByRole("dialog")).toHaveCount(0);
    const updated = await reopened.evaluate(async () => (await window.orbi.load()).tasks.find((task) => task.title === "자료 읽기"));
    expect(updated).toMatchObject({
      completed: true, pinned: true, date: "2026-12-23",
    });
    expect(updated?.dueOn).toBeUndefined();
  } finally {
    await app.close();
  }
});

test("persists pointer and keyboard order within the selected day and pin group", async ({}, info) => {
  const app = await _electron.launch({
    executablePath: process.env.ORBI_TEST_EXE,
    args: [`--user-data-dir=${info.outputPath("profile")}`],
  });
  try {
    const page = await app.firstWindow();
    page.setDefaultTimeout(5000);
    await page.setViewportSize({ width: 460, height: 760 });
    await page.emulateMedia({ reducedMotion: "reduce" });
    for (const title of ["첫 번째", "두 번째", "세 번째"]) await addTask(page, title);
    await button(page, "첫 번째 고정").click();
    await expect(button(page, "첫 번째 고정")).toHaveAttribute("aria-pressed", "true");
    const items = page.getByRole("region", { name: "할 일", exact: true }).getByRole("checkbox");
    await expect(items.first()).toHaveAccessibleName("첫 번째");
    const target = page.getByRole("listitem").filter({ has: page.getByRole("checkbox", { name: "두 번째", exact: true }) });
    await test.step("drag the third task before the second task", async () => {
      await button(page, "세 번째 순서 변경").dragTo(target, { targetPosition: { x: 120, y: 8 }, timeout: 5000 });
    });
    await expect(items.nth(1)).toHaveAccessibleName("세 번째");
    const grip = button(page, "두 번째 순서 변경");
    await grip.focus();
    await grip.press("ArrowUp");
    await expect(items.nth(1)).toHaveAccessibleName("두 번째");
    await expect(grip).toBeFocused();
    await grip.press("ArrowUp");
    await expect(items.first()).toHaveAccessibleName("첫 번째");
    await grip.press("ArrowDown");
    await expect(items.nth(1)).toHaveAccessibleName("세 번째");
    await grip.click();
    await button(page, "위로").click();
    await expect(items.nth(1)).toHaveAccessibleName("두 번째");
    await expect(grip).toBeFocused();
    await grip.press("ArrowDown");
    await expect(items.nth(1)).toHaveAccessibleName("세 번째");
    await page.reload();
    await expect(items.nth(1)).toHaveAccessibleName("세 번째");
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
  } finally {
    await app.close();
  }
});

test("keeps the open editor when an item ages out of the future filter at midnight", async ({}, info) => {
  const app = await _electron.launch({
    executablePath: process.env.ORBI_TEST_EXE,
    args: [`--user-data-dir=${info.outputPath("profile")}`],
  });
  try {
    const page = await app.firstWindow();
    await page.getByRole("textbox", { name: "새 할 일" }).waitFor();
    await page.clock.setFixedTime(new Date("2026-12-22T23:59:50"));
    await page.evaluate(() => window.dispatchEvent(new Event("focus")));
    await button(page, formatDate("2026-12-23", true)).click();
    await addTask(page, "다음 날 계획");
    await button(page, "미완료").click();
    await button(page, "미래 계획").click();
    await button(page, "다음 날 계획 수정").click();
    const input = page.getByRole("dialog").getByRole("textbox", { name: "할 일 내용" });
    await input.fill("다음 날 계획 수정 중");
    await page.clock.setFixedTime(new Date("2026-12-23T00:00:01"));
    await page.evaluate(() => window.dispatchEvent(new Event("focus")));
    await expect(input).toHaveValue("다음 날 계획 수정 중");
    await button(page, "수정 저장").click();
    await expect(page.getByText("이 필터에 해당하는 할 일이 없어요.")).toBeVisible();
    await button(page, "전체").click();
    await expect(page.getByRole("checkbox", { name: "다음 날 계획 수정 중" })).toBeEnabled();
  } finally { await app.close(); }
});
