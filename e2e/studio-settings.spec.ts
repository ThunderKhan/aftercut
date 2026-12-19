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

test("Settings on desktop keeps the shared rail and browser theme without provider work", async ({ page }) => {
  const unexpected = await isolateSettings(page, 401);
  await page.setViewportSize({ width: 1440, height: 850 });
  await page.emulateMedia({ colorScheme: "light", reducedMotion: "reduce" });
  await page.goto("/settings");
  const main = page.getByRole("main");
  await expect(main.getByRole("heading", { name: "Settings", level: 1, exact: true })).toBeVisible();
  await expect(page.getByRole("banner", { name: "Studio toolbar" })).toHaveCount(0);
  await expect(main.getByRole("link", { name: "Back to Studio", exact: true })).toHaveAttribute("href", "/studio");
  const rail = page.getByRole("navigation", { name: "Workspace", exact: true });
  const menu = rail.getByRole("button", { name: /^(Guest Studio|Aftercut account) menu$/ });
  for (const mode of ["Collapse", "Expand"] as const) {
    await menu.click();
    const current = rail.getByRole("link", { name: "Settings", exact: true });
    await expect(current).toHaveAttribute("aria-current", "page");
    await expect(current).not.toHaveAttribute("target", "_blank");
    await menu.press("Escape");
    await page.getByRole("button", { name: mode + " sidebar", exact: true }).click();
  }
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
    const back = main.getByRole("link", { name: "Back to Studio", exact: true });
    await expect(back).toHaveAttribute("href", "/studio");
    await back.focus();
    await expect(back).toBeFocused();
    await expect(back).toBeInViewport({ ratio: 1 });
    await page.locator("summary").filter({ hasText: "Workspace" }).click();
    await expect(page.getByRole("navigation", { name: "Workspace", exact: true }).getByRole("link", { name: "Projects", exact: true })).toBeVisible();
    await page.locator("summary").filter({ hasText: "Workspace" }).click();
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
