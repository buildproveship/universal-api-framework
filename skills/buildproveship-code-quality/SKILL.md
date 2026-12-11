---
name: buildproveship-code-quality
description: Code-quality rules for every change in any BuildProveShip repo (buildproveship, frontend-ui, buildproveship-product-tests, test-management, test-data-management, universal-playwright-framework, universal-api-framework, universal-appium-framework, observability, config). Use before writing or editing code, tests, configs, dependencies or READMEs in these repos, and before saying such work is done. Encodes the 191 defects found in the 18 Nov 2026 cross-repo review so AI-assisted coding does not bring them back.
---

# BuildProveShip code quality

The 18 Nov 2026 review of nine repos found 191 defects ([findings record](https://github.com/pamirascent/code-governance/tree/main/docs/findings), IDs such as `RR-05` or `TM-06`).
Most came from four habits: **keeping old code "just in case", writing a helper instead of using a library, copying
code from another repo instead of importing it, and turning a check off to go green.** Each rule below names the
findings it prevents. `buildproveship-guardrails` (from `@pamirascent/code-governance`) enforces the mechanical part in every
repo's pre-push hook and `npm run check`; the rest is on you.

## Guiding principles (owner, 1 Dec 2026, RRDSCRUM-929)

These five principles come before every rule below; the rules are how they are applied and checked. This skill is
their one source: repos point here and never restate them.

1. **One source of truth.** Every fact, rule, name, route, token and piece of copy is written once and read
   everywhere else.
2. **Maximum reuse.** Look in the shared packages first, then the framework, then a maintained library, before
   writing code. The second use of a piece of code moves it into a shared package.
3. **No custom code where official guidance exists.** Follow the framework's recommended pattern instead of writing
   your own.
4. **No anti-patterns.** No copy-paste, no reaching into another package's internals, no switched-off lint rules, no
   compatibility shims.
5. **Rename as you go.** In every file a change touches, rename the old product name (formerly ReleaseReady, short RR) to BuildProveShip/BPS. Jira keys
   (`RRDSCRUM-…`) stay; never add an `RR_` setting: the old ones become `BPS_` in the RRDSCRUM-944 cutover, together with their Dev, UAT, GitHub and Lambda settings (`scripts/bps-env-names.test.ts` in buildproveship fails a new one); a saved name (stored
   data, a storage key, a cookie) moves with a one-time migration of its value.

## The rules

1. **No legacy or compatibility code without a named current consumer.** Nothing is in production. When a
   replacement exists, delete the old code, its readers, migrations, shims, exports, duplicate tests and docs in the
   same PR. Keep compatibility code only when you can name the consumer (repo, file, caller or deployed system) in
   a comment next to it and in the PR. No `@deprecated`, no `legacy*`, no `v1` kept beside `v2`, no exported subpath
   that no sibling repo imports. History is in Git. _(RR-03, RR-04, RR-05, TM-11, TM-12, TM-22, TDM-15, TDM-16,
   UPF-01, UPF-02, UPF-17, UA2-10, UA2-12, FUI-06, FUI-10, FUI-17)_
2. **Fix code-quality problems with the tooling, never by weakening it.** Never turn a lint rule off, lower
   `strict`, add `any`, skip or focus a test, narrow a lint/format glob, or loosen a guard to go green. Every
   `eslint-disable`, `@ts-expect-error`, `noqa` or `type: ignore` names the rule and carries a reason
   (`// eslint-disable-next-line rule -- reason`); `@ts-ignore` and `@ts-nocheck` are not allowed. Lint, format and
   typecheck cover every file in the repo, not an allowlist. _(RR-02, RR-11, RR-12, TM-01, TM-03, TM-05, TM-08,
   TDM-04, RPT-04, RPT-21, UPF-02, UPF-03, UPF-18, UAF-01, UAF-02, UA2-06, UA2-07, UA2-18, FUI-02, FUI-15, OBS-01)_
3. **Search before you write a helper.** Before writing retry, HTTP or REST clients, argument or env parsing,
   validation, date maths, UUIDs, deep clone or merge, ZIP/XML/YAML/CSV parsing, migrations, polling waits, colour
   maths, dependency audits or a test runner, look for (in this order) the platform (`node:util.parseArgs`,
   `structuredClone`, `fetch`, `server.closeAllConnections()`), the framework (Playwright fixtures, `storageState`,
   `expect.poll`, Cucumber profiles), the official SDK or CLI (`gh`, Octokit, AWS SDK, `npm ls`, `npm audit`), then a
   maintained npm library (Ajv, `yauzl`, `fast-xml-parser`, `yaml`, `colorjs.io`, `node-pg-migrate`). Write custom
   code only when none fits, and say in a comment which ones you checked and why they don't. _(RR-07, RR-08, RR-09,
   RR-10, RR-19, TM-04, TM-09, TM-10, TDM-08, TDM-09, RPT-11, RPT-12, RPT-16, UPF-06, UPF-07, UPF-08, UAF-05, UAF-14,
   UA2-01, UA2-02, UA2-03, UA2-14, FUI-03, FUI-07, FUI-19, FUI-20, OBS-08)_
4. **Import shared code; never copy it.** One source for each config, constant, type, schema, fixture and doc fact.
   Shared code lives in exactly one of these places — import it, and if what you need is missing, add it there
   first (see [where shared code lives](references/shared-sources.md)):
   - `@buildproveship/test-management`: `schema/v1` (reference, revision, uuid, digest, object primitives),
     `canonical/v1` (canonical JSON + digest), `identity/v1` (JWT/OIDC verifier, incl. Cognito), `sqlite/v1` (open
     helper), `contract-comparator/v1`, `gherkin-cases/v1` (case-ID derivation), and the contract types;
   - `@buildproveship/test-data-management` `dev-fixtures/v1`: seeded Dev accounts, codes and invitations;
   - `@pamirascent/code-governance`: ESLint, Prettier, tsconfig base, Renovate preset, these guardrails;
   - `@buildproveship/ui-web` (`/v8`) and `@buildproveship/tokens`: components, CSS and design tokens.
     Two copies of the same thing inside one repo are also a finding: extract one module. _(TM-06, TM-07, TM-13,
     TM-14, TM-15, TM-16, TM-17, TM-18, TM-20, TM-23, TDM-05, TDM-06, TDM-07, TDM-13, TDM-14, TDM-21, TDM-22, RPT-01,
     RPT-05, RPT-07, RPT-10, RR-05, RR-06, RR-13, RR-16, RR-17, UPF-09, UPF-10, UPF-15, UAF-06, UAF-07, UAF-08, UA2-08,
     UA2-09, UA2-19, UA2-21, FUI-11, FUI-12, FUI-13, FUI-16, OBS-04, OBS-05, OBS-06, OBS-07)_
5. **Depend on published `^` versions only.** Internal packages come from GitHub Packages as `"@buildproveship/x":
"^1.2.0"`. No git URLs or SHA pins, no tarballs (committed or remote), no `file:`/`link:` deps, no tsconfig
   `paths` into `dist/` or `node_modules`, no scripts that build a dependency inside `node_modules`. If a consumer
   needs something unexported, export it from the package and release it. Every import is a declared dependency.
   _(RR-14, RR-15, FUI-04, TM-21, TM-25, TDM-10, TDM-11, TDM-12, RPT-08, RPT-13, RPT-14, RPT-15, UPF-13, UPF-14,
   UPF-16, UAF-09, UAF-17, UA2-03, UA2-04, UA2-05)_
6. **Write it to the standard.** Strict types at every boundary (validate input with the shared schemas, no
   `as unknown as`), errors that fail loudly (no blind `except Exception`/`catch {}`), files created with explicit
   modes (0600 for secrets), no test-only knobs in production modules, no `assert` for runtime checks in Python,
   no secrets in code or logs, dependencies current and audited. _(TDM-01, UPF-11, UPF-21, RPT-09, OBS-02, OBS-03,
   OBS-09, RR-20, TM-24, FUI-08, UPF-19, UPF-22, UAF-15, UAF-18, UA2-16, UA2-17, OBS-16)_
7. **Keep it maintainable and checked before every push.** One check command runs everything light (`npm run check` or `pnpm run check`); the
   pre-push hook is the gate, and there is no pull-request CI check (owner CI decision, 1 Dec 2026, RRDPLAT-187). **Merge
   only once the pre-push check has passed** (squash). `main` must always build (owner rule,
   30 Nov 2026): work in an isolated worktree (via the Orchestrator warm workspace launcher when available) on a branch named after its Jira ticket (`feature/RRDSCRUM-99-demo`; `bugfix/` and `hotfix/`
   too), never push to `main`, and rebase on the latest `origin/main` before you push. Pre-push rejects other branch names. A change that adds a check or lint rule fixes every existing
   violation in the same PR, and your local full run proves it. Never bypass a ruleset, even as an admin. Agents may
   merge their own PR only after pre-push `npm run check` passed on the branch head they are merging; hold it with the
   `do-not-merge` label until then, and use a merge commit (`needs-merge-commit`) for a history-preserving move (owner
   decision, 1 Dec 2026). Never bypass a hook: no `--no-verify`, `git commit -n`, `HUSKY=0` or `core.hooksPath`
   override (Claude Code refuses them through `.claude/settings.json`; every other agent follows the same rule).
   Renovate runs monthly and never automerges: check its PR out on the Mac and run `npm run check` before merging. Build output is cleaned before tests run. Delete unused
   files, exports, dependencies and parameters (knip, vulture). Split files over ~1,000 lines. Every test file has
   the classification header its repo's AGENTS.md asks for. _(RR-01, RR-18, FUI-01, FUI-05, FUI-14, FUI-18, TM-02,
   TDM-02, TDM-03, TDM-17, TDM-18, TDM-24, RPT-02, RPT-03, RPT-06, RPT-19, RPT-20, UPF-04, UPF-05, UPF-12, UPF-20,
   UAF-03, UAF-04, UAF-10, UAF-11, UA2-13, UA2-15, OBS-10, OBS-11, OBS-12, OBS-15)_
