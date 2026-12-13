# What CI checks, and how to adopt it

`buildproveship-guardrails` and the shared ESLint config ship in `@pamirascent/code-governance` (one source for every repo).
Hosted repos run them in GitHub Actions Cloud CI (`pnpm run check`) enforced by GitHub Branch Protection (`RRDPLAT-533`), where local hooks stay thin (`pre-commit`: cached Prettier + `gitleaks`; `pre-push`: block `main` + immutable release tags); non-hosted repos still run lock-free local `check` on push until Cloud PR CI is enabled. Merge once the required Cloud CI check (or verified local check) and Copilot PR review pass. Agents may merge their own PR then.
GitHub still blocks pushes to `main` and force pushes.

## Commands

```sh
pnpm exec buildproveship-guardrails            # every check (what `pnpm run check` runs): static rules, knip, jscpd
pnpm exec buildproveship-guardrails --static   # the fast file rules only
pnpm exec buildproveship-guardrails sync       # sync core skills + configured skills.include + .claude stubs into the repo
pnpm exec buildproveship-guardrails sync --pack agents --skills buildproveship-design-guardrails  # opt-in skill packs/skills
pnpm exec buildproveship-guardrails baseline   # print allow entries for today's findings (reasons left empty)
```

Each repo wraps the first in `pnpm run check:guardrails` and runs it from its check command. For Python repos,
install the current published `@pamirascent/code-governance` as a dev dependency using
[the package README's registry setup](https://github.com/pamirascent/code-governance#install), commit the resulting
caret range and lockfile, and run `pnpm exec buildproveship-guardrails` next to ruff, `mypy --strict`, vulture and pip-audit.

## Rules

| Rule                                 | Fails on                                                                                                                                                                                                                   | Findings                      |
| ------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------- |
| `dependency-source`                  | git/GitHub/SHA/tarball/URL/`file:`/`link:` specs in any package.json or lockfile; `@buildproveship/*` not `^x.y.z`                                                                                                         | RR-15, TDM-12, UPF-16, FUI-04 |
| `unpublished-internal-dependency`    | `@buildproveship/*` from git, a tarball, or a local or `dist/` folder through an `npm:` alias or `overrides`; a lockfile link outside the repo or a release-tarball `resolved`                                             | Nov 2026 review               |
| `tsconfig-private-path`              | tsconfig/jsconfig `paths` targets in `dist/` or `node_modules`                                                                                                                                                             | RR-14, RPT-08, UPF-14         |
| `tsconfig-not-strict`                | `strict`, `noImplicitAny`, `strictNullChecks` … set to `false`                                                                                                                                                             | standard 2                    |
| `tsconfig-copies-base`               | a tsconfig whose `extends` chain does not reach `@pamirascent/code-governance/tsconfig.json`, or that restates three or more options the shared base sets                                                                  | RRDPLAT-169                   |
| `eslint-many-projects`               | an `eslint.config.*` that lists two or more tsconfigs in `project` (one TypeScript program each, all live in one process)                                                                                                  | RRDPLAT-144, RRDPLAT-169      |
| `check-runs-twice`                   | a script that lists the same `npm run` / `pnpm run` step twice                                                                                                                                                             | RRDPLAT-145, RRDPLAT-173      |
| `test-concurrency`                   | a `node --test` script without `--test-concurrency` (default is one file at a time on a 2-vCPU runner)                                                                                                                     | 30 Nov 2026                   |
| `bare-get-by-label`                  | `getByLabel("Password")`, `"Email"` or `"Name"` without `{ exact: true }`                                                                                                                                                  | 30 Nov 2026                   |
| `diff-without-merge-base`            | `git diff origin/main HEAD` or `main..HEAD` (two tips): use `main...HEAD`, the merge base                                                                                                                                  | RRDPLAT-180                   |
| `thin-workflows`                     | a workflow job with its own `steps:` (or a `uses:` outside `pamirascent/code-governance/.github/workflows/`): call a governance reusable workflow and keep a thin caller; warning in 14.2.0                                | RRDPLAT-187                   |
| `workflow-missing-concurrency`       | a `pull_request` workflow lacking `concurrency` with `cancel-in-progress: true`; warning in 14.25.0 (hard-fails in `check-workflow-cost`)                                                                                  | RRDPLAT-531                   |
| `workflow-cross-org-secrets-inherit` | a job calling a cross-org reusable workflow (`pamirascent/code-governance`) with `secrets: inherit`; warning in 14.25.0 (hard-fails in `check-workflow-cost`)                                                              | RRDPLAT-531                   |
| `workflow-cache-key-sha`             | a package-manager store `actions/cache` key containing `github.sha` or `github.run_id`; warning in 14.25.0 (hard-fails in `check-workflow-cost`)                                                                           | RRDPLAT-531                   |
| `workflow-uncached-install`          | a hosted job running `pnpm install` or `npm ci` without lockfile-keyed package-manager caching; warning in 14.25.0 (hard-fails in `check-workflow-cost`)                                                                   | RRDPLAT-531                   |
| `build-in-node-modules`              | scripts with `--prefix node_modules/…`, `cd node_modules`, `tsc -p node_modules/…`                                                                                                                                         | TDM-11, RPT-15                |
| `copied-schema-primitive`            | the reference regex anywhere; UUID and 64-hex digest regexes in repos that depend on test-management                                                                                                                       | TM-07, TM-16, TDM-07          |
| `copied-canonical-digest`            | a local `canonical()`, `canonicalJson`, `stableStringify` …                                                                                                                                                                | TM-06, TDM-21                 |
| `copied-jwt-verifier`                | `jwtVerify`, `createRemoteJWKSet`, `jsonwebtoken`, `jwks-rsa`, PyJWT                                                                                                                                                       | TM-18, TDM-06                 |
| `hand-written-archive-parser`        | `inflateRaw`/`inflateRawSync` or a ZIP local-file-header signature in source (use `fflate` or `yauzl`)                                                                                                                     | RR-08                         |
| `hand-written-xml-parser`            | a regex with a negated `>` class or lazy wildcard between tag-shaped text, in a literal or `RegExp` string (use `fast-xml-parser` or `sax`)                                                                                | Nov 2026 review               |
| `legacy-path-name`                   | a tracked file or folder named `v1`, `legacy` or `compat`; generated sources and `contractPaths` entries are exempt                                                                                                        | Nov 2026 review               |
| `copied-wcag-contrast`               | the sRGB luminance coefficients or linearisation constants                                                                                                                                                                 | RPT-11                        |
| `runtime-assert`                     | a Python `assert` statement outside test files (removed by `python -O`; use `if not …: raise`)                                                                                                                             | SonarCloud, 20 Nov 2026       |
| `hardcoded-tmp`                      | a literal `"/tmp"` string in non-test source (publicly writable; use `mkdtemp`); allowlistable with a reason, e.g. a path inside a container                                                                               | SonarCloud, 20 Nov 2026       |
| `legacy-marker`                      | `@deprecated`, `legacy`, backwards-compat, compat layer/shim/alias, `shim`, `TODO remove`                                                                                                                                  | RR-03, RR-04, TM-11, UPF-01   |
| `skipped-test`                       | `.skip(`, `.todo(`, `xit(`, `{ skip: true }` in test files                                                                                                                                                                 | standard 2                    |
| `eslint-rule-off-without-reason`     | a rule set to `off`/`warn`/`0` in eslint.config without a comment on it or above its group                                                                                                                                 | UPF-03, UA2-06                |
| `tracked-ds-store`                   | a `.DS_Store` in the git index (`git ls-files`), at any depth; untracked or ignored ones pass                                                                                                                              | standard 7                    |
| `tracked-build-output`               | a tracked `dist/` or `build/` folder at any depth (one finding per folder, from `git ls-files`)                                                                                                                            | Nov 2026 review               |
| `oversized-source-file`              | a non-generated source file (JS/TS/Python) over the line limit (default 1,000; `fileLength.maxLines`); `generated/`, `generated.*`, `*.generated.*`, `*.gen.*`, `*.min.js` and `fileLength.generated` globs do not count   | Nov 2026 review               |
| `readme-dated-history`               | README headings with a date or a ticket key; "Status as of <date>" lines                                                                                                                                                   | TDM-20, RPT-17, OBS-17        |
| `skill-drift`                        | this skill or `buildproveship-rules` differs from the published copy; AGENTS.md/CLAUDE.md missing or not pointing to both                                                                                                  | UA2-21                        |
| `check-mode-untested`                | a JS/TS script that takes `--check` and writes files, when no test file names it and passes `--check`                                                                                                                      | RRDPLAT-165, P1               |
| `unrun-test-file`                    | a `*.test.*`/`*.spec.*` file no package script path or glob (compiled `dist/` globs count for their sources), Vitest `include`, Jest `testMatch`, Playwright `testDir`, `node --test` default or test-runner script covers | RRDPLAT-165, P11              |
| `build-prerequisite`                 | a script running a test runner, preview or static server over `dist/`/`build/` (or a Playwright `webServer` that serves it) that neither builds nor has a `pre` script that builds                                         | RRDPLAT-165, P12              |
| `duplicated-long-literal`            | a string literal over 80 characters already written elsewhere in the repo's JS/TS (generated files, fixtures and `.d.ts` aside)                                                                                            | RRDPLAT-165, P13              |
| `broken-markdown-link`               | a relative Markdown link (outside code, `CHANGELOG.md`, `docs/history/`, templates and generated docs) to a path that is not in the repo                                                                                   | RRDPLAT-165, P18              |
| `doc-version-mismatch`               | a version in Markdown for the repo's own package or a dependency with a different major (or minor below 1.0) than package.json                                                                                             | RRDPLAT-165, P17              |
| `unused-allow`                       | an allowlist entry that matches nothing, or whose `max` is higher than today's count                                                                                                                                       | —                             |
| knip                                 | unused files, exports, dependencies; unlisted dependencies and binaries                                                                                                                                                    | TDM-17, RPT-19, UA2-04/05     |
| jscpd                                | duplicated JS/TS/Python above 1% (no repo may allow more)                                                                                                                                                                  | RR-17, TM-23, UPF-15          |

Shared ESLint (`@pamirascent/code-governance/eslint`), on every JS and TS file:

| Rule                                                     | Fails on                                                                |
| -------------------------------------------------------- | ----------------------------------------------------------------------- |
| `@eslint-community/eslint-comments/require-description`  | an `eslint-disable*` comment without `-- reason`                        |
| `@eslint-community/eslint-comments/no-unlimited-disable` | `/* eslint-disable */` that names no rule                               |
| `@typescript-eslint/ban-ts-comment`                      | `@ts-ignore`, `@ts-nocheck`, `@ts-expect-error` without a description   |
| `no-only-tests/no-only-tests`                            | `describe.only`, `it.only`, `test.only` …                               |
| `reportUnusedDisableDirectives`                          | a disable comment that no longer suppresses anything                    |
| `no-restricted-syntax` (own keys)                        | `key in object` with a non-literal key (use `Object.hasOwn` or a `Map`) |
| `no-restricted-syntax` (React caller props)              | a fixed `className`, `style` or `aria-*` id after a JSX spread          |

## The allowlist: `buildproveship-guardrails.json`

A finding that is correct here (the owning repo defines the primitive; the consumer of compatibility code is named)
goes in the repo's `buildproveship-guardrails.json`, never in an inline comment:

```json
{
  "$schema": "./node_modules/@pamirascent/code-governance/guardrails/config.schema.json",
  "allow": [
    {
      "rule": "copied-schema-primitive",
      "path": "src/reference-schema.ts",
      "max": 1,
      "reason": "test-management owns the reference primitive; this is the one definition the schema/v1 export serves"
    }
  ]
}
```

- `reason` is required (at least 20 characters, not "TODO"/"pre-existing"/"baseline"). For legacy code it names the
  current consumer; for a known finding it names the finding ID that tracks its removal.
- `max` makes the entry a ratchet: more findings than `max` fail, fewer ask you to lower it.
- `match` narrows an entry to lines containing that text.
- An entry that matches nothing fails (`unused-allow`), so the list only shrinks.
- jscpd fails above 1% duplication, and no repo can set a higher `jscpd.threshold` (owner decision, 25 Nov 2026,
  RRDSCRUM-662). There is no jscpd ignore list: fix duplication by extracting the shared code. Generated sources (the
  built-in `generated/`, `generated.*`, `*.generated.*`, `*.gen.*`, `*.min.js` globs and `fileLength.generated`) are not
  counted.
- `knip.enabled: false` needs a `reason`.
- `fileLength.maxLines` above 1000 needs a `reason`; each `fileLength.generated` entry is `{ "path": "<glob>", "reason": "<what writes the file>" }`.
  A lower limit needs no reason.

Adding an allowlist entry, raising `max` or a threshold, or turning a rule off is weakening a guard: do it only with
the owner's agreement, and say so in the PR.

## Rules block for AGENTS.md and CLAUDE.md

Every repo's `AGENTS.md` and `CLAUDE.md` carry this block (with the repo's check command):

```markdown
## Code quality (all changes)

Follow `skills/buildproveship-code-quality/SKILL.md` before writing code and before saying a change is done: no legacy
or compatibility code without a named consumer; search npm, the SDK, the framework or the CLI before writing a
helper; import shared code from `@buildproveship/test-management`, TDM `dev-fixtures`, `@pamirascent/code-governance`,
`@buildproveship/ui-web` or `@buildproveship/tokens`, never copy it; depend on published `^` versions only; never weaken
a lint rule, test or guard to go green, and give every disable comment a reason; READMEs describe today's code.
The check command is `<command>`; it runs `pnpm run check:guardrails` in Cloud CI.
```
