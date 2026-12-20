# My Notion List maintenance

Objective: Audit and maintain the app with evidence-backed fixes, performance improvements, and regression tests.
Branch: `development` | Delivery: `ask-on-risk` | Test runner: Node `node:test` plus Vite 5 `ssrLoadModule` (no new dependency) | Forecast: ~350 authored lines.

## Specs

### S1 — Fix verified defects and performance problems

Authorized scope:

> “analiza si hay bugs, mejora el rendimiento de la aplicación, revisa si hay errores o reformatiza, organiza, atomiza el código.”

Acceptance:

- Fix verified correctness and performance issues without changing unrelated behavior.
- Keep refactors and formatting tied to a concrete maintenance benefit; preserve existing uncommitted changes.
- Add regression coverage for each corrected rule.
- Checks: targeted regression tests and relevant differential checks against the baseline behavior.

### S2 — Add application-aligned tests

Authorized scope:

> “También quiero que crees test, test. para ir haciendo más acorde a la aplicación a lo que debería ser una.”

Acceptance:

- Establish a repeatable test command using the smallest suitable existing toolchain.
- Tests exercise public behavior and assert observable results, including relevant persisted state and errors.
- Checks: new tests pass and demonstrate RED before each corresponding fix.

### S3 — Verify the completed maintenance

Authorized scope:

> “verifica que al final todo funciona.”

Acceptance:

- Run the complete available test suite, build, and lint checks once at closure.
- Report every failed, skipped, unavailable, or pending check honestly.
- Checks: observed test, build, and lint results.

## Tasks

- T1 | S2 | inline | completed | Set up Node `node:test` with Vite SSR module loading and add RED regression tests for cache defects | Evidence: RED observed in `npm test` | Commit: `851e0b6`
- T2 | S1-S2 | inline | completed | Prevent in-memory source results crossing account-token changes; include regression coverage | Risk: item 2 (account data isolation) | Independent verification: pass | Commit: `851e0b6`
- T3 | S1-S2 | inline | completed | Persist selected-database metadata in a token-scoped cache; preserve force refresh and explicit invalidation | Risk: item 2 (account data isolation) | Independent verification: pass | Commits: `932b6d9`, `1bb0cee`
- T4 | S2 | inline | completed | Add focused regression coverage for account switching, stale in-flight results, worker restart, refresh, invalidation, and cache-age boundaries | Evidence: 9 regression tests | Commits: `851e0b6`, `932b6d9`, `1bb0cee`
- T5 | S3 | inline | checks completed | Run final test suite, build, lint, and repository diff checks after the T3 correction | Evidence: 9 tests, build, lint, and diff checks pass | Commits: `851e0b6`, `932b6d9`, `1bb0cee`, `30a51ea`

## Log

### L1 — Original request

Muy bien, ahora trabaja y analiza si hay bugs, mejora el rendimiento de la aplicación, revisa si hay errores o reformatiza, organiza, atomiza el código. ¿Entiendes cuál es esta fase? Es una fase de mantenimiento. Quiero darle extremo mantenimiento a la y verifica que al final todo funciona. También quiero que crees test, test. para ir haciendo más acorde a la aplicación a lo que debería ser una. Te dejo trabajando. Vengo ahora.

### L2 — Initial evidence and route

- The explorer found that the in-memory data-source list cache is not token-scoped (`extension/background/domains/notion-data/data-sources.ts:13-27,172-183`); `setToken` clears persistent storage but not the module cache (`extension/background/domains/auth/storage.ts:21-31`). This needs a regression test and account-boundary fix.
- The selected-database getter calls the network fetch path every time (`extension/background/domains/notion-data/database-cache.ts:460-507,544-549`); inspect cache semantics while implementing T3 and preserve forced refresh behavior.
- `package.json` has no test script or declared test runner; choose the smallest reliable setup in T1.
- The worktree already contains modified and untracked files from earlier work. Preserve them; do not broaden cleanup or formatting into unrelated files.
- Route: tracked maintenance feature, direct inline per task; no writer trigger applies to these bounded units.
- Native RDD preflight is currently blocked because the runtime does not expose its requested intended-untracked-selection capture operation; no untracked selection or review authority was inferred.
- Test-runner decision: use Node's built-in `node:test` with the already-installed Vite 5 SSR loader, avoiding a new package. Node v24.11.1 is available; Context7's nearest Node v24 docs and exact Vite 5.4.21 docs support the required test and SSR APIs.
- T1 evidence: `npm test` successfully loaded the real `searchDataSources` and `setToken` modules and failed at the expected assertion: after caching account A and switching to account B, the returned ID was `source-account-a` instead of `source-account-b`. This is the observed RED for T2.
- T2 RED evidence: the expanded `npm test` run failed both scenarios: an account switch reused `source-account-a`, and an account-D search joined an in-flight account-C request and returned `source-account-c`.
- T2 implementation evidence: source-list memory and persisted caches now require both the active token and its persisted cache scope; in-flight searches are likewise scoped and an older completion cannot replace a newer scope's cache. The four data-source regression tests pass. The independent item-2 verification and persisted-scope recheck both passed.
- T3 RED evidence: before the fix, the service-worker restart scenario made two network requests instead of using persisted metadata, and the account-B scenario made one fewer request because account A's template cache was reused.
- T3 implementation evidence: selected-database results persist with the current cache scope, memory metadata/template caches are scoped to that identity, and force-refresh and explicit clearing bypass/invalidate their related entries. Independent verification found that a late fetch could repopulate an invalidated entry and a future-dated persisted entry bypassed TTL. Added both RED tests (one metadata request observed instead of two after invalidation; zero requests for the future-dated entry), then guarded cache writes with invalidation versions and rejected future/expired persisted timestamps. All four selected-database tests pass; the independent recheck passed both blockers.
- T4 evidence: the integrated suite covers account switching, late in-flight completion, persisted-scope rejection, source-list force refresh, selected-database worker restart, token isolation, selected-database force refresh, explicit invalidation during a fetch, future-dated cache rejection, and degraded metadata non-persistence after a failed fetch. The nine-test regression suite passes.
- T2 verification correction: the independent verifier identified missing direct coverage for stale persisted scope. Added a test that seeds a mismatched scope, observes it being ignored/replaced, and asserts only the active token's result is returned. The case failed against baseline with `source-account-a` instead of `source-account-f`; the independent recheck passed on current code.
- T5 final checks after T3 corrections: `npm test` passed 9/9; `npm run build` passed TypeScript and both Vite builds; `npm run lint` passed after fixing the strict-null comparison and declaring the extension `chrome` global; `git diff --check` passed. The first repository-wide lint run found six pre-existing lint errors, all now addressed. Independent T2 verification and T3 verification/recheck passed. Native review preflight remains unavailable in this runtime.
- Delivery state: the maintenance work was delivered in `851e0b6` (source-list account isolation and test harness), `932b6d9` (selected-database metadata persistence and tests), `1bb0cee` (avoid caching degraded metadata), `30a51ea` (lint corrections), and `1001c64` (delivery record). The worktree still has generated local metadata in `.atl/` and `.serena/`; no cleanup or native review was performed.
