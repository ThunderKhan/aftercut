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

for (const { width, height } of [
  { width: 1440, height: 900 },
  { width: 768, height: 1024 },
  { width: 390, height: 844 },
  { width: 320, height: 800 },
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

    await page.goto("/studio");
    const heading = page.getByRole("heading", { level: 1 });
    const input = page.getByRole("textbox", { name: "Release topic" });
    const steps = page.getByRole("list", { name: "Release progress", exact: true });
    const skip = page.getByRole("link", { name: "Skip to content" });
    const brand = page.getByRole("link", { name: "Aftercut Studio home" });
    const navigation = page.getByRole("navigation", { name: "Workspace", exact: true });
    await expect(heading).toHaveText("What are you releasing?");
    expect(parseFloat(await heading.evaluate(node => getComputedStyle(node).fontSize))).toBeGreaterThanOrEqual(32);
    await expect(steps.locator("li")).toHaveCount(3);
    await expect(steps.getByRole("listitem")).toHaveText(["01Brief", "02Titles & copy", "03Review & export"]);
    await expect(steps.locator("[aria-current=step]")).toHaveText(/Brief/);
    await expect(steps.locator("button, a")).toHaveCount(0);
    expect(await steps.locator("li").evaluateAll(items => items.map(item => getComputedStyle(item, "::before").content)))
      .toEqual(["none", "none", "none"]);
    await expect(page.getByRole("banner", { name: "Studio toolbar" })).toHaveCount(0);
    await expect(page.getByRole("link", { name: "Back to projects", exact: true })).toHaveCount(0);
    await expect(page.getByRole("button", { name: /Switch to .* mode/ })).toHaveCount(0);
    await expect(page.getByText("Not yet saved", { exact: true })).toHaveCount(0);
    await expect(page.getByText("Start with a working title. Add a private brief if you like.", { exact: true })).toHaveCount(0);
    const progressBox = (await steps.getByRole("listitem").first().boundingBox())!;
    expect(progressBox.y + progressBox.height).toBeLessThan((await heading.boundingBox())!.y);
    if (width >= 896) expect(progressBox.y).toBeLessThan(60);
    await expect(heading).toBeVisible();
    await expect(input).toHaveCSS("font-size", "16px");
    await expect(page.getByRole("button", { name: "Write it myself" })).toHaveCSS("transition-duration", "0s");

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
    if (width < 896) {
      const disclosure = page.locator("details > summary").filter({ hasText: /^Workspace$/ });
      await page.keyboard.press("Tab");
      await expect(disclosure).toBeFocused();
      await page.keyboard.press("Enter");
      await expect(navigation).toBeVisible();
      const projects = navigation.getByRole("link", { name: "Projects", exact: true });
      await expect(projects).toHaveAttribute("href", "/studio/projects");
      const account = navigation.getByRole("link", { name: "Account projects (opens in a new tab)", exact: true });
      await expect(account).toHaveAttribute("href", "/studio/account");
      await expect(account).toHaveAttribute("target", "_blank");
      await expect(account).toHaveAttribute("rel", "noopener noreferrer");
      await page.keyboard.press("Enter");
      await expect(navigation).not.toBeVisible();
    } else {
      await page.keyboard.press("Tab");
      await expect(page.getByRole("button", { name: "Collapse sidebar", exact: true })).toBeFocused();
      await expect(navigation).toBeVisible();
      const projects = navigation.getByRole("link", { name: "Projects", exact: true });
      await expect(projects).toHaveAttribute("href", "/studio/projects");
      await expect(projects).toHaveCSS("min-block-size", "44px");
      await expect(navigation.getByRole("link", { name: "Sign in" })).toHaveAttribute("href", "/login");
      await expect(navigation.locator('[aria-current="page"]')).toHaveText("New release");
    }
    await skip.focus();
    await page.keyboard.press("Enter");
    await expect(page.getByRole("main")).toBeFocused();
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
    const exitPrompt = page.waitForEvent("dialog");
    const reload = page.reload();
    const confirmation = await exitPrompt;
    expect(confirmation.type()).toBe("beforeunload");
    await confirmation.accept();
    await reload;
    await expect(input).toHaveValue("");

    const shell = page.locator(".studio-entry");
    const brief = page.getByRole("region", { name: "Release brief" });
    const format = brief.getByRole("combobox", { name: "Release format" });
    for (const [label, surface, pseudo] of [
      [heading, shell],
      [brief.getByRole("heading", { name: "Release brief" }), brief],
      [brief.getByText("Release topic", { exact: true }), brief],
      [format, format],
      [input, input, "::placeholder"],
    ] as Array<[Locator, Locator, string?]>) {
      expect(await contrast(label, surface, pseudo)).toBeGreaterThanOrEqual(4.5);
    }

    await expect(format).toHaveValue("");
    await format.selectOption("song");
    await expect(input).toHaveAttribute("placeholder", "Song title or short premise");
    await format.selectOption("film");
    await expect(input).toHaveAttribute("placeholder", "Film title or short synopsis");
    await expect(page.getByRole("region", { name: "Optional reference" })).toHaveCount(0);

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
  test(`a guest can create a ${format.toLowerCase()} draft and reopen their written release copy`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto("/studio");
    const input = page.getByRole("textbox", { name: "Release topic" });
    const create = page.getByRole("button", { name: "Write it myself" });

    await expect(create).toBeEnabled();
    await create.press("Enter");
    await expect(input).toHaveAttribute("aria-invalid", "true");
    await expect(input).toBeFocused();
    const validation = page.locator("#guest-create-error");
    await expect(validation).toHaveAttribute("role", "alert");
    await expect(validation).toHaveText("Enter a release topic.");
    await input.fill(topic);
    await expect(input).not.toHaveAttribute("aria-invalid", "true");
    await page.getByRole("combobox", { name: "Release format" }).selectOption(format.toLowerCase());
    await create.press("Enter");

    await expect(page).toHaveURL(/\/studio\/project\/[\da-f-]+$/i);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(topic);
    await expect(page.getByText(`${format} release`, { exact: true })).toBeVisible();
    await expect(page.getByRole("heading", { name: "Release copy", exact: true })).toBeVisible();
    await expect(page.getByRole("button", { name: "Build local sample" })).toHaveCount(0);
    const optional = page.locator("details").filter({ has: page.getByText("Private release inputs", { exact: true }) });
    await expect(optional).toHaveJSProperty("open", false);
    const title = page.getByLabel("Title", { exact: true });
    const description = page.getByLabel("Description", { exact: true });
    const save = page.getByRole("button", { name: "Save draft", exact: true });
    await expect(title).toHaveValue("");
    await expect(description).toHaveValue("");
    await title.fill(topic);
    await description.fill("A working release note for " + topic + ".");
    await save.press("Enter");
    await expect(page.getByRole("status").filter({ hasText: "Saved your copy to this browser." })).toBeVisible();
    await expect(save).toBeDisabled();
    await page.reload();
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(topic);
    await expect(title).toHaveValue(topic);
    await expect(description).toHaveValue("A working release note for " + topic + ".");
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width);
  });
}

test("a guest brief cannot be sent as an HTML form before the app is ready", async ({ browser, baseURL }) => {
  const context = await browser.newContext({ baseURL: baseURL ?? "http://127.0.0.1:3100", javaScriptEnabled: false });
  const page = await context.newPage();
  const navigation: string[] = [];
  page.on("request", request => {
    if (request.isNavigationRequest()) navigation.push(request.method() + " " + new URL(request.url()).pathname);
  });
  try {
    await page.goto("/studio");
    const topic = page.getByRole("textbox", { name: "Release topic" });
    const brief = page.getByRole("textbox", { name: "Private creative brief" });
    await expect(topic).toHaveAttribute("readonly", "");
    await expect(brief).toHaveAttribute("readonly", "");
    await expect(page.getByRole("button", { name: "Write it myself" })).toBeDisabled();
    await topic.press("Enter");
    await expect(page).toHaveURL(/\/studio$/);
    expect(navigation).toEqual(["GET /studio"]);
  } finally {
    await context.close();
  }
});
