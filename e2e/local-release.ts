import { expect, type Page } from "@playwright/test";

export async function openReleaseReview(page: Page) {
  await page.getByRole("button", { name: "Generate release kit", exact: true }).click();
  const review = page.getByRole("dialog", { name: "Review before generating" });
  await expect(review).toBeVisible();
  return review;
}

export async function saveBrowserDraft(page: Page, { title, prompt, format }:
  { title?: string; prompt?: string; format?: string } = {}) {
  if (prompt !== undefined) await page.getByRole("textbox", { name: "Release prompt", exact: true }).fill(prompt);
  const review = await openReleaseReview(page);
  if (format) {
    await review.getByText("Release options", { exact: true }).click();
    await review.getByRole("combobox", { name: "Release format" }).selectOption(format);
  }
  await review.getByText("Write manually", { exact: true }).click();
  if (title) await review.getByRole("textbox", { name: "Draft name (optional)" }).fill(title);
  await review.getByRole("button", { name: "Save local draft" }).click();
  await expect(page).toHaveURL(/\/studio\/project\/[\da-f-]+$/i);
}
