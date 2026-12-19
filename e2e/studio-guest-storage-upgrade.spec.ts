import { readFileSync } from "node:fs";
import { expect, test, type Page } from "@playwright/test";
import { releaseResult } from "../src/services/release-contract";

const legacyResponse = releaseResult.parse(JSON.parse(readFileSync(new URL("../tests/fixtures/release-result.v1.json", import.meta.url), "utf-8")));
if (!legacyResponse.ok) throw new Error("The legacy fixture must represent a saved kit.");

const ownerId = "00000000-0000-4000-8000-000000000008";
const oldProjectId = legacyResponse.kit.projectId;
const revision = legacyResponse.kit.inputRevision;
const legacyProject = {
  schemaVersion: 1, id: oldProjectId, owner: { id: ownerId, scope: "guest" }, revision,
  topic: "Archived fixture: The Clockmaker", type: "film", language: "en",
  createdAt: "2026-06-01T10:00:00Z", updatedAt: "2026-06-01T10:00:00Z",
};
const foreign = {
  ...legacyProject, id: "00000000-0000-4000-8000-000000000009",
  owner: { id: "00000000-0000-4000-8000-000000000011", scope: "guest" },
  topic: "Another browser owner’s fixture", language: "hi", brief: "पुराना निजी पाठ",
};
const sample = {
  projectId: oldProjectId, inputRevision: revision, ownerId,
  result: { ...legacyResponse, generation: { ...legacyResponse.generation, provider: "aftercut-local", model: "quick-fixture-v1" } },
  editorial: {
    schemaVersion: 1, revision: legacyResponse.kit.id, approvedRevision: null, selectedTitle: "cinematic",
    titles: { ...Object.fromEntries(legacyResponse.kit.titles.map(row => [row.strategy, row.text])), cinematic: "पुराना घड़ीसाज़" },
    description: "A saved editorial line.\nA second line.", hashtags: "#Clockmaker\n#Sea", tags: "clockmaker\nsea",
  },
};

async function seedOldStorage(page: Page, version: 1 | 2) {
  // The landing route doesn't mount guest storage. This fixture deliberately
  // makes the legacy store set, never invoking application v3 setup.
  await page.goto("/");
  await page.evaluate(({ version, ownerId, legacyProject, foreign, sample }) =>
    new Promise<void>((resolve, reject) => {
      const request = indexedDB.open("aftercut-guest", version);
      request.onblocked = () => reject(new Error("A fixture unexpectedly holds the legacy database."));
      request.onerror = () => reject(request.error);
      request.onupgradeneeded = () => {
        const db = request.result;
        db.createObjectStore("projects", { keyPath: "id" });
        db.createObjectStore("meta");
        if (version === 2) db.createObjectStore("kits", { keyPath: "projectId" });
      };
      request.onsuccess = () => {
        const db = request.result;
        const tx = db.transaction([...db.objectStoreNames], "readwrite");
        tx.oncomplete = () => { db.close(); resolve(); };
        tx.onabort = () => { db.close(); reject(tx.error); };
        tx.objectStore("meta").put(ownerId, "owner");
        tx.objectStore("projects").add(legacyProject);
        tx.objectStore("projects").add(foreign);
        if (version === 2) tx.objectStore("kits").add(sample);
      };
    }),
  { version, ownerId, legacyProject, foreign, sample });
}

async function inspect(page: Page) {
  return page.evaluate(() => new Promise<{ version: number; stores: string[]; projects: unknown[]; owner: unknown; kits: unknown[]; artwork: unknown[] }>((resolve, reject) => {
    const request = indexedDB.open("aftercut-guest");
    request.onerror = () => reject(request.error);
    request.onsuccess = () => {
      const db = request.result;
      const stores = [...db.objectStoreNames];
      const version = db.version;
      const tx = db.transaction(stores, "readonly");
      const projects = tx.objectStore("projects").getAll();
      const owner = tx.objectStore("meta").get("owner");
      const kits = stores.includes("kits") ? tx.objectStore("kits").getAll() : undefined;
      const artwork = stores.includes("artwork") ? tx.objectStore("artwork").getAll() : undefined;
      tx.oncomplete = () => {
        db.close();
        resolve({ version, stores, projects: projects.result, owner: owner.result, kits: kits?.result ?? [], artwork: artwork?.result ?? [] });
      };
      tx.onabort = () => { db.close(); reject(tx.error); };
    };
  }));
}

