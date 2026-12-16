# Ticket rules

One ticket. One PR. One demonstrable outcome.

## Tracker and authority

The root `tickets/` directory is the sole canonical tracker. One Markdown file per work item, using [format](TICKET-FORMAT.md). No .scratch tracker, duplicate GitHub issues, status board or claim PR. IDs AC-001 onward, unique, immutable, never reused. No tickets exist until approved scope is decomposed. Roadmap priorities come from approved specs, not ID order.

Explicitly use [.agents/skills/09-engineering/to-tickets/SKILL.md](../.agents/skills/09-engineering/to-tickets/SKILL.md). This file supplies its tracker configuration: local files here, AC IDs, OPEN status instead of ready-for-agent. No setup command needed. Read [ENGINEERING.MD](../ENGINEERING.MD) and [START.md](../START.md).

## Decomposition

- Read the complete requested spec, actual repository and existing tickets. Map each outcome to requirements; identify gaps and duplication.
- Prefer thin end-to-end behavior through only necessary layers, demonstrable independently once prerequisites land. Split by workflow, scenarios, business rules, input variants or simple-to-complex behavior. Do not default to separate UI/API/database tickets.
- Each slice fits a fresh agent context and one reviewable PR, with related tests. Separate unrelated refactoring. Feasibility spikes, mechanical guardrails and release gates are valid when their result is falsifiable. Avoid speculative scaffolding and arbitrary line-count limits.
- Propose IDs, outcomes, direct blockers and evidence before publishing. Obtain approval of granularity and dependencies unless already explicitly authorized. Create files in dependency order; no application implementation in planning mode.

## Dependencies and parallel work

- Blocked by means a real prerequisite that must be integrated before work can safely start. Give a reason per edge; no artificial sequencing, self edges, missing IDs, cycles or redundant transitive edges. External decisions/blockers are explicit, not invented ticket IDs.
- Validate uniqueness, references and acyclicity before publishing. Report ready frontier and parallel candidates. A ticket is eligible only when actual prerequisite behavior is integrated and verified, not merely marked done or in review.
- Independent slices may proceed concurrently in separate branches/worktrees. Check active branches/PRs and write intent; coordinate shared contracts, manifests/lockfiles, migrations, global styles, app shell and CI. Serialize overlapping shared writes; no duplicate implementations. No fixed waves or artificial wait barriers.
- For incompatible shared changes, expand compatibly, migrate consumers in bounded batches, then contract after every consumer migrates. Keep main green at each merge. If this is impossible, explicitly approve an isolated integration branch and final verification gate.

## Lifecycle

OPEN → IN_PROGRESS (optional) → IN_REVIEW → DONE. BLOCKED and DEFERRED are explicit exceptions with reasons. No pre-claim PR. Start only with human authorization and verified eligibility. Branch from current main, e.g. `ac/AC-001-short-slug`; signal intent via branch or same draft PR. Owner and execution record belong in that ticket's implementation PR.

State evidence before edits. Keep implementation, related tests, evidence and review fixes in one PR. Sync upstream and rerun applicable checks before integration. Human acceptance and required technical checks precede merge; agent self-review is not independent review. Record DONE (on merge) only after acceptance and evidence; treat it as DONE only once merged and behavior verified. No automatic merge or separate closure PR. Never fabricate historical evidence. Report next eligible slices, do not auto-assign or execute them.

## Evidence and enforcement

Follow ENGINEERING.MD: direct runtime proof for UI, deterministic fixtures and contract checks for pipelines, bounded authorized live probes for real inference. Record tested revision, actual commands/results, artifacts and limitations; redact secrets and private assets. Docs-only work requires link, consistency and diff checks. Prefer mechanical validation of IDs, dependency DAG and gates when implementation begins; this Markdown policy is not an installed CI check.

## References

- [VSPH Leads tracker](https://github.com/ThunderKhan/vsph-leads/blob/main/docs/tickets/README.md) and [parallel rules](https://github.com/ThunderKhan/vsph-leads/blob/main/docs/tickets/PARALLEL.md)
- [Humanizing Work — splitting stories](https://www.humanizingwork.com/the-humanizing-work-guide-to-splitting-user-stories/)
- [Google — small changes](https://github.com/google/eng-practices/blob/master/review/developer/small-cls.md)
- [GitHub — issue dependencies](https://docs.github.com/en/issues/tracking-your-work-with-issues/using-issues/creating-issue-dependencies)
- [Parallel Change](https://martinfowler.com/bliki/ParallelChange.html)
- [Ryan Carson post supplied by owner](https://x.com/ryancarson/status/2008548371712135632) (not independently accessible; no rule attributed to its contents).
