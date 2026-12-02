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