for (const version of [1, 2] as const) {
  test("legacy guest storage v" + version + " migrates to v3 without changing existing rows", async ({ page, context }) => {
    const unexpected: string[] = [];
    await context.route("**/api/**", route => {
      unexpected.push(route.request().method() + " " + new URL(route.request().url()).pathname);
      return route.abort();
    });
    await seedOldStorage(page, version);
    const before = await inspect(page);
    expect(before.version).toBe(version);
    expect(before.stores).toEqual(version === 1 ? ["meta", "projects"] : ["kits", "meta", "projects"]);
    expect(before.kits).toEqual(version === 1 ? [] : [sample]);

    await page.goto("/studio/projects");
    const own = page.getByRole("main").getByRole("link", { name: legacyProject.topic, exact: true });
    await expect(own).toHaveAttribute("href", "/studio/project/" + oldProjectId);
    await expect(page.getByText(foreign.topic, { exact: true })).toHaveCount(0);
    await own.click();
    await expect(page.getByRole("heading", { level: 1, name: legacyProject.topic, exact: true })).toBeVisible();
    await expect(page.getByRole("textbox", { name: "Title", exact: true })).toHaveValue("");
    if (version === 2) {
      const savedSample = page.locator("summary").filter({ hasText: /^Previously saved template$/ });
      await savedSample.click();
      await expect(page.getByText(/created by the old local template flow/i)).toBeVisible();
      await expect(page.getByLabel("Selected title", { exact: true })).toHaveValue(sample.editorial.titles.cinematic);
    }
    const after = await inspect(page);
    expect(after).toEqual({ ...before, version: 3, stores: ["artwork", "kits", "meta", "projects"] });
    expect(unexpected).toEqual([]);
  });
}

test("old tab blocking the real upgrade prompts a retry and preserves the old draft", async ({ page, context }) => {
  const unexpected: string[] = [];
  await context.route("**/api/**", route => {
    unexpected.push(route.request().method() + " " + new URL(route.request().url()).pathname);
    return route.abort();
  });
  await seedOldStorage(page, 1);
  // The deliberately old connection cannot acknowledge versionchange on its
  // own. The normal app tab must wait and must not rewrite it.
  const blocked = await page.evaluateHandle(() => new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open("aftercut-guest", 1);
    request.onerror = () => reject(request.error);
    request.onsuccess = () => {
      const database = request.result;
      // Keep this exact legacy connection open through the notification.
      database.onversionchange = () => { document.documentElement.dataset.pendingStorageUpgrade = "true"; };
      resolve(database);
    };
  }));
  const current = await context.newPage();
  try {
    await current.goto("/studio/projects");
    await expect(page.locator("html")).toHaveAttribute("data-pending-storage-upgrade", "true");
    const warning = current.getByRole("main").getByRole("alert");
    await expect(warning).toHaveText("Another Aftercut tab is holding browser storage open. Close that tab, then retry.");
    await current.getByRole("button", { name: "Try again", exact: true }).click();
    await expect(warning).toHaveText("Another Aftercut tab is holding browser storage open. Close that tab, then retry.");
    expect(await blocked.evaluate(db => db.version)).toBe(1);
  } finally {
    await blocked.evaluate(database => database.close());
    await blocked.dispose();
  }
  const retry = current.getByRole("button", { name: "Try again", exact: true });
  const owned = current.getByRole("main").getByRole("link", { name: legacyProject.topic, exact: true });
  await expect(async () => {
    if (await retry.isVisible()) await retry.click();
    await expect(owned).toBeVisible({ timeout: 400 });
  }).toPass({ timeout: 8_000 });
  expect(await inspect(current)).toEqual({
    version: 3, stores: ["artwork", "kits", "meta", "projects"], projects: [legacyProject, foreign], owner: ownerId,
    kits: [], artwork: [],
  });
  expect(unexpected).toEqual([]);
});
