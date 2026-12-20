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
    const heading = main.getByRole("heading", { name: "Saved releases", level: 1 });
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
    const projects = nav.getByRole("link", { name: "Saved releases", exact: true });
    if (width < 896) {
      const disclosure = page.locator("summary").filter({ hasText: /^Workspace$/ });
      await expect(disclosure).toBeVisible();
      await expect(page.getByRole("button", { name: "Collapse sidebar", exact: true })).toHaveCount(0);
      await disclosure.press("Enter");
      await expect(projects).toHaveAttribute("aria-current", "page");
      await disclosure.press("Enter");
    } else {
      const expand = page.getByRole("button", { name: "Expand sidebar", exact: true });
      const collapse = page.getByRole("button", { name: "Collapse sidebar", exact: true });
      await expect(expand).toHaveAttribute("aria-expanded", "false");
      await expect(page.locator("#studio-primary-rail").locator("xpath=ancestor::aside[1]")).toHaveCSS("width", "64px");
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

for (const { width, height, textZoom } of [
  { width: 1440, height: 850, textZoom: false },
  { width: 390, height: 680, textZoom: false },
  { width: 320, height: 430, textZoom: true },
] as const) {
  test("populated Projects keeps actual draft routes and controls at " + width + "px" + (textZoom ? " with 200% text" : ""), async ({ page, context }) => {
    await page.setViewportSize({ width, height });
    await page.emulateMedia({ reducedMotion: "reduce" });
    const requests: string[] = [];
    await context.route("**/api/**", route => {
      requests.push(route.request().method() + " " + new URL(route.request().url()).pathname);
      return route.abort();
    });

    await page.goto("/studio");
    const older = "Sound test";
    const newest = "A long evening release with notes from the recording session";
    await page.clock.setFixedTime(new Date("2026-06-01T10:00:00Z"));
    await seedBrowserDraft(page, { title: older, prompt: "Local notes for the sound test.", format: "film" });
    const olderPath = new URL(page.url()).pathname;
    await page.clock.setFixedTime(new Date("2026-06-01T10:01:00Z"));
    await seedBrowserDraft(page, { title: newest, prompt: "A local recording note.", format: "song" });
    const newestPath = new URL(page.url()).pathname;

    await page.goto("/studio/projects");
    if (textZoom) await page.addStyleTag({ content: "html { font-size: 200% !important; }" });
    await page.evaluate(() => document.fonts.ready.then(() => true));
    const main = page.getByRole("main");
    const shelf = page.getByRole("region", { name: "Your projects", exact: true });
    const listHeading = shelf.getByRole("heading", { name: "Your projects", exact: true });
    const banner = shelf.locator("[data-populated-release-banner]");
    const refresh = shelf.getByRole("button", { name: "Refresh list", exact: true });
    const search = shelf.getByRole("searchbox", { name: "Find a release", exact: true });
    const releases = shelf.getByRole("list", { name: "Saved releases", exact: true });
    const rows = releases.getByRole("listitem");
    await expect(banner).toBeVisible();
    await expect(main.locator("[data-empty-release-hero]")).toHaveCount(0);
    await expect(main.locator('a[href="/studio"]')).toHaveCount(1);
    const create = main.getByRole("link", { name: "New release", exact: true });
    await expect(create).toHaveAttribute("href", "/studio");
    await expect(create).toHaveCSS("background-color", "rgb(236, 78, 2)");
    await expect(refresh).toBeVisible();
    await expect(search).toBeVisible();
    await expect(rows).toHaveCount(2);
    for (const [index, [title, href]] of [[newest, newestPath], [older, olderPath]].entries()) {
      const row = rows.nth(index);
      await expect(row.getByRole("link", { name: title!, exact: true })).toHaveAttribute("href", href!);
      await expect(row.getByRole("link", { name: /^Open brief(?: |$)/ })).toHaveAttribute("href", href + "?view=brief");
      await expect(row.getByLabel("Manage " + title, { exact: true })).toBeVisible();
    }
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
    if (textZoom) {
      const bannerBounds = (await banner.boundingBox())!;
      expect(bannerBounds.height).toBeLessThanOrEqual(height * 0.4);
      const assertUnclipped = async (locators: typeof search[], within?: typeof search) => {
        const container = within ? (await within.boundingBox())! : null;
        const bounds = await Promise.all(locators.map(async locator => {
          const rect = (await locator.boundingBox())!;
          expect(rect.x).toBeGreaterThanOrEqual((container?.x ?? 0) - 1);
          expect(rect.x + rect.width).toBeLessThanOrEqual((container ? container.x + container.width : width) + 1);
          expect(rect.height).toBeGreaterThanOrEqual(44);
          return rect;
        }));
        for (const [index, a] of bounds.entries()) {
          for (const b of bounds.slice(index + 1)) {
            const x = Math.min(a.x + a.width, b.x + b.width) - Math.max(a.x, b.x);
            const y = Math.min(a.y + a.height, b.y + b.height) - Math.max(a.y, b.y);
            expect(Math.min(x, y)).toBeLessThanOrEqual(1);
          }
        }
      };
      await assertUnclipped([search, refresh, create]);
      const first = rows.first();
      // An ordinary release must fit within one screen with one touch target
      // worth of breathing room, not wrap to the height of a full viewport.
      expect((await rows.nth(1).boundingBox())!.height).toBeLessThanOrEqual(height - 44);
      await assertUnclipped([
        first.getByRole("link", { name: newest, exact: true }),
        first.getByRole("link", { name: /^Open brief(?: |$)/ }),
        first.getByLabel("Manage " + newest, { exact: true }),
      ], first);
    }
    expect(await countDrafts(page)).toBe(2);

    const order = shelf.getByRole("combobox", { name: "Sort releases" });
    await order.selectOption("oldest");
    await expect(rows.first()).toContainText(older);
    await order.selectOption("recent");
    await expect(rows.first()).toContainText(newest);
    const filter = shelf.getByRole("combobox", { name: "Filter by approval" });
    await filter.selectOption("approved");
    await expect(rows).toHaveCount(0);
    await filter.selectOption("");
    await search.fill("nothing matches");
    await expect(banner).toBeVisible();
    await expect(shelf.getByText("No releases match this search.", { exact: true })).toBeVisible();
    await expect(shelf.getByRole("link", { name: newest, exact: true })).toHaveCount(0);
    await expect(shelf.getByRole("link", { name: older, exact: true })).toHaveCount(0);
    await search.fill(older);
    const results = shelf.getByRole("list", { name: "Search results", exact: true });
    await expect(results.getByRole("listitem")).toHaveCount(1);
    await expect(results.getByRole("link", { name: older, exact: true })).toHaveAttribute("href", olderPath);
    await search.clear();

    const target = rows.nth(1);
    const manage = target.getByLabel("Manage " + older, { exact: true });
    await manage.press("Enter");
    const rename = target.getByRole("button", { name: /^Rename(?: |$)/ });
    const remove = target.getByRole("button", { name: /^Delete(?: |$)/ });
    await expect(rename).toBeVisible();
    await expect(remove).toBeVisible();
    await expect(rows.nth(0).getByRole("button", { name: /^Rename(?: |$)/ })).toHaveCount(0);
    await rename.press("Enter");
    const renameDialog = page.getByRole("dialog", { name: "Rename draft", exact: true });
    const name = renameDialog.getByRole("textbox", { name: "Project name", exact: true });
    await expect(name).toHaveValue(older);
    await name.fill("Never saved");
    await renameDialog.getByRole("button", { name: "Cancel", exact: true }).press("Enter");
    await expect(renameDialog).toBeHidden();
    await expect(manage).toBeFocused();
    await expect(target.getByRole("link", { name: older, exact: true })).toHaveAttribute("href", olderPath);
    await expect(shelf.getByText("Never saved", { exact: true })).toHaveCount(0);

    if (!await remove.isVisible()) await manage.press("Enter");
    await remove.press("Enter");
    const deleteDialog = page.getByRole("dialog", { name: "Delete draft?", exact: true });
    await expect(deleteDialog).toContainText(older);
    await expect(deleteDialog).not.toContainText(newest);
    await deleteDialog.getByRole("button", { name: "Cancel", exact: true }).press("Enter");
    await expect(deleteDialog).toBeHidden();
    await expect(manage).toBeFocused();
    await expect(rows).toHaveCount(2);
    expect(await countDrafts(page)).toBe(2);

    const otherTab = await context.newPage();
    const other = "From another tab";
    await otherTab.clock.setFixedTime(new Date("2026-06-01T10:02:00Z"));
    await otherTab.goto("/studio");
    await seedBrowserDraft(otherTab, { title: other, prompt: "Another browser-local note." });
    const otherPath = new URL(otherTab.url()).pathname;
    await otherTab.close();

    await refresh.press("Enter");
    await expect(listHeading).toBeFocused();
    await expect(rows).toHaveCount(3);
    await expect(rows.nth(0).getByRole("link", { name: other, exact: true })).toHaveAttribute("href", otherPath);
    await expect(rows.nth(1).getByRole("link", { name: newest, exact: true })).toHaveAttribute("href", newestPath);
    await expect(rows.nth(2).getByRole("link", { name: older, exact: true })).toHaveAttribute("href", olderPath);
    await expect(shelf.getByRole("status")).toHaveText("Project list refreshed.");
    expect(await countDrafts(page)).toBe(3);
    expect(requests).toEqual([]);
  });
}

test("populated Projects renames and deletes only the selected browser draft by keyboard", async ({ page, context }) => {
  await page.setViewportSize({ width: 1440, height: 850 });
  const requests: string[] = [];
  await context.route("**/api/**", route => {
    requests.push(route.request().method() + " " + new URL(route.request().url()).pathname);
    return route.abort();
  });
  await page.goto("/studio");
  const untouched = "Keep this draft";
  const original = "Rename this draft";
  const renamed = "Renamed and ready to remove";
  await seedBrowserDraft(page, { title: untouched });
  const untouchedPath = new URL(page.url()).pathname;
  await seedBrowserDraft(page, { title: original, prompt: "Private test note." });
  const selectedPath = new URL(page.url()).pathname;
  await page.goto("/studio/projects");

  const shelf = page.getByRole("region", { name: "Your projects", exact: true });
  const heading = shelf.getByRole("heading", { name: "Your projects", exact: true });
  const rows = shelf.getByRole("list", { name: "Saved releases", exact: true }).getByRole("listitem");
  const namedRow = (title: string) => rows.filter({ has: page.getByRole("link", { name: title, exact: true }) });
  const manage = (title: string) => namedRow(title).getByLabel("Manage " + title, { exact: true });
  await expect(rows).toHaveCount(2);
  await manage(untouched).press("Enter");
  await expect(namedRow(untouched).getByRole("button", { name: "Rename " + untouched, exact: true })).toBeVisible();
  await manage(original).press("Enter");
  await expect(namedRow(untouched).getByRole("button", { name: "Rename " + untouched, exact: true })).toHaveCount(0);
  const rename = namedRow(original).getByRole("button", { name: "Rename " + original, exact: true });
  await expect(rename).toBeInViewport();
  await rename.press("Enter");
  const renameDialog = page.getByRole("dialog", { name: "Rename draft", exact: true });
  await renameDialog.getByRole("textbox", { name: "Project name", exact: true }).fill(renamed);
  await renameDialog.getByRole("button", { name: "Save name", exact: true }).press("Enter");
  await expect(renameDialog).toBeHidden();
  await expect(heading).toBeFocused();
  await expect(namedRow(renamed).getByRole("link", { name: renamed, exact: true })).toHaveAttribute("href", selectedPath);
  await expect(namedRow(untouched).getByRole("link", { name: untouched, exact: true })).toHaveAttribute("href", untouchedPath);
  expect(await countDrafts(page)).toBe(2);

  await manage(renamed).press("Enter");
  const remove = namedRow(renamed).getByRole("button", { name: "Delete " + renamed, exact: true });
  await expect(remove).toBeInViewport();
  // A test-only transaction holds the existing owner store without writing.
  // This makes the asynchronous preview boundary observable before approval.
  const lock = await page.evaluateHandle(async () => {
    const database = await new Promise<IDBDatabase>((resolve, reject) => {
      const open = indexedDB.open("aftercut-guest");
      open.onsuccess = () => resolve(open.result);
      open.onerror = () => reject(open.error);
    });
    const transaction = database.transaction("meta", "readwrite");
    let held = true;
    const deadline = performance.now() + 10_000;
    await new Promise<void>((resolve, reject) => {
      transaction.oncomplete = () => database.close();
      transaction.onabort = () => { database.close(); reject(transaction.error); };
      function hold() {
        transaction.objectStore("meta").get("owner").onsuccess = () => {
          resolve();
          if (held && performance.now() < deadline) hold();
        };
      }
      hold();
    });
    return () => { held = false; };
  });
  const deletion = page.getByRole("dialog", { name: "Delete draft?", exact: true });
  const confirm = deletion.getByRole("button", { name: "Delete draft", exact: true });
  try {
    await remove.press("Enter");
    await expect(deletion).toContainText(renamed);
    await expect(deletion).not.toContainText(untouched);
    await expect(deletion.getByText("Checking what will be removed…", { exact: true })).toBeVisible();
    await expect(confirm).toBeDisabled();
  } finally {
    await lock.evaluate(unlock => unlock());
    await lock.dispose();
  }
  await expect(confirm).toBeEnabled();
  await expect(deletion.getByText("This also removes: release context.", { exact: true })).toBeVisible();
  await confirm.press("Enter");
  await expect(deletion).toBeHidden();
  await expect(heading).toBeFocused();
  await expect(rows).toHaveCount(1);
  await expect(namedRow(renamed)).toHaveCount(0);
  await expect(namedRow(untouched).getByRole("link", { name: untouched, exact: true })).toHaveAttribute("href", untouchedPath);
  expect(await countDrafts(page)).toBe(1);
  expect(requests).toEqual([]);
});


test("populated Projects closes Manage without stealing focus or dismissing its edit dialog", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 850 });
  await page.goto("/studio");
  await page.clock.setFixedTime(new Date("2026-06-01T10:00:00Z"));
  await seedBrowserDraft(page, { title: "Next focus target" });
  await page.clock.setFixedTime(new Date("2026-06-01T10:01:00Z"));
  await seedBrowserDraft(page, { title: "Browser-only draft" });
  await page.goto("/studio/projects");

  const shelf = page.getByRole("region", { name: "Your projects", exact: true });
  const rows = shelf.getByRole("list", { name: "Saved releases", exact: true }).getByRole("listitem");
  const row = rows.first();
  const manage = row.getByLabel("Manage Browser-only draft", { exact: true });
  const openBrief = row.getByRole("link", { name: /^Open brief(?: |$)/ });
  const rename = row.getByRole("button", { name: "Rename Browser-only draft", exact: true });
  const remove = row.getByRole("button", { name: "Delete Browser-only draft", exact: true });
  const nextTitle = rows.nth(1).getByRole("link", { name: "Next focus target", exact: true });
  const search = shelf.getByRole("searchbox", { name: "Find a release", exact: true });

  await manage.focus();
  await page.keyboard.press("Enter");
  await expect(rename).toBeVisible();
  await page.keyboard.press("Tab");
  await expect(rename).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(rename).toBeHidden();
  await expect(manage).toBeFocused();

  await page.keyboard.press("Space");
  await page.keyboard.press("Tab");
  await expect(rename).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(remove).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(nextTitle).toBeFocused();
  await expect(rename).toBeHidden();
  await nextTitle.scrollIntoViewIfNeeded();
  expect(await nextTitle.evaluate(link => {
    const box = link.getBoundingClientRect();
    return [0.3, 0.5, 0.7].every(offset =>
      link.contains(document.elementFromPoint(box.left + box.width * offset, box.top + box.height / 2))
    );
  })).toBe(true);
  await page.keyboard.press("Shift+Tab");
  await expect(manage).toBeFocused();
  await page.keyboard.press("Enter");
  await page.keyboard.press("Shift+Tab");
  await expect(openBrief).toBeFocused();
  await expect(rename).toBeHidden();

  await manage.click();
  await expect(rename).toBeVisible();
  await search.click();
  await expect(rename).toBeHidden();
  await expect(search).toBeFocused();

  await manage.click();
  await rename.click();
  const dialog = page.getByRole("dialog", { name: "Rename draft", exact: true });
  const input = dialog.getByRole("textbox", { name: "Project name", exact: true });
  await expect(input).toBeFocused();
  await input.click();
  await expect(dialog).toBeVisible();
  await expect(input).toHaveValue("Browser-only draft");
  await dialog.getByRole("button", { name: "Cancel", exact: true }).click();
  await expect(dialog).toBeHidden();
  await expect(manage).toBeFocused();
  expect(await countDrafts(page)).toBe(2);
});
