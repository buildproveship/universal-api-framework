---
name: buildproveship-code-quality
description: Enforces BuildProveShip code-quality, reuse, testing, CI-cost, and guardrail standards across every repository (code-governance, ai-orchestrator, buildproveship, frontend-ui, test-management, test-data-management, releaseready-product-tests, universal-*-framework, observability, cloud-platform, continuous-deployment). Use before editing code, tests, configs, workflows, or docs, and before declaring work done.
---

# BuildProveShip code quality

Encodes the 191 defects from the 18 Nov 2026 cross-repo review (`RR-*`, `TM-*`, `TDM-*`, `UPF-*`, `FUI-*`, `OBS-*`) and subsequent CI, security, and design-system findings. `buildproveship-guardrails` (from `@pamirascent/code-governance`) enforces the mechanical checks in Cloud CI (`pnpm run check`) on `hosted-merge-gate` repos (and in lock-free local `pre-push` `check` on non-hosted consumers until Cloud PR CI is enabled), while thin local hooks run cached Prettier + `gitleaks` (`pre-commit`) and `main`/tag safety (`pre-push`); the judgement rules below govern everything else.

## Guiding principles (owner, 1 Dec 2026, RRDSCRUM-929)

1. **One source of truth.** Every fact, rule, name, route, token, and copy string is written once and referenced everywhere else.
2. **Maximum reuse.** Search shared packages, the framework, the official SDK/CLI, and maintained libraries before writing code. Extract the second use into a shared module.
3. **No custom code where official guidance exists.** Follow the framework or vendor SDK pattern instead of hand-rolling clients, parsers, auth, or waits.
4. **No anti-patterns.** No copy-paste, no internal path reaching, no weakened lint rules, and no compatibility shims without a named consumer.
5. **Rename as you go.** In touched files, replace legacy product names (short `RR`) with BuildProveShip (`BPS`). Jira keys stay; never add `RR_` settings (use `BPS_`).

## The 12 rules

1. **No legacy or compatibility code without a named current consumer.** Nothing is in production. Delete replaced code, readers, shims, duplicate tests, and docs in the same PR unless a named consumer is documented beside it.
2. **Fix problems with the tooling, never by weakening it.** Never disable rules, lower `strict`, add `any`, skip/focus tests, or loosen globs/guards. Every `eslint-disable`, `@ts-expect-error`, `noqa`, or `type: ignore` names the rule and carries `-- reason`; `@ts-ignore` and `@ts-nocheck` are banned.
3. **Search before writing a helper.** Prefer platform (`node:util.parseArgs`, `structuredClone`, `fetch`), framework (Playwright web-first assertions, `expect.poll`), official SDK/CLI (`aws-sdk`, Octokit, `gh`), or maintained libraries (`ajv`, `yauzl`, `fast-xml-parser`, `yaml`, `colorjs.io`, `csv-parse`).
4. **Import shared code; never copy it.** Import schemas, canonical digests, JWKS verifiers, Gherkin case IDs, Dev fixtures, UI components, and governance configs from their owning packages ([where shared code lives](references/shared-sources.md)).
5. **Depend on published `^` versions only.** Internal packages install from GitHub Packages as `"^x.y.z"`. Never use git/SHA pins, tarballs, `file:`/`link:` specs, or `paths` into `dist/`/`node_modules`.
6. **Write to the standard.** Validate boundaries against strict schemas (no `as unknown as`), fail loudly on unexpected errors, create secret files with `0600`, keep secrets/PII out of code and logs, and avoid Python runtime `assert`.
7. **Keep work maintainable and verified through Cloud CI.** Work in an isolated worktree on a Jira-key branch (`feature/<KEY>-<n>-<slug>`), run targeted checks locally, never bypass hooks (`--no-verify`, `-n`, `HUSKY=0`), and merge only after Cloud CI + `buildproveship-hooks merge-proof` pass and the recursive GitHub Copilot PR review loop is clean. Delete unused files/exports/deps (`knip`), split files > 1,000 lines, and add test classification headers.
8. **READMEs describe today's code.** Keep dated history and migration diaries in `CHANGELOG.md` or `docs/history/`. Link to `package.json` or code instead of copying versions/limits.
9. **Every finding gets a permanent guard.** After fixing a review, scanner, or CI finding, add the cheapest guard for the whole class in the same PR (lint/guardrail rule, regression test, or smell row). Sanitize CLI/model paths with `realpath`, root checks, and `O_NOFOLLOW`; use `mkdtemp()` instead of `/tmp`; avoid backtracking regexes on untrusted text.
10. **Keep CI memory and time bounded.** One tsconfig per source file (zero overlapping `include`s), lint one tsconfig per process, compile/typecheck each tsconfig once per run, emit `.js` + `.d.ts` for generated code, and never fix OOMs by raising runner size or `--max-old-space-size` alone.
11. **Prove what the code claims, and prove each check can fail.** Test `--check`/dry-run writes nothing, batch validation fails atomically, `Object.hasOwn`/`Map` for dynamic lookups, component props merge `className`/`style`/`aria-*`, unavailable controls & keyboard paths work, `unrun-test-file` / `build-prerequisite` / `duplicated-long-literal` / `broken-markdown-link` / `doc-version-mismatch` pass, and negative assertions verify the failure signal can fire.
12. **Pass lint and guards the first time.** Local `pre-commit` runs cached Prettier and `gitleaks git --staged` (< 3 s), while Cloud CI runs ESLint, typecheck, and `buildproveship-guardrails`. Deduplicate > 80-char strings, delete unused exports/types before committing, run `knip` via `check:guardrails`, use `git diff origin/main...HEAD` (three dots), and push cleanly.

## Before you say "done"

- [ ] No unconsumed compatibility path; every helper checked platform/framework/SDK/npm first.
- [ ] Shared code imported ([shared-sources.md](references/shared-sources.md)); internal deps use `^` registry ranges.
- [ ] No rule/test/guard loosened; every suppression has `-- reason`; unused exports/files deleted.
- [ ] Permanent guard added for every fixed defect; new checks tested to fail on known bad inputs.
- [ ] Commits passed pre-commit hooks cleanly; README/docs match code.
- [ ] Repo check command + `pnpm run check:guardrails` passed; PR cleared recursive Copilot review and `merge-proof`.

## References

- **Checks & allowlist format:** [references/checks.md](references/checks.md)
- **Where shared code lives:** [references/shared-sources.md](references/shared-sources.md)
- **Smell → fix lookup table:** [references/smell-to-fix.md](references/smell-to-fix.md)
