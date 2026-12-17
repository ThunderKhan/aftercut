import { expect, test } from "@playwright/test";

for (const width of [390, 1440]) {
  test(`leaving a dirty release draft from the workspace at ${width}px requires a decision`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.goto("/studio/new");
    const topic = "Studio navigation check";
    const savedTitle = "Saved release title";
    const changedTitle = "Unsaved release title";
    await page.getByRole("textbox", { name: "Release topic" }).fill(topic);
    await page.getByRole("button", { name: "Create local draft" }).click();
    await expect(page).toHaveURL(/\/studio\/project\/[\da-f-]+$/i);
    const projectUrl = page.url();
    const title = page.getByRole("textbox", { name: "Title", exact: true });
    await title.fill(savedTitle);
    await page.getByRole("textbox", { name: "Description", exact: true }).fill("A working release note.");
    const save = page.getByRole("button", { name: "Save draft", exact: true });
    await save.click();
    await expect(page.getByRole("status").filter({ hasText: "Saved your copy to this browser." })).toBeVisible();
    await expect(save).toBeDisabled();
    await title.fill(changedTitle);

    const dialog = page.getByRole("dialog", { name: "Leave without saving?" });
    const keep = dialog.getByRole("button", { name: "Keep editing", exact: true });
    const brand = page.getByRole("link", { name: "Aftercut Studio projects", exact: true });
    const toolbar = page.getByRole("link", { name: "All projects", exact: true });

    await brand.press("Enter");
    await expect(dialog).toBeVisible();
    await expect(keep).toBeFocused();
    await page.keyboard.press("Escape");
    await expect(dialog).toBeHidden();
    await expect(brand).toBeFocused();
    await expect(page).toHaveURL(projectUrl);
    await expect(title).toHaveValue(changedTitle);

    await toolbar.press("Enter");
    await expect(dialog).toBeVisible();
    await keep.press("Enter");
    await expect(dialog).toBeHidden();
    await expect(toolbar).toBeFocused();
    await expect(title).toHaveValue(changedTitle);

    if (width < 896) await page.locator("details > summary").filter({ hasText: /^Workspace$/ }).press("Enter");
    const projects = page.getByRole("navigation", { name: "Workspace", exact: true })
      .getByRole("link", { name: "Projects", exact: true });
    await projects.press("Enter");
    await expect(dialog).toBeVisible();
    await dialog.getByRole("button", { name: "Discard and leave", exact: true }).press("Enter");
    await expect(page).toHaveURL(/\/studio$/);
    await page.getByRole("link", { name: topic, exact: true }).click();
    await expect(title).toHaveValue(savedTitle);
    await toolbar.press("Enter");
    await expect(page).toHaveURL(/\/studio$/);
    await expect(dialog).toHaveCount(0);
  });
}
