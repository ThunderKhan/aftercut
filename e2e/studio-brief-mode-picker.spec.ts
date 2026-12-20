import { expect, test } from "@playwright/test";

for (const { width, height, theme } of [
  { width: 320, height: 500, theme: "light" },
  { width: 1440, height: 850, theme: "dark" },
] as const) {
  test("Studio model picker keeps Quick selected, explains Deep, and never sends at " + width + "px", async ({ page, context, baseURL }) => {
    await page.setViewportSize({ width, height });
    await page.emulateMedia({ colorScheme: theme, reducedMotion: "reduce" });
    const blocked: string[] = [];
    await context.route("**/*", route => {
      const url = new URL(route.request().url());
      if (url.origin === new URL(baseURL!).origin && !url.pathname.startsWith("/api/") &&
          route.request().method() === "GET") return route.continue();
      blocked.push(route.request().method() + " " + url.pathname);
      return route.abort();
    });
    await page.goto("/studio");

    const brief = page.getByRole("region", { name: "Release brief", exact: true });
    const prompt = brief.getByRole("textbox", { name: "Release prompt", exact: true });
    const model = brief.getByRole("button", { name: "Choose model", exact: true });
    const arrow = brief.getByRole("button", { name: "Generate release kit", exact: true });
    const picker = brief.getByRole("region", { name: "Choose a model", exact: true });
    const mode = picker.getByRole("group", { name: "Generation mode", exact: true });
    const references = page.getByRole("region", { name: "Reference files", exact: true });
    const privateBrief = "Keep these unreleased recording details private.";
    const privateName = "recording-notes.txt";
    await prompt.fill(privateBrief);
    await references.getByLabel("Reference files", { exact: true }).setInputFiles({
      name: privateName, mimeType: "text/plain", buffer: Buffer.from("Private recording note."),
    });
    await expect(references.getByText(privateName, { exact: true })).toBeVisible();
    await expect(brief.getByRole("button", { name: "Generation mode: Quick", exact: true })).toHaveCount(0);
    await expect(mode).toBeHidden();

    await model.scrollIntoViewIfNeeded();
    await model.focus();
    const layout = [await brief.boundingBox(), await references.boundingBox()];
    const scroll = await page.evaluate(() => window.scrollY);
    await model.press("Enter");
    await expect(model).toBeFocused();
    await expect(mode).toBeVisible();
    await expect(picker).toHaveAttribute("id", (await model.getAttribute("aria-controls"))!);
    await expect(page.locator(":modal")).toHaveCount(0);
    const quick = mode.getByRole("radio", { name: "Quick", exact: true });
    const deep = mode.getByRole("radio", { name: "Deep", exact: true });
    await expect(quick).toBeChecked();
    await expect(quick).toBeEnabled();
    await expect(deep).toBeDisabled();
    await expect(deep).not.toBeChecked();
    await expect(deep).toHaveAccessibleDescription("Not available yet");
    const lastProvider = (await picker.getByRole("region").last().boundingBox())!;
    expect((await mode.boundingBox())!.y).toBeGreaterThanOrEqual(lastProvider.y + lastProvider.height);
    await expect(picker).not.toContainText(privateBrief);
    await expect(picker).not.toContainText(privateName);
    expect([await brief.boundingBox(), await references.boundingBox()]).toEqual(layout);
    expect(await page.evaluate(() => window.scrollY)).toBe(scroll);
    const bounds = (await picker.boundingBox())!;
    expect(bounds.x).toBeGreaterThanOrEqual(0);
    expect(bounds.y).toBeGreaterThanOrEqual(0);
    expect(bounds.x + bounds.width).toBeLessThanOrEqual(width);
    expect(bounds.y + bounds.height).toBeLessThanOrEqual(height);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);

    const tabToQuick = async () => {
      const scrollable = await picker.evaluate(element => element.scrollHeight > element.clientHeight);
      await page.keyboard.press("Tab");
      if (scrollable) {
        await expect(picker).toBeFocused();
        await page.keyboard.press("Tab");
      }
      await expect(quick).toBeFocused();
    };
    await tabToQuick();
    await page.keyboard.press("ArrowRight");
    await expect(quick).toBeFocused();
    await expect(quick).toBeChecked();
    await expect(deep).not.toBeChecked();
    expect(await quick.evaluate(element => getComputedStyle(element.nextElementSibling!).outlineStyle)).toBe("solid");
    await page.keyboard.press("Escape");
    await expect(picker).toBeHidden();
    await expect(model).toBeFocused();

    await model.press("Space");
    await expect(picker).toBeVisible();
    await tabToQuick();
    await page.keyboard.press("Tab");
    await expect(arrow).toBeFocused();
    await expect(picker).toBeHidden();

    await model.click();
    await expect(picker).toBeVisible();
    // On a short screen the panel may sit over the prompt itself.
    await page.mouse.click(2, 2);
    await expect(picker).toBeHidden();
    await prompt.click();
    await expect(prompt).toBeFocused();
    await expect(prompt).toHaveValue(privateBrief);
    await expect(references.getByText(privateName, { exact: true })).toBeVisible();
    await expect(page).toHaveURL(/\/studio$/);
    expect(blocked).toEqual([]);
  });
}

test("Studio mode options remain readable at 200% text zoom", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 460 });
  await page.goto("/studio");
  await page.evaluate(async () => {
    document.documentElement.style.fontSize = "200%";
    await document.fonts.ready;
  });
  const trigger = page.getByRole("button", { name: "Choose model", exact: true });
  const picker = page.getByRole("region", { name: "Choose a model", exact: true });
  const mode = picker.getByRole("group", { name: "Generation mode", exact: true });
  await expect(trigger).toBeEnabled();
  await trigger.scrollIntoViewIfNeeded();
  await trigger.press("Enter");
  await expect(mode).toBeVisible();
  await expect(mode.getByRole("radio", { name: "Quick", exact: true })).toBeChecked();
  await expect(mode.getByRole("radio", { name: "Deep", exact: true })).toBeDisabled();
  const deep = mode.getByRole("radio", { name: "Deep", exact: true });
  await expect(deep).toHaveAccessibleDescription("Not available yet");
  const label = mode.getByText("Deep", { exact: true });
  await label.scrollIntoViewIfNeeded();
  await expect(label).toBeInViewport({ ratio: 1 });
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
