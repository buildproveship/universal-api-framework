# Insights and reporting

One shared reporting engine with two faces: QA reporting and verified business dashboards fed by a customer's own
data. Every number reconciles to its source and shows Verified or Unverified.

## Rules

- 2026-11-25: Dashboards are designed in Design Studio; the engine only displays them.
- 2026-11-25: Every KPI starts proposed; a dashboard is approved only when every KPI it uses is approved.
- 2026-11-25: Customer field matching uses AWS Bedrock with a small model; without AI, name matching pre-fills the
  manual mapping. A customer-made mapping shows Unverified until staff review it.
- 2026-11-25: Connectors are read-only (list and get only). Never guess a vendor's API before its documentation arrives.
- 2026-11-25: Connector builds stay deferred until a customer signs.
- 2026-12-02: Code layout (RRDSCRUM-938): the reporting code is a shared package under `packages/`, not a product, so
  Design Studio imports it without a product-to-product import.
