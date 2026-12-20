# Owner-local Quick quota reservation proof

`npx vitest run tests/byok-budget-local.test.ts` executes the existing filesystem reservation against a temporary directory under the test runner. Each test uses fictitious owners and a fixed UTC clock; it does not load the operator's home, profile, grant, credentials, routes or a real provider.

- A group of 16 concurrent reservations for one owner yields one successful reservation. The private marker persists after re-importing the server module. The marker consumes the allowance, while an unrelated owner's allowance remains available.
- An expired previous-day approval cannot reserve anything after midnight UTC. A fresh same-day approval gets exactly one new reservation. Invalid, expired, cross-date and overlong approvals never reserve a unit.
- POSIX-only filesystem cases are skipped under native Windows; Aftercut's owner-local boundary requires a supported POSIX environment. Re-import demonstrates that availability is based on the marker rather than module memory, not an actual process-restart or host-scale test.

This is scope-specific evidence: it is not a billing ledger, a cloud/guest quota, provider acceptance or approval of AC-042. Exact account/provider qualification, independently reviewed limits, and real provenance remain to be proven under the ticket's prerequisites. No inference or deployment was used.
