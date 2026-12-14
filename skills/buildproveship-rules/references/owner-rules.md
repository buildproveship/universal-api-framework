# Owner rules for every piece of work

These apply to every product and every agent. Product files add to them.

## Order of work

- 2026-12-04: Release proof MVP first: import tests, run with evidence, sign off a release, share a release proof link
  (one generic share-link service), plus self-serve login and a Stripe payment link. It replaces the 30 Nov roadmap;
  Design Studio and design-preview work wait until launch. The dashboard engine continues alongside, proved first on
  our own Test Management data (RRDSCRUM-1044).
- 2026-11-28: Work in this order, and remind the owner if he asks for something out of order: preview every design in
  Design Studio In review; preview them with stress data; fix the designs; fix onboarding; check the tests; the owner
  reviews and approves the tests; correct the implementations; finish Dev onboarding with automated E2E on Dev; then
  UAT, E2E on UAT, then onboarding in Production.
- 2026-11-28: Finish Dev onboarding first; other started work runs in parallel. Start only work the owner has started.

## Agents working together

- 2026-12-01: Every agent works from the same source of truth and writes back to it, never to private notes: Jira for
  what to work on and who owns it, `main` for code, and these rules files for decisions. Read them before acting; a
  chat, a local file or another agent's memory is not a source (RRDPLAT-181).
- 2026-12-01: One owner per piece of work. An agent claims a ticket (assignee and In Progress) before it starts, and
  only one agent at a time works on a ticket or a module. An agent that needs a change in work another agent owns asks
  in that ticket instead of editing it (RRDPLAT-181).
- 2026-12-01: Changes reach `main` through the merge queue wherever a repo has one, so each is tested with the latest
  `main` before it lands. Once a pull request's pre-push check has passed, do not rebase or re-run it only because `main` moved; add it to
  the queue (RRDPLAT-181). There is no pull-request CI check (owner CI decision, 1 Dec 2026, RRDPLAT-187).
- 2026-12-01: GitHub-hosted jobs that remain (deploy, terraform, production users, attested publish) run on
  `ubuntu-24.04-arm`, and fall back to `ubuntu-24.04` only where a step needs x86 (RRDPLAT-187).
- 2026-12-01: A shared contract (the OpenAPI contract check, published package APIs, shared schemas) is guarded by a
  check. Whoever breaks one fixes it first: until `main` passes again, nothing else merges and the breaking change is
  fixed or reverted before any other work goes on (RRDPLAT-181).
- 2026-12-02: Dev runs on any machine with Docker (macOS, Linux, Windows through WSL), never only on a Mac. Dev launch
  files use `BPS_` settings with documented defaults, not Mac-only paths or commands. UAT and Production deploys are
  unchanged (RRDPLAT-188).
- 2026-12-02: Renovate opens security fixes weekly (Monday) and every other update monthly; none is automerged. Check each
  PR out on the Mac and run `pnpm run check` before merging (shared preset `default.json`, `test/package.test.js`).

- 2026-12-07: Work never depends on Claude. Any agent (Copilot, Codex/ChatGPT, local models) carries on from
  `AGENTS.md`, these plain Markdown rules, Jira filter 10094 "Start here" and the Confluence handover RRDOCS 31916034
  ("Working without Claude"). Every Claude-only step has a plain equivalent: a Claude thread or card is a Jira comment
  and a question to Rahul with a recommended option; a Mac Remote Control session is whoever has a shell on the Mac.
  `.claude/` holds Claude Code wiring only, never a rule another agent needs. Each repo has a
  `.github/copilot-instructions.md` that points to `AGENTS.md` (Rahul, 7 Dec 2026, RRDPLAT-504).
