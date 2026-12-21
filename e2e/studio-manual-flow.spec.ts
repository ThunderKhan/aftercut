import { readFile } from "node:fs/promises";
import { expect, test, type Page } from "@playwright/test";

async function countRecords(page: Page) {
  return page.evaluate(async () => {
    if (!(await indexedDB.databases()).some(db => db.name === "aftercut-guest")) return { projects: 0, kits: 0 };
    return new Promise<{ projects: number; kits: number }>((resolve, reject) => {
      const open = indexedDB.open("aftercut-guest");
      open.onerror = () => reject(open.error);
      open.onsuccess = () => {
        const db = open.result;
        const tx = db.transaction(["projects", "kits"], "readonly");
        const projects = tx.objectStore("projects").count();
        const kits = tx.objectStore("kits").count();
        tx.oncomplete = () => { db.close(); resolve({ projects: projects.result, kits: kits.result }); };
        tx.onabort = () => { db.close(); reject(tx.error); };
      };
    });
  });
}

for (const { width, height } of [{ width: 320, height: 430 }, { width: 1440, height: 850 }]) {
  test(`the release brief flows straight into references without implicit save or send at ${width}px`, async ({ page, context }) => {
    await page.setViewportSize({ width, height });
    await page.emulateMedia({ reducedMotion: "reduce" });
    const requests: string[] = [];
    await context.route("**/api/generate**", route => {
      requests.push(route.request().method());
      return route.abort();
    });
    await page.goto("/studio");
    const main = page.getByRole("main");
    const composer = main.getByRole("region", { name: "Release brief", exact: true });
    const prompt = composer.getByRole("textbox", { name: "Release prompt", exact: true });
    const references = main.getByRole("region", { name: "Reference files", exact: true });
    const arrow = composer.getByRole("button", { name: "Generate release kit", exact: true });
    const attach = references.getByRole("button", { name: "Attach files", exact: true });
    const activeStep = main.getByRole("list", { name: "Release progress", exact: true }).locator('[aria-current="step"]');
    const filename = "private-filming-notes.txt";
    const brief = "PRIVATE-BRIEF: The last scene occurs in a lighthouse.\nKeep the ending private.";
    await expect(activeStep).toHaveCount(1);
    await expect(activeStep).toContainText("Brief");
    await expect(main.getByRole("button", { name: /continue to titles|save draft/i })).toHaveCount(0);
    await expect(main).not.toContainText("Continue without sending or saving.");
    await expect(composer.locator("xpath=following-sibling::*[1]")).toHaveAttribute("aria-labelledby", "studio-reference-title");
    const gap = async () => {
      const form = (await composer.boundingBox())!;
      const files = (await references.boundingBox())!;
      return files.y - (form.y + form.height);
    };
    const expectedGap = await page.evaluate(() => Number.parseFloat(getComputedStyle(document.documentElement).fontSize));
    expect(Math.abs(await gap() - expectedGap)).toBeLessThanOrEqual(1);

    const initialRecords = await countRecords(page);
    await prompt.fill(brief);
    await arrow.focus();
    await page.keyboard.press("Tab");
    await expect(attach).toBeFocused();
    await references.getByLabel("Reference files", { exact: true }).setInputFiles({
      name: filename, mimeType: "text/plain", buffer: Buffer.from("PRIVATE-FILE: the ending is confidential."),
    });
    const file = references.getByText(filename, { exact: true });
    await expect(file).toBeVisible();
    expect(Math.abs(await gap() - expectedGap)).toBeLessThanOrEqual(1);

    await arrow.press("Enter");
    await expect(page.getByRole("status").filter({ hasText: "No models available here." })).toBeVisible();
    await expect(arrow).toBeFocused();
    await expect(page.locator(":modal")).toHaveCount(0);
    await expect(page).toHaveURL(/\/studio$/);
    await expect(prompt).toHaveValue(brief);
    await expect(file).toBeVisible();
    expect(await countRecords(page)).toEqual(initialRecords);
    expect(requests).toEqual([]);
  });
}

