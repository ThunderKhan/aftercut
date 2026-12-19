import { expect, test, type Page } from "@playwright/test";
import { seedBrowserDraft } from "./local-release";

const button = (page: Page, name: string) => page.getByRole("button", { name, exact: true });

test("saved draft preferences change only after an explicit local save", async ({ page, context }) => {
  const calls: string[] = [];
  await context.route("**/api/**", route => {
    calls.push(route.request().method() + " " + new URL(route.request().url()).pathname);
    return route.abort();
  });
  await page.setViewportSize({ width: 320, height: 740 });
  await page.goto("/studio/projects");
  await seedBrowserDraft(page, { title: "Preference sibling", prompt: "Unaffected private input.", format: "song" });
  const sibling = new URL(page.url()).pathname;
  const original = "Private bilingual note, मूल शब्द not translated.";
  await seedBrowserDraft(page, { title: "Preference fixture", prompt: original, format: "film" });
  const project = new URL(page.url()).pathname;
  await page.getByRole("textbox", { name: "Title", exact: true }).fill("Approved existing title");
  await page.getByLabel("Description", { exact: true }).fill("These approved words remain intact.");
  await button(page, "Review & export").click();
  await button(page, "Approve for export").click();
  await expect(button(page, "Download JSON")).toBeEnabled();
  await button(page, "Brief & artwork").click();

  const language = page.getByLabel("Output language", { exact: true });
  const format = page.getByLabel("Release format", { exact: true });
  const save = button(page, "Save preferences");
  const cancel = button(page, "Cancel changes");
  await expect(language).toHaveValue("en");
  await expect(format).toHaveValue("film");
  await expect(save).toBeDisabled();
  await language.selectOption({ label: "Hindi" });
  await format.selectOption({ label: "Not set" });
  await cancel.press("Enter");
  await expect(language).toBeFocused();
  await expect(language).toHaveValue("en");
  await expect(format).toHaveValue("film");
  await button(page, "Review & export").click();
  await expect(button(page, "Download JSON")).toBeEnabled();

  const stale = await context.newPage();
  await stale.goto(project + "?view=brief");
  await stale.getByLabel("Release format", { exact: true }).selectOption({ label: "Trailer" });

  await button(page, "Brief & artwork").click();
  await language.selectOption({ label: "Hindi" });
  await format.selectOption({ label: "Not set" });
  await save.press("Enter");
  await expect(page.getByText("Preferences saved to this browser.", { exact: true })).toBeVisible();
  await expect(save).toBeDisabled();
  await button(page, "Review & export").click();
  await expect(button(page, "Download JSON")).toHaveCount(0);
  await expect(button(page, "Bring copy forward")).toBeVisible();

  await button(stale, "Save preferences").click();
  const staleAlert = stale.getByRole("alert").filter({ hasText: /change|reopen|newer/i });
  await expect(staleAlert).toBeVisible();
  await expect(stale.getByLabel("Release format", { exact: true })).toHaveValue("trailer");
  await page.goto(project + "?view=brief");
  await expect(language).toHaveValue("hi");
  await expect(format).toHaveValue("");
  await page.getByText("Release context", { exact: true }).click();
  await expect(page.getByLabel("Creative brief")).toHaveValue(original);
  await expect(page.getByRole("heading", { level: 1, name: "Preference fixture" })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
  await button(page, "Review & export").click();
  await button(page, "Bring copy forward").click();
  await expect(button(page, "Download JSON")).toHaveCount(0);
  await button(page, "Release copy").click();
  await expect(page.getByRole("textbox", { name: "Title", exact: true })).toHaveValue("Approved existing title");

  await page.goto(sibling + "?view=brief");
  await expect(language).toHaveValue("en");
  await expect(format).toHaveValue("song");
  expect(calls).toEqual([]);
});
