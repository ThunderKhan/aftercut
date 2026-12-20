import { defineConfig } from "@playwright/test";

const baseURL = "http://127.0.0.1:3100";
const executablePath = process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH;

// Keep local and hosted browser workloads consistent. Set AFTERCUT_FULL_WEBGL=1
// to also exercise the ordinary functional suite with WebGL enabled.
const fullGraphics = process.env.AFTERCUT_FULL_WEBGL === "1";
const visual = /(?:studio-(?:brief-(?:effects|grid)|backdrop-preference|micro-feedback)|landing-[^/]+|shell)\.spec\.ts$/;

export default defineConfig({
  testDir: "e2e",
  forbidOnly: !!process.env.CI,
  retries: 0,
  workers: 2,
  reporter: "list",
  timeout: 60_000,
  expect: { timeout: 10_000 },
  projects: [
    { name: "visual", testMatch: visual, timeout: 120_000 },
    { name: "functional", testIgnore: visual, use: {
      launchOptions: { ...(executablePath ? { executablePath } : {}), args: fullGraphics ? [] : ["--disable-webgl"] },
    } },
  ],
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
