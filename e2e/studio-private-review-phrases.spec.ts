import { readFile } from "node:fs/promises";
import { expect, test, type Page } from "@playwright/test";
import { seedBrowserDraft } from "./local-release";

const button = (page: Page, name: string) => page.getByRole("button", { name, exact: true });
const editor = (page: Page) => page.getByRole("textbox", { name: "Private phrases, one per line", exact: true });
const disclosure = (page: Page) => page.locator("summary").filter({ hasText: /^Private review phrases$/ });

test("saved private phrases stay local and an exact match is only a review advisory", async ({ page, context }) => {
  const requests: string[] = [];
  await context.route("**/api/**", route => {
    requests.push(route.request().method() + " " + new URL(route.request().url()).pathname);
    return route.abort();
  });
  await page.setViewportSize({ width: 320, height: 740 });
  await page.goto("/studio/projects");
  await seedBrowserDraft(page, { title: "Phrase sibling" });
  const sibling = new URL(page.url()).pathname;
  await seedBrowserDraft(page, { title: "Phrase fixture" });
  const project = new URL(page.url()).pathname;
  const contained = "Café by dawn";
  const privateOnly = "PRIVATE_FIXTURE_UNMATCHED";
  const differentCase = "BOAT";
  const publicText = "Cafe\u0301 by dawn. A boat leaves quietly.";
  await page.getByRole("textbox", { name: "Title", exact: true }).fill("नाव का सफ़र");
  await page.getByLabel("Description", { exact: true }).fill(publicText);
  await button(page, "Review & export").click();
  await button(page, "Approve for export").click();
  await expect(button(page, "Download JSON")).toBeEnabled();

  await button(page, "Brief & artwork").click();
  await disclosure(page).click();
  await expect(editor(page)).toHaveValue("");
  await editor(page).fill([contained, privateOnly, differentCase].join("\n"));
  await button(page, "Cancel phrase changes").press("Enter");
  await expect(editor(page)).toHaveValue("");
  await expect(editor(page)).toBeFocused();
  await button(page, "Review & export").click();
  await expect(button(page, "Download JSON")).toBeEnabled();

  await button(page, "Brief & artwork").click();
  if (!await editor(page).isVisible()) await disclosure(page).click();
  await editor(page).fill([contained, privateOnly, differentCase].join("\n"));
  await button(page, "Save private phrases").press("Enter");
  await expect(page.getByText("Private phrases saved to this browser.", { exact: true })).toBeVisible();
  await page.goto(project + "?view=brief");
  await disclosure(page).click();
  await expect(editor(page)).toHaveValue([contained, privateOnly, differentCase].join("\n"));
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
  await button(page, "Review & export").click();
  await expect(button(page, "Download JSON")).toHaveCount(0);
  await button(page, "Bring copy forward").click();
  // The wording can change, but the alert is field-level and echoes no private phrase.
  const findings = page.getByText(/matches a private (?:review )?phrase/i);
  await expect(findings).toHaveCount(1);
  await expect(findings.first()).not.toContainText(contained);
  await expect(findings.first()).not.toContainText(privateOnly);
  await expect(findings.first()).not.toContainText(differentCase);
  await button(page, "Approve for export").click();
  const downloaded = page.waitForEvent("download");
  await button(page, "Download JSON").click();
  const bytes = await readFile(await (await downloaded).path(), "utf-8");
  expect(JSON.parse(bytes)).toEqual({ schemaVersion: 1, title: "नाव का सफ़र", description: publicText, hashtags: [], tags: [] });
  expect(bytes).not.toContain(privateOnly);
  expect(bytes).not.toContain(differentCase);

  await page.goto(project + "?view=brief");
  await disclosure(page).click();
  await editor(page).fill("");
  await button(page, "Save private phrases").press("Enter");
  await expect(page.getByText("No private phrases are saved.", { exact: true })).toBeVisible();
  await page.reload();
  await disclosure(page).click();
  await expect(editor(page)).toHaveValue("");

  await page.goto(sibling + "?view=brief");
  await disclosure(page).click();
  await expect(editor(page)).toHaveValue("");
  expect(requests).toEqual([]);
});

test("over-limit legacy phrases remain editable until explicitly repaired", async ({ page }) => {
  await page.goto("/studio/projects");
  await seedBrowserDraft(page, { title: "Legacy phrase fixture" });
  const path = new URL(page.url()).pathname;
  const projectId = path.split("/").at(-1)!;
  const legacy = Array.from({ length: 21 }, (_, index) => "Protected fixture " + index);
  await page.evaluate(({ projectId, legacy }) => new Promise<void>((resolve, reject) => {
    const open = indexedDB.open("aftercut-guest");
    open.onerror = () => reject(open.error);
    open.onsuccess = () => {
      const db = open.result;
      const tx = db.transaction("projects", "readwrite");
      const projects = tx.objectStore("projects");
      tx.oncomplete = () => { db.close(); resolve(); };
      tx.onabort = () => { db.close(); reject(tx.error); };
      const read = projects.get(projectId);
      read.onsuccess = () => projects.put({ ...read.result, protectedFacts: legacy });
    };
  }), { projectId, legacy });
  await page.goto(path + "?view=brief");
  await disclosure(page).click();
  await expect(editor(page)).toHaveValue(legacy.join("\n"));
  await expect(page.getByText(/Some saved phrases are outside the check’s limits/)).toBeVisible();
  await editor(page).fill(legacy.join("\n") + "\nRetry");
  await button(page, "Save private phrases").click();
  await expect(page.getByRole("alert").filter({ hasText: /20|fewer/i })).toBeVisible();
  await button(page, "Cancel phrase changes").click();
  await expect(editor(page)).toHaveValue(legacy.join("\n"));
  await editor(page).fill(legacy[0]!);
  await button(page, "Save private phrases").click();
  await expect(page.getByText("Private phrases saved to this browser.", { exact: true })).toBeVisible();
  await page.reload();
  await disclosure(page).click();
  await expect(editor(page)).toHaveValue(legacy[0]!);
  await expect(page.getByText(/Some saved phrases are outside the check’s limits/)).toHaveCount(0);
});
