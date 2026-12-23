import { _electron, expect, test } from "@playwright/test";
import { formatDate } from "../src/planner-ui";

test("changes future routine rules and restarts a routine without changing recorded days", async ({}, info) => {
  const app = await _electron.launch({
    executablePath: process.env.ORBI_TEST_EXE,
    args: [`--user-data-dir=${info.outputPath("profile")}`],
  });
  try {
    const page = await app.firstWindow();
    await page.setViewportSize({ width: 460, height: 760 });
    await page.emulateMedia({ reducedMotion: "reduce" });
    const button = (name: string) => page.getByRole("button", { name, exact: true });
    await button("루틴 추가").waitFor();
    await page.clock.setFixedTime(new Date("2026-12-22T10:00:00"));
    await page.evaluate(() => window.dispatchEvent(new Event("focus")));
    await button("루틴 추가").click();
    await page.getByRole("textbox", { name: "루틴 이름" }).fill("산책");
    await button("만들기").click();
    const tuesday = formatDate("2026-12-22", true);
    const wednesday = formatDate("2026-12-23", true);
    const recorded = button(`산책 ${tuesday} 완료`);
    await recorded.click();
    await expect(recorded).toHaveAttribute("aria-pressed", "true");

    const edit = button("산책 루틴 수정");
    await edit.click();
    const dialog = page.getByRole("dialog", { name: "루틴 수정" });
    const name = dialog.getByRole("textbox", { name: "루틴 이름" });
    await expect(name).toBeFocused();
    await name.fill("저녁 산책");
    await dialog.getByRole("button", { name: "목요일", exact: true }).click();
    await dialog.getByRole("button", { name: "변경 저장" }).click();
    await expect(recorded).toHaveAttribute("aria-pressed", "true");
    const scheduled = button(`저녁 산책 ${wednesday} 완료`);
    await expect(scheduled).toBeDisabled();
    await expect(button(`저녁 산책 ${formatDate("2026-12-24", true)} 완료`)).toHaveCount(0);

    await page.reload();
    await page.clock.setFixedTime(new Date("2026-12-23T10:00:00"));
    await page.evaluate(() => window.dispatchEvent(new Event("focus")));
    await expect(recorded).toHaveAttribute("aria-pressed", "true");
    await scheduled.click();
    await expect(scheduled).toHaveAttribute("aria-pressed", "true");
    await button("저녁 산책 루틴 종료").click();
    await expect(button("실행 취소")).toBeVisible();
    await page.getByText("종료한 루틴", { exact: false }).first().click();
    await button("저녁 산책 루틴 다시 시작").click();
    await expect(button("실행 취소")).toHaveCount(0);
    await expect(scheduled).toHaveAttribute("aria-pressed", "true");
    await button("달성 기록").click();
    const breakdown = page.getByRole("region", { name: "루틴별 달성" });
    const row = breakdown.getByRole("listitem").filter({ hasText: "저녁 산책" });
    await expect(row.getByText("2 / 2회")).toBeVisible();
    await expect(breakdown.getByRole("listitem")).toHaveCount(1);
    await button("올해").click();
    await expect(row.getByText("2 / 2회")).toBeVisible();
    await button("월간").click();
    await button("이전 달").click();
    await expect(page.getByRole("heading", { name: "2026년 11월" })).toBeVisible();
    await expect(breakdown.getByText("이 기간에 예정된 루틴이 없어요.")).toBeVisible();
    await button("다음 달").click();
    await expect(row.getByText("2 / 2회")).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
  } finally {
    await app.close();
  }
});
