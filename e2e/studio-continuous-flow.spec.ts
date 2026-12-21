import { expect, test, type Page } from "@playwright/test";
import { randomUUID } from "node:crypto";
import { chooseQuickFixtureModel, mountQuickGeneration } from "./quick-generation-fixture";

const privateBrief = "PRIVATE BRIEF: Do not reveal the third act. Write in Hindi.";
const privateNote = "PRIVATE NOTE: The radio gives away the ending.";
const filename = "private-radio-notes.txt";
const publicTopic = "A short film about a broken radio.";
const ownTitle = "A title edited in this tab";
const newTitle = "The Second Signal";

function controls(page: Page) {
  const steps = page.getByRole("list", { name: "Release progress" });
  const step = (name: string) => steps.getByRole("button", { name, exact: true });
  const button = (name: string) => page.getByRole("button", { name, exact: true });
  const brief = page.getByRole("textbox", { name: "Release prompt" });
  const editor = page.getByRole("region", { name: "Edit and approve this release" });
  const publicInput = page.getByRole("textbox", { name: "Public topic", exact: true });
  return { step, button, brief, editor, publicInput, active: steps.locator('[aria-current="step"]') };
}


for (const width of [390, 1440]) {
  test(`Studio continues from a verified send into copy and review at ${width}px`, async ({ page, context }) => {
    test.setTimeout(120_000);
    await page.setViewportSize({ width, height: 810 });
    await page.emulateMedia({ colorScheme: width === 390 ? "light" : "dark", reducedMotion: "reduce" });
    const { origin, checks, denied } = await mountQuickGeneration(context);
    const sent: unknown[] = [];
    let release!: () => void;
    const held = new Promise<void>(resolve => { release = resolve; });
    await page.route(origin + "/api/generate", async route => {
      if (route.request().method() !== "POST") return route.fallback();
      sent.push(route.request().postDataJSON());
      await held;
      await route.fallback().catch(() => {});
    });

    try {
      await page.goto(origin + "/studio");
      await expect(page.getByRole("button", { name: "Model setup", exact: true })).toHaveCount(0);
      await expect(page.getByRole("dialog", { name: "Settings", exact: true })).toHaveCount(0);
      expect(checks).toHaveLength(0);
      const { active, brief, button, editor, publicInput, step } = controls(page);
      const expandRail = button("Expand sidebar");
      if (width > 390) {
        await expect(expandRail).toHaveAttribute("aria-expanded", "false");
        await expandRail.click();
        await expect(button("Collapse sidebar")).toHaveAttribute("aria-expanded", "true");
      } else {
        await expect(expandRail).toHaveCount(0);
      }
      await brief.fill(privateBrief);
      const sourcePrompt = await brief.elementHandle();
      const initialGrid = await page.locator("[data-studio-brief-grid]").elementHandle();
      let copyBriefWidth = 0;
      await page.getByRole("region", { name: "Reference files" })
        .getByLabel("Reference files", { exact: true }).setInputFiles({
          name: filename, mimeType: "text/plain", buffer: Buffer.from(privateNote),
        });
      await expect(page.getByText(filename, { exact: true })).toBeVisible();
      await chooseQuickFixtureModel(page);
      expect(checks).toHaveLength(1);
      const send = button("Send to Groq and generate");
      await expect(send).toBeDisabled();
      await expect(publicInput).toHaveValue("");
      await expect(publicInput).toBeFocused();
      await expect(brief).toHaveCount(0);
      await expect(page.locator("textarea#release-prompt")).toHaveCount(1);
      expect(await publicInput.evaluate((node, source) => node === source, sourcePrompt)).toBe(true);
      await expect(page.getByText("Ready to send", { exact: true })).toHaveCount(0);
      await expect(active).toContainText("Brief");
      expect(sent).toEqual([]);
      await publicInput.fill(publicTopic);
      await publicInput.press("Shift+Enter");
      await expect(publicInput).toHaveValue(publicTopic + "\n");
      await publicInput.fill(publicTopic);
      expect(sent).toEqual([]);
      await button("Choose model, selected GPT-OSS 20B").press("Enter");
      await button("Private brief (no model)").press("Enter");
      await expect(brief).toHaveValue(privateBrief);
      await expect(brief).toBeFocused();
      await button("Choose model").press("Enter");
      await page.getByRole("button", { name: "GPT-OSS 20B", exact: true }).press("Enter");
      await expect(publicInput).toHaveValue(publicTopic);
      expect(checks).toHaveLength(1);
      await send.click();

      await expect(active).toContainText("Titles & copy");
      await expect(page.getByRole("heading", { name: "Titles & copy", level: 1 })).toBeFocused();
      const pending = page.getByRole("region", { name: "Generation status" });
      await expect(pending).toContainText("Waiting for Groq");
      await expect(pending).toHaveCSS("border-top-width", "0px");
      await expect.poll(() => sent.length).toBe(1);
      expect(sent[0]).toMatchObject({ consent: true, input: { topic: publicTopic }, selection: {
        provider: "groq", model: "openai/gpt-oss-20b",
      } });
      expect((sent[0] as { input: unknown }).input).toEqual({ topic: publicTopic, language: "en" });
      for (const value of [privateBrief, filename, privateNote]) expect(JSON.stringify(sent[0])).not.toContain(value);
      if (width > 390) {
        await expect(publicInput).not.toBeEditable();
        expect((await publicInput.boundingBox())!.x).toBeLessThan((await pending.boundingBox())!.x);
        copyBriefWidth = (await page.locator('[data-studio-tray="brief"]').boundingBox())!.width;
      } else {
        await expect(brief).toHaveCount(0);
        await step("Brief").click();
        await expect(publicInput).toHaveValue(publicTopic);
        await expect(publicInput).not.toBeEditable();
        await step("Titles & copy").click();
        await expect(pending).toBeVisible();
      }

      release();
      await expect(editor.getByRole("textbox", { name: "Selected title", exact: true })).toBeEditable({ timeout: 15_000 });
      const title = editor.getByRole("textbox", { name: "Selected title", exact: true });
      const choices = editor.getByRole("heading", { name: "Title options", exact: true });
      const copyHeader = editor.getByRole("heading", { name: "Release copy", exact: true });
      await expect(choices).toBeVisible();
      await expect(copyHeader).toBeVisible();
      if (width === 1440) {
        expect((await choices.boundingBox())!.x).toBeLessThan((await copyHeader.boundingBox())!.x);
      }
      const editTags = editor.getByRole("button", { name: "Edit YouTube tags", exact: true });
      await editTags.click();
      const tags = editor.getByRole("textbox", { name: "YouTube tags", exact: true });
      await expect(tags).toBeFocused();
      await tags.fill("test tag\nsecond tag");
      await tags.press("Tab");
      await editor.getByRole("button", { name: "Remove second tag", exact: true }).click();
      await expect(tags).toHaveValue("test tag");
      await title.fill(ownTitle);
      await step("Brief").press("Enter");
      await expect(brief).toHaveValue(privateBrief);
      expect(await brief.evaluate((node, source) => node === source, sourcePrompt)).toBe(true);
      await expect(page.getByText(filename, { exact: true })).toBeVisible();
      await step("Titles & copy").press("Enter");
      await expect(title).toHaveValue(ownTitle);
      await editor.getByRole("button", { name: "Review & export", exact: true }).click();
      await expect(active).toContainText("Review & export");
      await expect(page.getByRole("button", { name: "Edit copy", exact: true })).toHaveCount(1);
      await expect(editor.getByRole("button", { name: "Approve for export", exact: true })).toBeVisible();
      const stageWindows = page.locator('div[data-stage="review"] > div');
      const workWindow = stageWindows.filter({ has: editor });
      await expect(workWindow).toHaveCSS("border-top-style", "solid");
      expect(parseFloat(await workWindow.evaluate(panel => getComputedStyle(panel).borderTopLeftRadius))).toBeGreaterThan(10);
      if (width > 390) {
        const summary = page.getByRole("region", { name: "Copy summary" });
        const briefWindow = stageWindows.filter({ has: brief });
        await expect(summary).toContainText(ownTitle);
        await expect(summary).toContainText("test tag");
        await expect(summary.getByRole("button", { name: "Refine copy" })).toBeVisible();
        await expect(summary.getByText("Description", { exact: true })).toBeVisible();
        await expect(briefWindow).toHaveCSS("overflow", "visible");
        for (const panel of [briefWindow, summary]) {
          expect(parseFloat(await panel.evaluate(el => getComputedStyle(el).borderTopLeftRadius))).toBeGreaterThan(10);
          await expect(panel).toHaveCSS("animation-name", "none");
        }
        const left = (await briefWindow.boundingBox())!;
        const middle = (await summary.boundingBox())!;
        const right = (await workWindow.boundingBox())!;
        expect(left.x + left.width).toBeLessThan(middle.x);
        expect(middle.x + middle.width).toBeLessThan(right.x);
        expect(Math.abs(left.y - right.y)).toBeLessThan(1);
        expect(Math.abs(middle.y - right.y)).toBeLessThan(1);
        expect(right.width).toBeGreaterThan(left.width);
        expect(left.width).toBeLessThan(copyBriefWidth);
        await expect(button("Collapse sidebar")).toHaveAttribute("aria-expanded", "true");
        const trigger = button("Choose model");
        const triggerText = trigger.locator("span").first();
        expect(await triggerText.evaluate(node => node.scrollWidth <= node.clientWidth + 1)).toBe(true);
        await trigger.click();
        const picker = page.getByRole("region", { name: "Choose a model" });
        await expect(picker).toBeVisible();
        await expect(picker).toHaveCSS("position", "fixed");
        const triggerBox = (await trigger.boundingBox())!;
        const menuBox = (await picker.boundingBox())!;
        expect(Math.abs((triggerBox.x + triggerBox.width) - (menuBox.x + menuBox.width))).toBeLessThan(3);
        expect(menuBox.y).toBeGreaterThanOrEqual(0);
        expect(menuBox.y + menuBox.height).toBeLessThanOrEqual(810);
        await trigger.press("Escape");
        await expect(picker).toBeHidden();
        await expect(trigger).toBeFocused();
        await page.setViewportSize({ width: 1140, height: 810 });
        const compact = (await briefWindow.boundingBox())!;
        const below = (await summary.boundingBox())!;
        const main = (await workWindow.boundingBox())!;
        expect(Math.abs(compact.x - below.x)).toBeLessThan(1);
        expect(Math.abs(compact.y + compact.height - below.y)).toBeLessThan(1);
        expect(compact.x + compact.width).toBeLessThan(main.x);
        const compactView = await page.evaluate(() => ({
          width: document.documentElement.scrollWidth,
          offenders: Array.from(document.querySelectorAll("body *")).flatMap(node => {
            const box = node.getBoundingClientRect();
            return box.right > innerWidth + 1
              ? [{ node: node.tagName, className: node.getAttribute("class"), width: box.width, right: box.right }]
              : [];
          }).slice(0, 12),
        }));
        expect(compactView.width, JSON.stringify(compactView.offenders)).toBe(1140);
        await page.setViewportSize({ width, height: 810 });
      } else {
        await expect(brief).toHaveCount(0);
      }
      const grid = page.locator("[data-studio-brief-grid]");
      await expect(grid).toHaveCount(1);
      expect(await grid.evaluate((node, initial) => node === initial, initialGrid)).toBe(true);
      await expect(page).toHaveURL(origin + "/studio");
      const view = await page.evaluate(() => {
        const width = document.documentElement.scrollWidth;
        const viewport = document.documentElement.clientWidth;
        return { width, offenders: Array.from(document.querySelectorAll("main *")).flatMap(node => {
          const rect = node.getBoundingClientRect();
          return rect.right > viewport + 1 ? [{ tag: node.tagName, className: node.getAttribute("class"), right: rect.right }] : [];
        }).slice(0, 10) };
      });
      expect(view.width, JSON.stringify(view.offenders)).toBe(width);
      expect(sent).toHaveLength(1);
      expect(denied).toEqual([]);
    } finally {
      release();
    }
  });
}

