import { expect, test } from "@playwright/test";

test("the old new-draft URL redirects once to the canonical Studio composer", async ({ page }) => {
  const legacy = "/studio/new?from=bookmark";
  const response = await page.goto(legacy);
  expect(response?.status()).toBe(200);
  expect(new URL(response!.request().redirectedFrom()!.url()).pathname).toBe("/studio/new");
  expect(response?.request().redirectedFrom()?.redirectedFrom()).toBeNull();
  await expect(page).toHaveURL(/\/studio\?from=bookmark$/);
  await expect(page.getByRole("heading", { name: "What are you releasing?", level: 1 })).toBeVisible();
  await expect(page.getByRole("textbox", { name: "Release prompt", exact: true })).toHaveValue("");
});

test("Studio's home, browser projects, account projects and settings remain distinct", async ({ page, context }) => {
  test.setTimeout(60_000);
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.emulateMedia({ colorScheme: "light", reducedMotion: "reduce" });
  await page.goto("/");
  const open = page.locator("header").getByRole("link", { name: "Open Studio", exact: true });
  await expect(open).toHaveAttribute("href", "/studio");
  await open.click();
  await expect(page).toHaveURL(/\/studio$/);
  const heading = page.getByRole("heading", { name: "What are you releasing?", level: 1 });
  const brief = page.getByRole("textbox", { name: "Release prompt", exact: true });
  await expect(heading).toBeVisible();
  await brief.fill("Keep this working note open.");

  const rail = page.getByRole("navigation", { name: "Workspace", exact: true });
  const profile = rail.getByRole("button", { name: /^(Guest Studio|Aftercut account) menu$/ });
  const settingsLink = rail.getByRole("link", { name: "Settings", exact: true });
  await profile.click();
  await expect(settingsLink).not.toHaveAttribute("target", "_blank");
  await settingsLink.click();
  const guard = page.getByRole("dialog", { name: "Leave without saving?" });
  await guard.getByRole("button", { name: "Keep editing", exact: true }).click();
  await expect(guard).toBeHidden();
  await expect(profile).toBeFocused();
  expect(context.pages()).toHaveLength(1);
  await expect(page).toHaveURL(/\/studio$/);
  await expect(brief).toHaveValue("Keep this working note open.");

  // Same-origin theme changes sync across tabs even when Settings was opened independently.
  const settings = await context.newPage();
  await settings.goto("/settings");
  await expect(settings.getByRole("banner", { name: "Studio toolbar" })).toHaveCount(0);
  await expect(settings.getByRole("navigation", { name: "Settings", exact: true })).toBeVisible();
  const appearance = settings.getByRole("group", { name: "Appearance", exact: true });
  await appearance.getByText("Dark", { exact: true }).click();
  await expect(appearance.getByRole("radio", { name: "Dark", exact: true })).toBeChecked();
  await expect(page.locator(".studio-palette")).toHaveAttribute("data-studio-appearance", "dark");
  await expect(brief).toHaveValue("Keep this working note open.");
  await appearance.getByText("Light", { exact: true }).click();
  await expect(appearance.getByRole("radio", { name: "Light", exact: true })).toBeChecked();
  await expect(page.locator(".studio-palette")).toHaveAttribute("data-studio-appearance", "light");
  await settings.close();

  if (!await settingsLink.isVisible()) await profile.click();
  await settingsLink.click();
  await guard.getByRole("button", { name: "Discard and leave", exact: true }).click();
  await expect(page).toHaveURL(/\/settings$/);
  await page.getByRole("link", { name: "Back to Studio", exact: true }).click();
  await expect(page).toHaveURL(/\/studio$/);
  await expect(brief).toHaveValue("");
  await profile.click();
  await settingsLink.click();
  await expect(page).toHaveURL(/\/settings$/);
  await expect(guard).toHaveCount(0);
  await page.getByRole("link", { name: "Back to Studio", exact: true }).click();
  await expect(page).toHaveURL(/\/studio$/);

  await expect(rail.locator('a[href="/studio/account"], a[href="/studio/generate"]')).toHaveCount(0);
  await expect(rail.getByRole("link", { name: "Saved releases", exact: true })).toHaveAttribute("href", "/studio/projects");
  const projects = await context.newPage();
  await projects.goto("/studio/projects");
  await expect(projects).toHaveURL(/\/studio\/projects$/);
  const main = projects.getByRole("main");
  await expect(main.locator('a[href="/studio/generate"], a[href="/studio/account"]')).toHaveCount(0);
  await expect(main.getByRole("link", { name: "New release", exact: true })).toHaveAttribute("href", "/studio");
  const generation = await context.newPage();
  await generation.goto("/studio/generate");
  await expect(generation).toHaveURL(/\/studio\/generate$/);
  await expect(generation.getByRole("heading", { name: "Generate a release kit", level: 1 })).toBeVisible();
  await generation.close();
  const account = await context.newPage();
  await account.goto("/studio/account");
  await expect(account).toHaveURL(/\/studio\/account$/);
  await expect(account.getByRole("heading", { name: "Account projects", level: 1 })).toBeVisible();
  await account.getByRole("link", { name: "Browser projects", exact: true }).click();
  await expect(account).toHaveURL(/\/studio\/projects$/);
  await expect(account.getByRole("heading", { name: "Saved releases", level: 1 })).toHaveClass(/\bsr-only\b/);
  await expect(account.getByRole("banner", { name: "Studio toolbar" })).toHaveCount(0);
  await expect(account.getByRole("navigation", { name: "Workspace" }).getByRole("link", { name: "Saved releases", exact: true }))
    .toHaveAttribute("aria-current", "page");
  await account.close();
  await projects.close();
  await expect(page).toHaveURL(/\/studio$/);
  await expect(brief).toHaveValue("");
});

test("signed-in Brief still guards same-tab Settings without losing the draft on cancel", async ({ page, context }) => {
  await page.route("**/auth/session-status", route => route.fulfill({ json: { signedIn: true } }));
  await page.goto("/studio");
  const brief = page.getByRole("textbox", { name: "Release prompt", exact: true });
  await brief.fill("Unsaved signed-in test note.");
  const rail = page.getByRole("navigation", { name: "Workspace", exact: true });
  await rail.getByRole("button", { name: "Guest Studio menu", exact: true }).click();
  const profile = rail.getByRole("button", { name: "Aftercut account menu", exact: true });
  await expect(profile).toHaveAttribute("aria-expanded", "true");
  await expect(rail.getByRole("button", { name: "Sign out", exact: true })).toBeVisible();
  await rail.getByRole("link", { name: "Settings", exact: true }).click();
  const guard = page.getByRole("dialog", { name: "Leave without saving?" });
  await guard.getByRole("button", { name: "Keep editing", exact: true }).press("Enter");
  await expect(profile).toBeFocused();
  await expect(brief).toHaveValue("Unsaved signed-in test note.");
  await expect(page).toHaveURL(/\/studio$/);
  expect(context.pages()).toHaveLength(1);
});
