# Insights and reporting

One shared reporting engine with two faces: QA reporting and verified business dashboards fed by a customer's own
data. Every number reconciles to its source and shows Verified or Unverified.

## Rules

- 2026-11-25: Dashboards are designed in Design Studio; the engine only displays them.
- 2026-11-25: Customer field matching uses AWS Bedrock with a small model; without AI, name matching pre-fills the
  manual mapping. A customer-made mapping shows Unverified until staff review it.
- 2026-11-25: Connectors are read-only (list and get only). Never guess a vendor's API before its documentation arrives.
- 2026-11-25: Connector builds stay deferred until a customer signs.
- 2026-12-02: Code layout (RRDSCRUM-938): the reporting code is a shared package under `packages/`, not a product, so
  Design Studio imports it without a product-to-product import.
- 2026-12-03: Live dashboards stay on AWS (RRDSCRUM-1044): a separate memory-capped refresh worker loads each source into
  one DuckDB file per workspace and precomputes a snapshot per dashboard; views and share links read only the snapshot.
  Uploaded files go to our app, not to Cloudflare R2.
- 2026-12-03: Share links are one generic service keyed by a target kind (dashboard, release proof): a 256-bit token
  stored only as a hash, an expiry, revoke at any time, audit events (RRDSCRUM-1053).
- 2026-12-04: One core dashboard engine serves our own release reporting and anyone on the internet (RRDSCRUM-1044): one
  generic records table per workspace, not one table per subject; our test data goes through the same pipeline.
- 2026-12-04: Users make their own draft KPIs with a guided builder, stored as structured settings, never SQL or
  AI-written code. Drafts work on the user's own dashboards at once; a KPI is approved only to share or publish a
  dashboard. Our catalog KPIs start proposed and are approved by the owner (RRDSCRUM-1044).
- 2026-12-04: Free plans have limits: upload size and rows, short source timeouts, one refresh at a time, widget caps,
  AI mapping calls per day. No raw SQL and no database connectors yet (RRDSCRUM-1044).
- 2026-12-04: Creating a dashboard is generic, not built for ERP data (RRDSCRUM-1044): a user starts from any data of
  their own and picks measures from its own columns. Matching to standard fields and the Manufacturing, Sales and QA
  KPI packs are optional starting points, never a required step.
- 2026-12-04: The owner approved the catalog KPI "Invoices raised" (invoice-count version 1) (RRDSCRUM-1050).
- 2026-12-04: The dashboard builder was first made for one customer's demo; it is now a general BI builder anyone can use.
  Build and prove it on our own Test Management data first (test results, runs, defects, test case review), fed in
  directly with nothing to match. ERP templates come later (RRDSCRUM-1044, RRDSCRUM-1079).
- 2026-12-04: The owner approved three QA catalog KPIs for Test Management's own results (RRDSCRUM-1061), each
  version 1: "Failed results" (failed-results), "Blocked results" (blocked-results) and "CI runs" (ci-runs, a retried
  run counts once). Over Test results, pass rate (pass-rate version 1) is Passed over Passed and Failed; Blocked,
  Unexecuted and a result with no outcome are not executed.
- 2026-12-05: The owner approved in writing the generic creation screens as Gemini reviewed them: "Check your columns"
  (cds-map v6) and "Add a chart" (dsd-kpi v6), Dev Design Studio Library put-dsd-kpi-84. A summary or preview panel
  beside the builder keeps its own height; the breadcrumb is the way back from a setup step (RRDSCRUM-1079).
- 2026-12-06: The owner approved four QA catalog KPIs for the Test Management templates (RRDSCRUM-1090), one card
  each, all version 1:
  - "Open defects" (open-defects) counts defects whose status is Open, by the date they were raised.
  - "Slowest features" (slowest-features) is the average duration in seconds of each feature's results (latest attempt
    per CI run), slowest first, top 10, with results that have no duration left out.
  - "Test cases by review status" (test-cases-by-review-status) counts current cases at their latest revision, Reviewed
    or Not reviewed, with obsolete cases left out.
  - "Cases not run in the newest release" (cases-not-run) counts current cases with no result from the newest release a
    CI upload named, never-run cases included. Checking an older or picked release is not in version 1.
    "Defects found" over the Defects feed counts every defect raised. "Open defects by feature" waits until defects carry
    a feature.

## Temporary exceptions and deferred scope

Each entry is a deliberate gap between a design and the code. Do not "fix" it; delete the entry in the ticket that
closes it (owner, 6 Dec 2026, after consulting Gemini).

- 2026-12-06: **Defects template card:** shows 2 charts, "Defects found per release" and "Open defects by
  severity". Do not add the third designed chart, "Open defects by feature", until defects carry a feature. Exit:
  RRDSCRUM-1112, whose done list deletes this entry. (Owner card "Two charts for now", RRDSCRUM-1079.)
