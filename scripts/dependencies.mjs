// No installed dependencies needed: run this before npm ci.
import { readFileSync } from "node:fs";
import { isDeepStrictEqual } from "node:util";

const read = path => readFileSync(path, "utf8");
const pkg = JSON.parse(read("package.json"));
const lock = JSON.parse(read("package-lock.json"));
const root = lock.packages?.[""];
const pin = /^\d+\.\d+\.\d+$/;
const fail = reason => { throw new Error(reason); };

if (lock.lockfileVersion !== 3 || !root || !isDeepStrictEqual(root.engines, pkg.engines)) {
  fail("Use the matching npm v3 lockfile");
}
if (process.versions.node !== read(".nvmrc").trim() || pkg.engines.node !== process.versions.node ||
    !pin.test(pkg.engines.npm) || pkg.packageManager !== "npm@" + pkg.engines.npm) {
  fail("Use the pinned Node and npm runtime");
}
for (const group of ["dependencies", "devDependencies", "optionalDependencies", "peerDependencies"]) {
  for (const [name, version] of Object.entries(pkg[group] ?? {})) {
    if (!pin.test(version)) fail("Direct dependencies require an exact version");
    if (lock.packages["node_modules/" + name]?.version !== version) fail("Unresolved root pin");
  }
  if (!isDeepStrictEqual(root[group], pkg[group])) fail("Stale dependency lock");
}
for (const [path, entry] of Object.entries(lock.packages)) {
  if (!path) continue;
  // npm records bundled children without individual tarballs or hashes.
  const index = path.lastIndexOf("/node_modules/");
  const parent = lock.packages[path.slice(0, index)];
  if (entry.inBundle && index > 0 && parent?.integrity &&
      parent.bundleDependencies?.includes(path.slice(index + 14)) &&
      !entry.resolved && !entry.integrity) continue;
  if (!entry.resolved?.startsWith("https://registry.npmjs.org/") ||
      !/^sha512-[A-Za-z0-9+/]{86}==$/.test(entry.integrity)) {
    fail("Registry dependency missing approved source or SHA-512 integrity");
  }
}
console.log("Checked runtime pins, manifest and lockfile.");
