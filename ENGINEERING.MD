# ENGINEERING.MD

## Authority and intent

Build Aftercut as an environment where engineers and coding agents can ship independently with verifiable quality. The codebase is inherited memory; verification tools are hands and eyes. Embed judgment in architecture and mechanical constraints rather than repeated review comments.

Read [AGENTS.md](AGENTS.md) for agent conduct and [docs/01.INDEX.MD](docs/01.INDEX.MD) for approved product specifications. This handbook governs the SDLC; it does not expand product scope. MUST denotes mandatory requirements. Proposed tooling is not evidence of implementation.

## 1. Inverted pyramid of constraints

Prefer the strongest feasible enforcement, in order:
1. Architecture and APIs: make correct behavior natural and invalid behavior difficult or impossible to express.
2. Types, schemas, static analysis, lint and CI: mechanically reject precise violations.
3. Agent rules and skills: reserve prose for genuine judgment calls.
4. Human review: never leave recurring corrections solely in ephemeral comments.

Promote repeated failures upward. Do not add prose when a mechanical check works. Prefer deleting a bad example to documenting how to avoid copying it.

## 2. Grounded repository audit

Before recommending changes, inspect actual source, Git history (including reverts/fixups), CI/lint configuration, development and test entry points, and all agent instructions (AGENTS.md, CLAUDE.md, .cursor/rules, skills and prompt docs where present). Cite paths, counts, commands and examples. Record absent components explicitly; do not invent findings.

Modes: audit-only; audit + propose plan then wait (default); audit + implement approved high-leverage quick wins. Optional inputs: recent mistakes/review comments, high-churn features and painful subsystems. Infer only from evidence when unspecified.

### 2.1 Codebase as memory

- Search for viral patterns: eslint-disable, @ts-ignore, @ts-expect-error, #[allow(...)], # noqa, type-ignore comments, legacy workarounds and unsafe APIs. Inspect context; justified exceptions are not automatically defects.
- Trace recent mistakes to neighboring examples and contracts an agent would have inherited. Repair the root example before adding instructions.
- Identify 3–5 foundational cleanups where evidence supports them: delete obsolete patterns, replace unsafe APIs or ban precise anti-patterns mechanically. Do not manufacture findings to meet a count.
- When introducing a check, eliminate existing violations in its scope and enforce it in CI; do not leave suppressions as copyable examples.

### 2.2 Hands and eyes

Audit whether an unfamiliar agent can cold-start the app, reach the changed behavior and observe results. Identify missing runtime feedback, not just missing tests. Select one high-churn subsystem and design a concrete verification path: small driving CLI, concise feature/entry-point map, deterministic fixtures, direct navigation and reviewable artifacts. Cold-start the tooling and verify it exercises the exact target.

Match proof to domain: UI user-flow screenshots/video, accessibility and relevant performance traces; pipelines golden input/output and schema checks; distributed workflows telemetry and delivery traces. A build or mocked test alone does not prove live behavior. For Aftercut, prioritize guest topic-to-kit, real provider probe, editing/locking, export and failure recovery. Never expose credentials or unpublished assets in evidence.

### 2.3 Selective formal verification

Inspect state-heavy flows (auth, sync, notifications, billing, distributed delivery) and intricate algorithms. Select 1–2 high-value candidates; skip ordinary CRUD/UI where cheaper checks suffice. Layer example tests, property-based tests, state-machine models and formal tools only when risk justifies cost. Consider TLA+, Alloy or P for async/state machines; Kani/Verus for Rust, CBMC for C, Dafny or Lean/Rocq/Isabelle for suitable algorithms if those stacks arise. Do not introduce them by default.

Aftercut candidates (design hypotheses, not audit findings): lock/regeneration/revision invariants; guest import and Relay idempotency. Choose after inspecting implementation. Use property-based TypeScript tests where appropriate; model concurrency only when necessary. Render user-perspective statecharts for review alongside runtime evidence when transitions are difficult to understand.

### 2.4 Agent instruction audit and ablation

Inspect all instruction files for stale paths, contradictions, deleted code references and duplication of mechanical checks. Promote enforceable rules to architecture/CI; retain judgment in prose. Select 1–3 costly or questionable rules and compare representative tasks with/without each under comparable conditions. Measure correctness, regressions, review effort, latency and context/tool cost. Preserve mandatory security and authorization boundaries in every variant. Delete ineffective redundant guidance only with evidence and approval; record results.

