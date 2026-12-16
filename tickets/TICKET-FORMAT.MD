# TICKET-FORMAT.MD

Copy this structure into `tickets/<ID>-<slug>.MD` only when ticket creation is requested. Replace the placeholders; this file is not a ticket.

~~~markdown
# <ID> — <single demonstrable outcome>

- Status: OPEN
- Roadmap: <Tnn and gate, or explicit approved exception>
- Blocked by: <exact ticket IDs and required outcomes, or None>
- Owner / branch / PR: <Unassigned until work starts; fill in as applicable>

## Outcome
<State who benefits and describe the observable result in one or two sentences. Link the owning spec.>

## Scope
- In: <what this slice changes>
- Out: <adjacent work intentionally deferred>
- Shared paths or contracts: <expected overlap, or None>

## Acceptance and proof
| Acceptance criterion | Verification command or manual steps | Expected result |
|---|---|---|
| <observable behavior or falsifiable gate> | <how to exercise it> | <what proves it> |

## Evidence
<At review: tested revision, actual results, artifact links, and failures or checks not run.>
~~~
