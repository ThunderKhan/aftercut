import { expect, test } from "@playwright/test";

for (const [name, width, height] of [["phone", 375, 812], ["desktop", 1440, 900]] as const) {
  test(`${name}: the public release landing opens without credentials and works by keyboard`, async ({ page, baseURL }, testInfo) => {
    const reduced = name === "phone";
    await page.setViewportSize({ width, height });
    await page.emulateMedia({ reducedMotion: reduced ? "reduce" : "no-preference" });
    const errors: string[] = [];
    const external: string[] = [];
    const origin = new URL(baseURL ?? "http://127.0.0.1:3100").origin;
    page.on("request", request => {
      const url = new URL(request.url());
      if (["http:", "https:"].includes(url.protocol) && url.origin !== origin) external.push(url.origin);
    });
    page.on("pageerror", error => errors.push(error.message));
    const response = await page.goto("/");

    expect(response?.status()).toBe(200);
    await expect(page).toHaveTitle(/Aftercut/);
    const landing = page.locator(".tempo-landing");
    const hero = page.locator(".hero");
    const title = page.getByRole("heading", { level: 1 });
    await expect(title).toHaveText("Ready for release.");
    await expect(title).toBeVisible();
    const words = title.locator("span");
    // CSS retains completed entrance animations, so verify effective timing rather than total Animation objects.
    const entranceSeconds = await words.first().evaluate(word => parseFloat(getComputedStyle(word).animationDuration));
    if (reduced) expect(entranceSeconds).toBeLessThan(.002);
    else expect(entranceSeconds).toBeCloseTo(.8, 2);
    await expect(landing).toHaveAttribute("data-paused", reduced ? "true" : "false");

    const skip = page.getByRole("link", { name: "Skip to content" });
    const header = page.getByRole("banner");
    const brand = header.getByRole("link", { name: "Aftercut home" });
    const workflow = header.getByRole("button", { name: "Workflow" });
    await page.keyboard.press("Tab");
    await expect(skip).toBeFocused();
    await expect(skip).toHaveCSS("outline-style", "solid");
    await page.keyboard.press("Enter");
    await expect(page.locator("#content")).toBeFocused();

    await brand.focus();
    await page.keyboard.press("Tab");
    await expect(workflow).toBeFocused();
    await expect(workflow).toHaveCSS("outline-style", "solid");
    await page.keyboard.press("Enter");
    await expect(workflow).toHaveAttribute("aria-expanded", "true");
    await page.keyboard.press("Tab");
    await expect(header.getByRole("link", { name: "Release brief" })).toBeFocused();
    await page.keyboard.press("ArrowDown");
    await expect(header.getByRole("link", { name: "Title strategies" })).toBeFocused();
    await page.keyboard.press("Escape");
    await expect(workflow).toHaveAttribute("aria-expanded", "false");
    await expect(workflow).toBeFocused();

    const featured = hero.getByRole("region", { name: "Featured films" });
    const first = featured.locator('video[aria-label="Trail Study silent motion study"]');
    const firstDot = hero.getByRole("button", { name: "Select Trail Study" });
    await expect(first).toBeVisible();
    await expect(first).toHaveJSProperty("muted", true);
    if (reduced) await expect(first).toHaveJSProperty("paused", true);
    await expect(firstDot).toHaveAttribute("aria-pressed", "true");
    await hero.getByRole("button", { name: "Next film" }).press("Enter");
    await expect(hero.getByRole("button", { name: "Select Signal Check" })).toHaveAttribute("aria-pressed", "true");
    await hero.getByRole("button", { name: "Previous film" }).press("Space");
    await expect(firstDot).toHaveAttribute("aria-pressed", "true");

    const openReel = hero.getByRole("button", { name: "Watch sample reel" });
    await openReel.press("Enter");
    const reel = page.getByRole("dialog");
    await expect(reel).toBeVisible();
    await expect(reel.getByRole("button", { name: "Close film" })).toBeFocused();
    await expect(reel.locator("video")).toHaveAttribute("aria-label", "Aftercut sample reel silent motion study");
    await page.keyboard.press("Escape");
    await expect(reel).not.toBeVisible();
    await expect(openReel).toBeFocused();

    const motion = page.getByRole("button", { name: reduced ? "Resume page motion" : "Pause page motion" });
    await motion.press("Enter");
    await expect(landing).toHaveAttribute("data-paused", reduced ? "false" : "true");
    await page.getByRole("button", { name: reduced ? "Pause page motion" : "Resume page motion" }).press("Enter");
    await expect(landing).toHaveAttribute("data-paused", reduced ? "true" : "false");

    const footer = page.getByRole("contentinfo");
    const source = footer.getByRole("link", { name: "Read the source" });
    await expect(source).toHaveAttribute("href", "https://github.com/ThunderKhan/aftercut");
    await source.focus();
    await expect(source).toBeFocused();
    await expect(source).toHaveCSS("outline-style", "solid");
    const footerBottomGap = await footer.evaluate(el =>
      document.documentElement.scrollHeight - (el.getBoundingClientRect().bottom + scrollY),
    );
    expect(Math.abs(footerBottomGap)).toBeLessThanOrEqual(2);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width);

    await page.screenshot({ path: testInfo.outputPath(`${name}.png`), fullPage: true, animations: "disabled" });
    await hero.getByRole("link", { name: "Start a release" }).press("Enter");
    await expect(page).toHaveURL(/\/studio\/new$/);
    await expect(page.getByRole("textbox", { name: "Release topic" })).toBeVisible();
    await expect(landing).toHaveCount(0);
    await expect(page.locator(".studio-entry")).toHaveCSS("font-family", /Inter Variable/);
    expect(external).toEqual([]);
    expect(errors).toEqual([]);
  });
}
