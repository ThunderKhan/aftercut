# AC-053 — Evaluate thirty or more fictional releases offline

- Status: OPEN
- Priority: P2
- Owner: Unassigned
- Blocked by: [AC-046](AC-046-manage-profile-and-delete-an-account-safely.md) (account workflows), [AC-047](AC-047-persist-workspace-settings-with-visible-consequences.md) (settings matrix), [AC-048](AC-048-publish-a-searchable-in-app-guide.md) (documented behavior), [AC-051](AC-051-deliver-pdf-and-verify-six-passport-outputs.md) (export contract)
- Shared write scope: Evaluation fixtures and CI regression harness
- Source: [13.ROADMAP.MD](../docs/13.ROADMAP.MD) T12, [03.PRD.MD](../docs/03.PRD.MD) R01, R02, R03, R04, R05, R06, R07, R08, R14, [06.QA.MD](../docs/06.QA.MD), [10.CONTRACTS.MD](../docs/10.CONTRACTS.MD), [11.AI-PIPELINE.MD](../docs/11.AI-PIPELINE.MD), [12.SECURITY.MD](../docs/12.SECURITY.MD)

## Outcome

Curate at least 30 fictional or licensed cases spanning types, languages, ambiguity, artwork, captions, protected facts, injection and failures. Version prompts and expected schema and editorial rubrics.

## Scope

**Boundary** — Evaluation fixtures and CI regression harness. Confirm paths and coordinate overlapping writes before editing.

**Out of scope** — Production content or extrapolated model quality.

## Acceptance and evidence

- [ ] Run the full offline suite from a clean locked install in CI. Report case counts, schema validity, strategy diversity, evidence resolution, unsupported claims and lock and export checks.
- [ ] Seed a malformed result, leaked spoiler, invented credit and duplicate strategy. Ensure the relevant checks fail. Record runtime and cost of each check and compare useful signal with and without optional duplicate checks on the same fixtures. Never relax mandatory protections. Separate subjective grading and simulated metrics from live observations.
- [ ] Require deterministic checks to pass in CI with outbound traffic blocked. Live scoring belongs to the subsequent live evaluation.

Evidence plan: Fixture provenance, machine-readable report, failing controls and human rubric. Link redacted artifacts from the AC-053 PR below. Record commands or steps, inputs, tested SHA and expected versus actual behavior. Distinguish fixtures from live results. Any failed criterion or missing live prerequisite prevents acceptance.

## Execution record

- Owner and branch: Unassigned
- Base and tested revisions: Not started
- PR and artifacts: Not opened
- Checks: NOT RUN
- Limitations and outstanding blockers: Verify prerequisites and external access at pickup.
- Review and acceptance: Pending
- Handoff: Verify the merged behavior before releasing dependents.

[Ticket rules](TICKET-RULES.md)
