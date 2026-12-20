import { expect, test, type Locator } from "@playwright/test";
import { mountQuickGeneration } from "./quick-generation-fixture";

function projection(light: Locator) {
  return light.evaluate(element => {
    const shape = getComputedStyle(element);
    const beam = getComputedStyle(element, "::before");
    return {
      mask: shape.maskSize, image: shape.maskImage,
      animation: beam.animationName, iteration: beam.animationIterationCount,
      playback: beam.animationPlayState, transform: beam.transform,
    };
  });
}

test("a single projection pass changes color over fixed marks and settles while the real Brief is in use", async ({ page }) => {
  await page.setViewportSize({ width: 1123, height: 702 });
  await page.emulateMedia({ colorScheme: "dark", reducedMotion: "no-preference" });
  await page.goto("/studio");
  const grid = page.locator("[data-studio-brief-grid]");
  const light = page.locator("[data-studio-grid-light]");
  const composer = page.getByRole("region", { name: "Release brief", exact: true });
  const prompt = page.getByRole("textbox", { name: "Release prompt", exact: true });
  const trace = page.locator("[data-studio-composer-trace]");
  await expect(prompt).toBeEditable();
  await expect(light).toBeVisible();
  await page.evaluate(() => document.fonts.ready.then(() => true));
  const bounds = await composer.boundingBox();
  const initial = await projection(light);
  expect(initial.mask).toBe("20px 20px");
  expect(initial.image).toContain("radial-gradient(circle");
  expect(initial.animation).not.toBe("none");
  expect(initial.iteration).toBe("1");
  await expect.poll(async () => (await projection(light)).transform).not.toBe(initial.transform);
  await expect(trace).toHaveCount(0);

  await prompt.focus();
  await expect.poll(async () => (await projection(light)).playback).toBe("paused");
  await expect(composer).toHaveCSS("outline-style", "solid");
  const stopped = (await projection(light)).transform;
  await page.waitForTimeout(160);
  expect((await projection(light)).transform).toBe(stopped);
  expect(await composer.boundingBox()).toEqual(bounds);

  const brief = "A short film about a performer on a ferry.";
  await prompt.fill(brief);
  await expect(grid).toHaveAttribute("data-light-quiet", "true");
  await expect(trace).toHaveCount(0);
  await composer.getByRole("button", { name: "Generate release kit", exact: true }).click();
  await expect(page.getByRole("status").filter({ hasText: "No models available here." })).toBeVisible();
  await expect(prompt).toHaveValue(brief);
  await expect(trace).toHaveCount(0);

  await page.emulateMedia({ colorScheme: "light", reducedMotion: "reduce" });
  await expect.poll(async () => (await projection(light)).animation).toBe("none");
  expect((await projection(light)).mask).toBe("40px 40px, 40px 40px");
  expect((await projection(light)).image).toMatch(/linear-gradient/);
  await expect(light).toBeVisible();
  await page.emulateMedia({ forcedColors: "active" });
  await expect(light).toBeHidden();
  await expect(prompt).toBeEditable();
});

for (const scenario of ["stop", "success", "error"] as const) {
  test(`one actual mocked Quick send controls the perimeter, ending on ${scenario}`, async ({ page, context }) => {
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
      const button = (name: string) => page.getByRole("button", { name, exact: true });
      const textbox = (name: string) => page.getByRole("textbox", { name, exact: true });
      const trace = page.locator("[data-studio-composer-trace]");
      const privateBrief = "PRIVATE ONLY: the final scene is set at a lighthouse.";
      const privateFile = "private-scene.txt";
      const approvedTopic = "An independent film about a ferry crew.";
      await textbox("Release prompt").fill(privateBrief);
      await page.getByRole("region", { name: "Reference files", exact: true })
        .getByLabel("Reference files", { exact: true }).setInputFiles({
          name: privateFile, mimeType: "text/plain", buffer: Buffer.from("PRIVATE-ATTACHMENT: this does not leave Studio."),
        });
      await expect(page.getByText(privateFile, { exact: true })).toBeVisible();
      await button("Model setup").click();
      await button("Check account access").click();
      await expect(page.getByText("Selectable in Studio", { exact: true })).toBeVisible();
      await button("Close settings").click();
      await button("Choose model").click();
      await button("GPT-OSS 20B").click();
      await textbox("Public topic").fill(approvedTopic);
      await expect(trace).toHaveCount(0);
      expect(sent).toEqual([]);

      await button("Send to Groq and generate").click();
      await expect(page.getByRole("status").filter({ hasText: "Waiting for Groq" })).toBeVisible();
      await expect(trace).toHaveAttribute("aria-hidden", "true");
      await expect(trace).toHaveCSS("pointer-events", "none");
      await expect.poll(() => sent.length).toBe(1);
      expect(sent[0]).toMatchObject({ consent: true, input: { topic: approvedTopic }, selection: {
        provider: "groq", model: "openai/gpt-oss-20b",
      } });
      expect(JSON.stringify(sent[0])).not.toMatch(/PRIVATE ONLY|PRIVATE-ATTACHMENT|private-scene/i);
      await expect(page.locator("[data-studio-brief-grid]")).toHaveAttribute("data-light-quiet", "true");
      expect(await trace.evaluate(node => node.querySelector("rect")!.getBBox().width)).toBeGreaterThan(250);
      if (narrow) {
        await expect(trace).toHaveCSS("animation-name", "none");
        await expect(trace.locator("rect").last()).toHaveCSS("animation-name", "none");
        // This isolated request fixture omits Tailwind's generated utility CSS.
        // Compare like for like with the same pending controls and only the SVG off.
        const geometry = await trace.evaluate(visual => {
          const bounds = () => [document.documentElement.scrollWidth, visual.parentElement!.getBoundingClientRect().width];
          const rendered = bounds();
          visual.style.display = "none";
          const plain = bounds();
          visual.style.removeProperty("display");
          return { rendered, plain };
        });
        expect(geometry.rendered).toEqual(geometry.plain);
      } else {
        const tip = trace.locator("rect").last();
        await expect(tip).not.toHaveCSS("animation-name", "none");
        await expect(tip).toHaveCSS("animation-iteration-count", "1");
        await expect(tip).toHaveCSS("animation-delay", "0.16s");
        const initial = await tip.evaluate(node => getComputedStyle(node).strokeDashoffset);
        await expect.poll(() => tip.evaluate(node => getComputedStyle(node).strokeDashoffset)).not.toBe(initial);
        if (scenario === "stop") {
          await page.emulateMedia({ forcedColors: "active" });
          await expect(trace).toBeHidden();
          await page.emulateMedia({ forcedColors: "none" });
        }
      }

      if (scenario === "stop") {
        await button("Stop waiting").click();
        await expect(page.getByRole("alert")).toContainText("Stopped waiting here");
        release();
      } else {
        release();
        if (scenario === "success") await expect(page.getByLabel("Selected title", { exact: true })).toBeVisible();
        else await expect(page.getByRole("alert")).toContainText("before a result arrived");
      }
      await expect(trace).toHaveCount(0);
      if (scenario !== "success") {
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
