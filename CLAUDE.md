# Claude Code instructions

Follow the shared agent rules in AGENTS.md.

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

@AGENTS.md

## Git hooks are the gate (all agents)

- Thin local hooks + Cloud CI single source of truth (`RRDPLAT-533`): `pre-commit` runs cached Prettier on staged files + `gitleaks git --staged` (< 3 s), `commit-msg` checks the Jira key (< 50 ms), and `pre-push` blocks direct pushes to `main` and protects immutable release tags (< 2 s on verified `hosted-merge-gate` repos; non-hosted consumers without a required Cloud CI check continue running lock-free local `check` on clean `HEAD` branch pushes until Cloud PR CI + branch protection are enabled, with no `~/.cache/bps-check.lock`).
- Trunk-based development (RRDPLAT-190): `main` is the only long-lived branch. One short-lived branch per Jira ticket (`feature/<KEY>-<n>-<name>`, `bugfix/`, `hotfix/`) merges into `main`; unfinished work hides behind a feature flag. Never create `dev`, `uat`, `prod`, `develop`, `staging` or `release/*` branches. Releases are tags on `main` (`vX.Y.Z` or `<package>@X.Y.Z`) that never move; environments deploy a tag.
- Never bypass a hook: no `--no-verify`, no `git commit -n`, no `HUSKY=0`, no `core.hooksPath` override. Claude Code refuses these commands through `.claude/settings.json`; every other agent (Codex, Copilot, local models) follows the same rule. If a hook fails, fix the cause; if the hook itself looks wrong, stop and say so.
- Merge your own PR only after Cloud CI (`ci / ci`) + `buildproveship-hooks merge-proof` pass and the recursive GitHub Copilot PR review loop is clean (0 findings, 0 unresolved threads). Hold it with the `do-not-merge` label until then. A history-preserving move uses a merge commit (`needs-merge-commit`).
- Agents push and merge their own work (RRDPLAT-191, owner, 5 Dec 2026): push your own short-lived branch and merge your own PR with `gh pr merge` once the rule above holds; do not hand the push or merge to Rahul. Never merge with `--admin`, never force-push or push to `main`, never commit a secret, and never run `terraform apply` or `terraform destroy`. The one-tap human gate stays only for Prod deploys and Terraform applies, and an agent never approves either: no GitHub environment review, no `approve` comment on a Terraform approval issue, no Prod `workflow_dispatch`. Run `pnpm install --frozen-lockfile --ignore-scripts` (optionally adding `--store-dir "$PNPM_STORE_DIR"` when using a shared cache) and `pnpm run prepare` in a fresh clone or worktree before committing (`.npmrc` sets `ignore-scripts=true`, never use `shamefully-hoist`). On Rahul's Mac the Claude Code auto-mode rules live in `~/.claude/settings.json` (`autoMode`), which only Rahul edits.
- Renovate runs once a month, and security fixes once a week. Check its PR against green Cloud CI and run targeted local verification before merging; it never automerges.
