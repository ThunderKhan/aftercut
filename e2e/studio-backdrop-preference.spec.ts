import { expect, test } from "@playwright/test";
import { mountQuickGeneration } from "./quick-generation-fixture";

test("Appearance pauses the same Studio backdrop and cannot override Reduced Motion", async ({ context, page }) => {
  test.setTimeout(100_000);
  const { origin, checks, posts, denied } = await mountQuickGeneration(context);
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.goto(origin + "/studio");
  const backdrop = page.locator("[data-studio-exact-pewter]");
  await expect(backdrop).toHaveAttribute("data-studio-exact-pewter", "play");
  const canvas = backdrop.locator("canvas");
  await expect(canvas).toHaveCount(1);
  const original = await canvas.elementHandle();

  const settings = await context.newPage();
  await settings.goto(origin + "/settings");
  const pause = settings.getByRole("checkbox", { name: "Pause Studio background motion", exact: true });
  await expect(pause).not.toBeChecked();
  await pause.press("Space");
  await expect(pause).toBeChecked();
  await expect(backdrop).toHaveAttribute("data-studio-exact-pewter", "still");
  await settings.reload();
  await expect(pause).toBeChecked();

  const steps = page.getByRole("list", { name: "Release progress" });
  await steps.getByRole("button", { name: "Titles & copy", exact: true }).press("Enter");
  await steps.getByRole("button", { name: "Review & export", exact: true }).press("Enter");
  await expect(page.getByRole("heading", { name: "Review & export", level: 1 })).toBeFocused();
  await expect(page.getByRole("region", { name: "Review and save this draft" }).getByRole("button", { name: "Edit copy", exact: true })).toBeVisible();
  expect(await canvas.evaluate((node, initial) => node === initial, original)).toBe(true);
  await expect(backdrop).toHaveAttribute("data-studio-exact-pewter", "still");

  await pause.press("Space");
  await expect(pause).not.toBeChecked();
  // Review stays quiet even when motion is enabled. Return to an empty Brief to resume.
  await expect(backdrop).toHaveAttribute("data-studio-exact-pewter", "still");
  await steps.getByRole("button", { name: "Brief", exact: true }).press("Enter");
  await expect(backdrop).toHaveAttribute("data-studio-exact-pewter", "play");
  expect(await canvas.evaluate((node, initial) => node === initial, original)).toBe(true);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await expect(backdrop).toHaveAttribute("data-studio-exact-pewter", "still");
  expect(checks).toEqual([]);
  expect(posts).toEqual([]);
  expect(denied).toEqual([]);
});
