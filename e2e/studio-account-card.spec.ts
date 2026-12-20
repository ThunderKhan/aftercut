import { expect, test } from "@playwright/test";

const avatarUrl = "https://lh3.googleusercontent.com/a/FictionalAvatar=s32-c";
const brokenAvatar = "https://lh3.googleusercontent.com/a/FictionalMissing=s32-c";
const disallowedAvatar = "https://lh3.googleusercontent.com.invalid/a/FictionalAvatar";

test("verified Studio account card resolves once for both layouts and keeps profile behind the draft guard", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  let account = { name: "Rae Liu", avatarUrl };
  let checks = 0;
  const requests: string[] = [];
  await page.route("**/auth/session-status", route => {
    checks += 1;
    return route.fulfill({ json: { signedIn: true, access: "studio", account } });
  });
  await page.route("https://**/*", async route => {
    const request = route.request();
    requests.push(request.url());
    if (request.url() !== avatarUrl) return route.abort();
    const headers = await request.allHeaders();
    expect(headers.referer).toBeUndefined();
    expect(headers.cookie).toBeUndefined();
    return route.fulfill({
      contentType: "image/svg+xml",
      headers: { "access-control-allow-origin": "*" },
      body: '<svg xmlns="http://www.w3.org/2000/svg" width="32" height="32"><circle cx="16" cy="16" r="16" fill="orange"/></svg>',
    });
  });
  await page.goto("/studio");
  const nav = page.getByRole("navigation", { name: "Workspace", exact: true });
  const card = nav.getByRole("button", { name: "Rae Liu menu", exact: true });
  const portrait = card.locator('img[alt=""]');
  await expect(card).toBeVisible();
  await expect(card.getByText("Signed in", { exact: true })).toHaveCount(0);
  await expect(portrait).toHaveAttribute("src", avatarUrl);
  await expect(portrait).toHaveAttribute("referrerpolicy", "no-referrer");
  await expect.poll(() => portrait.evaluate((image: HTMLImageElement) => image.naturalWidth)).toBe(32);
  const expectNameCentered = async () => {
    const name = (await card.getByText("Rae Liu", { exact: true }).boundingBox())!;
    const photo = (await portrait.boundingBox())!;
    expect(Math.abs(name.y + name.height / 2 - photo.y - photo.height / 2)).toBeLessThan(1.5);
  };
  await expectNameCentered();
  expect(checks).toBe(1);
  // Resizing exposes the other instance without starting a new sign-in check.
  await page.setViewportSize({ width: 390, height: 844 });
  await page.locator("summary").filter({ hasText: /^Workspace$/ }).click();
  await expect(card).toBeVisible();
  await expectNameCentered();
  expect(checks).toBe(1);
  await page.setViewportSize({ width: 1440, height: 900 });

  const brief = page.getByRole("textbox", { name: "Release prompt", exact: true });
  await brief.fill("Unsaved release brief");
  await card.click();
  const profile = nav.getByRole("link", { name: "Profile", exact: true });
  await expect(profile).toHaveAttribute("href", "/settings?section=account");
  await expect(profile).not.toHaveAttribute("target", "_blank");
  await profile.click();
  const guard = page.getByRole("dialog");
  await expect(guard).toBeVisible();
  await guard.getByRole("button", { name: "Keep editing", exact: true }).click();
  await expect(card).toBeFocused();
  await expect(brief).toHaveValue("Unsaved release brief");

  account = { name: "Rae Chen", avatarUrl: brokenAvatar };
  await page.evaluate(() => window.dispatchEvent(new Event("aftercut:studio-account-updated")));
  const updated = nav.getByRole("button", { name: "Rae Chen menu", exact: true });
  await expect(updated).toBeVisible();
  await expect(updated.locator("svg")).toBeVisible();
  expect(requests).toContain(brokenAvatar);

  account = { name: "Rae Navarro", avatarUrl: disallowedAvatar };
  await page.evaluate(() => window.dispatchEvent(new Event("aftercut:studio-account-updated")));
  const finalCard = nav.getByRole("button", { name: "Rae Navarro menu", exact: true });
  await expect(finalCard.locator("svg")).toBeVisible();
  await expect(finalCard.locator("img")).toHaveCount(0);
  expect(requests).not.toContain(disallowedAvatar);
});
