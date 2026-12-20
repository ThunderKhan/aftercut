import { defineConfig } from "@playwright/test";

const baseURL = "http://127.0.0.1:3100";
const executablePath = process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH;

// Exercise the real software renderer in visual tests. Functional tests run
// against the supported non-WebGL fallback on CPU-only GitHub runners.
const visual = /(?:studio-(?:brief-(?:effects|grid)|backdrop-preference|micro-feedback)|landing-[^/]+|shell)\.spec\.ts$/;

export default defineConfig({
  testDir: "e2e",
  forbidOnly: !!process.env.CI,
  retries: 0,
  ...(process.env.CI ? {
    reporter: "list" as const,
    timeout: 60_000,
    expect: { timeout: 10_000 },
    projects: [
      { name: "visual", testMatch: visual, timeout: 120_000 },
      { name: "functional", testIgnore: visual, use: {
        launchOptions: { ...(executablePath ? { executablePath } : {}), args: ["--disable-webgl"] },
      } },
    ],
  } : {}),
  use: {
    baseURL,
    launchOptions: executablePath ? { executablePath } : {},
    screenshot: "only-on-failure",
  },
  webServer: {
    command: "npm run start -- --hostname 127.0.0.1 --port 3100",
    url: baseURL,
    reuseExistingServer: false,
  },
});
