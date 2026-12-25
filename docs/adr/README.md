# Architecture decision records

An architecture decision record (ADR) is a short note that records one architectural decision: the problem, what we chose, what we rejected and why, and what follows from it. The code shows _what_ we built; ADRs keep _why_, so a later change can start from the reasons instead of guessing them.

## Rules

- **One decision per file**: `NNNN-kebab-title.md`, numbered from `0001`, with the sections in [template.md](template.md).
- **Short and factual.** An ADR records a decision; it doesn't re-document the code. Link to the `docs/` pages that hold the details.
- **Never edited after merge**, except to set its status to `Superseded by NNNN`. A changed decision gets a new ADR that supersedes the old one.
- **One ADR in the same PR as the change.** A task that makes an architectural decision adds its ADR in that PR.
- **Date** is the date the decision was implemented in its current form (from git history). **Implemented in** lists the task keys (e.g. `QAL-6`).
- **No links to our Jira site** in the repo. Task keys are fine.

A test in `packages/config/test/adr.test.ts` checks the index below against the files.

## Index

| Number                                        | Title                         | Status   |
| --------------------------------------------- | ----------------------------- | -------- |
| [0001](0001-record-architecture-decisions.md) | Record architecture decisions | Accepted |
