import { readFile } from "node:fs/promises";
import { expect, test, type Locator } from "@playwright/test";
import { mountQuickGeneration } from "./quick-generation-fixture";

async function expectPaintedStill(preview: Locator, rgba: number[]) {
  const artwork = preview.getByRole("img", { name: "Selected reference still", exact: true });
  await expect(artwork).toBeVisible();
  await expect.poll(() => artwork.evaluate(element => {
    const canvas = element as HTMLCanvasElement;
    if (!canvas.width || !canvas.height) return [];
    return Array.from(canvas.getContext("2d")?.getImageData(0, 0, 1, 1).data ?? []);
  })).toEqual(rgba);
}

test("regular manual and generated Review use current local artwork without sharing or retaining it", async ({ page, context }) => {
  test.setTimeout(120_000);
  await page.setViewportSize({ width: 390, height: 760 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  const { origin, posts, denied } = await mountQuickGeneration(context, undefined, { ordinary: true });
  await page.goto(origin + "/studio");
  const brief = "A private brief with notes on the ending.";
  const first = "clocktower-red.png";
  const second = "clocktower-green.png";
  const publicTopic = "A fictional film about winding an old clock.";
  await page.getByRole("textbox", { name: "Release prompt", exact: true }).fill(brief);
  const files = page.getByRole("region", { name: "Reference files", exact: true });
  const pngs = await page.evaluate(() => ["rgb(239, 91, 46)", "rgb(32, 135, 72)"].map(fill => {
    const canvas = document.createElement("canvas");
    canvas.width = 48;
    canvas.height = 32;
    const paint = canvas.getContext("2d")!;
    paint.fillStyle = fill;
    paint.fillRect(0, 0, canvas.width, canvas.height);
    return canvas.toDataURL().split(",")[1]!;
  }));
  await files.getByLabel("Reference files", { exact: true }).setInputFiles(
    [first, second].map((name, index) => ({ name, mimeType: "image/png", buffer: Buffer.from(pngs[index]!, "base64") })),
  );
  await expect(files.getByText(second, { exact: true })).toBeVisible();

  const steps = page.getByRole("list", { name: "Release progress", exact: true });
  const step = (name: string) => steps.getByRole("button", { name, exact: true });
  await step("Titles & copy").click();
  const manual = page.getByRole("region", { name: "Write your release copy", exact: true });
  await manual.getByRole("textbox", { name: "Title", exact: true }).fill("A local draft");
  await manual.getByRole("button", { name: "Review & export", exact: true }).click();
  const manualReview = page.getByRole("region", { name: "Review and save this draft", exact: true });
  const manualPreview = manualReview.getByRole("region", { name: "YouTube preview", exact: true });
  await expectPaintedStill(manualPreview, [239, 91, 46, 255]);
  await expect(manualPreview.getByText("Your description", { exact: true })).toHaveCount(0);
  await expect(manualPreview.getByRole("checkbox", { name: /Show local artwork/i })).toHaveCount(0);
  await expect(manualReview.getByRole("checkbox", { name: /Keep a resized still with this draft/i })).not.toBeChecked();
  expect(posts).toEqual([]);

  await step("Brief").click();
  await files.getByRole("button", { name: "Use as draft reference: " + second, exact: true }).click();
  await step("Review & export").click();
  await expectPaintedStill(manualPreview, [32, 135, 72, 255]);
  await step("Brief").click();
  const choose = page.getByRole("button", { name: "Choose model", exact: true });
  await choose.click();
  await page.getByRole("region", { name: "Choose a model", exact: true })
    .getByRole("button", { name: "GPT-OSS 20B", exact: true }).click();
  await page.getByRole("textbox", { name: "Public topic", exact: true }).fill(publicTopic);
  await page.getByRole("button", { name: "Send to Groq and generate", exact: true }).click();
  const generated = page.getByRole("region", { name: "Edit and approve this release", exact: true });
  await generated.getByRole("button", { name: "Review & export", exact: true }).click();
  const generatedPreview = generated.getByRole("region", { name: "YouTube preview", exact: true });
  await expectPaintedStill(generatedPreview, [32, 135, 72, 255]);
  await expect(generatedPreview.getByRole("checkbox", { name: /Show local artwork/i })).toHaveCount(0);
  await expect(generated.getByRole("button", { name: "Download JSON", exact: true })).toHaveCount(0);
  await generated.getByRole("button", { name: "Approve for export", exact: true }).click();
  await generated.locator("summary").filter({ hasText: /^Download$/ }).click();
  const file = page.waitForEvent("download");
  await generated.getByRole("button", { name: "Download JSON", exact: true }).click();
  const output = await readFile((await (await file).path())!, "utf8");
  expect(Object.keys(JSON.parse(output)).sort()).toEqual(["description", "hashtags", "schemaVersion", "tags", "title"]);
  expect(JSON.parse(output).schemaVersion).toBe(1);
  expect(posts).toHaveLength(1);
  expect((posts[0] as { input: unknown }).input).toEqual({ topic: publicTopic, language: "en" });
  for (const privateValue of [first, second, brief, ...pngs]) {
    expect(JSON.stringify(posts)).not.toContain(privateValue);
    expect(output).not.toContain(privateValue);
  }
  await expect(generated.getByRole("button", { name: "Save a copy to this device", exact: true })).toBeEnabled();
  expect(denied).toEqual([]);
});
