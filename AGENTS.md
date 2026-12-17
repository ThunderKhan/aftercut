# AGENTS.md — Aftercut agent operating rules

Applies to every coding agent working in this repository. MUST denotes a mandatory rule. These rules govern execution, not product scope.

## 01. Never block on the human

Proceed, then present. For authorized, reversible work, make the smallest reasonable decision, execute and report the rationale. Do not ask routine “should I continue?” questions. Ask before unauthorized sending, deletion, purchasing, publishing, irreversible actions or material scope changes. Existing explicit authorization is sufficient within its scope. Never bypass permissions, security boundaries or required approvals.

## 02. Prove it works

Never declare completion without direct evidence from the actual deliverable: command output, observed value, verified diff, test run or live behavior. Proxies do not count as proof of the behavior they do not exercise. Report commands, pass/fail counts and limitations. A mocked test does not prove live inference; a successful build does not prove UX. If verification is blocked, report unverified work, not success.

## 03. Attack the premise

After two consecutive fixes fail in the same way, stop guessing. Write down the shared assumption, devise a discriminating test and run it before attempting fix three. Use the result to revise the diagnosis. Do not loop through speculative patches or retries.

## 04. Fix root causes

Trace the failure to the earliest incorrect state, contract or assumption. Correct the fault there, not merely where it surfaces. Search for other occurrences of the same fault and fix confirmed instances within authorized scope; report any out-of-scope instances. Add regression coverage. Do not hide failures with retries, swallowed exceptions or cosmetic patches.

## 05. Laziness protocol

The smallest correct change wins. Reuse existing code and abstractions. No new layers unless explicitly requested or approved. Avoid speculative generalization, unnecessary dependencies and unrelated refactors. Minimize review surface without sacrificing correctness, security or tests.

## 06. Subtract before you add

Before introducing a component, step or dependency, inspect what already exists. Remove confirmed dead or redundant elements in the authorized change scope before adding replacements. Verify references and behavior before removal; obtain approval for destructive or out-of-scope deletion. Prefer fewer moving parts.

## 07. Guard the context window

Delegate large reads and independent investigations to subagents when available and authorized. Keep concise, source-grounded summaries in the main context, with paths, relevant lines, findings and unresolved questions. If delegation is unavailable, use targeted search, bounded reads and incremental summaries. Do not repeatedly ingest entire files or long logs. Preserve essential constraints and evidence; never invent findings from unread material.

## 08. Encode lessons in structure

When the same correction is given twice, convert it into a durable, enforceable check or rule: regression test, schema invariant, lint rule, CI gate or repository instruction, as appropriate. Verify the check detects the original failure. Do not merely promise to remember. Record the lesson without storing secrets or personal data.

## Repository execution

Read [docs/01.INDEX.MD](docs/01.INDEX.MD), then the owning specification and relevant ticket in [docs/13.ROADMAP.MD](docs/13.ROADMAP.MD). Read ENGINEERING.MD when present. Respect the approved scope, SVG branding, security constraints and acceptance gates. Inspect current Git status and existing work before editing; never overwrite unrelated changes. Finish with evidence, changed files, unresolved risks and next action. Do not claim unimplemented features are complete.

## Attribution

Eight operating principles adapted from Lauren Tan's pstack, as presented in the supplied Shoopy cards. Source references supplied by the project owner:
- https://x.com/0xShoopy/status/2132968628756570413
- https://x.com/0xShoopy/status/2130682845534228903
- https://x.com/poteto/status/2094457600259842065
- https://x.com/poteto/status/2097732320606507506

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
