# Agent instructions

These rules apply to every agent and contributor working in this repository.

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

## Design before implementation

This is the owner's standing rule for every project. A project's own rules may add to it but never relax it.

- **Keep the design library current.** Every new or changed design (screen, flow, component, state or copy) goes into the project's design library or design source of truth in the same piece of work. If the project has none, say so and propose where it should live. Do not leave a design only in code, a chat message or a pull request.
- **Implement only approved designs.** Do not build a design into the real product (application code, shared components adopted by an app, deployment) until the design is approved and the approval is recorded against the exact version of the design. Until then it is a draft.
- **Label drafts.** Say "draft" or "proposal" wherever an unapproved design appears. Never describe a design as approved, shipped or live without a recorded approval. Previews and prototypes made to get a design reviewed count as design work, not implementation. They use synthetic data and say they are previews.
- **Approval is the owner's.** Silence, a green build, a merged pull request or an agent's own review is not approval. When a design is ready for review, say where it is and what is waiting for approval.
- **No approved design, no implementation.** If asked to implement something that has no approved design, add the design to the library first, mark it for review, and report that implementation is waiting on approval. Fixing a bug that does not change a design is not covered.

## Design and product rules (all agents)

Load `skills/buildproveship-rules/SKILL.md` at the start of any design, product or feature work: its owner rules always,
its design rules for any screen or copy, and the file for the product you work on. When the owner decides something,
update that file in pamirascent/code-governance in the same piece of work as the Jira comment, and put a `Rules:` line
in the commit (the shared `commit-msg` hook checks it). This applies to every agent: Claude, Codex and ChatGPT,
Copilot, local models and the product's Bedrock agents.

## Code quality (all changes)

Follow `skills/buildproveship-code-quality/SKILL.md` before writing code and before saying a change is done: no legacy
or compatibility code without a named consumer; search npm, the SDK, the framework or the CLI before writing a
helper; import shared code from `@buildproveship/test-management`, TDM `dev-fixtures`, `@pamirascent/code-governance`,
`@buildproveship/ui-web` or `@buildproveship/tokens`, never copy it; depend on published `^` versions only; never weaken
a lint rule, test or guard to go green, and give every disable comment a reason; READMEs describe today's code.
The check command is `npm run check`; it runs `npm run check:guardrails`, and the husky pre-push hook runs it.

## Local hooks and CI

- Husky runs the shared hooks from `@pamirascent/code-governance` (`buildproveship-hooks`); see "Git hooks are the gate" below. `npm install` installs them through the `prepare` script.
- `npm run check` is the gate (pre-push runs it). `npm run test:full` adds the k6 performance tests, which run on the Mac during testing (owner decision, 1 Dec 2026). There is no pull-request CI (RRDPLAT-187).

## Delivery rules

- Rules for people and agents: [How we work](https://noisegatemusicstudios.atlassian.net/wiki/spaces/RRDOCS/pages/27328513) and [Reuse first](https://noisegatemusicstudios.atlassian.net/wiki/spaces/RRDOCS/pages/27230233).
- Read only the ticket's **Agent brief** first ([template](https://noisegatemusicstudios.atlassian.net/wiki/spaces/RRDOCS/pages/26411190): Goal, Files, Done when, Blocked by/Reuses, Model); history and background are in the comments.
- Before you create a ticket, a branch or a helper, search Jira and the Reuse first list, then extend or link what exists.
- Fetch and rebase on `origin/main` before every push; pre-push runs `npm run check`.

## Git hooks are the gate (all agents)

- Thin local hooks + Cloud CI single source of truth (`RRDPLAT-533`): `pre-commit` runs cached Prettier on staged files + `gitleaks git --staged` (< 3 s), `commit-msg` checks the Jira key (< 50 ms), and `pre-push` blocks direct pushes to `main` and protects immutable release tags (< 2 s on verified `hosted-merge-gate` repos; non-hosted consumers without a required Cloud CI check continue running lock-free local `check` on clean `HEAD` branch pushes until Cloud PR CI + branch protection are enabled, with no `~/.cache/bps-check.lock`).
- Trunk-based development (RRDPLAT-190): `main` is the only long-lived branch. One short-lived branch per Jira ticket (`feature/<KEY>-<n>-<name>`, `bugfix/`, `hotfix/`) merges into `main`; unfinished work hides behind a feature flag. Never create `dev`, `uat`, `prod`, `develop`, `staging` or `release/*` branches. Releases are tags on `main` (`vX.Y.Z` or `<package>@X.Y.Z`) that never move; environments deploy a tag.
- Never bypass a hook: no `--no-verify`, no `git commit -n`, no `HUSKY=0`, no `core.hooksPath` override. Claude Code refuses these commands through `.claude/settings.json`; every other agent (Codex, Copilot, local models) follows the same rule. If a hook fails, fix the cause; if the hook itself looks wrong, stop and say so.
- Merge your own PR only after Cloud CI (`ci / ci`) + `buildproveship-hooks merge-proof` pass and the recursive GitHub Copilot PR review loop is clean (0 findings, 0 unresolved threads). Hold it with the `do-not-merge` label until then. A history-preserving move uses a merge commit (`needs-merge-commit`).
- Agents push and merge their own work (RRDPLAT-191, owner, 5 Dec 2026): push your own short-lived branch and merge your own PR with `gh pr merge` once the rule above holds; do not hand the push or merge to Rahul. Never merge with `--admin`, never force-push or push to `main`, never commit a secret, and never run `terraform apply` or `terraform destroy`. The one-tap human gate stays only for Prod deploys and Terraform applies, and an agent never approves either: no GitHub environment review, no `approve` comment on a Terraform approval issue, no Prod `workflow_dispatch`. Run `pnpm install --frozen-lockfile --ignore-scripts` (optionally adding `--store-dir "$PNPM_STORE_DIR"` when using a shared cache) and `pnpm run prepare` in a fresh clone or worktree before committing (`.npmrc` sets `ignore-scripts=true`, never use `shamefully-hoist`). On Rahul's Mac the Claude Code auto-mode rules live in `~/.claude/settings.json` (`autoMode`), which only Rahul edits.
- Renovate runs once a month, and security fixes once a week. Check its PR against green Cloud CI and run targeted local verification before merging; it never automerges.
