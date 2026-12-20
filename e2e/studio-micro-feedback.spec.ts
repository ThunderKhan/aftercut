import { expect, test } from "@playwright/test";

import { mountQuickGeneration } from "./quick-generation-fixture";

test("the Brief light settles with reduced motion, and rejected reference files never show a success ring", async ({ page, context }) => {
  test.setTimeout(90_000);
  const { origin, posts, denied } = await mountQuickGeneration(context);
  await page.setViewportSize({ width: 390, height: 820 });
  await page.emulateMedia({ colorScheme: "dark", reducedMotion: "no-preference" });
  await page.goto(origin + "/studio");
  const halftone = page.locator("[data-studio-halftone]");
  await expect(halftone).toHaveAttribute("aria-hidden", "true");
  await expect(halftone).toHaveCSS("pointer-events", "none");
  const light = halftone.locator(":scope > [data-studio-light]");
  await expect(light).toHaveCSS("mask-image", "none");
  await expect(light).not.toHaveCSS("animation-name", "none");
  await expect(light).toHaveCSS("animation-iteration-count", "1");
  await page.emulateMedia({ colorScheme: "dark", reducedMotion: "reduce" });
  await expect(light).toHaveCSS("animation-name", "none");
  await expect(light).toHaveCSS("transform", /^matrix/);
  const appearance = await light.evaluate(glow => ({
    dotMask: getComputedStyle(glow.nextElementSibling!).maskImage,
    hueBackdrop: getComputedStyle(glow).backgroundImage,
  }));
  expect(appearance.dotMask).toMatch(/radial-gradient\(circle/);
  expect(appearance.hueBackdrop).toMatch(/radial-gradient/);
  const panel = page.getByRole("region", { name: "Reference files", exact: true });
  const chooser = panel.getByLabel("Reference files", { exact: true });
  await expect(chooser).toBeEnabled();
  await panel.evaluate(element => {
    new MutationObserver(rows => {
      if (rows.some(row => [...row.addedNodes].some(node => node instanceof HTMLElement &&
        (node.matches("[data-studio-reference-accepted]") || node.querySelector("[data-studio-reference-accepted]"))))) {
        element.setAttribute("data-test-accepted-seen", "yes");
      }
    }).observe(element, { childList: true, subtree: true });
  });
  await chooser.setInputFiles({ name: "invalid.pdf", mimeType: "application/pdf", buffer: Buffer.from("not a reference") });
  await expect(panel.getByText(/invalid\.pdf/)).toBeVisible();
  await expect(panel).not.toHaveAttribute("data-test-accepted-seen", "yes");
  await chooser.setInputFiles({ name: "release-notes.txt", mimeType: "text/plain", buffer: Buffer.from("Private release notes.") });
  await expect(panel.getByText("release-notes.txt", { exact: true })).toBeVisible();
  await expect(panel).toHaveAttribute("data-test-accepted-seen", "yes");
  await expect(panel.locator("[data-studio-reference-accepted]")).toHaveCount(0);
  await page.getByRole("button", { name: "Titles & copy", exact: true }).click();
  await expect(halftone).toHaveCount(0);
  await page.getByRole("button", { name: "Brief", exact: true }).click();
  await expect(halftone).toHaveCount(1);
  await expect(panel.locator("[data-studio-reference-accepted]")).toHaveCount(0);
  expect(posts).toEqual([]);
  expect(denied).toEqual([]);
});

test("approved title copy shows a transient confirmation, and failed description copy does not", async ({ page, context }) => {
  test.setTimeout(90_000);
  const { origin, posts, denied } = await mountQuickGeneration(context);
  await context.grantPermissions(["clipboard-read", "clipboard-write"], { origin });
  await page.goto(origin + "/studio");
  const button = (name: string) => page.getByRole("button", { name, exact: true });
  await button("Model setup").click();
  await button("Check account access").click();
  await expect(page.getByText("Selectable in Studio", { exact: true })).toBeVisible();
  await button("Close settings").click();
  await button("Choose model").click();
  await button("GPT-OSS 20B").click();
  await page.getByRole("textbox", { name: "Public topic", exact: true }).fill("A musician finds an old tape.");
  await button("Send to Groq and generate").click();
  const title = page.getByLabel("Selected title", { exact: true });
  await expect(title).toBeVisible();
  const selectedTitle = await title.inputValue();
  const description = await page.getByLabel("Description", { exact: true }).inputValue();
  await button("Preview & review").click();
  await button("Review kit →").click();
  await button("Approve for export").click();
  const selection = page.getByRole("combobox", { name: "What to copy", exact: true });
  const toast = page.locator("[data-studio-copy-toast]");
  await selection.selectOption("title");
  await expect(toast).toHaveCount(0);
  await button("Copy title").click();
  await expect(toast).toHaveText("Copied title.");
  await expect(button("Copy title")).toBeFocused();
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(selectedTitle);
  await expect(toast).toHaveCount(0, { timeout: 7000 });

  await selection.selectOption("description");
  await button("Copy description").click();
  await expect(toast).toHaveText("Copied description.");
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(description);

  await page.evaluate(() => {
    Object.defineProperty(navigator.clipboard, "writeText", { configurable: true,
      value: async () => { throw new DOMException("Fictional clipboard refusal", "NotAllowedError"); } });
  });
  await button("Copy description").click();
  await expect(page.getByRole("textbox", { name: "Copy approved description manually", exact: true })).toBeVisible();
  await expect(toast).toHaveCount(0);
  expect(posts).toHaveLength(1);
  expect(denied).toEqual([]);
});
