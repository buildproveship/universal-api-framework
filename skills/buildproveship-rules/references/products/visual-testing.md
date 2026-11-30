# Visual Testing

Screen capture, baselines, comparison and review, built into BuildProveShip.

## Rules

- 2026-11-28: A full in-app product, for our own use first: Super Admin only, Dev only; the `visualTesting` flag is
  refused in Production.
- 2026-11-28: The first check is the signed-out entry page.
- 2026-11-28: The designs follow the reference standard in Dark and Light (RRDSCRUM-760).
- 2026-11-29: Design match is a Visual Testing check for the owner and for customers: an approved Design Studio version
  is the baseline for its linked screen, and the check runs on each deploy as the final step before Done. It reuses
  the deployed-build check's runner and size and zoom matrix, not a second suite (RRDSCRUM-836, builds on 832).
- 2026-11-29: Design match is a close match, not pixel-exact and not layout-only: a small pixel tolerance, with changing
  areas (clocks, IDs, avatars) masked and listed. Real layout, colour or text changes fail (RRDSCRUM-836).

## Where things are

- Epic RRDSCRUM-126; capture RRDWEB-11; baselines and review RRDSCRUM-127; API under `/api/visual-testing/v1`.
