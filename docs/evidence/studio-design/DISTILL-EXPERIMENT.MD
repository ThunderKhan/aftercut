# Studio design experiment

Goal: Help a creator choose a release angle, refine the words, and hand off exactly the copy they approve.

Source: Studio review at `287e536`, four owner-provided screenshots inspected privately, Impeccable Distill, First Principles, and [Aftercut's design system](../../08.DESIGN.MD). The screenshots are not assets in the experiment.

| Belief | Evidence and decision |
|---|---|
| The two-up comparison is necessary to compare titles | The screenshots repeat the same titles in two selectors, five rows, two cards, and the editor. There is no output dependency on those selectors. Show candidates once with the chosen row editable. |
| The release preview should precede technical provenance | The expanded receipt placed runtime metrics above the outcome; the audience view had no still. Metrics are useful later, not required to choose words. Put the artwork and actual copy first; keep exact fields and real provenance accessible elsewhere. This sample has no real receipt, so it reports no fake telemetry. |
| One large primary action after approval suffices | Copy, multiple formats, the local save button, and starting again competed in the screenshots. The shortest path from approved copy to the upload form likely starts with Copy. That's an assumption, not a user-study result: if first-time creators consistently hunt for Save instead, swap the hierarchy, not the controls. |
| Any saved key should make a model selectable | Source distinguishes stored status from verified readiness. Keep only configured and verified friendly names in the chooser; don't display IDs or the unavailable catalog. The experiment has one clearly simulated option, not a real grant. |
| A single visible composer implies a shared prompt | The normal composer protects separate private/public buffers and explicit intent. Retain that relationship. The circle is reserved for Send; use the stepper, not a circular text button, to revisit copy. |

## Alternatives and ballot

**Brief** — B1 one editor, independent buffers and a short destination, lowest friction; B2 add separate review/confirmation, more explicit but one more form; B3 private-first with a separate generation entry, cleaner initial view but one more decision. Verified display names only was fixed before voting.

**Titles** — T1 one shortlist with native edit in the selected row, comparison in place; T2 a two-column shortlist/edit desk, clear at wide widths but narrow at phone size; T3 a document-first editor with a Change title picker, visually spare but makes title choice harder to discover.

**Preview** — P1 artwork-first YouTube-like view with one Desktop/Phone control; P2 keep preview behind an inspector, helpful in cramped trays but hides the artifact; P3 render both views simultaneously on Desktop, helpful for comparison but repeats the image and copy.

**Handoff** — A1 Approve then Copy first, with Save and Download secondary; A2 prefer Save once approved, more continuity but this sample cannot persist real projects; A3 route handoff into one format picker, tidy but slower for the main copy task.

| Lane | Brief | Titles | Preview | Handoff |
|---|---|---|---|---|
| Integration | B1 > B3 > B2 | T1 > T2 > T3 | P1 > P2 > P3 | A1 > A3 > A2 |
| Titles | B1 > B2 > B3 | T1 > T2 > T3 | P1 > P2 > P3 | A1 > A3 > A2 |
| Fixture boundary | B1 > B3 > B2 | T1 > T2 > T3 | P1 > P2 > P3 | A1 > A3 > A2 |
| Preview | B1 > B3 > B2 | T1 > T2 > T3 | P1 > P2 > P3 | A1 > A3 > A2 |
| Browser capture | B1 > B3 > B2 | T1 > T3 > T2 | P1 > P2 > P3 | A2 > A1 > A3 |

B1 / T1 / P1 were unanimous; A1 won 4–1. No abstentions or runoff. Build those options only. The preview is inspired by a standard video watch layout, not an exact YouTube implementation. It contains no player controls or invented viewer, upload, or account stats. The local fictional Blue Hour still is Aftercut's existing proof asset.

## Try it (development only)

Start the normal local development server and open `/studio?experiment=1`. The unflagged workspace is unchanged. A second gate rejects the isolated sample route in production. In the sample, Choose model → GPT-OSS 20B → Use sample topic → round Send demonstrates the one-editor interaction without a request. Continue without a model also opens prepared copy with no request. Explore the shortlist; edit its title, description, hashtags, and tags. Review & export opens the watch preview. Switch Desktop/Phone, approve, then try Copy, Download, or Save in this tab. Copy and downloads are explicit local actions; Save retains a snapshot in React state, not a normal Studio draft. Editing invalidates export approval, and reset or reload clears the sample. Use fictional content only.

The smallest disproof test is a 320px keyboard pass and 1440px desktop pass: find all five options once; select and edit one; check identical content in both device views; approve; copy/export exactly that revision; change an edit and confirm approval is lost. Verify no API, auth, persistent store, external network, or production sample.
