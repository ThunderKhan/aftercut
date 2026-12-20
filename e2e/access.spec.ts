import { expect, test } from "@playwright/test";

// The production build keeps the local owner preview closed. No OAuth requests.
for (const viewport of [{ width: 320, height: 740 }, { width: 1440, height: 900 }]) {
  test(`guest access and account navigation at ${viewport.width}px`, async ({ page }) => {
    await page.setViewportSize(viewport);
    await page.emulateMedia({ reducedMotion: "reduce" });

    async function expectGuestAccess(scene: string, action: string) {
      const signUp = scene === "coast";
      const label = signUp ? "Sign up" : "Sign in";
      await expect(page.getByRole("button", { name: label + " with Google" })).toBeVisible();
      await expect(page.getByRole("button", { name: "Continue with Google", exact: true })).toHaveCount(0);
      await expect(page.getByRole("button", { name: label, exact: true })).toBeVisible();
      await expect(page.getByLabel("Email", { exact: true })).toHaveAttribute("type", "email");
      await expect(page.getByLabel("First name")).toHaveCount(signUp ? 1 : 0);
      await expect(page.getByLabel("Last name")).toHaveCount(signUp ? 1 : 0);
      const password = page.getByLabel("Password", { exact: true });
      if (signUp) await expect(password).toHaveAttribute("autocomplete", "new-password");
      else await expect(password).toHaveAttribute("autocomplete", "current-password");
      await expect(password).toHaveAttribute("type", "password");
      const show = page.getByRole("button", { name: "Show password" });
      await expect(show).toBeVisible();
      await show.press("Enter");
      await expect(password).toHaveAttribute("type", "text");
      await page.getByRole("button", { name: "Hide password" }).press("Enter");
      await expect(password).toHaveAttribute("type", "password");
      await expect(page.locator("form input[name]")).toHaveCount(0);
      await expect(page.getByRole("link", { name: action })).toHaveAttribute("href", "/studio");
      await expect(page.getByRole("link", { name: "Aftercut home" })).toHaveAttribute("href", "/");
      await expect(page.getByRole("link", { name: "Privacy" })).toHaveAttribute("href", "/docs#privacy");
      const image = page.locator("picture img");
      const source = `/access/${scene}${viewport.width === 320 ? "-wide" : ""}.webp`;
      await expect(image).toHaveJSProperty("currentSrc", new URL(source, page.url()).href);
      await expect.poll(() => image.evaluate(node => node instanceof HTMLImageElement && node.naturalWidth > 0))
        .toBe(true);
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(viewport.width);
    }

    await page.goto("/login");
    await expect(page.getByRole("heading", { name: "Sign in to Aftercut" })).toBeVisible();
    await expectGuestAccess("screening", "Continue as a guest");

    await page.getByRole("link", { name: "Sign up", exact: true }).press("Enter");
    await expect(page).toHaveURL(/\/signup$/);
    await expectGuestAccess("coast", "Start a guest draft");

    await page.getByRole("link", { name: "Log in", exact: true }).press("Enter");
    await expect(page).toHaveURL(/\/login$/);
    await page.getByRole("link", { name: "Continue as a guest", exact: true }).press("Enter");
    await expect(page).toHaveURL(/\/studio$/, { timeout: 15_000 });
    await expect(page.getByRole("heading", { name: "What are you releasing?", level: 1 })).toBeVisible();

    await page.goBack();
    await expect(page).toHaveURL(/\/login$/);
    await page.getByRole("link", { name: "Sign up", exact: true }).press("Enter");
    await page.getByRole("link", { name: "Start a guest draft", exact: true }).press("Enter");
    await expect(page).toHaveURL(/\/studio$/, { timeout: 15_000 });
    await expect(page.getByRole("heading", { name: "What are you releasing?", level: 1 })).toBeVisible();
  });
}

