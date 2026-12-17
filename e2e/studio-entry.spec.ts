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
    await expect(page.getByRole("button", { name: "Create local draft" })).toHaveCSS("transition-duration", "0s");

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
    const song = brief.getByRole("radio", { name: "Song" });
    const film = brief.getByRole("radio", { name: "Film", exact: true });
    const dark = page.getByRole("region", { name: "The release desk." });
    for (const [label, surface, pseudo] of [
      [heading, shell],
      [page.locator(".studio-lead"), shell],
      [brief.getByRole("heading", { name: "Name the project." }), shell],
      [brief.getByText("Release topic", { exact: true }), shell],
      [brief.locator("#studio-topic-help"), shell],
      [brief.getByText("Release format", { exact: false }), shell],
      [input, input, "::placeholder"],
      [action, action],
      [dark.getByText("The release desk."), dark],
      [dark.getByText("Workspace preview"), dark],
      [dark.getByText("Sample"), dark],
      [dark.getByText("Five title angles"), dark],
      [dark.getByText("One description", { exact: false }), dark],
    ] as Array<[Locator, Locator, string?]>) {
      expect(await contrast(label, surface, pseudo)).toBeGreaterThanOrEqual(4.5);
    }
    await action.hover();
    expect(await contrast(action)).toBeGreaterThanOrEqual(4.5);

    const undecided = brief.getByRole("radio", { name: "Still deciding" });
    await expect(undecided).toBeChecked();
    await undecided.press("ArrowRight");
    await expect(song).toBeChecked();
    await expect(input).toHaveAttribute("placeholder", "e.g. Paper Satellites");
    await expect(dark.getByText("Song release")).toBeVisible();
    await song.press("ArrowRight");
    await expect(film).toBeChecked();
    await expect(input).toHaveAttribute("placeholder", "e.g. Night Ferry");
    await expect(dark.getByText("Film release")).toBeVisible();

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


for (const [format, topic, width] of [["Song", "Paper Satellites", 390], ["Film", "Night Ferry", 1440]] as const) {
  test(`a guest can create a ${format.toLowerCase()} draft and reach a local release kit`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto("/studio/new");
    const input = page.getByRole("textbox", { name: "Release topic" });
    const create = page.getByRole("button", { name: "Create local draft" });

    await create.press("Enter");
    await expect(input).toHaveAttribute("aria-invalid", "true");
    await expect(input).toBeFocused();
    const validation = page.locator("#guest-create-error");
    await expect(validation).toHaveAttribute("role", "alert");
    await expect(validation).toHaveText("Enter a release topic.");
    await input.fill(topic);
    await expect(input).not.toHaveAttribute("aria-invalid", "true");
    await page.getByRole("radio", { name: format, exact: true }).press("Space");
    await create.press("Enter");

    await expect(page).toHaveURL(/\/studio\/project\/[\da-f-]+$/i);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(topic);
    await expect(page.getByText(`${format} release`, { exact: true })).toBeVisible();
    await expect(page.getByRole("heading", { name: "Draft saved" })).toBeVisible();
    const build = page.getByRole("button", { name: "Build local sample" });
    const optional = page.locator("details").filter({ has: page.getByText("Private release inputs", { exact: true }) });
    await expect(optional).toHaveJSProperty("open", false);
    expect(await build.evaluate(el => {
      const section = el.closest(".guest-kit-workbench");
      const disclosure = document.querySelector(".guest-handoff details");
      return Boolean(section && disclosure && (section.compareDocumentPosition(disclosure) & Node.DOCUMENT_POSITION_FOLLOWING));
    })).toBe(true);
    await build.press("Enter");
    await expect(page.getByRole("heading", { name: "Review your sample kit" })).toBeVisible();
    await expect(page.getByLabel("Selected title")).toHaveValue(new RegExp(topic));
    await page.reload();
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(topic);
    await expect(page.getByLabel("Selected title")).toHaveValue(new RegExp(topic));
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width);
  });
}
