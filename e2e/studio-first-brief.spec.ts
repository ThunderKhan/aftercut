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
    const brief = page.getByRole("textbox", { name: "Release prompt" });
    const reference = page.getByRole("region", { name: "Optional reference" });
    await expect(reference).toHaveCount(0);
    await expect(page.locator("[aria-current=step]")).toHaveText(/Brief/);
    await brief.fill("Private production note. Never transfer this with the release title.");
    const file = page.getByLabel("Reference still");
    await file.setInputFiles({ name: "invalid.png", mimeType: "image/png", buffer: Buffer.from("invalid") });
    await expect(page.getByRole("main").getByRole("alert")).toContainText("PNG or JPEG");
    await expect(reference).toHaveCount(0);
    const pixels = await page.evaluate(() => {
      const canvas = document.createElement("canvas");
      canvas.width = 24;
      canvas.height = 16;
      const context = canvas.getContext("2d")!;
      context.fillStyle = "#214578";
      context.fillRect(0, 0, 24, 16);
      return canvas.toDataURL().split(",")[1];
    });
    const choose = page.waitForEvent("filechooser");
    await page.getByRole("button", { name: "Attach reference" }).click();
    await (await choose).setFiles({ name: "ferry-still.png", mimeType: "image/png", buffer: Buffer.from(pixels!, "base64") });
    const thumbnail = reference.getByRole("img", { name: "Selected reference still" });
    await expect(thumbnail).toHaveJSProperty("width", 24);
    await expect(reference).toContainText("ferry-still.png");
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
      await expect(page.getByRole("button", { name: "Attach reference" })).toBeFocused();
      await file.setInputFiles({ name: "ferry-still.png", mimeType: "image/png", buffer: Buffer.from(pixels!, "base64") });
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
    }
    expect(modelRequests).toEqual([]);
  });
}
