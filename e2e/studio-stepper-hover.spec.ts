import { expect, test, type Locator } from "@playwright/test";

function cue(locator: Locator) {
  return locator.evaluate(node => {
    const style = getComputedStyle(node, "::before");
    return {
      content: style.content,
      opacity: Number(style.opacity),
      x: style.transform === "none" ? 0 : new DOMMatrixReadOnly(style.transform).m41,
      duration: style.transitionDuration,
    };
  });
}

test("only enabled adjacent Studio steps preview the next action without changing selection", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.emulateMedia({ colorScheme: "dark", reducedMotion: "no-preference" });
  await page.goto("/studio");
  const steps = page.getByRole("list", { name: "Release progress", exact: true });
  const brief = steps.getByRole("button", { name: "Brief", exact: true });
  const copy = steps.getByRole("button", { name: "Titles & copy", exact: true });
  const review = steps.getByRole("button", { name: "Review & export", exact: true });
  const selected = steps.locator('[aria-current="step"]');
  const badge = selected.locator('[aria-hidden="true"]');
  await expect(copy).toBeEnabled();
  await expect(review).toBeDisabled();

  const briefMarker = await cue(steps);
  const copyBox = (await copy.boundingBox())!;
  const badgeColor = await badge.evaluate(node => getComputedStyle(node).backgroundColor);
  expect(await cue(copy)).toMatchObject({ opacity: 0, x: -4 });
  await copy.hover();
  await expect.poll(async () => (await cue(copy)).opacity).toBe(.09);
  await expect(copy).toHaveCSS("text-decoration-line", "none");
  await expect(selected).toHaveText("01Brief");
  await expect(badge).toHaveCSS("background-color", badgeColor);
  expect(await cue(steps)).toEqual(briefMarker);
  expect(await copy.boundingBox()).toEqual(copyBox);
  await expect(page.getByRole("heading", { name: "What are you releasing?", level: 1 })).toBeVisible();

  await review.hover();
  expect((await cue(review)).content).toBe("none");
  await expect.poll(async () => (await cue(copy)).opacity).toBe(0);
  await copy.click();
  await expect(page.getByRole("heading", { name: "Titles & copy", level: 1 })).toBeFocused();
  await expect.poll(async () => (await cue(steps)).x).toBeCloseTo(copyBox.width, 0);
  await expect(review).toBeDisabled();
  expect((await cue(review)).content).toBe("none");
  await page.getByRole("textbox", { name: "Title", exact: true }).fill("A working title");
  await expect(review).toBeEnabled();
  const copyMarker = await cue(steps);

  expect(await cue(brief)).toMatchObject({ x: 4, opacity: 0 });
  expect(await cue(review)).toMatchObject({ x: -4, opacity: 0 });
  await brief.hover();
  await expect.poll(async () => (await cue(brief)).opacity).toBe(.09);
  await review.hover();
  await expect.poll(async () => (await cue(review)).opacity).toBe(.09);
  await expect(selected).toHaveText("02Titles & copy");
  expect(await cue(steps)).toEqual(copyMarker);

  await brief.click();
  await expect(selected).toHaveText("01Brief");
  await expect(review).toBeEnabled();
  await review.hover();
  expect((await cue(review)).content).toBe("none");
  await expect(review).toHaveCSS("text-decoration-line", "none");
  await expect(selected).toHaveText("01Brief");
});

test("reduced motion keeps a static cue, forced colors keep focus, and busy steps show nothing", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.addInitScript(() => {
    const read = File.prototype.arrayBuffer;
    File.prototype.arrayBuffer = function (this: File) {
      return this.name === "pending-note.txt" ? new Promise<ArrayBuffer>(() => {}) : read.call(this);
    };
  });
  await page.goto("/studio");
  const steps = page.getByRole("list", { name: "Release progress", exact: true });
  const copy = steps.getByRole("button", { name: "Titles & copy", exact: true });
  await expect(copy).toBeEnabled();
  await page.getByRole("main").focus();
  await page.keyboard.press("Tab");
  await expect(copy).toBeFocused();
  await expect(copy).toHaveCSS("outline-style", "solid");
  expect(await cue(copy)).toMatchObject({ opacity: 0, x: 0, duration: "0s" });

  await copy.hover();
  expect(await cue(copy)).toMatchObject({ opacity: .09, x: 0, duration: "0s" });
  await expect(copy).toBeFocused();
  await page.emulateMedia({ forcedColors: "active" });
  expect((await cue(copy)).content).toBe("none");
  await expect(copy).toHaveCSS("text-decoration-line", "underline");
  await expect(copy).toHaveCSS("outline-style", "solid");

  await page.emulateMedia({ forcedColors: "none" });
  await page.getByRole("region", { name: "Reference files", exact: true })
    .getByLabel("Reference files", { exact: true }).setInputFiles({
      name: "pending-note.txt", mimeType: "text/plain", buffer: Buffer.from("A synthetic note."),
    });
  await expect(copy).toBeDisabled();
  await copy.hover();
  expect((await cue(copy)).content).toBe("none");
  await expect(steps.locator('[aria-current="step"]')).toHaveText("01Brief");
});

test.describe("touch input", () => {
  test.use({ hasTouch: true, isMobile: true, viewport: { width: 390, height: 844 } });

  test("touch taps select Studio steps without creating a hover preview", async ({ page }) => {
    await page.goto("/studio");
    const steps = page.getByRole("list", { name: "Release progress", exact: true });
    const copy = steps.getByRole("button", { name: "Titles & copy", exact: true });
    await expect(copy).toBeEnabled();
    expect(await page.evaluate(() => matchMedia("(hover: hover) and (pointer: fine)").matches)).toBe(false);
    expect((await cue(copy)).content).toBe("none");
    await copy.tap();
    await expect(steps.locator('[aria-current="step"]')).toHaveText("02Titles & copy");
    expect((await cue(steps.getByRole("button", { name: "Brief", exact: true }))).content).toBe("none");
  });
});
