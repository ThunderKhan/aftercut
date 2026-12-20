import { expect, test, type Locator, type Page } from "@playwright/test";
import { seedBrowserDraft } from "./local-release";

async function expandStudioRail(page: Page) {
  await page.getByRole("button", { name: "Expand sidebar", exact: true }).click();
}

function centerX(box: { x: number; width: number }) {
  return box.x + box.width / 2;
}

function expectWithinPixel(actual: number, reference: number) {
  expect(Math.abs(actual - reference)).toBeLessThanOrEqual(1);
}

async function expectProfilePortrait(mark: Locator) {
  const materialAvatar = mark.locator(".MuiAvatar-root");
  await expect(materialAvatar).toBeVisible();
  await expect(materialAvatar.locator("svg path").first()).toBeVisible();
  await expect(mark.locator("img, image, use, text")).toHaveCount(0);
  await expect(mark).toHaveText("");
  await expect(mark).toHaveCSS("width", "32px");
  await expect(mark).toHaveCSS("height", "32px");
  await expect(materialAvatar).toHaveCSS("width", "32px");
  await expect(materialAvatar).toHaveCSS("height", "32px");
  await expect(materialAvatar).toHaveCSS("border-top-left-radius", "50%");
  const contrast = await materialAvatar.evaluate(avatar => {
    const silhouette = getComputedStyle(avatar.querySelector("svg path")!).fill;
    if (silhouette === "none") return 0;
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = 1;
    const context = canvas.getContext("2d")!;
    function luminance(color: string) {
      context.clearRect(0, 0, 1, 1);
      context.fillStyle = color;
      context.fillRect(0, 0, 1, 1);
      const rgba = context.getImageData(0, 0, 1, 1).data;
      if (rgba[3] !== 255) return NaN;
      const [r, g, b] = Array.from(rgba.slice(0, 3), byte => {
        const value = byte / 255;
        return value <= .04045 ? value / 12.92 : ((value + .055) / 1.055) ** 2.4;
      });
      return .2126 * r! + .7152 * g! + .0722 * b!;
    }
    const foreground = luminance(silhouette);
    const background = luminance(getComputedStyle(avatar).backgroundColor);
    return (Math.max(foreground, background) + .05) / (Math.min(foreground, background) + .05);
  });
  expect(contrast).toBeGreaterThanOrEqual(3);
}

