# AC-012 · Local Quick recovery handoff

This change implements a browser-safe coordinator around the AC-011 local adapter. There is no network client, paid provider, background worker, external fallback or deployment in this ticket. The coordinator is one instance per local guest editor session; its in-memory operation records are scoped to project ID plus input revision. They are not a production billing or cross-tab idempotency store.

## Closed seam

- Instantiate `createQuickRecovery<QuickProject>` with the local adapter, an owned-project revision reader and the atomic `commitIfCurrent` transaction. The adapter echoes the coordinator's `requestId` in the v1 release receipt. Do not wire this to a paid/live adapter or substitute an unverified process-memory ledger.
- The historical development panel used `useLocalQuickRecovery`, a deterministic fixture adapter, the owned guest revision reader and the existing kit CAS. The current Studio does not serve this fixture as production generation. It emits no simulated failure/stage and does not treat generic `INVALID_RESPONSE` as repairable. A normal Quick operation calls the local adapter once. The adapter must distinguish structural-only failure from rejected provenance, stale projects and other invalid responses; only `kind: "invalid-structure"` permits one repair. The same project snapshot and request ID are reused. Do not retry invalid evidence, pass raw provider responses to the UI, or fall back to another provider.
- Exact duplicates coalesce or replay a settled result. An explicit retry is allowed once only on `kind: "not-dispatched"` with `UNAVAILABLE` or `RATE_LIMIT` (or an unavailable revision read before the first dispatch). These cases certify nothing was sent. A timeout, cancellation, ambiguous dispatch, invalid receipt, failed repair or stale revision never resends automatically.
- `start`, `retry`, `cancel`, `getState` and `subscribe` expose actual stages and one stable request ID. An old/cancelled result does not enter the editor. The store's single-transaction compare-and-write is mandatory before `succeeded`. Prior drafts remain untouched on failure.
- AC-013 consumes `RecoveredQuickKit` (`Extract<ReleaseResult, {ok:true}>`) from the saved success, not any pending attempt or error payload. It edits the kit separately and must compare current approval and input revision before AC-014 copies or exports anything.

## Offline coordinator verification

Run `npm test -- tests/quick-recovery.test.ts`. Ten synthetic deterministic cases cover one ordinary call, duplicate replay and pinned inputs, one structural repair, a second malformed response, a confirmed pre-dispatch outage, explicit single retry, rejected receipt IDs and redacted failures, stale compare-and-write, timeout/cancellation with a late receipt, and persistence failure. The tests use existing fictional receipts and assert no fetch; they are not a real provider trial or a durable billing ledger.

Browser runtime acceptance remains open: prove the real AC-011 path with authorized inputs, bounded dispatch, stable request IDs, and retention of the prior draft. The current owner-only BYOK integration is deliberately one attempt and does not inherit a local fixture retry budget. Nothing here enables retries or production fixtures.
