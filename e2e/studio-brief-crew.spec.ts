import { expect, test, type Page } from "@playwright/test";

const preview = "/studio?brief-crew=1";

async function blockOutbound(page: Page, baseURL: string) {
  const origin = new URL(baseURL).origin;
  const forbidden: string[] = [];
  await page.route("**/*", route => {
    const request = route.request();
    const url = new URL(request.url());
    if (url.origin === origin && !url.pathname.startsWith("/api/") && request.method() === "GET") {
      return route.continue();
    }
    forbidden.push(request.method() + " " + url.pathname);
    return route.abort();
  });
  return forbidden;
}

function brief(page: Page) {
  return {
    prompt: page.getByRole("textbox", { name: "Release prompt", exact: true }),
    composer: page.getByRole("region", { name: "Release brief", exact: true }),
    files: page.getByRole("region", { name: "Reference files", exact: true }),
    track: page.locator("[data-brief-crew-preview]"),
    art: page.locator("[data-brief-crew-art]"),
    stages: page.getByRole("list", { name: "Release progress", exact: true }),
  };
}

test("the original crew is an opt-in below the Brief, not a change to the regular composer", async ({ page, baseURL }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.emulateMedia({ colorScheme: "dark", reducedMotion: "no-preference" });
  const forbidden = await blockOutbound(page, baseURL!);
  const { prompt, composer, files, track, art, stages } = brief(page);

  await page.goto("/studio");
  await expect(prompt).toBeEnabled();
  await page.evaluate(() => document.fonts.ready.then(() => true));
  await expect(art).toHaveCount(0);
  const initial = [await composer.boundingBox(), await files.boundingBox()];
  const initialHeight = await page.evaluate(() => document.documentElement.scrollHeight);
  await page.goto(preview);
  await expect(art).toBeVisible();
  await page.evaluate(() => document.fonts.ready.then(() => true));
  await expect(track).toHaveAttribute("aria-hidden", "true");
  await expect(track).toHaveCSS("pointer-events", "none");
  await expect(art.locator("[data-crew-role]")).toHaveCount(3);
  await expect(art).not.toHaveCSS("animation-name", "none");
  await expect(art).toHaveCSS("animation-iteration-count", "1");
  expect((await art.boundingBox())!.y).toBeGreaterThanOrEqual(initial[1]!.y + initial[1]!.height);
  expect([await composer.boundingBox(), await files.boundingBox()]).toEqual(initial);
  expect(await page.evaluate(() => document.documentElement.scrollHeight)).toBe(initialHeight);

  await prompt.focus();
  await expect(prompt).toBeFocused();
  await expect(track).toHaveAttribute("data-brief-crew-preview", "still");
  await expect(art).toHaveCSS("animation-play-state", "paused");
  await prompt.fill("An independent short set on a ferry.");
  await expect(track).toHaveAttribute("data-brief-crew-preview", "dismissed");
  await expect(art).toBeHidden();
  await expect(prompt).toHaveValue("An independent short set on a ferry.");
  await prompt.fill("");
  await expect(art).toBeHidden();

  await stages.getByRole("button", { name: "Titles & copy", exact: true }).press("Enter");
  await expect(art).toHaveCount(0);
  await stages.getByRole("button", { name: "Brief", exact: true }).press("Enter");
  await expect(art).toBeHidden();
  expect(forbidden).toEqual([]);
});

test("reduced motion is static, and a reference makes the one-time crew leave", async ({ page, baseURL }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.emulateMedia({ colorScheme: "light", reducedMotion: "reduce" });
  const forbidden = await blockOutbound(page, baseURL!);
  await page.goto(preview);
  const { files, art, track } = brief(page);
  await expect(art).toBeVisible();
  await expect(art).toHaveCSS("animation-name", "none");
  const upload = files.getByLabel("Reference files", { exact: true });
  await upload.setInputFiles({ name: "local-notes.txt", mimeType: "text/plain", buffer: Buffer.from("Browser-only notes.") });
  await expect(files.getByText("local-notes.txt", { exact: true })).toBeVisible();
  await expect(track).toHaveAttribute("data-brief-crew-preview", "dismissed");
  await expect(art).toBeHidden();
  await files.getByRole("button", { name: "Remove file: local-notes.txt", exact: true }).click();
  await expect(art).toBeHidden();
  expect(forbidden).toEqual([]);
});

test.describe("touch crew preview", () => {
  test.use({ hasTouch: true, isMobile: true, viewport: { width: 320, height: 800 } });

  test("touch only shows static art and never expands the 200% text layout", async ({ page, baseURL }) => {
    const forbidden = await blockOutbound(page, baseURL!);
    const { art } = brief(page);
    const resolve = () => page.evaluate(() => ({
      body: document.documentElement.scrollHeight, width: document.documentElement.scrollWidth,
    }));
    await page.emulateMedia({ colorScheme: "dark", reducedMotion: "no-preference" });
    await page.goto("/studio");
    await page.addStyleTag({ content: "html { font-size: 200% !important; }" });
    await page.evaluate(() => document.fonts.ready.then(() => true));
    const before = await resolve();
    await page.goto(preview);
    await page.addStyleTag({ content: "html { font-size: 200% !important; }" });
    await page.evaluate(() => document.fonts.ready.then(() => true));
    await expect(art).toBeVisible();
    await expect(art).toHaveCSS("animation-name", "none");
    expect(await resolve()).toEqual(before);
    expect(before.width).toBeLessThanOrEqual(320);
    expect(forbidden).toEqual([]);
  });
});
