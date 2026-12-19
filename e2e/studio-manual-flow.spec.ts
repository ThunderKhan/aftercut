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
  test(`manual release moves through three steps without sending or saving early at ${width}px`, async ({ page, context }) => {
    await page.setViewportSize({ width, height });
    await page.emulateMedia({ reducedMotion: "reduce" });
    const inference: string[] = [];
    await context.route("**/api/generate**", route => {
      inference.push(route.request().method());
      return route.abort();
    });
    await page.goto("/studio");
    const main = page.getByRole("main");
    const progress = main.getByRole("list", { name: "Release progress", exact: true });
    const activeStep = progress.locator('[aria-current="step"]');
    const briefHeading = main.getByRole("heading", { name: "What are you releasing?", exact: true });
    const copyHeading = main.getByRole("heading", { name: "Titles & copy", exact: true });
    const reviewHeading = main.getByRole("heading", { name: "Review & export", exact: true });
    const prompt = page.getByRole("textbox", { name: "Release prompt", exact: true });
    const references = page.getByRole("region", { name: "Reference files", exact: true });
    const arrow = main.getByRole("button", { name: "Generate release kit", exact: true });
    const continueButton = main.getByRole("button", { name: "Continue to titles & copy", exact: true });
    const goBackToBrief = main.getByRole("button", { name: "Back to brief", exact: true });
    const goBackToCopy = main.getByRole("button", { name: "Back to titles & copy", exact: true });
    const reviewButton = main.getByRole("button", { name: "Review & export", exact: true });
    const saveButton = main.getByRole("button", { name: "Save draft on this device", exact: true });
    const fileName = "private-filming-notes.txt";
    const briefText = "PRIVATE-BRIEF: The last scene occurs in a lighthouse.\nKeep the ending private.";
    const copy = [
      ["Title", "A Lantern at Midnight"],
      ["Description", "Watch an independent short about a lighthouse keeper."],
      ["Hashtags", "#ShortFilm"],
      ["YouTube tags", "independent film"],
    ] as const;

    async function expectStep(name: string) {
      await expect(activeStep).toHaveCount(1);
      await expect(activeStep).toContainText(name);
      await expect(page).toHaveURL(/\/studio$/);
      await expect(page.locator(":modal")).toHaveCount(0);
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width);
    }
    await expectStep("Brief");
    await expect(main.getByRole("button", { name: /save draft/i })).toHaveCount(0);
    await prompt.fill(briefText);
    await references.getByLabel("Reference files", { exact: true }).setInputFiles({
      name: fileName, mimeType: "text/plain", buffer: Buffer.from("PRIVATE-FILE: the ending is confidential."),
    });
    const file = references.getByText(fileName, { exact: true });
    await expect(file).toBeVisible();
    const initialRecords = await countRecords(page);
    await expect(continueButton).toHaveCount(1);
    const nextBox = (await continueButton.boundingBox())!;
    const arrowBox = (await arrow.boundingBox())!;
    const referenceBox = (await references.boundingBox())!;
    expect(nextBox.height).toBeGreaterThanOrEqual(44);
    expect(nextBox.y).toBeGreaterThanOrEqual(arrowBox.y + arrowBox.height - 1);
    expect(nextBox.y + nextBox.height).toBeLessThanOrEqual(referenceBox.y + 1);

    await arrow.focus();
    await page.keyboard.press("Tab");
    await expect(continueButton).toBeFocused();
    await continueButton.press("Enter");
    await expectStep("Titles & copy");
    await expect(copyHeading).toBeFocused();
    await expect(prompt).toHaveCount(0);
    await expect(saveButton).toHaveCount(0);
    expect(await countRecords(page)).toEqual(initialRecords);
    for (const [label, value] of copy) {
      const field = main.getByRole("textbox", { name: label, exact: true });
      await expect(field).toHaveValue("");
      await field.fill(value);
    }

    await goBackToBrief.press("Enter");
    await expectStep("Brief");
    await expect(briefHeading).toBeFocused();
    await expect(prompt).toHaveValue(briefText);
    await expect(file).toBeVisible();

    await continueButton.press("Enter");
    await expect(copyHeading).toBeFocused();
    for (const [label, value] of copy) await expect(main.getByRole("textbox", { name: label, exact: true })).toHaveValue(value);
    await reviewButton.press("Enter");
    await expectStep("Review & export");
    await expect(reviewHeading).toBeFocused();
    await expect(saveButton).toBeEnabled();
    expect(await countRecords(page)).toEqual(initialRecords);

    await goBackToCopy.press("Enter");
    await expect(copyHeading).toBeFocused();
    for (const [label, value] of copy) await expect(main.getByRole("textbox", { name: label, exact: true })).toHaveValue(value);
    await reviewButton.press("Enter");
    await expect(reviewHeading).toBeFocused();
    expect(inference).toEqual([]);

    await saveButton.press("Enter");
    await expect(page).toHaveURL(/\/studio\/project\/[\da-f-]+\?view=review$/i);
    expect(await countRecords(page)).toEqual({ projects: initialRecords.projects + 1, kits: initialRecords.kits + 1 });
    await page.getByRole("button", { name: "Release copy", exact: true }).click();
    for (const [label, value] of copy) await expect(page.getByRole("textbox", { name: label, exact: true })).toHaveValue(value);
    await page.getByRole("button", { name: "Brief & artwork", exact: true }).click();
    await page.getByText("Release context", { exact: true }).click();
    await expect(page.getByRole("textbox", { name: "Creative brief", exact: true })).toHaveValue(briefText);
    expect(inference).toEqual([]);
  });
}
