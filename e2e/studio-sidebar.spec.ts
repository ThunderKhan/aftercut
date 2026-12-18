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
    const brief = page.getByRole("textbox", { name: "Private creative brief", exact: true });
    const rail = page.locator("#studio-primary-rail");
    const nav = rail.getByRole("navigation", { name: "Workspace", exact: true });
    const projects = nav.getByRole("link", { name: "Projects", exact: true });
    const dialog = page.getByRole("dialog", { name: "Leave without saving?" });
    await brief.fill("Unsaved private working notes");
    await expect(toggle).toHaveAttribute("aria-controls", "studio-primary-rail");
    await expect(toggle).toHaveAttribute("aria-expanded", "true");
    await expect(nav.getByText("Workspace", { exact: true })).toHaveCount(0);
    await expect(nav.getByText("Recent drafts", { exact: true })).toBeVisible();
    const openToggle = await toggle.boundingBox();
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
          el.setAttribute("data-test-travel", JSON.stringify({ duration, width: el.getBoundingClientRect().width }));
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
    await expect(projects).toHaveAttribute("href", "/studio/projects");
    if (motion === "no-preference") {
      await expect(rail).toHaveAttribute("data-test-travel", /./);
      const travel = JSON.parse((await rail.getAttribute("data-test-travel"))!) as { duration: number; width: number };
      expect(travel.duration).toBeGreaterThan(0);
      expect(travel.width).toBeLessThan(openRail!.width);
      expect(travel.width).toBeGreaterThan(72);
    } else {
      expect(await rail.evaluate(el => el.closest<HTMLElement>(".studio-entry")!.getAnimations().length)).toBe(0);
    }
    await expect.poll(async () => Math.round((await rail.boundingBox())!.width)).toBeLessThanOrEqual(72);
    const closedToggle = await expand.boundingBox();
    expect(Math.abs(closedToggle!.x - openToggle!.x)).toBeLessThan(1);
    expect(Math.abs(closedToggle!.y - openToggle!.y)).toBeLessThan(1);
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
    await expect(nav.getByText("Recent drafts", { exact: true })).toBeVisible();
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
  await projects.press("Enter");
  await expect(page).toHaveURL(/\/studio\/projects$/);
  await expect(page.getByRole("heading", { name: "Releases", level: 1 })).toBeVisible();
});

test("the collapsed desktop rail stays usable at the desktop breakpoint with a short viewport", async ({ page }) => {
  await page.setViewportSize({ width: 896, height: 400 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/studio");
  await expect(page.getByRole("textbox", { name: "Release topic", exact: true })).toBeEnabled();
  await page.getByRole("button", { name: "Collapse sidebar", exact: true }).click();
  await expect(page.getByRole("button", { name: "Expand sidebar", exact: true })).toBeFocused();
  const nav = page.locator("#studio-primary-rail").getByRole("navigation", { name: "Workspace", exact: true });
  const projects = nav.getByRole("link", { name: "Projects", exact: true });
  await expect(projects).toHaveCSS("min-block-size", "44px");
  expect(await nav.evaluate(element => element.scrollWidth <= element.clientWidth)).toBe(true);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(896);
});
