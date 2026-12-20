import { expect, test, type Page } from "@playwright/test";
import { chooseQuickFixtureModel, mountQuickGeneration } from "./quick-generation-fixture";

const privateBrief = "PRIVATE-BRIEF: don't reveal the ending.";
const privateFile = "PRIVATE-FILE: full reveal.";
const publicTopic = "A musician hears an old recording.";
const selectedTitle = "The Last Tape | आखिरी टेप";
const editedDescription = "A short film about an old reel.";

async function countSaved(page: Page) {
  return page.evaluate(async () => {
    if (!(await indexedDB.databases()).some(database => database.name === "aftercut-guest")) return [];
    return new Promise<unknown[]>((resolve, reject) => {
      const open = indexedDB.open("aftercut-guest");
      open.onerror = () => reject(open.error);
      open.onsuccess = () => {
        const database = open.result;
        const txn = database.transaction(["projects", "kits", "artwork"], "readonly");
        const data = ["projects", "kits", "artwork"].map(store => txn.objectStore(store).getAll());
        txn.oncomplete = () => { database.close(); resolve(data.map(request => request.result)); };
        txn.onabort = () => { database.close(); reject(txn.error); };
      };
    });
  });
}

// The deployed route is intentionally incapable of this ready state without
// an authorized owner. Exercise the real components and IndexedDB on an isolated
// synthetic origin with network denied, not by switching on the production gate.
test("approved generated copy can become an independent approved browser draft", async ({ page, context }) => {
  test.setTimeout(90_000);
  const { fixture, origin, posts, denied, grant, accountStamp } = await mountQuickGeneration(context, {
    latencyMs: 137, usage: { inputTokens: 0, outputTokens: 44 },
  });

  await page.setViewportSize({ width: 390, height: 820 });
  await page.emulateMedia({ colorScheme: "dark" });
  await page.addInitScript(() => {
    const add = IDBObjectStore.prototype.add;
    let fail = true;
    IDBObjectStore.prototype.add = function (this: IDBObjectStore, value: unknown, key?: IDBValidKey) {
      if (fail && this.name === "kits") {
        fail = false;
        throw new DOMException("Synthetic write failure", "QuotaExceededError");
      }
      return key === undefined ? add.call(this, value) : add.call(this, value, key);
    };
  });
  await page.goto(origin + "/studio");
  const button = (name: string) => page.getByRole("button", { name, exact: true });
  await page.getByRole("textbox", { name: "Release prompt", exact: true }).fill(privateBrief);
  await page.getByRole("region", { name: "Reference files", exact: true }).getByLabel("Reference files", { exact: true })
    .setInputFiles({ name: "private.txt", mimeType: "text/plain", buffer: Buffer.from(privateFile) });
  await expect(page.getByText("private.txt", { exact: true })).toBeVisible();
  await chooseQuickFixtureModel(page);
  await page.getByRole("textbox", { name: "Public topic", exact: true }).fill(publicTopic);
  const saveName = "Save a copy to this device";
  expect(posts).toEqual([]);
  await expect(page.getByText("Generation details", { exact: true })).toHaveCount(0);
  await button("Send to Groq and generate").click();
  const generated = page.getByRole("region", { name: "Edit and approve this release" });
  await expect(generated.getByRole("button", { name: "Review & export", exact: true })).toBeEnabled();
  expect(posts).toHaveLength(1);
  expect(JSON.stringify(posts)).not.toContain(privateBrief);
  expect(JSON.stringify(posts)).not.toContain(privateFile);
  for (const omitted of ["Submitted topic", "Generation details", "137 ms", "Input tokens", "Output tokens"]) {
    await expect(page.getByText(omitted, { exact: true })).toHaveCount(0);
  }

  await page.getByLabel("Selected title", { exact: true }).fill(selectedTitle);
  await page.getByLabel("Description", { exact: true }).fill(editedDescription);
  await generated.getByRole("button", { name: "Review & export", exact: true }).click();
  await expect(button(saveName)).toHaveCount(0);
  await button("Approve for export").click();
  await expect(button(saveName)).toBeEnabled();
  const before = await countSaved(page);

  await button(saveName).click();
  await expect(page.getByRole("status").filter({ hasText: "This browser could not save the draft." })).toBeVisible();
  await expect(page.getByRole("link", { name: /Open browser draft/ })).toHaveCount(0);
  expect(JSON.stringify(await countSaved(page))).not.toContain(selectedTitle);

  // Two synchronous activations must create only one row even before repaint.
  await button(saveName).evaluate(el => { (el as HTMLButtonElement).click(); (el as HTMLButtonElement).click(); });
  await expect(button("Saved to this device")).toBeDisabled();
  expect((before.flat()).length).toBe(0);
  const [projects, kits, artwork] = await countSaved(page);
  if (!Array.isArray(projects) || !Array.isArray(kits) || !Array.isArray(artwork)) {
    throw new Error("Expected the three IndexedDB store snapshots after saving the draft.");
  }
  expect(projects).toHaveLength(1);
  expect(kits).toHaveLength(1);
  expect(artwork).toHaveLength(0);
  expect(projects[0]).not.toHaveProperty("releaseContext");
  expect(projects[0]).not.toHaveProperty("textSources");
  expect(kits[0]).toMatchObject({ draft: { title: selectedTitle, description: editedDescription, revision: expect.any(String) } });
  expect(kits[0].draft.approvedRevision).toBe(kits[0].draft.revision);
  expect(kits[0].inputRevision).toBe(projects[0].revision);
  expect(kits[0].ownerId).toBe(projects[0].owner.id);
  const persisted = JSON.stringify({ projects, kits });
  for (const forbidden of [privateBrief, privateFile, publicTopic, grant.model, accountStamp, fixture.generation.id, fixture.kit.titles[1]!.text]) {
    expect(persisted).not.toContain(forbidden);
  }

  const popup = page.waitForEvent("popup");
  await page.getByRole("link", { name: /Open browser draft/ }).click();
  const draft = await popup;
  await draft.waitForURL(origin + "/studio/project/*");
  await expect(draft.getByRole("textbox", { name: "Title", exact: true })).toHaveValue(selectedTitle, { timeout: 20_000 });
  await expect(draft.getByText("Generation details", { exact: true })).toHaveCount(0);
  await expect(draft.getByRole("textbox", { name: "Description", exact: true })).toHaveValue(editedDescription);
  await draft.getByRole("button", { name: "Review & export", exact: true }).click();
  await expect(draft.getByRole("button", { name: "Download TXT", exact: true })).toBeEnabled();
  await draft.getByRole("button", { name: "Release copy", exact: true }).click();
  await draft.getByRole("textbox", { name: "Title", exact: true }).fill("A revised title");
  await draft.getByRole("button", { name: "Review & export", exact: true }).click();
  await expect(draft.getByRole("button", { name: "Download TXT", exact: true })).toHaveCount(0);
  await expect(draft.getByRole("button", { name: "Approve for export", exact: true })).toBeVisible();
  await expect(button("Saved to this device")).toBeVisible();
  expect(posts).toHaveLength(1);
  expect(denied).toEqual([]);
});

