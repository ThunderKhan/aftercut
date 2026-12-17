import { expect, test } from "@playwright/test";

test("shows exact AI identity on phone and in both themes with same-origin SVGs only", async ({ page }, testInfo) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  const images: string[] = [];
  page.on("request", (request) => {
    if (request.resourceType() === "image") images.push(request.url());
  });
  await page.goto("/identity-preview");

  const light = page.getByRole("region", { name: "Light theme" });
  const dark = page.getByRole("region", { name: "Dark theme" });
  for (const section of [light, dark]) {
    await expect(section.getByText("Inference provider", { exact: true })).toBeVisible();
    await expect(section.getByText("OpenRouter", { exact: true })).toBeVisible();
    await expect(section.getByText("LiquidAI: LFM3-1.7B (free)", { exact: true })).toBeVisible();
    await expect(section.getByText("Developer: Liquid AI", { exact: true })).toBeVisible();
  }

  await expect(light.locator("img").first()).toHaveAttribute("src", "/ai-identity/openrouter-grape.svg");
  await expect(dark.locator("img").first()).toHaveAttribute("src", "/ai-identity/openrouter-volt.svg");

  const fallback = page.getByRole("region", { name: "Neutral fallback" });
  await expect(fallback.getByText("GPT-OSS 20B", { exact: true })).toBeVisible();
  await expect(fallback.getByText("Unknown model", { exact: true })).toBeVisible();
  const rawId = fallback.getByText("catalog/example-preview", { exact: true });
  await expect(rawId).toBeVisible();
  await expect(rawId).toHaveCSS("display", "block");

  await expect.poll(async () => await page.locator("main img").evaluateAll((nodes) => ({
    count: nodes.length,
    loaded: nodes.every((node) => node instanceof HTMLImageElement && node.complete && node.naturalWidth > 0),
  }))).toEqual({ count: 8, loaded: true });
  const origin = new URL(page.url()).origin;
  const paths = images.map((url) => {
    const parsed = new URL(url);
    expect(parsed.origin).toBe(origin);
    expect(parsed.pathname).toMatch(/^\/ai-identity\/[a-z-]+\.svg$/u);
    return parsed.pathname;
  });
  expect(paths).toEqual(expect.arrayContaining([
    "/ai-identity/openrouter-grape.svg", "/ai-identity/openrouter-volt.svg",
    "/ai-identity/neutral-light.svg", "/ai-identity/neutral-dark.svg",
  ]));
  expect(await page.locator("html").evaluate((node) => node.scrollWidth <= node.clientWidth)).toBe(true);
  await page.keyboard.press("Tab");
  await expect(page.getByRole("link", { name: "Back to start" })).toBeFocused();
  await page.screenshot({ path: testInfo.outputPath("phone.png"), fullPage: true });
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.screenshot({ path: testInfo.outputPath("desktop.png"), fullPage: true });
});
