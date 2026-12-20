import { expect, test } from "@playwright/test";
import { chooseQuickFixtureModel, mountQuickGeneration } from "./quick-generation-fixture";

test("all five Spectrum titles can be applied directly and reach both preview widths", async ({ page, context }) => {
  test.setTimeout(120_000);
  const { fixture, origin, posts, denied } = await mountQuickGeneration(context);
  await page.setViewportSize({ width: 390, height: 850 });
  await page.goto(origin + "/studio");
  const button = (name: string) => page.getByRole("button", { name, exact: true });
  await page.getByRole("textbox", { name: "Release prompt", exact: true }).fill("A fictional film about a quiet night.");
  await chooseQuickFixtureModel(page);
  await page.getByRole("textbox", { name: "Public topic", exact: true }).fill("A fictional film about a quiet night.");
  expect(posts).toHaveLength(0);
  await button("Send to Groq and generate").click();
  const review = page.getByRole("region", { name: "Edit and approve this release" }).getByRole("button", { name: "Review & export", exact: true });
  await expect(review).toBeEnabled();
  expect(posts).toHaveLength(1);

  const audition = page.getByRole("region", { name: "Title audition", exact: true });
  await audition.getByText("All 5 titles", { exact: true }).click();
  const all = audition.getByRole("list", { name: "Choose from all titles", exact: true });
  await expect(all.getByRole("button")).toHaveCount(5);
  const compareA = audition.getByRole("combobox", { name: "Compare title A", exact: true });
  const compareB = audition.getByRole("combobox", { name: "Compare title B", exact: true });
  const pair = [await compareA.inputValue(), await compareB.inputValue()];
  const description = page.getByLabel("Description", { exact: true });
  const originalDescription = await description.inputValue();
  const preview = page.getByRole("region", { name: "YouTube preview", exact: true });

  for (const { strategy, text } of fixture.kit.titles) {
    const choice = all.getByRole("button", { name: new RegExp("^" + strategy + "\\b", "i") });
    await choice.press("Enter");
    await expect(choice).toBeFocused();
    await expect(choice).toHaveAttribute("aria-pressed", "true");
    await expect(all.getByRole("button", { pressed: true })).toHaveCount(1);
    await expect(compareA).toHaveValue(pair[0]!);
    await expect(compareB).toHaveValue(pair[1]!);
    await expect(page.getByLabel("Selected title", { exact: true })).toHaveValue(text);

    await review.click();
    for (const width of ["Desktop", "Phone"]) {
      await preview.getByRole("radio", { name: width, exact: true }).check();
      await expect(preview.getByRole("radio", { name: width, exact: true })).toBeChecked();
      await expect(preview.getByText(text, { exact: true })).toBeVisible();
      await expect(preview.getByText("Approximate layout. Clipping here doesn’t change your export.", { exact: true })).toBeVisible();
      await expect(preview.getByRole("img")).toHaveCount(0);
    }
    await preview.getByRole("checkbox", { name: "Show full text", exact: true }).check();
    await expect(preview.getByText(originalDescription, { exact: true })).toBeVisible();
    await expect(button("Download TXT")).toHaveCount(0);
    const approve = button("Approve for export");
    expect((await preview.boundingBox())!.y).toBeLessThan((await approve.boundingBox())!.y);
    const exact = page.locator("details").filter({ has: page.getByText("Exact export fields", { exact: true }) });
    await expect(exact).toHaveJSProperty("open", false);
    await exact.locator("summary").press("Enter");
    await expect(exact.getByText("YouTube tags", { exact: true })).toBeVisible();
    await exact.locator("summary").press("Enter");
    await approve.click();
    const approvedPreview = page.getByRole("region", { name: "Release Passport", exact: true })
      .getByRole("region", { name: "YouTube preview", exact: true });
    await expect(approvedPreview.getByText(text, { exact: true })).toBeVisible();
    await page.getByRole("list", { name: "Release progress" }).getByRole("button", { name: "Titles & copy", exact: true }).click();
  }
  expect(posts).toHaveLength(1);
  expect(denied).toEqual([]);
});
