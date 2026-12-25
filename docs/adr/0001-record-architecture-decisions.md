# 0001. Record architecture decisions

- Status: Accepted
- Date: 2026-12-25
- Implemented in: QAL-10

## Context

The project's decisions (stack, process model, database access, errors, CI, …) were made in tasks and PR descriptions. The code shows the result, not the reasons or the alternatives we rejected. A contributor, or a coding agent, changing something later can't tell a deliberate choice from an accident.

## Decision

We record architecture decisions as ADRs in `docs/adr/`, in Michael Nygard's format: Title, Status, Date, Context, Decision, Alternatives considered, Consequences.

- An ADR is never edited after merge, except to mark it `Superseded by NNNN`. A changed decision gets a new ADR.
- A task that makes an architectural decision adds its ADR in the same PR.
- The rules and the index are in [README.md](README.md). A test keeps the index in step with the files.

## Alternatives considered

- **Decisions only in PR descriptions**: rejected. They are hard to find, and they don't say which decisions still hold.
- **A wiki or the issue tracker**: rejected. It lives outside the repo, isn't reviewed with the code, and isn't available to every contributor.
- **One living architecture document**: rejected. Edited in place, it loses the history of why a decision changed.

## Consequences

- Good: the reasons and the rejected options stay next to the code, and reviewing a decision is part of its PR.
- Good: a superseded ADR keeps the old reasoning, so a reversal can be understood later.
- Bad: one more file in PRs that make a decision, and the discipline of not editing merged ADRs.
