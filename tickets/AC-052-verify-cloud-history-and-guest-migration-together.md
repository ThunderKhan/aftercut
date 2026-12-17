# AC-052 — Verify cloud history and guest migration together

- Status: OPEN
- Priority: P2
- Owner: Unassigned
- Blocked by: [AC-046](AC-046-manage-profile-and-delete-an-account-safely.md) (account cleanup), [AC-047](AC-047-persist-workspace-settings-with-visible-consequences.md) (preferences and import), [AC-048](AC-048-publish-a-searchable-in-app-guide.md) (documented flows), [AC-051](AC-051-deliver-pdf-and-verify-six-passport-outputs.md) (complete approved outputs)
- Shared write scope: T12 cross-store regression, compatible migrations and policy fixes
- Source: [13.ROADMAP.MD](../docs/13.ROADMAP.MD) T12, [03.PRD.MD](../docs/03.PRD.MD) R05, R08, R09, R10, R11, [04.TRD.MD](../docs/04.TRD.MD), [06.QA.MD](../docs/06.QA.MD), [10.CONTRACTS.MD](../docs/10.CONTRACTS.MD), [12.SECURITY.MD](../docs/12.SECURITY.MD)

## Outcome

Reconcile local and cloud revision lineage, Tiptap, retained assets and preferences. Confirm immutable restore, forks and import preserve identity and approval boundaries after integration.

## Scope

**Boundary** — T12 cross-store regression, compatible migrations and policy fixes. Confirm paths and coordinate overlapping writes before editing.

**Out of scope** — A merge engine or new synchronizer.

## Acceptance and evidence

- [ ] Import an older guest history twice, restore an earlier revision, fork it, edit in two sessions and export after fresh approval. Verify parent linkage, owner checks and cleanup.
- [ ] Race imports, stale saves and account deletion. Reject foreign snapshots or asset references without duplicate rows, orphaned objects or lost local work. Preserve backward compatibility.
- [ ] Demonstrate reversible migration on isolated accounts and verify the older reader still handles supported records.

Evidence plan: Multi-session traces, property seeds, migration rehearsal and row counts. Link redacted artifacts from the AC-052 PR below. Record commands or steps, inputs, tested SHA and expected versus actual behavior. Distinguish fixtures from live results. Any failed criterion or missing live prerequisite prevents acceptance.

## Execution record

- Owner and branch: Unassigned
- Base and tested revisions: Not started
- PR and artifacts: Not opened
- Checks: NOT RUN
- Limitations and outstanding blockers: Verify prerequisites and external access at pickup.
- Review and acceptance: Pending
- Handoff: Verify the merged behavior before releasing dependents.

[Ticket rules](TICKET-RULES.md)
