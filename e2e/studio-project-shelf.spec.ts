import { expect, test } from "@playwright/test";

test("an empty browser project shelf has one create action and can refresh for drafts from another tab", async ({ page, context }) => {
  await page.goto("/studio/projects");
  const shelf = page.getByRole("region", { name: "Your projects", exact: true });
  const listHeading = shelf.getByRole("heading", { name: "Your projects", exact: true });
  const refresh = shelf.getByRole("button", { name: "Refresh list", exact: true });

  await expect(shelf.getByRole("heading", { name: "No local drafts yet.", exact: true })).toBeVisible();
  await expect(page.getByRole("main").locator('a[href="/studio"]')).toHaveCount(1);
  await expect(page.getByRole("link", { name: "New draft", exact: true })).toHaveAttribute("href", "/studio");
  await expect(refresh).toBeVisible();

  const otherTab = await context.newPage();
  const topic = "Release from the other tab";
  await otherTab.goto("/studio");
  await otherTab.getByRole("textbox", { name: "Release topic", exact: true }).fill(topic);
  await otherTab.getByRole("button", { name: "Write it myself", exact: true }).click();
  await expect(otherTab.getByRole("heading", { name: topic, level: 1 })).toBeVisible();
  await otherTab.close();

  await refresh.press("Enter");
  await expect(listHeading).toBeFocused();
  await expect(shelf.getByRole("link", { name: topic, exact: true })).toBeVisible();
  await expect(shelf.getByRole("status")).toHaveText("Project list refreshed.");
});
