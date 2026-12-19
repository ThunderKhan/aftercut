import { expect, test } from "@playwright/test";
import { openReleaseReview } from "./local-release";

const newReleaseShortcut = "Control+Shift+O";

test("the Studio new-release shortcut protects a dirty brief and starts fresh only after discard", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/studio");
  const brief = page.getByRole("textbox", { name: "Release prompt", exact: true });
  const dialog = page.getByRole("dialog", { name: "Leave without saving?", exact: true });
  const keep = dialog.getByRole("button", { name: "Keep editing", exact: true });
  await brief.fill("Private notes I haven't saved");
  await expect(brief).toBeFocused();

  // Playwright delivers the shortcut to the page; this does not test a physical
  // keypress in a specific browser's chrome or override its reserved shortcuts.
  await page.keyboard.press(newReleaseShortcut);
  await expect(dialog).toBeVisible();
  await expect(keep).toBeFocused();
  await keep.press("Enter");
  await expect(dialog).toBeHidden();
  await expect(brief).toBeFocused();
  await expect(brief).toHaveValue("Private notes I haven't saved");
  await expect(page).toHaveURL(/\/studio$/);

  await page.keyboard.press(newReleaseShortcut);
  await expect(dialog).toBeVisible();
  await dialog.getByRole("button", { name: "Discard and leave", exact: true }).press("Enter");
  await expect(dialog).toBeHidden();
  await expect(page).toHaveURL(/\/studio$/);
  await expect(page.getByRole("heading", { name: "What are you releasing?", level: 1 })).toBeVisible();
  await expect(brief).toBeEditable();
  await expect(brief).toHaveValue("");
});

for (const width of [390, 1440]) {
  test(`the Studio new-release shortcut opens a clean composer from Projects at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.goto("/studio/projects");
    await expect(page.getByRole("heading", { name: "Releases", level: 1 })).toBeVisible();
    await expect(page.getByRole("heading", { name: "No local drafts yet.", exact: true })).toBeVisible();
    if (width === 390) {
      await expect(page.locator("details").filter({ has: page.locator("summary").filter({ hasText: /^Workspace$/ }) }))
        .toHaveJSProperty("open", false);
    }
    await page.keyboard.press(newReleaseShortcut);
    await expect(page).toHaveURL(/\/studio$/);
    await expect(page.getByRole("dialog", { name: "Leave without saving?", exact: true })).toBeHidden();
    await expect(page.getByRole("textbox", { name: "Release prompt", exact: true })).toHaveValue("");
  });
}

test("the Studio shortcut does not intercept modifier variants, repeats, IME, or native pickers", async ({ page }) => {
  await page.goto("/studio");
  const brief = page.getByRole("textbox", { name: "Release prompt", exact: true });
  const dialog = page.getByRole("dialog", { name: "Leave without saving?", exact: true });
  await brief.fill("Keep this draft.");
  for (const override of [
    { ctrlKey: false }, { shiftKey: false }, { metaKey: true }, { altKey: true }, { key: "P" },
    { isComposing: true }, { repeat: true },
  ] satisfies KeyboardEventInit[]) {
    const prevented = await brief.evaluate((target, init) => !target.dispatchEvent(new KeyboardEvent("keydown", {
      key: "O", ctrlKey: true, shiftKey: true, bubbles: true, cancelable: true, ...init,
    })), override);
    expect(prevented).toBe(false);
    await expect(dialog).toBeHidden();
  }
  const pickerPrevented = await brief.evaluate(target => {
    const picker = document.createElement("select");
    picker.add(new Option("Temporary option", "one"));
    target.insertAdjacentElement("afterend", picker);
    picker.focus();
    try {
      return !picker.dispatchEvent(new KeyboardEvent("keydown", {
        key: "O", ctrlKey: true, shiftKey: true, bubbles: true, cancelable: true,
      }));
    } finally {
      picker.remove();
    }
  });
  expect(pickerPrevented).toBe(false);
  await expect(dialog).toBeHidden();
  await expect(page).toHaveURL(/\/studio$/);
  await expect(brief).toHaveValue("Keep this draft.");
});

test("the Studio shortcut guards the manual review and does not navigate from Settings", async ({ page }) => {
  await page.goto("/studio");
  const brief = page.getByRole("textbox", { name: "Release prompt", exact: true });
  await brief.fill("Preserve this while reviewing");
  const review = await openReleaseReview(page);
  await page.keyboard.press(newReleaseShortcut);
  const guard = page.getByRole("dialog", { name: "Leave without saving?", exact: true });
  await expect(guard).toBeVisible();
  await guard.getByRole("button", { name: "Keep editing", exact: true }).click();
  await expect(review).toBeVisible();
  await review.getByRole("button", { name: "Back to titles & copy", exact: true }).click();
  await page.getByRole("button", { name: "Back to brief", exact: true }).click();
  await expect(brief).toHaveValue("Preserve this while reviewing");

  const settings = await page.context().newPage();
  await settings.goto("/settings");
  await expect(settings.getByRole("heading", { name: "Settings", level: 1 })).toBeVisible();
  const prevented = await settings.evaluate(() => !document.body.dispatchEvent(new KeyboardEvent("keydown", {
    key: "O", ctrlKey: true, shiftKey: true, bubbles: true, cancelable: true,
  })));
  expect(prevented).toBe(false);
  await settings.keyboard.press(newReleaseShortcut);
  await expect(settings).toHaveURL(/\/settings$/);
});
