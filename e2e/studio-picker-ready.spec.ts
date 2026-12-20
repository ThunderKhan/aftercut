import { expect, test } from "@playwright/test";
import { mountQuickGeneration } from "./quick-generation-fixture";

test.use({ hasTouch: true, actionTimeout: 12_000 });

test("one explicit check puts a verified model in reach on a short phone", async ({ page, context }) => {
  await page.setViewportSize({ width: 320, height: 540 });
  await page.emulateMedia({ colorScheme: "dark", reducedMotion: "reduce" });
  const { origin, checks, posts, denied } = await mountQuickGeneration(context);
  await page.goto(origin + "/studio");
  const brief = page.getByRole("textbox", { name: "Release prompt" });
  const privateBrief = "A private editing note, not sent to a provider.";
  await brief.fill(privateBrief);
  const trigger = page.getByRole("button", { name: "Choose model", exact: true });
  await expect(trigger).toBeEnabled();
  await trigger.tap();
  const picker = page.getByRole("region", { name: "Choose a model", exact: true });
  const check = page.getByRole("button", { name: "Check saved model access", exact: true });
  await expect(check).toBeVisible();
  expect(checks).toEqual([]);
  await check.focus();
  await check.press("Enter");

  await expect(page.locator("#studio-brief-model-status")).toHaveText("1 verified model");
  expect(checks).toEqual(["/api/generate"]);
  await expect(picker.getByRole("heading", { level: 3 }).first()).toHaveText("Groq");
  const row = picker.getByRole("button", { name: "GPT-OSS 20B", exact: true });
  await expect(row).toBeFocused();
  expect(await row.evaluate(element => {
    const bounds = element.getBoundingClientRect();
    return element.contains(document.elementFromPoint(bounds.left + bounds.width / 2, bounds.top + bounds.height / 2));
  })).toBe(true);
  expect((await row.boundingBox())!.height).toBeGreaterThanOrEqual(44);
  await expect(picker.getByRole("button", { name: "Gemini 3.8 Flash", exact: true })).toBeDisabled();
  await expect(picker.getByRole("radio", { name: "Quick", exact: true })).toBeChecked();
  await expect(picker.getByRole("radio", { name: "Deep", exact: true })).toBeDisabled();
  await expect(picker).toHaveCSS("animation-name", "none");
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320);
  await expect(row).toBeEnabled();
  await row.tap();
  await expect(picker).toBeHidden();
  await expect(page.getByRole("textbox", { name: "Public topic", exact: true })).toHaveValue("");
  await page.getByRole("button", { name: "Choose model, selected GPT-OSS 20B", exact: true }).tap();
  await picker.getByRole("button", { name: "Private brief (no model)", exact: true }).tap();
  await expect(brief).toHaveValue(privateBrief);
  expect(posts).toEqual([]);
  expect(denied).toEqual([]);
});
