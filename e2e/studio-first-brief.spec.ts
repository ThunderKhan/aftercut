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
    const panel = page.getByRole("region", { name: "Reference artwork", exact: true });
    const attach = panel.getByRole("button", { name: "Attach files", exact: true });
    const file = panel.getByLabel("Reference files", { exact: true });
    const attached = panel.getByRole("list", { name: "Attached files", exact: true });
    const row = (name: string) => attached.getByRole("listitem").filter({ has: page.getByText(name, { exact: true }) });
    await expect(composer).toBeVisible();
    await expect(panel).toBeVisible();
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

test("reference limits reject only the excess image and text file in a mixed batch", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/studio");
  const panel = page.getByRole("region", { name: "Reference artwork", exact: true });
  const { png } = await imageFixtures(page);
  const images = Array.from({ length: 4 }, (_, i) => ({ ...png, name: `still-${i + 1}.png` }));
  const texts = Array.from({ length: 4 }, (_, i) => ({
    name: `notes-${i + 1}.txt`, mimeType: "text/plain", buffer: Buffer.from(`Private notes ${i + 1}`),
  }));
  await panel.getByLabel("Reference files", { exact: true }).setInputFiles([...images, ...texts]);
  for (const file of [...images.slice(0, 3), ...texts.slice(0, 3)]) {
    await expect(panel.getByRole("button", { name: "Remove file: " + file.name, exact: true })).toBeVisible();
  }
  for (const [file, reason] of [[images[3]!, /up to 3 images/i], [texts[3]!, /up to 3 text files/i]] as const) {
    await expect(panel.getByRole("button", { name: "Remove file: " + file.name, exact: true })).toHaveCount(0);
    await expect(panel.getByRole("alert").filter({ hasText: file.name })).toContainText(reason);
  }
});
