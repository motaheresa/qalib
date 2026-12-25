import { expect, test } from "@playwright/test";

test.describe("locale redirect from /", () => {
  test("follows the browser's Accept-Language", async ({ browser }) => {
    const context = await browser.newContext({ locale: "ar-EG" });
    const page = await context.newPage();

    await page.goto("/");

    await expect(page).toHaveURL(/\/ar$/);
    await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
    await context.close();
  });

  test("defaults to English without Accept-Language", async ({ request }) => {
    const response = await request.get("/", {
      maxRedirects: 0,
      headers: { "accept-language": "" },
    });

    expect(response.status()).toBe(307);
    expect(response.headers().location).toMatch(/\/en$/);
  });

  test("defaults to English for a language we don't have", async ({
    browser,
  }) => {
    const context = await browser.newContext({ locale: "fr-FR" });
    const page = await context.newPage();

    await page.goto("/");

    await expect(page).toHaveURL(/\/en$/);
    await context.close();
  });
});
