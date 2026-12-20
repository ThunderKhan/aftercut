import { expect, test } from "@playwright/test";

for (const { width, theme } of [
  { width: 320, theme: "light" },
  { width: 1440, theme: "dark" },
] as const) {
  test(`the ${theme} Studio model picker floats at ${width}px without moving the composer or exposing the brief`, async ({ page, context }) => {
    await page.setViewportSize({ width, height: 850 });
    await page.emulateMedia({ colorScheme: theme, reducedMotion: "reduce" });
    const apiRequests: string[] = [];
    await context.route("**/api/**", route => {
      apiRequests.push(route.request().method() + " " + new URL(route.request().url()).pathname);
      return route.abort();
    });
    await page.goto("/studio");
    const brief = page.getByRole("region", { name: "Release brief", exact: true });
    const prompt = brief.getByRole("textbox", { name: "Release prompt", exact: true });
    const trigger = brief.getByRole("button", { name: "Choose model", exact: true });
    const arrow = brief.getByRole("button", { name: "Generate release kit", exact: true });
    const references = page.getByRole("region", { name: "Reference files", exact: true });
    const privatePrompt = "Keep these unreleased film details private.\n" + "The cast notes remain on this device.\n".repeat(36);
    const privateFilename = "director-private-notes.txt";
    const privateText = "PRIVATE DIRECTOR NOTE: Don't reveal the ending.";
    await prompt.fill(privatePrompt);
    await references.getByLabel("Reference files", { exact: true }).setInputFiles({
      name: privateFilename, mimeType: "text/plain", buffer: Buffer.from(privateText),
    });
    const attachedFile = references.getByText(privateFilename, { exact: true });
    await expect(attachedFile).toBeVisible();

    const originalTrigger = await trigger.elementHandle();
    await expect(trigger).toHaveAttribute("aria-expanded", "false");
    await expect(trigger).not.toHaveAttribute("aria-haspopup", /.+/);
    await trigger.scrollIntoViewIfNeeded();
    await trigger.focus();
    const layout = async () => ({
      brief: await brief.boundingBox(),
      prompt: await prompt.boundingBox(),
      references: await references.boundingBox(),
      viewport: await page.evaluate(() => ({
        x: window.scrollX,
        y: window.scrollY,
        bodyOverflow: getComputedStyle(document.body).overflow,
        rootOverflow: getComputedStyle(document.documentElement).overflow,
      })),
    });
    const before = await layout();
    await trigger.press("Enter");
    const picker = brief.getByRole("region", { name: "Choose a model", exact: true });
    const review = page.getByRole("region", { name: "Review and save this draft", exact: true });
    await expect(picker).toBeVisible();
    await expect(trigger).toHaveAttribute("aria-expanded", "true");
    await expect(picker).toHaveAttribute("id", (await trigger.getAttribute("aria-controls"))!);
    await expect(trigger).toBeFocused();
    await expect(page.locator(":modal")).toHaveCount(0);
    const anchor = (await trigger.boundingBox())!;
    const disclosure = (await picker.boundingBox())!;
    // Standard-height layout should prefer a compact menu close to its
    // trigger, with neither document scrolling nor any reflow.
    expect(disclosure.y).toBeGreaterThanOrEqual(anchor.y + anchor.height - 1);
    expect(disclosure.y - (anchor.y + anchor.height)).toBeLessThan(24);
    expect(disclosure.x).toBeLessThanOrEqual(anchor.x + anchor.width);
    expect(disclosure.x + disclosure.width).toBeGreaterThanOrEqual(anchor.x);
    expect(disclosure.x).toBeGreaterThanOrEqual(0);
    expect(disclosure.x + disclosure.width).toBeLessThanOrEqual(width + 1);
    expect(disclosure.y + disclosure.height).toBeLessThanOrEqual(851);
    const expectedWidth = await page.evaluate(() => Math.min(
      14.5 * Number.parseFloat(getComputedStyle(document.documentElement).fontSize),
      (visualViewport?.width ?? document.documentElement.clientWidth) - 20,
    ));
    expect(Math.abs(disclosure.width - expectedWidth)).toBeLessThan(1);
    if (width > 320) {
      expect(Math.abs(disclosure.x + disclosure.width - (anchor.x + anchor.width))).toBeLessThan(8);
      expect(await picker.evaluate(node => node.scrollHeight <= node.clientHeight + 1)).toBe(true);
    }
    expect(await layout()).toEqual(before);
    await expect(review).toBeHidden();
    const statusText = "No models available";
    const availabilityNotice = page.locator("#studio-brief-model-status");
    await expect(availabilityNotice).toHaveCount(1);
    await expect(availabilityNotice).toHaveClass("sr-only");
    await expect(availabilityNotice).toHaveText(statusText);
    await expect(picker).toHaveAccessibleDescription(statusText);
    await expect(picker.getByRole("textbox")).toHaveCount(0);
    await expect(picker.getByRole("link")).toHaveCount(0);
    await expect(picker).not.toContainText(/Groq is a trademark|save a draft|live generation/i);
    await expect(picker.getByRole("button", { name: /save draft|send and generate/i })).toHaveCount(0);
    for (const privateValue of [privatePrompt, privateFilename, privateText]) {
      await expect(picker).not.toContainText(privateValue);
    }

    const supported = [
      { provider: "Google Gemini", model: "Gemini 3.8 Flash", id: "gemini-3.8-flash", mark: "brief-gemini.svg" },
      { provider: "Groq", model: "GPT-OSS 20B", id: "openai/gpt-oss-20b", mark: "brief-groq.svg" },
      {
        provider: "OpenRouter", model: "GLM 5.3 (free)", id: "z-ai/glm-5.3:free",
        mark: theme === "light" ? "openrouter-grape.svg" : "openrouter-volt.svg",
      },
    ] as const;
    await expect(picker.getByRole("region")).toHaveCount(supported.length);
    for (const { provider, model, id, mark } of supported) {
      const group = picker.getByRole("region", { name: provider, exact: true });
      const option = group.getByRole("button", { name: model, exact: true });
      const heading = group.getByRole("heading", { name: provider, exact: true });
      await expect(heading).toBeVisible();
      await expect(group.getByRole("button")).toHaveCount(1);
      await expect(option).toBeVisible();
      await expect(option).toBeDisabled();
      await expect(option).toHaveAccessibleDescription(provider + " " + id + " Unavailable");
      await expect(option.getByText("Unavailable", { exact: true })).toHaveClass("sr-only");
      await expect(group.getByText(id, { exact: true })).toBeVisible();
      const logo = heading.locator("img");
      await expect(logo).toBeVisible();
      await expect(logo).toHaveAttribute("src", "/ai-identity/" + mark);
      await expect.poll(() => logo.evaluate(image =>
        image instanceof HTMLImageElement && image.complete && image.naturalWidth > 0)).toBe(true);
      expect(await heading.evaluate(node => node.scrollWidth <= node.clientWidth)).toBe(true);
    }
    await expect(picker.getByText(/\bGrok\b/i)).toHaveCount(0);
    expect(await picker.evaluate(node => node.scrollWidth <= node.clientWidth)).toBe(true);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width);
    expect(apiRequests).toEqual([]);

    await page.keyboard.press("Escape");
    await expect(picker).toBeHidden();
    await expect(trigger).toHaveAttribute("aria-expanded", "false");
    await expect(trigger).toBeFocused();
    expect(await trigger.evaluate((button, original) => button === original, originalTrigger)).toBe(true);

    await trigger.press("Enter");
    await expect(picker).toBeVisible();
    // Disabled models and Deep never enter the tab order. A constrained
    // panel can receive focus for scrolling before the checked Quick radio.
    const quick = picker.getByRole("radio", { name: "Quick", exact: true });
    const overflows = await picker.evaluate(node => node.scrollHeight > node.clientHeight);
    await page.keyboard.press("Tab");
    if (overflows) {
      await expect(picker).toBeFocused();
      await expect(picker).toBeVisible();
      await page.keyboard.press("Tab");
    }
    await expect(quick).toBeFocused();
    await expect(quick).toBeChecked();
    await page.keyboard.press("Tab");
    await expect(picker).toBeHidden();
    await expect(arrow).toBeFocused();

    // Click away should dismiss without blocking the pointer or stealing
    // focus back from the new destination.
    await trigger.click();
    await expect(picker).toBeVisible();
    await prompt.click();
    await expect(prompt).toBeFocused();
    await expect(picker).toBeHidden();
    await expect(prompt).toHaveValue(privatePrompt);
    await expect(attachedFile).toBeVisible();
    expect(apiRequests).toEqual([]);

    await trigger.click();
    await expect(picker).toBeVisible();
    await trigger.click();
    await expect(picker).toBeHidden();
    await expect(trigger).toBeFocused();

    await trigger.click();
    await expect(picker).toBeVisible();
    await arrow.click();
    await expect(picker).toBeHidden();
    await expect(page.getByRole("status").filter({ hasText: /^No models available here\.$/u })).toBeVisible();
    await expect(page.locator(":modal")).toHaveCount(0);
    await expect(review).toBeHidden();
    await expect(page.getByRole("button", { name: "Continue to titles & copy", exact: true })).toHaveCount(0);
    await expect(page.getByRole("button", { name: /Save draft/ })).toHaveCount(0);
    await expect(prompt).toHaveValue(privatePrompt);
    await expect(attachedFile).toBeVisible();
    expect(apiRequests).toEqual([]);
  });
}