8. **READMEs describe the code as it is today.** No dated status, ticket history, migration diaries, evidence maps
   or approval checklists in a README; those go in `CHANGELOG.md` or `docs/history/`. Don't restate facts that live
   elsewhere (versions in package.json, limits in code); link to them. Check every claim against the code before
   you write it. Name things for what they do, not for a ticket. _(TDM-19, TDM-20, TM-26, RPT-17, FUI-09, UA2-11,
   UA2-20, UA2-22, UAF-12, OBS-17, RR-21)_
9. **Every finding gets a permanent guard.** When a review, scanner (semgrep, ruff, ESLint, a former SonarCloud run),
   CI run or person finds a defect, fixing the one instance is not done. In the same PR add the cheapest guard that
   makes the whole class fail next time, in this order: a lint or guardrail rule (`guardrails/rules.js` in
   `@pamirascent/code-governance`, ruff or ESLint config), a test that fails without the fix, then a row in the table below.
   Say which guard you added in the PR. Never dismiss a finding without a reason in the scanner or an allowlist entry.
   Patterns already known: no `assert` for runtime checks (raise); no literal `/tmp` or `/` as a temp or working
   directory (`mkdtemp`, `/var/empty`); no regex whose lazy or nested quantifiers can backtrack on tool or user
   text (split and parse); every path from a CLI argument, config or model output is made absolute, rejected on
   NUL, resolved with `realpath` and checked against the allowed roots, with `O_NOFOLLOW` on create, through one
   shared helper; sort strings with a comparator (`localeCompare`); never write request input into an HTML or
   unsafe-typed response (JSON with `application/json`, `nosniff` and a CSP). _(SonarCloud findings, 20 Nov 2026)_
