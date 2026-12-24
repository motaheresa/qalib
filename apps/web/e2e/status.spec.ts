import { expect, test } from "@playwright/test";

test.describe("status page", () => {
  test("in Arabic: right-to-left, Arabic text, database ok", async ({
    page,
  }) => {
    await page.goto("/ar/status");

    const html = page.locator("html");
    await expect(html).toHaveAttribute("lang", "ar");
    await expect(html).toHaveAttribute("dir", "rtl");
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(
      "حالة النظام",
    );
    const status = page.getByTestId("system-status");
    await expect(status).toHaveAttribute("data-state", "ready");
    await expect(status).toContainText("متصلة");
    await expect(status).toContainText("الـ API يعمل وقاعدة البيانات تستجيب.");
  });

  test("in English: left-to-right, English text, database ok", async ({
    page,
  }) => {
    await page.goto("/en/status");

    const html = page.locator("html");
    await expect(html).toHaveAttribute("lang", "en");
    await expect(html).toHaveAttribute("dir", "ltr");
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(
      "System status",
    );
    const status = page.getByTestId("system-status");
    await expect(status).toHaveAttribute("data-state", "ready");
    await expect(status).toContainText("Connected");
  });

  test("switching the language keeps the page and flips the direction", async ({
    page,
  }) => {
    await page.goto("/en/status");
    await page.getByRole("link", { name: "العربية" }).click();

    await expect(page).toHaveURL(/\/ar\/status$/);
    await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
  });
});
