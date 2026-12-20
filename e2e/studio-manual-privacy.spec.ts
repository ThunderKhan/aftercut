import { expect, test, type Page } from "@playwright/test";

async function localDraftContents(page: Page) {
  return page.evaluate(async () => {
    if (!(await indexedDB.databases()).some(database => database.name === "aftercut-guest")) {
      return { projects: [], kits: [], artwork: [] };
    }
    return new Promise<{ projects: unknown[]; kits: unknown[]; artwork: unknown[] }>((resolve, reject) => {
      const open = indexedDB.open("aftercut-guest");
      open.onerror = () => reject(open.error);
      open.onsuccess = () => {
        const database = open.result;
        const transaction = database.transaction(["projects", "kits", "artwork"], "readonly");
        const projects = transaction.objectStore("projects").getAll();
        const kits = transaction.objectStore("kits").getAll();
        const artwork = transaction.objectStore("artwork").getAll();
        transaction.oncomplete = () => {
          database.close();
          resolve({ projects: projects.result, kits: kits.result, artwork: artwork.result });
        };
        transaction.onabort = () => { database.close(); reject(transaction.error); };
      };
    });
  });
}

test("manual stages send nothing and a failed save cannot leave an orphan draft or file", async ({ page, context }) => {
  const requests: string[] = [];
  await context.route(/\/api\/(?:generate(?:\/models)?|credentials)(?:\?|$)/u, route => {
    requests.push(route.request().method() + " " + route.request().url());
    return route.abort();
  });
  await page.addInitScript(() => {
    const add = IDBObjectStore.prototype.add;
    let failNextManualWrite = true;
    IDBObjectStore.prototype.add = function (this: IDBObjectStore, value: unknown, key?: IDBValidKey) {
      if (failNextManualWrite && this.name === "kits" && typeof value === "object" && value !== null &&
          "kind" in value && value.kind === "manual-copy-v1") {
        failNextManualWrite = false;
        throw new DOMException("Isolated manual draft write failure", "QuotaExceededError");
      }
      return key === undefined ? add.call(this, value) : add.call(this, value, key);
    };
  });
  await page.goto("/studio");
  const before = await localDraftContents(page);
  const brief = "Private camera notes before release.";
  const title = "A long walk home";
  const description = "A short film about walking home before sunrise.";
  const notes = "This ending stays out of any outgoing request.";
  await page.getByRole("textbox", { name: "Release prompt", exact: true }).fill(brief);
  const image = await page.evaluate(() => {
    const canvas = document.createElement("canvas");
    canvas.width = 24;
    canvas.height = 16;
    const drawing = canvas.getContext("2d")!;
    drawing.fillStyle = "#182345";
    drawing.fillRect(0, 0, 24, 16);
    return canvas.toDataURL("image/png").split(",")[1]!;
  });
  const references = page.getByRole("region", { name: "Reference files", exact: true });
  await references.getByLabel("Reference files", { exact: true }).setInputFiles([
    { name: "private-still.png", mimeType: "image/png", buffer: Buffer.from(image, "base64") },
    { name: "private-notes.txt", mimeType: "text/plain", buffer: Buffer.from(notes) },
  ]);
  await expect(references.getByText("private-notes.txt", { exact: true })).toBeVisible();
  expect(await localDraftContents(page)).toEqual(before);

  await page.getByRole("button", { name: "Titles & copy", exact: true }).click();
  await page.getByRole("textbox", { name: "Title", exact: true }).fill(title);
  await page.getByRole("textbox", { name: "Description", exact: true }).fill(description);
  expect(await localDraftContents(page)).toEqual(before);
  await page.getByRole("list", { name: "Release progress", exact: true })
    .getByRole("button", { name: "Review & export", exact: true }).click();
  const preview = page.getByRole("region", { name: "YouTube preview", exact: true });
  await expect(preview.getByText(title, { exact: true })).toBeVisible();
  await expect(preview.getByText(description, { exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: /Approve for export|Download as/ })).toHaveCount(0);

  const keepImage = page.getByRole("checkbox", { name: /Keep a resized still/ });
  const keepText = page.getByRole("checkbox", { name: /Keep text files in this browser/ });
  await expect(keepImage).not.toBeChecked();
  await expect(keepText).not.toBeChecked();
  await keepImage.check();
  await keepText.check();
  await page.getByRole("textbox", { name: "Draft name (optional)", exact: true }).fill("Walk home rehearsal");
  const save = page.getByRole("button", { name: "Save draft on this device", exact: true });
  expect(await localDraftContents(page)).toEqual(before);
  expect(requests).toEqual([]);

  await save.click();
  await expect(page.getByRole("alert").filter({ hasText: /The change was not saved/u })).toBeVisible();
  await expect(page).toHaveURL(/\/studio$/u);
  await expect(preview.getByText(title, { exact: true })).toBeVisible();
  await expect(keepImage).toBeChecked();
  await expect(keepText).toBeChecked();
  expect(await localDraftContents(page)).toEqual(before);

  await save.click();
  await expect(page).toHaveURL(/\/studio\/project\/[\da-f-]+\?view=review$/iu);
  const after = await localDraftContents(page);
  expect(after.projects).toHaveLength(before.projects.length + 1);
  expect(after.kits).toHaveLength(before.kits.length + 1);
  expect(after.artwork).toHaveLength(before.artwork.length + 1);
  expect(after.projects).toContainEqual(expect.objectContaining({
    topic: "Walk home rehearsal",
    textSources: [expect.objectContaining({ name: "private-notes.txt", text: notes })],
  }));
  expect(after.kits).toContainEqual(expect.objectContaining({
    kind: "manual-copy-v1",
    draft: expect.objectContaining({ title, description, origin: "manual", approvedRevision: null }),
  }));
  expect(requests).toEqual([]);
});
