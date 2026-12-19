import { expect, test, type Page } from "@playwright/test";

async function isolateGuide(page: Page, baseURL: string | undefined) {
  if (!baseURL) throw new Error("A local Playwright baseURL is required.");
  const origin = new URL(baseURL).origin;
  const unexpected: string[] = [];
  await page.route("**/*", route => {
    const request = route.request();
    const url = new URL(request.url());
    if (url.origin !== origin || url.pathname.startsWith("/api/") || request.method() !== "GET") {
      unexpected.push(request.method() + " " + url.origin + url.pathname);
      return route.abort();
    }
    return route.continue();
  });
  return unexpected;
}

test("the anonymous guide supports keyboard search, no results, reset, and chapter navigation", async ({ page, baseURL }) => {
  const unexpected = await isolateGuide(page, baseURL);
  await page.setViewportSize({ width: 1440, height: 850 });
  await page.goto("/docs");
  await page.keyboard.press("Tab");
  const skip = page.getByRole("link", { name: "Skip to guide" });
  await expect(skip).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("main")).toBeFocused();
  await expect(page.getByRole("heading", { name: "The Aftercut field guide.", level: 1 })).toBeVisible();

  const search = page.getByRole("search", { name: "Search the Aftercut guide" });
  const index = page.getByRole("navigation", { name: "On this page" });
  const input = search.getByRole("searchbox", { name: "Search guides" });
  await expect(search.getByRole("status")).toHaveText("6 guides");
  await input.focus();
  await page.keyboard.type("unmatchedqxz");
  await expect(search.getByRole("status")).toHaveText("0 of 6 guides");
  await expect(search.getByRole("button", { name: "Go" })).toBeDisabled();
  await expect(index.getByText("No guide matches.", { exact: false })).toBeVisible();
  await page.keyboard.press("Tab");
  await expect(index.getByRole("button", { name: "Clear search" })).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(input).toHaveValue("");
  await expect(input).toBeFocused();
  await expect(search.getByRole("status")).toHaveText("6 guides");

  await page.keyboard.type("release passport");
  await expect(search.getByRole("status")).toHaveText("1 of 6 guides");
  await expect(index.getByRole("link", { name: "Copy & export" })).toHaveAttribute("href", "#exports");
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/\/docs#exports$/);
  const result = page.getByRole("region", { name: "Copy & export" });
  await expect(result).toBeFocused();
  await input.scrollIntoViewIfNeeded();
  await input.focus();
  await page.keyboard.press("Enter");
  await expect(result).toBeFocused();
  await expect(page.getByRole("heading", { name: "Copy & export" })).toBeInViewport();
  await page.keyboard.press("Tab");
  await expect(page.getByRole("heading", { name: "Copy & export" }).getByRole("link")).toBeFocused();

  await expect(page.getByRole("banner").getByRole("link", { name: "Aftercut home" })).toHaveAttribute("href", "/");
  await expect(page.getByRole("banner").getByRole("link", { name: "Open Studio" })).toHaveAttribute("href", "/studio");
  await expect(page.getByRole("link", { name: "Open your projects" })).toHaveAttribute("href", "/studio/projects");
  await expect(page.getByRole("link", { name: "Open account generation settings" })).toHaveAttribute("href", "/studio/generate");
  await expect(page.getByRole("contentinfo").getByRole("link", { name: "Back to Studio" })).toHaveAttribute("href", "/studio");
  expect(unexpected).toEqual([]);
});

test("the public guide reflows at 320px with 200% text and opens direct chapter links", async ({ page, baseURL }) => {
  const unexpected = await isolateGuide(page, baseURL);
  await page.setViewportSize({ width: 320, height: 430 });
  await page.emulateMedia({ reducedMotion: "reduce", forcedColors: "active" });
  await page.goto("/docs#privacy");
  await page.addStyleTag({ content: "html { font-size: 200% !important; }" });
  await expect(page.getByRole("region", { name: "Privacy & retention" })).toBeVisible();
  await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth)).toBe(320);
  const index = page.getByRole("navigation", { name: "On this page" });
  const search = index.getByRole("searchbox", { name: "Search guides" });
  await search.fill("preview");
  await expect(search).toBeInViewport();
  await index.getByRole("link", { name: "Getting started" }).click();
  await expect(page).toHaveURL(/\/docs#getting-started$/);
  await expect(page.getByRole("heading", { name: "Getting started", level: 2 })).toBeInViewport();
  expect(unexpected).toEqual([]);
});
