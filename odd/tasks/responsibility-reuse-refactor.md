# Responsibility and reuse refactor

Objective: Improve cohesion and reuse across popup, settings, and shared Notion icon behavior without changing user-visible behavior.
Branch: `development` | Delivery: `ask-on-risk` | Test runner: Node `node:test` + Vite SSR | Forecast: ~350 authored changed lines.

## Specs

### S1 — Responsibility-focused modules

Authorized scope:

> “okay, pues haz la actualización enfocado en que cada archivo tenga una sola responsabilidad y que todo sea reutilizable o sea desarrolla para la atomistación y la reutilización de código”

Acceptance:

- Give each changed module one clear responsibility and a focused interface.
- Extract reusable behavior where it has multiple real consumers; avoid fragmentation into files that only relocate one-off code.
- Preserve current user-visible behavior and public message shapes.
- Checks: focused tests, existing suite, build, and lint.

### S2 — Reuse shared Notion icon contract

Authorized scope:

> “que todo sea reutilizable”

Acceptance:

- Keep the Notion icon type and framework-independent icon helpers in a shared, layer-neutral module used by both the extension background and frontend.
- Preserve parsing, display fallback, and native icon URL behavior.
- Checks: tests for supported icon shapes and fallback behavior; build and lint.

### S3 — Separate popup responsibilities

Authorized scope:

> “cada archivo tenga una sola responsabilidad”

Acceptance:

- Reduce `usePopupController` to composition and UI coordination by extracting cohesive data-loading, template/icon-loading, and ordering responsibilities where appropriate.
- Preserve throttling, loading indicators, timeouts, storage refresh behavior, and OAuth outcomes.
- Risk: item 4 (async ordering, in-flight requests, and timeout behavior).
- Checks: focused behavior probes/tests, full test suite, build, lint, and independent verification of the item-4 change.

### S4 — Separate settings responsibilities and validate integration

Authorized scope:

> “desarrolla para la atomistación y la reutilización de código”

Acceptance:

- Separate settings data access and independent settings state/actions into cohesive reusable units without making presentation components own persistence or browser messaging.
- Keep the existing settings behavior, defaults, and user-facing messages.
- Checks: focused tests for extracted logic, full test suite, build, lint, and `git diff --check`.

## Tasks

- T1 | S2 | inline | completed | Establish one layer-neutral Notion icon contract and reusable icon helpers for frontend/background consumers | Risk: none | Evidence: focused RED→GREEN; 10/10 tests, build, lint, diff check pass | Commit: `ec8bf5b` | Native review deferred by user; local metadata excluded
- T2 | S1,S3 | inline | completed | Extract popup data and template/icon loading responsibilities while retaining async behavior | Risk: item 4 (request ordering and timeout state) | Evidence: request-epoch regression; 11/11 tests, build, lint, diff check pass | Commit: `1b9f978` | Native review deferred by user
- T3 | S1,S4 | inline | completed | Extract popup ordering and settings data/action responsibilities where evidence shows independent ownership | Risk: none unless the final diff changes async ordering | Evidence: settings extraction preserves public state/actions; 11/11 tests, build, lint, diff check pass | Commit: pending
- T4 | S1-S4 | inline | completed | Run final integration checks, update task evidence, and reconcile local task mirror | Evidence: 11/11 tests, build, lint, diff check pass; `.atl/` and `.serena/` remain excluded and untouched | Commit: pending

## Log

### L1 — Original request

> “okay, pues haz la actualización enfocado en que cada archivo tenga una sola responsabilidad y que todo sea reutilizable o sea desarrolla para la atomistación y la reutilización de código”

### L2 — Authorization to begin

> “comienza”

### L3 — Baseline and implementation route

- Baseline commit: `0d0323a`.
- The worktree has no modified tracked files. Existing untracked `.atl/` and `.serena/` are local metadata and must remain untouched and uncommitted.
- CodeGraph mapped `usePopupController` as coordinating token/OAuth state, source loading, template/icon loading, ordering, messaging, and timers; `useSettingsPage` combines settings data loading, storage access, OAuth reconnect, and UI state.
- The `NotionIcon` union is duplicated between `src/shared/notion/types.ts` and `extension/background/shared/types.ts`. Existing extension code also imports icon helpers from `src/shared/notion`, so the canonical contract should be moved to a neutral shared boundary rather than deepen the frontend/background dependency.
- Route: tracked feature, direct inline. The tasks are sequential and share integration surfaces; no parallel writer trigger applies. T2 names high-risk item 4, so one independent verifier is required after its own checks.
- Tests/build/lint were green immediately before this feature: 9 tests passed, build passed, lint passed. No source changes have been made yet.
- T1 RED: `node --test tests/notion-icons.test.mjs` failed because the shared layer-neutral icon module did not yet exist.
- T1 GREEN: moved the canonical icon type and pure icon helpers into `shared/notion/`, added the `@shared` alias for frontend and extension consumers, and added parser/icon behavior coverage. Focused test passed; `npm test` passed 10/10; `npm run build`, `npm run lint`, and `git diff --check` passed.
- T1 delivery: commit `ec8bf5b` (`refactor(shared): centralize Notion icon contract`).
- T1 native gate: the user explicitly deferred native review for this refactor and excluded `.atl/` and `.serena/` from its scope. The unavailable capture operation is not part of the implementation path; use normal tests, build, lint, and manual/code review instead. No local metadata is changed.
- T2 RED: the popup extraction review identified that icon-load state was not reset after data-source reloads and stale callbacks could mark a re-signed-in source as loaded.
- T2 GREEN: `usePopupDataSources` now emits a load version; `usePopupTemplateLoader` resets in-flight/icon state on load or token changes and guards callbacks with a reusable request epoch. Added `tests/popup-async.test.mjs`; `npm test` passes 11/11, build, lint, and `git diff --check` pass.
- T2 delivery: commit `1b9f978` (`refactor(popup): extract loading responsibilities`). The pre-existing `HARD_SYNC` message gap remains outside this refactor and is not changed here.
- T3 GREEN: moved settings data loading, source metadata enrichment, URL-property defaults, and active-source persistence into reusable `useSettingsData`; `useSettingsPage` retains page-level OAuth, reset, theme, and composition responsibilities. Full tests pass 11/11, build, lint, and `git diff --check` pass.
- T3 delivery: commit `9f0b355` (`refactor(settings): extract data loading responsibilities`).
- T4 final verification: `npm test` passes 11/11; `npm run build`, `npm run lint`, and `git diff --check` pass. The implementation is delivered across commits `ec8bf5b`, `1b9f978`, and `9f0b355`; native review remains deferred by explicit user decision.
- Post-review fix: corrected the settings storage listener so unrelated local writes no longer close the page; added guarded settings response handling, load-version invalidation for stale preference callbacks, authoritative active-source reconciliation, and overlap-safe access-save state. Added `tests/settings-storage.test.mjs`; verification now passes 12/12 tests, build, lint, and `git diff --check`. Commit: `b0f1d87`.
- Follow-up hardening: guarded the remaining `GET_DATABASES`, OAuth reconnect, and storage-reset response dereferences; added coverage for `normalizeLinkSaveMode(undefined)`. Verification remains 12/12 tests, build, lint, and `git diff --check`.

### L4 — User clarification

> “o no, esos archivos no están en la revisión. ignoralos por ahora”

- The user explicitly excludes `.atl/` and `.serena/` from this review. Their files remain untouched. Native review is deferred; implementation continues with standard verification.
