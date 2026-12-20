import { expect, test, type Locator, type Page } from "@playwright/test";

const preview = "/studio?brief-crew=1";
const atlas = "/studio-art/film-crew.png";

async function traceNetwork(page: Page, baseURL: string) {
  const origin = new URL(baseURL).origin;
  const forbidden: string[] = [];
  const artRequests: string[] = [];
  await page.route("**/*", route => {
    const request = route.request();
    const url = new URL(request.url());
    if (url.origin === origin && !url.pathname.startsWith("/api/") && request.method() === "GET") {
      if (url.pathname === atlas) artRequests.push(url.pathname);
      return route.continue();
    }
    forbidden.push(request.method() + " " + url.pathname);
    return route.abort();
  });
  return { forbidden, artRequests };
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

const x = (item: Locator) => item.evaluate(node => new DOMMatrixReadOnly(getComputedStyle(node).transform).m41);

test("the full-width crowd crosses in both directions without moving or replacing the real Brief", async ({ page, baseURL }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.emulateMedia({ colorScheme: "dark", reducedMotion: "no-preference" });
  const { forbidden, artRequests } = await traceNetwork(page, baseURL!);
  const { prompt, composer, files, track, art, stages } = brief(page);

  await page.goto("/studio");
  await expect(prompt).toBeEditable();
  await page.evaluate(() => document.fonts.ready.then(() => true));
  await expect(art).toHaveCount(0);
  expect(artRequests).toEqual([]);
  const initial = [await composer.boundingBox(), await files.boundingBox()];
  const initialHeight = await page.evaluate(() => document.documentElement.scrollHeight);
  await page.goto(preview);
  await expect(prompt).toBeEditable();
  await expect(art).toBeVisible();
  await page.evaluate(() => document.fonts.ready.then(() => true));
  await expect(art).toHaveAttribute("aria-hidden", "true");
  await expect(art).toHaveCSS("pointer-events", "none");
  await expect(art.locator("[data-crew-role]")).toHaveCount(20);
  await expect.poll(() => artRequests.length).toBe(1);
  const bed = (await art.boundingBox())!;
  const workspace = (await page.getByRole("main").boundingBox())!;
  expect(bed.width).toBe(workspace.width);
  expect(bed.y).toBeGreaterThanOrEqual(initial[1]!.y + initial[1]!.height);
  expect([await composer.boundingBox(), await files.boundingBox()]).toEqual(initial);
  expect(await page.evaluate(() => document.documentElement.scrollHeight)).toBe(initialHeight);

  const front = art.locator('[data-depth="near"][data-crew-role="camera"]');
  const reverse = art.locator('[data-depth="near"][data-crew-role="case"]');
  const far = art.locator('[data-depth="far"][data-crew-role="tripod"]');
  await expect(art).toHaveCSS("overflow", "hidden");
  const foreground = (await front.boundingBox())!;
  const cropped = (bed.y + bed.height - foreground.y) / foreground.height;
  expect(cropped).toBeGreaterThan(.39);
  expect(cropped).toBeLessThan(.47);
  expect(foreground.y + foreground.height).toBeGreaterThan(bed.y + bed.height);
  await expect(front).toHaveCSS("animation-iteration-count", "infinite");
  await expect(front).toHaveCSS("animation-duration", "17s");
  await expect(far).toHaveCSS("animation-duration", "32s");
  await expect(reverse).toHaveCSS("animation-direction", "reverse");
  const frame = await Promise.all([x(front), x(reverse), x(far)]);
  await expect.poll(async () => (await x(front)) - frame[0]).toBeGreaterThan(15);
  expect((await x(reverse)) - frame[1]).toBeLessThan(-10);
  expect((await x(far)) - frame[2]).toBeLessThan(-5);
  expect(await x(front)).toBeGreaterThan(frame[0] + Math.abs((await x(far)) - frame[2]));
  expect([await composer.boundingBox(), await files.boundingBox()]).toEqual(initial);
  await page.getByRole("button", { name: "Pause crew animation" }).click();
  await expect(front).toHaveCSS("animation-play-state", "paused");
  await page.getByRole("button", { name: "Play crew animation" }).press("Enter");
  await expect(front).toHaveCSS("animation-play-state", "running");

  await prompt.focus();
  await expect(prompt).toBeFocused();
  await expect(track).toHaveAttribute("data-brief-crew-preview", "still");
  await expect(front).toHaveCSS("animation-play-state", "paused");
  const frozen = await x(front);
  await page.waitForTimeout(180);
  expect(await x(front)).toBe(frozen);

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

test("the crowd follows the live grid edge as the sidebar opens and closes without resetting its clock", async ({ page }) => {
  await page.setViewportSize({ width: 1920, height: 1080 });
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.goto(preview);
  const { art } = brief(page);
  const rail = page.locator(".studio-entry > aside");
  const front = art.locator('[data-depth="near"][data-crew-role="camera"]');
  await expect(front).toHaveCSS("animation-play-state", "running");
  const animation = await front.evaluateHandle(node => node.getAnimations()[0]);
  const clock = () => front.evaluate((node, original) => ({
    same: node.getAnimations()[0] === original,
    time: Number(original?.currentTime),
  }), animation);
  const geometry = async () => {
    const [r, crowd] = await Promise.all([rail.boundingBox(), art.boundingBox()]);
    return { railEnd: r!.x + r!.width, crowdLeft: crowd!.x, crowdRight: crowd!.x + crowd!.width };
  };
  const initial = await geometry();
  expect(initial.crowdLeft).toBeCloseTo(initial.railEnd);
  expect(initial.crowdRight).toBeCloseTo(1920);
  expect((await page.getByRole("main").boundingBox())!.width).toBeLessThan(1920 - initial.railEnd);

  async function toggle(buttonName: string) {
    return page.getByRole("button", { name: buttonName, exact: true }).evaluate(async button => {
      const shell = button.closest(".studio-entry")!;
      const railNode = shell.querySelector("aside")!;
      const scene = shell.querySelector("[data-brief-crew-art]")!;
      if (!(button instanceof HTMLButtonElement)) throw new Error("Missing sidebar toggle");
      button.click();
      const samples: number[] = [];
      for (let i = 0; i < 10; i++) {
        await new Promise(requestAnimationFrame);
        samples.push(Math.abs(scene.getBoundingClientRect().left - railNode.getBoundingClientRect().right));
      }
      return Math.max(...samples);
    });
  }

  const t0 = await clock();
  expect(await toggle("Collapse sidebar")).toBeLessThanOrEqual(1);
  await expect.poll(async () => (await geometry()).railEnd).toBeCloseTo(64);
  const collapsed = await geometry();
  expect(collapsed.crowdLeft).toBeCloseTo(collapsed.railEnd);
  expect(collapsed.crowdRight).toBeCloseTo(initial.crowdRight);
  expect(collapsed.crowdLeft).toBeLessThan(initial.crowdLeft - 130);
  const t1 = await clock();
  expect(t1.same && t1.time > t0.time).toBe(true);

  expect(await toggle("Expand sidebar")).toBeLessThanOrEqual(1);
  await expect.poll(async () => (await geometry()).railEnd).toBeCloseTo(initial.railEnd);
  expect((await geometry()).crowdLeft).toBeCloseTo(initial.crowdLeft);
  const t2 = await clock();
  expect(t2.same && t2.time > t1.time).toBe(true);
  await expect(page.getByRole("link", { name: "Projects", exact: true })).toBeVisible();
  await animation.dispose();
});

test("reduced motion shows a still scene and real reference work dismisses it once", async ({ page, baseURL }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.emulateMedia({ colorScheme: "light", reducedMotion: "reduce" });
  const { forbidden } = await traceNetwork(page, baseURL!);
  await page.goto(preview);
  const { files, art, track } = brief(page);
  await expect(art).toBeVisible();
  await expect(art.locator("[data-crew-role]").first()).toHaveCSS("animation-name", "none");
  await expect(page.getByRole("button", { name: "Pause crew animation" })).toBeHidden();
  const picker = page.waitForEvent("filechooser");
  await files.getByRole("button", { name: "Attach files", exact: true }).click();
  await expect(track).toHaveAttribute("data-brief-crew-preview", "still");
  await (await picker).setFiles({ name: "local-notes.txt", mimeType: "text/plain", buffer: Buffer.from("Browser-only notes.") });
  await expect(files.getByText("local-notes.txt", { exact: true })).toBeVisible();
  await expect(track).toHaveAttribute("data-brief-crew-preview", "dismissed");
  await expect(art).toBeHidden();
  await files.getByRole("button", { name: "Remove file: local-notes.txt", exact: true }).click();
  await expect(art).toBeHidden();
  expect(forbidden).toEqual([]);
});

test.describe("touch crew preview", () => {
  test.use({ hasTouch: true, isMobile: true, viewport: { width: 320, height: 800 } });

  test("touch presents a smaller crowd without expanding the 200% text layout", async ({ page, baseURL }) => {
    const { forbidden } = await traceNetwork(page, baseURL!);
    const { prompt, track, art } = brief(page);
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
    await expect(art.locator("[data-crew-role]:visible")).toHaveCount(9);
    expect(await resolve()).toEqual(before);
    expect(before.width).toBeLessThanOrEqual(320);
    await prompt.tap();
    await expect(track).toHaveAttribute("data-brief-crew-preview", "still");
    await prompt.fill("A first film.");
    await expect(prompt).toHaveValue("A first film.");
    await expect(art).toBeHidden();
    expect(forbidden).toEqual([]);
  });
});
