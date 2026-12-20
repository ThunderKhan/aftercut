import { expect, test, type Page } from "@playwright/test";

const noticeText = "No models available here.";

async function countLocalDrafts(page: Page) {
  return page.evaluate(async () => {
    if (!(await indexedDB.databases()).some(db => db.name === "aftercut-guest")) return 0;
    return new Promise<number>((resolve, reject) => {
      const open = indexedDB.open("aftercut-guest");
      open.onerror = () => reject(open.error);
      open.onsuccess = () => {
        const db = open.result;
        const read = db.transaction("projects", "readonly");
        const count = read.objectStore("projects").count();
        read.oncomplete = () => { db.close(); resolve(count.result); };
        read.onabort = () => { db.close(); reject(read.error); };
      };
    });
  });
}

for (const width of [320, 1440]) {
  test(`unavailable Quick generation only shows a status without opening or saving a draft, at ${width}px`, async ({ page, context }) => {
    await page.setViewportSize({ width, height: 800 });
    const posted: string[] = [];
    // The production test server is intentionally not connected to any provider.
    // Block the request as a second guard and count even an attempted dispatch.
    await context.route("**/api/generate**", route => {
      if (route.request().method() === "POST") posted.push(route.request().url());
      return route.abort();
    });
    await page.goto("/studio");

    const brief = page.getByRole("region", { name: "Release brief", exact: true });
    const prompt = brief.getByRole("textbox", { name: "Release prompt", exact: true });
    const firstLine = "A musician finds a forgotten cassette on her way home.";
    const secondLine = "Keep the ending private until release day.";
    const draftPrompt = firstLine + "\n" + secondLine;
    await prompt.fill(firstLine);
    const arrow = brief.getByRole("button", { name: "Generate release kit", exact: true });
    const referenceFiles = page.getByRole("region", { name: "Reference files", exact: true });

    // Enter is editing the local brief, not approval to send or to save.
    await prompt.press("End");
    await prompt.press("Enter");
    await expect(prompt).toHaveValue(firstLine + "\n");
    await expect(prompt).toBeFocused();
    await expect(page.locator(":modal")).toHaveCount(0);
    expect(posted).toEqual([]);
    await page.keyboard.insertText(secondLine);
    await expect(prompt).toHaveValue(draftPrompt);

    await arrow.scrollIntoViewIfNeeded();
    await arrow.focus();
    const initialLayout = [await brief.boundingBox(), await referenceFiles.boundingBox()];
    const draftCount = await countLocalDrafts(page);
    await arrow.press("Enter");
    const notice = page.getByRole("status").filter({ hasText: noticeText });
    await expect(notice).toHaveText(noticeText);
    await expect(notice).toBeVisible();
    await expect(notice).toHaveCSS("pointer-events", "none");
    await expect(arrow).toBeFocused();
    await expect(arrow).not.toHaveAttribute("aria-haspopup", /.+/);
    await expect(page.locator(":modal")).toHaveCount(0);
    await expect(page).toHaveURL(/\/studio$/);
    await expect(prompt).toHaveValue(draftPrompt);
    expect([await brief.boundingBox(), await referenceFiles.boundingBox()]).toEqual(initialLayout);
    expect(await countLocalDrafts(page)).toBe(draftCount);
    expect(posted).toEqual([]);

    const model = brief.getByRole("button", { name: "Choose model", exact: true });
    await model.press("Enter");
    const modelPicker = brief.getByRole("region", { name: "Choose a model", exact: true });
    await expect(modelPicker).toBeVisible();
    await model.press("Enter");
    await expect(modelPicker).toBeHidden();
    await expect(model).toBeFocused();
    await expect(prompt).toHaveValue(draftPrompt);

    await expect(page.locator("[aria-current=step]")).toHaveText(/Brief/);
    await expect(page.getByRole("button", { name: "Continue to titles & copy", exact: true })).toHaveCount(0);
    await expect(page.getByText("Continue without sending or saving.", { exact: true })).toHaveCount(0);
    await expect(page.getByRole("button", { name: /Save draft/ })).toHaveCount(0);
    await expect(page.getByRole("list", { name: "Release progress", exact: true })
      .getByRole("button", { name: "Review & export", exact: true })).toBeDisabled();
    await expect(page.locator(":modal")).toHaveCount(0);
    await expect(page.getByRole("textbox", { name: "Public topic", exact: true })).toHaveCount(0);
    await expect(page).toHaveURL(/\/studio$/);
    await expect(prompt).toHaveValue(draftPrompt);
    expect(await countLocalDrafts(page)).toBe(draftCount);
    expect(posted).toEqual([]);
  });
}


test("the no-model toast restarts on repeat, expires, and stays accessible on a short screen", async ({ page }) => {
  const now = new Date("2026-12-19T16:34:00Z");
  await page.clock.install({ time: now });
  await page.setViewportSize({ width: 320, height: 430 });
  await page.emulateMedia({ forcedColors: "active", reducedMotion: "reduce" });
  await page.goto("/studio");
  const brief = page.getByRole("region", { name: "Release brief", exact: true });
  await brief.getByRole("textbox", { name: "Release prompt", exact: true }).fill("A private film release.");
  const arrow = brief.getByRole("button", { name: "Generate release kit", exact: true });
  await arrow.scrollIntoViewIfNeeded();
  await arrow.focus();
  await page.clock.pauseAt(new Date(now.getTime() + 60_000));
  await arrow.press("Enter");
  const notice = page.getByRole("status").filter({ hasText: noticeText });
  await expect(notice).toHaveCount(1);
  await expect(notice).toHaveText(noticeText);
  await expect(notice).toBeVisible();
  const node = await notice.elementHandle();
  const bounds = (await notice.boundingBox())!;
  expect(bounds.x).toBeGreaterThanOrEqual(0);
  expect(bounds.x + bounds.width).toBeLessThanOrEqual(320);
  expect(bounds.y).toBeGreaterThanOrEqual(0);
  expect(bounds.y + bounds.height).toBeLessThanOrEqual(430);
  expect(await notice.evaluate(element => Number.parseFloat(getComputedStyle(element).borderTopWidth))).toBeGreaterThan(0);
  await expect(notice).toHaveCSS("animation-name", "none");
  await expect(notice).toHaveCSS("pointer-events", "none");
  await expect(arrow).toBeFocused();
  await page.clock.runFor(3_000);
  await arrow.press("Enter");
  await expect(notice).toHaveCount(1);
  expect(await notice.evaluate((current, original) => current === original, node)).toBe(true);
  await page.clock.runFor(3_000);
  await expect(notice).toBeVisible();
  await page.clock.runFor(2_100);
  await expect(notice).toHaveCount(0);
  await expect(page.locator(":modal")).toHaveCount(0);
  await expect(arrow).toBeFocused();

  await arrow.press("Enter");
  await expect(notice).toBeVisible();
  expect(await notice.evaluate((current, original) => current === original, node)).toBe(true);
  await page.clock.resume();
});
