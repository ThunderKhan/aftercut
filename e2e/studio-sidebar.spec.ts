import { expect, test } from "@playwright/test";

for (const { motion, theme } of [
  { motion: "no-preference", theme: "dark" },
  { motion: "reduce", theme: "light" },
] as const) {
  test(`the ${theme} Studio rail contracts and keeps its links and focus with ${motion}`, async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.emulateMedia({ colorScheme: theme, reducedMotion: motion });
    await page.goto("/studio");
    const toggle = page.getByRole("button", { name: "Collapse sidebar", exact: true });
    const heading = page.getByRole("heading", { name: "What are you releasing?", level: 1 });
    const brief = page.getByRole("textbox", { name: "Release prompt", exact: true });
    const rail = page.locator("#studio-primary-rail");
    const nav = rail.getByRole("navigation", { name: "Workspace", exact: true });
    const projects = nav.getByRole("link", { name: "Projects", exact: true });
    const settings = nav.getByRole("link", { name: /^Settings/ });
    const current = nav.locator('[aria-current="page"]').filter({ hasText: "New release" });
    const currentIcon = current.locator("svg");
    const iconByDestination = {
      "/studio/projects": "folder",
      "/studio/account": "lock-keyhole",
      "/studio/generate": "sparkles",
      "/settings": "sliders-horizontal",
      "/docs": "file-text",
      "/login": "log-in",
    } as const;
    const projectIcon = projects.locator("svg");
    const settingsIcon = settings.locator("svg");
    const brand = page.getByRole("link", { name: "Aftercut Studio home", exact: true });
    const dialog = page.getByRole("dialog", { name: "Leave without saving?" });
    await brief.fill("Unsaved private working notes");
    await expect(toggle).toHaveAttribute("aria-controls", "studio-primary-rail");
    await expect(toggle).toHaveAttribute("aria-expanded", "true");
    await expect(brand).toBeVisible();
    await expect(nav.getByText("Workspace", { exact: true })).toHaveCount(0);
    await expect(nav.getByText("Recent drafts", { exact: true })).toBeVisible();
    const openToggle = (await toggle.boundingBox())!;
    const openBrand = (await brand.boundingBox())!;
    const openCurrent = (await currentIcon.boundingBox())!;
    const openCurrentHeight = (await current.boundingBox())!.height;
    const legacyCurrent = currentIcon.locator(":scope > path");
    const collapsedCurrent = currentIcon.locator('[data-lucide="square-pen"]');
    await expect(legacyCurrent).toHaveAttribute("d", "M10 4.5v11M4.5 10h11");
    await expect(legacyCurrent).not.toHaveCSS("display", "none");
    await expect(collapsedCurrent).toHaveCSS("display", "none");
    await expect(projectIcon.locator('[data-lucide="folder"]')).toHaveCSS("display", "none");
    await expect(current).toHaveCSS("border-top-color", theme === "dark" ? "rgb(255, 172, 120)" : "rgb(163, 51, 0)");
    const openProjects = (await projectIcon.boundingBox())!;
    const openSettings = (await settingsIcon.boundingBox())!;
    expect(openToggle.x + openToggle.width).toBeLessThan(openBrand.x);
    expect(Math.abs((openToggle.y + openToggle.height / 2) - (openBrand.y + openBrand.height / 2))).toBeLessThan(1);
    expect(Math.abs(openProjects.x - openSettings.x)).toBeLessThan(1);
    const openRail = await rail.boundingBox();
    const startX = (await heading.boundingBox())!.x;

    if (motion === "no-preference") {
      // Register before the click; CI can be too busy to sample a 220ms
      // transition after checking the final accessibility state.
      await rail.evaluate(el => {
        const shell = el.closest<HTMLElement>(".studio-entry")!;
        function sample(event: TransitionEvent) {
          if (event.target !== shell || event.propertyName !== "grid-template-columns") return;
          const moving = shell.getAnimations().find(animation => animation instanceof CSSTransition &&
            animation.transitionProperty === "grid-template-columns");
          if (!moving) return;
          shell.removeEventListener("transitionrun", sample);
          moving.pause();
          const duration = Number(moving.effect!.getTiming().duration);
          moving.currentTime = duration / 2;
          const label = el.querySelector('a[href="/studio/projects"] > span')!;
          const fade = label.getAnimations().find(animation => animation instanceof CSSTransition &&
            animation.transitionProperty === "opacity");
          if (fade) { fade.pause(); fade.currentTime = Number(fade.effect!.getTiming().duration) / 2; }
          const icon = el.querySelector('a[href="/studio/projects"] svg')!.getBoundingClientRect();
          el.setAttribute("data-test-travel", JSON.stringify({
            duration, width: el.getBoundingClientRect().width, opacity: Number(getComputedStyle(label).opacity),
            projectX: icon.x, projectY: icon.y,
          }));
          fade?.play();
          moving.play();
        }
        shell.addEventListener("transitionrun", sample);
      });
    }

    await toggle.press("Enter");
    const expand = page.getByRole("button", { name: "Expand sidebar", exact: true });
    await expect(expand).toBeFocused();
    await expect(expand).toHaveAttribute("aria-expanded", "false");
    await expect(nav.getByText("Recent drafts", { exact: true })).toBeHidden();
    await expect(brand).toHaveCount(0);
    await expect(projects).toHaveAttribute("href", "/studio/projects");
    if (motion === "no-preference") {
      await expect(rail).toHaveAttribute("data-test-travel", /./);
      const travel = JSON.parse((await rail.getAttribute("data-test-travel"))!) as {
        duration: number; width: number; opacity: number; projectX: number; projectY: number;
      };
      expect(travel.duration).toBeGreaterThan(0);
      expect(travel.width).toBeLessThan(openRail!.width);
      expect(travel.width).toBeGreaterThan(72);
      expect(travel.opacity).toBeGreaterThan(0);
      expect(travel.opacity).toBeLessThan(1);
      expect(Math.abs(travel.projectX - openProjects.x)).toBeLessThan(1);
      expect(Math.abs(travel.projectY - openProjects.y)).toBeLessThan(1);
    } else {
      expect(await rail.evaluate(el => el.closest<HTMLElement>(".studio-entry")!.getAnimations().length)).toBe(0);
      await expect(projects.locator("span").first()).toHaveCSS("opacity", "0");
    }
    await expect.poll(async () => Math.round((await rail.boundingBox())!.width)).toBeLessThanOrEqual(72);
    await expect(current).toBeVisible();
    await expect(current).toHaveAttribute("aria-current", "page");
    await expect(legacyCurrent).toHaveCSS("display", "none");
    await expect(collapsedCurrent).toHaveCSS("display", "inline");
    await expect(collapsedCurrent).toHaveAttribute("stroke-width", "2");
    await expect(currentIcon).toHaveAttribute("aria-hidden", "true");
    for (const [href, iconName] of Object.entries(iconByDestination)) {
      const icon = nav.locator(`a[href="${href}"] > svg`);
      await expect(icon).toHaveAttribute("aria-hidden", "true");
      await expect(icon.locator(":scope > path")).toHaveCSS("display", "none");
      await expect(icon.locator(`[data-lucide="${iconName}"]`)).toHaveCSS("display", "inline");
      expect((await icon.boundingBox())!.width).toBe(18);
    }
    await expect(current).toHaveCSS("border-top-color", "rgba(0, 0, 0, 0)");
    await expect(currentIcon).toHaveCSS("color", theme === "dark" ? "rgb(237, 237, 237)" : "rgb(13, 13, 13)");
    const currentFill = await current.evaluate(element => {
      const fill = getComputedStyle(element, "::before");
      return { background: fill.backgroundColor, radius: fill.borderRadius, width: fill.inlineSize };
    });
    expect(currentFill).toEqual({ background: theme === "dark" ? "rgb(26, 26, 26)" : "rgb(239, 239, 239)", radius: "50%", width: "32px" });
    expect(await currentIcon.boundingBox()).toEqual(openCurrent);
    expect((await current.boundingBox())!.height).toBe(openCurrentHeight);
    const closedToggle = await expand.boundingBox();
    expect(Math.abs(closedToggle!.x - openToggle.x)).toBeLessThan(1);
    expect(Math.abs(closedToggle!.y - openToggle.y)).toBeLessThan(1);
    for (const [icon, open] of [[projectIcon, openProjects], [settingsIcon, openSettings]] as const) {
      const closed = (await icon.boundingBox())!;
      expect(Math.abs(closed.x - open.x)).toBeLessThan(1);
      expect(Math.abs(closed.y - open.y)).toBeLessThan(1);
    }
    expect((await heading.boundingBox())!.x).toBeLessThan(startX);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(1440);
    await expect(brief).toHaveValue("Unsaved private working notes");

    await projects.press("Enter");
    await expect(dialog).toBeVisible();
    await dialog.getByRole("button", { name: "Keep editing", exact: true }).press("Enter");
    await expect(projects).toBeFocused();
    await expect(brief).toHaveValue("Unsaved private working notes");
    await expand.press("Space");
    await expect(toggle).toBeFocused();
    await expect(toggle).toHaveAttribute("aria-expanded", "true");
    await expect(brand).toBeVisible();
    await expect(nav.getByText("Recent drafts", { exact: true })).toBeVisible();
    await expect(legacyCurrent).not.toHaveCSS("display", "none");
    await expect(collapsedCurrent).toHaveCSS("display", "none");
    await expect(projectIcon.locator('[data-lucide="folder"]')).toHaveCSS("display", "none");
    await expect(current).toHaveCSS("border-top-color", theme === "dark" ? "rgb(255, 172, 120)" : "rgb(163, 51, 0)");
    await expect.poll(async () => Math.round((await rail.boundingBox())!.width)).toBe(Math.round(openRail!.width));
  });
}