for (const signUp of [false, true]) {
  test(`inline validation on ${signUp ? "signup" : "login"}`, async ({ page }) => {
    await page.goto(signUp ? "/signup" : "/login");
    const email = page.getByLabel("Email", { exact: true });
    const password = page.getByLabel("Password", { exact: true });
    const first = page.getByLabel("First name", { exact: true });
    const last = page.getByLabel("Last name", { exact: true });
    const submit = page.getByRole("button", { name: signUp ? "Sign up" : "Sign in", exact: true });
    const requests: string[] = [];
    page.on("request", request => {
      if (request.method() === "POST") requests.push(request.url());
    });

    const form = email.locator("xpath=ancestor::form");
    await expect(form).toHaveJSProperty("noValidate", true);
    await expect(email).toHaveCSS("border-top-color", "rgb(143, 137, 130)");
    await email.fill("not-an-email");
    await expect(email).not.toHaveAttribute("aria-invalid", "true");
    await email.clear();
    await submit.click();
    await expect(signUp ? first : email).toBeFocused();
    await expect(email).toHaveAccessibleDescription("Enter your email address.");
    await expect(password).toHaveAccessibleDescription("Enter your password.");
    // A new guidance action must replace a field announcement already in the live region.
    await (signUp ? first : email).press("Enter");
    await expect(form.getByRole("status")).toHaveText(signUp ? "Enter your first name." : "Enter your email address.");
    await page.getByRole("button", { name: signUp ? "Sign up with Google" : "Sign in with Google", exact: true }).click();
    await expect(form.getByRole("status")).toHaveText("Continue as a guest to open Studio.");
    if (signUp) {
      await expect(first).toHaveAccessibleDescription("Enter your first name.");
      await expect(last).toHaveAccessibleDescription("Enter your last name.");
      await first.fill(" ");
      await expect(first).toHaveAttribute("aria-invalid", "true");
      await first.fill("Ari");
      await last.fill("Example");
      await expect(first).not.toHaveAttribute("aria-invalid", "true");
      await password.fill("short");
      await expect(password).toHaveAccessibleDescription("Use at least 8 characters.");
    }

    await email.fill("not-an-email");
    await expect(email).toHaveAccessibleDescription("Enter a valid email address.");
    await email.fill("ari@example.com");
    await expect(email).not.toHaveAttribute("aria-invalid", "true");
    await expect(email).not.toHaveAttribute("aria-describedby");
    await password.fill("example value");
    await expect(password).not.toHaveAttribute("aria-invalid", "true");
    await submit.click();
    const guidance = "No details were sent. You can continue as a guest.";
    await expect(form.locator("p").filter({ hasText: guidance })).toBeVisible();
    await expect(form.getByRole("status")).toHaveText(guidance);
    await expect(form.getByRole("alert")).toHaveCount(0);
    expect(requests).toEqual([]);
  });
}

for (const viewport of [
  { width: 1366, height: 768 },
  { width: 1280, height: 720 },
  { width: 976, height: 882 },
  { width: 780, height: 680 },
  { width: 768, height: 1024 },
]) {
  test(`sign-in fits at ${viewport.width}×${viewport.height}, including empty-field errors`, async ({ page }) => {
    await page.setViewportSize(viewport);
    await page.goto("/login");
    await page.evaluate(() => document.fonts.ready.then(() => undefined));
    const email = page.getByLabel("Email", { exact: true });
    const footer = page.getByRole("link", { name: "Privacy" });
    async function expectFit() {
      await expect.poll(() => page.evaluate(() => {
        const root = document.documentElement;
        return Math.max(root.scrollHeight - root.clientHeight, root.scrollWidth - root.clientWidth);
      })).toBeLessThanOrEqual(1);
      await expect(footer).toBeInViewport({ ratio: 1 });
    }
    await expectFit();
    await expect(email.locator("xpath=ancestor::form")).toHaveJSProperty("noValidate", true);
    await page.getByRole("button", { name: "Sign in", exact: true }).click();
    await expect(email).toBeFocused();
    await expect(page.getByText("Enter your password.", { exact: true })).toBeVisible();
    await expectFit();
  });
}

test("sign-in stays reachable in a short viewport", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 420 });
  await page.goto("/login");
  const submit = page.getByRole("button", { name: "Sign in", exact: true });
  await expect(submit.locator("xpath=ancestor::form")).toHaveJSProperty("noValidate", true);
  await submit.click();
  await expect(page.getByLabel("Email", { exact: true })).toBeFocused();
  const footer = page.getByRole("link", { name: "Privacy" });
  await footer.focus();
  await expect(footer).toBeInViewport({ ratio: 1 });
  expect(await page.evaluate(() => document.documentElement.scrollWidth))
    .toBeLessThanOrEqual(320);
});

