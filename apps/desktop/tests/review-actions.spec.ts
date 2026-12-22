import { _electron, expect, test } from "@playwright/test";
import { formatDate } from "../src/planner-ui";

test("carries a saved review action into the next week's review as a completed task", async ({}, info) => {
  const monday = "2026-12-28";
  const title = "도서관 가기";
  const app = await _electron.launch({
    executablePath: process.env.ORBI_TEST_EXE,
    args: [`--user-data-dir=${info.outputPath("profile")}`],
  });
  try {
    const page = await app.firstWindow();
    const button = (name: string) => page.getByRole("button", { name, exact: true });
    const review = button("주간 회고");
    await page.getByRole("textbox", { name: "새 할 일", exact: true }).waitFor();
    await page.clock.setFixedTime(new Date("2026-12-22T12:00:00"));
    await page.evaluate(() => window.dispatchEvent(new Event("focus")));
    await expect(button(formatDate("2026-12-22", true))).toHaveAttribute("aria-current", "date");
    await review.click();
    await page.getByRole("textbox", { name: "다음 주에 할 일", exact: true }).fill(`- ${title}\n- ${title}`);
    await button("회고 저장").click();

    const planDate = page.getByRole("combobox", { name: "다음 주 계획일", exact: true });
    await expect(planDate).toBeVisible();
    await planDate.selectOption(monday);
    const add = button(`${title} 할 일로 추가`);
    await expect(add).toHaveCount(1);
    await add.click();
    const openName = `${title} 계획일 열기`;
    const open = button(openName).or(page.getByRole("link", { name: openName, exact: true }));
    await expect(open).toBeVisible();
    await expect(open).toBeFocused();
    await expect(add).toHaveCount(0);
    await open.click();

    const mondayButton = button(formatDate(monday, true));
    await expect(mondayButton).toHaveAttribute("aria-pressed", "true");
    const tasks = page.getByRole("region", { name: "할 일", exact: true });
    await expect(tasks.getByRole("checkbox")).toHaveCount(1);
    const task = tasks.getByRole("checkbox", { name: title, exact: true });
    await expect(task).toBeDisabled();
    await button(`${title} 삭제`).click();
    await expect(button("실행 취소")).toBeVisible();
    await review.click();
    await add.click();
    await expect(open).toBeVisible();
    await expect(button("실행 취소")).toHaveCount(0);
    await open.click();
    await expect(tasks.getByRole("checkbox")).toHaveCount(1);

    await page.clock.setFixedTime(new Date(`${monday}T12:00:00`));
    await page.evaluate(() => window.dispatchEvent(new Event("focus")));
    await expect(mondayButton).toHaveAttribute("aria-current", "date");
    await expect(task).toBeEnabled();
    await task.click();
    await expect(task).toBeChecked();
    await review.click();

    const carryover = page.getByRole("region", { name: "지난 회고에서 등록", exact: true });
    await expect(carryover.getByText(title, { exact: true })).toBeVisible();
    await expect(carryover.getByText("완료", { exact: true })).toBeVisible();
  } finally {
    await app.close();
  }
});
