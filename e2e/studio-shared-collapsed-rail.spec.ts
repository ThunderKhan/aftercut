import { expect, test } from "@playwright/test";
import { seedBrowserDraft } from "./local-release";

test("every shared Studio desktop page opens with the same collapsed rail", async ({ page }) => {
  test.setTimeout(180_000);
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.route("**/auth/session-status", route => route.fulfill({ json: { signedIn: false } }));
  await page.route("**/api/**", route => route.fulfill({ status: 401, json: { ok: false } }));

  await page.goto("/studio");
  await seedBrowserDraft(page, { title: "Fictional rail check", prompt: "Only browser-local sample text." });
  const draft = new URL(page.url()).pathname;
  const pathnameList = ["/studio", "/studio/projects", draft, "/profile", "/settings?section=account",
    "/settings", "/studio/account", "/studio/generate"];
  const rail = page.locator("#studio-primary-rail").locator("xpath=ancestor::aside[1]");
  const expand = page.getByRole("button", { name: "Expand sidebar", exact: true });
  const collapse = page.getByRole("button", { name: "Collapse sidebar", exact: true });
  const mobileMenu = page.locator("details > summary").filter({ hasText: /^Workspace$/u });
  const toolbar = page.getByRole("banner", { name: "Studio toolbar", exact: true });

  for (const path of pathnameList) {
    await page.goto(path);
    expect(new URL(page.url()).pathname + new URL(page.url()).search).toBe(path);
    await expect(expand).toHaveAttribute("aria-expanded", "false");
    await expect(expand).toHaveAttribute("aria-controls", "studio-primary-rail");
    await expect(expand).toHaveAttribute("aria-keyshortcuts", "Control+Shift+S");
    await expect(rail).toHaveCSS("width", "64px");
    await expect(mobileMenu).toBeHidden();
  }

  await page.goto(draft);
  await expect(toolbar.getByRole("link", { name: "View saved releases", exact: true })).toBeVisible();
  await expect(toolbar.getByRole("list", { name: "Current workspace location", exact: true })).toBeVisible();
  await expand.press("Enter");
  await expect(collapse).toBeFocused();
  await expect(collapse).toHaveAttribute("aria-expanded", "true");
  await expect.poll(async () => (await rail.boundingBox())?.width ?? 0).toBeGreaterThan(64);
  await page.keyboard.press("Control+Shift+S");
  await expect(expand).toBeFocused();
  await expect(rail).toHaveCSS("width", "64px");

  await page.setViewportSize({ width: 390, height: 844 });
  for (const path of ["/studio/projects", draft, "/settings", "/settings?section=account"]) {
    await page.goto(path);
    await expect(expand).toHaveCount(0);
    await expect(collapse).toHaveCount(0);
    await expect(rail).toBeHidden();
    await expect(mobileMenu).toBeVisible();
    await expect(mobileMenu.locator("..")).not.toHaveAttribute("open");
    await mobileMenu.press("Enter");
    await expect(mobileMenu.locator("..")).toHaveAttribute("open");
    await expect(mobileMenu).toBeFocused();
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
  }
});