test("the narrow Studio model picker preserves full labels at 200% text zoom", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 760 });
  await page.goto("/studio");
  // This is a root-font resize in Chromium, not its browser-level zoom.
  await page.evaluate(async () => {
    document.documentElement.style.fontSize = "200%";
    await document.fonts.ready;
  });
  const brief = page.getByRole("region", { name: "Release brief", exact: true });
  const references = page.getByRole("region", { name: "Reference files", exact: true });
  const trigger = brief.getByRole("button", { name: "Choose model", exact: true });
  await trigger.scrollIntoViewIfNeeded();
  await trigger.focus();
  const before = [await brief.boundingBox(), await references.boundingBox()];
  const documentWidth = await page.evaluate(() => document.documentElement.scrollWidth);
  await trigger.press("Enter");
  const picker = brief.getByRole("region", { name: "Choose a model", exact: true });
  await expect(picker).toBeVisible();
  await expect(trigger).toBeFocused();
  expect([await brief.boundingBox(), await references.boundingBox()]).toEqual(before);

  const windowFit = await picker.evaluate(node => {
    const box = node.getBoundingClientRect();
    const viewportWidth = visualViewport?.width ?? document.documentElement.clientWidth;
    return {
      boxWidth: box.width, expectedWidth: viewportWidth - 20,
      fitsViewport: box.left >= 9 && box.right <= viewportWidth - 9,
      fitsContents: node.scrollWidth <= node.clientWidth + 1,
    };
  });
  expect(Math.abs(windowFit.boxWidth - windowFit.expectedWidth)).toBeLessThan(1);
  expect(windowFit.fitsViewport).toBe(true);
  expect(windowFit.fitsContents).toBe(true);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(documentWidth);

  for (const [provider, name, id] of [
    ["Google Gemini", "Gemini 3.8 Flash", "gemini-3.8-flash"],
    ["Groq", "GPT-OSS 20B", "openai/gpt-oss-20b"],
    ["OpenRouter", "GLM 5.3 (free)", "z-ai/glm-5.3:free"],
  ] as const) {
    const option = picker.getByRole("button", { name, exact: true });
    await expect(option).toBeDisabled();
    await expect(option).toHaveAccessibleDescription(provider + " " + id + " Unavailable");
    expect((await option.boundingBox())!.height).toBeGreaterThanOrEqual(44);
    for (const value of [name, id]) {
      const text = option.getByText(value, { exact: true });
      await expect(text).toBeVisible();
      // Check actual rendered text fragments; long labels can wrap naturally.
      expect(await text.evaluate(node => {
        const range = document.createRange();
        range.selectNodeContents(node);
        const panel = node.closest("#studio-brief-model-picker")!.getBoundingClientRect();
        return Array.from(range.getClientRects()).every(rect => rect.left >= panel.left - 1 && rect.right <= panel.right + 1);
      })).toBe(true);
    }
  }
  await trigger.press("Escape");
  await expect(picker).toBeHidden();
  await expect(trigger).toBeFocused();
});

