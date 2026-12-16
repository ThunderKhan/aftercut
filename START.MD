# START.MD

1. **First, read [ENGINEERING.MD](ENGINEERING.MD) from beginning to end.** Read the actual file, not a summary or excerpts. Do this before planning or editing. If you cannot read the whole file, stop and report the blocker.
2. Read [AGENTS.md](AGENTS.md). Select, read and apply the relevant skills under [`.agents/skills/`](.agents/skills/). Use the exact `SKILL.md` and its relevant companion files; do not load unrelated skills.
3. Read the [docs index](docs/01.INDEX.MD) and only the approved specs relevant to the task. Before editing, check the current branch, HEAD, working tree and relevant open PRs. Preserve unrelated work.
4. For ticket creation or reslicing, use [`to-tickets`](.agents/skills/09-engineering/to-tickets/SKILL.md) with the [rules](tickets/TICKET-RULES.MD), [format](tickets/TICKET-FORMAT.MD) and [approved roadmap](docs/13.ROADMAP.MD). The tracker for this workflow is the root `tickets/` folder, not GitHub Issues.
5. For implementation, work only on the authorized ticket. Verify its prerequisites against the base branch, state how you will prove its outcome, and keep implementation, evidence and review in one PR. A backlog entry is not permission to implement, publish, merge or deploy.

The folder starts with workflow documentation only. Do not generate a starter backlog, create GitHub Issues or scaffold application code unless requested.
