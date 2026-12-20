import { expect, test, type Page } from "@playwright/test";

async function isolateSettings(page: Page, status: number, json = {}) {
  const unexpected: string[] = [];
  await page.route("**/*", route => {
    const request = route.request();
    const url = new URL(request.url());
    if (!["localhost", "127.0.0.1"].includes(url.hostname) ||
        url.pathname.startsWith("/api/") && (url.pathname !== "/api/credentials" || request.method() !== "GET")) {
      unexpected.push(request.method() + " " + url.pathname);
      return route.abort();
    }
    if (url.pathname === "/api/credentials") return route.fulfill({ status, json });
    return route.continue();
  });
  return unexpected;
}

test("Settings uses the Studio rail and keeps the browser theme without provider work", async ({ page }) => {
  const unexpected = await isolateSettings(page, 401);
  await page.setViewportSize({ width: 1440, height: 850 });
  await page.emulateMedia({ colorScheme: "light", reducedMotion: "reduce" });
  await page.goto("/settings");
  const main = page.getByRole("main");
  await expect(main.getByRole("heading", { name: "Settings", level: 1, exact: true })).toBeVisible();
  await expect(page.getByRole("banner", { name: "Studio toolbar" })).toHaveCount(0);
  await expect(page.getByRole("link", { name: "Back to Studio", exact: true })).toHaveAttribute("href", "/studio");
  const rail = page.getByRole("navigation", { name: "Settings", exact: true });
  const current = rail.getByRole("link", { name: "Settings", exact: true });
  await expect(current).toHaveAttribute("aria-current", "page");
  await expect(current).not.toHaveAttribute("target", "_blank");
  await expect(rail.getByRole("link", { name: "Account", exact: true })).toHaveAttribute("href", "/settings?section=account");
  const options = main.getByRole("group", { name: "Appearance", exact: true });
  const system = options.getByRole("radio", { name: "System", exact: true });
  const light = options.getByRole("radio", { name: "Light", exact: true });
  const dark = options.getByRole("radio", { name: "Dark", exact: true });
  await expect(system).toBeChecked();
  await system.focus();
  await page.keyboard.press("ArrowRight");
  await expect(light).toBeChecked();
  await page.keyboard.press("ArrowRight");
  await expect(dark).toBeChecked();
  await expect(page.locator(".studio-palette")).toHaveAttribute("data-studio-appearance", "dark");
  await page.reload();
  await expect(dark).toBeChecked();
  await expect(page.locator(".studio-palette")).toHaveAttribute("data-studio-appearance", "dark");
  const keys = main.getByRole("region", { name: "Provider keys", exact: true });
  await expect(keys.getByRole("link", { name: "Sign in to manage keys", exact: true })).toHaveAttribute("href", "/login");
  await expect(keys.getByRole("button", { name: "Check account access", exact: true })).toHaveCount(0);
  expect(unexpected).toEqual([]);
});

for (const { label, status, json, explanation } of [
  { label: "restricted account", status: 403, json: {}, explanation: /not available|aren’t available/i },
  { label: "storage closed", status: 200, json: { schemaVersion: 1, ok: true, configured: false, accountStamp: null, credentials: [], versions: {}, availableProviders: [] },
    explanation: /storage is (off|unavailable)/i },
] as const) {
  test("Settings at 320px and 200% text fits the " + label + " state", async ({ page }) => {
    const unexpected = await isolateSettings(page, status, json);
    await page.setViewportSize({ width: 320, height: 620 });
    await page.emulateMedia({ colorScheme: "dark", reducedMotion: "reduce" });
    await page.goto("/settings");
    await page.addStyleTag({ content: "html { font-size: 200% !important; }" });
    await page.evaluate(() => document.fonts.ready.then(() => true));
    const main = page.getByRole("main");
    const disclosure = page.locator("details > summary").filter({ hasText: /^Workspace$/ });
    await disclosure.press("Enter");
    const back = page.getByRole("link", { name: "Back to Studio", exact: true });
    await expect(back).toHaveAttribute("href", "/studio");
    await back.focus();
    await expect(back).toBeFocused();
    await expect(back).toBeInViewport({ ratio: 1 });
    await expect(page.getByRole("navigation", { name: "Settings", exact: true }).getByRole("link", { name: "Account", exact: true })).toBeVisible();
    const options = main.getByRole("group", { name: "Appearance", exact: true });
    await expect(options.getByRole("radio", { name: "System", exact: true })).toBeChecked();
    const keys = main.getByRole("region", { name: "Provider keys", exact: true });
    await expect(keys.getByRole("status").filter({ hasText: explanation })).toBeVisible();
    await expect(keys.getByRole("button", { name: /^(Save key|Check account access)$/ })).toHaveCount(0);
    for (const element of [back, options, keys]) {
      const bounds = (await element.boundingBox())!;
      expect(bounds.x).toBeGreaterThanOrEqual(0);
      expect(bounds.x + bounds.width).toBeLessThanOrEqual(321);
    }
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
    expect(unexpected).toEqual([]);
  });
}

