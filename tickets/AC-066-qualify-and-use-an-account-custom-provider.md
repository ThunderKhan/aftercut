# AC-066 — Use an operator-provisioned custom provider in Studio

- Status: OPEN
- Priority: P2
- Owner: Unassigned
- Blocked by: [AC-047](AC-047-persist-workspace-settings-with-visible-consequences.md) (accepted account Settings carries model defaults, provider identity, verified account ownership and credential selection)
- Shared write scope: Custom provider Settings, operator endpoint registration, credential binding and the shared Quick inference boundary
- Source: [13.ROADMAP.MD](../docs/13.ROADMAP.MD) T10, [03.PRD.MD](../docs/03.PRD.MD) R11, R12, R14, [05.UI-UX.MD](../docs/05.UI-UX.MD), [11.AI-PIPELINE.MD](../docs/11.AI-PIPELINE.MD), [12.SECURITY.MD](../docs/12.SECURITY.MD), [completion crosswalk](../docs/evidence/RELEASE-COMPLETION-CROSSWALK.MD), [custom provider policy preparation](../docs/evidence/CUSTOM-PROVIDER-POLICY.MD)

## Outcome

A signed-in creator can name a custom provider, choose a model over an operator-provisioned connector, and use the existing saved-key and consent workflow. An unconfigured, unapproved or unavailable connector leaves the draft usable and explains the blocker. A successful qualified Quick request is identified by the real host/model, not the creator's alias.

## Scope

**Boundary** — Account-owned custom entries and model labels, approved exact HTTPS origin/path and model grant, a credential bound to the same account and endpoint revision, and the existing bounded Quick request and approval workflow. Use a local accessible monogram for custom aliases only. Ordinary users never provide an outbound URL or approve their own connection. Maintain the no-charge qualification policy, account ownership, no fallback, and explicit input consent.

**Out of scope** — Arbitrary URLs, custom headers or provider discovery, local/internal endpoints, guest use, implicit paid requests, Deep/vision behavior, third-party logos or publishing. This opt-in addition does not alter the original P0/core/extension release gates.

## Acceptance and evidence

- [ ] A verified owner opens Settings, selects an operator-reviewed custom model and binds an account key without revealing its value. Show the exact approved model, accessible local identity and meaningful unconfigured/unavailable states. Other accounts and guests cannot list or use that connection.
- [ ] Through an isolated owner-approved connector, validate the trusted destination and connected address with TLS and no redirects, preserve per-request consent and one-call limits, and return the real approved model in a valid Quick response. An unavailable, revoked, stale, foreign or otherwise unqualified route sends zero provider requests, neither falls back nor discloses credentials, and preserves the current draft.
- [ ] Recheck key replacement/removal/rotation constraints, budget, endpoint revision, access and sanitized acceptance artifacts. Hold any activation until independent security review and owner-authorized bounded evidence; offline examples and source checks cannot pass this gate.

Evidence plan: Redacted two-account Settings and adapter eligibility report, reconstruction of the approved owner/endpoint/revision/model grant, owner-authorized fictional Quick trace and explicit denial/no-fallback and redaction evidence. Record current source, privileges and cost limits from the approved provider. No live verification is authorized by this ticket.

## Execution record

- Owner and branch: Unassigned
- Base and tested revisions: Planning snapshot `8decd2570f7649ac88c4ab3c4b0b7d30cc18c274`; behavior not tested.
- PR and artifacts: [Custom policy preparation](../docs/evidence/CUSTOM-PROVIDER-POLICY.MD); no implementation PR.
- Checks: NOT RUN
- Limitations and outstanding blockers: The pure account catalog and server metadata guard cannot dispatch. Require verified Settings and key lifecycle, permission to operate an isolated egress path, qualified provider and explicit owner live approval before acceptance.
- Review and acceptance: Pending.
- Handoff: Keep custom unavailable until this slice passes. Retain the fixed-host lane and all existing release/security gates.

[Ticket rules](TICKET-RULES.md)
