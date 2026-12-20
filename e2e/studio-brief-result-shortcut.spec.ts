import { expect, test, type Locator } from "@playwright/test";
import { mountQuickGeneration } from "./quick-generation-fixture";

async function expectOriginalArrow(button: Locator) {
  await expect(button).toHaveText("");
  await expect(button).toHaveCSS("border-radius", "50%");
  await expect(button.locator("svg")).toHaveCount(1);
  const box = await button.boundingBox();
  expect(box?.width).toBeGreaterThanOrEqual(44);
  expect(box?.height).toBe(box?.width);
}

test("Brief opens an existing kit with the original circular arrow and no new request", async ({ page, context }) => {
  test.setTimeout(90_000);
  await page.setViewportSize({ width: 390, height: 760 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  const { origin, checks, posts, denied } = await mountQuickGeneration(context, undefined, { ordinary: true });
  await page.goto(origin + "/studio");
  const stepper = page.getByRole("list", { name: "Release progress", exact: true });
  const brief = stepper.getByRole("button", { name: "Brief", exact: true });
  const privateText = "A private brief kept on this device.";
  const publicText = "A fictional short film about old streetlights.";
  await page.getByRole("textbox", { name: "Release prompt", exact: true }).fill(privateText);
  await page.getByRole("button", { name: "Choose model", exact: true }).click();
  const picker = page.getByRole("region", { name: "Choose a model", exact: true });
  await picker.getByRole("button", { name: "GPT-OSS 20B", exact: true }).click();
  await page.getByRole("textbox", { name: "Public topic", exact: true }).fill(publicText);
  const send = page.getByRole("button", { name: "Send to Groq and generate", exact: true });
  await expectOriginalArrow(send);
  await send.click();
  const generated = page.getByRole("region", { name: "Edit and approve this release", exact: true });
  const editedTitle = generated.getByRole("textbox", { name: "Selected title", exact: true });
  await expect(editedTitle).toBeEditable();
  await editedTitle.fill("Under the Streetlights");
  await brief.click();
  await page.getByRole("button", { name: "Choose model, selected GPT-OSS 20B", exact: true }).click();
  await picker.getByRole("button", { name: "Private brief (no model)", exact: true }).click();
  await expect(page.getByRole("textbox", { name: "Release prompt", exact: true })).toHaveValue(privateText);

  const review = page.getByRole("button", { name: "Review generated kit", exact: true });
  await expectOriginalArrow(review);
  await expect(review).toHaveAttribute("title", "Review generated kit");
  await expect(page.getByText("Review generated kit", { exact: true })).toHaveCount(0);
  await review.press("Enter");
  await expect(editedTitle).toHaveValue("Under the Streetlights");
  await brief.click();
  await page.setViewportSize({ width: 1440, height: 900 });
  await expectOriginalArrow(review);
  await review.click();
  await expect(editedTitle).toHaveValue("Under the Streetlights");
  expect(posts).toHaveLength(1); // The first deliberate Send only.
  expect(checks).toEqual(["/api/studio/provider-keys", "/api/studio/provider-ready"]);
  expect(denied).toEqual([]);
});
