import { readFile } from "node:fs/promises";
import { expect, test, type Page } from "@playwright/test";
import { seedBrowserDraft } from "./local-release";

const button = (page: Page, name: string) => page.getByRole("button", { name, exact: true });
const title = (page: Page) => page.getByRole("textbox", { name: "Title", exact: true });
const passport = (page: Page) => page.getByRole("region", { name: "Release Passport", exact: true });

async function approve(page: Page) {
  await button(page, "Review & export").click();
  await button(page, "Approve for export").click();
  await expect(passport(page).getByText("Approved on this browser", { exact: true })).toBeVisible();
}

async function download(page: Page, format: string) {
  const event = page.waitForEvent("download");
  await button(page, "Download " + format).click();
  return readFile(await (await event).path(), "utf-8");
}

test("Passport, native clipboard and downloads share only the approved public fields", async ({ page, context }) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  const requests: string[] = [];
  await page.route("**/api/**", route => {
    requests.push(route.request().method() + " " + route.request().url());
    return route.abort();
  });
  await page.goto("/studio/projects");
  const privateBrief = "Internal ending canary and confidential production notes";
  const filename = "private-source-canary.txt";
  const privateSource = "Secret source passage canary behind the final frame.";
  await seedBrowserDraft(page, { title: "Private shelf title", prompt: privateBrief, format: "film" });

  await button(page, "Brief & artwork").click();
  await page.getByText("Private text sources", { exact: true }).click();
  await page.getByLabel("Choose a UTF-8 TXT or SRT file").setInputFiles({
    name: filename, mimeType: "text/plain", buffer: Buffer.from(privateSource),
  });
  await page.getByLabel("When should the saved copy be removed?").selectOption("until-removed");
  await button(page, "Attach private copy").click();
  await expect(page.getByText(filename, { exact: true })).toBeVisible();

  const canaryIds = await page.evaluate(() => new Promise<string[]>((resolve, reject) => {
    const open = indexedDB.open("aftercut-guest");
    open.onerror = () => reject(open.error);
    open.onsuccess = () => {
      const db = open.result;
      const tx = db.transaction("projects", "readonly");
      tx.oncomplete = () => db.close();
      const read = tx.objectStore("projects").getAll();
      read.onsuccess = () => resolve(read.result.flatMap(row => row.sourceIds));
      read.onerror = () => reject(read.error);
    };
  }));
  expect(canaryIds.length).toBeGreaterThanOrEqual(2);

  const copy = {
    title: "नीली रात",
    description: "One scene & one choice.\n\nLook for the [blue] door.",
    hashtags: ["#BlueHour", "#Film"],
    tags: ["mood, night", "short film"],
  };
  await button(page, "Release copy").click();
  await title(page).fill(copy.title);
  await page.getByLabel("Description", { exact: true }).fill(copy.description);
  await page.getByLabel("Hashtags", { exact: true }).fill(copy.hashtags.join(" "));
  await page.getByLabel("YouTube tags", { exact: true }).fill(copy.tags.join("\n"));
  await approve(page);

  const fields = passport(page);
  await expect(fields.locator("dt")).toHaveText(["Selected title", "Description", "Hashtags", "YouTube tags"]);
  expect(await fields.locator("dd").nth(0).textContent()).toBe(copy.title);
  expect(await fields.locator("dd").nth(1).textContent()).toBe(copy.description);
  await expect(fields.locator("dd").nth(2).getByRole("listitem")).toHaveText(copy.hashtags);
  await expect(fields.locator("dd").nth(3).getByRole("listitem")).toHaveText(copy.tags);

  await button(page, "Copy approved selection").click();
  await expect(page.getByText("Copied the approved selection.", { exact: true })).toBeVisible();
  const clipboard = await page.evaluate(() => navigator.clipboard.readText());
  const txt = await download(page, "TXT");
  const markdown = await download(page, "Markdown");
  const json = await download(page, "JSON");
  expect(clipboard).toBe([copy.title, copy.description, "#BlueHour #Film", "YouTube tags: mood, night, short film"].join("\n\n"));
  expect(txt).toBe(copy.title + "\n\nOne scene & one choice.\n\nLook for the [blue] door.\n\nHashtags:\n#BlueHour\n#Film\n\nYouTube tags:\nmood, night\nshort film\n");
  expect(markdown).toBe("# " + copy.title + "\n\nOne scene &amp; one choice\\.\n\nLook for the \\[blue\\] door\\.\n\n## Hashtags\n- \\#BlueHour\n- \\#Film\n\n## YouTube tags\n- mood, night\n- short film\n");
  expect(json).toBe(JSON.stringify({ schemaVersion: 1, ...copy }, null, 2) + "\n");
  for (const value of [await fields.innerText(), clipboard, txt, markdown, json]) {
    for (const canary of [privateBrief, privateSource, filename, ...canaryIds]) expect(value).not.toContain(canary);
  }
  expect(requests).toEqual([]);
});

test("a real second tab cannot export or save over a newer approved revision", async ({ page, context }) => {
  await page.goto("/studio/projects");
  await seedBrowserDraft(page, { title: "Browser race", format: "film" });
  await title(page).fill("Original approved title");
  await page.getByLabel("Description", { exact: true }).fill("A description that remains current.");
  await approve(page);
  const projectURL = page.url();
  const staleExport = await context.newPage();
  const staleSave = await context.newPage();
  await staleExport.goto(projectURL + "?view=review");
  await expect(button(staleExport, "Download TXT")).toBeEnabled();
  await staleSave.goto(projectURL);
  await expect(title(staleSave)).toHaveValue("Original approved title");
  await title(staleSave).fill("Do not lose these unsaved words");

  await button(page, "Release copy").click();
  await title(page).fill("Newer approved title");
  await approve(page);

  const started: string[] = [];
  staleExport.on("download", file => started.push(file.suggestedFilename()));
  await button(staleExport, "Download TXT").click();
  await expect(staleExport.getByText(/The saved draft or its brief changed/)).toBeVisible();
  await expect(button(staleExport, "Download TXT")).toHaveCount(0);
  expect(started).toEqual([]);

  await button(staleSave, "Save draft").click();
  await expect(staleSave.getByText(/The saved draft or its brief changed/)).toBeVisible();
  await expect(title(staleSave)).toHaveValue("Do not lose these unsaved words");
  expect(await download(page, "TXT")).toBe("Newer approved title\n\nA description that remains current.\n");

  await button(staleExport, "Check latest saved copy").click();
  await expect(staleExport.getByText(/Opened the latest saved copy/)).toBeVisible();
  await expect(button(staleExport, "Download TXT")).toHaveCount(0);
  await button(staleExport, "Approve for export").click();
  await expect(passport(staleExport).getByText("Newer approved title", { exact: true })).toBeVisible();
  expect(await download(staleExport, "TXT")).toBe("Newer approved title\n\nA description that remains current.\n");
});
