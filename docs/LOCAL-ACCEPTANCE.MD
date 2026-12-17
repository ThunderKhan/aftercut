# Aftercut: owner-run local acceptance

Source baseline: [`87fd6d4`](https://github.com/ThunderKhan/aftercut/commit/87fd6d45e28ebb7ea983f0d63b83ac7e28987f42).
Record the actual revision with `git rev-parse --short HEAD`. These are
expected observations, not test results. Run only the part you intend to
review. Use synthetic project details and keep all account checks and
notes private. This checklist does not authorize infrastructure changes.

## 1. Windows Guest Studio — no login, key or AI provider

Start with [README setup](../README.md#run-locally), then use the port printed
by `npm run dev` (normally `http://localhost:3000`). Keep the same browser
profile and origin when reopening a draft. The [guest walkthrough](LOCAL-PREVIEW.MD#what-to-show)
has the longer steps; if you use port 3002 there, stop it before starting WSL.

| Check | Expected observation | [PRD](03.PRD.MD) |
|---|---|---|
| Open the labeled preview at `/#guest-preview`, then open `/studio/new`. Create a disposable song or film draft, write your own copy and reopen it from `/studio`. | The preview does not create a draft. The new project starts without example copy and your saved writing reopens in the same browser. No sign-in, provider key or provider request. | R01–03, R10, R14 |
| Select a title, edit the description, and check Release Lens in both desktop and phone layouts. Switch light/dark in Settings if checking Studio appearance. | The Lens is a local preview, not an engagement forecast. Keyboard controls have visible focus, narrow layouts remain usable, and reduced-motion preferences are respected. | R05–07, R11, R14 |
| Try copy/download before approval. Choose **Approve revision**, then copy and open the actual TXT, Markdown and JSON files in your downloads. Change a field and save. | Before approval and after an edit, actions are disabled until the current revision is approved. Files and clipboard contain the selected title, description, hashtags and video tags only (plus the JSON version marker). A “download requested” message alone is not proof. | R05, R08 |
| Add a synthetic private context note that cannot be mistaken for a public field. Check the draft and approved exports, then visit `/docs` while signed out. If a previously saved guest sample is already present, check that it can still be opened and that an out-of-date sample does not export as current. | No private note, source text or artwork appears in approved downloads. Saved work is not removed. The guide is accessible without login and does not link to a standalone sample page. | R01, R05, R08, R13–14 |

Stop this lane if a new draft receives example copy, a preview is presented as real AI,
export works without current approval, or a private field appears in an export. A guest pass
supports local workflow only; it does not satisfy live P0.

## 2. WSL/Linux account preview — only where already authorized

Use the [operator runbook](LOCAL-OWNER-SETUP.MD) for setup. Do not provision a
project, enable a provider, apply SQL or add accounts just to mark a row done.
The source is closed by default. Start with no provider permission and mark
missing prerequisites **BLOCKED**, not **PASS**.

| Check | Expected observation | [PRD](03.PRD.MD) |
|---|---|---|
| Unconfigured/default: open `/studio/generate` and account entry without a grant. If the dedicated Google lane is already qualified, sign in as account A and check `/studio/account` before completing the Supabase authenticator step. Then verify through `/login/mfa` and recheck access. | Unconfigured generation does not send a request or serve a sample. An initial sign-in alone cannot open account drafts; authenticated draft access also needs the verified Supabase second factor and the separately provisioned storage gate. | R02, R10, R12, R14 |
| With verified storage, create, edit and reopen one synthetic draft from `/studio/account`. In two tabs of A, save a newer revision in one tab before saving the older edit in the other. If the optional reviewed-copy lane is already approved, explicitly review then copy one guest draft. | Only topic, format and language are saved. The older edit is not silently written over the newer version. Guest copy does not happen on sign-in; a repeated copy of the same reviewed input refers to the same account draft. The original stays in the browser. No files or kits are copied. | R09–10, R14 |
| **Only if B is an independently authorized disposable account on the same isolated project,** use separate browser profiles for A, B and signed-out access. After B verifies its own second factor through an already approved path, check normal account views under each identity. Also sign out A and recheck access. | A sees only A’s synthetic drafts; B sees only B’s; signed-out access shows neither. If Settings was separately qualified, each sees only its own saved-key state; no copying keys or checking a provider for B. The single-owner MFA setup cannot enroll B on A’s behalf. This UI check does not establish direct database/API isolation. | R09–12, R14 |
| **Only with an active independently qualified no-charge grant:** on A, use **Check account access** in `/studio/generate`. Select the exact granted host/model. If you choose to send, review the proposed fields and consent to one request with a non-sensitive public topic. | The result shows the actual host/model and five title choices with editable release fields. It is transient, not a saved account draft. **Approve for export** enables copy and TXT/Markdown/JSON for that tab’s revision; an edit clears approval. If the provider fails, expect an error and no sample or fallback. Check the provider’s usage privately before another attempt. | R02–03, R05, R08, R12, R14 |

Stop if one account can see another’s data, a write is ambiguous, a result shows
an unexpected host/model, or cost/terms/allowance are unclear. Do not resend an
ambiguous write: recheck the owned view. Do not intentionally run out the live
provider budget, clear its marker, or treat a timeout as zero usage. Settings
can show a key as **saved** without checking whether the provider accepts it.

## What this does not accept

- [AC-017](../tickets/AC-017-verify-the-live-p0-submission.md) still needs the
  authorized reviewer URL, genuine **guest** inference and the deployed
  recording. Local account inference is not guest inference.
- [AC-056](../tickets/AC-056-verify-security-and-recovery-across-the-core.md)
  still needs separate API and storage isolation, session, key lifecycle,
  retention, recovery and privacy evidence on the approved environment.
- [AC-057](../tickets/AC-057-accept-the-core-release-on-a-verified-deployment.md)
  still needs integrated [QA](06.QA.MD), verified deployment and the P0–P2 exits.
  This checklist does not certify Deep, private asset retention, cloud history,
  PDF/CSV, Pages or Relay.

## Private failure note

Keep this locally. Use the visible error label or a paraphrase, not console
dumps, payloads, URLs containing IDs, key status identifiers, or network traces.

```text
Revision / browser:
Lane + checklist row:
Result: FAIL | BLOCKED | NOT RUN
Safe steps (public route path, synthetic data category only):
Expected:
Observed (short, redacted):
Stopped before / next safe action:
```

Do not include credentials, MFA codes, cookies, account/project IDs,
provider payloads, raw drafts, exported content, screenshots or recordings
of account pages. This guide sends nothing and asks for no external report.
