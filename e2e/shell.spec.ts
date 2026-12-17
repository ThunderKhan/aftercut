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
    const nav = header.getByRole("navigation", { name: "Main", exact: true });
    await expect(nav.getByRole("link", { name: "How it works", exact: true })).toHaveAttribute("href", /#guest-preview$/);
    await expect(nav.getByRole("link", { name: "Docs", exact: true })).toHaveAttribute("href", "/docs");
    await expect(nav.getByRole("button")).toHaveCount(0);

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

    const walkthrough = hero.getByRole("link", { name: "See how it works", exact: true });
    await expect(walkthrough).toHaveAttribute("href", "#guest-preview");
    const carousel = hero.getByRole("region", { name: "Release studies" });
    await expect(carousel.getByRole("button")).toHaveCount(0);
    if (reduced) {
      await expect(page.getByRole("button", { name: "Resume page motion" })).toBeVisible();
      await expect(carousel.locator("li")).toHaveCount(5);
      await expect(carousel.locator("video")).toHaveCount(0);
    } else {
      const movie = carousel.locator("video");
      await expect(movie).toHaveAttribute("src", "/landing-tempo/media/reel.mp4");
      await expect(movie).toHaveAttribute("loop", "");
      await expect(movie).toHaveJSProperty("muted", true);
      await expect(movie).toHaveJSProperty("controls", false);
    }

    await expect(main.locator("#guest-preview")).toHaveCount(1);
    const sample = main.locator("#canvas");
    await expect(sample.getByRole("textbox", { name: "Release topic", exact: true })).toBeVisible();
    await sample.getByRole("button", { name: "Add sample reference", exact: true }).press("Enter");
    const reference = sample.getByRole("img", { name: "Three contact prints of a city at dusk on an editor’s worktable", exact: true });
    await expect(reference).toHaveAttribute("src", "/landing/proof/paper-edit.webp");
    await sample.getByRole("button", { name: "Remove sample reference", exact: true }).press("Enter");
    await expect(reference).toHaveCount(0);
    await sample.getByRole("button", { name: "Edit prepared copy", exact: true }).press("Enter");
    const title = sample.getByRole("textbox", { name: "Release title", exact: true });
    await expect(title).toBeVisible();
    await title.fill("Blue Hour: a revised title");
    await sample.getByRole("button", { name: "Review copy", exact: true }).press("Enter");
    await expect(sample.getByText("Blue Hour: a revised title", { exact: true })).toBeVisible();
    await expect(main.locator("#storyboard, #release-studies")).toHaveCount(0);
    await expect(main.getByRole("heading", { name: "What you take with you", level: 2 })).toBeVisible();
    const faq = main.locator("#faq");
    await expect(faq.getByRole("heading", { name: "Frequently asked questions", level: 2 })).toBeVisible();
    await expect(faq.locator("details")).toHaveCount(5);
    const question = faq.locator("summary").first();
    await question.press("Enter");
    await expect(faq.locator("details").first()).toHaveAttribute("open", "");
    await expect(question).toBeFocused();
    await question.press("Enter");
    await expect(faq.locator("details[open]")).toHaveCount(0);

    const footer = page.getByRole("contentinfo");
    await expect(footer.getByRole("heading", { name: "Ready to release?", level: 2, exact: true })).toBeVisible();
    const finish = footer.getByRole("link", { name: "Sign up", exact: true });
    await expect(finish).toHaveCount(1);
    await expect(finish).toHaveAttribute("href", "/signup");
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

test("sign up tells visitors when registration is unavailable", async ({ page }) => {
  expect((await page.goto("/signup"))?.status()).toBe(200);
  await expect(page.getByRole("heading", { name: "Create an Aftercut account", level: 1 })).toBeVisible();
  await expect(page.getByText(/New account registration isn’t available in this preview/)).toBeVisible();
  await expect(page.getByRole("link", { name: "Start a guest draft", exact: true })).toHaveAttribute("href", "/studio/new");
  await expect(page.getByRole("link", { name: "Log in", exact: true })).toHaveAttribute("href", "/login");
  await expect(page.locator("form")).toHaveCount(0);
});
