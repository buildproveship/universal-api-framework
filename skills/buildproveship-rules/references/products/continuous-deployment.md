# Continuous deployment

Single deployment control plane (`continuous-deployment` repository): builds/promotes immutable container digests across UAT and Production and manages host rollouts via AWS Systems Manager and Cloudflare Tunnel.

## Rules

- 2026-11-30: Deploy UAT and Production only from `continuous-deployment` — never from a laptop or product repository (`RRDPLAT-181`).
- 2026-11-30: Build once and promote the same immutable image digest (`$REF-$ARCH`) from UAT to Production; authenticate to AWS strictly via GitHub OIDC environment roles with no stored cloud keys and reach hosts via Cloudflare Tunnel + AWS SSM (`no SSH, no open ports`).
- 2026-12-05: Every apply and deploy waits on the owner-approval issue gate (`scripts/owner-approval.sh`); agents never self-approve deploys, never comment `approve`, and never trigger Production `workflow_dispatch` (`RRDPLAT-191`).
- 2026-12-12: PR changes in `continuous-deployment` run ShellCheck (warnings and errors), `tests/`, and the shared branch-name check, while obeying `check-workflow-cost` (`RRDPLAT-531`, `RRDPLAT-532`).

## Where things are

- `.github/workflows/terraform.yml`, `.github/workflows/buildproveship-deploy.yml`, `scripts/owner-approval.sh`, `scripts/uat-power.sh`, and `scripts/deploy-on-host.sh` in `continuous-deployment`.
