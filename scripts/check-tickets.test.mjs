import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";

const cli = fileURLToPath(new URL("./check-tickets.mjs", import.meta.url));
const dep = (id, slug, reason = "verified prerequisite") =>
  "[" + id + "](" + id + "-" + slug + ".md) (" + reason + ")";

function ticket(id, slug, { priority = "P0", status = "OPEN", blockedBy = "None" } = {}) {
  return [
    "# " + id + " — " + slug,
    "- Status: " + status,
    "- Priority: " + priority,
    "- Owner: Unassigned",
    "- Blocked by: " + blockedBy,
    "- Shared write scope: None",
    "- Source: [roadmap](../docs/13.ROADMAP.MD)",
    "",
    "## Outcome",
    "A concrete observable behavior.",
    "",
    "## Scope",
    "One change only.",
    "",
    "## Acceptance and evidence",
    "- [ ] Cold-run the behavior.",
    "Evidence plan: record the actual outcome.",
    "",
    "## Execution record",
    "- Owner and branch: Unassigned",
    "- Base and tested revisions: Not started",
    "- PR and artifacts: Not opened",
    "- Checks: NOT RUN",
    "- Limitations and outstanding blockers: None known.",
    "- Review and acceptance: Pending",
    "- Handoff: Verify the merged behavior.",
    "",
  ].join("\n");
}

const baseline = {
  "AC-001-shell.md": ticket("AC-001", "shell"),
  "AC-002-contract.md": ticket("AC-002", "contract", {
    blockedBy: dep("AC-001", "shell", "local test host (Node)"),
  }),
  "AC-004-platform.md": ticket("AC-004", "platform"),
  "AC-057-core.md": ticket("AC-057", "core", {
    priority: "P2",
    blockedBy: dep("AC-002", "contract"),
  }),
  "AC-058-pages.md": ticket("AC-058", "pages", {
    priority: "P3",
    blockedBy: dep("AC-057", "core"),
  }),
  "AC-059-revoke.md": ticket("AC-059", "revoke", {
    priority: "P3",
    blockedBy: dep("AC-058", "pages"),
  }),
  "TICKET-FORMAT.md": "## Template, deliberately not a ticket\n",
  "TICKET-RULES.md": "## Policy, deliberately not a ticket\n",
};

function run(t, mutate = () => {}) {
  const root = mkdtempSync(join(tmpdir(), "aftercut-ticket-check-"));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const tracker = join(root, "tickets");
  mkdirSync(tracker);
  const files = { ...baseline };
  mutate(files);
  for (const [filename, content] of Object.entries(files)) {
    writeFileSync(join(tracker, filename), content);
  }
  return spawnSync(process.execPath, [cli, root], { encoding: "utf8" });
}

test("prints structural roots and dependency-gated work separately, without granting eligibility", (t) => {
  const result = run(t);
  assert.equal(result.status, 0, result.stderr);
  assert.match(result.stdout, /6 tickets, 4 dependency edges/);
  assert.match(result.stdout, /Independent roots: AC-001, AC-004/);
  assert.match(result.stdout, /Integration-gated tickets \(4\): AC-002, AC-057, AC-058, AC-059/);
  assert.match(result.stdout, /actual eligibility requires authorization and verified integration/);
  assert.equal(result.stderr, "");
});

test("accepts execution records with individual results instead of a Checks wrapper", (t) => {
  const result = run(t, (files) => {
    files["AC-001-shell.md"] = files["AC-001-shell.md"]
      .replace("Status: OPEN", "Status: IN_REVIEW")
      .replace("- Checks: NOT RUN", "- PASS — offline fixture checked.")
      .replace("- PR and artifacts: Not opened", "- PR and artifacts: [PR #7](https://github.com/example/aftercut/pull/7)");
  });
  assert.equal(result.status, 0, result.stderr);
});

test("accepts blocked work with an explicit limitation reason", (t) => {
  const result = run(t, (files) => {
    files["AC-001-shell.md"] = ticket("AC-001", "shell", { status: "BLOCKED" })
      .replace("None known.", "No verified runner access.");
  });
  assert.equal(result.status, 0, result.stderr);
});

