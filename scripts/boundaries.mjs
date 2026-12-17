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

for (const file of files) graph.set(file, inspect(file));
for (const [start, info] of graph) {
  if (!info.browser) continue;
  const seen = new Set();
  const pending = [start];
  while (pending.length) {
    const file = pending.pop();
    const node = graph.get(file);
    if (!node || seen.has(file)) continue;
    seen.add(file);
    if (node.server || node.opaque) {
      console.error("Forbidden server or nonliteral import:", local(start), "→", local(file));
      process.exitCode = 1;
    }
    pending.push(...node.edges);
  }
}
if (!process.exitCode) console.log("Checked browser boundaries across", files.length, "source modules.");
