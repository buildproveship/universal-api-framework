# Runs and evidence

Test runs, results, failures, evidence packs and the shared Playwright, API and Appium frameworks.

## Rules

- 2026-11-28: No nightly full test run until the existing failures are fixed (RRDSCRUM-742).
- 2026-11-28: Web only for now; phone checks come later.
- 2026-11-28: API helpers (restore, Mailpit, HTTP) live in universal-api-framework; the Playwright and Appium frameworks
  import them.
- 2026-11-18: A run or a result is never claimed from a source commit; record what ran and what did not.
