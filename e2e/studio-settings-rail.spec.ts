import { expect, test, type Page } from "@playwright/test";

const railLabels = ["Back to Studio", "Account", "Settings"];
const brandName = "Aftercut Studio home";
const accountPath = "/settings?section=account";

async function interceptAccount(page: Page) {
  const profile = {
    firstName: "Avery", lastName: "File", name: "Avery File", avatarUrl: null,
    emailPreview: "••••••@••••••", revision: "a".repeat(64),
  };
  const profileMenuProbes: string[] = [];
  const profileWrites: string[] = [];
  await page.route("**/auth/session-status", route => {
    profileMenuProbes.push(route.request().method());
    return route.fulfill({ json: { authenticated: false } });
  });
  await page.route("**/api/studio/account", route => {
    if (route.request().method() !== "GET") profileWrites.push(route.request().method());
    return route.fulfill({ json: profile });
  });
  return { profileMenuProbes, profileWrites };
}

for (const width of [320, 1440]) {
  test(`Settings reuses the Studio rail with only its three local routes at ${width}px`, async ({ page }) => {
    const { profileMenuProbes } = await interceptAccount(page);
    await page.setViewportSize({ width, height: 800 });
    await page.emulateMedia({ colorScheme: "dark", reducedMotion: "reduce" });
    await page.goto("/settings");
    await expect(page.locator(".studio-entry")).toHaveAttribute("data-studio-chrome", "brief-rail");
    const brand = page.getByRole("link", { name: brandName, exact: true });
    const nav = page.getByRole("navigation", { name: "Settings", exact: true });
    const disclosure = page.locator("details > summary").filter({ hasText: /^Workspace$/ });
    const account = nav.getByRole("link", { name: "Account", exact: true });
    const settings = nav.getByRole("link", { name: "Settings", exact: true });

    if (width === 320) {
      await expect(brand).toBeVisible();
      await expect(brand.locator("img")).toHaveAttribute("src", "/landing-tempo/aftercut-icon.svg");
      await expect(disclosure).toBeVisible();
      await expect(nav).toBeHidden();
      await expect(page.getByRole("button", { name: "Collapse sidebar", exact: true })).toHaveCount(0);
      await disclosure.press("Enter");
    } else {
      const expand = page.getByRole("button", { name: "Expand sidebar", exact: true });
      await expect(expand).toHaveAttribute("aria-controls", "studio-primary-rail");
      await expect(expand).toHaveAttribute("aria-expanded", "false");
      await expect(expand.locator("img")).toHaveAttribute("src", "/landing-tempo/aftercut-icon.svg");
      await expect(brand).toBeHidden();
      await expand.press("Enter");
      const collapse = page.getByRole("button", { name: "Collapse sidebar", exact: true });
      await expect(collapse).toBeFocused();
      await expect(brand).toBeVisible();
      await collapse.press("Enter");
      await expect(expand).toBeFocused();
      await expect(page.locator("#studio-primary-rail").locator("xpath=ancestor::aside[1]")).toHaveCSS("width", "64px");
      await expect(disclosure).toBeHidden();
    }

    await expect(nav.getByRole("link")).toHaveText(railLabels);
    await expect(nav.getByRole("button")).toHaveCount(0);
    await expect(settings).toHaveAttribute("aria-current", "page");
    await account.press("Enter");
    await expect(page).toHaveURL(/\/settings\?section=account$/u);
    await expect(page.getByRole("heading", { level: 1, name: "Account", exact: true })).toBeVisible();
    if (width === 320) await disclosure.press("Enter");
    await expect(nav.getByRole("link")).toHaveText(railLabels);
    await expect(account).toHaveAttribute("aria-current", "page");
    await expect(settings).not.toHaveAttribute("aria-current");
    await expect(page.getByText("Recent drafts", { exact: true })).toHaveCount(0);
    expect(page.context().pages()).toHaveLength(1);
    expect(profileMenuProbes).toEqual([]);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
  });
}

test("the shared Studio brand and Settings route protect a dirty display name", async ({ page }) => {
  const { profileMenuProbes, profileWrites } = await interceptAccount(page);
  await page.setViewportSize({ width: 1440, height: 850 });
  await page.goto(accountPath);
  const brand = page.getByRole("link", { name: brandName, exact: true });
  const nav = page.getByRole("navigation", { name: "Settings", exact: true });
  const firstName = page.getByRole("textbox", { name: "First name", exact: true });
  const confirmation = page.getByRole("dialog", { name: "Leave without saving?", exact: true });
  await expect(firstName).toHaveValue("Avery");
  await firstName.fill("River");

  await page.getByRole("button", { name: "Expand sidebar", exact: true }).press("Enter");
  await brand.press("Enter");
  await expect(confirmation).toBeVisible();
  await confirmation.getByRole("button", { name: "Keep editing", exact: true }).press("Enter");
  await expect(confirmation).toBeHidden();
  await expect(brand).toBeFocused();
  await expect(firstName).toHaveValue("River");

  await nav.getByRole("link", { name: "Account", exact: true }).press("Enter");
  await expect(confirmation).toBeHidden();
  await expect(firstName).toHaveValue("River");
  await nav.getByRole("link", { name: "Settings", exact: true }).press("Enter");
  await expect(confirmation).toBeVisible();
  await confirmation.getByRole("button", { name: "Discard and leave", exact: true }).press("Enter");
  await expect(page).toHaveURL(/\/settings$/u);
  await expect(page.getByRole("heading", { level: 1, name: "Settings", exact: true })).toBeVisible();
  expect(profileWrites).toEqual([]);
  expect(profileMenuProbes).toEqual([]);
  expect(page.context().pages()).toHaveLength(1);
});
