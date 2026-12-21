import { expect, test } from "@playwright/test";
import { seedBrowserDraft } from "./local-release";

for (const width of [390, 1440]) {
  test(`leaving a dirty release draft from the workspace at ${width}px requires a decision`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.goto("/studio");
    const topic = "Studio navigation check";
    const savedTitle = "Saved release title";
    const changedTitle = "Unsaved release title";
    await seedBrowserDraft(page, { title: topic, prompt: "Working copy test." });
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
    async function openBrand() {
      const expand = page.getByRole("button", { name: "Expand sidebar", exact: true });
      if (width >= 896 && await expand.isVisible()) await expand.click();
      return page.getByRole("link", { name: "Aftercut Studio home", exact: true });
    }
    const brand = await openBrand();
    const toolbar = page.getByRole("link", { name: "View saved releases", exact: true });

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
      .getByRole("link", { name: "Saved releases", exact: true });
    await projects.press("Enter");
    await expect(dialog).toBeVisible();
    await dialog.getByRole("button", { name: "Discard and leave", exact: true }).press("Enter");
    await expect(page).toHaveURL(/\/studio\/projects$/);
    await page.getByRole("link", { name: topic, exact: true }).click();
    await expect(title).toHaveValue(savedTitle);
    await toolbar.press("Enter");
    await expect(page).toHaveURL(/\/studio\/projects$/);
    await expect(dialog).toHaveCount(0);

    await page.getByRole("link", { name: topic, exact: true }).click();
    await title.fill(changedTitle);
    await openBrand();
    await brand.press("Enter");
    await expect(keep).toBeFocused();
    await dialog.getByRole("button", { name: "Discard and leave", exact: true }).press("Enter");
    await expect(page).toHaveURL(/\/studio$/);
    await expect(page.getByRole("heading", { name: "What are you releasing?", level: 1 })).toBeVisible();
    await expect(page.getByRole("textbox", { name: "Release prompt", exact: true })).toHaveValue("");
  });
}