test.describe("account switch cover", () => {
  test.beforeEach(async ({ page }) => {
    await page.addInitScript(() => {
      if (typeof document.startViewTransition === "function") {
        const start = document.startViewTransition.bind(document);
        document.startViewTransition = (...args) => {
          const root = document.documentElement;
          root.dataset.authCoverStarts = String(Number(root.dataset.authCoverStarts ?? 0) + 1);
          return start(...args);
        };
      }
      window.addEventListener("animationstart", event => {
        if (event.animationName !== "aftercut-auth-cover-rise" ||
            event.pseudoElement !== "::view-transition-new(root)") return;
        const cover = document.getAnimations().find(item =>
          item instanceof CSSAnimation && item.animationName === event.animationName);
        const endTime = Number(cover?.effect?.getComputedTiming().endTime);
        if (!cover || !Number.isFinite(endTime) || endTime <= 0) return;
        const root = document.documentElement;
        const outgoing = getComputedStyle(root, "::view-transition-old(root)");
        const oldVisible = outgoing.opacity === "1" && outgoing.transform === "none" &&
          outgoing.animationName === "none" && outgoing.zIndex === "0";
        cover.pause();
        cover.currentTime = 0;
        const incoming = getComputedStyle(root, "::view-transition-new(root)");
        const start = new DOMMatrixReadOnly(incoming.transform).m42;
        const newAbove = incoming.zIndex === "1" && incoming.opacity === "1";
        cover.currentTime = endTime / 4;
        const middle = new DOMMatrixReadOnly(getComputedStyle(root, "::view-transition-new(root)").transform).m42;
        const fit = location.pathname !== "/login" ||
          (root.scrollHeight <= root.clientHeight + 1 && root.scrollWidth <= root.clientWidth + 1);
        const covered = Math.abs(start - window.innerHeight) <= 1 && middle > 0 && middle < start &&
          oldVisible && newAbove && fit;
        root.dataset.authCoverTrace = (root.dataset.authCoverTrace ?? "") +
          `${location.pathname}:${covered ? "cover" : "unexpected"};`;
        cover.finish();
      });
    });
  });

  test("both account links raise the incoming page over the entire previous view", async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 720 });
    await page.emulateMedia({ reducedMotion: "no-preference" });
    await page.goto("/login");
    await expect(page.locator('main form:has(input[type="email"])')).toHaveJSProperty("noValidate", true);
    const root = page.locator("html");
    let trace = "";
    for (let i = 0; i < 2; i++) {
      await page.getByRole("link", { name: "Sign up", exact: true }).click();
      await expect(page).toHaveURL(/\/signup$/);
      trace += "/signup:cover;";
      await expect(root).toHaveAttribute("data-auth-cover-trace", trace);
      await page.getByRole("link", { name: "Log in", exact: true }).press("Enter");
      await expect(page).toHaveURL(/\/login$/);
      trace += "/login:cover;";
      await expect(root).toHaveAttribute("data-auth-cover-trace", trace);
    }
    await page.goBack();
    await expect(page).toHaveURL(/\/signup$/);
    await expect(page.getByRole("heading", { name: "Create an account" })).toBeVisible();
    await expect(root).toHaveAttribute("data-auth-cover-trace", trace);
    await expect(root).toHaveAttribute("data-auth-cover-starts", "4");
    await page.reload();
    await expect(page.getByRole("heading", { name: "Create an account" })).toBeVisible();
    await expect(root).not.toHaveAttribute("data-auth-cover-starts", /./);
  });

  for (const fallback of ["reduced motion", "unsupported browser", "populated fields"] as const) {
    test(`switch links navigate without snapshots for ${fallback}`, async ({ page }) => {
      await page.emulateMedia({ reducedMotion: fallback === "reduced motion" ? "reduce" : "no-preference" });
      if (fallback === "unsupported browser") {
        await page.addInitScript(() => { Object.defineProperty(document, "startViewTransition", { value: undefined }); });
      }
      await page.goto("/login");
      await expect(page.locator('main form:has(input[type="email"])')).toHaveJSProperty("noValidate", true);
      if (fallback === "populated fields") {
        await page.getByLabel("Email", { exact: true }).fill("ari@example.com");
      }
      await page.getByRole("link", { name: "Sign up", exact: true }).press("Enter");
      await expect(page).toHaveURL(/\/signup$/);
      await expect(page.getByRole("heading", { name: "Create an account" })).toBeVisible();
      await expect(page.locator("html")).not.toHaveAttribute("data-auth-cover-starts", /./);
      if (fallback === "populated fields") {
        await expect(page.getByLabel("Email", { exact: true })).toHaveValue("");
      }
    });
  }
});