test("a failed authorized replacement preserves the previous edits until another authorized replacement succeeds", async ({ page, context }) => {
  test.setTimeout(240_000);
  await page.setViewportSize({ width: 1440, height: 810 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  const { origin, fixture, denied, grant } = await mountQuickGeneration(context);
  let attempt = 0;
  const releases = new Map<number, () => void>();
  await page.route(origin + "/api/generate", async route => {
    if (route.request().method() !== "POST") return route.fallback();
    const current = ++attempt;
    if (current === 1) return route.fallback();
    await new Promise<void>(resolve => { releases.set(current, resolve); });
    try {
      if (current === 2) await route.abort("failed");
      else await route.fulfill({ json: {
        ...fixture,
        requestId: randomUUID(),
        generation: { ...fixture.generation, ...grant, id: randomUUID() },
        kit: {
          ...fixture.kit, id: randomUUID(),
          titles: fixture.kit.titles.map(candidate =>
            candidate.strategy === fixture.kit.selectedTitle ? { ...candidate, text: newTitle } : candidate),
        },
      } });
    } catch { /* The test may close the intercepted request during cleanup. */ }
  });

  try {
    await page.goto(origin + "/studio");
    const { brief, button, editor, publicInput } = controls(page);
    await brief.fill(privateBrief);
    await chooseQuickFixtureModel(page);
    await publicInput.fill(publicTopic);
    await button("Send to Groq and generate").click();
    const title = editor.getByRole("textbox", { name: "Selected title", exact: true });
    await title.fill(ownTitle);
    await chooseQuickFixtureModel(page);
    await publicInput.fill("A new public summary for the same private brief.");
    await button("Send to Groq and generate").click();

    await expect(page.getByRole("region", { name: "Generation status" })).toContainText("previous copy");
    await expect(title).toHaveValue(ownTitle);
    await expect(title).toBeDisabled();
    await expect.poll(() => releases.has(2)).toBe(true);
    releases.get(2)?.();
    await expect(page.getByRole("region", { name: "Generation problem" })).toContainText("connection ended", { timeout: 15_000 });
    await expect(title).toHaveValue(ownTitle);
    await expect(title).toBeEditable();
    await button("Review Brief to retry").click();
    await expect(brief).toHaveValue(privateBrief);
    expect(attempt).toBe(2);

    // The mocked access check grants a fresh allowance; the UI never retries itself.
    await chooseQuickFixtureModel(page);
    await button("Send to Groq and generate").click();
    await expect.poll(() => releases.has(3)).toBe(true);
    await expect(title).toHaveValue(ownTitle);
    releases.get(3)?.();
    await expect(title).toHaveValue(newTitle);
    expect(attempt).toBe(3);
    expect(denied).toEqual([]);
  } finally {
    for (const release of releases.values()) release();
  }
});


test("a guest can browse models without any key setup or readiness action", async ({ page, context }) => {
  const { origin, checks, posts, denied } = await mountQuickGeneration(context, undefined, { account: "guest" });
  await page.goto(origin + "/studio");
  await expect(page.getByRole("button", { name: "Model setup", exact: true })).toHaveCount(0);
  await page.getByRole("button", { name: "Choose model", exact: true }).click();
  const picker = page.getByRole("region", { name: "Choose a model", exact: true });
  await expect(page.locator("#studio-brief-model-status")).toHaveText("No models available");
  await expect(picker.getByRole("button", { name: "Check saved model access", exact: true })).toHaveCount(0);
  await expect(picker.getByRole("button", { name: "GPT-OSS 20B", exact: true })).toBeDisabled();
  expect(checks).toEqual([]);
  expect(posts).toEqual([]);
  expect(denied).toEqual([]);
});
