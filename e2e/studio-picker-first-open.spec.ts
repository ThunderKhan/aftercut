import { expect, test } from "@playwright/test";
import { mountQuickGeneration } from "./quick-generation-fixture";

test("eligible ordinary Studio checks once at picker open and never sends before approval", async ({ page, context }) => {
  test.setTimeout(120_000);
  await page.setViewportSize({ width: 390, height: 680 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.addInitScript(() => {
    const create = URL.createObjectURL.bind(URL);
    URL.createObjectURL = value => {
      if (value instanceof Blob && value.type.startsWith("application/json")) {
        void value.text().then(text => document.documentElement.setAttribute("data-synthetic-export", text));
      }
      return create(value);
    };
  });
  const { origin, checks, readyPayloads, posts, denied, grant, accountStamp } =
    await mountQuickGeneration(context, undefined, { ordinary: true });
  let release!: () => void;
  let entered = 0;
  const holding = new Promise<void>(resolve => { release = resolve; });
  await page.route(origin + "/api/studio/provider-keys", async route => {
    entered += 1;
    await holding;
    await route.fallback();
  });
  try {
    await page.goto(origin + "/studio");
    const privateEditor = page.getByRole("textbox", { name: "Release prompt", exact: true });
    const privateText = "Private plot twist must stay in this tab. Write in Hindi.";
    await privateEditor.fill(privateText);
    await privateEditor.press("End");
    await privateEditor.press("Enter");
    await expect(privateEditor).toHaveValue(privateText + "\n");
    await privateEditor.fill(privateText);
    expect(entered).toBe(0);
    expect(checks).toEqual([]);
    const fileName = "private-file.txt";
    const artName = "private-thumbnail.png";
    const referenceText = "An unshared ending.";
    const artBytes = await page.evaluate(() => {
      const canvas = document.createElement("canvas");
      canvas.width = 64;
      canvas.height = 36;
      const paint = canvas.getContext("2d")!;
      paint.fillStyle = "#263746";
      paint.fillRect(0, 0, 64, 36);
      paint.fillStyle = "#ea570f";
      paint.fillRect(16, 8, 24, 20);
      return canvas.toDataURL("image/png").split(",")[1]!;
    });
    await page.getByRole("region", { name: "Reference files", exact: true })
      .getByLabel("Reference files", { exact: true }).setInputFiles([
        { name: artName, mimeType: "image/png", buffer: Buffer.from(artBytes, "base64") },
        { name: fileName, mimeType: "text/plain", buffer: Buffer.from(referenceText) },
      ]);
    await expect(page.getByText(artName, { exact: true })).toBeVisible();
    await expect(page.getByText(fileName, { exact: true })).toBeVisible();
    const choose = page.getByRole("button", { name: "Choose model", exact: true });
    const picker = page.getByRole("region", { name: "Choose a model", exact: true });
    await choose.press("Enter");
    await expect(page.locator("#studio-brief-model-status")).toHaveText("Checking model access…");
    await expect.poll(() => entered).toBe(1);
    await expect(picker.getByRole("button", { name: "Check saved model access", exact: true })).toHaveCount(0);
    await choose.press("Escape");
    await expect(choose).toBeFocused();
    await choose.press("Enter");
    expect(entered).toBe(1);
    release();
    const model = picker.getByRole("button", { name: "GPT-OSS 20B", exact: true });
    await expect(model).toBeEnabled();
    await expect(model).toHaveAttribute("aria-pressed", "false");
    await expect(picker.getByText(/pricing|Your private brief/i)).toHaveCount(0);
    await expect(picker.getByRole("status")).toHaveText("1 verified model");
    await expect(picker.getByRole("status")).toHaveClass("sr-only");
    expect(readyPayloads).toEqual([{ schemaVersion: 1, accountStamp, version: 1, selection: grant }]);
    expect(posts).toEqual([]);

    await model.press("Enter");
    const editor = page.getByRole("textbox", { name: "Public topic", exact: true });
    await expect(editor).toHaveValue("");
    await expect(editor).toHaveAttribute("placeholder", "Describe your release…");
    await expect(editor).toHaveAccessibleDescription(/Public topic goes to Groq/);
    const selected = page.getByRole("button", { name: "Choose model, selected GPT-OSS 20B", exact: true });
    await selected.press("Enter");
    await picker.getByRole("button", { name: "Private brief (no model)", exact: true }).press("Enter");
    await expect(privateEditor).toHaveValue(privateText);
    await expect(privateEditor).toBeFocused();
    await expect(page.getByText(fileName, { exact: true })).toBeVisible();

    await choose.press("Enter");
    await model.press("Enter");
    const publicText = "A fictional short film about a vintage radio";
    await editor.press("Enter"); // An empty selected topic is not a request.
    expect(posts).toEqual([]);
    await editor.fill(publicText);
    await expect(editor).toHaveAttribute("enterkeyhint", "send");
    await editor.press("End");
    await editor.press("Shift+Enter");
    await page.keyboard.insertText("An extra line must not be sent.");
    await expect(editor).toHaveValue(publicText + "\nAn extra line must not be sent.");
    await expect(page.getByRole("button", { name: "Send to Groq and generate", exact: true })).toBeDisabled();
    await editor.press("Enter");
    await editor.fill(publicText);
    for (const key of ["Control+Enter", "Alt+Enter", "Meta+Enter"]) {
      await editor.press(key);
      await editor.fill(publicText);
    }
    await editor.dispatchEvent("keydown", { key: "Enter", isComposing: true, bubbles: true });
    await editor.dispatchEvent("keydown", { key: "Enter", keyCode: 229, bubbles: true });
    await editor.dispatchEvent("keydown", { key: "Enter", repeat: true, bubbles: true });
    expect(posts).toEqual([]);
    await editor.press("Enter"); // The normal keyboard action is the same explicit Send as the button.
    await expect(page.getByRole("heading", { level: 1, name: "Titles & copy", exact: true })).toBeFocused();
    await expect.poll(() => posts.length).toBe(1);
    expect((posts[0] as { input: unknown }).input).toEqual({ topic: publicText, language: "en" });
    for (const privateValue of [privateText, fileName, artName, referenceText, artBytes]) {
      expect(JSON.stringify(posts)).not.toContain(privateValue);
    }

    const generated = page.getByRole("region", { name: "Edit and approve this release", exact: true });
    const editedTitle = "The Last Radio";
    const editedDescription = "A fictional story about recovering an old signal.";
    await generated.getByRole("textbox", { name: "Selected title", exact: true }).fill(editedTitle);
    await generated.getByRole("textbox", { name: "Description", exact: true }).fill(editedDescription);
    await generated.getByRole("button", { name: "Review & export", exact: true }).press("Enter");
    await expect(generated.getByRole("button", { name: "Download JSON", exact: true })).toHaveCount(0);
    await generated.getByRole("button", { name: "Approve for export", exact: true }).press("Enter");
    await generated.locator("summary").filter({ hasText: /^Download$/ }).press("Enter");
    await generated.getByRole("button", { name: "Download JSON", exact: true }).press("Enter");
    await expect.poll(async () => await page.locator("html").getAttribute("data-synthetic-export")).toContain(editedTitle);
    const exported = (await page.locator("html").getAttribute("data-synthetic-export"))!;
    expect(JSON.parse(exported)).toMatchObject({ title: editedTitle, description: editedDescription });
    for (const privateValue of [privateText, fileName, artName, referenceText, artBytes]) expect(exported).not.toContain(privateValue);
    await generated.getByRole("button", { name: "Save a copy to this device", exact: true }).press("Enter");
    await expect(generated.getByRole("link", { name: /Open browser draft/ })).toBeVisible();
    expect(posts).toHaveLength(1);
    expect(checks).toEqual(["/api/studio/provider-keys", "/api/studio/provider-ready"]);
    expect(denied).toEqual([]);
  } finally {
    release();
  }
});

test("configured guest can open Choose model without any readiness or generation request", async ({ page, context }) => {
  test.setTimeout(120_000);
  const { origin, checks, posts, denied } = await mountQuickGeneration(context, undefined, { account: "guest", ordinary: true });
  await page.goto(origin + "/studio");
  await page.getByRole("button", { name: "Choose model", exact: true }).press("Enter");
  const picker = page.getByRole("region", { name: "Choose a model", exact: true });
  await expect(page.locator("#studio-brief-model-status")).toHaveText("No models available");
  await expect(picker.getByRole("button", { name: "Retry model check", exact: true })).toHaveCount(0);
  expect(checks).toEqual([]);
  expect(posts).toEqual([]);
  expect(denied).toEqual([]);
});

test("ordinary readiness feedback stays outside the picker list and does not retry itself", async ({ page, context }) => {
  test.setTimeout(120_000);
  await page.setViewportSize({ width: 390, height: 610 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  const { origin, checks, posts, denied } = await mountQuickGeneration(context, undefined, { ordinary: true });
  let inventoryRequests = 0;
  await page.route(origin + "/api/studio/provider-keys", async route => {
    if (++inventoryRequests === 1) return route.fulfill({ status: 503, json: {} });
    return route.fallback();
  });
  await page.goto(origin + "/studio");

  const choose = page.getByRole("button", { name: "Choose model", exact: true });
  const picker = page.getByRole("region", { name: "Choose a model", exact: true });
  const card = page.getByRole("complementary", { name: "Model access not verified", exact: true });
  const retry = card.getByRole("button", { name: "Retry model check", exact: true });
  expect(inventoryRequests).toBe(0);
  await choose.press("Enter");
  await expect(card.getByText("Wait a few seconds before retrying.", { exact: true })).toBeVisible();
  await expect(picker.getByRole("button", { name: "Retry model check", exact: true })).toHaveCount(0);
  await expect(retry).toHaveCount(0);
  await expect(page.locator("#studio-brief-model-status")).toHaveText("Model access not verified. Wait a few seconds before retrying.");
  const panel = (await picker.boundingBox())!;
  const feedback = (await card.boundingBox())!;
  expect(feedback.x).toBeGreaterThanOrEqual(panel.x);
  expect(feedback.x + feedback.width).toBeLessThanOrEqual(panel.x + panel.width + 1);
  await expect(picker.getByRole("complementary")).toBeAttached();

  await choose.press("Escape");
  await expect(card).toHaveCount(0);
  await choose.press("Enter");
  await expect(card.getByText("Wait a few seconds before retrying.", { exact: true })).toBeVisible();
  await expect(retry).toBeVisible({ timeout: 16_000 });
  expect(inventoryRequests).toBe(1);
  expect(posts).toEqual([]);
  await retry.press("Enter");
  await expect(picker.getByRole("button", { name: "GPT-OSS 20B", exact: true })).toBeEnabled();
  await expect(card).toHaveCount(0);
  expect(inventoryRequests).toBe(2);
  expect(checks).toEqual(["/api/studio/provider-keys", "/api/studio/provider-ready"]);
  expect(posts).toEqual([]);
  expect(denied).toEqual([]);
});

test("named approval issues appear in the picker and do not block a verified route", async ({ page, context }) => {
  test.setTimeout(120_000);
  const { origin, accountStamp, posts, denied } = await mountQuickGeneration(context, undefined, { ordinary: true });
  const google = { provider: "google", model: "gemini-3.8-flash" };
  const groq = { provider: "groq", model: "openai/gpt-oss-20b" };
  const openrouter = { provider: "openrouter", model: "z-ai/glm-5.3:free" };
  const providers = ["google", "groq", "openrouter"];
  const exactChecks: unknown[] = [];
  await page.route(origin + "/api/studio/provider-keys", route => route.fulfill({ json: {
    schemaVersion: 1, ok: true, accountStamp, availableProviders: providers,
    credentials: providers.map(provider => ({ provider, status: "stored-not-verified", version: 1 })),
  } }));
  await page.route(origin + "/api/studio/provider-ready", route => {
    const request = route.request().postDataJSON();
    exactChecks.push(request.selection);
    return request.selection.provider === "groq"
      ? route.fulfill({ status: 409, json: { schemaVersion: 1, ok: false, code: "NOT_READY",
        message: "Synthetic upstream text must not appear.", reason: "approval-expired" } })
      : route.fulfill({ json: { schemaVersion: 1, ok: true, revision: "d".repeat(64), version: 1,
        selection: request.selection.provider === "google" ? google : openrouter } });
  });
  await page.goto(origin + "/studio");
  expect(exactChecks).toEqual([]);
  await page.getByRole("button", { name: "Choose model", exact: true }).press("Enter");
  const picker = page.getByRole("region", { name: "Choose a model", exact: true });
  await expect(picker.getByRole("button", { name: "Gemini 3.8 Flash", exact: true })).toBeEnabled({ timeout: 15_000 });
  const candidate = picker.getByRole("button", { name: "GLM 5.3 (free)", exact: true });
  await expect(candidate).toBeEnabled();
  await expect(candidate).toHaveAttribute("aria-pressed", "false");
  await expect(picker.getByRole("button", { name: "GPT-OSS 20B", exact: true })).toBeDisabled();
  await expect(picker.getByText(/approval expired|pricing|retry/i).filter({ visible: true }).and(picker.locator(":not(.sr-only)"))).toHaveCount(0);
  const card = page.getByRole("complementary", { name: "Some models are not verified", exact: true });
  await expect(card.getByText("Groq", { exact: true })).toBeVisible();
  await expect(card.getByText("This server uses an expired connection configuration.", { exact: true })).toBeVisible();
  await expect(card.getByRole("button", { name: "Retry model check", exact: true })).toHaveCount(0);
  await expect(page.getByText("Synthetic upstream text must not appear.", { exact: true })).toHaveCount(0);
  expect(exactChecks).toEqual([google, groq, openrouter]);
  await candidate.press("Enter");
  const prompt = page.getByRole("textbox", { name: "Public topic", exact: true });
  await expect(prompt).toHaveValue("");
  await expect(prompt).toHaveAccessibleDescription(/Public topic goes to OpenRouter/);
  expect(posts).toEqual([]);
  expect(denied).toEqual([]);
});

test("an explicit stale Send checks only the selected route, cancels changed text and never retries a denied check", async ({ page, context }) => {
  test.setTimeout(120_000);
  await page.setViewportSize({ width: 390, height: 680 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.clock.install();
  const { origin, posts, checks, grant, accountStamp, denied } =
    await mountQuickGeneration(context, undefined, { ordinary: true });
  const refreshes: unknown[] = [];
  const revision = "d".repeat(64);
  let opened = false;
  let releaseCheck!: () => void;
  const held = new Promise<void>(resolve => { releaseCheck = resolve; });
  await page.route(origin + "/api/studio/provider-ready", async route => {
    if (!opened) return route.fallback();
    refreshes.push(route.request().postDataJSON());
    if (refreshes.length === 1) await held;
    if (refreshes.length === 2) return route.fulfill({ status: 409, json: {
      schemaVersion: 1, ok: false, code: "NOT_READY", message: "Synthetic denied", reason: "approval-expired",
    } });
    return route.fulfill({ json: { schemaVersion: 1, ok: true, revision, version: 1, selection: grant } });
  });
  try {
    await page.goto(origin + "/studio");
    await page.getByRole("textbox", { name: "Release prompt", exact: true }).fill("A private note must stay here.");
    await page.getByRole("button", { name: "Choose model", exact: true }).click();
    await page.getByRole("region", { name: "Choose a model", exact: true }).getByRole("button", { name: "GPT-OSS 20B", exact: true }).click();
    const editor = page.getByRole("textbox", { name: "Public topic", exact: true });
    const send = page.getByRole("button", { name: "Send to Groq and generate", exact: true });
    const refreshing = page.getByText("Rechecking access to Groq…", { exact: true });
    await expect(editor).toHaveValue("");
    opened = true;
    await page.clock.fastForward(46_000);
    await editor.press("Enter");
    expect(refreshes).toEqual([]);
    expect(posts).toEqual([]);

    await editor.fill("A fictional lighthouse.");
    await send.click();
    await expect(refreshing).toBeVisible();
    await expect.poll(() => refreshes.length).toBe(1);
    await editor.press("Enter");
    await expect(send).toBeDisabled();
    // Editing while access is checked cancels this Send, even if the result is verified.
    const latest = "A fictional lighthouse named Bracken.";
    await editor.fill(latest);
    releaseCheck();
    await expect(refreshing).toHaveCount(0);
    expect(refreshes).toHaveLength(1);
    expect(posts).toEqual([]);

    await editor.press("Enter");
    await expect(page.getByRole("alert")).toContainText("Nothing was sent.");
    await expect(editor).toHaveValue(latest);
    expect(refreshes).toHaveLength(2);
    expect(posts).toEqual([]);

    // Only a new deliberate action can try again. No new inventory/session stamp,
    // other model, retry, private text or prompt payload enters these checks.
    await editor.press("Enter");
    await expect.poll(() => posts.length).toBe(1);
    expect(refreshes).toEqual(Array.from({ length: 3 }, () => ({ schemaVersion: 1, accountStamp, version: 1, selection: grant })));
    expect(checks).toEqual(["/api/studio/provider-keys", "/api/studio/provider-ready"]);
    expect(posts).toEqual([{ schemaVersion: 1, accountStamp, revision, version: 1, selection: grant, consent: true,
      input: { topic: latest, language: "en" } }]);
    expect(denied).toEqual([]);
  } finally {
    releaseCheck();
  }
});

test("another explicit ordinary Send obtains a new one-use grant without discarding the previous kit", async ({ page, context }) => {
  test.setTimeout(120_000);
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  const { origin, fixture, checks, grant, accountStamp, denied } =
    await mountQuickGeneration(context, undefined, { ordinary: true });
  const firstRevision = "1".repeat(64);
  const nextRevision = "2".repeat(64);
  const ready: unknown[] = [];
  const sent: unknown[] = [];
  let releaseSecond!: () => void;
  const holdSecond = new Promise<void>(resolve => { releaseSecond = resolve; });
  await page.route(origin + "/api/studio/provider-ready", route => {
    ready.push(route.request().postDataJSON());
    // Second check malicious/stale fixture repeats the first grant. It must
    // never become a generation request even though the response says ready.
    return route.fulfill({ json: { schemaVersion: 1, ok: true, revision: ready.length <= 2 ? firstRevision : nextRevision,
      version: 1, selection: grant } });
  });
  await page.route(origin + "/api/studio/provider-generate", async route => {
    sent.push(route.request().postDataJSON());
    const second = sent.length === 2;
    if (second) await holdSecond;
    return route.fulfill({ json: { ...fixture, requestId: second ? "456789ab-abcd-4c00-8000-123456789abc" : fixture.requestId,
      generation: { ...fixture.generation, ...grant } } });
  });

  try {
    await page.goto(origin + "/studio");
    const privateText = "Private-only production instruction.";
    await page.getByRole("textbox", { name: "Release prompt", exact: true }).fill(privateText);
    await page.getByRole("button", { name: "Choose model", exact: true }).click();
    await page.getByRole("region", { name: "Choose a model", exact: true })
      .getByRole("button", { name: "GPT-OSS 20B", exact: true }).click();
    const editor = page.getByRole("textbox", { name: "Public topic", exact: true });
    const send = page.getByRole("button", { name: "Send to Groq and generate", exact: true });
    const kit = page.getByRole("region", { name: "Edit and approve this release", exact: true });
    const edited = kit.getByRole("textbox", { name: "Selected title", exact: true });
    const publicTopic = "A fictional lighthouse seen from a ferry.";
    const replacement = "A fictional lighthouse seen from a rescue boat.";
    await expect(editor).toHaveValue("");
    await expect(send).toBeDisabled();
    await expect(send).toHaveText("");
    await expect(send).toHaveCSS("border-radius", "50%");
    const sendBox = await send.boundingBox();
    expect(sendBox?.width).toBeGreaterThanOrEqual(44);
    expect(sendBox?.height).toBe(sendBox?.width);
    await editor.fill(publicTopic);
    await editor.press("Enter");
    await expect(edited).toBeEditable();
    await edited.fill("Keep this edit if the replacement fails");
    await expect(editor).toHaveValue(publicTopic);
    expect(sent).toHaveLength(1);
    expect(ready).toHaveLength(1);

    await editor.fill(replacement);
    await send.click();
    await expect(page.getByRole("region", { name: "Generation problem" })).toContainText("Nothing was sent.");
    await expect(edited).toHaveValue("Keep this edit if the replacement fails");
    await expect(editor).toHaveValue(replacement);
    expect(sent).toHaveLength(1);
    expect(ready).toHaveLength(2);

    // A rapid duplicate activation cannot race another refresh or generation.
    await send.evaluate(node => {
      (node as HTMLButtonElement).click();
      (node as HTMLButtonElement).click();
    });
    await expect.poll(() => sent.length).toBe(2);
    await expect(edited).toHaveValue("Keep this edit if the replacement fails");
    await expect(edited).toBeDisabled();
    await expect(send).toBeDisabled();
    releaseSecond();
    await expect(edited).toBeEditable();
    await expect(edited).not.toHaveValue("Keep this edit if the replacement fails");
    await expect(editor).toHaveValue(replacement);

    expect(checks).toEqual(["/api/studio/provider-keys"]);
    expect(ready).toEqual(Array.from({ length: 3 }, () => ({ schemaVersion: 1, accountStamp, version: 1, selection: grant })));
    expect(sent).toEqual([
      { schemaVersion: 1, accountStamp, revision: firstRevision, version: 1, selection: grant,
        consent: true, input: { topic: publicTopic, language: "en" } },
      { schemaVersion: 1, accountStamp, revision: nextRevision, version: 1, selection: grant,
        consent: true, input: { topic: replacement, language: "en" } },
    ]);
    expect(JSON.stringify([ready, sent])).not.toContain(privateText);
    expect(denied).toEqual([]);
  } finally {
    releaseSecond();
  }
});

test("reopening the ordinary picker preserves a typed public topic without rechecking providers", async ({ page, context }) => {
  test.setTimeout(120_000);
  await page.setViewportSize({ width: 390, height: 680 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.clock.install();
  const { origin, accountStamp, grant, posts, denied } =
    await mountQuickGeneration(context, undefined, { ordinary: true });
  const extra = { provider: "google", model: "gemini-3.8-flash" };
  const checked: unknown[] = [];
  let inventory = 0;
  let unblock!: () => void;
  const held = new Promise<void>(resolve => { unblock = resolve; });
  await page.route(origin + "/api/studio/provider-keys", route => {
    inventory += 1;
    return route.fulfill({ json: { schemaVersion: 1, ok: true, accountStamp, availableProviders: ["groq", "google"],
      credentials: ["groq", "google"].map(provider => ({ provider, status: "stored-not-verified", version: 1 })) } });
  });
  await page.route(origin + "/api/studio/provider-ready", async route => {
    const { selection } = route.request().postDataJSON();
    checked.push(selection);
    if (inventory === 2) {
      await held;
      return route.abort();
    }
    return route.fulfill({ json: { schemaVersion: 1, ok: true, revision: (inventory === 1 ? "a" : "b").repeat(64),
      version: 1, selection } });
  });

  try {
    await page.goto(origin + "/studio");
    const privateEditor = page.getByRole("textbox", { name: "Release prompt", exact: true });
    const privateText = "A private ending stays with this draft.";
    const publicText = "A fictional documentary about a mountain postal route.";
    await privateEditor.fill(privateText);
    await page.getByRole("button", { name: "Choose model", exact: true }).press("Enter");
    const picker = page.getByRole("region", { name: "Choose a model", exact: true });
    const model = picker.getByRole("button", { name: "GPT-OSS 20B", exact: true });
    await expect(model).toBeEnabled();
    await model.press("Enter");
    const selected = page.getByRole("button", { name: "Choose model, selected GPT-OSS 20B", exact: true });
    const editor = page.getByRole("textbox", { name: "Public topic", exact: true });
    const send = page.getByRole("button", { name: "Send to Groq and generate", exact: true });
    await expect(editor).toHaveValue("");
    await editor.fill(publicText);
    await page.clock.fastForward(46_000);

    for (let reopen = 0; reopen < 2; reopen += 1) {
      await selected.press("Enter");
      await expect(picker).toBeVisible();
      await expect(editor).toHaveValue(publicText);
      await expect(model).toHaveAttribute("aria-pressed", "true");
      await selected.press("Escape");
    }
    expect(inventory).toBe(1);
    expect(checked).toEqual([grant, extra]);
    expect(posts).toEqual([]);
    await expect(send).toBeEnabled(); // A deliberate Send can refresh this exact pair.

    await selected.press("Enter");
    const retry = page.getByRole("button", { name: "Retry model check", exact: true });
    await retry.press("Enter");
    await expect.poll(() => checked.length).toBe(3);
    await expect(editor).toHaveValue(publicText);
    await expect(selected).toBeVisible();
    await expect(send).toBeDisabled(); // No dispatch while grants are being verified.
    await page.clock.fastForward(18_001);
    await expect(page.getByText("Couldn’t check saved model access.", { exact: true })).toBeVisible();
    unblock();
    await expect(editor).toHaveValue(publicText);
    await expect(model).toHaveAttribute("aria-pressed", "true");
    await expect(send).toBeDisabled();
    await selected.press("Escape");
    await selected.press("Enter");
    expect(inventory).toBe(2);
    expect(checked).toEqual([grant, extra, grant]);
    expect(posts).toEqual([]);

    await retry.press("Enter");
    await expect(model).toBeEnabled();
    await expect(editor).toHaveValue(publicText);
    await expect(send).toBeEnabled();
    await picker.getByRole("button", { name: "Private brief (no model)", exact: true }).press("Enter");
    await expect(privateEditor).toHaveValue(privateText);
    expect(checked).toEqual([grant, extra, grant, grant, extra]);
    expect(posts).toEqual([]);
    expect(denied).toEqual([]);
  } finally {
    unblock();
  }
});

test("saving a personal key verifies its model without approval or generation", async ({ page, context }) => {
  const { origin, accountStamp, readyPayloads, grant, posts, denied } =
    await mountQuickGeneration(context, undefined, { ordinary: true });
  let reads = 0;
  await page.route(origin + "/api/studio/provider-keys", async route => {
    const request = route.request();
    if (request.method() === "GET") {
      reads++;
      return route.fulfill({ json: { schemaVersion: 1, ok: true, accountStamp,
        availableProviders: ["groq", "google"],
        credentials: [{ provider: "google", status: "stored-not-verified", version: 1 }] } });
    }
    expect(request.method()).toBe("POST");
    expect(request.postDataJSON()).toMatchObject({ accountStamp, provider: "groq", expectedVersion: null });
    return route.fulfill({ json: { schemaVersion: 1, ok: true,
      credential: { provider: "groq", version: 1, status: "stored-not-verified" } } });
  });
  await page.goto(origin + "/settings");
  await page.getByLabel("API key", { exact: true }).fill("fixture-personal-key-for-tests-only");
  await page.getByRole("button", { name: "Save key", exact: true }).click();
  await expect(page.getByText("Model verified", { exact: true })).toBeVisible();
  expect(readyPayloads).toEqual([{ schemaVersion: 1, accountStamp, selection: grant, version: 1 }]);
  expect(reads).toBe(1);
  expect(posts).toEqual([]);
  expect(denied).toEqual([]);
});