### 2.5 High-trust feedback loop

Choose one bounded loop: triage-to-evidence (report → reproduce → fix proposal → evidence → release → post-release signals), or autonomous low-risk internal lane with explicit authorization and release gates. Aftercut default proposal: triage-to-evidence for guest generation/export. Record reproduction fixture, expected/actual behavior, request ID, regression test, reviewable artifact and post-release check. No autonomous public deployment without authorization.

Meta-loop: recurring failure → inspect inherited example → remove/repair pattern → tighten API/type/check → improve verification harness → measure recurrence. A second repeated correction triggers a durable check per AGENTS.md.

### Audit deliverable

Concise file-referenced report covering 2.1–2.5, observed gaps, proposed evidence and prioritized 3–5 tasks by leverage versus effort (fewer if evidence warrants). Ask which slice to start unless approved quick-wins mode applies. Distinguish observed facts, hypotheses and recommendations.

## 3. Execution protocol

1. Specify evidence before modifying code: exact command, artifact, expected observable result and failure condition.
2. Inspect Git status and owning specs; preserve unrelated work. Reproduce the issue before fixing where feasible.
3. Fix the root cause; eliminate all confirmed instances within authorized scope. New lint/static rules require zero outstanding violations in scope and CI enforcement.
4. Prefer the smallest correct change. No speculative layers or dependencies. Never replace mechanical enforcement with prose.
5. Cold-start new verification CLI/scripts/maps from a clean setup; demonstrate the exact changed behavior.
6. Ship small reviewable slices; include tests, docs and migration implications. Report actual evidence and blockers; never claim success from proxies.

## 4. Aftercut engineering baseline

- Modular Next.js/TypeScript monolith; typed domain contracts and Zod at trust boundaries. Keep UI, application services, repositories and provider adapters separate; no speculative distributed services.
- Quick/Deep inference, capability-aware provider registry, real provider/model provenance, bounded retries and explicit errors. No fabricated output, silent paid fallback or invented facts. Locks and stale revision checks enforced in code, not prompts.
- Guest IndexedDB; authenticated Supabase with RLS/private storage, explicit idempotent import, immutable snapshots and project forks. Enforce ownership server-side.
- Managed secrets server-only; BYOK encrypted for authenticated users and request-scoped for guests. No plaintext key responses/logs, arbitrary provider URLs or committed credentials. Validate uploads, sanitize outputs, bound quotas, honor retention and explicit publishing consent.
- Design authority: docs/08.DESIGN.MD. SVG-only provider/model marks, local sanitized assets and provenance, exact names, theme variants and accessible fallback. Responsive feature parity, keyboard access, reduced motion and open-source typography.
- Follow docs/13.ROADMAP.MD gates: P0 submission readiness, P1 differentiation, P2 complete core, P3 Pages/Relay. Completion-based product scope does not remove assignment deadline. No paid project-managed infrastructure without approval.
- Verification: lint, typecheck, unit/integration/E2E, build, secret scan; 30+ representative offline evaluation cases and bounded live probes. Record actual results; never invent scores. Verify provider quotas, platform limits and deployment eligibility before enabling.
- Keep public docs, README, contracts and owning specs synchronized with behavior. Update decisions when architecture changes; do not duplicate detailed specifications here.

### Studio output: production vs. guest examples

The landing page MAY offer one clearly labeled, opt-in Guest Studio preview. It MUST remain separate from project storage and inference. Do not serve new offline samples from other routes or workflows; existing saved guest work stays intact. Users may write their own release copy without inference. To generate user output, production Studio MUST use a configured real provider and MUST NOT serve sample, example, fictional, or prototype fixture output, even as a fallback. Show real provider settings. If the provider is unconfigured or unavailable, keep drafts editable and explain what blocks generation. Internal test fixtures are not user-facing.

The project owner connects their provider through approved settings and runs live and manual tests. Never put provider credentials in the repository, chat, or logs. Provider qualification, privacy controls, and release gates still apply.

## 5. Definition of done

Acceptance criteria met; direct evidence captured; regression checks pass; security/privacy and accessibility reviewed where affected; no unrelated changes or unexplained suppressions; docs updated; limitations and unverified behavior disclosed. Commit only authorized work in focused slices. A failed or unavailable check is not a pass.

## Attribution

SDLC framework adapted from the project owner's supplied commercial-kitchen/inverted-pyramid engineering prompt. Agent operating principles are separately attributed in AGENTS.md.
