# Agent instructions

Read [.github/copilot-instructions.md](.github/copilot-instructions.md) before working in this repository. It holds the shared rules, including tests and classification.

## Design and product rules (all agents)

Load `skills/buildproveship-rules/SKILL.md` at the start of any design, product or feature work: its owner rules always,
its design rules for any screen or copy, and the file for the product you work on. When the owner decides something,
update that file in pamirascent/code-governance in the same piece of work as the Jira comment. This applies to every agent: Claude, Codex and ChatGPT,
Copilot, local models and the product's Bedrock agents.

## Code quality (all changes)

Follow the five guiding principles at the top of the `buildproveship-code-quality` skill (one source of truth, maximum reuse, official guidance first, no anti-patterns, rename as you go).
Follow `skills/buildproveship-code-quality/SKILL.md` before writing code and before saying a change is done: no legacy
or compatibility code without a named consumer; search npm, the SDK, the framework or the CLI before writing a
helper; import shared code from `@buildproveship/test-management`, TDM `dev-fixtures`, `@pamirascent/code-governance`,
`@buildproveship/ui-web` or `@buildproveship/tokens`, never copy it; depend on published `^` versions only; never weaken
a lint rule, test or guard to go green, and give every disable comment a reason; READMEs describe today's code.
An app takes its colours and components only from `@buildproveship/tokens` and `@buildproveship/ui-web`: no literal colour, no re-declared palette variable and no local copy of a ui-web component. List the app's source globs in `designSystem.paths` in `buildproveship-guardrails.json` and `check:guardrails` fails on any of them. Renovate opens ui-web and tokens updates at once and never automerges them: check each PR out on the Mac, run `pnpm run check`, then merge, so keep up with them.
The check command is `pnpm run check`; it runs `pnpm run check:guardrails` in Cloud CI.

## Git hooks are the gate (all agents)

- Thin local hooks + Cloud CI single source of truth (`RRDPLAT-533`): `pre-commit` runs cached Prettier on staged files + `gitleaks git --staged` (< 3 s), `commit-msg` checks the Jira key (< 50 ms), and `pre-push` blocks direct pushes to `main` and protects immutable release tags (< 2 s on verified `hosted-merge-gate` repos; non-hosted consumers without a required Cloud CI check continue running lock-free local `check` on clean `HEAD` branch pushes until Cloud PR CI + branch protection are enabled, with no `~/.cache/bps-check.lock`).
- Trunk-based development (RRDPLAT-190): `main` is the only long-lived branch. One short-lived branch per Jira ticket (`feature/<KEY>-<n>-<name>`, `bugfix/`, `hotfix/`) merges into `main`; unfinished work hides behind a feature flag. Never create `dev`, `uat`, `prod`, `develop`, `staging` or `release/*` branches. Releases are tags on `main` (`vX.Y.Z` or `<package>@X.Y.Z`) that never move; environments deploy a tag.
- Never bypass a hook: no `--no-verify`, no `git commit -n`, no `HUSKY=0`, no `core.hooksPath` override. Claude Code refuses these commands through `.claude/settings.json`; every other agent (Codex, Copilot, local models) follows the same rule. If a hook fails, fix the cause; if the hook itself looks wrong, stop and say so.
- Merge your own PR only after Cloud CI (`ci / ci`) + `buildproveship-hooks merge-proof` pass and the recursive GitHub Copilot PR review loop is clean (0 findings, 0 unresolved threads). Hold it with the `do-not-merge` label until then. A history-preserving move uses a merge commit (`needs-merge-commit`).
- Agents push and merge their own work (RRDPLAT-191, owner, 5 Dec 2026): push your own short-lived branch and merge your own PR with `gh pr merge` once the rule above holds; do not hand the push or merge to Rahul. Never merge with `--admin`, never force-push or push to `main`, never commit a secret, and never run `terraform apply` or `terraform destroy`. The one-tap human gate stays only for Prod deploys and Terraform applies, and an agent never approves either: no GitHub environment review, no `approve` comment on a Terraform approval issue, no Prod `workflow_dispatch`. Run `pnpm install --frozen-lockfile --ignore-scripts` (optionally adding `--store-dir "$PNPM_STORE_DIR"` when using a shared cache) and `pnpm run prepare` in a fresh clone or worktree before committing (`.npmrc` sets `ignore-scripts=true`, never use `shamefully-hoist`). On Rahul's Mac the Claude Code auto-mode rules live in `~/.claude/settings.json` (`autoMode`), which only Rahul edits.
- Renovate runs once a month, and security fixes once a week. Check its PR against green Cloud CI and run targeted local verification before merging; it never automerges.

## Delivery rules

- Rules for people and agents: [How we work](https://noisegatemusicstudios.atlassian.net/wiki/spaces/RRDOCS/pages/27328513) and [Reuse first](https://noisegatemusicstudios.atlassian.net/wiki/spaces/RRDOCS/pages/27230233).
- Read only the ticket's **Agent brief** first ([template](https://noisegatemusicstudios.atlassian.net/wiki/spaces/RRDOCS/pages/26411190): Goal, Files, Done when, Blocked by/Reuses, Model); history and background are in the comments.
- Before you create a ticket, a branch or a helper, search Jira and the Reuse first list, then extend or link what exists.
- Work on a branch named after its Jira ticket, for example `feature/RRDSCRUM-99-demo`; `main` takes only pull requests, and a new check or lint rule fixes every existing violation in the same PR.
- Fetch and rebase on `origin/main` before every push, open draft pull requests, and run the checks locally.
- Fresh Jira chats enter through the Orchestrator workspace launcher (`working-without-claude.md`, RRDPLAT-499, RRDPLAT-509) to reuse warm slots and shared package stores/snapshots rather than creating ad-hoc cold worktrees; stop before editing if no isolated workspace is prepared.
- Push cleanly (thin `pre-commit` < 3 s everywhere; `pre-push` < 2 s on verified `hosted-merge-gate` repos, or lock-free local `check` on non-hosted repos), and let Cloud CI (`ci / ci`) run full test suites before merging with `buildproveship-hooks merge-proof`. Run `pnpm run check:workflow-cost` on `.github/workflows` before adding or changing a workflow.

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

## Defects we don't create

These come from the 191 defects found in the 18 Nov 2026 cross-repo review. The full list and the smell → fix table are in
[skills/buildproveship-code-quality/SKILL.md](skills/buildproveship-code-quality/SKILL.md).

- No legacy or compatibility code without a named consumer.
- Search npm, the SDK, the framework or the CLI before writing a helper.
- Import shared code from `@buildproveship/test-management`, `@pamirascent/code-governance`, `@buildproveship/ui-web` or `@buildproveship/tokens`; never copy it.
- Depend on published `^` versions of internal packages only; no `file:`, git or tarball dependencies.
- Never hand-write a parser, validator or canonical-JSON helper that the spec, a library or generated code already provides.
- Never weaken a lint rule, test, threshold or guard to go green; every disable comment and allow-list entry carries a reason.
- Every new or changed piece of logic ships with tests that fail if the guard is removed.
- No dead code, unused exports or duplicate blocks above the duplication limit.
- Keep READMEs and docs describing today's code only.
- Use synthetic data; never commit credentials or secrets.
- Fix a defect at its root and add the cheapest guard that fails the whole class next time.
