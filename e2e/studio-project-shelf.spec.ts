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
  { width: 390, height: 500, dark: true },
  { width: 1440, height: 540, dark: false },
  { width: 1440, height: 850, dark: true },
] as const) {
  test("empty Projects keeps one main release action at " + width + " × " + height + " in " + (dark ? "dark" : "light") + " mode", async ({ page, context }) => {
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
    const layout = main.locator("[data-empty-release-layout]");
    const hero = layout.locator("[data-empty-release-hero]");
    const action = main.getByRole("link", { name: "New release", exact: true });
    await expect(heading).toBeAttached();
    await expect(heading).toHaveClass(/\bsr-only\b/);
    await expect(layout).toBeVisible();
    await expect(hero).toBeVisible();
    const emptyHeading = main.getByRole("heading", { name: "Start your first release", exact: true });
    await expect(emptyHeading).toBeVisible();
    await expect(emptyHeading).not.toHaveClass(/\bsr-only\b/);
    expect(await emptyHeading.evaluate(element => Number(element.tagName.slice(1)))).toBeGreaterThanOrEqual(2);
    const artwork = hero.locator("img");
    await expect(artwork).toHaveCount(1);
    await expect.poll(() => artwork.evaluate(image =>
      image instanceof HTMLImageElement && image.complete && image.naturalWidth > 0)).toBe(true);
    expect(await countDrafts(page)).toBe(0);
    await expect(main.locator('a[href="/studio"]')).toHaveCount(1);
    await expect(action).toHaveAttribute("href", "/studio");
    await expect(action).toBeVisible();
    await expect(action).toHaveCSS("background-color", "rgb(236, 78, 2)");
    const colors = await action.evaluate(element => {
      const styles = getComputedStyle(element);
      const probe = document.createElement("span");
      probe.hidden = true;
      probe.style.color = "var(--action)";
      element.append(probe);
      const actionToken = getComputedStyle(probe).color;
      probe.remove();
      const luminance = (color: string) => {
        const rgb = color.match(/[\d.]+/g)?.slice(0, 3).map(Number);
        if (rgb?.length !== 3) throw new Error("Expected a resolved RGB color: " + color);
        const linear = rgb.map(channel => {
          const value = channel / 255;
          return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
        });
        return linear[0]! * 0.2126 + linear[1]! * 0.7152 + linear[2]! * 0.0722;
      };
      const background = styles.backgroundColor;
      const lum = [luminance(styles.color), luminance(background)].sort((a, b) => b - a);
      return { background, actionToken, contrast: (lum[0]! + 0.05) / (lum[1]! + 0.05) };
    });
    expect(colors.background).toBe(colors.actionToken);
    expect(colors.contrast).toBeGreaterThanOrEqual(4.5);
    await expect(main.getByRole("button", { name: "Refresh list", exact: true })).toHaveCount(0);
    await expect(main.getByRole("searchbox", { name: "Find a release", exact: true })).toHaveCount(0);
    await expect(main.locator('a[href="/studio/account"], a[href="/studio/generate"]')).toHaveCount(0);
    await expect(page.getByRole("banner", { name: "Studio toolbar" })).toHaveCount(0);
    await expect(page.getByRole("list", { name: "Current workspace location" })).toHaveCount(0);

    const nav = page.getByRole("navigation", { name: "Workspace", exact: true });
    const projects = nav.getByRole("link", { name: "Projects", exact: true });
    if (width < 896) {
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
      const expand = page.getByRole("button", { name: "Expand sidebar", exact: true });
      await expect(expand).toBeVisible();
      await expect(projects).toHaveAttribute("aria-current", "page");
      await expect(action).toBeVisible();
      expect((await layout.boundingBox())!.width).toBeLessThanOrEqual(801);
      await expand.press("Enter");
      await expect(collapse).toBeVisible();
      await expect(projects).toHaveAttribute("aria-current", "page");
      await expect(action).toBeVisible();
    }

    const image = await artwork.evaluate(element => ({
      fit: getComputedStyle(element).objectFit,
      naturalWidth: (element as HTMLImageElement).naturalWidth,
      naturalHeight: (element as HTMLImageElement).naturalHeight,
    }));
    expect(["cover", "contain"]).toContain(image.fit);
    expect(image.naturalWidth / image.naturalHeight).toBeCloseTo(16 / 9, 2);
    const deck = (await layout.boundingBox())!;
    const artworkBounds = (await hero.boundingBox())!;
    const actionBeforeScroll = (await action.boundingBox())!;
    if (width >= 896) {
      // Measure the entire paired layout, not just the art, with the rail open.
      expect(deck.width).toBeLessThanOrEqual(801);
      expect(artworkBounds.x).toBeGreaterThan(actionBeforeScroll.x + actionBeforeScroll.width);
      const headingBounds = (await emptyHeading.boundingBox())!;
      const visualBoxes = [headingBounds, actionBeforeScroll, artworkBounds];
      const leadingEdge = Math.min(...visualBoxes.map(box => box.y));
      const trailingEdge = Math.max(...visualBoxes.map(box => box.y + box.height));
      if (height >= 800) {
        expect(leadingEdge).toBeGreaterThanOrEqual(120);
        expect(leadingEdge).toBeLessThanOrEqual(175);
        expect((leadingEdge + trailingEdge) / 2).toBeLessThan(height * 0.43);
      } else {
        expect(leadingEdge).toBeGreaterThanOrEqual(0);
        expect(leadingEdge).toBeLessThan(100);
      }
    } else {
      expect(deck.width).toBeLessThanOrEqual(width);
      expect(actionBeforeScroll.y + actionBeforeScroll.height).toBeLessThanOrEqual(artworkBounds.y + 1);
    }
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
    await action.scrollIntoViewIfNeeded();
    const bounds = (await action.boundingBox())!;
    expect(bounds.x).toBeGreaterThanOrEqual(0);
    expect(bounds.x + bounds.width).toBeLessThanOrEqual(width);
    expect(bounds.y).toBeGreaterThanOrEqual(0);
    expect(bounds.y + bounds.height).toBeLessThanOrEqual(height);
    expect(bounds.height).toBeGreaterThanOrEqual(44);
    expect(bounds.width).toBeGreaterThanOrEqual(44);
    expect(requests).toEqual([]);

    await action.press("Enter");
    await expect(page).toHaveURL(/\/studio$/);
    await expect(page.getByRole("textbox", { name: "Release prompt", exact: true })).toHaveValue("");
    expect(await countDrafts(page)).toBe(0);
    expect(requests).toEqual([]);
  });
}

test("empty Projects keeps New release readable at 200% text size", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 430 });
  await page.goto("/studio/projects");
  await page.evaluate(async () => {
    document.documentElement.style.fontSize = "200%";
    await document.fonts.ready;
  });
  const main = page.getByRole("main");
  const action = main.getByRole("link", { name: "New release", exact: true });
  await expect(main.getByRole("heading", { name: "Start your first release", exact: true })).toBeVisible();
  await expect(action).toBeVisible();
  const bounds = (await action.boundingBox())!;
  const artwork = (await main.locator("[data-empty-release-hero]").boundingBox())!;
  expect(bounds.height).toBeGreaterThanOrEqual(44);
  expect(bounds.y + bounds.height).toBeLessThanOrEqual(artwork.y + 1);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320);
  // Large text can use normal vertical scrolling rather than shrink or clip.
  await action.focus();
  await expect(action).toBeFocused();
  await expect(action).toBeInViewport({ ratio: 1 });
});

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
