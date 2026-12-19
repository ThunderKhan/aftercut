import { expect, test } from "@playwright/test";

for (const { width, height, theme } of [
  { width: 320, height: 500, theme: "light" },
  { width: 1440, height: 850, theme: "dark" },
] as const) {
  test("Studio mode explains unavailable Deep without changing Quick or the brief at " + width + "px", async ({ page, context }) => {
    await page.setViewportSize({ width, height });
    await page.emulateMedia({ colorScheme: theme, reducedMotion: "reduce" });
    const apiRequests: string[] = [];
    await context.route("**/api/**", route => {
      apiRequests.push(route.request().method() + " " + new URL(route.request().url()).pathname);
      return route.abort();
    });
    await page.goto("/studio");

    const brief = page.getByRole("region", { name: "Release brief", exact: true });
    const prompt = brief.getByRole("textbox", { name: "Release prompt", exact: true });
    const modes = brief.getByRole("button", { name: "Generation mode: Quick", exact: true });
    const models = brief.getByRole("button", { name: "Choose model", exact: true });
    const modePicker = brief.getByRole("region", { name: "Generation mode", exact: true });
    const modelPicker = brief.getByRole("region", { name: "Choose a model", exact: true });
    const references = page.getByRole("region", { name: "Reference files", exact: true });
    const privateBrief = "Keep these unreleased recording details private.";
    const privateName = "recording-notes.txt";
    await prompt.fill(privateBrief);
    await references.getByLabel("Reference files", { exact: true }).setInputFiles({
      name: privateName, mimeType: "text/plain", buffer: Buffer.from("Private recording note."),
    });
    await expect(references.getByText(privateName, { exact: true })).toBeVisible();

    await modes.scrollIntoViewIfNeeded();
    await modes.focus();
    const layout = [await brief.boundingBox(), await references.boundingBox()];
    const scroll = await page.evaluate(() => window.scrollY);
    await expect(modes).toHaveText("Quick");
    await expect(modes).toHaveAttribute("aria-expanded", "false");
    await modes.press("Enter");
    await expect(modePicker).toBeVisible();
    await expect(modes).toHaveAttribute("aria-expanded", "true");
    await expect(modePicker).toHaveAttribute("id", (await modes.getAttribute("aria-controls"))!);
    await expect(modes).toBeFocused();
    await expect(modelPicker).toBeHidden();
    await expect(page.locator(":modal")).toHaveCount(0);

    const quick = modePicker.getByRole("button", { name: "Quick", exact: true });
    const deep = modePicker.getByRole("button", { name: "Deep", exact: true });
    await expect(quick).toBeEnabled();
    await expect(quick).toHaveAttribute("aria-pressed", "true");
    await expect(deep).toBeVisible();
    await expect(deep).toBeDisabled();
    await expect(deep).toHaveAccessibleDescription("Not available yet");
    await expect(modePicker).not.toContainText(privateBrief);
    await expect(modePicker).not.toContainText(privateName);
    expect([await brief.boundingBox(), await references.boundingBox()]).toEqual(layout);
    expect(await page.evaluate(() => window.scrollY)).toBe(scroll);
    const bounds = (await modePicker.boundingBox())!;
    expect(bounds.x).toBeGreaterThanOrEqual(0);
    expect(bounds.y).toBeGreaterThanOrEqual(0);
    expect(bounds.x + bounds.width).toBeLessThanOrEqual(width);
    expect(bounds.y + bounds.height).toBeLessThanOrEqual(height);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);

    await page.keyboard.press("Tab");
    await expect(quick).toBeFocused();
    await page.keyboard.press("Escape");
    await expect(modePicker).toBeHidden();
    await expect(modes).toBeFocused();

    await modes.press("Space");
    await expect(modePicker).toBeVisible();
    await expect(modes).toBeFocused();
    await page.keyboard.press("Tab");
    await quick.press("Enter");
    await expect(modePicker).toBeHidden();
    await expect(modes).toBeFocused();

    await modes.press("Space");
    await page.keyboard.press("Tab");
    await expect(quick).toBeFocused();
    await page.keyboard.press("Tab");
    await expect(models).toBeFocused();
    await expect(modePicker).toBeHidden();

    await models.press("Enter");
    await expect(modelPicker).toBeVisible();
    await expect(modePicker).toBeHidden();
    await modes.click();
    await expect(modePicker).toBeVisible();
    await expect(modelPicker).toBeHidden();
    // The card may cover the prompt itself when it flips upward on a short
    // viewport. Click an exposed viewport edge, then verify normal input.
    await page.mouse.click(2, 2);
    await expect(modePicker).toBeHidden();
    await prompt.click();
    await expect(prompt).toBeFocused();
    await expect(prompt).toHaveValue(privateBrief);
    await expect(references.getByText(privateName, { exact: true })).toBeVisible();
    await expect(modes).toHaveAccessibleName("Generation mode: Quick");
    await expect(page).toHaveURL(/\/studio$/);
    expect(apiRequests).toEqual([]);
  });
}

test("Studio mode options stay readable at 200% text zoom", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 460 });
  await page.goto("/studio");
  await page.evaluate(async () => {
    document.documentElement.style.fontSize = "200%";
    await document.fonts.ready;
  });
  const trigger = page.getByRole("button", { name: "Generation mode: Quick", exact: true });
  const picker = page.getByRole("region", { name: "Generation mode", exact: true });
  await expect(trigger).toBeEnabled();
  await trigger.scrollIntoViewIfNeeded();
  await trigger.press("Enter");
  await expect(picker).toBeVisible();
  await expect(picker.getByText("Not available yet", { exact: true })).toBeVisible();
  const bounds = (await picker.boundingBox())!;
  expect(bounds.x).toBeGreaterThanOrEqual(9);
  expect(bounds.x + bounds.width).toBeLessThanOrEqual(311);
  expect(bounds.y).toBeGreaterThanOrEqual(9);
  expect(bounds.y + bounds.height).toBeLessThanOrEqual(451);
  expect(await picker.evaluate(node => node.scrollWidth <= node.clientWidth + 1)).toBe(true);
  await trigger.press("Escape");
  await expect(picker).toBeHidden();
  await expect(trigger).toBeFocused();
});
