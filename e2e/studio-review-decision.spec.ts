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
  test(`unavailable Quick generation only shows a status, with separate local save, at ${width}px`, async ({ page, context }) => {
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
    const saveDraft = brief.getByRole("button", { name: "Save draft", exact: true });
    const referenceFiles = page.getByRole("region", { name: "Reference files", exact: true });
    const review = page.getByRole("dialog", { name: "Save draft on this device", exact: true });
    const heading = review.getByRole("heading", { name: "Save draft on this device", exact: true });
    const save = review.getByRole("button", { name: "Save draft on this device", exact: true });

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

    await saveDraft.press("Enter");
    await expect(notice).toHaveCount(0);
    await expect(review).toBeVisible();
    await expect(heading).toBeFocused();
    await expect(review.getByText(/Quick generation isn’t available here/)).toHaveCount(0);
    await expect(save).toBeVisible();
    await expect(save).toBeEnabled();
    await expect(review.getByRole("button", { name: "Send and generate" })).toHaveCount(0);
    await expect(review.getByRole("textbox", { name: "Public topic" })).toHaveCount(0);
    const back = review.getByRole("button", { name: "Back to prompt", exact: true });
    await expect(back).toHaveText("Back");
    const note = review.getByText("Links open in new tabs", { exact: true });
    await expect(note).toHaveCount(1);
    await expect(note).toBeVisible();
    const saveBox = (await save.boundingBox())!;
    await save.focus();
    for (const [name, href] of [
      ["Sign in", "/login"],
      ["Owner setup", "https://github.com/ThunderKhan/aftercut/blob/main/docs/BYOK-OWNER-PREVIEW.MD"],
      ["Settings", "/settings"],
    ] as const) {
      const link = review.getByRole("link", { name: name + " (opens in a new tab)", exact: true });
      await expect(link).toBeVisible();
      await expect(link).toHaveAttribute("href", href);
      await expect(link).toHaveAttribute("target", "_blank");
      await expect(link).toHaveAttribute("rel", /noopener/);
      const box = (await link.boundingBox())!;
      expect(box.y).toBeGreaterThanOrEqual(saveBox.y + saveBox.height);
      expect(box.height).toBeGreaterThanOrEqual(44);
      await page.keyboard.press("Tab");
      await expect(link).toBeFocused();
    }
    expect(await review.evaluate(node => node.scrollWidth <= node.clientWidth)).toBe(true);

    await page.keyboard.press("Escape");
    await expect(review).toBeHidden();
    await expect(saveDraft).toBeFocused();
    await expect(prompt).toHaveValue(draftPrompt);

    const model = brief.getByRole("button", { name: "Choose model", exact: true });
    await model.press("Enter");
    const modelPicker = brief.getByRole("region", { name: "Choose a model", exact: true });
    await expect(modelPicker).toBeVisible();
    await expect(review).toBeHidden();
    await model.press("Enter");
    await expect(modelPicker).toBeHidden();
    await expect(model).toBeFocused();
    await expect(prompt).toHaveValue(draftPrompt);

    await saveDraft.press("Enter");
    await expect(heading).toBeFocused();
    await expect(modelPicker).toBeHidden();
    await back.press("Enter");
    await expect(review).toBeHidden();
    await expect(saveDraft).toBeFocused();
    await saveDraft.press("Enter");
    await review.getByRole("textbox", { name: "Draft name (optional)", exact: true }).fill("Cassette rehearsal");
    await save.click();
    await expect(page).toHaveURL(/\/studio\/project\/[\da-f-]+$/i);
    await expect(page.getByRole("heading", { name: "Cassette rehearsal", level: 1 })).toBeVisible();
    await page.getByRole("button", { name: "Brief & artwork", exact: true }).click();
    await page.getByText("Release context", { exact: true }).click();
    await expect(page.getByRole("textbox", { name: "Creative brief", exact: true })).toHaveValue(draftPrompt);
    expect(await countLocalDrafts(page)).toBe(draftCount + 1);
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