10. **Keep CI's memory and time measured, bounded and free of repeated work.** Fix a CI step that runs out of
    memory in the code or config, not by moving to a bigger runner: that only hides the cause. Each source file is a
    root file of exactly one tsconfig, and no tsconfig's `include` repeats another's folders. Type-aware ESLint holds
    one TypeScript program per process: lint one tsconfig at a time in its own process, never one `project` list of
    several overlapping tsconfigs. Each tsconfig is type-checked or compiled once per CI run, so no `tsc --noEmit` runs
    beside an emit of the same program and no later script re-runs a `tsc` the run already did. Generated code is
    emitted as `.js` plus `.d.ts`, never as a large `.ts` that every program must check. Each CI step records its
    peak memory and fails over a committed budget, and a raised `--max-old-space-size` is never the fix. A test gets
    its own tsconfig only when no existing one can hold it, and its imports stay narrow. _(RRDPLAT-143..149: ESLint
    held 5 overlapping programs at 5.7 GB and the portal program was type-checked twice at once, 29 Nov 2026)_
11. **Prove what the code claims, and that each check can fail.** From the 28 Nov 2026 frontend-ui review (46
    findings, RRDSCRUM-734; adopted for every repo in RRDPLAT-165):
    - A `--check` or dry-run mode branches before the first write, and a test runs it and proves it wrote nothing
      (guardrail `check-mode-untested`).
    - Batch tools plan, then write: convert and validate every item first, then write; a test shows one bad item
      leaves the output byte-identical.
    - Names or ids derived from labels are checked for collisions and owners before writing (two items with the same
      label must fail, not overwrite each other).
    - A rename touches every representation (HTML id, CSS `#id`, JS lookup, docs), with a test that round-trips one
      renamed id through all of them.
    - Lookups keyed by input use `Object.hasOwn` or a `Map`, never `key in object` or `object[key]` on a plain
      object (ESLint `no-restricted-syntax`).
    - Components extend the caller's `className`, `style` and `aria-*` ids, never replace them (ESLint
      `no-restricted-syntax` in the React preset).
    - An "unavailable" control is tested for every input type it accepts (text, checkbox, radio, file, range);
      `readOnly` alone does not stop all of them.
    - Keyboard paths are tested in order (every control is reachable, focus moves where it should on revisit).
    - Readiness waits name a landmark or heading, never `body` or `main, body`; a "shown" check also proves the
      element exists.
    - When you mirror a tool's CLI (Playwright `--project`, globs), test it against the tool's documented behaviour
      (wildcards, repeats, case).
    - Every test file is run by a script or runner config (guardrail `unrun-test-file`); a script that reads build
      output builds first (guardrail `build-prerequisite`).
    - A policy string (CSP, theme script, long message) is written once and imported (guardrail
      `duplicated-long-literal`).
    - Every "no X" assertion first proves X could be detected: the header is present, or the event fires on a known
      bad case. A check that cannot fail is not a check.
    - Layout tests emulate what users do: enlarged text is 200% zoom (half width, at least 320 px) unless the CSS
      sizes text in rem.
    - Test servers take media types from a maintained table (`mime-types`) or an explicit one that defaults to
      `application/octet-stream`, never "else HTML".
    - Docs agree with config: versions in Markdown match package.json (guardrail `doc-version-mismatch`), relative
      links resolve (guardrail `broken-markdown-link`), and every CI runner or file list a README names exists.
    - Read generated values (React `useId`, hashes) through the API or the DOM attribute that holds them, never by
      matching their format.
    - Baselines only shrink: an `--update` command may lower a count, never raise it, and a test says so.
