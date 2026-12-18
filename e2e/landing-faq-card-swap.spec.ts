import { expect, test } from "@playwright/test";

test("FAQ art stays still until used, cycles manually, and leaves the questions in place", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.clock.install();
  await page.goto("/");
  await expect(page.locator(".tempo-landing")).toHaveAttribute("data-paused", "false");

  const faq = page.locator("#faq");
  const next = faq.getByRole("button", { name: "Show next artwork" });
  const status = faq.getByRole("status");
  const questions = faq.locator(".landing-faq-list");
  const heading = faq.getByRole("heading", { level: 2, name: "Frequently asked questions" });
  await next.scrollIntoViewIfNeeded();
  await expect(next).toBeVisible();
  const headingBounds = (await heading.boundingBox())!;
  const front = (await next.boundingBox())!;
  expect(front.y).toBeGreaterThan(headingBounds.y + headingBounds.height);
  expect(front.width).toBeGreaterThan(300);
  expect(front.x + front.width).toBeLessThan((await questions.boundingBox())!.x);
  await expect(next.locator("*")).toHaveCount(0);
  await expect(next).toHaveCSS("cursor", "pointer");
  await expect(next).toHaveCSS("background-color", "rgba(0, 0, 0, 0)");

  const images = faq.locator("picture img");
  await expect(images).toHaveCount(3);
  await expect.poll(() => images.evaluateAll(items => items.every(item =>
    item instanceof HTMLImageElement && item.complete && item.naturalWidth === 768,
  ))).toBe(true);

  await expect(status).toHaveText("Ferry at blue hour. Artwork 1 of 3.");
  await page.clock.fastForward(12_000);
  await expect(status).toHaveText("Ferry at blue hour. Artwork 1 of 3.");
  const listStart = await questions.evaluate(element => element.getBoundingClientRect().top + window.scrollY);
  await next.click({ position: { x: 32, y: 32 } });
  await expect(status).toHaveText("Lighthouse in fog. Artwork 2 of 3.");
  await expect(faq.locator('picture[data-slot="0"] source')).toHaveAttribute("srcset", /lighthouse\.webp$/);
  await expect(faq.locator('picture[data-slot="2"] source')).toHaveAttribute("srcset", /ferry\.webp$/);
  await expect.poll(() => faq.locator('picture[data-slot="0"]').evaluate(element =>
    getComputedStyle(element).transitionDuration,
  )).toBe("0.6s");
  await next.press("Space");
  await expect(status).toHaveText("Empty pier under an amber lamp. Artwork 3 of 3.");
  await next.press("Enter");
  await expect(status).toHaveText("Ferry at blue hour. Artwork 1 of 3.");
  await expect(next).toBeFocused();
  await expect(next).toHaveCSS("outline-style", "solid");
  await expect(next).toHaveCSS("outline-width", "3px");
  expect(await questions.evaluate(element => element.getBoundingClientRect().top + window.scrollY)).toBe(listStart);

  await faq.getByText("Do I need an account?", { exact: true }).click();
  await expect(faq.locator("details").first()).toHaveAttribute("open", "");
  await faq.getByText("Where are guest drafts saved?", { exact: true }).click();
  await expect(faq.locator("details[open]")).toHaveCount(1);
  await expect(faq.locator("details").nth(1)).toHaveAttribute("open", "");
  await expect(status).toHaveText("Ferry at blue hour. Artwork 1 of 3.");
});

for (const mode of ["page pause", "reduced motion"] as const) {
  test(`FAQ artwork can change instantly with ${mode}`, async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.emulateMedia({ reducedMotion: mode === "reduced motion" ? "reduce" : "no-preference" });
    await page.goto("/");
    if (mode === "page pause") await page.getByRole("button", { name: "Pause page motion" }).click();
    await expect(page.locator(".tempo-landing")).toHaveAttribute("data-paused", "true");
    const faq = page.locator("#faq");
    const next = faq.getByRole("button", { name: "Show next artwork" });
    await next.press("Enter");
    await expect(faq.getByRole("status")).toHaveText("Lighthouse in fog. Artwork 2 of 3.");
    expect(await faq.locator('picture[data-slot="0"]').evaluate(element => ({
      running: element.getAnimations().length,
      duration: getComputedStyle(element).transitionDuration,
    }))).toEqual({ running: 0, duration: "0s" });
  });
}

test("the larger deck fits at the desktop breakpoint and retains a forced-colors focus ring", async ({ page }) => {
  await page.setViewportSize({ width: 832, height: 850 });
  await page.emulateMedia({ reducedMotion: "reduce", forcedColors: "active" });
  await page.goto("/");
  const faq = page.locator("#faq");
  const next = faq.getByRole("button", { name: "Show next artwork" });
  await next.scrollIntoViewIfNeeded();
  await expect(next).toHaveCSS("background-color", /^rgba\(\d+, \d+, \d+, 0\)$/);
  const questionsLeft = (await faq.locator(".landing-faq-list").boundingBox())!.x;
  const cardsRight = await faq.locator("picture").evaluateAll(nodes =>
    Math.max(...nodes.map(node => node.getBoundingClientRect().right)),
  );
  expect(cardsRight).toBeLessThan(questionsLeft);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(832);

  await next.press("Tab");
  await page.keyboard.press("Shift+Tab");
  await expect(next).toBeFocused();
  await expect(next).toHaveCSS("outline-style", "solid");
  await expect(next).toHaveCSS("outline-width", "3px");
  expect(await next.evaluate(element => element.matches(":focus-visible"))).toBe(true);

  await page.setViewportSize({ width: 831, height: 850 });
  await expect(next).toHaveCount(0);
  await expect(faq.locator("details")).toHaveCount(5);
});

test("a phone keeps all FAQ questions and never downloads the decorative paintings", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const paintingRequests: string[] = [];
  page.on("request", request => {
    if (request.url().includes("/landing/faq/")) paintingRequests.push(request.url());
  });
  await page.goto("/");
  const faq = page.locator("#faq");
  await expect(faq.getByRole("heading", { level: 2 })).toBeVisible();
  await expect(faq.getByRole("button", { name: "Show next artwork" })).toHaveCount(0);
  await expect(faq.locator("details")).toHaveCount(5);
  await faq.getByText("Do I need an account?", { exact: true }).click();
  await expect(faq.getByRole("link", { name: "Try the guest preview" })).toBeVisible();
  expect(paintingRequests).toEqual([]);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(390);
});
