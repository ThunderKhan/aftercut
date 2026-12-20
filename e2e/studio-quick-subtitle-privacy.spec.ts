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
  await expect(composer.getByText("Use reference cues (optional)", { exact: true })).toHaveCount(0);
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

test("a reviewed excerpt changes only the editable topic until explicit Send", async ({ page, context }) => {
  const { origin, posts } = await mountQuickGeneration(context);
  await page.goto(origin + "/studio");
  const brief = page.getByRole("textbox", { name: "Release prompt", exact: true });
  await brief.fill("An evening train\nSecret ending");
  await chooseQuickFixtureModel(page);
  const topic = page.getByRole("textbox", { name: "Public topic", exact: true });
  await expect(topic).toHaveValue("");
  await page.getByText("Choose details to add to the public topic", { exact: true }).click();
  await page.getByRole("button", { name: "Add to topic", exact: true }).click();
  await expect(topic).toHaveValue("An evening train");
  expect(posts).toEqual([]);
  await page.getByRole("button", { name: "Send to Groq and generate", exact: true }).click();
  await expect.poll(() => posts.length).toBe(1);
  expect(posts[0]).toMatchObject({ input: { topic: "An evening train" } });
  expect(JSON.stringify(posts)).not.toContain("Secret ending");
});
