# Standalone verification

Use the Node version in `.nvmrc`, the pnpm version in `package.json`, npm for offline archive inspection, tar and k6 0.54.0. In a clean checkout run

```sh
pnpm install --frozen-lockfile --ignore-scripts
pnpm run prepare
pnpm run generate:check
pnpm run check
pnpm run test:performance
```

The build emits the package and intake worker under `dist/src`. After building, run `pnpm exec vitest run --dir tests/wave --reporter verbose` to see issue IDs. The consumer tests unpack a real tarball outside the checkout, link installed dependencies, and run Node with an empty environment. No registry login, tag or publish is part of verification. The release workflow requires a separately approved version tag.

## Assertion map

| BPSRUN | Vitest file | Observable result                                                                                                                                           |
| ------ | ----------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 48     | run         | A mismatched scope, run, scenario or snapshot fails admission. Reload retains only identifiers and status until expiry.                                     |
| 49, 52 | run         | A replacement adapter shares the trusted supervisor and one retry key. Timeout and cancellation hold the key through cleanup.                               |
| 50, 53 | state       | Content hashes identify fixture, test, contract and workload. Failed checks, latency and errors fail the gate. Incompatible test inputs prevent comparison. |
| 51, 54 | consumer    | The packed engine returns version 1 and exit codes 0 for pass, 1 for assertion failure, 3 for cancellation and 4 for infrastructure failure.                |
| 55     | consumer    | The standalone client accepts two declared consumer versions with an exact spec digest. The caller owns credentials. A simulated uncertain write runs once. |
| 56     | state       | Reviewed primitive arrays and optional fields survive reload. Drift identifies only approved field names.                                                   |
| 57, 59 | run         | Invalid source retains the visual plan and focuses the offending step. The inert campaign stops before the next case on cancellation.                       |
| 58, 60 | state       | Restored slot IDs suppress duplicate ticks. Routing changes fail restoration. Pending failure precedes recovery.                                            |
| 62     | consumer    | The generated SDK compiles separately. A local 503 instead of 200 fails the reviewed case.                                                                  |
| 64, 65 | run         | The restricted Gherkin scenario checks login and lease references, runs a simulated write and releases on failure and cancellation.                         |
| 66     | state       | The synthetic TCM adapter preserves edits, deduplicates and requires fresh review after source changes.                                                     |
| 67     | state       | Failed intake leaves the last version intact. Deletion is scoped and revision IDs never recycle within a store.                                             |

## Trust and retention

Hosts authenticate and authorize the customer and project before selecting a supervisor, storage partition, review queue, monitor or credential resolver. Checkpoints belong in trusted host storage. Save monitors between settled ticks and replay the missed slot before the current one. Ports must honor cancellation and deduplicate deliveries by scope, monitor, destination, slot and event. A worker replacement keeps the same supervisor. A full process loss requires a durable host implementation.

For synthetic imports, discard the original document after validation and retain only the session inventory and provenance. Delete revisions on request and discard the store at session end. Configure a positive result lifetime and run archive purge on a host timer as well as on access. Before customer intake require authenticated tenant authorization for every operation, encryption, auditable deletion including backups, approved expiry and downstream review invalidation. No customer retention period is implied by these fixtures.

The SDK export uses native fetch through openapi-fetch, following the repository transport decision. Reviewed checks support simple parameter-free GET paths with a documented status. Other case references remain explicit starter tasks. Never inject real credentials into a specification or fixture. The client helper takes a trusted, host-pinned operation and passes only a credential reference to the caller's transport.

## Protected UAT design, inactive

Only the owned direct mock maps to `getWidget` in `contracts/synthetic-api.openapi.json` with widget-1. Dev login, project configuration and logout belong to the pinned Dev revision in `performance/config/platform-runtime.json`. No authoritative UAT operations for session, scenario, data, run, status or results have been supplied. Each stays blocked until mapped to a reviewed service operation and revision. Mock or Dev measurements cannot establish a UAT baseline.

A future manually dispatched workflow must require a protected UAT environment, operator approval, a reviewed target allowlist and pinned contract, workload, test and service revisions. Current spend cap is zero, with zero paid provider calls and zero downstream jobs. Reject production, missing permissions or budgets. Allocate one synthetic tenant and identity per worker, obtain one short-lived session per identity, and use only run-owned records. Always revoke sessions, remove owned data and record unresolved cleanup before accepting evidence.

Start with the smoke and baseline limits in `performance/config/profiles.json`. Require all planned samples, at most two workers and two requests per second, ten seconds and twenty requests total. Abort on cancellation, first failed check or error, p95 over 500 ms, resource or spend ceiling, or timeout. Retain only aggregate metrics, hashes, counts and settlement for at most seven days in restricted storage. Drop URLs, raw payloads, headers, identity values and logs. No scheduler or live workflow is enabled here.

## Release and rollback

The standalone entrypoint is `@buildproveship/api-framework/engine/v1`. The packed consumer example in `tests/wave/consumer.spec.ts` shows the approval resolver, binding check, submission, read, cancellation and disposal. Run it after the build with `pnpm exec vitest run --dir tests/wave consumer.spec.ts`. Record the commit, checks, package digest and supported versioned imports before release. On regression stop admissions, settle open runs and restore the last verified consumer lockfile and compatible imports. Disable consumers of unavailable subpaths. Revert the change through a checked PR and issue a fresh version if needed. Never move an existing release tag.
