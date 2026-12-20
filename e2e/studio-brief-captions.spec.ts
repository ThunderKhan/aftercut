import { expect, test, type Page } from "@playwright/test";

const button = (page: Page, name: string) => page.getByRole("button", { name, exact: true });
const captionName = "fictional-rough-cut.srt";
const firstCue = "बारिश छत पर गिरती है।";
const secondCue = "An ordinary night.";
const captions = "1\r\n00:00:00,250 --> 00:00:01,500\r\n" + firstCue +
  "\r\n\r\n2\r\n00:00:02,000 --> 00:00:03,250\r\n" + secondCue + "\r\n";

async function projects(page: Page) {
  return page.evaluate(async () => {
    if (!(await indexedDB.databases()).some(database => database.name === "aftercut-guest")) return [];
    return new Promise<unknown[]>((resolve, reject) => {
      const request = indexedDB.open("aftercut-guest");
      request.onerror = () => reject(request.error);
      request.onsuccess = () => {
        const db = request.result;
        const transaction = db.transaction("projects", "readonly");
        const rows = transaction.objectStore("projects").getAll();
        transaction.oncomplete = () => { db.close(); resolve(rows.result); };
        transaction.onabort = () => { db.close(); reject(transaction.error); };
      };
    });
  });
}

for (const retained of [false, true]) {
  test("fresh Brief captions " + (retained ? "stay only after explicit opt-in" : "are omitted by default"), async ({ page, context, baseURL }) => {
    test.setTimeout(60_000);
    const unauthorized: string[] = [];
    const origin = new URL(baseURL!).origin;
    await context.route("**/*", route => {
      const request = route.request();
      const url = new URL(request.url());
      if (url.origin !== origin || url.pathname.startsWith("/api/")) {
        unauthorized.push(request.method() + " " + url.pathname);
        return route.abort();
      }
      return route.continue();
    });
    await page.goto("/studio");
    const before = await projects(page);
    await page.getByRole("textbox", { name: "Release prompt", exact: true }).fill("A local-only bilingual short film.");
    const panel = page.getByRole("region", { name: "Reference files", exact: true });
    const chooser = panel.getByLabel("Reference files", { exact: true });
    await chooser.setInputFiles({ name: captionName, mimeType: "application/x-subrip", buffer: Buffer.from(captions) });
    await expect(panel.getByText(captionName, { exact: true })).toBeVisible();
    await chooser.setInputFiles([
      { name: "broken-cue.srt", mimeType: "application/x-subrip", buffer: Buffer.from("1\nInvalid caption timing\n") },
      { name: "unsupported.bin", mimeType: "application/octet-stream", buffer: Buffer.from([1, 2, 3]) },
    ]);
    await expect(panel.getByText(/broken-cue\.srt.*invalid cue number, timestamp or caption/i)).toBeVisible();
    await expect(panel.getByText(/unsupported\.bin/)).toBeVisible();
    await expect(panel.getByRole("button", { name: "Remove file: broken-cue.srt", exact: true })).toHaveCount(0);
    await expect(panel.getByRole("button", { name: "Remove file: unsupported.bin", exact: true })).toHaveCount(0);
    await expect(panel.getByRole("button", { name: "Remove file: " + captionName, exact: true })).toBeVisible();
    expect(await projects(page)).toEqual(before);

    await button(page, "Titles & copy").click();
    await page.getByRole("textbox", { name: "Title", exact: true }).fill("First light");
    await page.getByRole("list", { name: "Release progress", exact: true })
      .getByRole("button", { name: "Review & export", exact: true }).click();
    const optIn = page.getByRole("checkbox", { name: /Keep text files in this browser/u });
    await expect(optIn).not.toBeChecked();
    if (retained) await optIn.check();
    await page.getByRole("textbox", { name: "Draft name (optional)", exact: true }).fill("Caption fixture");
    expect(await projects(page)).toEqual(before);
    expect(unauthorized).toEqual([]);

    await button(page, "Save draft on this device").click();
    await expect(page).toHaveURL(/\/studio\/project\/[\da-f-]+\?view=review$/u);
    const current = (await projects(page)).find(row => typeof row === "object" && row && "topic" in row && row.topic === "Caption fixture");
    if (retained) {
      expect(current).toMatchObject({ textSources: [{
        name: captionName, kind: "srt", retention: "until-removed", text: captions.replaceAll("\r\n", "\n"),
        spans: [{ timing: { cue: 1, fromMs: 250, toMs: 1500 } }, { timing: { cue: 2, fromMs: 2000, toMs: 3250 } }],
      }] });
    } else {
      expect(current).toBeDefined();
      expect(current).not.toHaveProperty("textSources");
      expect(JSON.stringify(current)).not.toContain(firstCue);
      expect(JSON.stringify(current)).not.toContain(captionName);
    }

    await page.goto(new URL(page.url()).pathname + "?view=brief");
    await page.locator("summary").filter({ hasText: "Private text sources" }).click();
    const remove = button(page, "Remove " + captionName);
    if (retained) {
      await page.locator("summary").filter({ hasText: captionName }).click();
      await expect(page.getByText("Cue 1 · 00:00:00,250 to 00:00:01,500", { exact: true })).toBeVisible();
      await expect(page.getByText("Cue 2 · 00:00:02,000 to 00:00:03,250", { exact: true })).toBeVisible();
      await expect(page.getByText(firstCue, { exact: true })).toBeVisible();
      await expect(page.getByText(secondCue, { exact: true })).toBeVisible();
      await remove.click();
      await button(page, "Remove saved source").click();
      await expect(remove).toHaveCount(0);
      expect(JSON.stringify(await projects(page))).not.toContain(firstCue);
    } else {
      await expect(remove).toHaveCount(0);
    }
    expect(unauthorized).toEqual([]);
  });
}
