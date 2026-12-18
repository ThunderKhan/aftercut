import { expect, test } from "@playwright/test";

// The production build keeps the local owner preview closed. No OAuth requests.
for (const viewport of [{ width: 320, height: 740 }, { width: 1440, height: 900 }]) {
  test(`guest access and account navigation at ${viewport.width}px`, async ({ page }) => {
    await page.setViewportSize(viewport);
    await page.emulateMedia({ reducedMotion: "reduce" });

    async function expectGuestAccess(scene: string, action: string, destination: string) {
      const signUp = scene === "coast";
      const label = signUp ? "Sign up" : "Sign in";
      await expect(page.getByRole("button", { name: label + " with Google" })).toBeVisible();
      await expect(page.getByRole("button", { name: label, exact: true })).toBeVisible();
      await expect(page.getByLabel("Email", { exact: true })).toHaveAttribute("type", "email");
      await expect(page.getByLabel("First name")).toHaveCount(signUp ? 1 : 0);
      await expect(page.getByLabel("Last name")).toHaveCount(signUp ? 1 : 0);
      const password = page.getByLabel("Password", { exact: true });
      if (signUp) await expect(password).toHaveAttribute("autocomplete", "new-password");
      else await expect(password).toHaveAttribute("autocomplete", "current-password");
      await expect(password).toHaveAttribute("type", "password");
      await page.getByRole("button", { name: "Show password" }).press("Enter");
      await expect(password).toHaveAttribute("type", "text");
      await page.getByRole("button", { name: "Hide password" }).press("Enter");
      await expect(password).toHaveAttribute("type", "password");
      await expect(page.locator("form input[name]")).toHaveCount(0);
      await expect(page.getByRole("link", { name: action })).toHaveAttribute("href", destination);
      await expect(page.getByRole("link", { name: "Aftercut home" })).toHaveAttribute("href", "/");
      await expect(page.getByRole("link", { name: "Privacy" })).toHaveAttribute("href", "/docs#privacy");
      const image = page.locator("picture img");
      const source = `/access/${scene}${viewport.width === 320 ? "-wide" : ""}.webp`;
      await expect(image).toHaveJSProperty("currentSrc", new URL(source, page.url()).href);
      await expect.poll(() => image.evaluate(node => node instanceof HTMLImageElement && node.naturalWidth > 0))
        .toBe(true);
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(viewport.width);
    }

    await page.goto("/login");
    await expect(page.getByRole("heading", { name: "Sign in to Aftercut" })).toBeVisible();
    await expectGuestAccess("screening", "Continue as a guest", "/studio");

    await page.getByRole("link", { name: "Sign up", exact: true }).press("Enter");
    await expect(page).toHaveURL(/\/signup$/);
    await expectGuestAccess("coast", "Start a guest draft", "/studio/new");

    await page.getByRole("link", { name: "Log in", exact: true }).press("Enter");
    await expect(page).toHaveURL(/\/login$/);
  });
}
