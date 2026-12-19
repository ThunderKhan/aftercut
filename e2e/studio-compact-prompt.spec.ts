import { expect, test, type Page } from "@playwright/test";
import { openReleaseReview } from "./local-release";

function briefControls(page: Page) {
  const brief = page.getByRole("region", { name: "Release brief", exact: true });
  const prompt = brief.getByRole("textbox", { name: "Release prompt", exact: true });
  return { brief, prompt };
}

async function tabToPrompt(page: Page) {
  const { prompt } = briefControls(page);
  for (let tab = 0; tab < 12 && !(await prompt.evaluate(node => node === document.activeElement)); tab++) {
    await page.keyboard.press("Tab");
  }
  await expect(prompt).toBeFocused();
  expect(await prompt.evaluate(node => node.matches(":focus-visible"))).toBe(true);
}

for (const width of [320, 1440]) {
  for (const colorScheme of ["light", "dark"] as const) {
    test(`the ${colorScheme} Release brief has one neutral keyboard focus edge at ${width}px`, async ({ page }) => {
      await page.setViewportSize({ width, height: 800 });
      await page.emulateMedia({ colorScheme });
      await page.goto("/studio");
      const { brief, prompt } = briefControls(page);
      await expect(prompt).toBeEditable();
      expect(await prompt.evaluate(node => getComputedStyle(node).colorScheme)).toBe(colorScheme);
      await expect(brief).toHaveCSS("outline-style", "none");
      const restBorder = await brief.evaluate(node => getComputedStyle(node).borderTopColor);

      await tabToPrompt(page);
      const ink = await prompt.evaluate(node => getComputedStyle(node).color);
      await expect(brief).toHaveCSS("outline-color", ink);
      await expect(brief).toHaveCSS("outline-style", "solid");
      await expect(brief).toHaveCSS("outline-width", "2px");
      expect(await brief.evaluate(node => parseFloat(getComputedStyle(node).outlineOffset))).toBeLessThanOrEqual(0);
      await expect(brief).toHaveCSS("border-top-color", restBorder);
      await expect(brief).toHaveCSS("box-shadow", "none");
      await expect(prompt).toHaveCSS("outline-style", "none");
      await expect(prompt).toHaveCSS("box-shadow", "none");

      await page.keyboard.press("Tab");
      const model = brief.getByRole("button", { name: "Choose model", exact: true });
      await expect(model).toBeFocused();
      await expect(model).not.toHaveCSS("outline-style", "none");
      await expect(brief).toHaveCSS("outline-style", "none");
      await expect(brief).toHaveCSS("border-top-color", restBorder);

      // Chromium treats text entry as focus-visible for clicks as well as Tab.
      await prompt.click();
      await expect(prompt).toBeFocused();
      await expect(brief).toHaveCSS("outline-color", ink);
      await expect(brief).toHaveCSS("outline-width", "2px");
      await expect(prompt).toHaveCSS("outline-style", "none");
    });
  }
}

test("the prompt's outer keyboard focus is kept in Chromium forced colors", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 800 });
  await page.emulateMedia({ forcedColors: "active" });
  await page.goto("/studio");
  const { brief, prompt } = briefControls(page);
  await expect(prompt).toBeEditable();
  expect(await page.evaluate(() => matchMedia("(forced-colors: active)").matches)).toBe(true);
  await tabToPrompt(page);
  await expect(brief).toHaveCSS("outline-style", "solid");
  await expect(brief).toHaveCSS("outline-width", "2px");
  const { outlineColor, surfaceColor } = await brief.evaluate(node => {
    const style = getComputedStyle(node);
    return { outlineColor: style.outlineColor, surfaceColor: style.backgroundColor };
  });
  expect(outlineColor).not.toBe(surfaceColor);
  expect(outlineColor).not.toBe("rgba(0, 0, 0, 0)");
  await expect(prompt).toHaveCSS("outline-style", "none");
});

for (const width of [320, 1440]) {
  test(`the Studio prompt starts small and grows only as needed at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 });
    const requests: string[] = [];
    await page.route("**/api/generate**", route => {
      requests.push(route.request().method());
      return route.abort();
    });
    await page.goto("/studio");
    const prompt = page.getByRole("textbox", { name: "Release prompt", exact: true });
    const arrow = page.getByRole("button", { name: "Generate release kit", exact: true });
    await expect(prompt).toBeEditable();
    await expect(prompt).toHaveValue("");
    await expect(arrow).toHaveAttribute("title", "Generate release kit");
    const height = async () => (await prompt.boundingBox())!.height;
    const empty = await height();
    expect(empty).toBeLessThan(36);
    await prompt.fill("One line");
    await prompt.press("Enter");
    await prompt.press("Enter");
    await prompt.pressSequentially("Three lines");
    expect(await height()).toBeGreaterThan(empty + 20);
    await prompt.fill(Array.from({ length: 20 }, (_, i) => "Private note " + i).join("\n"));
    expect(await height()).toBeLessThanOrEqual(176);
    expect(await prompt.evaluate(node => node.scrollHeight)).toBeGreaterThan(await height());
    await prompt.fill("");
    expect(await height()).toBe(empty);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width);
    await prompt.fill("A short film set at a railway station. Write in Hindi.");
    const review = await openReleaseReview(page);
    await review.getByText("Release options", { exact: true }).click();
    await expect(review.getByRole("option", { name: "From prompt (Hindi)" })).toHaveCount(1);
    await review.getByRole("combobox", { name: "Output language" }).selectOption("en");
    await expect(review.getByRole("combobox", { name: "Output language" })).toHaveValue("en");
    await review.getByRole("button", { name: "Back to titles & copy", exact: true }).press("Enter");
    await expect(page.getByRole("heading", { name: "Titles & copy", exact: true })).toBeFocused();
    await page.getByRole("button", { name: "Back to brief", exact: true }).press("Enter");
    await expect(page.getByRole("heading", { name: "What are you releasing?", exact: true })).toBeFocused();
    await expect(prompt).toHaveValue("A short film set at a railway station. Write in Hindi.");
    expect(requests).toEqual([]);
  });
}
