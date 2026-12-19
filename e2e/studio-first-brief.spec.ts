import { expect, test, type Page } from "@playwright/test";
import { openReleaseReview } from "./local-release";

async function imageFixtures(page: Page) {
  const pixels = await page.evaluate(() => {
    const canvas = document.createElement("canvas");
    canvas.width = 24;
    canvas.height = 16;
    const context = canvas.getContext("2d")!;
    context.fillStyle = "#214578";
    context.fillRect(0, 0, 24, 16);
    const png = canvas.toDataURL("image/png").split(",")[1]!;
    canvas.width = 32;
    context.fillStyle = "#3b7e62";
    context.fillRect(0, 0, 32, 16);
    return { png, jpeg: canvas.toDataURL("image/jpeg").split(",")[1]! };
  });
  return {
    png: { name: "ferry-still.png", mimeType: "image/png", buffer: Buffer.from(pixels.png, "base64") },
    jpeg: { name: "pier-still.jpg", mimeType: "image/jpeg", buffer: Buffer.from(pixels.jpeg, "base64") },
  };
}

for (const { width, retain } of [{ width: 390, retain: false }, { width: 1440, retain: true }]) {
  test(`first release canvas safely handles mixed reference files at ${width}px`, async ({ page, context }) => {
    test.setTimeout(60_000);
    await page.setViewportSize({ width, height: 900 });
    const modelRequests: string[] = [];
    await context.route("**/api/generate**", route => {
      modelRequests.push(route.request().url());
      return route.abort();
    });
    await page.goto("/studio");
    const composer = page.getByRole("region", { name: "Release brief", exact: true });
    const brief = composer.getByRole("textbox", { name: "Release prompt", exact: true });
    const panel = page.getByRole("region", { name: "Reference files", exact: true });
    const attach = panel.getByRole("button", { name: "Attach files", exact: true });
    const file = panel.getByLabel("Reference files", { exact: true });
    const attached = panel.getByRole("list", { name: "Attached files", exact: true });
    const row = (name: string) => attached.getByRole("listitem").filter({ has: page.getByText(name, { exact: true }) });
    await expect(composer).toBeVisible();
    await expect(panel).toBeVisible();
    await expect(attach).toHaveAccessibleDescription("Drop in images or text notes about your release. Files stay on this device.");
    await expect(panel).toHaveCSS("border-top-style", "dashed");
    await expect(composer.getByRole("button", { name: "Attach files", exact: true })).toHaveCount(0);
    await expect(file).toHaveAttribute("type", "file");
    await expect(file).toHaveJSProperty("multiple", true);
    const accepted = (await file.getAttribute("accept"))!.split(",").map(type => type.trim().toLowerCase());
    expect(accepted).toEqual(expect.arrayContaining(["image/png", "image/jpeg", "text/plain", ".txt"]));
    expect(accepted.every(type => ["image/png", "image/jpeg", "text/plain", ".png", ".jpg", ".jpeg", ".txt"].includes(type))).toBe(true);
    const composerBox = (await composer.boundingBox())!;
    const panelBox = (await panel.boundingBox())!;
    expect(panelBox.y).toBeGreaterThanOrEqual(composerBox.y + composerBox.height);
    expect(panelBox.x).toBeGreaterThanOrEqual(0);
    expect(panelBox.x + panelBox.width).toBeLessThanOrEqual(width);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width);
    await expect(page.locator("[aria-current=step]")).toHaveText(/Brief/);
    await brief.fill("Private production note. Never transfer this with the release title.");

    const { png, jpeg } = await imageFixtures(page);
    const transcriptText = "PRIVATE_TRANSCRIPT_ONLY: cut the lantern scene.";
    const textFile = { name: "director-notes.txt", mimeType: "text/plain", buffer: Buffer.from(transcriptText) };
    const invalidImage = { name: "invalid.png", mimeType: "image/png", buffer: Buffer.from("invalid") };
    const choose = page.waitForEvent("filechooser");
    if (width === 1440) await attach.press("Enter");
    else await attach.click();
    await (await choose).setFiles([png, invalidImage, jpeg, textFile]);

    await expect(row(png.name)).toBeVisible();
    await expect(row(jpeg.name)).toBeVisible();
    await expect(row(textFile.name)).toBeVisible();
    await expect(attached.getByRole("listitem")).toHaveCount(3);
    const alert = panel.getByRole("alert");
    await expect(alert).toContainText("invalid.png");
    await expect(alert).toContainText(/PNG or JPEG|Could not prepare|Could not read/);
    await expect(panel.getByRole("button", { name: "Remove file: invalid.png", exact: true })).toHaveCount(0);
    expect(modelRequests).toEqual([]);
    await panel.getByRole("button", { name: "Dismiss file error: invalid.png", exact: true }).click();
    await expect(attach).toBeFocused();
    await expect(alert).toHaveCount(0);

    const pngRow = row(png.name);
    const showPng = pngRow.getByRole("button", { name: "Show reference: ferry-still.png", exact: true });
    const hidePng = pngRow.getByRole("button", { name: "Hide reference: ferry-still.png", exact: true });
    if (await showPng.isVisible()) await showPng.press("Enter");
    const thumbnail = pngRow.getByRole("img");
    await expect(thumbnail).toHaveJSProperty("width", 24);
    await hidePng.press("Enter");
    await expect(thumbnail).toHaveCount(0);
    await expect(showPng).toBeFocused();
    await showPng.press("Enter");
    await expect(thumbnail).toHaveJSProperty("width", 24);
    const jpegSelection = row(jpeg.name).getByRole("button", { name: "Use as draft reference: pier-still.jpg", exact: true });
    await jpegSelection.click();
    await expect(jpegSelection).toHaveAttribute("aria-pressed", "true");
    await pngRow.getByRole("button", { name: "Remove file: ferry-still.png", exact: true }).click();
    await expect(pngRow).toHaveCount(0);
    await expect(attach).toBeFocused();
    await expect(row(jpeg.name)).toBeVisible();
    await expect(row(textFile.name)).toBeVisible();

    const review = await openReleaseReview(page);
    const save = review.getByRole("button", { name: "Save draft on this device", exact: true });
    await expect(review).toHaveAccessibleName("Save draft on this device");
    await expect(save).toBeVisible();
    await expect(review.getByText("Quick generation isn’t available here", { exact: false })).toBeVisible();
    await expect(review.getByText("Write manually", { exact: true })).toHaveCount(0);
    const primary = await save.elementHandle();
    for (const name of ["Sign in", "Owner setup", "Settings"]) {
      const link = review.getByRole("link", { name: name + " (opens in a new tab)", exact: true });
      await expect(link).toBeVisible();
      expect(await link.evaluate((node, button) => Boolean(button &&
        (button.compareDocumentPosition(node) & Node.DOCUMENT_POSITION_FOLLOWING)), primary)).toBe(true);
    }
    await expect(review.getByRole("button", { name: "Send and generate" })).toHaveCount(0);
    expect(modelRequests).toEqual([]);
    await review.getByRole("button", { name: "Back to prompt", exact: true }).click();
    await expect(brief).toHaveValue(/Private production/);
    await expect(row(jpeg.name)).toBeVisible();
    await expect(row(textFile.name)).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width);

    await openReleaseReview(page);
    const keepImage = review.getByRole("checkbox", { name: /Keep a resized still/ });
    const keepText = review.getByRole("checkbox", { name: /Keep text files in this browser/ });
    await expect(keepImage).toBeVisible();
    await expect(keepText).toBeVisible();
    await expect(keepImage).toHaveAccessibleName(/pier-still\.jpg/);
    await expect(keepImage).not.toBeChecked();
    await expect(keepText).not.toBeChecked();
    if (retain) {
      await keepImage.check();
      await keepText.check();
    }
    await review.getByRole("textbox", { name: "Draft name (optional)" }).fill("Ferry rehearsal");
    await save.click();
    await expect(page).toHaveURL(/\/studio\/project\/[\da-f-]+$/);
    await page.reload();
    await expect(page.getByRole("heading", { name: "Ferry rehearsal", level: 1 })).toBeVisible();
    await page.getByRole("button", { name: "Show quick preview" }).click();
    if (retain) {
      const artwork = page.getByRole("checkbox", { name: "Show saved artwork here only" });
      await expect(artwork).not.toBeChecked();
      await artwork.check();
      const savedImage = page.getByRole("img", { name: /Saved artwork/ });
      await expect(savedImage).toBeVisible();
      await expect(savedImage).toHaveJSProperty("width", 32);
    } else {
      await expect(page.getByText("Text only. No image was kept for this draft.")).toBeVisible();
      await expect(page.getByRole("checkbox", { name: "Show saved artwork here only" })).toHaveCount(0);
    }
    await page.getByRole("button", { name: "Brief & artwork", exact: true }).click();
    const privateBrief = page.getByRole("region", { name: "Brief and artwork", exact: true });
    await expect(privateBrief.getByText("Private release inputs", { exact: true })).toBeVisible();
    await privateBrief.getByText("Private text sources", { exact: true }).click();
    if (retain) {
      await privateBrief.getByText(textFile.name, { exact: true }).click();
      await expect(privateBrief.getByText(transcriptText, { exact: true })).toBeVisible();
    } else {
      await expect(privateBrief.getByText(textFile.name, { exact: true })).toHaveCount(0);
      await expect(privateBrief.getByText(transcriptText, { exact: true })).toHaveCount(0);
    }
    if (retain) {
      await page.goto("/studio");
      const recent = page.getByRole("list", { name: "Recent drafts", exact: true });
      await expect(recent.getByRole("link", { name: /Ferry rehearsal/ })).toHaveAttribute("target", "_blank");
      for (const privateValue of [png.name, jpeg.name, textFile.name, transcriptText]) {
        await expect(recent).not.toContainText(privateValue);
      }
    }
    expect(modelRequests).toEqual([]);
  });
}

