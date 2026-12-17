import { spawnSync } from "node:child_process";
import { copyFileSync, mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { afterEach, beforeEach, expect, test } from "vitest";

let dir: string;
beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), "aftercut-"));
});

afterEach(() => rmSync(dir, { recursive: true, force: true }));

function run(name: string) {
  return spawnSync(process.execPath, [resolve("scripts", name + ".mjs")], { cwd: dir, encoding: "utf8" });
}

test("a floating direct version fails even if the lockfile is pinned", () => {
  for (const name of [".nvmrc", "package.json", "package-lock.json"]) copyFileSync(name, join(dir, name));
  expect(run("dependencies").status).toBe(0);
  const pkg = JSON.parse(readFileSync("package.json", "utf8"));
  pkg.dependencies.next = "^" + pkg.dependencies.next;
  writeFileSync(join(dir, "package.json"), JSON.stringify(pkg));
  const result = run("dependencies");
  expect(result.status).toBe(1);
  expect(result.stderr).toContain("exact version");
});

test("an unhashed registry tarball cannot masquerade as a bundled dependency", () => {
  for (const name of [".nvmrc", "package.json"]) copyFileSync(name, join(dir, name));
  const lock = JSON.parse(readFileSync("package-lock.json", "utf8"));
  const next = lock.packages["node_modules/next"];
  next.inBundle = true;
  delete next.integrity;
  writeFileSync(join(dir, "package-lock.json"), JSON.stringify(lock));
  expect(run("dependencies").stderr).toContain("integrity");
});

test("a new file containing an assigned key is flagged without disclosing it", () => {
  expect(spawnSync("git", ["init", "--quiet"], { cwd: dir }).status).toBe(0);
  writeFileSync(join(dir, ".env.example"), "GEMINI_API_KEY=\n");
  expect(run("secrets").status).toBe(0);
  const fake = "demo_" + "1234567890".repeat(3);
  writeFileSync(join(dir, "example.ts"), 'const GEMINI_API_KEY = "' + fake + '";');
  const result = run("secrets");
  expect(result.status).toBe(1);
  expect(result.stderr + result.stdout).not.toContain(fake);
  expect(result.stderr).toContain("example.ts");
});

test("a browser entry cannot reach a server export via a shared barrel", () => {
  copyFileSync("tsconfig.json", join(dir, "tsconfig.json"));
  for (const layer of ["browser", "services", "server"]) {
    mkdirSync(join(dir, "src", layer), { recursive: true });
  }
  const file = (path: string, body: string) => writeFileSync(join(dir, "src", path), body);
  file("browser/page.tsx", 'import { label } from "@/services"; console.log(label);');
  file("services/index.ts", 'export const label = "public";');
  file("server/private.ts", 'import "server-only"; export const label = "privileged";');
  expect(run("boundaries").status).toBe(0);
  file("services/index.ts", 'export { label } from "../server/private";');
  const result = run("boundaries");
  expect(result.status).toBe(1);
  expect(result.stderr).toContain("browser/page.tsx");
  expect(result.stderr).not.toContain("privileged");
});

test("a client component outside browser cannot dynamically import a server module", () => {
  copyFileSync("tsconfig.json", join(dir, "tsconfig.json"));
  mkdirSync(join(dir, "src/server"), { recursive: true });
  writeFileSync(join(dir, "src/control.tsx"), '"use client"; export const load = () => import("@/server/settings");');
  writeFileSync(join(dir, "src/server/settings.ts"), 'import "server-only"; export const token = 1;');
  expect(run("boundaries").stderr).toContain("control.tsx");
});
