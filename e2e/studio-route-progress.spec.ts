import { expect, test } from "@playwright/test";

test("Studio shows actual pending navigation without layout shift or dirty-cancel feedback", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 850 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  let releaseResponse!: () => void;
  const responseGate = new Promise<void>(resolve => { releaseResponse = resolve; });
  let routeCount = 0;
  await page.route(url => url.pathname === "/studio/projects", async route => {
    routeCount += 1;
    await responseGate;
    await route.continue();
  });
  try {
    await page.goto("/studio");
    const projects = page.getByRole("navigation", { name: "Workspace", exact: true })
      .getByRole("link", { name: "Projects", exact: true });
    const indicator = page.locator("[data-studio-route-progress]");
    const prompt = page.getByRole("textbox", { name: "Release prompt", exact: true });
    await prompt.fill("Keep this unsaved draft.");
    await projects.click();
    const guard = page.getByRole("dialog", { name: "Leave without saving?" });
    await expect(guard).toBeVisible();
    await expect(indicator).toHaveCount(0);
    await guard.getByRole("button", { name: "Keep editing", exact: true }).click();
    await expect(prompt).toHaveValue("Keep this unsaved draft.");
    expect(routeCount).toBe(0);

    // Clear the draft without exercising the unrelated beforeunload guard.
    await prompt.clear();
    await expect(prompt).toHaveValue("");
    const previous = await prompt.boundingBox();
    expect(previous).not.toBeNull();
    await projects.click();
    await expect(indicator).toBeVisible();
    await expect(indicator).toHaveAttribute("aria-hidden", "true");
    await expect(indicator).toHaveCSS("opacity", "1");
    expect(await indicator.evaluate(element => ({
      y: element.getBoundingClientRect().y,
      height: element.getBoundingClientRect().height,
      position: getComputedStyle(element).position,
      animation: getComputedStyle(element, "::before").animationName,
    }))).toEqual({ y: 0, height: 2, position: "fixed", animation: "none" });
    expect(await prompt.boundingBox()).toEqual(previous);
    expect(routeCount).toBe(1);
    releaseResponse();
    await expect(page).toHaveURL(/\/studio\/projects$/);
    await expect(indicator).toHaveCount(0);
  } finally {
    releaseResponse();
  }
});

test("same-tab Settings has the same waiting cue and the current-page link does not", async ({ page, context }) => {
  await page.setViewportSize({ width: 1440, height: 850 });
  let releaseResponse!: () => void;
  const responseGate = new Promise<void>(resolve => { releaseResponse = resolve; });
  await page.route("**/auth/session-status", route => route.fulfill({ json: { signedIn: false } }));
  await page.route("**/api/credentials", route => route.fulfill({ status: 401, json: {} }));
  await page.route(url => url.pathname === "/settings", async route => {
    await responseGate;
    await route.continue();
  });
  try {
    await page.goto("/studio");
    const rail = page.getByRole("navigation", { name: "Workspace", exact: true });
    const profile = rail.getByRole("button", { name: "Guest Studio menu", exact: true });
    const setting = rail.getByRole("link", { name: "Settings", exact: true });
    const indicator = page.locator("[data-studio-route-progress]");
    await profile.click();
    await setting.click();
    await expect(indicator).toHaveCSS("opacity", "1");
    expect(await indicator.evaluate(el => getComputedStyle(el, "::before").backgroundColor)).toBe("rgb(236, 78, 2)");
    releaseResponse();
    await expect(page).toHaveURL(/\/settings$/);
    expect(context.pages()).toHaveLength(1);
    await expect(indicator).toHaveCount(0);

    await profile.click();
    await expect(setting).toHaveAttribute("aria-current", "page");
    await setting.click();
    await expect(indicator).toHaveCount(0);
  } finally {
    releaseResponse();
  }
});
