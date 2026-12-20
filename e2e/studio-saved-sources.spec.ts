import { expect, test, type Page } from "@playwright/test";

import { seedBrowserDraft } from "./local-release";

const privateInputs = (page: Page) => page.locator("summary").filter({ hasText: "Private release inputs" }).locator("..");

async function openSavedBrief(page: Page) {
  await seedBrowserDraft(page, { title: "Fictional lighthouse release" });
  const route = new URL(page.url());
  route.searchParams.set("view", "brief");
  await page.goto(route.toString());
  await expect(privateInputs(page)).toHaveJSProperty("open", true);
}

async function reopenSavedBrief(page: Page) {
  await page.reload();
  await expect(privateInputs(page)).toHaveJSProperty("open", true);
}

async function blockUnexpectedNetwork(page: Page, origin: string) {
  const unexpected: string[] = [];
  await page.route(url => /^https?:$/u.test(url.protocol) && (url.origin !== origin || /^\/(?:api|auth)(?:\/|$)/u.test(url.pathname)), async route => {
    const url = new URL(route.request().url());
    // Studio reads session state on navigation. Permit only the exact, bodyless same-origin probe.
    if (url.href === origin + "/auth/session-status" && route.request().method() === "GET" &&
        route.request().postData() === null) return route.fulfill({ json: { signedIn: false } });
    unexpected.push(route.request().method() + " " + url.origin + url.pathname);
    await route.abort();
  });
  return unexpected;
}

