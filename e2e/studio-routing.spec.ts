import { expect, test } from "@playwright/test";

test("the old new-draft URL redirects once to the canonical Studio composer", async ({ page }) => {
  const legacy = "/studio/new?from=bookmark";
  const response = await page.goto(legacy);
  expect(response?.status()).toBe(200);
  expect(new URL(response!.request().redirectedFrom()!.url()).pathname).toBe("/studio/new");
  expect(response?.request().redirectedFrom()?.redirectedFrom()).toBeNull();
  await expect(page).toHaveURL(/\/studio\?from=bookmark$/);
  await expect(page.getByRole("heading", { name: "What are you releasing?", level: 1 })).toBeVisible();
  await expect(page.getByRole("textbox", { name: "Release topic", exact: true })).toHaveValue("");
});

test("Studio's home, browser projects, account projects and settings remain distinct", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.emulateMedia({ colorScheme: "light", reducedMotion: "reduce" });
  await page.goto("/");
  const open = page.locator("header").getByRole("link", { name: "Open Studio", exact: true });
  await expect(open).toHaveAttribute("href", "/studio");
  await open.click();
  await expect(page).toHaveURL(/\/studio$/);
  const heading = page.getByRole("heading", { name: "What are you releasing?", level: 1 });
  const brief = page.getByRole("textbox", { name: "Private creative brief", exact: true });
  await expect(heading).toBeVisible();
  await brief.fill("Keep this working note open.");

  const rail = page.getByRole("navigation", { name: "Workspace", exact: true });
  const settingsLink = rail.getByRole("link", { name: "Settings (opens in a new tab)", exact: true });
  const settingsPopup = page.waitForEvent("popup");
  await settingsLink.click();
  const settings = await settingsPopup;
  await expect(settings).toHaveURL(/\/settings$/);
  await expect(settings.getByRole("banner", { name: "Studio toolbar" })).toBeVisible();
  const appearance = settings.getByRole("group", { name: "Appearance" });
  await appearance.getByRole("radio", { name: "Dark", exact: true }).check();
  await expect(page.locator(".studio-palette")).toHaveAttribute("data-studio-appearance", "dark");
  await expect(brief).toHaveValue("Keep this working note open.");
  await appearance.getByRole("radio", { name: "Light", exact: true }).check();
  await expect(page.locator(".studio-palette")).toHaveAttribute("data-studio-appearance", "light");
  await settings.getByRole("link", { name: "Back to Studio", exact: true }).click();
  await expect(settings.getByRole("heading", { name: "What are you releasing?", level: 1 })).toBeVisible();
  await expect(settings).toHaveURL(/\/studio$/);
  await settings.close();

  const accountLink = rail.getByRole("link", { name: "Account projects (opens in a new tab)", exact: true });
  const accountPopup = page.waitForEvent("popup");
  await accountLink.click();
  const account = await accountPopup;
  await expect(account).toHaveURL(/\/studio\/account$/);
  await expect(account.getByRole("heading", { name: "Account projects", level: 1 })).toBeVisible();
  await account.getByRole("link", { name: "Browser projects", exact: true }).click();
  await expect(account).toHaveURL(/\/studio\/projects$/);
  await expect(account.getByRole("heading", { name: "Releases", level: 1 })).toBeVisible();
  await expect(account.getByRole("banner", { name: "Studio toolbar" })).toBeVisible();
  await account.close();
  await expect(page).toHaveURL(/\/studio$/);
  await expect(brief).toHaveValue("Keep this working note open.");
});
