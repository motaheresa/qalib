# 0014. i18n and RTL from day one

- Status: Accepted
- Date: 2026-12-25
- Implemented in: QAL-7

## Context

Arabic is a first-class language (AGENTS.md). Adding translations and right-to-left layout to an existing UI means touching every component and route.

## Decision

- **next-intl** with ICU messages, needed for Arabic's plural forms. Messages live per feature and are type-checked: a missing or wrong key fails typecheck.
- **A locale prefix on every route** (`/ar`, `/en`); the default is English. A path without a prefix redirects by the user's cookie, then `Accept-Language`.
- `<html lang dir>` per locale.
- **Logical CSS only**, enforced by a lint rule (`qalib/no-physical-tailwind-classes`), with Tailwind 4's `inset-s-*`/`inset-e-*` instead of the deprecated `start-*`/`end-*`.
- **shadcn/ui with `rtl: true`.**

Details: [CONTRIBUTING.md](../../CONTRIBUTING.md#web-app).

## Alternatives considered

- **Adding i18n later**: every component and route would have to be retrofitted.
- **Hand-written dictionaries**: no ICU plurals for Arabic, and no type checking of keys.

## Consequences

- Good: Arabic works from the first page; RTL mistakes fail lint instead of reaching users.
- Bad: every user-visible text exists in two languages from the start, and the lint rule is ours to maintain.
