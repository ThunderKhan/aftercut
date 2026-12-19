import { expect, test, type Page } from "@playwright/test";
import { seedBrowserDraft } from "./local-release";

function countDrafts(page: Page) {
  return page.evaluate(async () => {
    if (!(await indexedDB.databases()).some(database => database.name === "aftercut-guest")) return 0;
    return new Promise<number>((resolve, reject) => {
      const open = indexedDB.open("aftercut-guest");
      open.onerror = () => reject(open.error);
      open.onsuccess = () => {
        const database = open.result;
        const transaction = database.transaction("projects", "readonly");
        const count = transaction.objectStore("projects").count();
        transaction.oncomplete = () => { database.close(); resolve(count.result); };
        transaction.onabort = () => { database.close(); reject(transaction.error); };
      };
    });
  });
}

for (const { width, height, dark } of [
  { width: 320, height: 430, dark: false },
  { width: 1440, height: 850, dark: true },
] as const) {
  test("empty Projects keeps the shared Studio navigation and one main release action at " + width + "px", async ({ page, context }) => {
    await page.setViewportSize({ width, height });
    await page.emulateMedia({ colorScheme: dark ? "dark" : "light", reducedMotion: "reduce" });
    const requests: string[] = [];
    await context.route("**/api/**", route => {
      requests.push(route.request().method() + " " + new URL(route.request().url()).pathname);
      return route.abort();
    });
    await page.goto("/studio/projects");

    const main = page.getByRole("main");
    const heading = main.getByRole("heading", { name: "Releases", level: 1 });
    const hero = main.locator("[data-empty-release-hero]");
    const action = main.getByRole("link", { name: "New release", exact: true });
    await expect(heading).toBeAttached();
    await expect(heading).toHaveClass(/\bsr-only\b/);
    await expect(hero).toBeVisible();
    await expect(main.getByRole("heading", { name: "No local drafts yet.", level: 3 })).toHaveClass(/\bsr-only\b/);
    const artwork = hero.locator("img");
    await expect(artwork).toHaveCount(1);
    await expect.poll(() => artwork.evaluate(image =>
      image instanceof HTMLImageElement && image.complete && image.naturalWidth > 0)).toBe(true);
    expect(await countDrafts(page)).toBe(0);
    await expect(main.locator('a[href="/studio"]')).toHaveCount(1);
    await expect(action).toHaveAttribute("href", "/studio");
    await expect(main.getByRole("button", { name: "Refresh list", exact: true })).toHaveCount(0);
    await expect(main.getByRole("searchbox", { name: "Find a release", exact: true })).toHaveCount(0);
    await expect(main.locator('a[href="/studio/account"], a[href="/studio/generate"]')).toHaveCount(0);
    await expect(page.getByRole("banner", { name: "Studio toolbar" })).toHaveCount(0);
    await expect(page.getByRole("list", { name: "Current workspace location" })).toHaveCount(0);

    const nav = page.getByRole("navigation", { name: "Workspace", exact: true });
    const projects = nav.getByRole("link", { name: "Projects", exact: true });
    if (width === 320) {
      const disclosure = page.locator("summary").filter({ hasText: /^Workspace$/ });
      await expect(disclosure).toBeVisible();
      await expect(page.getByRole("button", { name: "Collapse sidebar", exact: true })).toHaveCount(0);
      await disclosure.press("Enter");
      await expect(projects).toHaveAttribute("aria-current", "page");
      await disclosure.press("Enter");
    } else {
      const collapse = page.getByRole("button", { name: "Collapse sidebar", exact: true });
      await expect(projects).toHaveAttribute("aria-current", "page");
      await collapse.press("Enter");
      await expect(page.getByRole("button", { name: "Expand sidebar", exact: true })).toBeVisible();
      await expect(projects).toHaveAttribute("aria-current", "page");
      await expect(action).toBeVisible();
    }

    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
    await action.scrollIntoViewIfNeeded();
    const bounds = (await action.boundingBox())!;
    expect(bounds.x).toBeGreaterThanOrEqual(0);
    expect(bounds.x + bounds.width).toBeLessThanOrEqual(width);
    expect(bounds.y).toBeGreaterThanOrEqual(0);
    expect(bounds.y + bounds.height).toBeLessThanOrEqual(height);
    expect(requests).toEqual([]);

    await action.press("Enter");
    await expect(page).toHaveURL(/\/studio$/);
    await expect(page.getByRole("textbox", { name: "Release prompt", exact: true })).toHaveValue("");
    expect(await countDrafts(page)).toBe(0);
    expect(requests).toEqual([]);
  });
}

test("a populated browser shelf preserves local search, management and refresh for drafts from another tab", async ({ page, context }) => {
  await page.goto("/studio");
  const existing = "Already saved release";
  await seedBrowserDraft(page, { title: existing, prompt: "A local note." });
  await page.goto("/studio/projects");
  const shelf = page.getByRole("region", { name: "Your projects", exact: true });
  const listHeading = shelf.getByRole("heading", { name: "Your projects", exact: true });
  const refresh = shelf.getByRole("button", { name: "Refresh list", exact: true });
  const search = shelf.getByRole("searchbox", { name: "Find a release", exact: true });
  await expect(shelf.getByRole("link", { name: existing, exact: true })).toBeVisible();
  await expect(page.locator("[data-empty-release-hero]")).toHaveCount(0);
  const main = page.getByRole("main");
  await expect(main.locator('a[href="/studio"]')).toHaveCount(1);
  await expect(main.getByRole("link", { name: "New release", exact: true })).toHaveAttribute("href", "/studio");
  await expect(refresh).toBeVisible();
  await expect(search).toBeVisible();
  await search.fill("nothing matches");
  await expect(shelf.getByRole("link", { name: existing, exact: true })).toHaveCount(0);
  await expect(shelf.getByText("No releases match this search.", { exact: true })).toBeVisible();
  await search.clear();
  await search.fill(existing);
  await expect(shelf.getByRole("button", { name: "Rename " + existing, exact: true })).toBeVisible();
  await expect(shelf.getByRole("button", { name: "Delete " + existing, exact: true })).toBeVisible();
  await search.clear();

  const otherTab = await context.newPage();
  const topic = "Release from the other tab";
  await otherTab.goto("/studio");
  await seedBrowserDraft(otherTab, { title: topic, prompt: "A sound test." });
  await expect(otherTab.getByRole("heading", { name: topic, level: 1 })).toBeVisible();
  await otherTab.close();

  await refresh.press("Enter");
  await expect(listHeading).toBeFocused();
  await expect(shelf.getByRole("link", { name: topic, exact: true })).toBeVisible();
  await expect(shelf.getByRole("link", { name: existing, exact: true })).toBeVisible();
  await expect(shelf.getByRole("status")).toHaveText("Project list refreshed.");
});
