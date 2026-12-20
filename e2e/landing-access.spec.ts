import { expect, test, type Page } from "@playwright/test";

async function waitForMotion(page: Page) {
  await expect(page.locator(".tempo-landing")).toHaveAttribute("data-paused", "false");
}

async function expectDissolved(page: Page, route: "/login" | "/signup") {
  await expect(page).toHaveURL(new RegExp(route + "$"));
  await expect(page.locator("html")).toHaveAttribute("data-landing-cut", route + ":dissolve");
  await expect(page.locator(".tempo-landing")).toHaveCount(0);
}

test.beforeEach(async ({ context }) => {
  await context.addInitScript(() => {
    if (typeof document.startViewTransition === "function") {
      const start = document.startViewTransition.bind(document);
      document.startViewTransition = (...args) => {
        const root = document.documentElement;
        root.dataset.landingTransitionStarts = String(Number(root.dataset.landingTransitionStarts ?? 0) + 1);
        return start(...args);
      };
    }
    window.addEventListener("animationstart", event => {
      if (event.animationName !== "aftercut-landing-dissolve" ||
          event.pseudoElement !== "::view-transition-new(root)") return;
      const fade = document.getAnimations().find(item =>
        item instanceof CSSAnimation && item.animationName === event.animationName);
      const duration = Number(fade?.effect?.getComputedTiming().endTime);
      if (!fade || !Number.isFinite(duration) || duration <= 0) return;
      const root = document.documentElement;
      const oldView = () => getComputedStyle(root, "::view-transition-old(root)");
      const newView = () => getComputedStyle(root, "::view-transition-new(root)");
      fade.pause();
      fade.currentTime = 0;
      const oldStill = oldView().opacity === "1" && oldView().transform === "none" &&
        oldView().zIndex === "0";
      const startsTransparent = newView().opacity === "0";
      fade.currentTime = duration / 2;
      const pausedOpacity = Number(newView().opacity);
      const isCrossfade = duration === 240 && oldStill && startsTransparent &&
        Math.abs(pausedOpacity - .5) < .05 && newView().transform === "none" && newView().zIndex === "1";
      root.dataset.landingCut = location.pathname + (isCrossfade ? ":dissolve" : ":unexpected");
      fade.finish();
    });
  });
});

test("desktop landing login dissolves and Back does not replay", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 720 });
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.goto("/");
  await waitForMotion(page);
  await expect(page.getByRole("banner").getByRole("link", { name: "Sign up", exact: true })).toHaveCount(0);
  await page.locator(".landing-nav-login").press("Enter");
  await expectDissolved(page, "/login");
  await expect(page.getByRole("heading", { name: "Sign in to Aftercut" })).toBeVisible();
  await page.goBack();
  await expect(page).toHaveURL(/\/$/);
  await expect(page.locator(".tempo-landing")).toBeVisible();
  await expect(page.locator("html")).toHaveAttribute("data-landing-transition-starts", "1");
});

test("mobile-menu login dissolves", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.goto("/");
  await waitForMotion(page);
  await page.getByRole("button", { name: "Open menu" }).click();
  await page.getByRole("navigation", { name: "Main" }).getByRole("link", { name: "Log in" }).click();
  await expectDissolved(page, "/login");
  await expect(page.getByRole("heading", { name: "Sign in to Aftercut" })).toBeInViewport();
});

for (const link of [
  { name: "Sign up", route: "/signup" },
  { name: "Log in", route: "/login" },
] as const) {
  test(`landing footer ${link.name} dissolves from the scrolled page`, async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 720 });
    await page.emulateMedia({ reducedMotion: "no-preference" });
    await page.goto("/");
    await waitForMotion(page);
    await page.locator(".landing-footer").getByRole("link", { name: link.name }).click();
    await expectDissolved(page, link.route);
    await expect(page.getByRole("heading", { level: 1 })).toBeInViewport();
  });
}

