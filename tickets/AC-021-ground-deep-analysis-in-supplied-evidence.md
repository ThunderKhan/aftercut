# AC-021 — Ground Deep analysis in supplied evidence

- Status: BLOCKED
- Priority: P1
- Owner: Codex
- Blocked by: [AC-019](AC-019-read-private-txt-and-srt-sources.md) (normalized text cues), [AC-020](AC-020-extract-an-artwork-palette-locally.md) (validated artwork)
- Shared write scope: POST /api/context, Deep analysis and Evidence Lens
- Source: [13.ROADMAP.MD](../docs/13.ROADMAP.MD) T04, [03.PRD.MD](../docs/03.PRD.MD) R02, R04, R12, [05.UI-UX.MD](../docs/05.UI-UX.MD), [10.CONTRACTS.MD](../docs/10.CONTRACTS.MD), [11.AI-PIPELINE.MD](../docs/11.AI-PIPELINE.MD), [12.SECURITY.MD](../docs/12.SECURITY.MD)

## Outcome

Generate a versioned context from normalized inputs. Display facts with resolvable source references, visual observations, themes, tone, audience hypotheses, constraints, palette and unknowns separately.

## Scope

**Boundary** — POST /api/context, Deep analysis and Evidence Lens. Confirm paths and coordinate overlapping writes before editing.

**Out of scope** — Applying editorial review or silent text fallback.

## Acceptance and evidence

- [ ] Run text-only and consented vision fixtures plus a bounded real supported-model probe. Follow a fact to a cue, and distinguish a palette observation from inference. Cache by owner, input revision and capability.
- [ ] Reject unknown evidence IDs and cross-owner reuse. Require explicit consent to downgrade unsupported vision. A failed analysis leaves inputs intact.
- [ ] Verify the owning contracts and run applicable lint, type, test, build and secret checks. For visible changes check keyboard, focus, phone layout and reduced motion.

Evidence plan: Source mapping and cache isolation tests, live capability result and rendered report. Link redacted artifacts from the AC-021 PR below. Record commands or steps, inputs, tested SHA and expected versus actual behavior. Distinguish fixtures from live results. Any failed criterion or missing live prerequisite prevents acceptance.

## Execution record

- Owner and branch: Codex · `ac/AC-021-evidence-tempo-port`
- Base and tested revisions: Tempo main `282ca6f8dcc804147971af08d9c5607ee565e172` plus this source port; prior local-evidence implementation `62f3b4c6f1e5deed42aebf3f604a4a5d3978efe3`
- PR and artifacts: [Tempo port branch](https://github.com/ThunderKhan/aftercut/tree/ac/AC-021-evidence-tempo-port) · [original evidence branch](https://github.com/ThunderKhan/aftercut/tree/62f3b4c6f1e5deed42aebf3f604a4a5d3978efe3) · [scoped evidence projection](../src/services/local-evidence.ts) · [local Evidence Lens](../src/browser/guest-evidence-lens.tsx)
- PASS — `tsc --noEmit --incremental false` and `git diff --check` on the exact Tempo main source with this overlay. The evidence service is byte-identical to the original implementation; the UI is mounted within the existing private-input disclosure.
- NOT RUN — Source-resolution fixtures, actual browser, consent/vision behavior, provider eligibility/probe, and full tests; deferred.
- Limitations and outstanding blockers: No authorized supported-model call and no live evidence. The lens is a read-only, v1 browser inventory: exact data, parsed cues, measured palette, supplied protections, unvisited URLs and unknowns. It performs no model inference, provider downgrade or transfer, exposes no POST /api/context route, and does not satisfy Deep acceptance.
- Review and acceptance: Blocked on supported-model and consented-vision evidence plus batch review; this branch does not alter any preview or main.
- [Offline Deep text-contract overlay](https://github.com/ThunderKhan/aftercut/tree/ac/AC-021-deep-text-contract) on `8dd955cb2368f34ad0f3d1eeec820cf58b335305`: [pure evidence proposal validator](../src/services/deep-evidence-contract.ts). Binds explicit source selection to the current owner, project, revision and local capability. Literal excerpts must match selected stored text; interpretation references are restricted to the same text set, and measured palettes are separate local observations.
- PASS — Targeted `tsc --noEmit --incremental false` with a scratch config including the new module and its imports, plus `git diff --check` on the source. No test suite, provider payload or UI run.
- The overlay is a standalone validation seam, not a transport or route. It has no provider, identity, credentials, URLs to fetch, persist/send behavior or actual analysis. A text-bound proposal remains unverified and review-required. No release gate or vision prerequisite was cleared.
- Handoff: The local resolver rejects unknown or ambiguously identified sources and mismatched owner/project/revision/capability tuple. Use the inventory as a provenance aid only. Do not release Deep dependents based on this branch.

### Account text analysis preparation

- [Server-only analysis packet](../src/server/deep/text-analysis.ts) on base `13f78243e2bbb40f9aa8c4541cbf60131922f706`. It requires a current verified account and AAL2 Data API session, exact AC-022 analysis reservation, provider-and-model qualification for text analysis, a fresh durable single-worker claim, and consent that pins the project language and the digest and revision of every selected owned normalized text row. The data envelope uses request-local aliases, not stable owner/project/source IDs; original text is transferred only if the future adapter sends this expressly selected slice. No vision, URL retrieval, unselected text, credential, automatic downgrade, or Quick/sample fallback.
- The parser rechecks the latest owner, policy, stage, source and deadline binding, caps actual input/output usage and provider content, and resolves literal excerpts and interpretation references against the exact owned rows. Output is a private, unapproved Genome proposal, not an analysis receipt or released kit. Only the later transaction may commit the proposal and issue a current AC-022 Genome head. Provider-specific response verification, private-source repository provisioning, atomic claim/commit, consented vision and live supported-model evidence are still blocked. No route or user-visible stage changed. NOT RUN — tests, provider requests and deployment are deferred by the owner.

- PASS — Static TypeScript, scoped ESLint, provider import boundary, ticket graph, secret scan and staged whitespace checks on this overlay. This does not qualify any provider or prove live behavior.

[Ticket rules](TICKET-RULES.md)
