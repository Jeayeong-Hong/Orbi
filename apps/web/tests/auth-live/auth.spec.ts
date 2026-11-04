import { randomUUID } from "node:crypto";
import { expect, test } from "@playwright/test";

test("real signup, confirmation, profile, expired session refresh and logout", async ({ page, request, context }) => {
  const email = `orbi-${randomUUID()}@example.test`;
  const password = `Test-${randomUUID()}!`;
  await page.goto("/account");
  await expect(page).toHaveURL(/\/login\?status=required$/);
  await page.goto("/signup");
  await page.getByLabel("이메일", { exact: true }).fill(email);
  await page.getByLabel("비밀번호", { exact: true }).fill(password);
  await page.getByRole("button", { name: "가입하고 이메일 확인하기" }).click();
  await expect(page).toHaveURL(/status=check-email$/);
  await page.getByLabel("이메일", { exact: true }).fill(email);
  await page.getByLabel("비밀번호", { exact: true }).fill(password);
  await page.getByRole("button", { name: "로그인", exact: true }).click();
  await expect(page).toHaveURL(/status=failed$/);

  let messageID = "";
  await expect.poll(async () => {
    const response = await request.get(`http://127.0.0.1:54324/api/v1/search?query=${encodeURIComponent(`to:${email}`)}`);
    if (!response.ok()) return false;
    const body = await response.json() as { messages: { ID: string }[] };
    messageID = body.messages[0]?.ID ?? "";
    return Boolean(messageID);
  }, { timeout: 15_000 }).toBe(true);
  const response = await request.get(`http://127.0.0.1:54324/api/v1/message/${encodeURIComponent(messageID)}`);
  const message = await response.json() as { HTML: string };
  const link = message.HTML.match(/href="([^"]+)"/)?.[1]?.replaceAll("&amp;", "&");
  if (!link) throw new Error("Missing confirmation link");
  const confirmation = new URL(link);
  if (confirmation.origin !== "http://127.0.0.1:54321" || confirmation.pathname !== "/auth/v1/verify") throw new Error("Unexpected confirmation origin");
  if (confirmation.searchParams.get("redirect_to") !== "http://127.0.0.1:3000/auth/confirm") throw new Error("Unexpected confirmation destination");
  await page.goto(link);
  await expect(page).toHaveURL("/account");
  await expect(page.getByRole("heading", { name: "내 계정" })).toBeVisible();
  await page.getByLabel("표시 이름").fill("Local owner");
  await page.getByLabel("시간대", { exact: true }).fill("Asia/Seoul");
  await page.getByRole("button", { name: "프로필 저장" }).click();
  await expect(page.getByRole("status")).toContainText("프로필을 저장했어요");
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);

  const before = (await context.cookies()).filter(cookie => cookie.name.includes("auth-token")).map(cookie => cookie.value).join("");
  // Local config uses a 60-second JWT. A real expired token must rotate via Proxy.
  await page.waitForTimeout(65_000);
  const account = await page.goto("/account");
  await expect(page).toHaveURL("/account");
  expect(account?.headers()["cache-control"]).toContain("no-store");
  const after = (await context.cookies()).filter(cookie => cookie.name.includes("auth-token")).map(cookie => cookie.value).join("");
  expect(Boolean(before) && Boolean(after) && before !== after).toBe(true);
  await expect(page.getByLabel("표시 이름")).toHaveValue("Local owner");
  await page.getByRole("button", { name: "로그아웃" }).click();
  await expect(page).toHaveURL(/status=signed-out$/);
  await page.goto("/account");
  await expect(page).toHaveURL(/\/login\?status=required$/);
  await page.getByLabel("이메일", { exact: true }).fill(email);
  await page.getByLabel("비밀번호", { exact: true }).fill(password);
  await page.getByRole("button", { name: "로그인", exact: true }).click();
  await expect(page).toHaveURL("/account");
  await page.getByRole("button", { name: "로그아웃" }).click();
  await expect(page).toHaveURL(/status=signed-out$/);
});
