// Walk imports rather than checking filename strings: a client importing a shared
// barrel that re-exports a server module crosses the same boundary.
import { isBuiltin } from "node:module";
import { resolve, relative, sep } from "node:path";
import ts from "typescript";

const root = process.cwd();
const config = ts.getParsedCommandLineOfConfigFile(resolve("tsconfig.json"), {}, {
  ...ts.sys,
  onUnRecoverableConfigFileDiagnostic() { throw new Error("Invalid tsconfig"); },
});
if (!config) throw new Error("Missing tsconfig");
const local = file => relative(root, file).split(sep).join("/");
const files = ts.sys.readDirectory(resolve("src"), [".ts", ".tsx", ".js", ".jsx", ".mjs", ".mts"]);
const graph = new Map();

function inspect(file) {
  const program = ts.createSourceFile(file, ts.sys.readFile(file), ts.ScriptTarget.Latest);
  const imports = [];
  let opaque = false;
  const directives = new Set();
  for (const node of program.statements) {
    if (!ts.isExpressionStatement(node) || !ts.isStringLiteral(node.expression)) break;
    directives.add(node.expression.text);
  }
  function visit(node) {
    if ((ts.isImportDeclaration(node) || ts.isExportDeclaration(node)) && node.moduleSpecifier) {
      imports.push(node.moduleSpecifier.text);
    } else if (ts.isCallExpression(node) && (node.expression.kind === ts.SyntaxKind.ImportKeyword ||
               (ts.isIdentifier(node.expression) && node.expression.text === "require"))) {
      const specifier = node.arguments[0];
      if (specifier && ts.isStringLiteralLike(specifier)) imports.push(specifier.text);
      else opaque = true;
    }
    ts.forEachChild(node, visit);
  }
  visit(program);
  const browser = local(file).startsWith("src/browser/") || directives.has("use client");
  const server = local(file).startsWith("src/server/") || directives.has("use server") ||
    imports.some(name => name === "server-only" || name === "next/headers" || isBuiltin(name));
  const edges = imports.map(name => ts.resolveModuleName(name, file, config.options, ts.sys)
    .resolvedModule?.resolvedFileName).filter(Boolean);
  return { browser, server, edges, opaque };
}

// Keep template implementations out of real Studio generation, including
// through shared barrels. Use release-contract for common request/result types.
const guestExamples = new Set([
  "src/services/generation/quick.ts",
  "src/services/generation/sample-language.ts",
  "src/app/_landing/GuestSample.tsx",
]);
function isProviderEntry(path) {
  return path.startsWith("src/app/api/generate/") || path.startsWith("src/app/studio/generate/") ||
    path.startsWith("src/server/byok/") || path.startsWith("src/services/generation/byok-") ||
    path.startsWith("src/app/api/credentials/") || path.startsWith("src/server/credentials/") ||
    path.startsWith("src/server/providers/") || path.startsWith("src/services/providers/") ||
    path.startsWith("src/app/api/projects/") || path.startsWith("src/app/api/import/") ||
    path.startsWith("src/server/projects/") ||
    path === "src/services/generation/provider-catalog.ts" || path === "src/server/inference.ts";
}

for (const file of files) graph.set(file, inspect(file));
for (const [start, info] of graph) {
  const provider = isProviderEntry(local(start));
  if (!info.browser && !provider) continue;
  const seen = new Set();
  const pending = [start];
  while (pending.length) {
    const file = pending.pop();
    const node = graph.get(file);
    if (!node || seen.has(file)) continue;
    seen.add(file);
    if (info.browser && (node.server || node.opaque)) {
      console.error("Forbidden server or nonliteral import:", local(start), "→", local(file));
      process.exitCode = 1;
    }
    const filePath = local(file);
    if (provider && (node.opaque || guestExamples.has(filePath) || filePath.startsWith("src/app/_landing-tempo/"))) {
      console.error("Forbidden guest example or nonliteral import in generation:", local(start), "→", filePath);
      process.exitCode = 1;
    }
    pending.push(...node.edges);
  }
}
if (!process.exitCode) console.log("Checked browser and provider boundaries across", files.length, "source modules.");
