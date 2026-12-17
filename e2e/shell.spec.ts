import { expect, test } from "@playwright/test";

for (const [name, width, height] of [["phone", 375, 812], ["desktop", 1440, 900]] as const) {
  test(`${name}: the public shell needs no credentials and works by keyboard`, async ({ page }, testInfo) => {
    await page.setViewportSize({ width, height });
    await page.emulateMedia({ reducedMotion: name === "phone" ? "reduce" : "no-preference" });
    const errors: string[] = [];
    page.on("pageerror", error => errors.push(error.message));
    const response = await page.goto("/");
    expect(response?.status()).toBe(200);
    await expect(page).toHaveTitle(/Aftercut/);
    const title = page.getByRole("heading", { level: 1 });
    await expect(title).toBeVisible();
    const about = page.getByText("What’s in a release kit?");
    await page.keyboard.press("Tab");
    await expect(about).toBeFocused();
    expect(await about.evaluate(el => getComputedStyle(el).outlineStyle)).not.toBe("none");
    await page.screenshot({ path: testInfo.outputPath(`${name}.png`), fullPage: true });
    await page.keyboard.press("Enter");
    await expect(page.getByText(/Five title options/)).toBeVisible();
    await page.keyboard.press("Space");
    await expect(page.getByText(/Five title options/)).not.toBeVisible();
    await page.keyboard.press("Tab");
    await expect(page.getByRole("link", { name: /GitHub/ })).toBeFocused();
    const layout = await page.evaluate(() => ({
      overflow: document.documentElement.scrollWidth - innerWidth,
      bottom: document.querySelector("footer")?.getBoundingClientRect().bottom,
    }));
    expect(layout.overflow).toBeLessThanOrEqual(0);
    expect(layout.bottom).toBeCloseTo(height, 0);
    if (name === "phone") {
      expect(await page.evaluate(() => document.getAnimations().length)).toBe(0);
    }
    expect(errors).toEqual([]);
  });
}
