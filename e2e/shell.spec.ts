import { expect, test } from "@playwright/test";

for (const [name, width, height] of [["phone", 375, 812], ["desktop", 1440, 900]] as const) {
  test(`${name}: the public landing and single guest preview are keyboard-accessible`, async ({ page, baseURL }, testInfo) => {
    await page.setViewportSize({ width, height });
    await page.emulateMedia({ reducedMotion: name === "phone" ? "reduce" : "no-preference" });
    const errors: string[] = [];
    const external: string[] = [];
    const apiRequests: string[] = [];
    const origin = new URL(baseURL ?? "http://127.0.0.1:3100").origin;
    page.on("request", request => {
      const url = new URL(request.url());
      if (["http:", "https:"].includes(url.protocol) && url.origin !== origin) external.push(url.origin);
      if (url.origin === origin && url.pathname.startsWith("/api/")) apiRequests.push(url.pathname);
    });
    page.on("pageerror", error => errors.push(error.message));
    expect((await page.goto("/"))?.status()).toBe(200);
    await expect(page).toHaveTitle(/Aftercut/);

    const main = page.getByRole("main");
    await expect(main.getByRole("heading", { level: 1 })).toHaveText(/The edit is done\.\s*Get it ready to release\./);
    const skip = page.getByRole("link", { name: "Skip to content" });
    await page.keyboard.press("Tab");
    await expect(skip).toBeFocused();
    await page.keyboard.press("Enter");
    await expect(main).toBeFocused();

    const header = page.getByRole("banner");
    await expect(header.getByRole("link", { name: "Log in" })).toHaveAttribute("href", "/login");
    await expect(header.getByRole("link", { name: "How it works" })).toHaveAttribute("href", "#workflow");
    await expect(page.locator('a[href="/demo"]')).toHaveCount(0);

    const preview = main.locator("#guest-preview");
    await expect(preview).toHaveCount(1);
    const open = preview.getByText("Try the guest sample", { exact: true });
    await open.press("Enter");
    const title = preview.getByLabel("Title", { exact: true });
    await expect(title).toBeVisible();
    await title.fill("Synthetic preview title");
    await preview.getByLabel("Description", { exact: true }).fill("Synthetic description for a public preview.");
    await preview.getByRole("button", { name: "Review sample copy" }).press("Enter");
    const review = preview.getByRole("region", { name: "Sample review" });
    await expect(review.getByText("Synthetic preview title", { exact: true })).toBeVisible();
    await expect(preview.getByText("Sample copy ready to review below. Nothing was saved.", { exact: true })).toBeVisible();
    expect(apiRequests).toEqual([]);
    expect(external).toEqual([]);
    expect(errors).toEqual([]);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width);

    await page.screenshot({ path: testInfo.outputPath(`${name}.png`), fullPage: true, animations: "disabled" });
    const studio = main.getByRole("link", { name: "Open Studio" }).first();
    await expect(studio).toHaveAttribute("href", "/studio/new");
    await studio.press("Enter");
    await expect(page).toHaveURL(/\/studio\/new$/);
    await expect(page.getByRole("textbox", { name: "Release topic" })).toBeVisible();
  });
}

test("the retired standalone sample route is not a draft-creation redirect", async ({ page }) => {
  expect((await page.goto("/demo"))?.status()).toBe(404);
  await expect(page).toHaveURL(/\/demo$/);
  await expect(page.getByRole("textbox", { name: "Release topic" })).toHaveCount(0);
});
