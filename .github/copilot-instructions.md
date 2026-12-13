## Tests and classification

- **Every new or changed piece of logic ships with tests in the same change.** Prefer end-to-end (E2E) tests that exercise the real user or service path. Where E2E is not possible yet, add the clearest lower-level test (integration, contract, component or unit) and say in the pull request why E2E was not possible.
- **Classify every test file.** Each new or changed test file starts with a header in its own comment syntax:

  ```text
  Test classification: unit | component | contract | integration | e2e
  Review status: Not Reviewed
  Evidence: synthetic | real
  Scope: one sentence on what the test exercises and what it does not
  ```

  The classification describes scope, not the runner. Use the most conservative category for mixed files. Call a test `e2e` only when it goes through the real user or service path. In-memory compositions with test doubles are `integration`.

- **Only the founder reviews tests.** Never set a review status other than `Not Reviewed`, and never describe tests as reviewed or approved. Tests are onboarded into BuildProveShip, where they start as Not Reviewed and the founder reviews and approves them there.
- **Tests prove real outcomes.** Each guard has a test that fails if the guard is removed. Use synthetic fixtures unless real evidence is stated in the header.

## Design and product rules

Load `skills/buildproveship-rules/SKILL.md` before any design, product or feature work: its owner rules always, its
design rules for any screen or copy, and the file for the product you work on. When the owner decides something,
update that file in pamirascent/code-governance in the same piece of work.

## Design before implementation

This is the owner's standing rule for every project. A project's own rules may add to it but never relax it.

- **Keep the design library current.** Every new or changed design (screen, flow, component, state or copy) goes into the project's design library or design source of truth in the same piece of work. If the project has none, say so and propose where it should live. Do not leave a design only in code, a chat message or a pull request.
- **Implement only approved designs.** Do not build a design into the real product (application code, shared components adopted by an app, deployment) until the design is approved and the approval is recorded against the exact version of the design. Until then it is a draft.
- **Label drafts.** Say "draft" or "proposal" wherever an unapproved design appears. Never describe a design as approved, shipped or live without a recorded approval. Previews and prototypes made to get a design reviewed count as design work, not implementation. They use synthetic data and say they are previews.
- **Approval is the owner's.** Silence, a green build, a merged pull request or an agent's own review is not approval. When a design is ready for review, say where it is and what is waiting for approval.
- **No approved design, no implementation.** If asked to implement something that has no approved design, add the design to the library first, mark it for review, and report that implementation is waiting on approval. Fixing a bug that does not change a design is not covered.

## Local quality gates

- **Hooks & Cloud CI:** Local git hooks (Husky, from `@pamirascent/code-governance`) keep `pre-commit` thin (< 3 s: cached Prettier on staged files + `gitleaks git --staged`) and `commit-msg` lightweight (Jira key `RRDPLAT-123: what changed`). `pre-push` blocks direct pushes to `main` and protects immutable release tags in < 2 s on verified `hosted-merge-gate` repos (where Cloud CI `ci / ci` + GitHub Branch Protection enforce full checks on PRs); non-hosted consumers without a verified `hosted-merge-gate` still run lock-free local `check` on clean `HEAD` pushes until Cloud PR CI is enabled.
- **Agents never use `--no-verify`, `git commit -n`, `HUSKY=0` or a `core.hooksPath` override, never disable a hook and never push to `main`.** Claude Code refuses these through `.claude/settings.json`; every other agent follows the same rule. If a hook fails, fix the cause. If a hook itself looks wrong, stop and say so in the pull request.
- Before opening a pull request, run targeted checks for changed files and let Cloud CI (`ci / ci`) run full suites before merging.
- Trunk-based development (RRDPLAT-190): `main` is the only long-lived branch. One short-lived branch per Jira ticket (`feature/<KEY>-<n>-<name>`, `bugfix/`, `hotfix/`) merges into `main`; unfinished work hides behind a feature flag. Never create `dev`, `uat`, `prod`, `develop`, `staging` or `release/*` branches. Releases are tags on `main` (`vX.Y.Z` or `<package>@X.Y.Z`) that never move; environments deploy a tag.
- Merge your own PR only after Cloud CI (`ci / ci`) + `buildproveship-hooks merge-proof` pass on the branch head you are merging and the recursive Copilot PR review loop is clean; hold it with the `do-not-merge` label until then. A history-preserving move uses a merge commit (`needs-merge-commit`). Check a Renovate PR against green Cloud CI before merging; Renovate runs once a month and never automerges.

## Architecture ratchet (RRDPLAT-565 / RRDPLAT-566)

- Work in a temporary checkout with `WORK=$(mktemp -d)` and `trap 'rm -rf "$WORK"' EXIT`. Use portable paths. Resolve `@pamirascent:registry=https://registry.npmjs.org` anonymously.
- Use typed configuration, the approved data layer, native fetch and generated TypeScript clients, the Google Gen AI Interactions API and structured logging. Use shared ESLint with Biome or Oxlint for fast feedback, and Ruff, Mypy and Vulture for Python.
- Avoid raw SQL and SQLite drivers, Axios, Hey API, Java OpenAPI Generator, raw Gemini REST or classic generation, urllib.request, platform locks, ThreadingHTTPServer, scattered environment reads and production console calls. Keep generated inventory and copied hook code out of Git.
- Preserve these eight custom domains.

  1. Design Studio generation, lint and export
  2. Release readiness evidence and authority
  3. Test management provenance and case identity
  4. Test data leases, JWE and digests
  5. Runner login approval and evidence ownership
  6. Tokens and UI grammar
  7. Orchestrator data gates, routing and quotas
  8. Governance rule semantics

- Run `bps-arch-guard --staged` before commit, then `bps-arch-guard --base origin/main` for the full comparison. Production files have a 500-line ceiling. Existing debt may only shrink per file and rule. Review reductions from `bps-arch-guard --baseline`. Never raise a ceiling.
- Verify findings against the current revision. Link duplicates and test false positives as valid cases. Cover each confirmed cause and a variant with failing fixtures plus a passing control. Prefer a shared rule, a focused contract test or a safer default. Reserve checklists for judgment calls.
- Require green Linux CI and recursive GitHub Copilot review. Fix valid findings with tests, reply with the commit SHA, resolve threads and re-request review until the current head has zero new findings and zero unresolved threads. Never bypass hooks or merge protections.
