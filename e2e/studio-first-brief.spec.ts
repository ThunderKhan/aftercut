import { expect, test } from "@playwright/test";

for (const { width, retain } of [{ width: 390, retain: false }, { width: 1440, retain: true }]) {
  test(`first release canvas safely keeps only the chosen reference data at ${width}px`, async ({ page, context }) => {
    await page.setViewportSize({ width, height: 900 });
    const modelRequests: string[] = [];
    await context.route("**/api/generate**", route => {
      modelRequests.push(route.request().url());
      return route.abort();
    });
    await page.goto("/studio/new");
    const title = page.getByRole("textbox", { name: "Release topic" });
    const brief = page.getByRole("textbox", { name: "Private creative brief" });
    const reference = page.getByRole("region", { name: "Optional reference" });
    await expect(reference).toHaveCount(0);
    await expect(page.locator("[aria-current=step]")).toHaveText(/Brief/);
    await title.fill("Ferry rehearsal");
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
    const keep = reference.getByRole("checkbox", { name: "Keep a resized still with this draft" });
    await expect(keep).not.toBeChecked();
    if (retain) await keep.check();
    await reference.getByRole("button", { name: "Hide reference" }).press("Enter");
    await expect(thumbnail).toHaveCount(0);
    await expect(keep).toHaveCount(0);
    await expect(reference).toContainText(retain
      ? "Only the resized image and its colors will be saved." : "Only colors will be saved.");
    await expect(reference.getByRole("button", { name: "Show reference" })).toBeFocused();
    await reference.getByRole("button", { name: "Show reference" }).press("Enter");
    await expect(thumbnail).toHaveJSProperty("width", 24);
    if (retain) await expect(keep).toBeChecked();

    const pop = page.waitForEvent("popup");
    await page.getByRole("link", { name: /Suggest titles/ }).click();
    const suggestions = await pop;
    await expect(suggestions).toHaveURL(/\/studio\/generate$/);
    const publicTopic = suggestions.getByRole("textbox", { name: "Public topic", exact: true });
    await expect(publicTopic).toHaveValue("");
    await expect(publicTopic).toHaveAccessibleDescription("Use a public topic only. Leave out URLs, keys and private notes.");
    await suggestions.close();
    await expect(brief).toHaveValue(/Private production/);
    await expect(thumbnail).toHaveJSProperty("width", 24);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width);

    await page.getByRole("button", { name: "Write it myself" }).click();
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
      await page.goto("/studio/new");
      const recent = page.getByRole("list", { name: "Recent drafts" });
      await expect(recent.getByRole("link", { name: /Ferry rehearsal/ })).toHaveAttribute("target", "_blank");
      await expect(recent).not.toContainText("ferry-still.png");
    }
    expect(modelRequests).toEqual([]);
  });
}