test("mobile Studio keeps the existing Workspace disclosure, without an extra rail toggle", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/studio");
  await expect(page.getByRole("button", { name: "Collapse sidebar", exact: true })).toHaveCount(0);
  const disclosure = page.locator("summary").filter({ hasText: /^Workspace$/ });
  await disclosure.press("Enter");
  const projects = page.getByRole("navigation", { name: "Workspace", exact: true }).getByRole("link", { name: "Projects", exact: true });
  await expect(projects).toBeVisible();
  await expect(projects.locator("[data-lucide]")).toHaveCount(0);
  await expect(projects.locator("svg path")).toHaveAttribute("d", "M3 5.5h4.5l1.7 2H17v8H3z");
  await projects.press("Enter");
  await expect(page).toHaveURL(/\/studio\/projects$/);
  await expect(page.getByRole("heading", { name: "Releases", level: 1 })).toBeVisible();
});

test("the collapsed desktop rail stays usable at the desktop breakpoint with a short viewport", async ({ page }) => {
  await page.setViewportSize({ width: 896, height: 400 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/studio");
  await expect(page.getByRole("textbox", { name: "Release prompt", exact: true })).toBeEnabled();
  await page.getByRole("button", { name: "Collapse sidebar", exact: true }).click();
  await expect(page.getByRole("button", { name: "Expand sidebar", exact: true })).toBeFocused();
  const nav = page.locator("#studio-primary-rail").getByRole("navigation", { name: "Workspace", exact: true });
  const projects = nav.getByRole("link", { name: "Projects", exact: true });
  await expect(projects).toHaveCSS("min-block-size", "44px");
  expect((await projects.boundingBox())!.width).toBeGreaterThanOrEqual(44);
  expect(await nav.evaluate(element => element.scrollWidth <= element.clientWidth)).toBe(true);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(896);
});

test("the collapsed desktop logo reveals the same stationary expand control on hover and keyboard focus", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/studio");
  await expect(page.getByRole("textbox", { name: "Release prompt" })).toBeEditable();
  const collapse = page.getByRole("button", { name: "Collapse sidebar", exact: true });
  const node = await collapse.elementHandle();
  const box = (await collapse.boundingBox())!;
  await collapse.click();
  const expand = page.getByRole("button", { name: "Expand sidebar", exact: true });
  await expect(expand).toHaveAttribute("aria-expanded", "false");
  expect(await expand.evaluate((button, original) => button === original, node)).toBe(true);
  expect(await expand.boundingBox()).toEqual(box);
  const mark = expand.locator('img[src="/landing-tempo/aftercut-icon.svg"]');
  const icon = expand.locator("svg");
  const hint = expand.getByText("Expand sidebar", { exact: true });
  await page.mouse.move(500, 350);
  await expect(mark).toBeVisible();
  await expect(icon).toBeHidden();
  await expect(hint).toBeHidden();
  await expect(page.getByRole("link", { name: "Aftercut Studio home" })).toHaveCount(0);

  await expand.hover();
  await expect(mark).toBeHidden();
  await expect(icon).toBeVisible();
  await expect(icon.locator('[data-lucide="panel-left-open"]')).toBeVisible();
  await expect(hint).toBeVisible();
  await expect(hint).not.toContainText(/Ctrl|Shift/i);

  await page.mouse.move(500, 350);
  await page.getByRole("link", { name: "Skip to content" }).focus();
  await page.keyboard.press("Tab");
  await expect(expand).toBeFocused();
  await expect(mark).toBeHidden();
  await expect(icon).toBeVisible();
  await expect(icon.locator('[data-lucide="panel-left-open"]')).toBeVisible();
  await expect(hint).toBeVisible();
  await expand.press("Enter");
  await expect(collapse).toBeFocused();
  await expect(page.getByRole("link", { name: "Aftercut Studio home" })).toBeVisible();
  await expect(collapse.locator("img")).toHaveCount(0);
  await expect(collapse.locator("[data-lucide]")).toHaveCount(0);
  await expect(collapse.locator('svg path[d="M7.25 3.75v12.5"]')).toHaveCount(1);
  expect(await collapse.evaluate((button, original) => button === original, node)).toBe(true);
});

test("a touch-only desktop sidebar shows an explicit expand icon without hovering", async ({ browser, baseURL }) => {
  const context = await browser.newContext({ baseURL: baseURL ?? "http://127.0.0.1:3100",
    hasTouch: true, viewport: { width: 1440, height: 900 }, reducedMotion: "reduce" });
  try {
    const page = await context.newPage();
    await page.goto("/studio");
    await expect(page.getByRole("textbox", { name: "Release prompt" })).toBeEditable();
    expect(await page.evaluate(() => matchMedia("(hover: none)").matches)).toBe(true);
    await page.getByRole("button", { name: "Collapse sidebar", exact: true }).tap();
    const expand = page.getByRole("button", { name: "Expand sidebar", exact: true });
    await expect(expand.locator("svg")).toBeVisible();
    await expect(expand.locator("img")).toBeHidden();
    await expand.tap();
    await expect(page.getByRole("button", { name: "Collapse sidebar", exact: true })).toBeVisible();
  } finally {
    await context.close();
  }
});
