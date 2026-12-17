import { expect, test, type Locator } from "@playwright/test";

async function contrast(
  label: Locator,
  surface: Locator = label,
  pseudo?: string,
): Promise<number> {
  const foreground = await label.evaluate((node, selector) => getComputedStyle(node, selector).color, pseudo);
  const background = await surface.evaluate((node) => getComputedStyle(node).backgroundColor);
  const luminance = (value: string) => {
    const rgb = value.match(/[\d.]+/g)?.map(Number);
    if (!rgb || rgb.length !== 3) throw new Error(`Expected an opaque color, got ${value}`);
    return rgb
      .map((channel) => channel / 255)
      .map((srgb) => srgb <= 0.04045 ? srgb / 12.92 : ((srgb + 0.055) / 1.055) ** 2.4)
      .reduce((sum, linear, index) => sum + ([0.2126, 0.7152, 0.0722][index] ?? 0) * linear, 0);
  };
  const a = luminance(foreground);
  const b = luminance(background);
  return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
}

for (const { width, height, size } of [
  { width: 1440, height: 900, size: "72px" },
  { width: 768, height: 1024, size: "60px" },
  { width: 390, height: 844, size: "40px" },
  { width: 320, height: 800, size: "40px" },
]) {
  test(`studio entry is readable and keyboard-accessible at ${width}px`, async ({ page, baseURL }, testInfo) => {
    await page.setViewportSize({ width, height });
    await page.emulateMedia({ reducedMotion: "reduce" });
    const remoteFonts: string[] = [];
    const origin = new URL(baseURL ?? "http://127.0.0.1:3100").origin;
    await page.route("**/*", (route) => {
      const request = route.request();
      if (request.resourceType() === "font" && new URL(request.url()).origin !== origin) {
        remoteFonts.push(request.url());
        return route.abort();
      }
      return route.continue();
    });

    await page.goto("/studio/new");
    const heading = page.getByRole("heading", { level: 1 });
    const input = page.getByRole("textbox", { name: "Release topic" });
    const action = page.getByRole("link", { name: "Enter a topic" });
    const skip = page.getByRole("link", { name: "Skip to content" });
    const brand = page.getByRole("link", { name: "Aftercut home" });
    await expect(heading).toHaveText("Start with the story.");
    await expect(heading).toHaveCSS("font-size", size);
    await expect(heading).toBeVisible();
    await expect(input).toHaveCSS("font-size", "16px");
    await expect(action).toHaveCSS("transition-duration", "0s");
    await expect(action).toHaveCSS("min-block-size", "44px");

    const fonts = await page.evaluate(async () => {
      await document.fonts.ready;
      return Array.from(document.fonts, (font) => ({ family: font.family, state: font.status }));
    });
    expect(fonts.some(({ family, state }) => family.includes("Inter Variable") && state === "loaded")).toBe(true);
    expect(remoteFonts).toEqual([]);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width);

    await page.keyboard.press("Tab");
    await expect(skip).toBeFocused();
    await page.keyboard.press("Tab");
    await expect(brand).toBeFocused();
    await page.keyboard.press("Tab");
    await expect(action).toBeFocused();
    await page.keyboard.press("Tab");
    await expect(input).toBeFocused();
    await expect(input).toHaveCSS("outline-style", "solid");
    await expect(input).toHaveCSS("outline-width", "3px");
    await expect(input).toHaveCSS("outline-offset", "3px");
    const inputBox = await input.boundingBox();
    expect(inputBox).not.toBeNull();
    expect(inputBox!.x).toBeGreaterThan(6);
    expect(inputBox!.x + inputBox!.width).toBeLessThan(width - 6);

    await input.fill("Night Ferry");
    await expect(input).toHaveValue("Night Ferry");
    await page.reload();
    await expect(input).toHaveValue("");
    await page.keyboard.press("Tab");
    await expect(skip).toBeFocused();
    await page.keyboard.press("Enter");
    await expect(page.getByRole("main")).toBeFocused();
    await action.focus();
    await page.keyboard.press("Enter");
    await expect(input).toBeFocused();

    const shell = page.locator(".studio-entry");
    const brief = page.getByRole("region", { name: "Name the project." });
    const dark = page.getByRole("region", { name: "The release desk." });
    for (const [label, surface, pseudo] of [
      [heading, shell],
      [page.locator(".studio-eyebrow"), shell],
      [page.locator(".studio-lead"), shell],
      [page.locator(".studio-marker"), brief],
      [page.getByText("Release topic", { exact: true }), brief],
      [page.locator("#studio-topic-help"), brief],
      [input, input, "::placeholder"],
      [action, action],
      [dark.getByText("The release desk."), dark],
      [dark.getByText("Workspace preview"), dark],
      [dark.getByText("Sample"), dark],
      [dark.getByText("A dark workspace surface", { exact: false }), dark],
    ] as Array<[Locator, Locator, string?]>) {
      expect(await contrast(label, surface, pseudo)).toBeGreaterThanOrEqual(4.5);
    }
    await action.hover();
    expect(await contrast(action)).toBeGreaterThanOrEqual(4.5);

    if (width === 390 || width === 1440) {
      await page.mouse.move(width - 1, height - 1);
      await page.screenshot({
        path: testInfo.outputPath(width === 390 ? "phone.png" : "desktop.png"),
        fullPage: true,
        animations: "disabled",
      });
    }
  });
}