for (const { motion, theme } of [
  { motion: "no-preference", theme: "dark" },
  { motion: "reduce", theme: "light" },
] as const) {
  test(`the ${theme} Studio rail contracts and keeps its links and focus with ${motion}`, async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.emulateMedia({ colorScheme: theme, reducedMotion: motion });
    await page.goto("/studio");
    await expandStudioRail(page);
    const toggle = page.getByRole("button", { name: "Collapse sidebar", exact: true });
    const heading = page.getByRole("heading", { name: "What are you releasing?", level: 1 });
    const brief = page.getByRole("textbox", { name: "Release prompt", exact: true });
    const rail = page.locator("#studio-primary-rail");
    const sidebar = rail.locator("xpath=ancestor::aside[1]");
    const nav = rail.getByRole("navigation", { name: "Workspace", exact: true });
    const avatar = nav.getByRole("button", { name: "Guest Studio menu", exact: true });
    const avatarMark = avatar.locator(':scope > span[aria-hidden="true"]');
    const avatarLabel = avatar.getByText("Guest Studio", { exact: true });
    const currentLabel = nav.getByText("New release", { exact: true });
    const projects = nav.getByRole("link", { name: "Saved releases", exact: true });
    const projectLabel = projects.getByText("Saved releases", { exact: true });
    const current = nav.locator('[aria-current="page"]').filter({ hasText: "New release" });
    const currentIcon = current.locator("svg");
    const projectIcon = projects.locator("svg");
    const brand = page.getByRole("link", { name: "Aftercut Studio home", exact: true });
    const dialog = page.getByRole("dialog", { name: "Leave without saving?" });
    await brief.fill("Unsaved private working notes");
    await expect(toggle).toHaveAttribute("aria-controls", "studio-primary-rail");
    await expect(toggle).toHaveAttribute("aria-expanded", "true");
    await expect(brand).toBeVisible();
    await expect(nav.getByText("Workspace", { exact: true })).toHaveCount(0);
    await expect(nav.getByText("Recent drafts", { exact: true })).toBeVisible();
    // The expanded state changes before the animated grid reaches its final width.
    await sidebar.evaluate(async node => {
      const shell = node.closest(".studio-entry")!;
      void getComputedStyle(shell).gridTemplateColumns;
      await Promise.all(shell.getAnimations().filter(animation =>
        animation instanceof CSSTransition && animation.transitionProperty === "grid-template-columns"
      ).map(animation => animation.finished));
    });
    const openToggle = (await toggle.boundingBox())!;
    const openBrand = (await brand.boundingBox())!;
    const brandLabel = brand.locator("span").first();
    const openBrandMark = (await brand.locator("img").boundingBox())!;
    const openCurrent = (await currentIcon.boundingBox())!;
    const openCurrentRow = (await current.boundingBox())!;
    const openProjectRow = (await projects.boundingBox())!;
    await expectProfilePortrait(avatarMark);
    const openAvatar = (await avatarMark.boundingBox())!;
    const openRail = (await sidebar.boundingBox())!;
    const railOrigin = openRail.x;
    const spine = railOrigin + 32;
    const pencil = currentIcon.locator('[data-lucide="square-pen"]');
    await expect(pencil).toBeVisible();
    await expect(projectIcon.locator('[data-lucide="folder"]')).toBeVisible();
    await expect(current).toHaveCSS("border-top-width", "0px");
    await expect(currentIcon).toHaveCSS("color", theme === "dark" ? "rgb(237, 237, 237)" : "rgb(13, 13, 13)");
    const openProjects = (await projectIcon.boundingBox())!;
    expect(openToggle.x).toBeGreaterThan(openBrandMark.x);
    expectWithinPixel(centerX(openToggle), openRail.x + openRail.width - 32);
    expectWithinPixel(openToggle.y + openToggle.height / 2, openBrand.y + openBrand.height / 2);
    for (const icon of [openBrandMark, openCurrent, openProjects, openAvatar]) {
      expectWithinPixel(centerX(icon), spine);
    }
    for (const label of [currentLabel, projectLabel, brandLabel, avatarLabel]) {
      expectWithinPixel((await label.boundingBox())!.x, railOrigin + 50);
    }
    expectWithinPixel(openCurrentRow.x, railOrigin + 10);
    expectWithinPixel(openProjectRow.x, railOrigin + 10);
    expectWithinPixel(openProjectRow.y, openCurrentRow.y + openCurrentRow.height);
    const startX = (await heading.boundingBox())!.x;

    if (motion === "no-preference") {
      // Capture the first moving frame and halfway point independent of CI speed.
      await rail.evaluate(el => {
        const shell = el.closest<HTMLElement>(".studio-entry")!;
        const aside = el.closest("aside")!;
        function sample(event: TransitionEvent) {
          if (event.target !== shell || event.propertyName !== "grid-template-columns") return;
          const moving = shell.getAnimations().find(animation => animation instanceof CSSTransition &&
            animation.transitionProperty === "grid-template-columns");
          if (!moving) return;
          shell.removeEventListener("transitionrun", sample);
          moving.pause();
          const duration = Number(moving.effect!.getTiming().duration);
          const project = el.querySelector('a[href="/studio/projects"]')!;
          const label = project.querySelector("span")!;
          const railToggle = aside.querySelector('button[aria-controls="studio-primary-rail"]')!;
          const fade = label.getAnimations().find(animation => animation instanceof CSSTransition &&
            animation.transitionProperty === "opacity");
          fade?.pause();
          const sampleFrame = (ms: number) => {
            moving.currentTime = ms;
            if (fade) fade.currentTime = Number(fade.effect!.getTiming().duration) * ms / duration;
            const row = project.getBoundingClientRect();
            const icon = project.querySelector("svg")!.getBoundingClientRect();
            const avatar = el.querySelector('button[aria-controls] > span[aria-hidden]')!.getBoundingClientRect();
            const toggle = railToggle.getBoundingClientRect();
            return {
              width: aside.getBoundingClientRect().width,
              opacity: Number(getComputedStyle(label).opacity),
              rowX: row.x,
              projectX: icon.x + icon.width / 2,
              projectY: icon.y,
              avatarX: avatar.x + avatar.width / 2,
              toggleX: toggle.x + toggle.width / 2,
              toggleY: toggle.y,
            };
          };
          el.setAttribute("data-test-travel", JSON.stringify({
            duration, easing: getComputedStyle(shell).transitionTimingFunction,
            first: sampleFrame(16), halfway: sampleFrame(duration / 2),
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
      type Frame = {
        width: number; opacity: number; rowX: number; projectX: number; projectY: number;
        avatarX: number; toggleX: number; toggleY: number;
      };
      const travel = JSON.parse((await rail.getAttribute("data-test-travel"))!) as {
        duration: number; easing: string; first: Frame; halfway: Frame;
      };
      expect(travel.duration).toBe(200);
      expect(travel.easing).toContain("cubic-bezier(0.23, 1, 0.32, 1)");
      expect(travel.first.width).toBeGreaterThan(travel.halfway.width);
      const firstFrameProgress = (openRail.width - travel.first.width) / (openRail.width - 64);
      expect(firstFrameProgress).toBeGreaterThanOrEqual(0.2);
      for (const frame of [travel.first, travel.halfway]) {
        expect(frame.width).toBeLessThan(openRail.width);
        expect(frame.width).toBeGreaterThan(64);
        expectWithinPixel(frame.rowX, openProjectRow.x);
        expectWithinPixel(frame.projectX, spine);
        expectWithinPixel(frame.projectY, openProjects.y);
        expectWithinPixel(frame.avatarX, spine);
        expectWithinPixel(frame.toggleX, railOrigin + frame.width - 32);
        expectWithinPixel(frame.toggleY, openToggle.y);
      }
      expect(travel.halfway.opacity).toBeGreaterThan(0);
      expect(travel.halfway.opacity).toBeLessThan(1);
    } else {
      expect(await rail.evaluate(el => el.closest<HTMLElement>(".studio-entry")!.getAnimations().length)).toBe(0);
      await expect(projects.locator("span").first()).toHaveCSS("opacity", "0");
    }
    await expect.poll(async () => (await sidebar.boundingBox())!.width).toBe(64);
    await expect(current).toBeVisible();
    await expect(current).toHaveAttribute("aria-current", "page");
    await expect(pencil).toBeVisible();
    await expect(pencil).toHaveAttribute("stroke-width", "1.8");
    await expect(currentIcon).toHaveAttribute("aria-hidden", "true");
    await expect(projectIcon).toHaveAttribute("aria-hidden", "true");
    await expect(projectIcon.locator('[data-lucide="folder"]')).toBeVisible();
    expect((await projectIcon.boundingBox())!.width).toBe(20);
    await expect(current).toHaveCSS("border-top-width", "0px");
    await expect(currentIcon).toHaveCSS("color", theme === "dark" ? "rgb(237, 237, 237)" : "rgb(13, 13, 13)");
    const currentFill = await current.evaluate(element => {
      const fill = getComputedStyle(element, "::before");
      return { background: fill.backgroundColor, radius: fill.borderRadius, width: fill.inlineSize };
    });
    expect(currentFill).toEqual({ background: theme === "dark" ? "rgb(26, 26, 26)" : "rgb(239, 239, 239)", radius: "50%", width: "32px" });
    expect(await currentIcon.boundingBox()).toEqual(openCurrent);
    const closedToggle = (await expand.boundingBox())!;
    expectWithinPixel(centerX(closedToggle), spine);
    expectWithinPixel(closedToggle.y, openToggle.y);
    expectWithinPixel(centerX((await avatarMark.boundingBox())!), spine);
    const closedProjects = (await projectIcon.boundingBox())!;
    expectWithinPixel(centerX(closedProjects), spine);
    expectWithinPixel(closedProjects.y, openProjects.y);
    for (const target of [expand, current, projects, avatar]) {
      const box = (await target.boundingBox())!;
      expectWithinPixel(box.x, railOrigin + 10);
      expect(box.width).toBe(44);
      expect(box.height).toBe(44);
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
    await expect(pencil).toBeVisible();
    await expect(projectIcon.locator('[data-lucide="folder"]')).toBeVisible();
    await expect(current).toHaveCSS("border-top-width", "0px");
    await expect.poll(async () => (await sidebar.boundingBox())!.width).toBe(openRail.width);
    expectWithinPixel(centerX((await toggle.boundingBox())!), openRail.x + openRail.width - 32);
    expectWithinPixel((await avatarLabel.boundingBox())!.x, railOrigin + 50);
  });
}

test("Resume draft uses the latest saved browser draft and keeps the other recent drafts", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/studio");
  await expandStudioRail(page);
  const workspace = page.getByRole("navigation", { name: "Workspace", exact: true });
  const resume = workspace.getByRole("link", { name: /Resume draft/i });
  await expect(workspace.getByText("No saved drafts yet.", { exact: true })).toBeVisible();
  await expect(workspace.getByText("Resume draft", { exact: true })).toHaveCount(0);
  await expect(resume).toHaveCount(0);

  const drafts = [
    { title: "First rehearsal", savedAt: "2026-09-23T10:15:00.000Z" },
    { title: "Second rehearsal", savedAt: "2026-09-23T11:35:00.000Z" },
    { title: "Final rehearsal", savedAt: "2026-09-23T12:45:00.000Z" },
  ];
  const saves: { title: string; savedAt: string; path: string }[] = [];
  for (const draft of drafts) {
    await page.clock.setFixedTime(new Date(draft.savedAt));
    await page.goto("/studio");
    await seedBrowserDraft(page, { title: draft.title, prompt: "Private rehearsal notes" });
    saves.unshift({ ...draft, path: new URL(page.url()).pathname });
  }

  const [latest, ...older] = saves;
  const copy = "Last rehearsal: saved release title";
  await page.getByRole("textbox", { name: "Title", exact: true }).fill(copy);
  await page.getByRole("textbox", { name: "Description", exact: true }).fill("The latest saved release description.");
  await page.getByRole("button", { name: "Save draft", exact: true }).click();
  await expect(page.getByRole("status").filter({ hasText: "Saved your copy to this browser." })).toBeVisible();

  await page.goto("/studio");
  await expect(resume).toBeHidden();
  await expandStudioRail(page);
  const recent = workspace.getByRole("list", { name: "Recent drafts", exact: true });
  await expect(resume).toBeVisible();
  await expect(resume).toContainText(latest!.title);
  await expect(resume).not.toContainText("Private rehearsal notes");
  await expect(resume.locator("time[datetime]")).toHaveAttribute("datetime", latest!.savedAt);
  await expect(resume.locator("time[datetime]")).toBeVisible();
  await expect(resume.locator("time[datetime]")).not.toBeEmpty();
  await expect(resume.locator("img, svg, canvas, video")).toHaveCount(0);
  await expect(resume).toHaveAttribute("target", "_blank");
  await expect(resume).toHaveAttribute("rel", /noopener/);
  await expect(workspace.locator(`a[href="${latest!.path}"]`)).toHaveCount(1);
  await expect(recent.getByRole("link")).toHaveCount(3);
  expect(await recent.getByRole("link").evaluateAll(links => links.map(link => link.getAttribute("href"))))
    .toEqual(saves.map(draft => draft.path));
  for (const draft of older) {
    await expect(recent.getByRole("link", { name: new RegExp(draft.title) })).toHaveAttribute("href", draft.path);
  }

  const brief = page.getByRole("textbox", { name: "Release prompt", exact: true });
  await brief.fill("A different unsaved brief should stay here.");
  const collapse = page.getByRole("button", { name: "Collapse sidebar", exact: true });
  await collapse.press("Enter");
  await expect(resume).toBeHidden();
  const expand = page.getByRole("button", { name: "Expand sidebar", exact: true });
  await expand.press("Enter");
  await expect(resume).toBeVisible();
  await page.setViewportSize({ width: 390, height: 844 });
  await page.locator("summary").filter({ hasText: /^Workspace$/ }).press("Enter");
  await expect(resume).toBeHidden();
  await page.setViewportSize({ width: 1440, height: 900 });

  await expect(resume).toBeVisible();
  await workspace.getByRole("link", { name: "Saved releases", exact: true }).focus();
  await page.keyboard.press("Tab");
  await expect(resume).toBeFocused();
  const opened = page.waitForEvent("popup");
  await page.keyboard.press("Enter");
  const editor = await opened;
  expect(new URL(editor.url()).pathname).toBe(latest!.path);
  await expect(editor.getByRole("heading", { name: latest!.title, level: 1 })).toBeVisible();
  await expect(editor.getByRole("textbox", { name: "Title", exact: true })).toHaveValue(copy);
  await expect(page).toHaveURL(/\/studio$/);
  await expect(brief).toHaveValue("A different unsaved brief should stay here.");
  await expect(page.getByRole("dialog", { name: "Leave without saving?" })).toHaveCount(0);
});

test("mobile Studio keeps the existing Workspace disclosure, without an extra rail toggle", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/studio");
  await expect(page.getByRole("button", { name: /^(Expand|Collapse) sidebar$/ })).toHaveCount(0);
  const disclosure = page.locator("summary").filter({ hasText: /^Workspace$/ });
  await disclosure.press("Enter");
  const mobileNav = page.getByRole("navigation", { name: "Workspace", exact: true });
  const projects = mobileNav.getByRole("link", { name: "Saved releases", exact: true });
  const mobileMark = mobileNav.getByRole("button", { name: "Guest Studio menu", exact: true }).locator(':scope > span[aria-hidden="true"]');
  await expectProfilePortrait(mobileMark);
  await expect(projects).toBeVisible();
  await expect(projects.locator("[data-lucide]")).toHaveCount(0);
  await expect(projects.locator("svg path")).toHaveAttribute("d", "M3 5.5h4.5l1.7 2H17v8H3z");
  await projects.press("Enter");
  await expect(page).toHaveURL(/\/studio\/projects$/);
  await expect(page.getByRole("heading", { name: "Saved releases", level: 1 })).toHaveClass("sr-only");
});

test("the collapsed desktop rail stays usable at the desktop breakpoint with a short viewport", async ({ page }) => {
  await page.setViewportSize({ width: 896, height: 400 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/studio");
  await expect(page.getByRole("textbox", { name: "Release prompt", exact: true })).toBeEnabled();
  const expand = page.getByRole("button", { name: "Expand sidebar", exact: true });
  await expand.focus();
  await expect(expand).toBeFocused();
  const nav = page.locator("#studio-primary-rail").getByRole("navigation", { name: "Workspace", exact: true });
  const projects = nav.getByRole("link", { name: "Saved releases", exact: true });
  for (const target of [expand, projects, nav.getByRole("button", { name: "Guest Studio menu" })]) {
    const box = (await target.boundingBox())!;
    expect(box.width).toBe(44);
    expect(box.height).toBe(44);
  }
  await page.keyboard.press("Tab");
  await expect(projects).toBeFocused();
  await expect(projects).toBeInViewport();
  const focusStyle = await projects.evaluate(el => {
    const style = getComputedStyle(el);
    return { style: style.outlineStyle, width: parseFloat(style.outlineWidth) };
  });
  expect(focusStyle.style).toBe("solid");
  expect(focusStyle.width).toBeGreaterThanOrEqual(2);
  expect(await nav.evaluate(element => element.scrollWidth <= element.clientWidth)).toBe(true);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(896);
});

test("the collapsed desktop logo reveals the same expand control on hover and keyboard focus", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/studio");
  await expect(page.getByRole("textbox", { name: "Release prompt" })).toBeEditable();
  await expandStudioRail(page);
  const collapse = page.getByRole("button", { name: "Collapse sidebar", exact: true });
  const node = await collapse.elementHandle();
  const box = (await collapse.boundingBox())!;
  await collapse.click();
  const expand = page.getByRole("button", { name: "Expand sidebar", exact: true });
  await expect(expand).toHaveAttribute("aria-expanded", "false");
  expect(await expand.evaluate((button, original) => button === original, node)).toBe(true);
  const collapsedBox = (await expand.boundingBox())!;
  expectWithinPixel(centerX(collapsedBox), 32);
  expectWithinPixel(collapsedBox.y, box.y);
  expect(box.x).toBeGreaterThan(collapsedBox.x);
  const mark = expand.locator('img[src="/landing-tempo/aftercut-icon.svg"]');
  const icon = expand.locator("svg");
  const hint = expand.getByText("Expand sidebar", { exact: true });
  await page.mouse.move(500, 350);
  await expect(mark).toBeVisible();
  expectWithinPixel(centerX((await mark.boundingBox())!), 32);
  await expect(icon).toBeHidden();
  await expect(hint).toBeHidden();
  await expect(page.getByRole("link", { name: "Aftercut Studio home" })).toHaveCount(0);

  await expand.hover();
  await expect(mark).toBeHidden();
  await expect(icon).toBeVisible();
  await expect(icon.locator('[data-lucide="panel-left-open"]')).toBeVisible();
  await expect(hint).toBeVisible();
  await expect(expand.locator("kbd")).toHaveText("Ctrl+Shift+S");
  await expect(expand.locator("kbd")).toBeVisible();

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
  expect(await collapse.boundingBox()).toEqual(box);
});

test("Ctrl+Shift+S toggles the desktop sidebar without taking focus from the editor", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/studio");
  const rail = page.locator('[aria-controls="studio-primary-rail"]');
  const brief = page.getByRole("textbox", { name: "Release prompt" });
  await expect(rail).toHaveAttribute("aria-expanded", "false");
  await expect(rail).toHaveAttribute("aria-keyshortcuts", "Control+Shift+S");
  await rail.focus();
  await rail.press("Control+Shift+s");
  await expect(rail).toHaveAttribute("aria-expanded", "true");
  await expect(rail).toBeFocused();
  await brief.fill("Editing stays private.");
  await brief.press("Control+Shift+s");
  await expect(rail).toHaveAttribute("aria-expanded", "true");
  await expect(brief).toBeFocused();
  await expect(brief).toHaveValue("Editing stays private.");
  await rail.focus();
  await rail.press("Control+Shift+s");
  await expect(rail).toHaveAttribute("aria-expanded", "false");
});

test("a touch-only desktop sidebar shows an explicit expand icon without hovering", async ({ browser, baseURL }) => {
  const context = await browser.newContext({ baseURL: baseURL ?? "http://127.0.0.1:3100",
    hasTouch: true, viewport: { width: 1440, height: 900 }, reducedMotion: "reduce" });
  try {
    const page = await context.newPage();
    await page.goto("/studio");
    await expect(page.getByRole("textbox", { name: "Release prompt" })).toBeEditable();
    expect(await page.evaluate(() => matchMedia("(hover: none)").matches)).toBe(true);
    const expand = page.getByRole("button", { name: "Expand sidebar", exact: true });
    await expect(expand.locator("svg")).toBeVisible();
    await expect(expand.locator("img")).toBeHidden();
    await expand.tap();
    await expect(page.getByRole("button", { name: "Collapse sidebar", exact: true })).toBeVisible();
  } finally {
    await context.close();
  }
});

for (const collapsed of [false, true]) {
  test(`the ${collapsed ? "collapsed" : "expanded"} rail keeps utilities behind the keyboard-accessible account button`, async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.route("**/auth/session-status", route => route.fulfill({ json: { signedIn: false } }));
    await page.goto("/studio");
    if (!collapsed) await expandStudioRail(page);
    const nav = page.getByRole("navigation", { name: "Workspace", exact: true });
    const trigger = nav.getByRole("button", { name: /^(Guest Studio|Aftercut account) menu$/ });
    await expect(trigger).toHaveAttribute("aria-expanded", "false");
    await expect(nav.locator('a[href="/studio/account"], a[href="/studio/generate"]')).toHaveCount(0);
    await expect(nav.getByRole("link", { name: "Settings", exact: true })).toBeHidden();
    await trigger.focus();
    await trigger.press("Enter");
    await expect(trigger).toHaveAttribute("aria-expanded", "true");
    const settings = nav.getByRole("link", { name: "Settings", exact: true });
    await expect(settings).toBeVisible();
    await expect(settings).toHaveAttribute("href", "/settings");
    await expect(settings).not.toHaveAttribute("target", "_blank");
    for (const [name, href] of [["Help and docs", "/docs"], ["Sign in", "/login"]] as const) {
      const link = nav.getByRole("link", { name: name + " (opens in a new tab)", exact: true });
      await expect(link).toBeVisible();
      await expect(link).toHaveAttribute("href", href);
      await expect(link).toHaveAttribute("target", "_blank");
      await expect(link).toHaveAttribute("rel", /noopener/);
    }
    const panelId = (await trigger.getAttribute("aria-controls"))!;
    const panel = await page.locator(`[id="${panelId}"]`).boundingBox();
    const opener = (await trigger.boundingBox())!;
    expect(panel).not.toBeNull();
    if (collapsed) {
      expectWithinPixel(panel!.x, 68);
      expectWithinPixel(panel!.y + panel!.height, opener.y + opener.height);
    } else {
      expectWithinPixel(panel!.x, opener.x);
      expect(panel!.y + panel!.height).toBeLessThanOrEqual(opener.y);
    }
    await page.keyboard.press("Tab");
    await expect(settings).toBeFocused();
    await page.keyboard.press("Escape");
    await expect(trigger).toHaveAttribute("aria-expanded", "false");
    await expect(trigger).toBeFocused();
    await trigger.click();
    await page.getByRole("heading", { level: 1 }).click();
    await expect(trigger).toHaveAttribute("aria-expanded", "false");
  });
}

test("the profile has a local Material avatar with a visible forced-colors silhouette", async ({ page, baseURL }) => {
  await page.setViewportSize({ width: 896, height: 430 });
  await page.emulateMedia({ forcedColors: "active", reducedMotion: "reduce" });
  const origin = new URL(baseURL ?? "http://127.0.0.1:3100").origin;
  const unexpected: string[] = [];
  page.on("request", request => {
    const url = new URL(request.url());
    if (/\b(avatar|profile)\b/i.test(url.pathname) ||
      (request.resourceType() === "image" && url.origin !== origin && !["data:", "blob:"].includes(url.protocol))) {
      unexpected.push(url.href);
    }
  });
  await page.route("**/auth/session-status", route => route.fulfill({ json: { signedIn: false } }));
  const session = page.waitForRequest(request => new URL(request.url()).pathname === "/auth/session-status");
  await page.goto("/studio");
  await session;
  await expect(page.getByRole("button", { name: "Expand sidebar", exact: true })).toBeVisible();
  const avatar = page.getByRole("button", { name: "Guest Studio menu", exact: true });
  await expectProfilePortrait(avatar.locator(':scope > span[aria-hidden="true"]'));
  const target = (await avatar.boundingBox())!;
  expect(target.width).toBe(44);
  expect(target.height).toBe(44);
  await avatar.press("Enter");
  await expect(page.getByRole("link", { name: "Sign in (opens in a new tab)", exact: true })).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(avatar).toBeFocused();
  expect(unexpected).toEqual([]);
});

test("an account member can sign out from the profile without a guest sign-in item", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.route("**/auth/session-status", route => route.fulfill({ json: { signedIn: true } }));
  let signOutRequests = 0;
  await page.route("**/auth/signout", route => {
    signOutRequests += 1;
    return route.fulfill({ status: 204 });
  });
  await page.goto("/studio");
  const nav = page.getByRole("navigation", { name: "Workspace", exact: true });
  await nav.getByRole("button", { name: /^(Guest Studio|Aftercut account) menu$/ }).click();
  const signOut = nav.getByRole("button", { name: "Sign out", exact: true });
  await expect(signOut).toBeVisible();
  const accountMark = nav.getByRole("button", { name: "Aftercut account menu", exact: true }).locator(':scope > span[aria-hidden="true"]');
  await expect(accountMark.locator("svg")).toBeVisible();
  await expect(accountMark).toHaveText("");
  await expect(nav.getByRole("link", { name: "Profile", exact: true })).toBeVisible();
  await expect(nav.getByRole("link", { name: /^Sign in/ })).toHaveCount(0);
  const brief = page.getByRole("textbox", { name: "Release prompt", exact: true });
  await brief.fill("Do not lose this unsaved brief.");
  await nav.getByRole("button", { name: /^(Guest Studio|Aftercut account) menu$/ }).click();
  const canceled = page.waitForEvent("dialog").then(async dialog => {
    const confirmation = { type: dialog.type(), message: dialog.message() };
    await dialog.dismiss();
    return confirmation;
  });
  await signOut.click();
  expect(await canceled).toMatchObject({ type: "confirm", message: expect.stringMatching(/unsaved/i) });
  await expect(brief).toHaveValue("Do not lose this unsaved brief.");
  expect(signOutRequests).toBe(0);
  page.on("dialog", dialog => dialog.accept());
  const request = page.waitForRequest(req => req.method() === "POST" && new URL(req.url()).pathname === "/auth/signout");
  await signOut.click();
  await request;
});

test("a restricted Google account can open Settings or sign out without a gated Profile link", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.route("**/auth/session-status", route => route.fulfill({ json: { signedIn: true, access: "studio" } }));
  await page.route("**/auth/signout", route => route.fulfill({ status: 204 }));
  await page.goto("/studio");
  const nav = page.getByRole("navigation", { name: "Workspace", exact: true });
  await nav.getByRole("button", { name: /^(Guest Studio|Aftercut account) menu$/ }).click();
  await expect(nav.getByRole("button", { name: "Aftercut account menu", exact: true })).toHaveAttribute("aria-expanded", "true");
  await expect(nav.getByRole("link", { name: "Settings", exact: true })).toBeVisible();
  await expect(nav.getByRole("link", { name: "Profile", exact: true })).toHaveCount(0);
  await expect(nav.getByRole("link", { name: /^Sign in/ })).toHaveCount(0);
  page.once("dialog", dialog => dialog.accept());
  const request = page.waitForRequest(req => req.method() === "POST" && new URL(req.url()).pathname === "/auth/signout");
  await nav.getByRole("button", { name: "Sign out", exact: true }).click();
  await request;
});

test("on a phone the avatar opens and closes the account actions by touch", async ({ browser, baseURL }) => {
  const context = await browser.newContext({ baseURL: baseURL ?? "http://127.0.0.1:3100", viewport: { width: 390, height: 844 }, hasTouch: true });
  try {
    const page = await context.newPage();
    await page.goto("/studio");
    const workspace = page.locator("summary").filter({ hasText: /^Workspace$/ });
    await workspace.tap();
    const nav = page.getByRole("navigation", { name: "Workspace", exact: true });
    const avatar = nav.getByRole("button", { name: /^(Guest Studio|Aftercut account) menu$/ });
    await avatar.tap();
    const help = nav.getByRole("link", { name: /^Help and docs/ });
    await expect(help).toBeInViewport();
    await avatar.tap();
    await expect(help).toBeHidden();
    await expect(nav.getByRole("link", { name: "Saved releases", exact: true })).toBeVisible();
  } finally {
    await context.close();
  }
});
