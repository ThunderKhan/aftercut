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