test("a missing local provider mark does not replace its identity or break picker navigation", async ({ page, baseURL }) => {
  if (!baseURL) throw new Error("A local Playwright baseURL is required.");
  const origin = new URL(baseURL).origin;
  const markPath = "/ai-identity/brief-groq.svg";
  const imagePaths: string[] = [];
  const blocked: string[] = [];
  await page.route("**/*", route => {
    const request = route.request();
    const url = new URL(request.url());
    if (url.origin !== origin || url.pathname.startsWith("/api/") || request.method() !== "GET") {
      blocked.push(request.method() + " " + url.origin + url.pathname);
      return route.abort();
    }
    if (request.resourceType() === "image") imagePaths.push(url.pathname);
    if (url.pathname === markPath) return route.fulfill({ status: 404, body: "" });
    return route.continue();
  });

  await page.setViewportSize({ width: 320, height: 750 });
  await page.emulateMedia({ colorScheme: "dark", reducedMotion: "reduce" });
  await page.goto("/studio");
  const trigger = page.getByRole("button", { name: "Choose model", exact: true });
  await trigger.scrollIntoViewIfNeeded();
  await trigger.focus();
  // The server-rendered button can appear before React attaches its handler.
  await expect(async () => {
    if (await trigger.getAttribute("aria-expanded") !== "true") await trigger.press("Enter");
    await expect(trigger).toHaveAttribute("aria-expanded", "true", { timeout: 300 });
  }).toPass({ timeout: 5000 });
  const picker = page.getByRole("region", { name: "Choose a model", exact: true });
  const group = picker.getByRole("region", { name: "Groq", exact: true });
  const heading = group.getByRole("heading", { name: "Groq", exact: true });
  await expect(heading).toBeVisible();
  await expect(heading.getByRole("img")).toHaveCount(0);
  const missing = heading.locator("img");
  await expect(missing).toHaveAttribute("src", markPath);
  await expect.poll(() => missing.evaluate(node =>
    node instanceof HTMLImageElement && node.complete && node.naturalWidth === 0,
  )).toBe(true);
  expect(imagePaths).toContain(markPath);
  expect(imagePaths.filter(path => path.startsWith("/ai-identity/")).every(path =>
    /^\/ai-identity\/[a-z-]+\.svg$/u.test(path),
  )).toBe(true);
  await expect.poll(() => picker.getByRole("heading", { name: "Google Gemini", exact: true })
    .locator("img").evaluate(node =>
      node instanceof HTMLImageElement && node.complete && node.naturalWidth > 0,
    )).toBe(true);

  const option = group.getByRole("button", { name: "GPT-OSS 20B", exact: true });
  await expect(option).toBeVisible();
  await expect(option).toBeDisabled();
  await expect(option).toHaveAccessibleDescription("Groq openai/gpt-oss-20b Unavailable");
  await expect(group.getByText("openai/gpt-oss-20b", { exact: true })).toBeVisible();
  await expect(page.getByRole("textbox", { name: "Release prompt", exact: true })).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(trigger).toBeFocused();
  await expect(trigger).toHaveAttribute("aria-expanded", "false");
  await expect(picker).toBeHidden();
  expect(blocked).toEqual([]);
});