const invalid = [
  ["deferred status without explanation", (f) => { f["AC-001-shell.md"] = ticket("AC-001", "shell", { status: "DEFERRED" }); }, /EXCEPTION_REASON.*DEFERRED/],
  ["duplicate ID", (f) => { f["AC-001-other.md"] = ticket("AC-001", "other"); }, /DUPLICATE_ID.*AC-001/],
  ["dangling edge", (f) => { f["AC-002-contract.md"] = ticket("AC-002", "contract", { blockedBy: dep("AC-999", "absent") }); }, /DANGLING_EDGE.*AC-999/],
  ["self edge", (f) => { f["AC-002-contract.md"] = ticket("AC-002", "contract", { blockedBy: dep("AC-002", "contract") }); }, /SELF_EDGE.*AC-002/],
  ["dependency cycle", (f) => { f["AC-001-shell.md"] = ticket("AC-001", "shell", { blockedBy: dep("AC-002", "contract") }); }, /CYCLE.*AC-001 -> AC-002 -> AC-001/],
  ["missing reason", (f) => { f["AC-002-contract.md"] = ticket("AC-002", "contract", { blockedBy: dep("AC-001", "shell", " ") }); }, /MISSING_REASON.*AC-001/],
  ["transitive shortcut", (f) => { f["AC-057-core.md"] = ticket("AC-057", "core", { priority: "P2", blockedBy: [dep("AC-002", "contract"), dep("AC-001", "shell")].join(", ") }); }, /TRANSITIVE_EDGE.*AC-057 -> AC-001.*AC-057 -> AC-002 -> AC-001/],
  ["premature P3 route", (f) => { f["AC-058-pages.md"] = ticket("AC-058", "pages", { priority: "P3", blockedBy: dep("AC-004", "platform") }); }, /P3_GATE.*AC-058.*AC-057/],
  ["lower-priority dependency", (f) => { f["AC-002-contract.md"] = ticket("AC-002", "contract", { blockedBy: dep("AC-058", "pages") }); }, /PRIORITY_EDGE.*AC-002.*AC-058/],
  ["second tracker", (f) => { f["AC-002-contract.md"] = ticket("AC-002", "contract", { blockedBy: "[AC-001](../.scratch/AC-001.md) (other tracker)" }); }, /TRACKER_REFERENCE.*AC-002-contract\.md/],
  ["incorrect target filename", (f) => { f["AC-002-contract.md"] = ticket("AC-002", "contract", { blockedBy: dep("AC-001", "different") }); }, /EDGE_TARGET.*AC-001-shell\.md/],
  ["invalid lifecycle", (f) => { f["AC-001-shell.md"] = ticket("AC-001", "shell", { status: "READY" }); }, /INVALID_STATUS.*AC-001-shell\.md/],
  ["invalid priority", (f) => { f["AC-001-shell.md"] = ticket("AC-001", "shell", { priority: "P4" }); }, /INVALID_PRIORITY.*AC-001-shell\.md/],
  ["missing execution record", (f) => { f["AC-001-shell.md"] = f["AC-001-shell.md"].replace("## Execution record", "## Scratch notes"); }, /MISSING_SECTION.*Execution record/],
  ["filename and header mismatch", (f) => { f["AC-001-shell.md"] = ticket("AC-003", "shell"); }, /HEADER_ID.*AC-001/],
  ["noncanonical file", (f) => { f["notes.md"] = "Untracked plan."; }, /INVALID_FILENAME.*notes\.md/],
  ["duplicate dependency", (f) => { f["AC-002-contract.md"] = ticket("AC-002", "contract", { blockedBy: [dep("AC-001", "shell"), dep("AC-001", "shell", "a second mention")].join(", ") }); }, /DUPLICATE_EDGE.*AC-001/],
];

for (const [name, mutate, diagnostic] of invalid) {
  test("rejects " + name, (t) => {
    const result = run(t, mutate);
    assert.equal(result.status, 1, result.stdout + result.stderr);
    assert.match(result.stderr, diagnostic);
  });
}
