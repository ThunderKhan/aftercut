import { expect, test, type Locator } from "@playwright/test";

const dark = {
  color: "rgb(0, 0, 0)",
  size: "20px 20px, 20px 20px, 20px 20px",
  position: "0px 0px",
  image: "linear-gradient(90deg, rgba(255, 255, 255, 0.06) 1px, rgba(0, 0, 0, 0) 1px), linear-gradient(rgba(255, 255, 255, 0.06) 1px, rgba(0, 0, 0, 0) 1px), radial-gradient(circle, rgba(255, 255, 255, 0.6) 1px, rgba(0, 0, 0, 0) 1px)",
};
const light = {
  color: "rgb(255, 255, 255)",
  size: "40px 40px, 40px 40px, 100% 100%",
  position: "0px 0px",
  image: "linear-gradient(90deg, rgba(71, 85, 105, 0.15) 1px, rgba(0, 0, 0, 0) 1px), linear-gradient(rgba(71, 85, 105, 0.15) 1px, rgba(0, 0, 0, 0) 1px), radial-gradient(circle at 50% 60%, rgba(236, 72, 153, 0.15) 0%, rgba(168, 85, 247, 0.05) 40%, rgba(0, 0, 0, 0) 70%)",
};

async function rules(grid: Locator) {
  return grid.evaluate(node => {
    const marks = node.querySelector("[data-studio-grid-marks]")!;
    const cs = getComputedStyle(marks);
    return { color: getComputedStyle(node).backgroundColor, size: cs.backgroundSize, position: [...new Set(cs.backgroundPosition.replaceAll("0% 0%", "0px 0px").split(", "))].join(", "),
      image: cs.backgroundImage.replaceAll("transparent", "rgba(0, 0, 0, 0)").replaceAll("to bottom, ", "").replaceAll("to right, ", "90deg, ") };
  });
}

test("Brief uses the exact grid for both system themes without a glow or input changes", async ({ page }) => {
  await page.setViewportSize({ width: 1123, height: 702 });
  await page.addInitScript(() => {
    const native = WebGL2RenderingContext.prototype.getExtension;
    Object.defineProperty(WebGL2RenderingContext.prototype, "getExtension", {
      value(this: WebGL2RenderingContext, name: string) {
        if (name === "WEBGL_lose_context" && this.canvas instanceof HTMLCanvasElement &&
            this.canvas.closest("[data-studio-exact-pewter]")) {
          document.documentElement.dataset.backdropForceLoss = "true";
        }
        return Reflect.apply(native, this, [name]);
      },
    });
  });
  await page.emulateMedia({ colorScheme: "dark" });
  await page.goto("/studio");
  const grid = page.locator("[data-studio-brief-grid]");
  await expect(grid).toHaveAttribute("aria-hidden", "true");
  await expect(grid).toHaveCSS("pointer-events", "none");
  await expect(grid).toHaveCSS("animation-name", "none");
  expect(await rules(grid)).toEqual(dark);
  await expect(page.locator("[data-studio-halftone]")).toHaveCount(0);

  await page.emulateMedia({ colorScheme: "light" });
  await expect.poll(() => rules(grid)).toEqual(light);
  const input = page.getByRole("textbox", { name: "Release prompt", exact: true });
  await input.fill("A film set in the hills.");
  await expect(input).toHaveValue("A film set in the hills.");
  const backdrop = await grid.elementHandle();
  for (const stage of ["Titles & copy", "Review & export", "Brief"]) {
    await page.getByRole("list", { name: "Release progress" }).getByRole("button", { name: stage, exact: true }).click();
    await expect(grid).toHaveCount(1);
    expect(await grid.evaluate((node, initial) => node === initial, backdrop)).toBe(true);
    await expect.poll(() => rules(grid)).toEqual(light);
  }
  await expect(page.locator("html")).not.toHaveAttribute("data-backdrop-force-loss", "true");
  await expect(input).toHaveValue("A film set in the hills.");
  await page.emulateMedia({ forcedColors: "active" });
  await expect(grid).toBeHidden();
  await expect(input).toBeEditable();
});

test("the regular grid honors the selected theme and never shows the retired preview", async ({ page, request }) => {
  await page.setViewportSize({ width: 320, height: 830 });
  await page.emulateMedia({ colorScheme: "light", reducedMotion: "reduce" });
  await page.addInitScript(() => localStorage.setItem("aftercut.studio.appearance.v1", "dark"));
  await page.goto("/studio");
  const grid = page.locator("[data-studio-brief-grid]");
  const composer = page.getByRole("region", { name: "Release brief", exact: true });
  await expect.poll(() => rules(grid)).toEqual(dark);
  await page.evaluate(() => document.fonts.ready.then(() => true));
  const regular = await composer.boundingBox();
  await page.goto("/studio?brief-crew=1");
  await expect.poll(() => rules(grid)).toEqual(dark);
  await expect(page.locator("[data-brief-crew-art], [data-studio-halftone]")).toHaveCount(0);
  await page.evaluate(() => document.fonts.ready.then(() => true));
  expect(await composer.boundingBox()).toEqual(regular);
  expect((await request.get("/studio-art/film-crew.png")).status()).toBe(404);
  await page.addStyleTag({ content: "html { font-size: 200% !important; }" });
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
  await expect(page.getByRole("textbox", { name: "Release prompt", exact: true })).toBeEditable();
  for (const path of ["/studio/projects", "/settings", "/"]) {
    await page.goto(path);
    await expect(grid).toHaveCount(0);
  }
});
