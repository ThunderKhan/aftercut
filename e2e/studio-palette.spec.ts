import { expect, test } from "@playwright/test";

for (const appearance of ["light", "dark"] as const) {
  for (const viewport of [{ width: 1440, height: 900 }, { width: 390, height: 844 }]) {
    test(`Studio applies the ${appearance} palette at ${viewport.width}px while keeping public routes unchanged`, async ({ page }) => {
      await page.setViewportSize(viewport);
      const systemScheme = appearance === "light" ? "dark" : "light";
      await page.emulateMedia({ colorScheme: systemScheme, reducedMotion: "reduce" });
      await page.addInitScript(selected => {
        window.localStorage.setItem("aftercut.studio.appearance.v1", selected);
      }, appearance);

      await page.goto("/studio/new");
      const surface = page.locator(".studio-palette");
      const button = page.getByRole("button", { name: "Create local draft" });
      await expect(surface).toHaveAttribute("data-studio-appearance", appearance);
      await expect(surface).toHaveCSS("color-scheme", appearance);
      await expect(surface).toHaveCSS("background-color", appearance === "light" ? "rgb(252, 252, 252)" : "rgb(0, 0, 0)");
      await expect(surface).toHaveCSS("color", appearance === "light" ? "rgb(13, 13, 13)" : "rgb(237, 237, 237)");
      await expect(button).toHaveCSS("background-color", "rgb(236, 78, 2)");
      await expect(button).toHaveCSS("color", "rgb(13, 13, 13)");
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(viewport.width);

      await page.goto("/login");
      await expect(page.locator(".studio-palette")).toHaveCount(0);
    });
  }
}
