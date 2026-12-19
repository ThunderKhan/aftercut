import { expect, test } from "@playwright/test";
import { mountQuickGeneration } from "./quick-generation-fixture";

test("private subtitles never become Quick cues or cross the explicit mock send", async ({ page, context }) => {
  test.setTimeout(65_000);
  const { origin, posts, denied } = await mountQuickGeneration(context);
  await page.setViewportSize({ width: 390, height: 850 });
  await page.goto(origin + "/studio");
  const button = (name: string) => page.getByRole("button", { name, exact: true });
  const filename = "confidential-shot-325.srt";
  const caption = "PRIVATE CAPTION CANARY: the radio hides the key.";
  const timeline = "00:00:12,485 --> 00:00:16,725";
  const note = "A warm amber light fills the frame.";
  const publicTopic = "A fictional film about a quiet night.";
  const approvedTopic = publicTopic + " · Reference excerpt: " + note;
  const refs = page.getByRole("region", { name: "Reference files", exact: true });
  const files = refs.getByLabel("Reference files", { exact: true });
  const cueToggle = page.getByText("Use reference cues (optional)", { exact: true });

  await files.setInputFiles({ name: filename, mimeType: "application/x-subrip",
    buffer: Buffer.from("1\r\n" + timeline + "\r\n" + caption + "\r\n") });
  await expect(refs.getByText(filename, { exact: true })).toBeVisible();
  await expect(refs.getByText("Private subtitles", { exact: true })).toBeVisible();
  await expect(cueToggle).toHaveCount(0);

  await page.getByRole("textbox", { name: "Release prompt", exact: true }).fill("UNSHARED BRIEF CANARY.");
  await button("Model setup").click();
  await button("Check account access").click();
  await expect(page.getByText("Selectable in Studio", { exact: true })).toBeVisible();
  await button("Close settings").click();
  await button("Choose model").click();
  await button("GPT-OSS 20B").click();
  const topic = page.getByRole("textbox", { name: "Public topic", exact: true });
  await expect(topic).toBeVisible();
  await topic.fill(publicTopic);
  await expect(cueToggle).toHaveCount(0);
  await expect(topic).toHaveValue(publicTopic);

  await files.setInputFiles({ name: "shareable-note.txt", mimeType: "text/plain", buffer: Buffer.from(note) });
  await cueToggle.click();
  const disclosure = page.locator("details").filter({ has: cueToggle });
  await expect(disclosure.getByRole("listitem").filter({ hasText: "shareable-note.txt" })).toContainText(note);
  for (const privateValue of [filename, caption, timeline]) await expect(disclosure).not.toContainText(privateValue);
  await disclosure.getByRole("button", { name: "Add excerpt from shareable-note.txt to public topic", exact: true }).click();
  await expect(topic).toHaveValue(approvedTopic);
  expect(posts).toEqual([]);
  await button("Send to Groq and generate").click();
  await expect(button("Preview & review")).toBeEnabled();
  expect(posts).toHaveLength(1);
  expect(posts[0]).toMatchObject({ input: { topic: approvedTopic, language: "en" } });
  for (const privateValue of [filename, caption, timeline, "shareable-note.txt", "UNSHARED BRIEF CANARY."]) {
    expect(JSON.stringify(posts)).not.toContain(privateValue);
  }
  expect(denied).toEqual([]);
});
