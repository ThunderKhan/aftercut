// Scan tracked and new, non-ignored text, including examples and skill files.
// Report locations only. This guard is not a credential validator.
import { execFileSync } from "node:child_process";
import { lstatSync, readFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { basename } from "node:path";

const patterns = [
  /-----BEGIN (?:[A-Z0-9]+ )*PRIVATE KEY-----/,
  /\b(?:gh[pousr]_[\w]{32,}|github_pat_[\w]{40,}|AIza[\w-]{30,}|gsk_[\w-]{25,}|sk-[\w-]{22,}|AKIA[A-Z0-9]{16})\b/,
  /\b(?:[\w-]+[_-])?(?:api[_-]?key|access[_-]?token|secret|password|service_role_key|encryption_key)["']?\s*[:=]\s*["'`][a-z0-9_./+=-]{12,}["'`]/i,
  /^\s*(?:export\s+)?(?:[A-Z0-9_]+_)?(?:API_KEY|TOKEN|SECRET|PASSWORD|SERVICE_ROLE_KEY|ENCRYPTION_KEY)\s*=\s*["']?[\w./+=-]{8,}/,
];

// Vendored instructions include short demo passwords, template assignments and
// one documented Turnstile test string. Never exclude entire instruction files.
function suspicious(path, line) {
  if (patterns[0].test(line) || patterns[1].test(line)) return true;
  const assignment = line.match(patterns[2]) ?? line.match(patterns[3]);
  if (!assignment) return false;
  if (!path.startsWith(".agents/")) return true;
  if (!/[:=]\s*["'\x60]?[\w./+=-]{24,}/.test(assignment[0])) return false;
  return createHash("sha256").update(line.trim()).digest("hex") !==
    "eda62c32400bc79d2d53d7394a9e2f86f75cbdb238ea8b5a6648841b160c0fb4";
}

const files = execFileSync("git", ["ls-files", "-z", "--cached", "--others", "--exclude-standard"],
  { encoding: "utf8", maxBuffer: 16 * 1024 ** 2 }).split("\0").filter(Boolean);
let failures = 0;
for (const path of files) {
  if (!lstatSync(path, { throwIfNoEntry: false })?.isFile()) continue;
  const name = basename(path);
  if ((/^\.env(?:\.|$)/.test(name) && name !== ".env.example") || /\.(key|pem|p12|pfx)$/i.test(name)) {
    console.error("Forbidden private file:", JSON.stringify(path));
    failures++;
    continue;
  }
  const content = readFileSync(path);
  if (content.includes(0)) continue;
  const line = content.toString().split("\n").findIndex(s => suspicious(path, s));
  if (line !== -1) {
    console.error("Potential secret:", JSON.stringify(path), "line", line + 1);
    failures++;
  }
}
console.log("Secret scan:", files.length, "paths,", failures, "flagged");
if (failures) process.exitCode = 1;
