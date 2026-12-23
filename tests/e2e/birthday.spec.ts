import { expect, test } from "@playwright/test";
import type { Page } from "@playwright/test";

const markPage = async (page: Page): Promise<void> => {
  await page.evaluate(() => {
    (window as { __spaMarker?: string }).__spaMarker = "alive";
  });
};

const readMarker = (page: Page): Promise<string | undefined> =>
  page.evaluate(() => (window as { __spaMarker?: string }).__spaMarker);

test("hydrates and updates results without a full page reload", async ({ page }) => {
  await page.goto("/");
  await markPage(page);

  await expect(page.getByLabel("生まれた日", { exact: true })).toBeVisible();
  await expect(page.locator(".post-item")).toHaveCount(0);

  await page.getByLabel("生まれた日", { exact: true }).fill("1981-05-31");

  await expect(
    page.getByRole("heading", { name: "5月31日に書かれた記事" }),
  ).toBeVisible();
  await expect(page.locator(".post-item")).toHaveCount(6);
  await expect(page.locator(".post-link").first()).toContainText(
    "YouTubeの再生リストをMetro UIで検索視聴出来る「Melodie」が出来た",
  );
  await expect(page.locator(".post-link").first()).toHaveAttribute(
    "href",
    "https://yusukebe.com/posts/2013/0531031337/",
  );
  await expect(page.locator(".post-link").first()).toHaveAttribute("target", "_blank");
  await expect(page).toHaveURL(/\?birthday=1981-05-31$/);

  // A full navigation would have discarded this marker.
  expect(await readMarker(page)).toBe("alive");
});

test("renders results from the server without JavaScript", async ({ browser, baseURL }) => {
  const context = await browser.newContext({ javaScriptEnabled: false, baseURL });
  const page = await context.newPage();
  await page.goto("/?birthday=1981-05-31");

  await expect(
    page.getByRole("heading", { name: "5月31日に書かれた記事" }),
  ).toBeVisible();
  await expect(page.locator(".post-item")).toHaveCount(6);
  await expect(page.locator(".post-link").first()).toHaveAttribute(
    "href",
    "https://yusukebe.com/posts/2013/0531031337/",
  );
  await expect(page.getByText("1981年5月31日生まれ")).toBeVisible();

  await page.goto("/?birthday=2024-02-29");
  await expect(page.locator(".post-item")).toHaveCount(1);
  await expect(page.locator(".post-item")).toContainText("2008");
  await context.close();
});

test("works as a plain GET form without JavaScript", async ({ browser, baseURL }) => {
  const context = await browser.newContext({ javaScriptEnabled: false, baseURL });
  const page = await context.newPage();
  await page.goto("/");

  const input = page.getByLabel("生まれた日", { exact: true });
  await input.fill("1981-05-31");
  await page.getByRole("button", { name: "記事を探す" }).click();

  await expect(page).toHaveURL(/\?birthday=1981-05-31$/);
  await expect(page.locator(".post-item")).toHaveCount(6);
  await expect(page.getByLabel("生まれた日", { exact: true })).toHaveValue("1981-05-31");
  await context.close();
});

test("switches dates, handles an empty day, and falls back for an untitled post", async ({
  page,
}) => {
  await page.goto("/?birthday=1981-05-31");
  await markPage(page);
  await expect(page.locator(".post-item")).toHaveCount(6);

  await page.getByLabel("生まれた日", { exact: true }).fill("1981-01-11");
  await expect(
    page.getByText("1月11日に書かれた記事はありませんでした。"),
  ).toBeVisible();
  await expect(page.locator(".post-item")).toHaveCount(0);
  await expect(page).toHaveURL(/\?birthday=1981-01-11$/);

  await page.getByLabel("生まれた日", { exact: true }).fill("2010-09-23");
  await expect(page.locator(".post-item")).toHaveCount(8);
  await expect(page.getByText("（無題の記事）")).toBeVisible();
  await expect(page).toHaveURL(/\?birthday=2010-09-23$/);
  expect(await readMarker(page)).toBe("alive");
});

test("clearing the date returns to the initial prompt", async ({ page }) => {
  await page.goto("/?birthday=1981-05-31");
  await expect(page.locator(".post-item")).toHaveCount(6);

  await page.getByLabel("生まれた日", { exact: true }).fill("");
  await expect(
    page.getByText("生まれた日を選ぶと、その日の記事がここに表示されます。"),
  ).toBeVisible();
  await expect(page.locator(".post-item")).toHaveCount(0);
  expect(page.url()).not.toContain("birthday=");
});

test("shows a validation error for an invalid birthday query", async ({ page }) => {
  await page.goto("/?birthday=2023-02-29");

  await expect(page.getByRole("alert")).toContainText(
    "正しい日付を入力してください（例: 1981-05-31）",
  );
  await expect(page.locator(".post-item")).toHaveCount(0);
  await expect(page.getByLabel("生まれた日", { exact: true })).toHaveValue("");
});

test("shows an error when the posts API fails", async ({ page }) => {
  await page.goto("/");
  await markPage(page);

  await page.route("**/api/posts*", (route) =>
    route.fulfill({
      status: 500,
      contentType: "application/json",
      body: JSON.stringify({ error: "boom" }),
    }),
  );

  await page.getByLabel("生まれた日", { exact: true }).fill("1981-05-31");

  await expect(page.getByRole("alert")).toContainText(
    "記事の取得に失敗しました。時間をおいて再度お試しください。",
  );
  await expect(page.locator(".post-item")).toHaveCount(0);
  expect(await readMarker(page)).toBe("alive");
});

test("does not overflow horizontally on a phone viewport", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/?birthday=1981-05-31");
  await expect(page.locator(".post-item")).toHaveCount(6);

  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - window.innerWidth,
  );
  expect(overflow).toBeLessThanOrEqual(1);
});
