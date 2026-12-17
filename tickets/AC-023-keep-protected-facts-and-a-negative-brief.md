# AC-023 — Keep protected facts and a Negative Brief

- Status: OPEN
- Priority: P1
- Owner: Unassigned
- Blocked by: [AC-022](AC-022-approve-creative-genome-and-finish-deep-generation.md) (editable approved Genome)
- Shared write scope: Project constraints and versioned prompt assembly
- Source: [13.ROADMAP.MD](../docs/13.ROADMAP.MD) T05, [03.PRD.MD](../docs/03.PRD.MD) R02, R05, R06, [05.UI-UX.MD](../docs/05.UI-UX.MD), [10.CONTRACTS.MD](../docs/10.CONTRACTS.MD), [11.AI-PIPELINE.MD](../docs/11.AI-PIPELINE.MD), [12.SECURITY.MD](../docs/12.SECURITY.MD)

## Outcome

Let users pin private boundaries and forbidden wording, review conflicts and update them without erasing source evidence. Include the correct version in future generation and review.

## Scope

**Boundary** — Project constraints and versioned prompt assembly. Confirm paths and coordinate overlapping writes before editing.

**Out of scope** — A general moderation service.

## Acceptance and evidence

- [ ] Set a reveal to private and exclude a phrase. Inspect a synthetic provider request to confirm constraints and data remain separate and edits survive reload.
- [ ] A conflicting source instruction cannot remove protections. Check exports, errors and telemetry for protected canaries. Surface uncertainty rather than promise detection.
- [ ] Verify the owning contracts and run applicable lint, type, test, build and secret checks. For visible changes check keyboard, focus, phone layout and reduced motion.

Evidence plan: Redacted prompt fixture, conflict and persistence tests. Link redacted artifacts from the AC-023 PR below. Record commands or steps, inputs, tested SHA and expected versus actual behavior. Distinguish fixtures from live results. Any failed criterion or missing live prerequisite prevents acceptance.

## Execution record

- Owner and branch: Unassigned
- Base and tested revisions: Not started
- PR and artifacts: Not opened
- Checks: NOT RUN
- Limitations and outstanding blockers: Verify prerequisites and external access at pickup.
- Review and acceptance: Pending
- Handoff: Verify the merged behavior before releasing dependents.

[Ticket rules](TICKET-RULES.md)
