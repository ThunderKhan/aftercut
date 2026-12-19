import { expect, type Page } from "@playwright/test";

export async function openReleaseReview(page: Page) {
  await page.getByRole("button", { name: "Generate release kit", exact: true }).click();
  const review = page.getByRole("dialog", { name: /^(Save draft on this device|Review what will be sent)$/ });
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
  if (!await save.isVisible()) await review.getByText("Save a local draft instead", { exact: true }).click();
  if (title) await review.getByRole("textbox", { name: "Draft name (optional)" }).fill(title);
  await save.click();
  await expect(page).toHaveURL(/\/studio\/project\/[\da-f-]+$/i);
}
