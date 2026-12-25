# 0013. CI: jobs by purpose and one gate

- Status: Accepted
- Date: 2026-12-25
- Implemented in: QAL-8, QAL-7, QAL-19

## Context

Every PR and every push to `main` must be checked, with failures that show what broke. New jobs will be added over time, and a skipped required check counts as passing in GitHub.

## Decision

- **GitHub Actions**, one workflow, [`.github/workflows/ci.yml`](../../.github/workflows/ci.yml), with jobs by purpose: `quality`, `test`, `build`, `e2e`, `docker`.
- **One gate job, `ci`**, the only required check: it needs every other job, runs with `if: always()`, and passes only if every result is `success`.
- **Supply chain**: third-party actions pinned by commit SHA, images by digest; read-only token permissions.
- **Tests against a real PostgreSQL**, as a role that is not a superuser.

## Alternatives considered

- **One big job**: no signal about what failed, and everything reruns.
- **Requiring each job in the ruleset**: every new job needs a ruleset change, and a skipped job would count as passing.

## Consequences

- Good: a new job only needs adding to `ci.needs`; permission problems show up in CI first.
- Bad: pinned SHAs and digests need updating by hand, and each job installs and builds on its own.
