import { expect, test } from "@playwright/test";

const downloadName = "Windows용 다운로드";
const installerUrl = "https://github.com/Jeayeong-Hong/Orbi/releases/download/v0.2.0/Orbi-Setup-0.2.0-x64.exe";
const screenshotDirectory = "/orbi/desktop-0.2.0/";

test.describe("server-rendered start page", () => {
  test.use({ javaScriptEnabled: false });

  test("shows the desktop product and installer without Supabase setup", async ({ page }) => {
    const response = await page.goto("/");
    expect(response?.status()).toBe(200);
    await expect(page).toHaveTitle(/Orbi/);

    const main = page.getByRole("main");
    await expect(main).toBeVisible();
    await expect(main.getByRole("heading", { level: 1 })).toContainText("오늘의 할 일");
    await expect(main.getByText(/\bv0\.2\.0\b/).first()).toBeVisible();

    const downloads = page.getByRole("link", { name: downloadName, exact: true });
    await expect(downloads).toHaveCount(2);
    for (const download of await downloads.all()) {
      await expect(download).toBeVisible();
      await expect(download).toHaveAttribute("href", installerUrl);
    }
  });
});

test("opens both landing sections and loads the three desktop screenshots", async ({ page }) => {
  const failures: string[] = [];
  page.on("pageerror", (error) => failures.push(error.message));
  await page.goto("/");

  for (const section of ["overview", "download"]) {
    await page.getByRole("link").and(page.locator(`a[href="#${section}"]`)).first().click();
    await expect(page).toHaveURL(new RegExp(`#${section}$`));
    await expect(page.locator(`#${section}`)).toBeVisible();
  }

  const screenshots = page.getByRole("main").locator(
    `img[src*="${screenshotDirectory}"], img[src*="${encodeURIComponent(screenshotDirectory)}" i]`,
  );
  await expect(screenshots).toHaveCount(3);

  const screenshotPaths: string[] = [];
  for (const screenshot of await screenshots.all()) {
    await screenshot.scrollIntoViewIfNeeded();
    await expect(screenshot).toBeVisible();
    await expect.poll(() => screenshot.evaluate((element: HTMLImageElement) => element.naturalWidth)).toBeGreaterThan(0);
    screenshotPaths.push(await screenshot.evaluate((element: HTMLImageElement) => {
      const source = new URL(element.currentSrc);
      // Next Image can serve the asset through /_next/image with a nested URL.
      const asset = new URL(source.searchParams.get("url") ?? source.href, source.origin);
      return decodeURIComponent(asset.pathname);
    }));
  }

  for (const view of ["today", "review", "records"]) {
    expect(screenshotPaths).toEqual(expect.arrayContaining([
      expect.stringMatching(new RegExp(`^/orbi/desktop-0\\.2\\.0/[^/]*${view}[^/]*$`, "i")),
    ]));
  }
  expect(failures).toEqual([]);
});

test("layout stays inside the viewport and the skip link leads to the primary CTA", async ({ page }) => {
  await page.goto("/");
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);

  await page.keyboard.press("Tab");
  await expect(page.getByRole("link", { name: "본문으로 건너뛰기" })).toBeFocused();
  await page.keyboard.press("Enter");
  const main = page.getByRole("main");
  await expect(main).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(main.getByRole("link", { name: downloadName, exact: true }).first()).toBeFocused();
});

test("unknown routes return a useful 404", async ({ page }) => {
  const response = await page.goto("/this-page-does-not-exist");
  expect(response?.status()).toBe(404);
  await expect(page.getByRole("heading", { name: "페이지를 찾을 수 없어요" })).toBeVisible();
  await page.getByRole("link", { name: "시작 화면으로" }).click();
  await expect(page).toHaveURL("/");
});
