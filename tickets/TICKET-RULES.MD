# TICKET-RULES.MD

**One ticket. One PR. One demonstrable outcome.** The root `tickets/` directory holds individual tickets. [The approved roadmap](../docs/13.ROADMAP.MD) defines scope and gates; do not treat its rows as completed work or as permission to begin.

## Create and split

- Read [START.MD](../START.MD) and explicitly use [`to-tickets`](../.agents/skills/09-engineering/to-tickets/SKILL.md) when drafting a breakdown. Apply the skill's dependency and slicing guidance, but use this repository's Markdown tracker and [format](TICKET-FORMAT.MD). Do not run tracker setup or publish GitHub Issues by default.
- Build the smallest outcome that can be demonstrated end to end across the layers it actually needs. Do not split by frontend, API and database unless the work is a separately verifiable prerequisite.
- Preserve the roadmap's `T01`–`T14` IDs. When splitting a roadmap item, use stable child IDs such as `T04-01` and `T04-02`, explicitly record which children satisfy its gate, and never reuse an ID.
- State what proves the outcome and what is out of scope before work begins. For a wide breaking change, use expand → migrate → remove, with a compatible and testable result after each merge where possible.

## Dependencies and parallel work

- List only real blockers: an accepted contract, schema, prerequisite behavior, or decision without which this ticket cannot meet acceptance. Name the exact ID and needed outcome. Preference or numbering is not a dependency.
- Verify IDs exist or explicitly reference approved roadmap gates; reject self-dependencies and cycles. A blocker closes only when the required behavior is available on the intended base and its evidence is verified. An open PR or progress label is not enough.
- Parallelize only unblocked tickets with compatible contracts and non-overlapping changes. Coordinate shared writes first: manifests, migrations, schemas, CI, the app shell and global styles. If a real dependency or collision exists, serialize the work or split it.

## Implement, review and close

1. Start one authorized ticket from current upstream. Use a dedicated branch; signal shared edits in the work or PR. Do not create a separate claim or status PR.
2. Keep the PR self-contained. Include acceptance and regression evidence, the tested revision, and anything not run. Keep follow-up work separate unless the user authorizes a scope change.
3. Use OPEN, IN_PROGRESS, IN_REVIEW, DONE, BLOCKED or DEFERRED. Mark a ticket DONE only when the PR is merged and required evidence and review are satisfied. Do not self-approve or merge without authorization.
4. After merge, sync, verify the completed outcome on the base, and identify the next eligible ticket without automatically starting it.

## References

[VSPH tracker](https://github.com/vsph-global/vsph-leads/blob/main/docs/tickets/README.md) · [VSPH parallel rules](https://github.com/vsph-global/vsph-leads/blob/main/docs/tickets/PARALLEL.md) · [Splitting User Stories](https://www.humanizingwork.com/the-humanizing-work-guide-to-splitting-user-stories/) · [Small Changes](https://github.com/google/eng-practices/blob/master/review/developer/small-cls.md) · [Issue Dependencies](https://docs.github.com/en/issues/tracking-your-work-with-issues/using-issues/creating-issue-dependencies) · [Parallel Change](https://martinfowler.com/bliki/ParallelChange.html)
