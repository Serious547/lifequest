import { expect, test } from "@playwright/test";

test("用户可以注册、刷新保持会话、退出并重新受到路由保护", async ({ page }) => {
  const pageErrors: string[] = [];
  const consoleErrors: string[] = [];
  const expectedUnauthorizedResponses: string[] = [];
  const unexpectedHttpErrors: string[] = [];
  const email = `explorer-${Date.now()}-${crypto.randomUUID()}@example.com`;
  const name = `Explorer-${crypto.randomUUID().slice(0, 8)}`;

  page.on("pageerror", (error) => pageErrors.push(error.message));
  page.on("console", (message) => {
    if (message.type() === "error") {
      consoleErrors.push(message.text());
    }
  });
  page.on("response", (response) => {
    if (response.status() < 400) return;

    const path = new URL(response.url()).pathname;
    if (
      response.status() === 401 &&
      ["/api/v1/auth/me", "/api/v1/auth/refresh"].includes(path)
    ) {
      expectedUnauthorizedResponses.push(path);
      return;
    }

    unexpectedHttpErrors.push(`${response.status()} ${path}`);
  });

  await page.goto("/register");
  await page.getByLabel("昵称").fill(name);
  await page.getByLabel("邮箱").fill(email);
  await page.getByLabel("密码").fill("Quest1234!");
  await page.getByRole("button", { name: "创建账号" }).click();

  await expect(page.getByRole("heading", { name: "今日任务" })).toBeVisible();
  await expect(page.getByText(name, { exact: true })).toBeVisible();
  await expect(page.getByText("当前等级LV.1", { exact: false })).toBeVisible();
  await expect(page.getByText("累计经验0 XP", { exact: false })).toBeVisible();

  await page.reload();
  await expect(page.getByRole("heading", { name: "今日任务" })).toBeVisible();
  await expect(page.getByText(name, { exact: true })).toBeVisible();

  await page.getByRole("button", { name: "退出登录", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: "登录 LifeQuest" }),
  ).toBeVisible();

  await page.goto("/app");
  await expect(
    page.getByRole("heading", { name: "登录 LifeQuest" }),
  ).toBeVisible();
  await expect(page).toHaveURL(/\/login$/);

  expect(pageErrors).toEqual([]);
  expect(unexpectedHttpErrors).toEqual([]);
  expect(expectedUnauthorizedResponses).toEqual([
    "/api/v1/auth/me",
    "/api/v1/auth/refresh",
    "/api/v1/auth/me",
    "/api/v1/auth/refresh",
  ]);
  expect(consoleErrors).toHaveLength(expectedUnauthorizedResponses.length);
  expect(
    consoleErrors.every(
      (message) =>
        message ===
        "Failed to load resource: the server responded with a status of 401 (Unauthorized)",
    ),
  ).toBe(true);
});
