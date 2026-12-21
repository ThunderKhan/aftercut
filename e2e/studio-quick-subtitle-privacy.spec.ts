import { expect, test } from "@playwright/test";
import { chooseQuickFixtureModel, mountQuickGeneration } from "./quick-generation-fixture";

test("one prompt keeps private text, subtitles and references out of the explicit Quick send", async ({ page, context }) => {
  test.setTimeout(65_000);
  const { origin, posts, denied } = await mountQuickGeneration(context);
  await page.setViewportSize({ width: 390, height: 850 });
  await page.goto(origin + "/studio");
  const button = (name: string) => page.getByRole("button", { name, exact: true });
  const filename = "confidential-shot-325.srt";
  const caption = "PRIVATE CAPTION CANARY: the radio hides the key.";
  const timeline = "00:00:12,485 --> 00:00:16,725";
  const note = "A warm amber light fills the frame.";
  const privateBrief = "UNSHARED BRIEF CANARY. Write in Hindi.";
  const publicTopic = "A fictional film about a quiet night.";
  const composer = page.getByRole("region", { name: "Release brief", exact: true });
  const refs = page.getByRole("region", { name: "Reference files", exact: true });
  const files = refs.getByLabel("Reference files", { exact: true });
  const topic = composer.getByRole("textbox", { name: "Public topic", exact: true });
  const brief = composer.getByRole("textbox", { name: "Release prompt", exact: true });
  const send = button("Send to Groq and generate");

  await files.setInputFiles({ name: filename, mimeType: "application/x-subrip",
    buffer: Buffer.from("1\r\n" + timeline + "\r\n" + caption + "\r\n") });
  await expect(refs.getByText(filename, { exact: true })).toBeVisible();
  await expect(refs.getByText("Private subtitles", { exact: true })).toBeVisible();
  await brief.fill(privateBrief);

  await chooseQuickFixtureModel(page);
  await expect(composer.locator("textarea")).toHaveCount(1);
  await expect(brief).toHaveCount(0);
  await expect(topic).toHaveValue("");
  await expect(send).toBeDisabled();
  await topic.fill(publicTopic);
  await files.setInputFiles({ name: "shareable-note.txt", mimeType: "text/plain", buffer: Buffer.from(note) });
  await expect(refs.getByText("shareable-note.txt", { exact: true })).toBeVisible();
  await expect(topic).toHaveValue(publicTopic);
  await expect(page.getByText("Choose details to add to the public topic", { exact: true })).toHaveCount(0);
  expect(posts).toEqual([]);

  await send.click();
  const editor = page.getByRole("region", { name: "Edit and approve this release" });
  await expect(editor.getByRole("button", { name: "Review & export", exact: true })).toBeEnabled({ timeout: 15_000 });
  expect(posts).toHaveLength(1);
  expect(posts[0]).toMatchObject({ input: { topic: publicTopic, language: "en" } });
  for (const privateValue of [filename, caption, timeline, "shareable-note.txt", note, privateBrief]) {
    expect(JSON.stringify(posts)).not.toContain(privateValue);
  }
  // Source-backed tests verify download approval independently. Returning to Brief
  // restores local work, not the previously sent public value.
  await button("Brief").click();
  await expect(brief).toHaveValue(privateBrief);
  await expect(refs.getByText(filename, { exact: true })).toBeVisible();
  expect(posts).toHaveLength(1);
  expect(denied).toEqual([]);
});

test("a private draft and a JPG keep the Brief shader moving without populating the public topic", async ({ page, context }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.emulateMedia({ reducedMotion: "no-preference" });
  const { origin, posts, denied } = await mountQuickGeneration(context);
  await page.goto(origin + "/studio");
  const privateBrief = "PRIVATE DRAFT CANARY: The sleeper car is locked.";
  const publicTopic = "A film about an evening train.";
  const filename = "private-frame.jpg";
  const backdrop = page.locator("[data-studio-exact-pewter]");
  await page.getByRole("textbox", { name: "Release prompt", exact: true }).fill(privateBrief);
  await expect(backdrop).toHaveAttribute("data-studio-exact-pewter", "play");
  await chooseQuickFixtureModel(page);
  const topic = page.getByRole("textbox", { name: "Public topic", exact: true });
  const refs = page.getByRole("region", { name: "Reference files", exact: true });
  await expect(backdrop).toHaveAttribute("data-studio-exact-pewter", "play");
  const jpeg = await page.evaluate(() => {
    const canvas = document.createElement("canvas");
    canvas.width = 32;
    canvas.height = 16;
    const drawing = canvas.getContext("2d")!;
    drawing.fillStyle = "#214578";
    drawing.fillRect(0, 0, canvas.width, canvas.height);
    return canvas.toDataURL("image/jpeg").split(",")[1]!;
  });
  const dropHandled = await refs.evaluate((section, { filename, jpeg }) => {
    const bytes = Uint8Array.from(atob(jpeg), byte => byte.charCodeAt(0));
    const dataTransfer = new DataTransfer();
    dataTransfer.items.add(new File([bytes], filename, { type: "image/jpeg" }));
    const init = { bubbles: true, cancelable: true, dataTransfer };
    const dragover = new DragEvent("dragover", init);
    const drop = new DragEvent("drop", init);
    section.dispatchEvent(dragover);
    section.dispatchEvent(drop);
    return dragover.defaultPrevented && drop.defaultPrevented;
  }, { filename, jpeg });
  expect(dropHandled).toBe(true);
  await expect(refs.getByText(filename, { exact: true })).toBeVisible();
  await expect(backdrop).toHaveAttribute("data-studio-exact-pewter", "play");
  await expect(page.getByText("Choose details to add to the public topic", { exact: true })).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Add to topic", exact: true, includeHidden: true })).toHaveCount(0);
  await expect(topic).toHaveValue("");
  expect(posts).toEqual([]);

  await topic.fill(publicTopic);
  await expect(backdrop).toHaveAttribute("data-studio-exact-pewter", "play");
  await page.getByRole("button", { name: "Send to Groq and generate", exact: true }).click();
  await expect.poll(() => posts.length).toBe(1);
  expect(posts[0]).toMatchObject({ input: { topic: publicTopic, language: "en" } });
  expect((posts[0] as { input: unknown }).input).toEqual({ topic: publicTopic, language: "en" });
  for (const privateValue of [privateBrief, filename, jpeg]) {
    expect(JSON.stringify(posts)).not.toContain(privateValue);
  }
  expect(denied).toEqual([]);
});
