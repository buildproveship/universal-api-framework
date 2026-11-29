# Owner rules for every piece of work

These apply to every product and every agent. Product files add to them.

## Order of work

- 2026-11-28: Work in this order, and remind the owner if he asks for something out of order: preview every design in
  Design Studio In review; preview them with stress data; fix the designs; fix onboarding; check the tests; the owner
  reviews and approves the tests; correct the implementations; finish Dev onboarding with automated E2E on Dev; then
  UAT, E2E on UAT, then onboarding in Production.
- 2026-11-28: Finish Dev onboarding first; other started work runs in parallel. Start only work the owner has started.

## Findings and bugs

- 2026-11-27: Every issue found while testing becomes a Jira Bug at once (RRDSCRUM for product, RRDPLAT for platform),
  with one journey label and a "Prevention (same change)" section.
- 2026-11-28: Every finding from the owner's checks is a missed requirement: a Story, or a Bug when it is a defect.
- 2026-11-28: Every Bug ships with a guard (a test or a shared guardrail) that fails if the fix is removed, so it never
  comes back for the owner or a customer. Tell the owner how it is avoided next time, including by the Bedrock agents.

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
- 2026-11-28: Production at launch: sign-up is feature-flagged off; people who try are asked to email us; we create the
  account and send a temporary password. Sign-in works.

## AI and cost

- 2026-11-28: Optimise AI cost without lowering quality: the smallest model that does the job, scripts for waiting and
  log reading, one agent per job, push once after the full local check.
- 2026-11-25: The product's own AI runs on AWS Bedrock, small model first.

## Approvals

- 2026-11-18: Only the owner approves designs and tests. Silence, a green build, a merged PR or an agent's review is
  not approval. Tests stay `Not Reviewed` until he approves them in BuildProveShip.
- 2026-11-28: The owner approves and changes designs directly in Design Studio (Approve, Request changes, comments).
  Never ask for a design approval on a chat card, and never press Approve for him.
- 2026-11-28: Ask the owner about pending items one at a time, as a decision card with a recommended option, in plain
  language.