test("configured Settings puts access first and keeps credential edits deliberate", async ({ page }) => {
  const unexpected = await isolateSettings(page, 200, {
    schemaVersion: 1, ok: true, configured: true, availableProviders: ["groq"], accountStamp: "b".repeat(32),
    credentials: [{ provider: "groq", status: "configured", version: 1, fingerprint: "1".repeat(16), updatedAt: "2026-06-01T12:00:00Z" }],
    versions: { groq: 1 },
  });
  await page.setViewportSize({ width: 1440, height: 850 });
  await page.goto("/settings");
  const keys = page.getByRole("region", { name: "Provider keys", exact: true });
  const access = keys.getByRole("region", { name: "Model access", exact: true });
  const check = access.getByRole("button", { name: "Check account access", exact: true });
  const manage = keys.getByRole("button", { name: "Manage key", exact: true });
  const key = keys.getByLabel("New API key", { exact: true });
  const cancel = keys.getByRole("button", { name: "Cancel", exact: true });
  await expect(check).toBeVisible();
  await expect(manage).toBeVisible();
  const [checkBounds, manageBounds] = await Promise.all([check.boundingBox(), manage.boundingBox()]);
  expect(checkBounds!.y).toBeLessThan(manageBounds!.y);
  await expect(key).toHaveCount(0);
  await expect(keys.getByText("Check access to verify the exact model for this account.", { exact: true })).toHaveCount(0);
  const integrated = keys.locator("summary").filter({ hasText: "Integrated models" });
  await expect(integrated).toBeVisible();
  await integrated.press("Enter");
  await expect(keys.getByText("openai/gpt-oss-20b", { exact: true })).toBeVisible();
  await integrated.press("Enter");
  await manage.press("Enter");
  await expect(key).toBeFocused();
  await expect(key).toHaveAttribute("type", "password");
  await key.fill("synthetic-only-do-not-send");
  await cancel.press("Enter");
  await expect(key).toHaveCount(0);
  await expect(manage).toBeFocused();
  await manage.press("Enter");
  await expect(key).toHaveValue("");
  await cancel.press("Enter");
  await expect(manage).toBeFocused();
  expect(unexpected).toEqual([]);
});

