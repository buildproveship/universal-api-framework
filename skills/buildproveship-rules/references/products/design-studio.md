# Design Studio

The Design Library inside BuildProveShip: projects, Design Systems, Library versions, journeys, screens, review and
approval, dashboards. It is the design source of truth for us and for customers, who must be able to use it like Canva
or Wix without Jira or technical knowledge.

## Rules

- 2026-11-26: Design Studio is the design source of truth, always. The old Design Library hub is retired, history only.
- 2026-11-28: Super Admin only on UAT; files on the UAT volume with no backup for now (data can be re-imported). An S3
  adapter comes before Production.
- 2026-11-28: Every fixed or approved design is kept current in Dev Design Studio as a new version.
- 2026-11-28: Agents never press Approve. The owner approves, requests changes and comments in Design Studio; a Request
  changes is picked up by an agent who saves a new version.
- 2026-11-28: Segments: Owners and Admins add them; removing one marks it obsolete, never a hard delete; screens move on
  their next save. Data sources may be hard-deleted.
- 2026-11-28: List and table screens cannot be approved without the Empty, Many and Long text states (RRDSCRUM-739).
- 2026-11-28: "Review again" puts all 276 hub-imported screens back In review; hub approvals stay as history
  (RRDSCRUM-770).
- 2026-11-28: A Super Admin "Preview in Dev" button shows every design inside Dev; real screens are then built area by
  area, onboarding first (RRDSCRUM-770).
- 2026-11-28: Each design is linked to the code screen that implements it, so a design change marks Dev as behind
  (RRDSCRUM-769).
- 2026-11-25: Customers design their reporting dashboards here; the reporting engine only displays them. One dashboard
  contract, no second builder.
- 2026-11-25: AI screen proposals start on a small model; a customer may pick a bigger one and sees it use quota faster.
- 2026-11-29: Screens made by agents or by AI pass the design gate (`agentGateFindings`) before they reach In review;
  `studio:put` is the only way agents save screens, and it needs `<name>.dark.png`, `.light.png` and `.stress.png`
  self-review screenshots beside the page (RRDSCRUM-804).

## Where things are

- New screens need a new Library version (`studio:put` only replaces); a version is capped at 1 MiB.
