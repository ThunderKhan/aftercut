import { expect, test, type Locator } from "@playwright/test";

function box(locator: Locator, documentSpace = false) {
  return locator.evaluate((element, documentSpace) => {
    const { x, y, width, height } = element.getBoundingClientRect();
    return { x, y: y + (documentSpace ? window.scrollY : 0), width, height };
  }, documentSpace);
}

function assertClose(actual: number, expected: number, tolerance = 1) {
  expect(Math.abs(actual - expected)).toBeLessThanOrEqual(tolerance);
}

function assertSameBox(actual: Awaited<ReturnType<typeof box>>, expected: Awaited<ReturnType<typeof box>>) {
  for (const property of ["x", "y", "width", "height"] as const) assertClose(actual[property], expected[property]);
}

test("Studio model picker fits a short viewport without growing the composer or moving its reference panel", async ({ page }) => {
  const width = 320;
  const shortHeight = 320;
  const normalHeight = 900;
  await page.setViewportSize({ width, height: shortHeight });
  await page.emulateMedia({ colorScheme: "dark", reducedMotion: "reduce" });
  await page.goto("/studio");

  const brief = page.getByRole("region", { name: "Release brief", exact: true });
  const prompt = brief.getByRole("textbox", { name: "Release prompt", exact: true });
  const trigger = brief.getByRole("button", { name: "Choose model", exact: true });
  const references = page.getByRole("region", { name: "Reference files", exact: true });
  const picker = brief.getByRole("region", { name: "Choose a model", exact: true });
  const privateBrief = "Keep the unreleased poster and the ending private. ".repeat(110);
  await prompt.fill(privateBrief);
  await trigger.focus();
  await trigger.evaluate(button => {
    const viewportHeight = window.visualViewport?.height ?? window.innerHeight;
    const { top, height } = button.getBoundingClientRect();
    window.scrollBy({ top: top + height / 2 - viewportHeight * 2 / 3, behavior: "instant" });
  });

  const closedComposer = await box(brief);
  const closedReferences = await box(references);
  const closedScrollY = await page.evaluate(() => window.scrollY);
  const anchor = await box(trigger);
  assertClose(anchor.y + anchor.height / 2, shortHeight * 2 / 3, 2);
  await trigger.press("Enter");
  await expect(picker).toBeVisible();

  const floating = await box(picker);
  const idealWidth = await page.evaluate(() => {
    const viewportWidth = window.visualViewport?.width ?? document.documentElement.clientWidth;
    return Math.min(14.5 * parseFloat(getComputedStyle(document.documentElement).fontSize), viewportWidth - 20);
  });
  assertClose(floating.width, idealWidth);
  expect(floating.y).toBeGreaterThanOrEqual(0);
  expect(floating.y + floating.height).toBeLessThanOrEqual(anchor.y + 1);
  expect(floating.x).toBeGreaterThanOrEqual(9);
  expect(floating.x + floating.width).toBeLessThanOrEqual(width - 9);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
  expect(await picker.evaluate(node => node.scrollWidth - node.clientWidth)).toBeLessThanOrEqual(1);
  assertSameBox(await box(brief), closedComposer);
  assertSameBox(await box(references), closedReferences);
  assertClose(await page.evaluate(() => window.scrollY), closedScrollY);
  await expect(prompt).toHaveValue(privateBrief);

  const pickerScroll = await picker.evaluate(element => ({
    height: element.clientHeight,
    contentHeight: element.scrollHeight,
  }));
  expect(pickerScroll.height).toBeGreaterThan(90);
  expect(pickerScroll.contentHeight).toBeGreaterThan(pickerScroll.height);
  await page.keyboard.press("Tab");
  await expect(picker).toBeFocused();
  await page.keyboard.press("PageDown");
  await expect.poll(() => picker.evaluate(element => element.scrollTop)).toBeGreaterThan(0);
  assertClose(await page.evaluate(() => window.scrollY), closedScrollY);

  // Reopen from the same trigger so focus is intentional before shrinking the
  // scroller away, and record fresh document-space geometry at normal height.
  await page.keyboard.press("Escape");
  await expect(picker).toBeHidden();
  await expect(trigger).toBeFocused();
  await page.setViewportSize({ width, height: normalHeight });
  const normalBefore = { composer: await box(brief, true), references: await box(references, true) };
  await trigger.press("Enter");
  await expect(picker).toBeVisible();
  await expect.poll(async () => {
    const updated = await box(picker);
    const target = await box(trigger);
    return updated.y >= target.y + target.height - 1 && updated.y + updated.height <= normalHeight;
  }).toBe(true);

  expect(await picker.evaluate(element => element.scrollHeight - element.clientHeight)).toBeLessThanOrEqual(1);
  const atNormalHeight = await box(picker);
  assertClose(atNormalHeight.width, floating.width);
  assertClose(atNormalHeight.x, floating.x);
  assertSameBox(await box(brief, true), normalBefore.composer);
  assertSameBox(await box(references, true), normalBefore.references);
  await expect(trigger).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(picker).toBeHidden();
  await expect(prompt).toHaveValue(privateBrief);
});
