# AC-050 candidate CSV: disconnected local evidence

The current Passport approves only the selected title and public text. This
slice does not add a format to it. No endpoint, browser action, network
request, dependency or settings change was made.

- `src/services/release-candidate-csv.ts` accepts a strict candidate-specific
  envelope for the matching approved/current revision. A future integration
  must establish owner-bound approval before constructing this envelope;
  matching input IDs independently do not authorize anything.
- Output contains only the five fixed strategy names and their titles. It
  preserves UTF-8 multilingual content, embedded delimiters, quotation and
  line breaks. It rejects formula-risk prefixes after screening Unicode
  variants and leading whitespace, and refuses ambiguous controls rather
  than rewriting title text. This is not a claim about all spreadsheet
  applications, file import options, or hostile spreadsheet execution.
- `npm test -- tests/release-candidate-csv.test.ts`: 16 passed. Independent
  fixture parsing checks decoded content; negative tests cover unexpected
  fields, unsupported versions/strategies, duplicate or wrong candidate
  counts, stale revisions, and formula-like input. Scoped ESLint passed.
  No spreadsheet was launched and only synthetic data was used.

AC-050 remains open. AC-031 and AC-034 are still required before real
candidate-level approval, versioned selection, and browser file-download
tests. Existing selected-title JSON v1 and visible formats are unchanged.