- 2026-12-08: Coordinate before delegating. Check Jira and existing work, agree the exact files, name one writer for each
  non-overlapping file set, and use a separate worktree for each writer. Reuse work already in progress; ask its owner
  to make overlapping changes. Run deterministic local checks before spending AI credits. For an authorized AI task,
  send only the relevant diff or files and brief context; do not send a whole repo or retry blindly. Default to
  DeepSeek for public or synthetic coding only, with no metered fallback. Use Copilot for private coding only within
  the explicitly approved data and task scope; use Gemini for synthetic UI review. Stop and ask before switching to a
  metered route. These defaults do not authorize new accounts, credential changes, plans, spend, new data sharing,
  whole-repo DeepSeek access, or exceptions to data, tool, or deployment restrictions. Review each result and verify
  it locally before applying it; AI review is never [product approval](#approvals). In the ticket, distinguish
  included credits used, actual charges, and rework when evidence exists; mark unverified costs unknown rather than
  zero. See [AI and cost](#ai-and-cost) (RRDPLAT-504).
- 2026-12-10: Fresh Jira chats enter through the Orchestrator launcher (`control/orchestrate.py workspace prepare`)
  to receive an exclusive worktree on a ticket branch from `main`. Clean warm slots reuse dependencies when the
  lockfile fingerprint matches; cold or changed installs use the shared store when configured (`$PNPM_STORE_DIR`)
  and copy-on-write snapshots after package preflight (reporting any failing host and stopping before edits), then
  run `pnpm run prepare` and verify `pnpm run check:hooks` strictly (`RRDPLAT-485`, `RRDPLAT-509`). Dirty or
  unreconciled worktrees are never reset, reused, or removed. Enforced today for supervised Antigravity on the owner
  host (BuildProveShip pilot); other clients are not claimed enforced until wired (RRDPLAT-499).
- 2026-12-11: Completed migration of all 9 JS/TS repositories and `ai-orchestrator` from `npm` to `pnpm` (`pnpm@12.28.0`)
  with warm worktrees (`control/worktrees.py`), optional shared store (`$PNPM_STORE_DIR`), copy-on-write
  `node_modules` snapshots, `.npmrc` `ignore-scripts=true` (requiring explicit `pnpm run prepare` in fresh worktrees),
  strict isolation without `shamefully-hoist`, and `pnpm run check` (owner, RRDPLAT-509).
- 2026-12-12: **Thin local git hooks + Cloud CI single source of truth (`RRDPLAT-533`):** Local `pre-commit` (< 3 s)
  runs cached Prettier (via `lint-staged`) + `gitleaks git --staged` only (zero ESLint, zero guardrails); `commit-msg`
  checks the Jira key (< 50 ms); on repos with `hosted-merge-gate` verified on `main` (`ci / ci` + GitHub Branch
  Protection + recursive Copilot PR review), `pre-push` (< 2 s) blocks direct pushes to `main` and protects immutable
  release tags only (zero local `check`/`check:push`, zero `git fetch`/rebase block, zero branch-age limit, zero
  dirty-tree block on branch pushes, and zero `~/.cache/bps-check.lock`). Non-hosted consumers without a verified
  hosted gate still run lock-free local `check` on clean `HEAD` branch pushes until Cloud PR CI + branch protection
  are enabled, and `buildproveship-hooks run` is a direct lock-free pass-through.

- 2026-12-12: **Recursive Copilot PR review gate (`RRDPLAT-532`):** Every PR uses the recursive review loop in
  `skills/buildproveship-agent-standards/references/recursive-pr-review-gate.md` — push once after targeted local
  checks, request `copilot-pull-request-reviewer[bot]`, fix every valid finding, reply with the fix commit SHA and
  resolve every thread, re-request Copilot review on the new head SHA, and repeat until a fresh Copilot review
  returns **0 new findings**, **0 unresolved threads**, and green `merge-proof` before merging.
- 2026-12-12: **Cloud-native, zero-Mac-dependency dev environments (`RRDPLAT-567`):** Every repository standardizes on
  `.devcontainer/devcontainer.json` (from `templates/devcontainer-node.json` or `templates/devcontainer-terraform.json`),
  `.github/workflows/copilot-setup-steps.yml`, and portable environment variables (`TMPDIR`, `PNPM_STORE_DIR`,
  `BPS_SEALED_STORAGE_ROOT`, `BPS_OWNED_BUILD_TOOLCHAIN_PREFIXES`) with zero hardcoded Mac/Homebrew/volume paths.
  `@pamirascent/code-governance` dual-publishes to GitHub Packages and public `registry.npmjs.org` via OIDC Trusted
  Publishing once `vars.ENABLE_NPMJS_PUBLISH == 'true'` (`docs/cloud-agent-environments.md` in
  `@pamirascent/code-governance`).

## Branching and releases (trunk-based)

- 2026-12-02: Trunk-based development in every repo (RRDPLAT-190). `main` is the only long-lived branch and is always
  releasable. Each Jira ticket gets one short-lived branch (`feature/RRDSCRUM-123-short-name`, or `bugfix/`, `hotfix/`)
  that merges into `main` once Cloud CI passes, ideally within a day or two; `pre-push` blocks direct pushes to `main`
  without blocking WIP branch pushes. Never create a `dev`, `develop`, `uat`, `staging`, `prod`, `release/*` or other
  environment or long-lived branch.
- 2026-12-02: Releases are tags on `main`, never branches: `vX.Y.Z`, or `<package>@X.Y.Z` in a repo that publishes several
  packages. Dev runs `main`; UAT and Production deploy a tag, and promoting a version deploys the same tag to the next
  environment. A release tag is never moved or deleted: fix forward with a new patch tag (RRDPLAT-190).
- 2026-12-02: A hotfix branches from `main` (`hotfix/<KEY>-<n>-<name>`), merges, then gets a patch tag. A `release/x.y`
  branch needs a new owner decision, and only if two versions ever need support at once (RRDPLAT-190).
- 2026-12-02: Unfinished work is merged behind a feature flag, off by default, instead of living on a long-running branch
  (RRDPLAT-190).
- 2026-12-05: Agents push their own branches and merge their own PRs once pre-push passes, without handing the push or
  merge to the owner. Never `--admin`, never a force-push or push to `main`, never a secret, never a local `terraform
apply` or `destroy`. The one-tap human gate stays only for Prod deploys and Terraform applies, and an agent never
  approves either (RRDPLAT-191).

## End-to-end tests

- 2026-12-02: Scenarios before steps, for every E2E test, AI- or human-written: write the Gherkin feature file first and
  import its scenarios into Test Management in our application. Write no step definitions, page objects or other
  implementation until the owner has reviewed and approved those scenarios there; a scenario changed after approval
  goes back for review before its steps change. A PR that adds or changes step code names the approved scenarios
  (owner, RRDSCRUM-963).

## Findings and bugs

- 2026-11-27: Every issue found while testing becomes a Jira Bug at once (RRDSCRUM for product, RRDPLAT for platform),
  with its product label (see Jira tickets) and a "Prevention (same change)" section.
- 2026-11-28: Every finding from the owner's checks is a missed requirement: a Story, or a Bug when it is a defect.
- 2026-11-29: When the owner sends a list of issues for one screen and asks for one Bug, every issue on that list, and
  every later issue he finds on that screen, goes into that one Bug as a numbered item (actual, expected, guard), even a
  missing capability; it is designed first and built after the layout fixes (RRDSCRUM-856).
- 2026-11-28: Every Bug ships with a guard (a test or a shared guardrail) that fails if the fix is removed, so it never
  comes back for the owner or a customer. Tell the owner how it is avoided next time, including by the Bedrock agents.
- 2026-11-30: A store or file with permission requirements (a private data folder, a 0600 secret) must fix itself at
  startup, or fail loudly with the path and the reason, and exit non-zero. Never a silent exit or a generic message.
  Dev, UAT and Production starts run the same preflight and print what it changed (RRDSCRUM-897).
- 2026-11-29: A UI fix is done only when the deployed-build check passes on the running environment at real window
  sizes (including the owner's), browser zoom 100-200% and both themes. Never report a fix as fixed or live from CI
  alone. The same check gates every UAT and Production release; a failure blocks or rolls back (RRDSCRUM-832).
- 2026-11-29: Every owner-found UI bug adds a row to the deployed-build check, so it is caught on every environment, for
  the owner and for every customer (RRDSCRUM-832).
- 2026-11-29: The last step before a screen built from an approved design counts as done is an automated visual test
  that compares the deployed screen with the approved Design Studio version, in Dark and Light, at the deployed-build
  check's window sizes and zoom. Approving a design makes it the baseline; only the design owner accepts a difference,
  never an agent. The same applies to customers' designs (RRDSCRUM-836).

## Official SDKs and libraries

Applies to every agent. The guards that enforce these rules, and which rules also go into the rules the product
gives customers' coding agents, are proposed in `docs/official-sdk-guards.md` in pamirascent/code-governance and wait
for the owner (RRDPLAT-210).

- 2026-12-06: Always use the official SDK, library or supported method; never custom code for a job one already does.
  Before writing a client, parser, auth flow, crypto envelope, router, wait loop or digest, name in the PR the official
  option you checked. Custom code found doing such a job is logged as a Bug for repair, with a guard (owner,
  RRDPLAT-210).
- 2026-12-06: Cloud and code-host APIs go through their SDKs (AWS SDK v3 / boto3, Octokit), never `aws`, `gh`, `az`
  or `gcloud` run from application code (RRDSCRUM-1120, RRDPLAT-205, RRDPLAT-209).
- 2026-12-06: Sign-in uses a certified library: Amplify Auth or `openid-client` for OAuth, PKCE and OIDC; Cognito
  tokens are verified with `aws-jwt-verify`, other JWTs with `jose`. Never hand-build an authorize URL, token
  request, PKCE challenge, claim check or token decode (RRDSCRUM-1121, RRDSCRUM-1122).
- 2026-12-06: One client per external API, from the vendor's SDK or generated from the vendor's own OpenAPI spec, with
  the SDK's own retry and rate-limit handling; webhooks are verified with the vendor's package (RRDSCRUM-363,
  RRDSCRUM-1123).
- 2026-12-06: Inputs are validated against the contract (OpenAPI with Ajv) or a zod schema, never with hand-written
  key lists and `typeof` chains (RRDSCRUM-1124).
- 2026-12-06: Formats are parsed with a maintained library (`csv-parse`, `yaml`, `@cucumber/gherkin`,
  `@atlaskit/adf-utils`), never a hand-written parser (RRDPLAT-205, RRDSCRUM-1123).
- 2026-12-06: Web pages route through `react-router`, never hand-written `hashchange` listeners (RRDSCRUM-1125).
- 2026-12-06: Browser tests wait with Playwright's auto-waiting, web-first assertions, `expect.poll`, `toPass` and
  `page.clock`, never `waitForTimeout`, sleeps or hand poll loops (RRDPLAT-206).
- 2026-12-06: A digest of structured data uses RFC 8785 canonical JSON (`canonicalDigest` from test-management, or
  `canonicalize`), never `JSON.stringify` of an object or a hand-written canonicaliser (RRDPLAT-207).
- 2026-12-06: Encryption uses a standard envelope (jose JWE, or AWS KMS), never a hand-composed cipher format
  (RRDTDM-42).

## Jira tickets

- 2026-11-29: Every Jira ticket (RRDSCRUM, RRDTM, RRDTDM, RRDINS, BPS, RRDPLAT, RRDAPI, RRDWEB, RRDMOBILE, RRDPT)
  carries exactly one product label, set when the ticket is created: `product-design-studio`, `product-test-management`, `product-test-data`,
  `product-visual-testing`, `product-runs-evidence`, `product-portal` (portal, Overview, sign-in, onboarding, account,
  billing, tutorials), `product-insights`, `product-community` (QA Community and freelancing), `product-jira-app`,
  `product-code-quality` (customer code-quality and security scanning), `product-custom-apps` (Build and Ship apps for
  clients) or `product-platform` (CI, infrastructure, repos, brand, agents; cross-cutting). Work that also touches
  other products adds an `also-<product>` label for each, for example `also-jira-app`. Never invent another product
  label; ask the owner first. The "Open tickets with no product" filter must stay empty.
- 2026-12-06: Each product has its own Jira space; create a ticket in its product's space (RRDPLAT-218). Portal
  `RRDSCRUM`, Platform `RRDPLAT`, Test Management `RRDTM`, Test Data `RRDTDM`, Insights `RRDINS`, Design Studio `BPSDS`,
  Runs and Evidence `BPSRUN`, Jira App `BPSJIRA`, QA Community `BPSCOM`, Code Quality `BPSCQ`, Custom Apps `BPSAPP`,
  Visual Testing `BPSVT`. The product label stays. Open tickets moved on 6 Dec 2026 and their old keys redirect; the
  old-to-new key map is in Confluence (RRDOCS). Done tickets stay in their old space as history.

## Brand and wording

- 2026-11-23: The product is BuildProveShip. Never write the old name in new work.
- 2026-11-27: Build = Dev, Prove = QA, Ship = DevOps. Never use QA-only wording for the product or the community. The
  role "Tester" is shown as "Dev/Test" (label only).
- 2026-11-25: Never name a customer's vendor or product (for example an ERP) in a design; keep wording generic.

## Environments

- 2026-11-28: Dev mocks everything, including Google and social sign-in and email. Real accounts and real email are
  for UAT only.
- 2026-11-28: The platform admin sees every live product, including Design Studio, granted the same way in every
  environment (the Cognito `super-admin` group). No Dev-only grant files.
- 2026-11-28: Dev runs `main` only. Never point Dev at a feature checkout; branch previews use other ports
  (RRDSCRUM-768).
- 2026-11-27: Lean hosting: one small server per environment behind Cloudflare, no open ports. Production only at the
  first customer, in its own AWS account.
- 2026-12-04: Production at launch has self-serve sign-up with a 14-day trial, no card, rate-limited (RRDSCRUM-1059).
  Replaces the 28 Nov "sign-up off, email us" plan. Payment is a Stripe link (RRDSCRUM-1060).
- 2026-12-04: Fix UAT first, then build Production as a copy of it from the same modules (RRDPLAT-118, RRDPLAT-11).
- 2026-12-04: The UAT and Production server may start in any Mumbai zone and on any of t4g.micro, t4g.small (ARM) or
  t3a.micro (x86), tried in that order; the app images are built for ARM and x86 (RRDPLAT-118, after AWS refused
  t4g.micro in one pinned zone from 30 Nov to 4 Dec). Replaces "one t4g.micro".
- 2026-12-05: An owner approval never keeps a runner waiting and wastes no CI time or cost: a Terraform apply opens an
  approval issue and ends, and Rahul's own "approve" comment, whenever he gets to it, runs the apply of the plan he saw
  (RRDPLAT-118, after two 30-minute polling windows passed unseen). Replaces the 30 Nov polling approval for Terraform.

## GitHub Actions cost rules (non-negotiable)

- 2026-12-12: **PR concurrency & draft skips:** Every `pull_request` workflow must set `concurrency` with `cancel-in-progress: true` (never cancel `merge_group` or deploy/release workflows), skip draft PRs (`if: ${{ !github.event.pull_request.draft }}`), and include `ready_for_review` in `pull_request.types` whenever `types:` is specified.
- 2026-12-14: **Docs-only skipping:** Ready Renovate PRs must run the full required Linux checks even for documentation changes. For other authors, skip docs-only (`*.md`, `docs/**`, `LICENSE`) PRs. Use `paths-ignore` only when no required branch-protection check exists; on repos with required status checks (`ci / ci`, `verify`), classify changed files inside the job before `actions/checkout` and exit 0 so the required check does not hang.
- 2026-12-12: **Lockfile-only store caches:** Never include `${{ github.sha }}` or `${{ github.run_id }}` in a package-manager store cache key (`~/.local/share/pnpm/store`, `~/.npm`, `~/.cache/pip`, `~/.cache/uv`); key store caches strictly on `hashFiles()` of the lockfile. Keep small incremental check caches (`.cache/tsc`, `.cache/eslint`, `.cache/prettier`) in a separate cache entry.
- 2026-12-12: **No uncached installs or tool builds:** Every hosted job running `pnpm install`, `npm ci`, or tool installers (`oasdiff`, `gitleaks`, Playwright Chromium, Terraform, TFLint/Checkov) must restore a version/lockfile-keyed cache.
- 2026-12-12: **Check registry before building:** In deploy workflows, check ECR for immutable tags (`$REF-$ARCH`) before running `setup-node`, `pnpm install`, or `build`. Use BuildKit inline cache (`--cache-to type=inline` with `--cache-from type=registry,ref=$repo:$prev_tag` and `--provenance=false --sbom=false`) against immutable ECR repositories instead of GitHub Actions cache for Docker layers.
- 2026-12-12: **No micro-job splits & no cross-org `secrets: inherit`:** Merge sequential jobs on the same runner/environment unless a privilege boundary requires separation. Pass secrets explicitly by name when calling cross-org reusable workflows (`pamirascent/code-governance`). Never use unapproved third-party actions (`allowed_actions: selected` allows GitHub-owned + org-owned actions only).

## E2E runs

E2E runs only by hand, during testing cycles and for E2E tickets (owner, 30 Nov 2026), or in the dedicated Tier 3
`e2e-release-gate.yml` workflow (`workflow_dispatch`, release tags `v*` / `release/*`, and nightly `main` schedule,
RRDPLAT-530). Never per pull request or on `push` to `main`, in any repo or in the shared config. A new `schedule`
trigger needs an owner decision; `check-workflow-cost` fails one that is not on its allowlist.

## AI and cost

- 2026-11-28: Optimise AI cost without lowering quality: the smallest model that does the job, scripts for waiting and
  log reading, one agent per job, push once after the full local check.
- 2026-11-25: The product's own AI runs on AWS Bedrock, small model first.
- 2026-12-12: **Tiered Gemini model routing & cost guardrails (`RRDPLAT-532`):** Never default to the highest model;
  route by task tier (`gemini-decision-1` 0-output-token gate -> `gemini-3.1-flash-lite` / `gemini-3.5-flash-lite`
  with `thinking_level: "minimal"` -> `gemini-4-hydrogen` default -> `gemini-4-neon` fast frontier ->
  `gemini-4-carbon` escalated security/architecture only) using Interactions API string `thinking_level` (never
  deprecated numeric `thinking_budget` or retired `1.5` / `2.0` / `2.5` / `argon` models), static prompt prefixes >= 4,096
  tokens for Gemini 4 implicit caching, Files API URIs for multimodal inputs, and hard `BudgetConfig` /
  `max_total_tokens` circuit breakers (`skills/buildproveship-agent-standards/references/ai-cost-and-model-routing.md`).
- 2026-12-12: **UAT idle auto-stop & offline Terraform gates (`RRDPLAT-532`):** UAT compute enforces a 45-minute idle
  auto-stop policy alongside the 80 instance-hours/month ceiling (`cloud-platform.md`), and Terraform checks run
  strictly offline unless the owner approves an apply issue.

## Approvals

- 2026-11-18: Only the owner approves designs and tests. Silence, a green build, a merged PR or an agent's review is
  not approval. Tests stay `Not Reviewed` until he approves them in BuildProveShip.
- 2026-11-28: The owner approves and changes designs directly in Design Studio (Approve, Request changes, comments).
  Never ask for a design approval on a chat card, and never press Approve for him.
- 2026-11-28: Ask the owner about pending items one at a time, as a decision card with a recommended option, in plain
  language.
