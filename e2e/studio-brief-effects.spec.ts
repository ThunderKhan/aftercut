import { expect, test, type Locator, type Page } from "@playwright/test";
import { chooseQuickFixtureModel, mountQuickGeneration } from "./quick-generation-fixture";

const background = (page: Page) => page.locator("[data-studio-exact-pewter]");
const outline = (page: Page, phase: "idle" | "focus" | "pending") =>
  page.locator('[data-studio-composer-shader="' + phase + '"]');

async function supportsWebGL2(page: Page) {
  return page.evaluate(() => {
    const probe = document.createElement("canvas").getContext("webgl2");
    probe?.getExtension("WEBGL_lose_context")?.loseContext();
    return Boolean(probe);
  });
}

async function checkVisibleBorder(root: Locator, gl: boolean) {
  await expect(root).toHaveAttribute("aria-hidden", "true");
  await expect(root).toHaveCSS("pointer-events", "none");
  const target = root.locator('[data-slot="ai-glow-border-glow"]');
  await expect(target).toBeVisible();
  if (gl) await expect(target.locator('canvas[data-shader-ready="true"]')).toBeVisible({ timeout: 25_000 });
  else await expect(target.locator("div")).toHaveCSS("opacity", "0.8");
}

test("plain Brief always shows the exact idle border and focus sends nothing", async ({ page, baseURL }) => {
  await page.setViewportSize({ width: 1917, height: 957 });
  await page.emulateMedia({ colorScheme: "dark", reducedMotion: "no-preference" });
  await page.addInitScript(() => {
    const draw = WebGL2RenderingContext.prototype.drawArrays;
    WebGL2RenderingContext.prototype.drawArrays = function (...args) {
      if (this.canvas instanceof HTMLCanvasElement &&
          this.canvas.closest('[data-slot="ai-glow-border-glow"], [data-studio-exact-pewter]')) {
        const previous = Number(this.canvas.dataset.proofDraws ?? "0");
        this.canvas.dataset.proofDraws = String(previous + 1);
      }
      return Reflect.apply(draw, this, args);
    };
  });
  const denied: string[] = [];
  await page.route("**/*", route => {
    const request = route.request();
    const url = new URL(request.url());
    if (url.origin !== new URL(baseURL!).origin || request.method() !== "GET" || url.pathname.startsWith("/api/")) {
      denied.push(request.method() + " " + url.pathname);
      return route.abort();
    }
    return route.continue();
  });
  await page.goto("/studio");
  const gl = await supportsWebGL2(page);
  if (process.env.AFTERCUT_EXPECT_WEBGL === "1") expect(gl).toBe(true);
  const grid = page.locator("[data-studio-grid-marks]");
  const composer = page.getByRole("region", { name: "Release brief", exact: true });
  const prompt = page.getByRole("textbox", { name: "Release prompt", exact: true });
  await expect(prompt).toBeEditable();
  await expect(grid).toHaveCSS("background-size", "20px 20px, 20px 20px, 20px 20px");
  if (gl) await expect(background(page).locator('canvas[data-shader-ready="true"]')).toBeVisible({ timeout: 25_000 });
  await expect(outline(page, "pending")).toHaveCount(0);
  await expect(outline(page, "focus")).toHaveCount(0);
  const idle = outline(page, "idle");
  await checkVisibleBorder(idle, gl);
  const canvas = idle.locator("canvas");
  const firstDraws = gl ? Number(await canvas.getAttribute("data-proof-draws")) : 0;
  // Check persistence after the old transient animation would have disappeared.
  await page.waitForTimeout(6200);
  await checkVisibleBorder(idle, gl);
  if (gl) {
    expect(Number(await canvas.getAttribute("data-proof-draws")) - firstDraws).toBeLessThan(8);
    const backdropCanvas = background(page).locator("canvas");
    const afterSixSeconds = Number(await backdropCanvas.getAttribute("data-proof-draws"));
    await expect.poll(async () => Number(await backdropCanvas.getAttribute("data-proof-draws"))).toBeGreaterThan(afterSixSeconds);
  }
  await expect(background(page)).toHaveAttribute("data-studio-exact-pewter", "play");
  await page.evaluate(() => document.fonts.ready.then(() => true));
  const bounds = await composer.boundingBox();
  await prompt.focus();
  await checkVisibleBorder(outline(page, "focus"), gl);
  await expect(composer).toHaveCSS("outline-style", "solid");
  await expect(background(page)).toHaveAttribute("data-studio-exact-pewter", "play");
  expect(await composer.boundingBox()).toEqual(bounds);
  await expect(outline(page, "pending")).toHaveCount(0);
  await expect(page.getByText(/Waiting for /)).toHaveCount(0);
  const beforeGrowth = (await composer.boundingBox())!.height;
  const release = "A short film about a performer on a ferry.\nA private second line.\nA private third line.";
  await prompt.fill(release);
  await expect(background(page)).toHaveAttribute("data-studio-exact-pewter", "play");
  if (gl) {
    const backdropCanvas = background(page).locator("canvas");
    const beforeWritingDraws = Number(await backdropCanvas.getAttribute("data-proof-draws"));
    await expect.poll(async () => Number(await backdropCanvas.getAttribute("data-proof-draws"))).toBeGreaterThan(beforeWritingDraws);
  }
  await expect.poll(async () => (await composer.boundingBox())!.height).toBeGreaterThan(beforeGrowth);
  const edge = page.locator('[data-slot="ai-glow-border-glow"]');
  await expect.poll(async () => (await edge.boundingBox())!.height).toBeGreaterThan(beforeGrowth);
  await composer.getByRole("button", { name: "Generate release kit", exact: true }).click();
  await expect(page.getByRole("status").filter({ hasText: "No models available here." })).toBeVisible();
  await expect(prompt).toHaveValue(release);
  await expect(outline(page, "focus")).toHaveCount(0);
  await expect(outline(page, "pending")).toHaveCount(0);
  await checkVisibleBorder(idle, gl);
  expect(denied).toEqual([]);
});

