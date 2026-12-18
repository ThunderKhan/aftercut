import { readFile } from "node:fs/promises";
import { expect, test } from "@playwright/test";

for (const width of [390, 1440]) {
  test(`a browser release survives preview, exports only approved fields and reopens at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    const calls: string[] = [];
    await page.route("**/api/generate**", route => {
      calls.push(route.request().url());
      return route.abort();
    });
    await page.goto("/studio/projects");
    await page.getByRole("link", { name: "New draft" }).click();
    await page.getByLabel("Release topic").fill("Blue Hour");
    const startingBrief = "She watches the last ferry leave. Keep her reason and the final shot out of the public copy.";
    await page.getByRole("textbox", { name: "Private creative brief" }).fill(startingBrief);
    await page.getByRole("combobox", { name: "Release format" }).selectOption("film");
    await page.getByRole("button", { name: "Write it myself" }).click();

    const button = (name: string) => page.getByRole("button", { name, exact: true });
    const title = page.getByRole("textbox", { name: "Title", exact: true });
    await expect(title).toHaveValue("");
    await button("Review & export").click();
    await button("Fix marked fields").click();
    await expect(title).toBeFocused();
    const copy = {
      title: "The Last Ferry Home", description: "One ticket and a decision she can’t take back.",
      hashtags: ["#BlueHour", "#ShortFilm"], tags: ["short film", "waterfront"],
    };
    await title.fill(copy.title);
    await page.getByLabel("Description", { exact: true }).fill(copy.description);
    await page.getByLabel("Hashtags", { exact: true }).fill(copy.hashtags.join(" "));
    await page.getByLabel("YouTube tags", { exact: true }).fill(copy.tags.join("\n"));
    const preview = page.getByRole("region", { name: "YouTube preview" });
    await expect(preview).toHaveCount(0);
    await button("Show quick preview").press("Enter");
    await expect(button("Hide quick preview")).toHaveAttribute("aria-expanded", "true");
    await expect(preview).toContainText(copy.title);
    await button("Hide quick preview").press("Enter");
    await expect(preview).toHaveCount(0);
    await expect(title).toHaveValue(copy.title);
    await button("Brief & artwork").click();
    await expect(page.getByText("Private release inputs", { exact: true })).toBeVisible();
    await expect(page.getByLabel("Cover or poster")).toBeDisabled();
    await button("Preview").click();
    await expect(page.getByRole("region", { name: "YouTube preview" })).toContainText(copy.title);
    await button("Edit copy").click();
    await expect(title).toHaveValue(copy.title);
    await button("Save draft").click();
    await expect(page.getByText("Saved your copy to this browser.")).toBeVisible();
    await button("Review & export").click();
    await expect(button("Download JSON")).toHaveCount(0);
    await button("Approve for export").click();
    await expect(button("Download JSON")).toBeEnabled();

    await page.getByRole("link", { name: "All projects" }).click();
    await page.getByRole("link", { name: "Blue Hour", exact: true }).click();
    for (const format of ["TXT", "Markdown", "JSON"]) {
      const request = page.waitForEvent("download");
      await button("Download " + format).click();
      const download = await request;
      const content = await readFile(await download.path(), "utf-8");
      if (format === "JSON") expect(JSON.parse(content)).toEqual({ schemaVersion: 1, ...copy });
      else expect(content).toContain(copy.title);
    }
    await button("Brief & artwork").click();
    await page.getByText("Release context", { exact: true }).click();
    await expect(page.getByLabel("Creative brief")).toHaveValue(startingBrief);
    await page.getByLabel("Creative brief").fill("Private note for a later revision");
    await button("Save optional context").click();
    await expect(page.getByText("Optional context saved to this browser.")).toBeVisible();
    await button("Review & export").click();
    await expect(button("Download JSON")).toHaveCount(0);
    await button("Bring copy forward").click();
    await button("Approve for export").click();
    await expect(button("Download JSON")).toBeEnabled();
    await button("Release copy").click();
    await expect(title).toHaveValue(copy.title);
    await title.fill("A changed title");
    await button("Review & export").click();
    await expect(button("Download JSON")).toHaveCount(0);
    await expect(button("Approve for export")).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width);
    expect(calls).toEqual([]);
  });
}

test("opening provider settings and escaping keeps an unsent release in Studio", async ({ page }) => {
  const requests: string[] = [];
  await page.route("**/api/generate**", route => {
    requests.push(route.request().url());
    return route.abort();
  });
  await page.route("**/api/credentials", route => route.fulfill({ status: 401, json: {} }));
  await page.goto("/studio/generate");
  const topic = page.getByRole("textbox", { name: "Public topic" });
  await topic.fill("Blue Hour");
  const trigger = page.getByRole("button", { name: "Provider settings" });
  await trigger.press("Enter");
  const settings = page.getByRole("dialog", { name: "Settings" });
  await expect(settings.getByText("Sign in to manage keys")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(settings).toBeHidden();
  await expect(trigger).toBeFocused();
  await expect(topic).toHaveValue("Blue Hour");
  expect(requests).toEqual([]);
});

test("Settings refresh distinguishes grants, discovered models and missing keys without dispatch", async ({ page }) => {
  const checked: string[] = [];
  const attempts: string[] = [];
  const grant = { provider: "groq", model: "openai/gpt-oss-20b" };
  const other = { provider: "openrouter", model: "openai/gpt-oss-20b:free" };
  const ids = ["groq", "openrouter"];
  const bindings = ids.map(provider => ({
    provider, status: "configured", version: 1, fingerprint: "1".repeat(16), updatedAt: "2026-06-01T12:00:00Z",
  }));
  let stale = false;
  await page.route("**/api/credentials", route => route.fulfill({ json: {
    schemaVersion: 1, ok: true, configured: true, availableProviders: ids, accountStamp: "b".repeat(32),
    credentials: bindings, versions: { groq: stale ? 2 : 1, openrouter: 1 },
  } }));
  await page.route("**/api/generate", route => {
    if (route.request().method() !== "GET") {
      attempts.push(route.request().method());
      return route.abort();
    }
    return route.fulfill({ json: {
      schemaVersion: 2, state: "ready", selections: [grant, other], profileRevision: "c".repeat(64),
    } });
  });
  await page.route("**/api/generate/models", route => {
    const data = route.request().postDataJSON();
    checked.push(data.selection.provider);
    const recognized = data.selection.provider === grant.provider;
    return route.fulfill({ json: {
      schemaVersion: 1, state: recognized ? "listed" : "unavailable",
      candidates: recognized ? [grant.model] : ["catalog/new-arrival:free"],
    } });
  });
  await page.goto("/settings");
  const region = page.getByRole("region", { name: "Model access" });
  await expect(region).toBeVisible();
  expect(checked).toEqual([]);
  await region.getByRole("button", { name: "Check account access" }).click();
  await expect(region.getByText("Selectable in Studio", { exact: true })).toHaveCount(1);
  await expect(region.getByText("Not connected", { exact: true })).toBeVisible();
  await expect(region.getByText("Key saved · No verified route", { exact: true })).toBeVisible();
  await region.getByText(/Listed at zero price/).click();
  await expect(region.getByText("catalog/new-arrival:free")).toBeVisible();
  await expect(region.getByRole("radio")).toHaveCount(0);
  expect(checked.sort()).toEqual(ids);
  stale = true;
  await region.getByRole("button", { name: "Refresh access" }).click();
  await expect(region.getByText(/No verified route found/)).toBeVisible();
  await expect(region.getByText("Selectable in Studio")).toHaveCount(0);
  expect(checked).toEqual([...ids, "openrouter"]);
  expect(attempts).toEqual([]);
});