test("returned copy keeps submitted topics and generation receipts out of the editor", async ({ page, context }) => {
  test.setTimeout(90_000);
  const { origin, posts, denied, grant } = await mountQuickGeneration(context, undefined, { ordinary: true });
  await page.emulateMedia({ colorScheme: "light" });
  await page.goto(origin + "/studio");
  const button = (name: string) => page.getByRole("button", { name, exact: true });
  await button("Choose model").click();
  const picker = page.getByRole("region", { name: "Choose a model", exact: true });
  await picker.getByRole("button", { name: "GPT-OSS 20B", exact: true }).click();
  const editor = page.getByRole("textbox", { name: "Public topic", exact: true });
  await editor.fill(publicTopic);
  await button("Send to Groq and generate").click();
  const generated = page.getByRole("region", { name: "Edit and approve this release" });
  await expect(generated.getByRole("textbox", { name: "Selected title", exact: true })).toBeEditable();
  await generated.getByRole("button", { name: "Review & export", exact: true }).click();
  await expect(generated.getByRole("button", { name: "Approve for export", exact: true })).toBeVisible();
  for (const omitted of ["Submitted topic", "Generation details"]) {
    await expect(page.getByText(omitted, { exact: true })).toHaveCount(0);
  }
  await expect(page.getByText(/^Generated for\b/i)).toHaveCount(0);
  for (const internal of [grant.model, publicTopic]) {
    await expect(generated.getByText(internal, { exact: true })).toHaveCount(0);
  }
  await page.getByRole("list", { name: "Release progress" }).getByRole("button", { name: "Brief", exact: true }).click();
  await expect(editor).toHaveValue(publicTopic);
  expect(posts).toHaveLength(1);
  expect(denied).toEqual([]);
});