test("no WebGL, reduced motion, and forced colors keep a usable regular Brief with fixed marks", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 844 });
  await page.emulateMedia({ colorScheme: "light", reducedMotion: "reduce" });
  await page.addInitScript(() => {
    const native = HTMLCanvasElement.prototype.getContext;
    Object.defineProperty(HTMLCanvasElement.prototype, "getContext", {
      value(this: HTMLCanvasElement, type: string, ...args: unknown[]) {
        return type.startsWith("webgl") ? null : Reflect.apply(native, this, [type, ...args]);
      },
    });
  });
  await page.goto("/studio");
  await expect(page.locator("[data-studio-grid-marks]")).toHaveCSS("background-size", "40px 40px, 40px 40px, 100% 100%");
  await expect(background(page)).toHaveAttribute("data-studio-exact-pewter", "still");
  await expect(background(page).locator("canvas")).toHaveAttribute("data-shader-stage", "context-unavailable");
  await expect(background(page).locator("canvas[data-shader-ready]")).toHaveCount(0);
  const prompt = page.getByRole("textbox", { name: "Release prompt", exact: true });
  // The server's read-only control can receive programmatic focus before React
  // attaches the handlers. Wait for the usable Studio entry point.
  await expect(prompt).toBeEditable();
  await checkVisibleBorder(outline(page, "idle"), false);
  await prompt.focus();
  await checkVisibleBorder(outline(page, "focus"), false);
  await expect(outline(page, "focus").locator('[data-slot="ai-glow-border-glow"] div')).toHaveCSS("transition-duration", "0s");
  await page.emulateMedia({ forcedColors: "active" });
  await expect(page.locator("[data-studio-composer-shader]")).toHaveCount(0);
  await expect(page.locator("[data-studio-brief-grid]")).toBeHidden();
  await expect(prompt).toBeEditable();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320);
});

