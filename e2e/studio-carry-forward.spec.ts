import { readFile } from "node:fs/promises";
import { expect, test, type Page } from "@playwright/test";
import { seedBrowserDraft } from "./local-release";

const button = (page: Page, name: string) => page.getByRole("button", { name, exact: true });

async function storage(page: Page) {
  return page.evaluate(() => new Promise<{ revision: string; copy: { inputRevision: string; draft: { revision: string; approvedRevision: string | null; description: string } }; artworkCount: number }>((resolve, reject) => {
    const open = indexedDB.open("aftercut-guest");
    open.onerror = () => reject(open.error);
    open.onsuccess = () => {
      const db = open.result;
      const tx = db.transaction(["projects", "kits", "artwork"], "readonly");
      const projects = tx.objectStore("projects").getAll();
      const kits = tx.objectStore("kits").getAll();
      const artwork = tx.objectStore("artwork").count();
      tx.oncomplete = () => {
        db.close();
        if (projects.result.length !== 1 || kits.result.length !== 1) {
          reject(new Error("Unexpected local draft or history count"));
          return;
        }
        resolve({ revision: projects.result[0].revision, copy: kits.result[0], artworkCount: artwork.result });
      };
      tx.onabort = () => { db.close(); reject(tx.error); };
    };
  }));
}

test("carry-forward across reload retries safely and needs a new approval after the brief changes", async ({ page, context }) => {
  const calls: string[] = [];
  await context.route("**/api/**", route => {
    calls.push(route.request().method() + " " + new URL(route.request().url()).pathname);
    return route.abort();
  });
  await page.goto("/studio/projects");
  await seedBrowserDraft(page, { title: "Revision fixture", prompt: "Private first context.", format: "film" });
  const editorPath = new URL(page.url()).pathname;
  const description = "एक नाव किनारे पर है।\n\nThe tide returns at dawn.";
  await page.getByRole("textbox", { name: "Title", exact: true }).fill("समुद्र के पास");
  await page.getByLabel("Description", { exact: true }).fill(description);
  await button(page, "Review & export").click();
  await button(page, "Approve for export").click();
  await expect(button(page, "Download JSON")).toBeEnabled();
  const initial = await storage(page);
  expect(initial.copy.draft.approvedRevision).toBe(initial.copy.draft.revision);

  const stale = await context.newPage();
  await stale.goto(editorPath + "?view=review");
  await expect(button(stale, "Download JSON")).toBeEnabled();
  await button(page, "Brief & artwork").click();
  await page.getByText("Release context", { exact: true }).click();
  await page.getByLabel("Creative brief").fill("DIFFERENT_PRIVATE_CONTEXT");
  await button(page, "Save optional context").click();
  await expect(page.getByText("Optional context saved to this browser.")).toBeVisible();
  const changed = await storage(page);
  expect(changed.revision).not.toBe(initial.revision);
  expect(changed.copy).toEqual(initial.copy);

  let staleDownloads = 0;
  stale.on("download", () => { staleDownloads++; });
  await button(stale, "Download JSON").click();
  await expect(stale.getByText(/The saved draft or its brief changed/)).toBeVisible();
  await expect(button(stale, "Download JSON")).toHaveCount(0);
  expect(staleDownloads).toBe(0);

  await page.goto(editorPath + "?view=review");
  await expect(button(page, "Bring copy forward")).toBeEnabled();
  await expect(button(page, "Download JSON")).toHaveCount(0);
  // Synthetic single transaction fault: the old edition remains the only saved copy.
  await page.evaluate(() => {
    const original = IDBObjectStore.prototype.put;
    IDBObjectStore.prototype.put = function (this: IDBObjectStore, value: unknown, key?: IDBValidKey) {
      if (this.name === "kits") {
        IDBObjectStore.prototype.put = original;
        throw new DOMException("Temporary local fixture fault", "QuotaExceededError");
      }
      return key === undefined ? original.call(this, value) : original.call(this, value, key);
    };
  });
  await button(page, "Bring copy forward").click();
  await expect(page.getByText(/The change was not saved/)).toBeVisible();
  expect(await storage(page)).toEqual(changed);
  await expect(button(page, "Download JSON")).toHaveCount(0);

  await button(page, "Bring copy forward").click();
  await expect(page.getByText(/Brought your saved words forward/)).toBeVisible();
  const carried = await storage(page);
  expect(carried.copy.inputRevision).toBe(changed.revision);
  expect(carried.copy.draft.revision).not.toBe(initial.copy.draft.revision);
  expect(carried.copy.draft.approvedRevision).toBeNull();
  expect(carried.copy.draft.description).toBe(description);
  expect(carried.artworkCount).toBe(initial.artworkCount);
  await page.reload();
  await expect(button(page, "Download JSON")).toHaveCount(0);
  await button(page, "Approve for export").click();
  const download = page.waitForEvent("download");
  await button(page, "Download JSON").click();
  const result = await readFile(await (await download).path(), "utf-8");
  expect(JSON.parse(result)).toEqual({ schemaVersion: 1, title: "समुद्र के पास", description, hashtags: [], tags: [] });
  expect(result).not.toContain("DIFFERENT_PRIVATE_CONTEXT");
  expect(calls).toEqual([]);
});
