import { expect, test } from "@playwright/test";

const stripSelector = "[data-studio-route-progress]";

test("Settings gives immediate route feedback, including a quick clean navigation", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 850 });
  await page.addInitScript(() => {
    const phases: string[] = [];
    const record = () => {
      const value = document.querySelector("[data-studio-route-progress]")?.getAttribute("data-studio-route-progress");
      if (value && phases.at(-1) !== value) phases.push(value);
    };
    Object.defineProperty(window, "__progressPhases", { value: phases });
    new MutationObserver(record).observe(document, { childList: true, subtree: true, attributes: true,
      attributeFilter: ["data-studio-route-progress"] });
  });
  await page.goto("/studio");
  const rail = page.getByRole("navigation", { name: "Workspace", exact: true });
  await rail.getByRole("button", { name: /^(Guest Studio|Aftercut account) menu$/ }).click();
  await rail.getByRole("link", { name: "Settings", exact: true }).click();
  await expect(page).toHaveURL(/\/settings$/);
  await expect(page.getByRole("heading", { name: "Settings", level: 1 })).toBeVisible();
  await expect(page.locator(stripSelector)).toHaveCount(0);
  expect(await page.evaluate(() => Reflect.get(window, "__progressPhases"))).toContain("complete");
});

test("canceled Settings navigation stays silent; confirmed discard starts real progress", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 850 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  let releaseResponse!: () => void;
  const responseGate = new Promise<void>(resolve => { releaseResponse = resolve; });
  let routeCount = 0;
  await page.route(url => url.pathname === "/settings", async route => {
    routeCount += 1;
    await responseGate;
    await route.continue();
  });
  try {
    await page.goto("/studio");
    const rail = page.getByRole("navigation", { name: "Workspace", exact: true });
    const profile = rail.getByRole("button", { name: /^(Guest Studio|Aftercut account) menu$/ });
    const settings = rail.getByRole("link", { name: "Settings", exact: true });
    const indicator = page.locator(stripSelector);
    const prompt = page.getByRole("textbox", { name: "Release prompt", exact: true });
    await prompt.fill("Keep this unsaved draft.");
    await profile.click();
    await settings.click();
    const guard = page.getByRole("dialog", { name: "Leave without saving?" });
    await expect(guard).toBeVisible();
    await expect(indicator).toHaveCount(0);
    await guard.getByRole("button", { name: "Keep editing", exact: true }).click();
    await expect(prompt).toHaveValue("Keep this unsaved draft.");
    expect(routeCount).toBe(0);

    if (!await settings.isVisible()) await profile.click();
    await settings.click();
    const previous = await prompt.boundingBox();
    expect(previous).not.toBeNull();
    await guard.getByRole("button", { name: "Discard and leave", exact: true }).click();
    await expect(indicator).toHaveAttribute("data-studio-route-progress", "running");
    await expect(indicator).toHaveAttribute("aria-hidden", "true");
    await expect(indicator).toHaveCSS("opacity", "1");
    expect(await indicator.evaluate(element => ({
      y: element.getBoundingClientRect().y,
      height: element.getBoundingClientRect().height,
      position: getComputedStyle(element).position,
      animation: getComputedStyle(element, "::before").animationName,
    }))).toEqual({ y: 0, height: 2, position: "fixed", animation: "none" });
    expect(await prompt.boundingBox()).toEqual(previous);
    await expect.poll(() => routeCount).toBeGreaterThan(0);
    releaseResponse();
    await expect(page).toHaveURL(/\/settings$/);
    await expect(indicator).toHaveCount(0);
  } finally {
    releaseResponse();
  }
});