for (const scenario of ["stop", "success", "error"] as const) {
  test(`an actual mocked Quick send lights the exact border until ${scenario}`, async ({ page, context }) => {
    const narrow = scenario === "error";
    await page.setViewportSize({ width: narrow ? 390 : 1180, height: 844 });
    await page.emulateMedia({ colorScheme: narrow ? "light" : "dark", reducedMotion: narrow ? "reduce" : "no-preference" });
    const { origin, posts, denied } = await mountQuickGeneration(context);
    let release!: () => void;
    const received = new Promise<void>(resolve => { release = resolve; });
    const sent: unknown[] = [];
    await page.route(origin + "/api/generate", async route => {
      if (route.request().method() !== "POST") return route.fallback();
      sent.push(route.request().postDataJSON());
      await received;
      if (scenario === "error") await route.abort("failed");
      else await route.fallback().catch(() => {});
    });
    try {
      await page.goto(origin + "/studio");
      const gl = !narrow && await supportsWebGL2(page);
      const button = (name: string) => page.getByRole("button", { name, exact: true });
      const textbox = (name: string) => page.getByRole("textbox", { name, exact: true });
      const privateBrief = "PRIVATE ONLY: the final scene is set at a lighthouse.";
      const privateFile = "private-scene.txt";
      const approvedTopic = "An independent film about a ferry crew.";
      await textbox("Release prompt").fill(privateBrief);
      await page.getByRole("region", { name: "Reference files", exact: true })
        .getByLabel("Reference files", { exact: true }).setInputFiles({
          name: privateFile, mimeType: "text/plain", buffer: Buffer.from("PRIVATE-ATTACHMENT: this does not leave Studio."),
        });
      await expect(page.getByText(privateFile, { exact: true })).toBeVisible();
      await chooseQuickFixtureModel(page);
      await textbox("Public topic").fill(approvedTopic);
      await expect(outline(page, "pending")).toHaveCount(0);
      expect(sent).toEqual([]);

      await button("Send to Groq and generate").click();
      await expect(page.getByRole("status").filter({ hasText: "Waiting for Groq" })).toBeVisible();
      if (narrow) await expect(outline(page, "pending")).toBeHidden();
      else await checkVisibleBorder(outline(page, "pending"), gl);
      await expect.poll(() => sent.length).toBe(1);
      expect(sent[0]).toMatchObject({ consent: true, input: { topic: approvedTopic }, selection: {
        provider: "groq", model: "openai/gpt-oss-20b",
      } });
      expect(JSON.stringify(sent[0])).not.toMatch(/PRIVATE ONLY|PRIVATE-ATTACHMENT|private-scene/i);
      await expect(background(page)).toHaveAttribute("data-studio-exact-pewter", "still");

      if (scenario === "stop") {
        await button("Stop waiting").click();
        await expect(page.getByRole("alert")).toContainText("Stopped waiting here");
        release();
      } else {
        release();
        if (scenario === "success") await expect(page.getByLabel("Selected title", { exact: true })).toBeVisible();
        else await expect(page.getByRole("alert")).toContainText("before a result arrived");
      }
      await expect(outline(page, "pending")).toHaveCount(0);
      if (scenario === "success") {
        await checkVisibleBorder(outline(page, "idle"), gl);
      } else {
        if (narrow) await button("Review Brief to retry").click();
        await checkVisibleBorder(outline(page, "idle"), gl);
        await expect(textbox("Release prompt")).toHaveValue(privateBrief);
        await expect(page.getByText(privateFile, { exact: true })).toBeVisible();
      }
      expect(sent).toHaveLength(1);
      expect(posts.length).toBeLessThanOrEqual(1);
      expect(denied).toEqual([]);
    } finally {
      release();
    }
  });
}