12. **Pass lint and the guards the first time.** On 30 Nov 2026 the same failures cost a CI run each, again and
    again (RRDPLAT-180). Write the code so they cannot happen, and let the hooks catch the rest before CI does:
    - The shared pre-commit hook runs ESLint `--fix` and Prettier on the staged files, then
      `buildproveship-guardrails --static` on them. Install it (`npm run prepare`, then `npm run check:hooks`) in
      every clone and worktree, and never commit with `--no-verify` or `HUSKY=0`.
    - Write a sentence, message or policy string once: a string over 80 characters goes in one exported constant
      that the other files import (`duplicated-long-literal`). Before adding a long string, search for it.
    - Delete what your change made unused, types and interfaces included, before you commit: knip fails on an unused
      export, file or dependency. Run knip through `npm run check:guardrails` (it sets `KNIP_DISABLE_RAW_TRANSFER` so
      knip fits a 4 GB runner), never raw `npx knip`, and never fix its memory with `--max-old-space-size`.
    - Name the product and the brand through a variable everywhere a repo guards them, Terraform and comments
      included (`var.product_slug`, never a literal product name), and keep old brand names out of new text.
    - A changed-files or affected-tests list diffs from the merge base: `git diff origin/main...HEAD` (three dots).
      Two dots, or `origin/main HEAD`, count main's newer commits as yours (`diff-without-merge-base`).
    - Before you push, run the repo's check command once (named in its `AGENTS.md`). Fix every finding it prints in
      one commit, then push once.
    - On a machine other agents share (the owner's Mac), run the full check through `npx buildproveship-hooks verify`
      and any standalone heavy runner (`npm test`, `npm ci`, `npm run lint`, `npm run build`, `npm run typecheck`,
      `npm run check:guardrails`) through `npx buildproveship-hooks run -- <command>`, never raw competing jobs:
      verify, pre-push, lint, verify-clean, full guardrails, and `run` take one machine-wide lock at below-normal
      priority so heavy jobs run one at a time instead of overloading the machine and stalling Dev or failing on
      unrelated test timeouts (RRDPLAT-211, RRDPLAT-481). Never delete the lock folder while its owner process is alive.

## Before you say "done"

- [ ] No old path kept beside the new one; every compatibility branch names its consumer.
- [ ] Each new helper: you searched the platform, framework, SDK/CLI and npm first (say which in the PR).
- [ ] Nothing copied from another file or repo; shared code imported from the packages in rule 4.
- [ ] Internal deps are `^` registry versions; no `paths`, tarballs, git pins or `node_modules` builds.
- [ ] No rule, test, glob or guard loosened; every disable comment has `-- reason`.
- [ ] For every finding you fixed, you added a guard for its class (rule 9) and named it in the PR.
- [ ] Every new check, assertion or check mode has a test showing it fails on a known bad input (rule 11).
- [ ] Unused code, exports and deps you made unused are deleted.
- [ ] The commit went through the shared pre-commit hook (lint, auto-fix, static guardrails), not around it (rule 12).
- [ ] README and docs match the code; history went to CHANGELOG or `docs/history/`.
- [ ] The repo's check command (named in its `AGENTS.md`) passes, including `npm run check:guardrails`
      (`buildproveship-guardrails`). Report what you ran, what passed and what you didn't run.

## Smell → fix

| If you are about to…                                                                                                                           | Do this instead                                                                                                                                                                                                                                   | Findings                     |
| ---------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------- |
| keep a v1 controller, reader or migration "for old data"                                                                                       | delete it; nothing is in production                                                                                                                                                                                                               | RR-03, RR-04, TM-11/12       |
| mark something `@deprecated` or name it `legacy…`                                                                                              | delete it and update its callers                                                                                                                                                                                                                  | UPF-01, FUI-17               |
| keep an export, starter or slice "someone might use"                                                                                           | find the importer; none → delete                                                                                                                                                                                                                  | TM-22, TDM-16, UA2-12        |
| type `/^[A-Za-z0-9][A-Za-z0-9._:-]*$/`, a UUID or a 64-hex regex                                                                               | import from `@buildproveship/test-management/schema/v1`                                                                                                                                                                                           | TM-07, TM-16, TDM-07         |
| write `canonical()` / sort keys + sha256                                                                                                       | `@buildproveship/test-management/canonical/v1`                                                                                                                                                                                                    | TM-06, TDM-21                |
| call `jwtVerify` / build a JWKS verifier                                                                                                       | `@buildproveship/test-management/identity/v1`                                                                                                                                                                                                     | TM-18, TDM-06                |
| write `0.2126 * r + 0.7152 * g …` contrast maths                                                                                               | `colorjs.io` (`Color.contrast(…, "WCAG21")`)                                                                                                                                                                                                      | RPT-11                       |
| copy seeded Dev emails or codes into constants                                                                                                 | `@buildproveship/test-data-management/dev-fixtures/v1`                                                                                                                                                                                            | TDM-14, RPT-05               |
| copy a component, its CSS or a token value                                                                                                     | `@buildproveship/ui-web/v8`, `@buildproveship/tokens`                                                                                                                                                                                             | RR-05, RR-06, FUI-11         |
| type a hex, `rgb()` or `hsl()` colour, or re-declare a palette variable (`--teal`, `--canvas`) in an app                                       | use a `@buildproveship/tokens` variable; an app opts in to the check with `designSystem.paths` in `buildproveship-guardrails.json` (`literal-colour`, `local-ui-component`). Renovate bumps ui-web and tokens at once, so stay on the latest      | RRDSCRUM-682, design-lint 10 |
| copy a test tree "to mirror" another repo                                                                                                      | one repo owns it; the other imports or runs it                                                                                                                                                                                                    | RPT-01                       |
| pin `"x": "github:org/x#abc123"` or commit a `.tgz`                                                                                            | publish the package, depend on `^x.y.z`                                                                                                                                                                                                           | RR-15, TDM-12, UPF-16        |
| alias `paths` to `node_modules/x/dist/...`                                                                                                     | export the subpath from the package and import it                                                                                                                                                                                                 | RR-14, RPT-08                |
| run `npm run build --prefix node_modules/x`                                                                                                    | consume the published build                                                                                                                                                                                                                       | TDM-11, RPT-15               |
| write `argv[4]` or a flag-parsing loop                                                                                                         | `node:util.parseArgs`                                                                                                                                                                                                                             | RR-10, UAF-05, UA2-02        |
| write a retry/sleep loop in a Playwright test                                                                                                  | `expect.poll`, `expect(...).toPass()`, web-first assertions                                                                                                                                                                                       | UPF-07                       |
| hand-write a `fetch` client with response checks                                                                                               | generated OpenAPI client/types, Octokit or `gh`, or Ajv on the shared schema                                                                                                                                                                      | RR-07, RR-09, RPT-12         |
| hand-write an XML, ZIP, YAML or CSV parser                                                                                                     | a maintained library (`fast-xml-parser`, `yauzl`, `yaml`, `csv-parse`)                                                                                                                                                                            | TM-10, RR-08, UA2-14         |
| validate a body with `typeof` chains                                                                                                           | Ajv with the schema you already have                                                                                                                                                                                                              | TDM-08, TM-09                |
| new `new Ajv({ strict: false })`                                                                                                               | the repo's one shared strict Ajv instance                                                                                                                                                                                                         | TM-05                        |
| add `// eslint-disable-next-line` or `@ts-expect-error` to go green                                                                            | fix the code; if truly needed, name the rule and add `-- reason`                                                                                                                                                                                  | UPF-02, RR-12                |
| set a rule to `"off"` or narrow the lint/format glob                                                                                           | fix the code; a repo-level override needs a comment saying why                                                                                                                                                                                    | UPF-03, UA2-07, RR-11        |
| use `any` or `as unknown as`                                                                                                                   | a real type, a type guard or a schema-derived type                                                                                                                                                                                                | RR-12, UPF-18, RPT-21        |
| `except Exception:` / `catch {}` that hides bugs                                                                                               | catch the specific error you expect and let the rest fail                                                                                                                                                                                         | OBS-09                       |
| add `injectedFailure` / test knobs to a production module                                                                                      | inject through the test, not the shipped API                                                                                                                                                                                                      | UPF-11                       |
| write a second copy of a constant, limit or config                                                                                             | import the one definition; generate both outputs from one source                                                                                                                                                                                  | UPF-10, UAF-06, OBS-06       |
| add a README section "Status — 15 Nov 2026" or a ticket diary                                                                                  | `CHANGELOG.md` / `docs/history/`; README says what the code does now                                                                                                                                                                              | TDM-20, RPT-17, TM-26        |
| copy versions from package.json into docs                                                                                                      | link to package.json                                                                                                                                                                                                                              | UA2-20, UAF-12               |
| fix one finding and stop                                                                                                                       | add a lint/guardrail rule, test or skill row for the whole class                                                                                                                                                                                  | rule 9                       |
| write `assert cond, msg` as a runtime check in Python                                                                                          | `if not cond: raise SomeError(msg)`                                                                                                                                                                                                               | SonarCloud                   |
| write `"/tmp"` as a temp dir or cwd                                                                                                            | `tempfile.mkdtemp()` / `fs.mkdtemp()`, or `/var/empty` when nothing is written                                                                                                                                                                    | SonarCloud                   |
| write a regex with `.+?` or nested quantifiers on tool output                                                                                  | split and parse the text                                                                                                                                                                                                                          | SonarCloud                   |
| call `.sort()` on strings with no comparator                                                                                                   | `.sort((a, b) => a.localeCompare(b))`                                                                                                                                                                                                             | SonarCloud                   |
| add `eslint-disable` or `@ts-expect-error` with no reason, or `@ts-ignore`                                                                     | fix the code; name the rule and add `-- why` (ESLint) / 10+ characters after `@ts-expect-error`; replace `@ts-ignore`                                                                                                                             | Nov 2026 audit, RRDSCRUM-436 |
| read `process.argv[2]` by index                                                                                                                | `node:util` `parseArgs` (or commander / yargs)                                                                                                                                                                                                    | Nov 2026 audit, RRDSCRUM-436 |
| move CI to a bigger runner, or raise `--max-old-space-size`, because a step ran out of memory                                                  | measure peak memory per step, then remove the repeated work (rule 10); keep a per-step memory budget that fails CI                                                                                                                                | RRDPLAT-143, RRDPLAT-149     |
| list several tsconfigs in ESLint `parserOptions.project`, or `include` a folder another tsconfig has                                           | one tsconfig per file; lint each tsconfig in its own process                                                                                                                                                                                      | RRDPLAT-144                  |
| copy the strict tsconfig base into the repo, or list the same `npm run` step twice in one script                                               | extend `@pamirascent/code-governance/tsconfig.json`; run each check once (guardrails `tsconfig-copies-base`, `check-runs-twice`)                                                                                                                  | RRDPLAT-169, RRDPLAT-173     |
| lint every file on every pull request, or re-run lint and type checks from nothing                                                             | `buildproveship-hooks lint` (cached, changed files on a pull request) and `buildproveship-hooks affected`                                                                                                                                         | RRDPLAT-170, RRDPLAT-171     |
| run `tsc --noEmit` on a tsconfig that the same run also compiles, or start a script with `tsc -p` again                                        | type-check each program once per run; later scripts read the build output                                                                                                                                                                         | RRDPLAT-145, RRDPLAT-146     |
| give one test its own tsconfig that pulls in half the app through wide imports                                                                 | put it in an existing tsconfig, or import the narrow module it needs                                                                                                                                                                              | RRDPLAT-147                  |
| generate a large `.ts` file                                                                                                                    | generate `.js` plus `.d.ts` so `skipLibCheck` skips the body; keep it out of lint                                                                                                                                                                 | RRDPLAT-148                  |
| parse `--check` and write files anyway, or write before the whole batch is valid                                                               | branch on check mode before the first write; validate every item, then write; test that check mode and a bad item leave files byte-identical                                                                                                      | RRDPLAT-165, P1/P2           |
| write `key in registry` or `registry[key]` with a key from input                                                                               | `Object.hasOwn(registry, key)` or a `Map`                                                                                                                                                                                                         | RRDPLAT-165, P5              |
| write `{...rest} className="x"` in a component                                                                                                 | merge: `className={cx(rest.className, "x")}`, joined `aria-describedby` ids                                                                                                                                                                       | RRDPLAT-165, P6              |
| add a test file without checking a runner picks it up                                                                                          | add it to the script glob, Vitest `include` or Playwright `testDir`, and watch it run once                                                                                                                                                        | RRDPLAT-165, P11             |
| assert "no CSP violations" or "no errors"                                                                                                      | first prove the thing could be seen: the header is served, or a known bad case fails                                                                                                                                                              | RRDPLAT-165, P14             |
| say "done" after only the tests you touched                                                                                                    | run the repo's full check command, incl. `check:guardrails`                                                                                                                                                                                       | TM-01, UPF-20                |
| publish a package that another organisation's CI installs, or release without checking its visibility                                          | make it public (the release run checks the package page returns 200); a private package gives every consumer a 403 at `npm ci`                                                                                                                    | 30 Nov 2026                  |
| name a package, repo or registry URL from memory or from an old doc                                                                            | read it from the current `package.json` name and `git remote`; `@pamirascent/code-governance` is the shared config, and the old `releaseready` scope and the old config repo path are retired (`test/scope.test.js` fails on them)                | 30 Nov 2026                  |
| create a second repo for rules or config that `code-governance` already owns                                                                   | add it to `code-governance`; one source of truth, and search the org's repos before creating one                                                                                                                                                  | 30 Nov 2026                  |
| bump `package.json` version without `release-plan.json` (or the reverse)                                                                       | change both; `test/release-guards.test.js` fails when they differ (9.0.0 and 10.0.0 failed to release this way)                                                                                                                                   | 30 Nov 2026                  |
| call an `infra/` change done once it is merged                                                                                                 | run `terraform apply`, check the live setting (for example the ci-spot Lambda `INSTANCE_TYPES` against `variables.tf`) and record the result in the PR; the Lambda ran a stale list for 2 days                                                    | 30 Nov 2026                  |
| `getByLabel("Password")`, `getByLabel("Email")` or `getByLabel("Name")` without `{ exact: true }`                                              | pass `{ exact: true }`; a bare label also matches "Confirm password" and similar fields (strict-mode failures)                                                                                                                                    | 30 Nov 2026                  |
| `node --test` without `--test-concurrency`, or `--cache-location .cache/X` that CI does not restore                                            | set `--test-concurrency` (default is 1 on a 2-vCPU runner) and restore every cache path in the shared `reusable-ci.yml`; `test/release-guards.test.js` checks both here                                                                           | 30 Nov 2026                  |
| set a stricter release's evidence candidate to a commit that only exists on the PR branch                                                      | merge the rule change first, then point `candidateCommit` at that commit on `main` in a plan-only follow-up PR (the merge queue squashes the PR branch away); `test/release-guards.test.js` checks it                                             | 30 Nov 2026                  |
| push again while the branch's CI run is still in progress                                                                                      | run `verify:local` first, push once, and wait for the run; a second push cancels the run and restarts every job, doubling cost                                                                                                                    | 30 Nov 2026                  |
| raise `max_runners` or other runner limits past what the owner approved                                                                        | `max_runners` is validated to 4 (approved 30 Nov 2026) and `infra-drift.yml` compares it with the live Lambda's `RUNNERS_MAXIMUM_COUNT`; a higher cap needs the owner                                                                             | 30 Nov 2026                  |
| add a `schedule`, `push` or `pull_request` trigger to an E2E workflow, or a cron to any workflow                                               | E2E runs only by hand (`workflow_dispatch`), during testing cycles and for E2E tickets; the shared `check-workflow-cost` fails any schedule that is not on its allowlist                                                                          | 30 Nov 2026                  |
| let lint, tsc or Prettier caches freeze at the first run, or leave `timeout-minutes` fixed per repo                                            | the shared CI is gone (14.0.0); keep the caches on the Mac and let `buildproveship-hooks lint` use `.cache/eslint`                                                                                                                                | 30 Nov 2026                  |
| link, cite or build from a design copy, an old Library or memory                                                                               | start from Design Studio (the hub is retired, 26 Nov 2026); Design Studio wins over code, repo records and Confluence. A repo's `check:guardrails` fails on the retired Library ID                                                                | RRDSCRUM-484                 |
| run `git fetch`, `pull`, `push` or `ls-remote` after a `persist-credentials: false` checkout                                                   | use the refs checkout already fetched (`fetch-depth: 0` writes `refs/remotes/origin/*`), or pass the token with `git -c http.https://github.com/.extraheader=...`; `test/checkout-credentials.test.js` fails any other form (RRDPLAT-187, 14.4.1) |
| import Dev-only code (`apps/dev`, the local sign-in pilot, the demo's Dev store) from API, intake or product code, or keep a boundary baseline | the Dev entry points build the Dev pieces and inject them through interfaces the API owns (`apps/api/dev-composition.ts`); `boundaries/dependencies` is an ESLint error and disabling it is an error (`scripts/product-boundaries.test.ts`)       | RRDSCRUM-938                 |
| merge a stacked PR with `--delete-branch` while another PR still targets its branch                                                            | retarget each child PR to `main` first; GitHub closes a PR whose base branch is deleted, and it cannot be reopened                                                                                                                                | RRDSCRUM-938                 |
| hard-code a Mac path or command (`/opt/homebrew`, `/usr/sbin/lsof`, `/Users/…`, zsh, BSD `sed -i ''`) in Dev launch files                      | use a `BPS_` setting with a documented default so Dev runs on any machine with Docker; `scripts/dev-launch-portable.test.ts` in buildproveship fails a Mac-only path                                                                              | RRDPLAT-188                  |

## What CI enforces

`buildproveship-guardrails` fails a PR on: git/SHA/tarball/`file:` dependencies and non-`^` internal versions;
tsconfig `paths` into `dist/` or `node_modules`; `strict` turned off; scripts that build in `node_modules`;
re-declared schema-primitive regexes, hand-written WCAG luminance, local `canonical()` digests, local JWT
verification; `@deprecated`/legacy/compatibility markers; skipped tests; ESLint rules turned off without a comment;
dated or ticket headings in READMEs; a tracked `.DS_Store`; tracked `dist/` or `build/` output; a non-generated source file over 1,000 lines;
`@buildproveship/*` installed through an `npm:` alias, an override or a lockfile link or tarball from outside the registry; this skill drifting from the published copy; a `--check`
script that writes with no test running it in check mode; a test file no runner picks up; a test or preview script
over build output that never builds; a string literal over 80 characters written twice; a `git diff` against main without the merge base; a broken relative Markdown
link; a Markdown version that disagrees with package.json; knip findings; jscpd duplication over 1%. The shared ESLint config fails on disable comments without `-- reason`, `@ts-ignore`,
`@ts-expect-error` without a description, focused (`.only`) tests, `key in object` with a non-literal key, and (React)
a fixed `className`, `style` or `aria-*` id written after a spread. Details and the allowlist format:
[references/checks.md](references/checks.md).
