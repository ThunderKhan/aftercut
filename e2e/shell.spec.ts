import { expect, test } from "@playwright/test";

for (const [name, width, height] of [["phone", 375, 812], ["desktop", 1440, 900]] as const) {
  test(name + ": aftercut keeps the Tempo landing controls local and accessible", async ({ page, baseURL }, testInfo) => {
    await page.setViewportSize({ width, height });
    const reduced = name === "phone";
    await page.emulateMedia({ reducedMotion: reduced ? "reduce" : "no-preference" });
    const errors: string[] = [];
    const external: string[] = [];
    const apiRequests: string[] = [];
    const retiredFontRequests: string[] = [];
    const origin = new URL(baseURL ?? "http://127.0.0.1:3100").origin;
    page.on("request", request => {
      const url = new URL(request.url());
      if (["http:", "https:"].includes(url.protocol) && url.origin !== origin) external.push(url.origin);
      if (url.origin === origin && url.pathname.startsWith("/api/")) apiRequests.push(url.pathname);
      if (url.origin === origin && url.pathname.startsWith("/landing/tempo-fonts/")) retiredFontRequests.push(url.pathname);
    });
    page.on("pageerror", error => errors.push(error.message));
    expect((await page.goto("/"))?.status()).toBe(200);
    await expect(page).toHaveTitle(/Aftercut/);
    const icon = page.locator('head link[rel="icon"][type="image/svg+xml"]');
    await expect(icon).toHaveAttribute("href", "/landing-tempo/aftercut-icon.svg");
    expect((await page.request.get("/landing-tempo/aftercut-icon.svg")).ok()).toBe(true);

    const landing = page.locator(".tempo-landing");
    await expect(landing).toHaveCSS("background-color", "rgb(246, 245, 244)");
    await expect(landing).toHaveCSS("font-family", /Inter Variable/);
    const main = page.getByRole("main");
    await expect(main.getByRole("heading", { level: 1 })).toHaveText("Cut to release.");
    const skip = page.getByRole("link", { name: "Skip to content" });
    await page.keyboard.press("Tab");
    await expect(skip).toBeFocused();
    await page.keyboard.press("Enter");
    await expect(page.locator("#content")).toBeFocused();

    const header = page.getByRole("banner");
    const resources = header.getByRole("button", { name: "Resources", exact: true });
    await resources.press("ArrowDown");
    const nav = header.getByRole("navigation", { name: "Main", exact: true });
    const guide = nav.getByRole("link", { name: "Studio guide", exact: true });
    await expect(guide).toBeFocused();
    await expect(nav.getByRole("link", { name: "Log in", exact: true })).toHaveAttribute("href", "/login");
    await guide.press("Escape");
    await expect(resources).toBeFocused();
    await expect(resources).toHaveAttribute("aria-expanded", "false");

    const hero = main.locator(".hero");
    const primary = hero.getByRole("link", { name: "Open Studio", exact: true });
    await expect(primary).toHaveCSS("background-color", "rgb(180, 60, 0)");
    await expect(primary).toHaveCSS("color", "rgb(255, 255, 255)");
    const platform = hero.getByRole("button", { name: "YouTube", exact: true });
    await page.locator("#content").focus();
    await page.keyboard.press("Tab");
    await expect(platform).toBeFocused();
    const detail = hero.getByRole("tooltip");
    await expect(detail).toHaveText("AI generation requires a configured provider. Guest drafts never call AI. Aftercut prepares the copy, not the upload.");
    await page.keyboard.press("Escape");
    await expect(platform).toBeFocused();
    await expect(detail).toBeHidden();

    const carousel = hero.getByRole("region", { name: "Release studies" });
    const slot = carousel.locator('[data-slot="0"]');
    const center = slot.locator("video");
    await expect(center).toHaveAttribute("src", "/landing-tempo/media/velocity.mp4");
    const choice = hero.getByRole("button", { name: /^Select /, pressed: true });
    await expect(choice).toHaveCount(1);
    await hero.getByRole("button", { name: "Next study", exact: true }).press("Enter");
    await expect(center).toHaveAttribute("src", "/landing-tempo/media/wave.mp4");
    await hero.getByRole("button", { name: "Previous study", exact: true }).press("Enter");
    await expect(center).toHaveAttribute("src", "/landing-tempo/media/velocity.mp4");
    if (reduced) await expect(page.getByRole("button", { name: "Resume page motion" })).toBeVisible();

    const openReel = hero.getByRole("button", { name: "Watch release reel", exact: true });
    await openReel.press("Enter");
    const reel = page.getByRole("dialog", { name: "Release reel", exact: true });
    await expect(reel).toBeVisible();
    await expect(reel.locator("video")).toHaveAttribute("src", "/landing-tempo/media/reel.mp4");
    await expect(reel.getByRole("button", { name: "Close reel", exact: true })).toBeFocused();
    await page.keyboard.press("Escape");
    await expect(reel).toHaveCount(0);
    await expect(openReel).toBeFocused();

    await expect(main.locator("#guest-preview")).toHaveCount(1);
    const board = main.locator("#canvas");
    await expect(board.getByText("01 / Guest Studio preview", { exact: true })).toBeVisible();
    const sample = board.getByRole("region", { name: "Guest Studio preview, fictional release, no draft is saved", exact: true });
    await expect(sample).toHaveCount(1);
    const prepared = sample.getByRole("textbox", { name: "Prepared fictional release brief", exact: true });
    await expect(prepared).toHaveAttribute("readonly", "");
    await expect(prepared).toHaveValue(/Blue Hour/);
    if (reduced) {
      await sample.getByRole("button", { name: "See title options", exact: true }).press("Enter");
      await expect(sample.getByRole("button", { name: /^Select prepared title option:/ })).toHaveCount(3);
      await sample.getByRole("button", { name: "Reset preview", exact: true }).press("Enter");
      await expect(prepared).toHaveValue(/Blue Hour/);
    }
    await expect(main.locator("#storyboard")).toBeVisible();
    await expect(main.locator("#release-studies").locator("article")).toHaveCount(3);
    const footer = page.getByRole("contentinfo");
    await expect(footer.getByRole("heading", { name: "Ready to release?", level: 2, exact: true })).toBeVisible();
    const finish = footer.getByRole("link", { name: "Open Studio", exact: true });
    await expect(finish).toHaveCount(1);
    await expect(finish).toHaveAttribute("href", "/studio/new");
    await expect(main.getByRole("link", { name: "Open Studio", exact: true })).toHaveCount(1);
    const footerNav = footer.getByRole("navigation", { name: "Footer", exact: true });
    await expect(footerNav.getByRole("link")).toHaveCount(4);
    for (const [label, href] of [
      ["Guest preview", "/#guest-preview"],
      ["Docs", "/docs"],
      ["Privacy", "/docs#privacy"],
      ["Log in", "/login"],
    ] as const) {
      await expect(footerNav.getByRole("link", { name: label, exact: true })).toHaveAttribute("href", href);
    }
    const wordmark = footer.locator(".landing-footer-display");
    await expect(wordmark).toHaveText("Aftercut.");
    await expect(wordmark).toHaveAttribute("aria-hidden", "true");
    await expect(page.locator('a[href="/demo"]')).toHaveCount(0);
    expect(apiRequests).toEqual([]);
    expect(retiredFontRequests).toEqual([]);
    expect(external).toEqual([]);
    expect(errors).toEqual([]);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width);
    await page.screenshot({ path: testInfo.outputPath(name + ".png"), fullPage: true, animations: "disabled" });

    const studio = hero.getByRole("link", { name: "Open Studio", exact: true });
    await expect(studio).toHaveAttribute("href", "/studio/new");
    await studio.press("Enter");
    await expect(page).toHaveURL(/\/studio\/new$/);
    await expect(page.getByRole("textbox", { name: "Release topic" })).toBeVisible();
  });
}

test("the retired standalone sample route is not a draft-creation redirect", async ({ page }) => {
  expect((await page.goto("/demo"))?.status()).toBe(404);
  await expect(page).toHaveURL(/\/demo$/);
  await expect(page.getByRole("textbox", { name: "Release topic" })).toHaveCount(0);
});