async function saveProjectRows(page: Page) {
  return page.evaluate(async () => {
    const database = await new Promise<IDBDatabase>((resolve, reject) => {
      const request = indexedDB.open("aftercut-guest", 3);
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
    const id = location.pathname.split("/").at(-1)!;
    try {
      const tx = database.transaction(["projects", "artwork"], "readonly");
      const read = (store: string): Promise<Record<string, unknown> | undefined> => new Promise((resolve, reject) => {
        const result = tx.objectStore(store).get(id);
        result.onsuccess = () => resolve(result.result);
        result.onerror = () => reject(result.error);
      });
      const [project, artwork] = await Promise.all([read("projects"), read("artwork")]);
      if (!project) throw new Error("Saved draft is missing.");
      const sidecar = artwork && artwork.blob instanceof Blob
        ? { fields: Object.keys(artwork).sort(), mime: artwork.blob.type, bytes: artwork.blob.size }
        : null;
      return { project, sidecar };
    } finally { database.close(); }
  });
}

test("saved optional context keeps credits and exact inert reference without a provider or link request", async ({ page, baseURL }) => {
  const calls = await blockUnexpectedNetwork(page, new URL(baseURL!).origin);
  const exactLink = "https://reference.invalid/Some%20Cut?part=B&track=2#credits";
  const credits = "Director: Tara Sen\nComposer: Mira Rao";
  await page.goto("/studio");
  await openSavedBrief(page);
  const editor = page.locator("summary").filter({ hasText: "Release context" });
  await editor.click();
  const links = page.getByRole("textbox", { name: "Reference links", exact: true });
  const save = page.getByRole("button", { name: "Save optional context", exact: true });
  await page.getByRole("textbox", { name: "Credits", exact: true }).fill(credits);
  await links.fill(exactLink);
  await save.click();
  await expect(page.getByText("Optional context saved to this browser.", { exact: true })).toBeVisible();
  const initial = await saveProjectRows(page);
  expect(initial.project.releaseContext).toMatchObject({ sources: [
    { kind: "credit", value: "Director: Tara Sen" }, { kind: "credit", value: "Composer: Mira Rao" }, { kind: "link", value: exactLink },
  ] });
  await links.fill("not a web link");
  await save.click();
  await expect(page.getByText("Check the highlighted context fields.", { exact: true })).toBeVisible();
  expect((await saveProjectRows(page)).project.revision).toBe(initial.project.revision);
  await reopenSavedBrief(page);
  await editor.click();
  await expect(links).toHaveValue(exactLink);
  await expect(page.getByRole("textbox", { name: "Credits", exact: true })).toHaveValue(credits);
  await expect(page.locator(`a[href="${exactLink}"]`)).toHaveCount(0);
  expect(calls).toEqual([]);
});

test("saved TXT and SRT normalize line endings, retain exact cues, and delete only the confirmed source across reloads", async ({ page, baseURL }) => {
  const calls = await blockUnexpectedNetwork(page, new URL(baseURL!).origin);
  await page.goto("/studio");
  await openSavedBrief(page);
  const textSection = page.locator("summary").filter({ hasText: "Private text sources" });
  await textSection.click();
  const upload = page.getByLabel("Choose a UTF-8 TXT or SRT file", { exact: true });
  const retention = page.getByLabel("When should the saved copy be removed?", { exact: true });
  const attach = page.getByRole("button", { name: "Attach private copy", exact: true });
  const txt = "नमस्ते, lighthouse.\r\n\r\nAn ordinary night.";
  const srt = "1\r\n00:00:00,250 --> 00:00:01,500\r\nA lamp flickers.\r\n\r\n2\r\n00:00:02,000 --> 00:00:03,250\r\nThe shore is quiet.\r\n";
  await upload.setInputFiles({ name: "notes.txt", mimeType: "text/plain", buffer: Buffer.from(txt) });
  await retention.selectOption("until-removed");
  await attach.click();
  await expect(page.getByRole("button", { name: "Remove notes.txt", exact: true })).toBeVisible();
  await upload.setInputFiles({ name: "captions.srt", mimeType: "application/x-subrip", buffer: Buffer.from(srt) });
  await retention.selectOption("after-analysis");
  await attach.click();
  await expect(page.getByRole("button", { name: "Remove captions.srt", exact: true })).toBeVisible();
  const saved = (await saveProjectRows(page)).project;
  expect(saved.textSources).toMatchObject([
    { name: "notes.txt", retention: "until-removed", text: txt.replaceAll("\r\n", "\n") },
    { name: "captions.srt", retention: "after-analysis", text: srt.replaceAll("\r\n", "\n"), spans: [
      { timing: { cue: 1, fromMs: 250, toMs: 1500 } }, { timing: { cue: 2, fromMs: 2000, toMs: 3250 } },
    ] },
  ]);
  await upload.setInputFiles({ name: "unfinished.srt", mimeType: "application/x-subrip", buffer: Buffer.from("1\nCaption missing timing") });
  await expect(page.getByText(/has an invalid cue number, timestamp or caption/u)).toBeVisible();
  expect((await saveProjectRows(page)).project.revision).toBe(saved.revision);
  await reopenSavedBrief(page);
  await textSection.click();
  await page.locator("summary").filter({ hasText: "captions.srt" }).click();
  await expect(page.getByText("Cue 1 · 00:00:00,250 to 00:00:01,500", { exact: true })).toBeVisible();
  await expect(page.getByText("Cue 2 · 00:00:02,000 to 00:00:03,250", { exact: true })).toBeVisible();
  await expect(page.getByText("A lamp flickers.", { exact: true })).toBeVisible();
  const remove = page.getByRole("button", { name: "Remove captions.srt", exact: true });
  await remove.click();
  await page.getByRole("button", { name: "Cancel", exact: true }).click();
  expect((await saveProjectRows(page)).project).toEqual(saved);
  await remove.click();
  await page.getByRole("button", { name: "Remove saved source", exact: true }).click();
  await expect(remove).toHaveCount(0);
  await reopenSavedBrief(page);
  await textSection.click();
  await expect(remove).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Remove notes.txt", exact: true })).toBeVisible();
  const [kept] = saved.textSources as { spans: { id: string }[] }[];
  expect((await saveProjectRows(page)).project).toMatchObject({ textSources: [kept], sourceIds: kept!.spans.map(span => span.id) });
  expect(calls).toEqual([]);
});

test("saved artwork retains colors by default and only keeps pixel-normalized PNG after explicit opt-in", async ({ page, baseURL }) => {
  const calls = await blockUnexpectedNetwork(page, new URL(baseURL!).origin);
  await page.goto("/studio");
  await openSavedBrief(page);
  const photo = await page.evaluate(() => {
    const canvas = document.createElement("canvas");
    canvas.width = 800;
    canvas.height = 400;
    const context = canvas.getContext("2d")!;
    context.fillStyle = "#113355";
    context.fillRect(0, 0, 400, 400);
    context.fillStyle = "#DDAA33";
    context.fillRect(400, 0, 400, 400);
    return canvas.toDataURL("image/png").split(",")[1]!;
  });
  const panel = page.getByRole("region", { name: "Artwork & colors", exact: true });
  const picker = panel.getByLabel("Cover or poster", { exact: true });
  const retention = panel.getByLabel("Keep on this device", { exact: true });
  const fixture = { name: "private-poster.png", mimeType: "image/png", buffer: Buffer.from(photo, "base64") };
  await expect(retention).toHaveValue("discard-image");
  await picker.setInputFiles(fixture);
  await panel.getByRole("button", { name: "Extract local palette", exact: true }).click();
  await expect(panel.getByText("Palette only. No copy of the image is stored.", { exact: true })).toBeVisible();
  for (const color of ["#113355", "#DDAA33"]) await expect(panel.getByText(`${color} · 50%`, { exact: true })).toBeVisible();
  expect((await saveProjectRows(page)).sidecar).toBeNull();
  await reopenSavedBrief(page);
  await expect(panel.getByText("Palette only. No copy of the image is stored.", { exact: true })).toBeVisible();
  await picker.setInputFiles(fixture);
  await retention.selectOption("keep-resized");
  await panel.getByRole("button", { name: "Replace local palette", exact: true }).click();
  await expect(panel.getByText("A metadata-free 640 × 320 PNG is kept in this browser.", { exact: true })).toBeVisible();
  const retained = await saveProjectRows(page);
  expect(retained.project.artwork).toMatchObject({ width: 640, height: 320, retention: "keep-resized" });
  expect(retained.sidecar).toEqual({ fields: ["artworkId", "blob", "ownerId", "projectId"], mime: "image/png", bytes: expect.any(Number) });
  expect(JSON.stringify(retained.project)).not.toContain(fixture.name);
  await reopenSavedBrief(page);
  await expect(panel.getByText("A metadata-free 640 × 320 PNG is kept in this browser.", { exact: true })).toBeVisible();
  await panel.getByRole("button", { name: "Remove artwork and palette", exact: true }).click();
  await expect(panel.getByText("Artwork and palette removed from this browser.", { exact: true })).toBeVisible();
  await reopenSavedBrief(page);
  await expect(panel.getByRole("heading", { name: "Saved colors", exact: true })).toHaveCount(0);
  const removed = await saveProjectRows(page);
  expect(removed.sidecar).toBeNull();
  expect(removed.project.artwork).toBeUndefined();
  expect(calls).toEqual([]);
});
