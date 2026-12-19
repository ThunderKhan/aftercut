import { randomUUID } from "node:crypto";
import { type Page } from "@playwright/test";

import { guestProject } from "../src/services/guest-project";
import { asReleaseContextDraft, normalizeReleaseContext, releaseContextDraft } from "../src/services/release-context";

// Test fixture only: a synthetic, browser-owned row for existing-draft tests.
// This is not a Studio creation flow and has no production route or hook.
export async function seedBrowserDraft(page: Page, { title, prompt = "", format }:
  { title: string; prompt?: string; format?: string }) {
  const now = await page.evaluate(() => new Date().toISOString());
  const context = normalizeReleaseContext(
    releaseContextDraft.parse({ ...asReleaseContextDraft(), brief: prompt }), undefined, randomUUID,
  );
  const project = guestProject.parse({
    schemaVersion: 1, id: randomUUID(), owner: { scope: "guest", id: randomUUID() }, revision: randomUUID(),
    topic: title, ...(format ? { type: format } : {}), language: "en", createdAt: now, updatedAt: now,
    ...(context ? { releaseContext: context, sourceIds: context.sources.map(source => source.id) } : {}),
  });

  await page.evaluate(project => new Promise<void>((resolve, reject) => {
    const open = indexedDB.open("aftercut-guest", 3);
    open.onblocked = () => reject(new Error("Browser draft fixture storage is blocked."));
    open.onerror = () => reject(open.error);
    open.onupgradeneeded = ({ oldVersion }) => {
      const database = open.result;
      if (oldVersion < 1) {
        database.createObjectStore("projects", { keyPath: "id" });
        database.createObjectStore("meta");
      }
      if (oldVersion < 2) database.createObjectStore("kits", { keyPath: "projectId" });
      if (oldVersion < 3) database.createObjectStore("artwork", { keyPath: "projectId" });
    };
    open.onsuccess = () => {
      const database = open.result;
      const transaction = database.transaction(["projects", "meta"], "readwrite");
      transaction.oncomplete = () => { database.close(); resolve(); };
      transaction.onabort = () => { database.close(); reject(transaction.error ?? new Error("Could not seed a browser draft.")); };
      const metadata = transaction.objectStore("meta");
      const owner = metadata.get("owner");
      owner.onsuccess = () => {
        const prior: unknown = owner.result;
        if (prior !== undefined && typeof prior !== "string") {
          transaction.abort();
          return;
        }
        const id = prior ?? project.owner.id;
        if (prior === undefined) metadata.add(id, "owner");
        transaction.objectStore("projects").add({ ...project, owner: { scope: "guest", id } });
      };
    };
  }), project);
  await page.goto("/studio/project/" + project.id);
}