for (const width of [390, 1440]) {
  test(`the keyboard stepper preserves local-only authoring and export approval at ${width}px`, async ({ page, context }) => {
    await page.setViewportSize({ width, height: 820 });
    await page.emulateMedia({ reducedMotion: "reduce" });
    const requests: string[] = [];
    await context.route(/\/api\/(?:generate(?:\/models)?|credentials)(?:\?|$)/u, route => {
      requests.push(route.request().method());
      return route.abort();
    });
    await page.goto("/studio");
    const initial = await countRecords(page);
    const button = (name: string) => page.getByRole("button", { name, exact: true });
    const field = (name: string) => page.getByRole("textbox", { name, exact: true });
    const stepper = page.getByRole("list", { name: "Release progress", exact: true });
    const step = (name: string) => stepper.getByRole("button", { name, exact: true });
    const currentStep = stepper.locator('[aria-current="step"]');
    const content = {
      brief: "PRIVATE-BRIEF: Last frame is the old lighthouse",
      draftName: "Night watch rehearsal",
      title: "Night Watch | रात की पहरेदारी",
      description: "An independent short film about the night shift.",
    };

    await field("Release prompt").fill(content.brief);
    await expect(step("Review & export")).toBeDisabled();
    const manual = step("Titles & copy");
    await expect(manual).toHaveAccessibleDescription("Write your own release copy without a model");
    await manual.focus();
    await manual.press("Enter");
    await expect(page.getByRole("heading", { name: "Titles & copy", level: 1 })).toBeFocused();
    await expect(currentStep).toContainText("Titles & copy");
    await expect(page.getByText("Write your own release copy. Nothing is sent to a model.")).toBeVisible();
    await field("Title").fill(content.title);
    await field("Description").fill(content.description);
    await field("Hashtags").fill("#NightWatch #ShortFilm");
    await field("YouTube tags").fill("short film\nlighthouse");
    await expect(field("YouTube tags")).toHaveValue("short film\nlighthouse");
    expect(await countRecords(page)).toEqual(initial);

    await expect(button("Back to brief")).toHaveCount(0);
    await step("Brief").press("Enter");
    await expect(page.getByRole("heading", { name: "What are you releasing?", level: 1 })).toBeFocused();
    await expect(field("Release prompt")).toHaveValue(content.brief);
    await step("Review & export").press("Enter");
    await expect(page.getByRole("heading", { name: "Review & export", level: 1 })).toBeFocused();
    await expect(currentStep).toHaveCount(1);
    await expect(currentStep).toContainText("Review & export");
    await expect(button("Back to titles & copy")).toHaveCount(0);
    await expect(button("Save draft on this device")).toBeVisible();
    await expect(page.getByRole("region", { name: "Review and save this draft" })
      .getByText(content.title, { exact: true })).toBeVisible();
    await manual.press("Enter");
    await expect(page.getByRole("heading", { name: "Titles & copy", level: 1 })).toBeFocused();
    await expect(field("Title")).toHaveValue(content.title);
    await page.getByRole("region", { name: "Write your release copy", exact: true })
      .getByRole("button", { name: "Review & export", exact: true }).press("Enter");
    const draftName = field("Draft name (optional)");
    await expect(draftName).toHaveValue("");
    await draftName.fill(content.draftName);
    await expect(button("Download TXT")).toHaveCount(0);
    expect(await countRecords(page)).toEqual(initial);
    expect(requests).toEqual([]);

    await button("Save draft on this device").press("Enter");
    await expect(page).toHaveURL(/\/studio\/project\/[\da-f-]+\?view=review$/iu, { timeout: 30_000 });
    expect(await countRecords(page)).toEqual({ projects: initial.projects + 1, kits: initial.kits + 1 });
    await expect(button("Download TXT")).toHaveCount(0);
    await button("Approve for export").press("Enter");
    await expect(button("Download TXT")).toBeEnabled();

    await page.getByRole("link", { name: "View saved releases", exact: true }).click();
    await page.getByRole("main").getByRole("link", { name: content.draftName, exact: true }).click();
    await expect(button("Download TXT")).toBeEnabled();
    const requested = page.waitForEvent("download");
    await button("Download TXT").press("Enter");
    const download = await requested;
    const exported = await readFile(await download.path(), "utf-8");
    expect(exported).toContain(content.title);
    expect(exported).toContain(content.description);
    expect(exported).toContain("YouTube tags:\nshort film\nlighthouse\n");
    expect(exported).not.toContain(content.brief);
    expect(exported).not.toContain(content.draftName);
    expect(requests).toEqual([]);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width);
  });
}

test("the three stage controls reflow at enlarged text and slide only when motion is allowed", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 650 });
  await page.emulateMedia({ colorScheme: "dark", reducedMotion: "no-preference" });
  await page.goto("/studio");
  await page.addStyleTag({ content: "html { font-size: 200% !important; }" });
  const steps = page.getByRole("list", { name: "Release progress", exact: true });
  const titles = steps.getByRole("button", { name: "Titles & copy", exact: true });
  const marker = () => steps.evaluate(node => {
    const style = getComputedStyle(node, "::before");
    return { translate: new DOMMatrixReadOnly(style.transform).m41, duration: style.transitionDuration };
  });

  await expect(titles).toBeEnabled();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320);
  expect((await marker()).duration).toBe("0.17s");
  const slot = (await titles.boundingBox())!.width;
  await titles.press("Enter");
  await expect(page.getByRole("heading", { name: "Titles & copy", level: 1 })).toBeFocused();
  await expect.poll(async () => (await marker()).translate).toBeCloseTo(slot, 0);
  await expect(titles).toHaveCSS("color", "rgb(255, 255, 255)");
  await expect(titles.locator('[aria-hidden="true"]')).toHaveCSS("background-color", "rgb(236, 78, 2)");
  await expect(titles.locator('[aria-hidden="true"]')).toHaveCSS("color", "rgb(13, 13, 13)");
  await page.emulateMedia({ reducedMotion: "reduce" });
  await expect.poll(async () => (await marker()).duration).toBe("0s");
  const reviewStep = steps.getByRole("button", { name: "Review & export", exact: true });
  await expect(reviewStep).toBeDisabled();
  await expect(page.getByRole("region", { name: "Write your release copy" })
    .getByRole("button", { name: "Review & export" })).toBeDisabled();
  await page.getByRole("textbox", { name: "Title", exact: true }).fill("A new release");
  await reviewStep.press("Enter");
  await expect(page.getByRole("heading", { name: "Review & export", level: 1 })).toBeFocused();
  expect((await marker()).translate).toBeCloseTo(2 * slot, 0);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320);
});
