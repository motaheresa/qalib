# 0016. License: AGPL-3.0-only

- Status: Accepted
- Date: 2026-12-20
- Implemented in: QAL-2

## Context

Qalib is open source and also runs as a public service. Anyone could run a modified copy as a service of their own.

## Decision

- **AGPL-3.0-only** ([LICENSE](../../LICENSE)). Modified versions offered to users as a network service must publish their source.
- If we ever sell a commercial license, contributions need a **contributor license agreement (CLA) from the start**: without one, we can't relicense code we don't own.

## Alternatives considered

- **A permissive license (MIT, Apache-2.0)**: a modified copy could run as a closed service, without sharing its changes.
- **GPL-3.0**: it doesn't cover software used over a network, only distributed copies.

## Consequences

- Good: improvements in hosted copies come back to the project.
- Bad: some companies avoid AGPL software, and a commercial license later would need a CLA from day one.