for (const width of [390, 1440]) {
  test(`an unsaved new brief stays in place unless discarded at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.goto("/studio");
    const projects = page.getByRole("navigation", { name: "Workspace", exact: true })
      .getByRole("link", { name: "Saved releases", exact: true });
    async function openWorkspaceIfNeeded() {
      if (width < 896) {
        const menu = page.locator("details").filter({ has: page.locator("summary").filter({ hasText: /^Workspace$/ }) });
        if (await menu.getAttribute("open") === null) await menu.locator("summary").press("Enter");
      }
    }
    const dialog = page.getByRole("dialog", { name: "Leave without saving?" });
    await openWorkspaceIfNeeded();
    await projects.click();
    await expect(page).toHaveURL(/\/studio\/projects$/);
    await expect(dialog).toHaveCount(0);
    await page.getByRole("main").getByRole("link", { name: "New release", exact: true }).click();
    const brief = page.getByRole("textbox", { name: "Release prompt", exact: true });
    await brief.fill("Private working notes");
    const expand = page.getByRole("button", { name: "Expand sidebar", exact: true });
    if (width >= 896 && await expand.isVisible()) await expand.click();
    const brand = page.getByRole("link", { name: "Aftercut Studio home", exact: true });
    const keep = dialog.getByRole("button", { name: "Keep editing", exact: true });

    await brand.press("Enter");
    await expect(dialog).toBeHidden();
    await expect(brief).toHaveValue("Private working notes");
    await expect(page).toHaveURL(/\/studio$/);

    await openWorkspaceIfNeeded();
    await projects.press("Enter");
    await expect(keep).toBeFocused();
    await keep.press("Enter");
    await expect(projects).toBeFocused();
    await expect(brief).toHaveValue("Private working notes");

    await projects.press("Enter");
    await expect(keep).toBeFocused();
    await dialog.getByRole("button", { name: "Discard and leave", exact: true }).press("Enter");
    await expect(page).toHaveURL(/\/studio\/projects$/);
    await page.getByRole("main").getByRole("link", { name: "New release", exact: true }).click();
    await expect(brief).toHaveValue("");
  });
}

test("a selected still counts as unsaved even when the title is empty", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/studio");
  const bits = await page.evaluate(() => {
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = 8;
    const drawing = canvas.getContext("2d")!;
    drawing.fillStyle = "#234578";
    drawing.fillRect(0, 0, 8, 8);
    return canvas.toDataURL().split(",")[1];
  });
  const chooser = page.waitForEvent("filechooser");
  const references = page.getByRole("region", { name: "Reference files", exact: true });
  await references.getByRole("button", { name: "Attach files", exact: true }).click();
  await (await chooser).setFiles({ name: "local-still.png", mimeType: "image/png", buffer: Buffer.from(bits!, "base64") });
  await expect(references.getByText("local-still.png", { exact: true })).toBeVisible();
  await page.getByRole("navigation", { name: "Workspace", exact: true }).getByRole("link", { name: "Saved releases", exact: true }).click();
  const dialog = page.getByRole("dialog", { name: "Leave without saving?" });
  await expect(dialog).toBeVisible();
  await dialog.getByRole("button", { name: "Keep editing", exact: true }).click();
  await expect(references.getByText("local-still.png", { exact: true })).toBeVisible();
  await expect(page.getByRole("textbox", { name: "Release prompt", exact: true })).toHaveValue("");
});

test("an unsaved reference file blocks the New release shortcut until discarded on a short phone", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 430 });
  await page.goto("/studio");
  const prompt = page.getByRole("textbox", { name: "Release prompt", exact: true });
  const references = page.getByRole("region", { name: "Reference files", exact: true });
  const attach = references.getByRole("button", { name: "Attach files", exact: true });
  const filename = "private-release-notes.txt";
  await expect(attach).toBeEnabled();
  await references.getByLabel("Reference files", { exact: true }).setInputFiles({
    name: filename, mimeType: "text/plain", buffer: Buffer.from("PRIVATE: keep the release details local."),
  });
  const file = references.getByText(filename, { exact: true });
  await expect(file).toBeVisible();
  await expect(prompt).toHaveValue("");
  const dialog = page.getByRole("dialog", { name: "Leave without saving?", exact: true });
  const keep = dialog.getByRole("button", { name: "Keep editing", exact: true });

  await attach.press("Control+Shift+O");
  await expect(keep).toBeFocused();
  await expect(dialog).toHaveAccessibleDescription("Your release prompt, copy, and attached files will be lost if you leave.");
  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
  await expect(attach).toBeFocused();
  await expect(file).toBeVisible();

  await attach.press("Control+Shift+O");
  await expect(keep).toBeFocused();
  await dialog.getByRole("button", { name: "Discard and leave", exact: true }).press("Enter");
  await expect(page.getByRole("heading", { name: "What are you releasing?", exact: true })).toBeVisible();
  await expect(prompt).toBeFocused();
  await expect(prompt).toHaveValue("");
  await expect(file).toHaveCount(0);
});

test("Brief omits extra controls and a new manual draft is not autosaved", async ({ page }) => {
  await page.goto("/studio");
  const brief = page.getByRole("textbox", { name: "Release prompt", exact: true });
  for (const name of ["Write without AI", "Draft recovery", "Enable tab autosave"]) {
    await expect(page.getByText(name, { exact: true })).toHaveCount(0);
  }
  await brief.fill("Fictional moon landing");
  await page.getByRole("button", { name: "Titles & copy", exact: true }).press("Enter");
  await expect(page.getByRole("region", { name: "Write your release copy" })).toBeVisible();
  page.once("dialog", dialog => dialog.accept());
  await page.reload();
  await expect(brief).toHaveValue("");
  expect(await page.evaluate(() => sessionStorage.getItem("aftercut:studio:tab-text:v1"))).toBeNull();
});

test("editing a new brief leaves a previous tab backup untouched", async ({ page }) => {
  const key = "aftercut:studio:tab-text:v1";
  const previous = JSON.stringify({ brief: "Previous session text", topic: "", name: "",
    manual: { title: "", description: "", hashtags: "", tags: "" }, generated: null });
  await page.goto("/studio");
  await page.evaluate(({ key, previous }) => sessionStorage.setItem(key, previous), { key, previous });
  await page.reload();
  const brief = page.getByRole("textbox", { name: "Release prompt", exact: true });
  await expect(brief).toHaveValue("");
  await brief.fill("Separate working copy");
  page.once("dialog", dialog => dialog.accept());
  await page.reload();
  await expect(brief).toHaveValue("");
  expect(await page.evaluate(key => sessionStorage.getItem(key), key)).toBe(previous);
});
