# Cloud platform

AWS infrastructure foundation (`cloud-platform` repository): Terraform modules, UAT runtime groundwork (`ap-south-1` Mumbai, account `378166145416`), OIDC/IAM roles, and offline safety/budget verification.

## Rules

- 2026-12-04: Fix UAT first, then build Production as a copy of it from the same modules; Mumbai (`ap-south-1`, account `378166145416`) hosts UAT and Production on `t4g.micro`, `t4g.small`, or `t3a.micro` fallback (`RRDPLAT-118`, `RRDPLAT-11`).
- 2026-12-05: Every Terraform `apply` uses an owner-approval GitHub issue and exits immediately without polling; only Rahul comments `approve` to execute the saved plan (`RRDPLAT-118`). Agents never run `terraform apply` or `terraform destroy` locally or approve issues.
- 2026-12-05: UAT compute enforces an 80 aggregate instance-hours per month ceiling (`288,000` instance-seconds) evaluated offline via `python3 -m tools.uat_runtime_budget` and `make safety-test`, with a 45-minute idle auto-stop policy for UAT instances (`RRDPLAT-14`, `RRDPLAT-37`).
- 2026-12-12: Local and PR checks run strictly offline (`make offline-check`: `terraform fmt -check`, `terraform init -backend=false`, `terraform validate`, native `.tftest.hcl` mocks, pinned TFLint/Checkov, and `make safety-test`), with zero live cloud mutations (`RRDPLAT-532`).

## Where things are

- `environments/uat/` (`foundation/` retained storage, `runtime/` disposable networking), `tools/uat_runtime_budget.py`, `docs/uat-runtime-budget.md`, and `Makefile` in `cloud-platform`.
