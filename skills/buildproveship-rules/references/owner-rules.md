# Owner rules for every piece of work

These apply to every product and every agent. Product files add to them.

## Order of work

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
- 2026-12-01: A shared contract (the OpenAPI contract check, published package APIs, shared schemas) is guarded by a
  check. Whoever breaks one fixes it first: until `main` passes again, nothing else merges and the breaking change is
  fixed or reverted before any other work goes on (RRDPLAT-181).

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

## Jira tickets

- 2026-11-29: Every Jira ticket (RRDSCRUM, RRDTM, RRDTDM, RRDINS, BPS, RRDPLAT, RRDAPI, RRDWEB, RRDMOBILE, RRDPT)
  carries exactly one product label, set when the ticket is created: `product-design-studio`, `product-test-management`, `product-test-data`,
  `product-visual-testing`, `product-runs-evidence`, `product-portal` (portal, Overview, sign-in, onboarding, account,
  billing, tutorials), `product-insights`, `product-community` (QA Community and freelancing), `product-jira-app`,
  `product-code-quality` (customer code-quality and security scanning), `product-custom-apps` (Build and Ship apps for
  clients) or `product-platform` (CI, infrastructure, repos, brand, agents; cross-cutting). Work that also touches
  other products adds an `also-<product>` label for each, for example `also-jira-app`. Never invent another product
  label; ask the owner first. The "Open tickets with no product" filter must stay empty.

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

## E2E runs

E2E runs only by hand, during testing cycles and for E2E tickets (owner, 30 Nov 2026). Never per pull request, on `main`
or on a schedule, in any repo or in the shared config. A new `schedule` trigger needs an owner decision;
`check-workflow-cost` fails one that is not on its allowlist.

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
