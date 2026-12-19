import { expect, test } from "@playwright/test";
import { openReleaseReview } from "./local-release";

for (const { width, retain } of [{ width: 390, retain: false }, { width: 1440, retain: true }]) {
  test(`first release canvas safely keeps only the chosen reference data at ${width}px`, async ({ page, context }) => {
    await page.setViewportSize({ width, height: 900 });
    const modelRequests: string[] = [];
    await context.route("**/api/generate**", route => {
      modelRequests.push(route.request().url());
      return route.abort();
    });
    await page.goto("/studio");
    const composer = page.getByRole("region", { name: "Release brief", exact: true });
    const brief = composer.getByRole("textbox", { name: "Release prompt" });
    const attachmentPanel = page.getByRole("region", { name: "Reference artwork", exact: true });
    const attach = attachmentPanel.getByRole("button", { name: "Attach reference", exact: true });
    const replace = attachmentPanel.getByRole("button", { name: "Replace reference", exact: true });
    const reference = attachmentPanel.getByRole("region", { name: "Optional reference", exact: true });
    await expect(composer).toBeVisible();
    await expect(attachmentPanel.getByRole("heading", { name: "Add a reference still", exact: true })).toBeVisible();
    await expect(attachmentPanel).toHaveCSS("border-top-style", "dashed");
    await expect(composer.getByRole("button", { name: /^(Attach|Replace) reference$/ })).toHaveCount(0);
    await expect(reference).toHaveCount(0);
    const composerBox = (await composer.boundingBox())!;
    const panelBox = (await attachmentPanel.boundingBox())!;
    expect(panelBox.y).toBeGreaterThanOrEqual(composerBox.y + composerBox.height);
    expect(panelBox.x).toBeGreaterThanOrEqual(0);
    expect(panelBox.x + panelBox.width).toBeLessThanOrEqual(width);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width);
    await expect(page.locator("[aria-current=step]")).toHaveText(/Brief/);
    await brief.fill("Private production note. Never transfer this with the release title.");
    const file = attachmentPanel.getByLabel("Reference still", { exact: true });
    await expect(file).toHaveAttribute("type", "file");
    const accepted = (await file.getAttribute("accept"))!.split(",").map(type => type.trim().toLowerCase());
    expect(accepted).toEqual(expect.arrayContaining(["image/png", "image/jpeg"]));
    expect(accepted.every(type => ["image/png", "image/jpeg", ".png", ".jpg", ".jpeg"].includes(type))).toBe(true);

    const invalidImage = { name: "invalid.png", mimeType: "image/png", buffer: Buffer.from("invalid") };
    await file.setInputFiles(invalidImage);
    const alert = attachmentPanel.getByRole("alert");
    await expect(alert).toContainText("PNG or JPEG");
    await expect(reference).toHaveCount(0);
    const pixels = await page.evaluate(() => {
      const canvas = document.createElement("canvas");
      canvas.width = 24;
      canvas.height = 16;
      const context = canvas.getContext("2d")!;
      context.fillStyle = "#214578";
      context.fillRect(0, 0, 24, 16);
      return {
        png: canvas.toDataURL("image/png").split(",")[1]!,
        jpeg: canvas.toDataURL("image/jpeg").split(",")[1]!,
      };
    });
    const still = { name: "ferry-still.png", mimeType: "image/png", buffer: Buffer.from(pixels.png, "base64") };
    const choose = page.waitForEvent("filechooser");
    if (width === 1440) await attach.press("Enter");
    else await attach.click();
    await (await choose).setFiles(still);
    const thumbnail = reference.getByRole("img", { name: "Selected reference still" });
    await expect(thumbnail).toHaveJSProperty("width", 24);
    await expect(attachmentPanel.getByRole("heading", { name: "Reference still", exact: true })).toBeVisible();
    await expect(reference).toContainText("ferry-still.png");
    await expect(alert).toHaveCount(0);

    const invalidReplacement = page.waitForEvent("filechooser");
    await replace.press("Enter");
    await (await invalidReplacement).setFiles(invalidImage);
    await expect(alert).toContainText("PNG or JPEG");
    await expect(reference).toContainText("ferry-still.png");
    await expect(thumbnail).toHaveJSProperty("width", 24);
    await expect(replace).toBeEnabled();

    const replacement = page.waitForEvent("filechooser");
    await replace.press("Enter");
    await (await replacement).setFiles({
      name: "ferry-replacement.jpg", mimeType: "image/jpeg", buffer: Buffer.from(pixels.jpeg, "base64"),
    });
    await expect(reference).toContainText("ferry-replacement.jpg");
    await expect(reference).not.toContainText("ferry-still.png");
    await expect(alert).toHaveCount(0);
    await reference.getByRole("button", { name: "Hide reference" }).press("Enter");
    await expect(thumbnail).toHaveCount(0);
    await expect(reference.getByRole("button", { name: "Show reference" })).toBeFocused();
    await reference.getByRole("button", { name: "Show reference" }).press("Enter");
    await expect(thumbnail).toHaveJSProperty("width", 24);
    const review = await openReleaseReview(page);
    await expect(review.getByRole("link", { name: /Sign in/ })).toBeVisible();
    await expect(review.getByText("Live generation isn’t configured here.", { exact: false })).toBeVisible();
    await expect(review.getByRole("button", { name: "Send and generate" })).toHaveCount(0);
    expect(modelRequests).toEqual([]);
    await review.getByRole("button", { name: "Back to prompt" }).click();
    await expect(brief).toHaveValue(/Private production/);
    await expect(thumbnail).toHaveJSProperty("width", 24);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width);

    if (!retain) {
      await reference.getByRole("button", { name: "Remove reference", exact: true }).click();
      await expect(reference).toHaveCount(0);
      await expect(attach).toBeFocused();
      await expect(attachmentPanel.getByRole("heading", { name: "Add a reference still", exact: true })).toBeVisible();
      await expect(attachmentPanel).toHaveCSS("border-top-style", "dashed");
      await file.setInputFiles(still);
      await expect(thumbnail).toHaveJSProperty("width", 24);
    }
    await openReleaseReview(page);
    await review.getByText("Write manually", { exact: true }).click();
    const keep = review.getByRole("checkbox", { name: /Keep a resized still/ });
    await expect(keep).not.toBeChecked();
    if (retain) await keep.check();
    await review.getByRole("textbox", { name: "Draft name (optional)" }).fill("Ferry rehearsal");
    await review.getByRole("button", { name: "Save local draft" }).click();
    await expect(page).toHaveURL(/\/studio\/project\/[\da-f-]+$/);
    await page.getByRole("button", { name: "Show quick preview" }).click();
    if (retain) {
      const artwork = page.getByRole("checkbox", { name: "Show saved artwork here only" });
      await expect(artwork).not.toBeChecked();
      await artwork.check();
      await expect(page.getByRole("img", { name: /Saved artwork/ })).toBeVisible();
    } else {
      await expect(page.getByText("Text only. No image was kept for this draft.")).toBeVisible();
      await expect(page.getByRole("checkbox", { name: "Show saved artwork here only" })).toHaveCount(0);
    }
    if (retain) {
      await page.goto("/studio");
      const recent = page.getByRole("list", { name: "Recent drafts" });
      await expect(recent.getByRole("link", { name: /Ferry rehearsal/ })).toHaveAttribute("target", "_blank");
      await expect(recent).not.toContainText("ferry-still.png");
      await expect(recent).not.toContainText("ferry-replacement.jpg");
    }
    expect(modelRequests).toEqual([]);
  });
}
