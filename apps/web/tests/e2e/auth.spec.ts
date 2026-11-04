import { expect, test } from "@playwright/test";

test("protected account redirects safely without Supabase setup", async ({ page }) => {
  await page.goto("/account?next=https://evil.example");
  await expect(page).toHaveURL(/\/login\?status=unavailable$/);
  await expect(page.getByRole("heading", { name: "로그인", exact: true })).toBeVisible();
});

test("auth pages explain unavailable setup, fit mobile, and support keyboard navigation", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  for (const path of ["/login", "/signup"]) {
    const response = await page.goto(path);
    expect(response?.headers()["cache-control"]).toContain("no-store");
    await expect(page.getByRole("status")).toContainText("인증을 사용할 수 없어요");
    await expect(page.getByRole("textbox", { name: "이메일" })).toBeDisabled();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    await page.keyboard.press("Tab");
    await expect(page.getByRole("link", { name: "본문으로 건너뛰기" })).toBeFocused();
    await page.keyboard.press("Enter");
    await expect(page.getByRole("main")).toBeFocused();
    await page.keyboard.press("Tab");
    await expect(page.getByRole("link", { name: path === "/login" ? "회원가입으로" : "로그인으로" })).toBeFocused();
  }
});

test("invalid email links stay on the login origin", async ({ page }) => {
  await page.goto("/auth/confirm?token_hash=bad&type=recovery&next=https://evil.example");
  await expect(page).toHaveURL(/\/login\?status=confirmation-failed$/);
});
