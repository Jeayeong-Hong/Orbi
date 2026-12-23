import { _electron, expect, test, type Page } from "@playwright/test";
import { readdir, readFile, rename, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { localDate, offsetDate } from "../src/model";
import { formatDate } from "../src/planner-ui";

function launch(profile: string) {
  return _electron.launch({ executablePath: process.env.ORBI_TEST_EXE, args: [`--user-data-dir=${profile}`] });
}

const button = (page: Page, name: string) => page.getByRole("button", { name, exact: true });

test("plans tomorrow and next week without counting future tasks or carrying them early", async ({}, info) => {
  const app = await launch(info.outputPath("profile"));
  try {
    const page = await app.firstWindow();
    await page.getByLabel("새 할 일").waitFor();
    await page.clock.setFixedTime(new Date("2026-12-22T12:00:00"));
    await page.evaluate(() => window.dispatchEvent(new Event("focus")));
    const tomorrow = formatDate("2026-12-23", true);
    const input = page.getByLabel("새 할 일");
    await input.fill("오늘 계획");
    await input.press("Enter");
    await button(page, tomorrow).click();
    await expect(page.getByRole("button", { name: /오늘 계획 .*이월/ })).toHaveCount(0);
    await input.fill("내일 계획");
    await input.press("Enter");
    await expect(page.getByRole("checkbox", { name: "내일 계획" })).toBeDisabled();
    await button(page, "다음 주").click();
    await input.fill("다음 주 계획");
    await input.press("Enter");
    await expect(page.getByRole("checkbox", { name: "다음 주 계획" })).toBeVisible();
    await button(page, "달성 기록").click();
    await expect(page.getByText("0 / 1 완료", { exact: true }).first()).toBeVisible();
    await page.getByRole("button", { name: new RegExp("^" + tomorrow + " .*할 일 1개") }).click();
    await expect(page.getByRole("checkbox", { name: "내일 계획" })).toBeDisabled();
    await page.clock.setFixedTime(new Date("2026-12-23T00:00:01"));
    await page.evaluate(() => window.dispatchEvent(new Event("focus")));
    await expect(page.getByRole("checkbox", { name: "내일 계획" })).toBeEnabled();
    await page.clock.setFixedTime(new Date("2026-12-24T00:00:01"));
    await page.evaluate(() => window.dispatchEvent(new Event("focus")));
    await expect(button(page, formatDate("2026-12-24", true))).toHaveAttribute("aria-pressed", "true");
  } finally { await app.close(); }
});

test("keeps drafts separate across dates, weeks and restarts and clears submitted drafts", async ({}, info) => {
  const profile = info.outputPath("profile");
  let app = await launch(profile);
  try {
    let page = await app.firstWindow();
    const note = page.getByLabel("새 한 줄 메모", { exact: true });
    await note.fill("메모 초안");
    await button(page, "새 메모를 주간 회고에 표시").click();
    await page.getByLabel("새 할 일").fill("할 일 초안");
    await button(page, "이전 주").click();
    await expect(note).toHaveValue("");
    await note.fill("지난주 메모");
    await button(page, "주간 회고").click();
    const wins = page.getByLabel("잘한 점");
    await wins.fill("이번 주 초안");
    await button(page, "이전 회고 주").click();
    await expect(wins).toHaveValue("");
    await wins.fill("다른 회고");
    await button(page, "다음 회고 주").click();
    await expect(wins).toHaveValue("이번 주 초안");
    await button(page, "오늘").click();
    await expect(note).toHaveValue("메모 초안");
    await app.close();
    app = await launch(profile);
    page = await app.firstWindow();
    await expect(page.getByLabel("새 할 일")).toHaveValue("할 일 초안");
    await expect(button(page, "새 메모를 주간 회고에 표시")).toHaveAttribute("aria-pressed", "true");
    const input = page.getByLabel("새 한 줄 메모", { exact: true });
    await expect(input).toHaveValue("메모 초안");
    await input.press("Enter");
    await expect(input).toHaveValue("");
    await button(page, "주간 회고").click();
    await expect(page.getByText("메모 초안", { exact: true })).toBeVisible();
    await expect(page.getByLabel("잘한 점")).toHaveValue("이번 주 초안");
    await button(page, "회고 저장").click();
    await expect(page.getByText("회고를 저장했어요.")).toBeVisible();
    await page.reload();
    await expect(input).toHaveValue("");
    await button(page, "이전 주").click();
    await expect(input).toHaveValue("지난주 메모");
  } finally { await app.close(); }
});

test("edits completed pinned tasks and flagged notes, undoes deletes without reverting later changes", async ({}, info) => {
  const app = await launch(info.outputPath("profile"));
  try {
    const page = await app.firstWindow();
    await page.setViewportSize({ width: 460, height: 760 });
    await page.emulateMedia({ reducedMotion: "reduce" });
    const task = page.getByLabel("새 할 일");
    await task.fill("책 읽기");
    await task.press("Enter");
    await page.getByRole("checkbox", { name: "책 읽기" }).click();
    await expect(page.getByRole("checkbox", { name: "책 읽기" })).toBeChecked();
    await button(page, "책 읽기 고정").click();
    await button(page, "책 읽기 수정").click();
    const edit = page.getByRole("dialog").getByRole("textbox", { name: "할 일 내용" });
    await expect(edit).toBeFocused();
    await edit.fill("   ");
    await expect(button(page, "수정 저장")).toBeDisabled();
    await edit.press("Escape");
    await expect(button(page, "책 읽기 수정")).toBeFocused();
    await button(page, "책 읽기 수정").click();
    await edit.fill("  독서  ");
    await edit.press("Enter");
    await expect(page.getByRole("checkbox", { name: "독서" })).toBeChecked();
    await expect(button(page, "독서 고정")).toHaveAttribute("aria-pressed", "true");
    await button(page, "독서 삭제").click();
    await expect(button(page, "실행 취소")).toBeVisible();
    await task.fill("운동");
    await task.press("Enter");
    await expect(page.getByRole("checkbox", { name: "운동" })).toBeVisible();
    await button(page, "실행 취소").click();
    await expect(page.getByRole("checkbox", { name: "독서" })).toBeChecked();
    await expect(page.getByRole("checkbox", { name: "운동" })).toBeVisible();
    const note = page.getByLabel("새 한 줄 메모", { exact: true });
    await note.fill("표시할 메모");
    await button(page, "새 메모를 주간 회고에 표시").click();
    await note.press("Enter");
    await button(page, "표시할 메모 수정").click();
    await page.getByRole("dialog").getByRole("textbox", { name: "메모 내용" }).fill("바뀐 메모");
    await button(page, "수정 저장").click();
    await button(page, "바뀐 메모 삭제").click();
    await expect(button(page, "바뀐 메모 삭제")).toHaveCount(0);
    await button(page, "실행 취소").click();
    await button(page, "주간 회고").click();
    await expect(page.getByText("바뀐 메모")).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
  } finally { await app.close(); }
});

test("backs up before replacing data and prevents a failed safety copy from overwriting records", async ({}, info) => {
  const profile = info.outputPath("profile");
  const app = await launch(profile);
  try {
    const page = await app.firstWindow();
    const file = info.outputPath("empty.json");
    const task = page.getByLabel("새 할 일");
    await task.waitFor();
    await writeFile(file, JSON.stringify({ version: 1, planner: await page.evaluate(() => window.orbi.load()) }));
    await app.evaluate(({ dialog }, filePath) => {
      dialog.showOpenDialog = async () => ({ canceled: false, filePaths: [filePath] });
      dialog.showMessageBox = async () => ({ response: 1, checkboxChecked: false });
    }, file);
    await task.fill("복원 전 기록");
    await task.press("Enter");
    const row = page.getByRole("checkbox", { name: "복원 전 기록" });
    await expect(row).toBeVisible();
    const dir = join(profile, "backups");
    expect(await readdir(dir)).toHaveLength(1);
    await task.fill("미완성 초안");
    const settings = button(page, "설정");
    const settingsDialog = page.getByRole("dialog", { name: "설정", exact: true });
    const restore = settingsDialog.getByRole("button", { name: "백업 복원", exact: true });
    await settings.click();
    await restore.click();
    await expect(settingsDialog).toBeHidden();
    await expect(row).toHaveCount(0);
    await expect(task).toHaveValue("");
    const backups = await readdir(dir);
    expect(backups).toHaveLength(2);
    for (const name of backups) expect(await readFile(join(dir, name), "utf8")).toContain("복원 전 기록");
    await task.fill("유지할 기록");
    await task.press("Enter");
    const kept = page.getByRole("checkbox", { name: "유지할 기록" });
    await expect(kept).toBeVisible();
    await rename(dir, join(profile, "saved-backups"));
    await writeFile(dir, "directory unavailable");
    await settings.click();
    await restore.click();
    await expect(settingsDialog.getByRole("status").filter({ hasText: "복원하지 못했습니다" })).toBeVisible();
    await page.reload();
    await expect(kept).toBeVisible();
  } finally { await app.close(); }
});

test("keeps midnight drafts on their original day and continues saving when daily backup is blocked", async ({}, info) => {
  const profile = info.outputPath("profile");
  const app = await launch(profile);
  try {
    const page = await app.firstWindow();
    const task = page.getByLabel("새 할 일");
    await task.waitFor();
    await writeFile(join(profile, "backups"), "directory unavailable");
    await page.clock.setFixedTime(new Date("2026-12-21T23:59:59"));
    await page.evaluate(() => window.dispatchEvent(new Event("focus")));
    await expect(button(page, formatDate("2026-12-21", true))).toHaveAttribute("aria-pressed", "true");
    await task.fill("자정 전");
    await page.clock.setFixedTime(new Date("2026-12-22T00:00:01"));
    await page.evaluate(() => window.dispatchEvent(new Event("focus")));
    await expect(task).toHaveValue("");
    await button(page, formatDate("2026-12-21", true)).click();
    await expect(task).toHaveValue("자정 전");
    await task.press("Enter");
    await expect(page.getByRole("checkbox", { name: "자정 전" })).toBeVisible();
    await expect(page.getByRole("dialog", { name: "설정", exact: true })).toBeHidden();
    await expect(page.getByRole("status").filter({ hasText: "기록 저장됨 · 자동 백업 실패" })).toBeVisible();
    await page.getByRole("checkbox", { name: "자정 전" }).click();
    await expect(page.getByRole("checkbox", { name: "자정 전" })).toBeChecked();
    await rename(join(profile, "backups"), join(profile, "blocker"));
    await button(page, "자정 전 고정").click();
    await expect(button(page, "자정 전 고정")).toHaveAttribute("aria-pressed", "true");
    const [backup] = await readdir(join(profile, "backups"));
    if (!backup) throw new Error("Missing retried backup");
    expect(JSON.parse(await readFile(join(profile, "backups", backup), "utf8")).planner.tasks[0].completed).toBe(false);
    await button(page, "오늘").click();
    await expect(page.getByRole("checkbox", { name: "자정 전" })).toHaveCount(0);
  } finally { await app.close(); }
});

test("retains an open edit across midnight without changing the original task date", async ({}, info) => {
  const app = await launch(info.outputPath("profile"));
  try {
    const page = await app.firstWindow();
    const input = page.getByLabel("새 할 일");
    await input.waitFor();
    await page.clock.setFixedTime(new Date("2026-12-22T23:59:59"));
    await page.evaluate(() => window.dispatchEvent(new Event("focus")));
    await expect(button(page, formatDate("2026-12-22", true))).toHaveAttribute("aria-current", "date");
    await input.fill("편집 전");
    await input.press("Enter");
    await button(page, "편집 전 수정").click();
    const edit = page.getByRole("dialog").getByRole("textbox", { name: "할 일 내용" });
    await edit.fill("편집 후");
    await page.clock.setFixedTime(new Date("2026-12-23T00:00:01"));
    await page.evaluate(() => window.dispatchEvent(new Event("focus")));
    await expect(button(page, formatDate("2026-12-23", true))).toHaveAttribute("aria-current", "date");
    await expect(edit).toHaveValue("편집 후");
    await edit.press("Enter");
    await expect(page.getByRole("checkbox", { name: "편집 후" })).toBeVisible();
    expect(await page.evaluate(async () => (await window.orbi.load()).tasks[0]?.date)).toBe("2026-12-22");
  } finally { await app.close(); }
});

test("uses the selected day for a routine and resets Today without breaking calendar navigation", async ({}, info) => {
  const app = await launch(info.outputPath("profile"));
  try {
    const page = await app.firstWindow();
    const today = localDate(new Date(2026, 11, 22));
    await page.clock.setFixedTime(new Date(today + "T09:00:00"));
    await page.getByLabel("새 할 일").waitFor();
    await page.evaluate(() => window.dispatchEvent(new Event("focus")));
    const day = formatDate(offsetDate(today, -1), true);
    await button(page, day).click();
    await button(page, "루틴 추가").click();
    await page.getByLabel("루틴 이름").fill("산책");
    await button(page, "만들기").click();
    await expect(button(page, "산책 " + day + " 완료")).toBeEnabled();
    await button(page, "산책 루틴 종료").click();
    await expect(button(page, "루틴 추가")).toBeFocused();
    await button(page, "실행 취소").click();
    await expect(button(page, "산책 루틴 종료")).toBeVisible();
    await button(page, "달성 기록").click();
    await button(page, "오늘").click();
    await expect(button(page, formatDate(today, true))).toHaveAttribute("aria-pressed", "true");
    await button(page, "달성 기록").click();
    await page.getByRole("button", { name: new RegExp("^" + day) }).click();
    await expect(button(page, day)).toHaveAttribute("aria-pressed", "true");
  } finally { await app.close(); }
});