test("roomier local brief accepts a mixed batch and retains the longer brief and opted-in notes", async ({ page, context }) => {
  test.setTimeout(60_000);
  const modelRequests: string[] = [];
  await context.route("**/api/generate**", route => {
    modelRequests.push(route.request().url());
    return route.abort();
  });
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/studio");
  const endOfBrief = "The last paragraph stays private.";
  const brief = "Describe character motivation, location, and how the tension builds. ".repeat(220)
    .slice(0, 12_000 - endOfBrief.length) + endOfBrief;
  expect(brief.length).toBe(12_000);
  const prompt = page.getByRole("textbox", { name: "Release prompt", exact: true });
  await prompt.fill(brief);
  await expect(prompt).toHaveValue(brief);
  const panel = page.getByRole("region", { name: "Reference files", exact: true });
  const { png } = await imageFixtures(page);
  const photoName = "phone-photo.png";
  const images = Array.from({ length: 12 }, (_, i) => ({ ...png, name: i === 0 ? photoName : `still-${i + 1}.png` }));
  const texts = Array.from({ length: 9 }, (_, i) => ({
    name: `notes-${i + 1}.txt`, mimeType: "text/plain", buffer: Buffer.from(`Private notes ${i + 1}`),
  }));
  await expect(panel.getByRole("button", { name: "Attach files" })).toBeEnabled();
  const handled = await panel.evaluate(async (target, { files, photoName }) => {
    const transfer = new DataTransfer();
    for (const file of files) {
      let bytes: BlobPart = new Uint8Array(file.bytes);
      if (file.name === photoName) {
        const canvas = document.createElement("canvas");
        canvas.width = 4032;
        canvas.height = 3024;
        const drawing = canvas.getContext("2d")!;
        drawing.fillStyle = "#537890";
        drawing.fillRect(0, 0, canvas.width, canvas.height);
        const photo = await new Promise<Blob | null>(resolve => canvas.toBlob(resolve, "image/png"));
        if (!photo) throw new Error("Could not create the phone-size PNG fixture");
        bytes = photo;
      }
      transfer.items.add(new File([bytes], file.name, { type: file.mimeType }));
    }
    const over = new DragEvent("dragover", { bubbles: true, cancelable: true, dataTransfer: transfer });
    const drop = new DragEvent("drop", { bubbles: true, cancelable: true, dataTransfer: transfer });
    target.dispatchEvent(over);
    target.dispatchEvent(drop);
    return { over: over.defaultPrevented, drop: drop.defaultPrevented };
  }, { files: [...images, ...texts].map(file => ({ name: file.name, mimeType: file.mimeType, bytes: Array.from(file.buffer) })), photoName });
  expect(handled).toEqual({ over: true, drop: true });
  for (const file of [...images, ...texts.slice(0, 8)]) {
    await expect(panel.getByRole("button", { name: "Remove file: " + file.name, exact: true })).toBeVisible();
  }
  const excess = texts[8]!;
  await expect(panel.getByRole("button", { name: "Remove file: " + excess.name, exact: true })).toHaveCount(0);
  await expect(panel.getByRole("alert").filter({ hasText: excess.name })).toContainText("up to 20 files");
  await expect(panel.getByRole("img")).toHaveCount(1);
  const normalizedPhoto = panel.getByRole("listitem").filter({ hasText: photoName }).getByRole("img");
  await expect(normalizedPhoto).toHaveJSProperty("width", 640);
  await expect(normalizedPhoto).toHaveJSProperty("height", 480);
  const extraPreview = panel.getByRole("button", { name: "Show reference: still-12.png" });
  await extraPreview.click();
  await expect(panel.getByRole("img")).toHaveCount(2);
  await panel.getByRole("button", { name: "Hide reference: still-12.png" }).click();
  await expect(panel.getByRole("img")).toHaveCount(1);
  const dropped = texts[7]!;
  await panel.getByRole("button", { name: "Remove file: " + dropped.name, exact: true }).click();
  await panel.getByLabel("Reference files", { exact: true }).setInputFiles(excess);
  await expect(panel.getByRole("button", { name: "Remove file: " + excess.name, exact: true })).toBeVisible();
  await expect(panel.getByRole("alert").filter({ hasText: excess.name })).toHaveCount(0);

  const review = await openReleaseReview(page);
  await review.getByRole("checkbox", { name: /Keep text files in this browser/ }).check();
  await review.getByRole("textbox", { name: "Draft name (optional)" }).fill("Roomier brief");
  await review.getByRole("button", { name: "Save draft on this device", exact: true }).click();
  await expect(page).toHaveURL(/\/studio\/project\/[\da-f-]+$/);
  await page.reload();
  await page.getByRole("button", { name: "Brief & artwork", exact: true }).click();
  const saved = page.getByRole("region", { name: "Brief and artwork", exact: true });
  await expect(saved.getByText("Private release inputs", { exact: true })).toBeVisible();
  await saved.getByText("Release context", { exact: true }).click();
  await expect(saved.getByRole("textbox", { name: "Creative brief", exact: true })).toHaveValue(brief);
  await saved.getByText("Private text sources", { exact: true }).click();
  for (const note of [...texts.slice(0, 7), excess]) {
    await expect(saved.getByText(note.name, { exact: true })).toBeVisible();
  }
  await expect(saved.getByText(dropped.name, { exact: true })).toHaveCount(0);
  expect(modelRequests).toEqual([]);
});
