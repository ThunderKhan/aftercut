import { expect, type Page } from "@playwright/test";

export async function openReleaseReview(page: Page) {
  await page.getByRole("button", { name: "Continue to titles & copy", exact: true }).click();
  await page.getByRole("button", { name: "Review & export", exact: true }).click();
  const review = page.getByRole("region", { name: "Review and save this draft", exact: true });
  await expect(review).toBeVisible();
  return review;
}

export async function saveBrowserDraft(page: Page, { title, prompt, format }:
  { title?: string; prompt?: string; format?: string } = {}) {
  if (prompt !== undefined) await page.getByRole("textbox", { name: "Release prompt", exact: true }).fill(prompt);
  const review = await openReleaseReview(page);
  if (format) {
    const releaseFormat = review.getByRole("combobox", { name: "Release format", exact: true });
    if (!await releaseFormat.isVisible()) await review.getByText("Release options", { exact: true }).click();
    await releaseFormat.selectOption(format);
  }
  const save = review.getByRole("button", { name: "Save draft on this device", exact: true });
  if (title) await review.getByRole("textbox", { name: "Draft name (optional)" }).fill(title);
  await save.click();
  await expect(page).toHaveURL(/\/studio\/project\/[\da-f-]+\?view=review$/i);
  // Callers use this helper to prepare a saved draft for a later editing scenario.
  await page.goto(new URL(page.url()).pathname);
}
