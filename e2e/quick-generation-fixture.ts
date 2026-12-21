import { readFile } from "node:fs/promises";
import { expect, type BrowserContext, type Page } from "@playwright/test";
import { build } from "vite";
import { compile } from "tailwindcss";
import type { ReleaseResult } from "@/services/release-contract";

const origin = "https://aftercut-device-copy.invalid";
const profileRevision = "c".repeat(64);
const accountStamp = "b".repeat(32);
const grant = { provider: "groq", model: "openai/gpt-oss-20b" };

// Exercise the real Studio components with synthetic responses on an isolated
// origin. Every request that is not a fixture route is denied.
type ReceiptMetrics = Pick<Extract<ReleaseResult, { ok: true }>["generation"], "latencyMs" | "usage">;

export async function mountQuickGeneration(context: BrowserContext, receiptMetrics?: ReceiptMetrics,
  { account = "owner", ordinary = false }: { account?: "owner" | "guest"; ordinary?: boolean } = {}) {
  const root = process.cwd();
  const fixture = JSON.parse(await readFile(root + "/tests/fixtures/release-result.v1.json", "utf-8")) as Extract<ReleaseResult, { ok: true }>;
  const fixtureRoot = root + "/.device-copy-test/";
  const entry = fixtureRoot + "entry.tsx";
  const mock = new Map([
    ["next/link", `export default function Link({href, prefetch, onNavigate, ...props}) { return <a href={href} {...props} />; }`],
    ["next/image", `export default function Image({unoptimized, priority, fill, src, ...props}) { return <img src={typeof src === 'string' ? src : src.src} {...props} />; }`],
    ["next/dynamic", `import { Suspense, createElement, lazy } from "react";
      export default function dynamic(loader) {
        const Loaded = lazy(async () => {
          const module = await loader();
          return { default: module.default ?? module };
        });
        return props => createElement(Suspense, { fallback: null }, createElement(Loaded, props));
      }`],
    ["next/navigation", `const router = {push(href) { location.href = href; }};
      export function useRouter() { return router; }
      export function usePathname() { return location.pathname; }
      export function useSearchParams() { return new URLSearchParams(location.search); }`],
  ]);
  const built = await build({
    root, configFile: false, publicDir: false, logLevel: "error",
    resolve: { alias: { "@": root + "/src" } },
    oxc: { jsx: { runtime: "automatic" } },
    css: { postcss: { plugins: [] } },
    plugins: [{
      name: "isolated-device-copy-fixture", enforce: "pre",
      resolveId(source) {
        if (source === "device-copy-fixture") return entry;
        if (mock.has(source)) return fixtureRoot + source.slice(5) + ".tsx";
      },
      load(id) {
        if (id === entry) return `
          import { createRoot } from 'react-dom/client';
          import '@/app/globals.css';
          import '@/app/studio/new/studio-entry.css';
          import '@/app/studio/guest-studio.css';
          import StudioLayout from '@/app/studio/layout';
          import { GuestProjectCreate } from '@/browser/guest-project-create';
          import { GuestProjectView } from '@/browser/guest-project-view';
          import { OrdinaryProviderKeys } from '@/app/settings/ordinary-provider-keys';
          import { AppearanceSettings } from '@/app/settings/appearance-settings';
          const draft = location.pathname.match(/^\\/studio\\/project\\/([a-f0-9-]+)$/i);
          createRoot(document.getElementById('fixture')).render(<StudioLayout>
            {location.pathname === "/settings" ? (${ordinary} ? <OrdinaryProviderKeys /> : <AppearanceSettings />) :
              draft ? <GuestProjectView id={draft[1]} initialStage="copy" /> : <GuestProjectCreate mayCheckAccess={true} ordinaryByok={${ordinary}} />}
          </StudioLayout>);
        `;
        if (id.startsWith(fixtureRoot)) return mock.get("next/" + id.slice(fixtureRoot.length, -4));
      },
    }],
    build: { write: false, minify: false, chunkSizeWarningLimit: 6000,
      rolldownOptions: { input: "device-copy-fixture", output: { entryFileNames: "fixture.js" } } },
  });
  if (!("output" in built)) throw new Error("Expected a single fixture bundle");
  const emitted = new Map(built.output.map(row => ["/" + row.fileName, row.type === "chunk" ? row.code : row.source]));
  // The standalone Vite fixture has no Next/Tailwind plugin. Use the pinned
  // reset and generated visually-hidden utility so geometry matches Studio.
  const preflight = await readFile(root + "/node_modules/tailwindcss/preflight.css", "utf-8");
  const utilities = (await compile("@tailwind utilities;")).build(["sr-only"]);
  const css = [...emitted.keys()].filter(name => name.endsWith(".css")).map(name => '<link rel="stylesheet" href="' + name + '">').join("");
  const html = '<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">' +
    "<style>@layer base{" + preflight + "}" + utilities + "</style>" + css + '<body><div id="fixture"></div><script type="module" src="/fixture.js"></script></body></html>';

  const posts: unknown[] = [];
  const checks: string[] = [];
  const denied: string[] = [];
  const readyPayloads: unknown[] = [];
  await context.route("**/*", async route => {
    const request = route.request();
    const url = new URL(request.url());
    const method = request.method();
    if (url.origin === origin) {
      if (url.pathname === "/auth/session-status" && method === "GET") return route.fulfill({
        json: { signedIn: account === "owner", ...(ordinary && account === "owner" ? { access: "studio" } : {}) },
      });
      if (method === "GET" && (url.pathname === "/settings" || /^\/studio(?:\/project\/[a-f0-9-]+)?$/u.test(url.pathname))) return route.fulfill({ contentType: "text/html", body: html });
      if (ordinary && url.pathname === "/api/studio/provider-keys" && method === "GET") {
        checks.push(url.pathname);
        return route.fulfill({ json: {
          schemaVersion: 1, ok: true, accountStamp, availableProviders: ["groq"],
          credentials: [{ provider: "groq", status: "stored-not-verified", version: 1 }],
        } });
      }
      if (ordinary && url.pathname === "/api/studio/provider-ready" && method === "POST") {
        checks.push(url.pathname);
        readyPayloads.push(request.postDataJSON());
        return route.fulfill({ json: { schemaVersion: 1, ok: true, revision: profileRevision, version: 1, selection: grant } });
      }
      if (ordinary && url.pathname === "/api/studio/provider-generate" && method === "POST") {
        posts.push(request.postDataJSON());
        return route.fulfill({ json: { ...fixture, generation: { ...fixture.generation, ...grant, ...receiptMetrics } } });
      }
      if (url.pathname === "/api/generate/models" && method === "POST") return route.fulfill({ json: {
        schemaVersion: 1, state: "listed", candidates: [],
      } });
      if (url.pathname === "/api/credentials" && method === "GET") return route.fulfill({ json: {
        schemaVersion: 1, ok: true, configured: true, availableProviders: ["groq"], accountStamp,
        credentials: [{ provider: "groq", status: "configured", version: 1, fingerprint: "1".repeat(16), updatedAt: "2026-06-01T12:00:00Z" }],
        versions: { groq: 1 },
      } });
      if (url.pathname === "/api/generate" && method === "GET") {
        checks.push(url.pathname);
        return route.fulfill({ json: { schemaVersion: 2, state: "ready", selections: [grant], profileRevision } });
      }
      if (url.pathname === "/api/generate" && method === "POST") {
        posts.push(request.postDataJSON());
        return route.fulfill({ json: { ...fixture, generation: { ...fixture.generation, ...grant, ...receiptMetrics } } });
      }
      const asset = emitted.get(url.pathname);
      if (method === "GET" && asset !== undefined) return route.fulfill({
        contentType: url.pathname.endsWith(".css") ? "text/css" : "text/javascript",
        body: typeof asset === "string" ? asset : Buffer.from(asset),
      });
      if (method === "GET" && /^\/[a-zA-Z0-9/_-]+\.svg$/u.test(url.pathname)) {
        return route.fulfill({ contentType: "image/svg+xml", body: await readFile(root + "/public" + url.pathname) });
      }
    }
    if (url.pathname.startsWith("/api/") || url.origin !== origin) denied.push(method + " " + url.pathname);
    return route.abort();
  });
  return { fixture, origin, posts, checks, denied, grant, accountStamp, readyPayloads };
}


export async function chooseQuickFixtureModel(page: Page) {
  await page.getByRole("button", { name: "Choose model", exact: true }).click();
  const picker = page.getByRole("region", { name: "Choose a model", exact: true });
  await page.getByRole("button", { name: "Check saved model access", exact: true }).click();
  const model = picker.getByRole("button", { name: "GPT-OSS 20B", exact: true });
  await expect(model).toBeEnabled();
  await model.click();
}
