# 0017. Releases

- Status: Accepted
- Date: 2026-12-26
- Implemented in: QAL-16

## Context

Our own deploy needs numbered artifacts, and API users need to know what changed between versions. The project is open source, so anyone can pull what we publish, but we don't design or test for self-hosters' upgrade paths. The release process should need nothing beyond GitHub.

## Decision

- **One product version** in semver, the `version` of `apps/server/package.json` and `apps/web/package.json`, which must always be equal (a test checks it). It's what Sentry's release and OpenTelemetry's `service.version` report. Before 1.0.0, a minor version may break.
- **A version bump is its own small PR.** After it merges, the maintainer pushes a tag `vX.Y.Z` on `main`.
- **The tag starts [`.github/workflows/release.yml`](../../.github/workflows/release.yml)**:
  - it fails unless the tag matches both versions and its commit is on `main`;
  - it builds both images from the existing Dockerfiles (amd64 only) with the plain docker CLI, and pushes them to GHCR as `X.Y.Z` and `latest`;
  - it creates a GitHub Release with GitHub's generated notes (from merged PR titles), with no files attached.
- **Least privilege**: `packages: write` and `contents: write` exist only in this workflow, each in the one job that needs it. CI stays read-only.
- **The self-hosting compose runs the published images** (`QALIB_VERSION`, default `latest`). An override, `compose.build.yaml`, builds from source; CI uses it, so PRs test the images they change.

Details: [releases.md](../releases.md), [self-hosting.md](../self-hosting.md#with-docker).

## Alternatives considered

- **A version per app**: the server and the web app ship and are deployed together; two versions would only add a compatibility matrix.
- **release-please, semantic-release or changesets**: they automate the bump and the changelog, but add a tool, a commit-message or changeset convention, and a bot PR. A two-line bump PR and GitHub's generated notes are enough for now.
- **Releasing on every merge to `main`**: no deliberate moment to decide what a version contains, and a version number for every PR.
- **Docker Hub**: another account and secret to manage. GHCR uses the workflow's own `GITHUB_TOKEN` and lives next to the code.
- **The docker/\* actions** (login, buildx, build-push): more third-party code to pin and trust, and they add provenance attestations by default. The runner already has Docker.

## Consequences

- Good: a release is one PR and one tag; the image tag, the Sentry release and `service.version` always agree; nothing is published from unreviewed code.
- Good: anyone can run a released version without building it.
- Bad: tagging is manual, and nothing stops a tag from pointing at a broken commit other than CI on `main`.
- Bad: `latest` moves to whichever tag was pushed last, and images are amd64 only, with no SBOM or attestations.
- Bad: the release workflow can only be tested by releasing.
