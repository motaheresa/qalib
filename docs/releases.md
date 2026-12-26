# Releases

A release is a version number, two Docker images on GitHub's container registry (GHCR) and a GitHub Release with notes. Everything is done by GitHub: a tag starts [`.github/workflows/release.yml`](../.github/workflows/release.yml). Why it works this way: [ADR 0017](adr/0017-releases.md).

## Versions

- **One product version** for the whole of Qalib, in [semver](https://semver.org/) (`MAJOR.MINOR.PATCH`). It's the `version` of [`apps/server/package.json`](../apps/server/package.json) and [`apps/web/package.json`](../apps/web/package.json), and the two are always the same: a test (`packages/config/test/version.test.ts`) fails in CI if they differ. The packages in `packages/` are internal and stay `0.0.0`.
- The version is what Sentry's release (`qalib-server@<version>`, `qalib-web@<version>`) and OpenTelemetry's `service.version` report (see [Observability](observability.md)).
- **Before 1.0.0**, a minor version (`0.2.0`) may contain breaking changes; a patch (`0.1.1`) never does.

## How to release

1. **Bump PR.** A small PR, like any other task (`QAL-<n>` branch, commits and title), that changes `version` in both `apps/server/package.json` and `apps/web/package.json`. Nothing else goes in it.
2. **Merge it** once CI is green.
3. **Tag the merge commit on `main`** and push the tag:

   ```sh
   git switch main
   git pull
   git tag v0.2.0
   git push origin v0.2.0
   ```

4. **Check the result** in the repository's Actions tab ("Release" workflow), then:
   - the release under **Releases**, with notes listing the PRs merged since the previous release;
   - the images under **Packages**: `qalib-server` and `qalib-web`, tagged `0.2.0` and `latest`.

The release notes are built from the titles of the merged PRs, so the PR titles (`QAL-<n>: <short summary>`) are what API users read.

## What the workflow does

| Job       | What it does                                                                                                                                                                                                        |
| --------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `verify`  | Fails unless the tag is exactly `vX.Y.Z`, `X.Y.Z` is the version in both package.json files, and the tagged commit is on `main` (a tag on a feature branch would publish code nobody reviewed).                     |
| `images`  | Builds the server and web images from their Dockerfiles (amd64 only) and pushes them to `ghcr.io/<owner>/qalib-server` and `qalib-web`, tagged `X.Y.Z` and `latest`. The web image has no `NEXT_PUBLIC_SENTRY_DSN`. |
| `release` | Creates the GitHub Release for the tag, with GitHub's generated notes. No files are attached.                                                                                                                       |

Only this workflow can write packages and releases, and only in the job that needs it. CI stays read-only.

## When it fails

- **`verify` failed** (wrong tag, version mismatch, not on `main`): nothing was published. Delete the tag, fix the cause (usually with a new bump PR), then tag again:

  ```sh
  git push origin --delete v0.2.0
  git tag -d v0.2.0
  ```

- **`images` or `release` failed** for a temporary reason (a registry or network error): re-run the failed jobs from the workflow run page. Pushing the same image tag again replaces it, so a re-run is safe.
- **A real bug in a published release**: don't move the tag. Fix it on `main` and release a new patch version.

## Running a published version

See [Self-hosting](self-hosting.md#with-docker): set `QALIB_VERSION` in `deploy/.env`, and use the compose files from the same tag.
