import { expect, test } from "@playwright/test";
import { mountQuickGeneration } from "./quick-generation-fixture";

test("eligible ordinary Studio checks once at picker open and never sends before approval", async ({ page, context }) => {
  test.setTimeout(120_000);
  await page.setViewportSize({ width: 390, height: 680 });
  await page.emulateMedia({ reducedMotion: "reduce" });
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
    expect(entered).toBe(0);
    expect(checks).toEqual([]);
    const fileName = "private-file.txt";
    await page.getByRole("region", { name: "Reference files", exact: true })
      .getByLabel("Reference files", { exact: true }).setInputFiles({
      name: fileName, mimeType: "text/plain", buffer: Buffer.from("An unshared ending."),
    });
    const choose = page.getByRole("button", { name: "Choose model", exact: true });
    const picker = page.getByRole("region", { name: "Choose a model", exact: true });
    await choose.press("Enter");
    await expect(picker.getByRole("status")).toHaveText("Checking model access…");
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
    await expect(picker.getByText(/Your private brief and files stay here/)).toBeVisible();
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
    await editor.fill(publicText);
    await editor.press("Enter");
    expect(posts).toEqual([]);
    await page.getByRole("button", { name: "Send to Groq and generate", exact: true }).press("Enter");
    await expect(page.getByRole("heading", { level: 1, name: "Titles & copy", exact: true })).toBeFocused();
    await expect.poll(() => posts.length).toBe(1);
    expect((posts[0] as { input: unknown }).input).toEqual({ topic: publicText, language: "en" });
    expect(JSON.stringify(posts)).not.toContain(privateText);
    expect(JSON.stringify(posts)).not.toContain(fileName);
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
  await expect(picker.getByRole("status")).toHaveText("No models available");
  await expect(picker.getByRole("button", { name: "Retry model check", exact: true })).toHaveCount(0);
  expect(checks).toEqual([]);
  expect(posts).toEqual([]);
  expect(denied).toEqual([]);
});