for (const fallback of ["reduced motion", "site Pause Motion", "edited preview", "unsupported browser"] as const) {
  test(`landing links stay native with ${fallback}`, async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 720 });
    await page.emulateMedia({ reducedMotion: fallback === "reduced motion" ? "reduce" : "no-preference" });
    if (fallback === "unsupported browser") {
      await page.addInitScript(() => {
        Object.defineProperty(document, "startViewTransition", { value: undefined });
      });
    }
    await page.goto("/");
    if (fallback !== "reduced motion") await waitForMotion(page);
    if (fallback === "site Pause Motion") {
      await page.getByRole("button", { name: "Pause page motion" }).click();
      await expect(page.locator(".tempo-landing")).toHaveAttribute("data-paused", "true");
    } else if (fallback === "edited preview") {
      await page.getByRole("textbox", { name: /Release topic/ }).fill("Private preview text");
      await expect(page.locator("[data-private-preview]")).toHaveCount(1);
    }
    await page.locator(".landing-nav-login").click();
    await expect(page).toHaveURL(/\/login$/);
    await expect(page.getByRole("heading", { name: "Sign in to Aftercut" })).toBeVisible();
    await expect(page.locator("html")).not.toHaveAttribute("data-landing-transition-starts", /./);
  });
}

test("modified auth click and Open Studio do not start a landing transition", async ({ page, context }) => {
  await page.setViewportSize({ width: 1280, height: 720 });
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.goto("/");
  await waitForMotion(page);
  const newTab = context.waitForEvent("page");
  await page.locator(".landing-nav-login").click({ modifiers: ["ControlOrMeta"] });
  const loginTab = await newTab;
  await expect(loginTab).toHaveURL(/\/login$/);
  await expect(loginTab.locator("html")).not.toHaveAttribute("data-landing-transition-starts", /./);
  await loginTab.close();
  await expect(page).toHaveURL(/\/$/);
  await page.locator(".top-actions").getByRole("link", { name: "Open Studio" }).click();
  await expect(page).toHaveURL(/\/studio$/);
  await expect(page.locator("html")).not.toHaveAttribute("data-landing-transition-starts", /./);
});

test("narrow enlarged-text landing keeps preview and Studio reachable by keyboard", async ({ page, baseURL }) => {
  if (!baseURL) throw new Error("A local Playwright baseURL is required.");
  const origin = new URL(baseURL).origin;
  const external: string[] = [];
  await page.route("**/*", request => {
    const url = new URL(request.request().url());
    if (url.origin === origin) return request.continue();
    external.push(url.origin + url.pathname);
    return request.abort();
  });
  await page.setViewportSize({ width: 320, height: 610 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  await page.addStyleTag({ content: "html { font-size: 200% !important; }" });

  const banner = page.getByRole("banner");
  const toggle = banner.getByRole("button", { name: /^(Open|Close) menu$/ });
  const menu = banner.getByRole("navigation", { name: "Main" });
  const studio = banner.getByRole("link", { name: "Open Studio", exact: true });
  await expect(toggle).toBeInViewport();
  await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth)).toBe(320);
  await toggle.focus();
  await page.keyboard.press("Enter");
  await expect(toggle).toHaveAttribute("aria-expanded", "true");
  await page.keyboard.press("Tab");
  await expect(menu.getByRole("link", { name: "How it works" })).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(toggle).toBeFocused();
  await expect(toggle).toHaveAttribute("aria-expanded", "false");

  await page.keyboard.press("Enter");
  for (const label of ["How it works", "Docs", "Log in"]) {
    await page.keyboard.press("Tab");
    await expect(menu.getByRole("link", { name: label })).toBeFocused();
  }
  await page.keyboard.press("Tab");
  await expect(studio).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(toggle).toHaveAttribute("aria-expanded", "false");
  await expect(studio).not.toBeFocused();

  await toggle.focus();
  await page.keyboard.press("Enter");
  await page.keyboard.press("Tab");
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/\/#guest-preview$/);
  await expect(page.locator("#guest-preview")).toBeFocused();
  await expect(page.locator("#guest-preview")).toBeInViewport();
  await expect(toggle).toHaveAttribute("aria-expanded", "false");

  await studio.focus();
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/\/studio$/);
  expect(external).toEqual([]);
});
