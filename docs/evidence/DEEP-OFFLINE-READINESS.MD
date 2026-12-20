# Deep mode: offline readiness boundary

Base: `9e49b3d7c5f9e28f0c1a039e7e5b9c6ab8d65c83`. This slice hardens the existing
offline seams for [AC-021](../../tickets/AC-021-ground-deep-analysis-in-supplied-evidence.md)
and [AC-022](../../tickets/AC-022-approve-creative-genome-and-finish-deep-generation.md).
It does not change either ticket’s status or add a route, provider request, or
mode switch. The local Evidence Lens is an inventory, not model analysis.

## Guarded locally

- Review rejects a selection of over 64 unique references or more than 64 KiB of
  selected UTF-8 text. It never clips a source or pulls in nearby text. Only the
  selected source can substantiate an excerpt; palettes remain measurements, not
  evidence of scenes, subjects or mood. Unopened links are not read.
- Proposal output is bounded to 64 excerpts, 32 interpretations, and 16 unknowns
  with 1,600 UTF-16 code units per field. These are local review bounds, not
  provider token/byte allowances or permission to share anything.
- Both the pause-and-approve and explicitly continuous workflows pin source,
  context, and draft revisions. Final validation must read the result from
  the reserved generation request. Advisory findings cannot overwrite copy,
  and deterministic validation produces an editable draft, not export approval.

## Evidence

- PASS: `npm test -- --run tests/deep-evidence-boundary.test.ts tests/deep-workflow-local.test.ts`
  (9 fictional cases). Includes selected subtitle and creator-text provenance,
  separate measured colors, Unicode byte limits, wrong and cross-owner source
  refusal, paused approval after an edit, continuous consent, a wrong generation
  receipt, a Quick result refusal, and bounded advisory retry.
- PASS: scoped ESLint, `npm run check:imports`, and `git diff --check`.
- Browser smoke was not obtained in this scratch: Chromium exited before it
  opened a page. No browser product assertion or live probe was run by this slice.

## What still blocks live Deep

1. Establish owned, revision-pinned inputs and consent to send the selected
   material to the exact model. Guest inventory is not account authority.
2. Qualify the exact provider/model and account for all three stages, limits,
   and retention; separately prove consented vision or require an explicit
   text-only choice. Do not silently fall back to Quick or downgrade from vision.
3. Implement and verify atomic run, revision, and allowance handling, then wire
   the actual stage UI and run bounded, authorized tests with fictional input.
   One successful Quick request is not proof of the Deep pipeline.