test("opening the sign-up link in a new tab keeps the original page", async ({ page, context }) => {
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.goto("/login");
  await expect(page.locator('main form:has(input[type="email"])')).toHaveJSProperty("noValidate", true);
  const popup = context.waitForEvent("page");
  await page.getByRole("link", { name: "Sign up", exact: true }).click({ modifiers: ["ControlOrMeta"] });
  const signup = await popup;
  await expect(signup).toHaveURL(/\/signup$/);
  await expect(signup.getByRole("heading", { name: "Create an account" })).toBeVisible();
  await expect(page).toHaveURL(/\/login$/);
});

// Run only against the explicitly configured, disposable dev fixture on port
// 3002. The browser intercepts the POST before it can reach any OAuth service.
const googleFixtures = [
  ["restricted", "AFTERCUT_E2E_RESTRICTED_GOOGLE", "Use an approved Google account to sign in or create an account."],
  ["public", "AFTERCUT_E2E_PUBLIC_GOOGLE", "Use your Google account to sign in or create an account."],
] as const;
for (const [mode, flag, description] of googleFixtures) {
  if (process.env[flag] !== "1") continue;
  for (const viewport of [{ width: 320, height: 740 }, { width: 1440, height: 900 }]) {
    test(`${mode} Google access on both pages at ${viewport.width}px`, async ({ page }, testInfo) => {
      test.setTimeout(240_000); // A cold dev fixture compiles each visited route.
      const origin = "http://localhost:3002";
      const blockedOrigins: string[] = [];
      const posts: { path: string; body: string; origin: string | undefined }[] = [];
      await page.setViewportSize(viewport);
      await page.emulateMedia({ reducedMotion: "reduce" });
      await page.route("**/*", async route => {
        const request = route.request();
        const url = new URL(request.url());
        if (url.origin !== origin) {
          blockedOrigins.push(url.origin);
          await route.abort();
        } else if (request.method() === "POST") {
          posts.push({ path: url.pathname, body: request.postData() ?? "", origin: request.headers().origin });
          await route.fulfill({
            status: 303,
            headers: { Location: origin + "/login?result=sign-in-failed" },
          });
        } else {
          await route.continue();
        }
      });
      if (mode === "public") {
        await page.goto(origin, { waitUntil: "domcontentloaded" });
        if (viewport.width === 320 && testInfo.project.use.javaScriptEnabled !== false) {
          await page.addStyleTag({ content: "html { font-size: 200% !important; }" });
        }
        const banner = page.getByRole("banner");
        const signup = banner.getByRole("link", { name: "Sign up", exact: true });
        await expect(signup).toBeInViewport();
        await expect(banner.getByRole("link", { name: "Open Studio", exact: true })).toBeInViewport();
        await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth))
          .toBeLessThanOrEqual(viewport.width);
        await signup.press("Enter");
        await expect(page).toHaveURL(origin + "/signup");
      }
      const entries = [["/login", "Continue as a guest"], ["/signup", "Start a guest draft"]] as const;
      for (const [path, guest] of entries) {
        await page.goto(origin + path);
        await expect(page.getByRole("link", { name: guest, exact: true })).toHaveAttribute("href", "/studio");
        const button = page.getByRole("button", { name: "Continue with Google", exact: true });
        await expect(button).toBeVisible();
        await expect(button).toHaveAccessibleDescription(description);
        const form = button.locator("xpath=ancestor::form");
        await expect(form).toHaveAttribute("method", "post");
        await expect(form).toHaveAttribute("action", "/auth/google");
        await expect(page.locator("main form")).toHaveCount(1);
        await expect(page.locator("main form input")).toHaveCount(0);
        expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(viewport.width);
        expect(posts).toEqual([]);
        await button.press("Enter");
        await expect(page).toHaveURL(origin + "/login?result=sign-in-failed");
        await expect(page.getByRole("status")).toHaveText("We couldn’t sign you in. Try again or continue as a guest.");
        expect(posts).toEqual([{ path: "/auth/google", body: "", origin }]);
        posts.length = 0;
      }
      await page.getByRole("link", { name: "Continue as a guest", exact: true }).click();
      await expect(page).toHaveURL(origin + "/studio");
      expect(posts).toEqual([]);
      expect(blockedOrigins).toEqual([]);
    });
  }
}
