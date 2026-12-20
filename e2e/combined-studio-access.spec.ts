import { expect, test } from "@playwright/test";

test.skip(process.env.AFTERCUT_E2E_COMBINED !== "1", "Requires a dedicated local combined preview");
const fixturePassword = ["synthetic", "offline", "fixture"].join("-");

test("the legacy signup form submits its four fields beside Google", async ({ page }) => {
  await page.route("**/auth/studio-password", route => route.fulfill({
    status: 303, headers: { location: "/login?result=studio-email-requested" },
  }));
  await page.goto("/signup");
  const google = page.getByRole("button", { name: "Sign up with Google" });
  await expect(google).toBeVisible();
  await expect(google.locator("xpath=..")).toHaveAttribute("action", "/auth/google");
  await expect(page.getByRole("link", { name: "Start a guest draft" })).toBeVisible();
  await expect(page.locator('form[action="/auth/studio-password"]')).toHaveJSProperty("noValidate", true);
  await page.getByLabel("First name").fill("Sam");
  await page.getByLabel("Last name").fill("Example");
  await page.getByLabel("Email", { exact: true }).fill("test@example.invalid");
  const passwordField = page.getByLabel("Password", { exact: true });
  await passwordField.fill("x".repeat(73));
  await expect(passwordField).toHaveValue("x".repeat(73));
  await page.getByRole("button", { name: "Sign up", exact: true }).click();
  await expect(page.getByText("Use a shorter password.")).toBeVisible();
  await expect(page).toHaveURL(/\/signup$/);
  await passwordField.fill(fixturePassword);
  const request = page.waitForRequest(r => r.url().endsWith("/auth/studio-password") && r.method() === "POST");
  await page.getByRole("button", { name: "Sign up", exact: true }).click();
  expect(Object.fromEntries(new URLSearchParams((await request).postData() ?? ""))).toEqual({
    mode: "signup", firstName: "Sam", lastName: "Example", email: "test@example.invalid", password: fixturePassword,
  });
  await expect(page.getByText(/Open the link in this browser/)).toBeVisible();
});

test("the legacy form fits on a 320px phone at 200% text size", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 720 });
  await page.goto("/signup");
  await page.addStyleTag({ content: "html{font-size:200% !important}" });
  for (const name of ["First name", "Last name", "Email", "Password"]) {
    await expect(page.getByLabel(name, { exact: true })).toBeVisible();
  }
  await expect(page.getByRole("button", { name: "Sign up with Google" })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});

test.describe("native login", () => {
  test.use({ javaScriptEnabled: false });
  test("sign-in uses the same form without JavaScript and sends no signup fields", async ({ page }) => {
    await page.route("**/auth/studio-password", route => route.fulfill({
      status: 303, headers: { location: "/login?result=sign-in-failed" },
    }));
    await page.goto("/login");
    await expect(page.getByRole("button", { name: "Sign in with Google" })).toBeVisible();
    await page.getByLabel("Email", { exact: true }).fill("test@example.invalid");
    await page.getByLabel("Password", { exact: true }).fill(fixturePassword);
    const request = page.waitForRequest(r => r.url().endsWith("/auth/studio-password") && r.method() === "POST");
    await page.getByRole("button", { name: "Sign in", exact: true }).click();
    expect(Object.fromEntries(new URLSearchParams((await request).postData() ?? ""))).toEqual({
      mode: "login", email: "test@example.invalid", password: fixturePassword,
    });
    await expect(page.getByText(/We couldn’t sign you in/)).toBeVisible();
  });
});
