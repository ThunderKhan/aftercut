import { expect, test } from "@playwright/test";

test("the account Profile link stays in this tab and protects an unsaved brief", async ({ page, context }) => {
  await page.setViewportSize({ width: 1440, height: 850 });
  let signedIn = false;
  await page.route("**/auth/session-status", route => route.fulfill({ json: { signedIn } }));
  await page.route("**/api/profile", route => route.fulfill({ status: 401, json: {} }));
  await page.goto("/studio");
  const navigation = page.getByRole("navigation", { name: "Workspace", exact: true });
  const guest = navigation.getByRole("button", { name: "Guest Studio menu" });
  const profile = navigation.getByRole("link", { name: "Profile", exact: true });

  await guest.click();
  await expect(navigation.getByRole("link", { name: /^Sign in/ })).toBeVisible();
  await expect(profile).toHaveCount(0);
  await guest.press("Escape");
  signedIn = true;

  await page.getByRole("textbox", { name: "Release prompt" }).fill("Preserve this unsaved release on cancel.");
  await guest.click();
  const account = navigation.getByRole("button", { name: "Aftercut account menu" });
  await expect(profile).toHaveAttribute("href", "/profile");
  await expect(profile).not.toHaveAttribute("target", "_blank");
  await profile.click();
  const guard = page.getByRole("dialog", { name: "Leave without saving?" });
  await guard.getByRole("button", { name: "Keep editing", exact: true }).click();
  await expect(account).toBeFocused();
  await expect(page.getByRole("textbox", { name: "Release prompt" })).toHaveValue("Preserve this unsaved release on cancel.");

  await account.click();
  await profile.click();
  await guard.getByRole("button", { name: "Discard and leave", exact: true }).click();
  await expect(page).toHaveURL(/\/profile$/);
  await expect(page.getByRole("heading", { name: "Your profile", exact: true })).toBeVisible();
  await expect(page.getByText("Photo editing isn’t available yet.", { exact: true })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Display name", exact: true })).toBeVisible();
  await expect(page.getByRole("link", { name: "Back to Studio", exact: true })).toHaveAttribute("href", "/studio");
  expect(context.pages()).toHaveLength(1);
});
