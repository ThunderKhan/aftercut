import { expect, test } from "@playwright/test";
import { openReleaseReview } from "./local-release";

for (const width of [320, 1440]) {
  test(`the Studio prompt starts small and grows only as needed at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 });
    const requests: string[] = [];
    await page.route("**/api/generate**", route => {
      requests.push(route.request().method());
      return route.abort();
    });
    await page.goto("/studio");
    const prompt = page.getByRole("textbox", { name: "Release prompt", exact: true });
    const arrow = page.getByRole("button", { name: "Generate release kit", exact: true });
    await expect(prompt).toBeEditable();
    await expect(prompt).toHaveValue("");
    await expect(arrow).toHaveAttribute("title", "Generate release kit");
    const height = async () => (await prompt.boundingBox())!.height;
    const empty = await height();
    expect(empty).toBeLessThan(36);
    await prompt.fill("One line");
    await prompt.press("Enter");
    await prompt.press("Enter");
    await prompt.pressSequentially("Three lines");
    expect(await height()).toBeGreaterThan(empty + 20);
    await prompt.fill(Array.from({ length: 20 }, (_, i) => "Private note " + i).join("\n"));
    expect(await height()).toBeLessThanOrEqual(176);
    expect(await prompt.evaluate(node => node.scrollHeight)).toBeGreaterThan(await height());
    await prompt.fill("");
    expect(await height()).toBe(empty);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width);
    await prompt.fill("A short film set at a railway station. Write in Hindi.");
    const review = await openReleaseReview(page);
    await review.getByText("Release options", { exact: true }).click();
    await expect(review.getByRole("option", { name: "From prompt (Hindi)" })).toHaveCount(1);
    await review.getByRole("combobox", { name: "Output language" }).selectOption("en");
    await expect(review.getByRole("combobox", { name: "Output language" })).toHaveValue("en");
    await page.keyboard.press("Escape");
    await expect(arrow).toBeFocused();
    await expect(prompt).toHaveValue("A short film set at a railway station. Write in Hindi.");
    expect(requests).toEqual([]);
  });
}
