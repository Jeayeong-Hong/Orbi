import { expect, test } from "@playwright/test";

test("public start renders with shared UI and no Supabase setup", async ({ page }) => {
  const failures: string[] = [];
  page.on("pageerror", (error) => failures.push(error.message));
  const response = await page.goto("/");
  expect(response?.status()).toBe(200);
  await expect(page).toHaveTitle(/Orbi/);
  await expect(page.getByRole("main")).toBeVisible();
  await expect(page.getByRole("heading", { level: 1 })).toContainText("하루를 가볍게");
  const overviewLink = page.getByRole("link", { name: "Orbi 살펴보기" });
  await expect(overviewLink).toHaveAttribute("data-slot", "button");
  await overviewLink.click();
  await expect(page).toHaveURL(/#overview$/);
  await expect(page.getByRole("heading", { name: "내 하루에 필요한 것들" })).toBeVisible();
  expect(failures).toEqual([]);
});

test("layout stays inside the viewport and supports a keyboard skip link", async ({ page }) => {
  await page.goto("/");
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  await page.keyboard.press("Tab");
  await expect(page.getByRole("link", { name: "본문으로 건너뛰기" })).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("main")).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(page.getByRole("link", { name: "Orbi 살펴보기" })).toBeFocused();
});

test("unknown routes return a useful 404", async ({ page }) => {
  const response = await page.goto("/this-page-does-not-exist");
  expect(response?.status()).toBe(404);
  await expect(page.getByRole("heading", { name: "페이지를 찾을 수 없어요" })).toBeVisible();
  await page.getByRole("link", { name: "시작 화면으로" }).click();
  await expect(page).toHaveURL("/");
});
