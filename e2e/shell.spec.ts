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
    await expect(main.getByRole("heading", { level: 1 })).toHaveText("From brief to release.");
    const skip = page.getByRole("link", { name: "Skip to content" });
    await page.keyboard.press("Tab");
    await expect(skip).toBeFocused();
    await page.keyboard.press("Enter");
    await expect(page.locator("#content")).toBeFocused();

    const header = page.getByRole("banner");
    if (reduced) await header.getByRole("button", { name: "Open menu" }).click();
    const nav = header.getByRole("navigation", { name: "Main", exact: true });
    await expect(nav.getByRole("link", { name: "How it works", exact: true })).toHaveAttribute("href", /#guest-preview$/);
    await expect(nav.getByRole("link", { name: "Docs", exact: true })).toHaveAttribute("href", "/docs");
    await expect(nav.getByRole("button")).toHaveCount(0);

    if (reduced) {
      await page.keyboard.press("Escape");
      await expect(header.getByRole("button", { name: "Open menu" })).toBeFocused();
      await expect(nav).toBeHidden();
    }
    const hero = main.locator(".hero");
    const primary = hero.getByRole("link", { name: "Open Studio", exact: true });
    await expect(primary).toHaveCSS("background-color", "rgb(180, 60, 0)");
    await expect(primary).toHaveCSS("color", "rgb(255, 255, 255)");
    const platform = hero.getByRole("button", { name: "YouTube", exact: true });
    const logo = platform.locator("img");
    await expect(logo).toHaveAttribute("src", "/landing-tempo/youtube-logo.svg");
    await expect(logo).toHaveAttribute("alt", "YouTube");
    await expect(logo).toHaveJSProperty("naturalWidth", 818);
    await expect(logo).toHaveJSProperty("naturalHeight", 275);
    await page.locator("#content").focus();
    await page.keyboard.press("Tab");
    await expect(platform).toBeFocused();
    const detail = hero.getByRole("tooltip");
    await expect(detail).toHaveText("Aftercut prepares the words. You upload the video and publish it yourself.");
    await expect(platform).toHaveCSS("transform", "none");
    await page.keyboard.press("Escape");
    await expect(platform).toBeFocused();
    await expect(detail).toBeHidden();
    await platform.hover();
    await expect(detail).toBeVisible();
    await platform.click();
    await expect(platform).toHaveAttribute("aria-expanded", "true");
    await platform.click();
    await expect(detail).toBeHidden();

    const walkthrough = hero.getByRole("link", { name: "See how it works", exact: true });
    await expect(walkthrough).toHaveAttribute("href", "#guest-preview");
    const carousel = hero.getByRole("region", { name: "Release studies" });
    await expect(carousel.locator("li")).toHaveCount(5);
    await expect(carousel.locator("video[controls], .paging, .player-bar")).toHaveCount(0);
    if (reduced) {
      await expect(carousel.locator("video")).toHaveCount(0);
    } else {
      const movie = carousel.locator("video");
      await expect(movie).toHaveAttribute("src", /\/landing-tempo\/media\/(velocity|form|wave|pulse|peak)\.mp4$/);
      await expect(movie).toHaveAttribute("loop", "");
      await expect(movie).toHaveJSProperty("muted", true);
      await expect(movie).toHaveJSProperty("controls", false);
      await carousel.getByRole("button", { name: "Pause page motion" }).click();
      await expect(movie).toHaveCount(0);
      await carousel.getByRole("button", { name: "Resume page motion" }).click();
    }
    await carousel.focus();
    const before = await carousel.locator('[aria-pressed="true"]').getAttribute("aria-label");
    await page.keyboard.press("ArrowRight");
    await expect(carousel.locator('[aria-pressed="true"]')).not.toHaveAttribute("aria-label", before!);

    const sample = main.locator("#guest-preview");
    await expect(sample).toHaveCount(1);
    await expect(sample.getByRole("button", { name: "Play walkthrough" })).toHaveCount(0);
    await walkthrough.press("Enter");
    await expect(sample.getByRole("heading", { name: "Step 1 of 4 · Brief" })).toBeVisible();
    const topic = sample.getByRole("textbox", { name: "Release topic", exact: true });
    const pause = sample.getByRole("button", { name: "Pause walkthrough" });
    const remove = sample.getByRole("button", { name: "Remove sample reference", exact: true });
    if (reduced) {
      await expect(pause).toHaveCount(0);
      await expect(topic).toHaveValue(/Blue Hour/);
    } else {
      // Merely arriving starts the sample. No click in the workspace is needed.
      await expect(remove).toBeVisible();
      await expect(topic).toHaveValue(/^Blue/);
      await pause.click();
      await expect(sample.getByRole("button", { name: "Resume walkthrough" })).toBeVisible();
      await remove.press("Enter");
    }
    await topic.fill("A different song");
    await expect(sample.getByRole("button", { name: /walkthrough/i })).toHaveCount(0);
    await sample.getByRole("radio", { name: "Song", exact: true }).press("Space");
    await sample.getByLabel("Preview model").selectOption("Claude");
    await sample.getByRole("button", { name: "Add sample reference", exact: true }).press("Enter");
    await expect(sample.locator('button[data-added="true"] img')).toHaveAttribute("src", "/landing/proof/blue-hour.webp");
    await sample.getByRole("button", { name: "Remove sample reference", exact: true }).press("Enter");
    await expect(sample.locator('button[data-added="true"]')).toHaveCount(0);
    await sample.getByRole("button", { name: "See sample titles" }).press("Enter");
    await expect(sample.getByRole("radio")).toHaveCount(5);
    await sample.getByRole("radio", { name: "The Last Ferry Home — Blue Hour" }).check();
    await sample.getByRole("button", { name: "Edit copy" }).press("Enter");
    const title = sample.getByRole("textbox", { name: "Release title", exact: true });
    await expect(title).toBeVisible();
    await expect(title).toHaveValue("The Last Ferry Home — Blue Hour");
    await title.fill("Blue Hour: a revised title");
    await expect(sample.getByRole("figure")).toContainText("Blue Hour: a revised title");
    await sample.getByLabel("Release description").fill("A different ending.");
    await sample.getByLabel("Hashtag").fill("#DifferentEnding");
    await sample.getByLabel("YouTube tags").fill("ferry, port");
    await sample.getByRole("button", { name: "Review copy", exact: true }).press("Enter");
    await expect(sample.getByRole("figure")).toContainText("A different song");
    await expect(sample.getByText("Blue Hour: a revised title", { exact: true })).toBeVisible();
    await expect(sample.getByText("A different ending.", { exact: true })).toBeVisible();
    await expect(sample.getByText("#DifferentEnding", { exact: true })).toBeVisible();
    await expect(sample.getByText("YouTube tags · ferry, port")).toBeVisible();
    await sample.getByRole("button", { name: "Return to editing" }).click();
    await expect(title).toHaveValue("Blue Hour: a revised title");
    await sample.getByRole("button", { name: "Reset", exact: true }).click();
    await expect(sample.getByRole("heading", { name: "Step 1 of 4 · Brief" })).toBeVisible();
    if (reduced) await expect(topic).toHaveValue(/Blue Hour/);
    else await expect(pause).toBeVisible();
    await expect(main.locator("#storyboard, #release-studies")).toHaveCount(0);
    await expect(main.getByRole("heading", { name: "What’s in your export?", level: 2 })).toBeVisible();
    const faq = main.locator("#faq");
    await expect(faq.getByRole("heading", { name: "Frequently asked questions", level: 2 })).toBeVisible();
    await expect(faq.locator("details")).toHaveCount(5);
    const question = faq.locator("summary").first();
    await question.press("Enter");
    await expect(faq.locator("details").first()).toHaveAttribute("open", "");
    await expect(question).toBeFocused();
    const second = faq.locator("summary").nth(1);
    await second.press("Space");
    await expect(faq.locator("details[open]")).toHaveCount(1);
    await expect(faq.locator("details").nth(1)).toHaveAttribute("open", "");
    await expect(faq.locator("details").first()).not.toHaveAttribute("open", "");
    await expect(second).toBeFocused();
    await second.press("Enter");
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
    await expect(wordmark.locator("button, a, [tabindex]")).toHaveCount(0);
    if (!reduced) {
      const letters = wordmark.locator(".landing-footer-letter");
      const state = () => letters.evaluateAll(nodes => {
        const glyphs = nodes.map(node => getComputedStyle(node.firstElementChild!));
        return {
          solid: glyphs.every(style =>
            style.opacity === "1" && style.color === "rgb(0, 0, 0)" && style.maskImage === "none"),
          faded: glyphs.every(style => style.opacity === "0.15" && style.maskImage !== "none"),
          lifted: glyphs.flatMap((style, index) =>
            new DOMMatrixReadOnly(style.transform === "none" ? undefined : style.transform).m42 < -.1 ? [index] : []),
        };
      });
      await letters.nth(2).hover();
      await expect.poll(state).toEqual({ solid: true, faded: false, lifted: [2] });
      await letters.nth(5).hover();
      await expect.poll(state).toEqual({ solid: true, faded: false, lifted: [5] });

      // Move just outside the first letter while still inside the wordmark row.
      const markBox = await wordmark.boundingBox();
      const firstBox = await letters.first().boundingBox();
      const letterBox = await letters.nth(5).boundingBox();
      if (!markBox || !firstBox || !letterBox) throw new Error("Footer wordmark boxes are missing");
      expect(firstBox.x).toBeGreaterThan(markBox.x + 2);
      const gutter = { x: (markBox.x + firstBox.x) / 2, y: letterBox.y + letterBox.height / 2 };
      expect(await page.evaluate(({ x, y }) =>
        Boolean(document.elementFromPoint(x, y)?.closest(".landing-footer-display")), gutter)).toBe(true);
      expect(await page.evaluate(({ x, y }) =>
        Boolean(document.elementFromPoint(x, y)?.closest(".landing-footer-letter")), gutter)).toBe(false);
      await page.mouse.move(gutter.x, gutter.y);
      await expect.poll(state).toEqual({ solid: false, faded: true, lifted: [] });

      await page.emulateMedia({ reducedMotion: "reduce" });
      await letters.nth(2).hover();
      await expect.poll(state).toEqual({ solid: true, faded: false, lifted: [] });
      await footer.getByRole("heading", { name: "Ready to release?" }).hover();
      await expect.poll(state).toEqual({ solid: false, faded: true, lifted: [] });
      await page.emulateMedia({ reducedMotion: "no-preference" });
    }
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

test("sign up offers Google, email and a guest draft without leaving the page on invalid input", async ({ page }) => {
  expect((await page.goto("/signup"))?.status()).toBe(200);
  await expect(page.getByRole("heading", { name: "Create an account", level: 1 })).toBeVisible();
  await expect(page.getByRole("button", { name: "Sign up with Google" })).toBeVisible();
  await page.getByRole("button", { name: "Sign up", exact: true }).click();
  await expect(page.getByLabel("First name")).toBeFocused();
  await expect(page).toHaveURL(/\/signup$/);
  await expect(page.getByRole("link", { name: "Start a guest draft", exact: true })).toHaveAttribute("href", "/studio/new");
  await expect(page.getByRole("link", { name: "Log in", exact: true })).toHaveAttribute("href", "/login");
});

test("finishing the landing walkthrough hands keyboard focus to Reset", async ({ page }) => {
  test.setTimeout(200_000);
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.goto("/", { waitUntil: "domcontentloaded" });
  await expect(page.locator(".tempo-landing")).toHaveAttribute("data-paused", "false", { timeout: 45_000 });
  await page.getByRole("link", { name: "See how it works", exact: true }).press("Enter");

  const preview = page.getByRole("region", { name: "Guest Studio preview" });
  // Keep the taller Edit step in the live walkthrough viewport.
  await preview.evaluate((element) => element.scrollIntoView({ block: "center", behavior: "instant" }));
  const pause = preview.getByRole("button", { name: "Pause walkthrough", exact: true });
  await expect(pause).toBeVisible();
  await pause.focus();
  await expect(pause).toBeFocused();
  await expect(preview.getByRole("heading", { name: "Step 4 of 4 · Review", exact: true }))
    .toBeVisible({ timeout: 135_000 });
  await expect(pause).toHaveCount(0);
  await expect(preview.getByRole("button", { name: "Reset", exact: true })).toBeFocused();
});
