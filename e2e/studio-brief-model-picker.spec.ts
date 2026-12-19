import { expect, test } from "@playwright/test";

for (const { width, theme } of [
  { width: 320, theme: "light" },
  { width: 1440, theme: "dark" },
] as const) {
  test(`the ${theme} Studio model picker only lists supported model routes at ${width}px and preserves the brief`, async ({ page, context }) => {
    await page.setViewportSize({ width, height: 850 });
    await page.emulateMedia({ colorScheme: theme, reducedMotion: "reduce" });
    const apiRequests: string[] = [];
    await context.route("**/api/**", route => {
      apiRequests.push(route.request().method() + " " + new URL(route.request().url()).pathname);
      return route.abort();
    });
    await page.goto("/studio");
    const brief = page.getByRole("region", { name: "Release brief", exact: true });
    const prompt = brief.getByRole("textbox", { name: "Release prompt", exact: true });
    const trigger = brief.getByRole("button", { name: "Choose model", exact: true });
    const arrow = brief.getByRole("button", { name: "Generate release kit", exact: true });
    const references = page.getByRole("region", { name: "Reference files", exact: true });
    const privatePrompt = "Keep these unreleased film details private.";
    const privateFilename = "director-private-notes.txt";
    const privateText = "PRIVATE DIRECTOR NOTE: Don't reveal the ending.";
    await prompt.fill(privatePrompt);
    await references.getByLabel("Reference files", { exact: true }).setInputFiles({
      name: privateFilename, mimeType: "text/plain", buffer: Buffer.from(privateText),
    });
    const attachedFile = references.getByText(privateFilename, { exact: true });
    await expect(attachedFile).toBeVisible();

    const originalTrigger = await trigger.elementHandle();
    await expect(trigger).toHaveAttribute("aria-expanded", "false");
    await expect(trigger).not.toHaveAttribute("aria-haspopup", /.+/);
    // Document coordinates make flow assertions independent of browser scroll anchoring.
    const documentTop = (locator: typeof trigger) =>
      locator.evaluate(element => element.getBoundingClientRect().top + window.scrollY);
    const before = await documentTop(references);
    const promptBefore = await documentTop(prompt);
    await trigger.press("Enter");
    const picker = brief.getByRole("region", { name: "Choose a model", exact: true });
    const review = page.getByRole("dialog", { name: "Save draft on this device", exact: true });
    await expect(picker).toBeVisible();
    await expect(trigger).toHaveAttribute("aria-expanded", "true");
    await expect(picker).toHaveAttribute("id", (await trigger.getAttribute("aria-controls"))!);
    await expect(trigger).toBeFocused();
    await expect(page.locator(":modal")).toHaveCount(0);
    const anchor = (await trigger.boundingBox())!;
    const disclosure = (await picker.boundingBox())!;
    expect(disclosure.y).toBeGreaterThanOrEqual(anchor.y + anchor.height - 1);
    expect(disclosure.y - (anchor.y + anchor.height)).toBeLessThan(32);
    expect(disclosure.x).toBeLessThanOrEqual(anchor.x + anchor.width);
    expect(disclosure.x + disclosure.width).toBeGreaterThanOrEqual(anchor.x);
    expect(await documentTop(references)).toBeGreaterThan(before + 80);
    expect(Math.abs((await documentTop(prompt)) - promptBefore)).toBeLessThan(2);
    await expect(review).toBeHidden();
    await expect(picker.getByRole("textbox")).toHaveCount(0);
    await expect(picker.getByRole("button", { name: /save draft|send and generate/i })).toHaveCount(0);
    for (const privateValue of [privatePrompt, privateFilename, privateText]) {
      await expect(picker).not.toContainText(privateValue);
    }

    const supported = [
      { provider: "Google Gemini", model: "Gemini 3.8 Flash", id: "gemini-3.8-flash", mark: "brief-gemini.svg" },
      { provider: "Groq", model: "GPT-OSS 20B", id: "openai/gpt-oss-20b", mark: "brief-groq.svg" },
      {
        provider: "OpenRouter", model: "GPT-OSS 20B (free variant)", id: "openai/gpt-oss-20b:free",
        mark: theme === "light" ? "openrouter-grape.svg" : "openrouter-volt.svg",
      },
    ] as const;
    await expect(picker.getByRole("region")).toHaveCount(supported.length);
    for (const { provider, model, id, mark } of supported) {
      const group = picker.getByRole("region", { name: provider, exact: true });
      const option = group.getByRole("button", { name: model, exact: true });
      const heading = group.getByRole("heading", { name: provider, exact: true });
      await expect(heading).toBeVisible();
      await expect(group.getByRole("button")).toHaveCount(1);
      await expect(option).toBeVisible();
      await expect(option).toBeDisabled();
      await expect(option).toHaveAccessibleDescription(id + " Unavailable");
      await expect(group.getByText(id, { exact: true })).toBeVisible();
      const logo = heading.locator("img");
      await expect(logo).toBeVisible();
      await expect(logo).toHaveAttribute("src", "/ai-identity/" + mark);
      await expect.poll(() => logo.evaluate(image =>
        image instanceof HTMLImageElement && image.complete && image.naturalWidth > 0)).toBe(true);
      expect(await heading.evaluate(node => node.scrollWidth <= node.clientWidth)).toBe(true);
    }
    await expect(picker.getByText(/\bGrok\b/i)).toHaveCount(0);
    expect(await picker.evaluate(node => node.scrollWidth <= node.clientWidth)).toBe(true);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width);
    expect(apiRequests).toEqual([]);

    // With no available models, Tab moves to the first usable link inside
    // the disclosure. Escape closes from there and restores the same trigger.
    await page.keyboard.press("Tab");
    await expect(picker.getByRole("link", { name: "Sign in", exact: true })).toBeFocused();
    await page.keyboard.press("Escape");
    await expect(picker).toBeHidden();
    await expect(trigger).toHaveAttribute("aria-expanded", "false");
    await expect(trigger).toBeFocused();
    expect(await trigger.evaluate((button, original) => button === original, originalTrigger)).toBe(true);
    await expect(prompt).toHaveValue(privatePrompt);
    await expect(attachedFile).toBeVisible();

    await trigger.press("Enter");
    await expect(picker).toBeVisible();
    // Neither a focus trap nor a backdrop may block the rest of the composer.
    await prompt.click();
    await expect(prompt).toBeFocused();
    await expect(picker).toBeVisible();
    await trigger.click();
    await expect(picker).toBeHidden();
    await expect(trigger).toBeFocused();
    await expect(prompt).toHaveValue(privatePrompt);
    await expect(attachedFile).toBeVisible();
    expect(apiRequests).toEqual([]);

    await trigger.click();
    await expect(picker).toBeVisible();
    await arrow.click();
    await expect(review).toBeVisible();
    await expect(picker).toBeHidden();
    await expect(review.getByRole("checkbox", { name: /Keep text files in this browser/ })).not.toBeChecked();
    expect(apiRequests).toEqual([]);
  });
}