test("Account keeps the email masked, edits both names, and protects unsaved changes", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const email = "account@example.invalid";
  const state = {
    firstName: "Avery", lastName: "File", name: "Avery File", avatarUrl: null,
    emailPreview: "••••••@••••••", revision: "a".repeat(64),
  };
  let reveals = 0;
  let writes = 0;
  await page.route("**/api/studio/account", route => {
    const request = route.request();
    if (request.method() === "PATCH") {
      writes += 1;
      expect(request.postDataJSON()).toEqual({ firstName: "River", lastName: "Slate", revision: state.revision });
      return route.fulfill({ json: { ...state, firstName: "River", lastName: "Slate", name: "River Slate" } });
    }
    if (request.headers()["x-aftercut-reveal-email"] === "1") {
      reveals += 1;
      return route.fulfill({ json: { ...state, email } });
    }
    return route.fulfill({ json: state });
  });
  await page.goto("/settings?section=account");
  const disclosure = page.locator("details > summary").filter({ hasText: /^Workspace$/ });
  await disclosure.click();
  await expect(page.getByRole("navigation", { name: "Settings" }).getByRole("link", { name: "Account" }))
    .toHaveAttribute("aria-current", "page");
  await disclosure.click();
  const first = page.getByRole("textbox", { name: "First name", exact: true });
  const last = page.getByRole("textbox", { name: "Last name", exact: true });
  await expect(first).toHaveValue("Avery");
  await expect(last).toHaveValue("File");
  await expect(page.getByRole("textbox", { name: "Revealed sign-in email", exact: true })).toHaveCount(0);
  expect(reveals).toBe(0);
  await page.getByRole("button", { name: "Show email" }).click();
  await expect(page.getByRole("textbox", { name: "Revealed sign-in email", exact: true })).toHaveValue(email);
  expect(reveals).toBe(1);
  await page.getByRole("button", { name: "Hide email" }).click();
  await expect(page.getByRole("textbox", { name: "Revealed sign-in email", exact: true })).toHaveCount(0);
  await first.fill("River");
  await last.fill("Slate");
  await disclosure.click();
  await page.getByRole("link", { name: "Back to Studio" }).click();
  await page.getByRole("button", { name: "Keep editing" }).click();
  await disclosure.click();
  await expect(first).toHaveValue("River");
  expect(writes).toBe(0);
  await page.getByRole("button", { name: "Save profile" }).click();
  await expect(page.getByRole("status").filter({ hasText: "Profile name saved." })).toHaveText("Profile name saved.");
  expect(writes).toBe(1);
});

for (const width of [320, 1440]) {
  test("Account email reveal keeps controls still and the full address selectable at " + width + "px", async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.emulateMedia({ colorScheme: "dark", reducedMotion: "reduce" });
    const email = "long.original.release.account." + "archive.production.testing" + "@studio.example.invalid";
    const profile = {
      firstName: "Avery", lastName: "File", name: "Avery File", avatarUrl: null,
      emailPreview: "••••••@••••••", revision: "a".repeat(64),
    };
    let reveals = 0;
    await page.route("**/api/studio/account", async route => {
      expect(route.request().method()).toBe("GET");
      if (route.request().headers()["x-aftercut-reveal-email"] !== "1") {
        await route.fulfill({ json: profile });
        return;
      }
      reveals += 1;
      await route.fulfill({ json: { ...profile, email } });
    });
    await page.goto("/settings?section=account");
    if (width === 320) await page.addStyleTag({ content: "html { font-size: 200% !important; }" });
    const show = page.getByRole("button", { name: "Show email", exact: true });
    const hide = page.getByRole("button", { name: "Hide email", exact: true });
    const address = page.getByRole("textbox", { name: "Revealed sign-in email", exact: true });
    const slot = page.locator("#studio-signin-email-value");
    await show.focus();
    await expect(show).toBeFocused();
    await expect(address).toHaveCount(0);
    await expect(slot).toContainText("Email hidden");
    expect(reveals).toBe(0);
    const boxes = async (control: typeof show) => [await slot.boundingBox(), await control.boundingBox()];
    const before = await boxes(show);
    await show.press("Enter");
    await expect(address).toHaveValue(email);
    await expect(address).toHaveAttribute("readonly", "");
    await expect(hide).toHaveAttribute("aria-expanded", "true");
    await expect(hide).toBeFocused();
    expect(await boxes(hide)).toEqual(before);
    await address.focus();
    await address.selectText();
    expect(await address.evaluate(input => (input as HTMLInputElement).selectionEnd)).toBe(email.length);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width);
    await hide.press("Enter");
    await expect(show).toBeFocused();
    await expect(address).toHaveCount(0);
    await expect(slot).toContainText("Email hidden");
    expect(await boxes(show)).toEqual(before);
    expect(reveals).toBe(1);
  });
}
