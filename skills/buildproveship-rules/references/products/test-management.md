# Test Management

Test cases (drafts, sources, review and approval), test libraries and the owner's test review.

## Rules

- 2026-11-28: The Test cases list is two panes: a list (ID, module chip, title with preview, status, review) and a review
  panel (Approve, Request changes, Gherkin, versions, history, comment). The owner's screenshot is the target
  (RRDTM-150).
- 2026-11-28: The list holds up with thousands of cases: search, filters, sort, 50 per page, a total and select all
  matching. No raw UUIDs, no repeated helper text.
- 2026-11-28: Obsolete cases are marked obsolete with a required reason, never deleted; Restore is for Owners and Admins
  only; the list shows active cases unless "Show obsolete" is on (RRDSCRUM-715).
- 2026-11-28: A "Design changed" filter shows cases whose screen design changed since they were written (RRDTM-140).
- 2026-11-18: Only the owner approves tests; every test starts Not Reviewed.
- 2026-11-24: Gherkin: no quotes in step text, every assertion is a Then, assertion steps name actual, expected and
  reasonForFailure, Page Object Model only, features follow the Feature and Journey tree.
- 2026-11-30: Copy (RRDSCRUM-888): Overview subtitle "Track coverage, active test runs, and release readiness for
  <workspace>."; a skipped tour shows "Tour skipped. Replay tour" inline; the runs metric's action is "Link a run →".
- 2026-11-30: Each test case records the environments it runs in: all, or the ones the customer picks (dev only, uat
  only, ...). The customer chooses; environment tags in the case (such as `@dev`, `@uat`) set it, and a case with no
  such tags gets an AI suggestion that the customer confirms (RRDTM-155).
- 2026-12-02: Code layout (RRDSCRUM-938): runs, plans, defects and evidence live in `products/test-management`; intake,
  drafts and source tests are a shared module under `packages/` that the shell, Design Studio, Jira and Test Management import.
- 2026-12-05: A run's release is the name its CI upload carries (such as `v1.4.0`); release sign-off reuses that name
  (RRDSCRUM-1087, RRDSCRUM-1057).
- 2026-12-05: A defect counts against its Found in release, filled from the run it came from, else picked from the
  known release names; never free text, never the Build field. The form change is designed in Design Studio first;
  Fixed in release comes later (RRDSCRUM-1091).
- 2026-12-06: Picking a defect's Found in release is optional when the run named none. The defect saves without one
  and dashboards show it under No release until someone sets it (RRDSCRUM-1091).
- 2026-12-06: The Author a test case form states its limits: the release name is up to 32 characters, and a
  failed run is retried 0 to 3 times, 1 by default (owner decision, RRDSCRUM-1108).
- 2026-12-06: Manual run evidence may be a PDF, up to 10 MB, checked by its `%PDF-` header. A PDF cannot be scanned
  for secrets, so like video it is stored unscanned: never shown to a Viewer and never on a public proof. This updates
  the 28 Nov evidence policy (owner decision, 23:50 UTC, RRDSCRUM-1168).
- 2026-12-06: A manual run step may carry a note and, when blocked, a free-text reason beside its reason code. Each is
  up to 1,000 characters, scanned and redacted for secrets like text evidence before it is stored, kept as long as the
  project keeps evidence and then deleted, and never shown on a release proof. This replaces the 26 Nov refusal for
  these two fields only; actual results stay refused (owner decision, 23:56 UTC, RRDSCRUM-1168).
- 2026-12-07: Marking a manual run step Blocked asks for both: a required Reason chosen from the closed list
  (Environment unavailable, Test data unavailable, Dependency failed, Blocked by defect, Not applicable, Out of scope)
  and an optional "Why is it blocked?" free text, up to 1,000 characters. The step does not save without a Reason
  (owner decision, 00:21 UTC, RRDSCRUM-1136, design manual-runner v2).
- 2026-12-07: A release proof share link lasts 14 days by default, as the design shows: Copy share link on the proof
  page makes a 14-day link. The share-link service offers release proofs 7, 14, 30 or 90 days; live dashboards keep 7,
  30 or 90 and their own default (owner decision, 02:09 UTC, RRDSCRUM-1058, design release-proof v7).
- 2026-12-07: A test case with no test data may be reviewed. Its review binds an empty data review and asks no data
  source. A case that names a data reference with no reviewed row is refused with the reason (400), never reported as
  a storage outage (owner decision, 02:44 UTC, RRDSCRUM-1174).
- 2026-12-07: The MVP feature set (config/features.uat.json, shared by UAT and the release Dev) reviews test cases.
  Reviewing a case is case authoring, never behind test-data review (dataReview); where no test data source is set up,
  a case that names test data is refused with the reason (400). Manual defects are in the MVP too, and turn on once
  hosted central has a defects store; billing stays off until Stripe is set up; every other flag is unchanged (owner
  decision, 03:09 UTC, BPSRUN-18).
