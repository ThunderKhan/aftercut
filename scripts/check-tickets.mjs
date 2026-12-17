import { lstatSync, readdirSync, readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const policyFiles = new Set(["TICKET-FORMAT.md", "TICKET-RULES.md"]);
const canonicalFilename = /^(AC-(?!000)\d{3})-[a-z0-9]+(?:-[a-z0-9]+)*\.md$/;
const priorities = ["P0", "P1", "P2", "P3"];
const statuses = new Set(["OPEN", "IN_PROGRESS", "IN_REVIEW", "DONE", "BLOCKED", "DEFERRED"]);
const metadataFields = ["Status", "Priority", "Owner", "Blocked by", "Shared write scope", "Source"];
const requiredSections = ["Outcome", "Scope", "Acceptance and evidence", "Execution record"];
const executionFields = ["Owner and branch", "Base and tested revisions", "PR and artifacts", "Review and acceptance", "Handoff"];
const coreReleaseId = "AC-057";

// A governance source or dependency can name docs and canonical tickets, not
// a second tracker. PR/evidence links in the execution record are allowed.
const otherTracker = /(?:^|[/\s(])(?:\.scratch|\.issues)(?:[/\s)]|$)|github\.com\/[^/\s]+\/[^/\s]+\/issues(?:[/\s?#)]|$)|github\.com\/(?:orgs|users)\/[^/\s]+\/projects(?:[/\s?#)]|$)|linear\.app\/[^/\s]+\/(?:issue|project)(?:[/\s?#)]|$)|\.atlassian\.net\/browse\//i;

function unfencedLines(text) {
  let fence;
  return text.split(/\r?\n/).filter((line) => {
    if (fence) {
      if (line.trim().split("").every((char) => char === fence[0]) && line.trim().length >= fence.length) {
        fence = undefined;
      }
      return false;
    }
    const marker = /^ {0,3}(`{3,}|~{3,})/.exec(line)?.[1];
    if (!marker) return true;
    fence = marker;
    return false;
  });
}

function oneField(lines, label, complain) {
  const prefix = "- " + label + ":";
  const matches = lines.filter((line) => line.startsWith(prefix)).map((line) => line.slice(prefix.length).trim());
  if (matches.length !== 1 || !matches[0]) {
    complain("FIELD", label + " must appear exactly once with a value");
    return undefined;
  }
  return matches[0];
}

function parseDependencies(value, complain) {
  if (!value || value === "None") return [];
  const dependencies = [];
  const seen = new Set();
  let remaining = value;
  while (remaining) {
    const link = /^\[(AC-(?!000)\d{3})\]\(([^)\r\n]+)\)\s*/.exec(remaining);
    if (!link) {
      complain("EDGE_FORMAT", "use a canonical AC ticket link followed by its reason, with comma separators");
      break;
    }
    const [, id, path] = link;
    remaining = remaining.slice(link[0].length);
    if (!remaining.startsWith("(")) {
      complain("MISSING_REASON", id + " has no parenthesized blocking reason");
      break;
    }
    let end = 1;
    let depth = 1;
    for (; end < remaining.length && depth > 0; end += 1) {
      if (remaining[end] === "(") depth += 1;
      if (remaining[end] === ")") depth -= 1;
    }
    if (depth !== 0 || !remaining.slice(1, end - 1).trim()) {
      complain("MISSING_REASON", id + " requires a nonempty, balanced blocking reason");
      if (depth !== 0) break;
    }
    if (seen.has(id)) {
      complain("DUPLICATE_EDGE", id + " appears more than once");
    } else {
      seen.add(id);
      dependencies.push({ id, path });
    }
    remaining = remaining.slice(end).trim();
    if (!remaining) break;
    if (!remaining.startsWith(",") || !remaining.slice(1).trim()) {
      complain("EDGE_FORMAT", "use a comma between dependency entries, without a trailing comma");
      break;
    }
    remaining = remaining.slice(1).trim();
  }
  return dependencies;
}

function parseTicket(text, filename, id, complain) {
  const lines = unfencedLines(text);
  if (!lines[0]?.startsWith("# " + id + " — ") || !lines[0].slice(id.length + 5).trim()) {
    complain("HEADER_ID", "first line must use '# " + id + " — title'");
  }

  const sections = new Map();
  for (const [index, line] of lines.entries()) {
    if (!line.startsWith("## ")) continue;
    const label = line.slice(3).trim();
    if (!requiredSections.includes(label)) continue;
    if (sections.has(label)) complain("DUPLICATE_SECTION", label + " appears more than once");
    else sections.set(label, index);
  }
  for (const label of requiredSections) {
    if (!sections.has(label)) complain("MISSING_SECTION", "missing section: " + label);
  }
  if (sections.size === requiredSections.length && [...sections.keys()].join("|") !== requiredSections.join("|")) {
    complain("SECTION_ORDER", "use the canonical ticket section order");
  }

  const firstSection = lines.findIndex((line) => line.startsWith("## "));
  const metadata = lines.slice(1, firstSection < 0 ? undefined : firstSection);
  const fields = Object.fromEntries(metadataFields.map((field) => [field, oneField(metadata, field, complain)]));
  if (fields.Status && !statuses.has(fields.Status)) {
    complain("INVALID_STATUS", "use OPEN, IN_PROGRESS, IN_REVIEW, DONE, BLOCKED or DEFERRED");
  }
  if (fields.Priority && !priorities.includes(fields.Priority)) {
    complain("INVALID_PRIORITY", "use a priority from P0 through P3");
  }
  if (metadata.some((line) => otherTracker.test(line))) {
    complain("TRACKER_REFERENCE", "ticket metadata must not point to another tracker");
  }

  const recordStart = sections.get("Execution record");
  if (recordStart !== undefined) {
    const end = lines.findIndex((line, index) => index > recordStart && line.startsWith("## "));
    const record = lines.slice(recordStart + 1, end < 0 ? undefined : end);
    for (const field of executionFields) oneField(record, field, complain);
    if (!record.some((line) => /^- (?:Checks:\s*)?(?:PASS|FAIL|BLOCKED|NOT RUN)(?:$|[\s:—])/.test(line))) {
      complain("EXECUTION_RESULT", "record actual checks using PASS, FAIL, BLOCKED or NOT RUN");
    }
    if (fields.Status === "BLOCKED" || fields.Status === "DEFERRED") {
      const reasons = record.map((line) =>
        /^- (?:Limitations and outstanding blockers:\s*|(?:Checks:\s*)?(?:BLOCKED|DEFERRED)(?:\s*[—:]\s*|\s+))(.+)$/.exec(line)?.[1]?.trim(),
      );
      if (!reasons.some((reason) => reason && !/^(?:n\/a|none|none known|not started|not run|pending|unknown|verify prerequisites and external access at pickup)[.!]?$/i.test(reason))) {
        complain("EXCEPTION_REASON", fields.Status + " requires an explicit reason in the execution record");
      }
    }
  }

  return { id, filename, priority: fields.Priority, dependencies: parseDependencies(fields["Blocked by"], complain) };
}

function firstCycle(graph) {
  const active = new Set();
  const visited = new Set();
  const path = [];
  function walk(id) {
    if (active.has(id)) return [...path.slice(path.indexOf(id)), id];
    if (visited.has(id)) return undefined;
    visited.add(id);
    active.add(id);
    path.push(id);
    for (const next of graph.get(id)) {
      const cycle = walk(next);
      if (cycle) return cycle;
    }
    path.pop();
    active.delete(id);
    return undefined;
  }
  for (const id of graph.keys()) {
    const cycle = walk(id);
    if (cycle) return cycle;
  }
  return undefined;
}

function findPath(graph, start, finish, skipDirect = false) {
  const queue = [[start]];
  const seen = new Set([start]);
  for (const path of queue) {
    const current = path.at(-1);
    if (current === finish) return path;
    for (const next of graph.get(current) ?? []) {
      if ((skipDirect && current === start && next === finish) || seen.has(next)) continue;
      seen.add(next);
      queue.push([...path, next]);
    }
  }
  return undefined;
}

function readTickets(root, diagnose) {
  const tracker = join(root, "tickets");
  const records = new Map();
  let entries;
  try {
    if (!lstatSync(tracker).isDirectory()) {
      diagnose("TRACKER_DIRECTORY", "tickets/", "must be a directory, not a redirect or link");
      return records;
    }
    entries = readdirSync(tracker, { withFileTypes: true }).sort((a, b) => a.name < b.name ? -1 : a.name > b.name ? 1 : 0);
  } catch (error) {
    diagnose("TRACKER_DIRECTORY", "tickets/", "can't read canonical tracker (" + (error.code ?? "unknown") + ")");
    return records;
  }

  for (const entry of entries) {
    const filename = entry.name;
    if (policyFiles.has(filename) && entry.isFile()) continue;
    const match = canonicalFilename.exec(filename);
    if (!entry.isFile() || !match) {
      diagnose("INVALID_FILENAME", filename, "use a regular file named AC-NNN-lowercase-slug.md");
      continue;
    }
    const id = match[1];
    if (records.has(id)) {
      diagnose("DUPLICATE_ID", filename, id + " is already used by " + records.get(id).filename);
      continue;
    }
    try {
      const source = readFileSync(join(tracker, filename), "utf8");
      records.set(id, parseTicket(source, filename, id, (code, detail) => diagnose(code, filename, detail)));
    } catch (error) {
      diagnose("TICKET_READ", filename, "can't read ticket (" + (error.code ?? "unknown") + ")");
    }
  }
  if (!records.size) diagnose("EMPTY_TRACKER", "tickets/", "no canonical ticket files found");
  return records;
}

function checkGraph(records, diagnose) {
  const graph = new Map([...records.keys()].map((id) => [id, []]));
  for (const record of records.values()) {
    for (const edge of record.dependencies) {
      const target = records.get(edge.id);
      if (edge.id === record.id) {
        diagnose("SELF_EDGE", record.filename, record.id + " cannot block itself");
      } else if (!target) {
        diagnose("DANGLING_EDGE", record.filename, "missing prerequisite " + edge.id);
      } else if (edge.path !== target.filename) {
        diagnose("EDGE_TARGET", record.filename, edge.id + " must link to " + target.filename + " in tickets/");
      } else {
        graph.get(record.id).push(edge.id);
        const sourcePriority = priorities.indexOf(record.priority);
        if (sourcePriority >= 0 && priorities.indexOf(target.priority) > sourcePriority) {
          diagnose("PRIORITY_EDGE", record.filename, record.id + " (" + record.priority + ") cannot depend on " + target.id + " (" + target.priority + ")");
        }
      }
    }
  }

  const cycle = firstCycle(graph);
  if (cycle) {
    diagnose("CYCLE", records.get(cycle[0]).filename, cycle.join(" -> "));
    return;
  }

  for (const record of records.values()) {
    for (const prerequisite of graph.get(record.id)) {
      const alternate = findPath(graph, record.id, prerequisite, true);
      if (alternate) {
        diagnose("TRANSITIVE_EDGE", record.filename, record.id + " -> " + prerequisite + " is implied by " + alternate.join(" -> "));
      }
    }
    if (record.priority === "P3" && (records.get(coreReleaseId)?.priority !== "P2" || !findPath(graph, record.id, coreReleaseId))) {
      diagnose("P3_GATE", record.filename, record.id + " must depend on core release gate " + coreReleaseId + " (P2)");
    }
  }
}

function main(args) {
  if (args.length > 1) {
    console.error("Usage: node scripts/check-tickets.mjs [repository-root]");
    process.exitCode = 2;
    return;
  }
  const root = args[0] ? resolve(args[0]) : fileURLToPath(new URL("../", import.meta.url));
  const diagnostics = [];
  const diagnose = (code, location, detail) => diagnostics.push(code + " " + location + ": " + detail);
  const tickets = readTickets(root, diagnose);
  checkGraph(tickets, diagnose);
  if (diagnostics.length) {
    console.error(diagnostics.join("\n"));
    process.exitCode = 1;
    return;
  }

  const roots = [];
  const gated = [];
  let edges = 0;
  for (const ticket of tickets.values()) {
    edges += ticket.dependencies.length;
    (ticket.dependencies.length ? gated : roots).push(ticket.id);
  }
  console.log("Ticket graph valid: " + tickets.size + " tickets, " + edges + " dependency edges.");
  console.log("Independent roots: " + (roots.join(", ") || "none"));
  console.log("Integration-gated tickets (" + gated.length + "): " + (gated.join(", ") || "none"));
  console.log("Graph only: actual eligibility requires authorization and verified integration.");
}

main(process.argv.slice(2));
