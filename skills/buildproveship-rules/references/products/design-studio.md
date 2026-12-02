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
- 2026-11-30: A screen uses only tokens its area's page shell (`screens/<area>.head.html`) or the Design System defines,
  inside the `.rr-ui-v8` wrapper the shell's v8 tokens are scoped to, and the shell's Dark is the approved teal palette.
  The gate checks all three (`undefined-token`, `token-scope-missing`, `dark-palette-not-approved`), so a screen never
  reaches In review unstyled or near-black (RRDSCRUM-853, 854).
- 2026-11-30: Copy (RRDSCRUM-888): Overview heading "Welcome to Design Studio"; step 1 "1. Connect Jira data
  source"; step 3 shows Locked with "Complete steps 1 and 2 first". Project access subtitle "Manage who can open each
  design project and their permissions."; with no project the selector is disabled with "Create a design project
  first".
- 2026-11-30: A screen's current design is the newest Library version, by creation order, that holds that screen
  (RRDSCRUM-926). Never pick one version per area, and never order Library versions by label (`put-signin-6`,
  `portal-pa-home-dark-1.4.0` name how a version was made, not when): it hid Sign in and Create account from
  `design:drift`. Only Design System versions order by their semver label.
- 2026-12-01: Class and token names use the `bps-` prefix (ui-web and tokens 2.0): the leading `rr` of `rr-ui-v8`,
  `rr8-`, `--rr-v8-` and the app's `rr-` classes becomes `bps`. Saved screens are migrated once to new versions noted
  "rename only, approved version vN" that carry the source version's approval over; it is not a new approval
  (RRDSCRUM-934).
- 2026-12-02: Every customer screen goes through the design quality loop (RRDSCRUM-980): automatic rule checks against
  BuildProveShip's rules, the customer's Design System and their workspace rules, shown with fixes before approval; a
  one-click AI second opinion with a target mockup, where suggestions that break the customer's rules are set aside
  with the reason; two or three variants side by side; and rejected suggestions and fixed flaws become workspace rules.
- 2026-12-02: A customer's learned rules stay in their own workspace and never reach another tenant; the owner's rules
  (this skill's design.md) are global and apply to every workspace. A workspace rule may add to or tighten a global
  rule, never relax it (RRDSCRUM-980, 984).
- 2026-12-02: The second opinion and variants run on AWS Bedrock (Claude Sonnet 5.5 for the review and mockup, Amazon
  Nova Pro for variants), metered from each plan's AI quota through the AI gateway, with the provider kept swappable;
  the owner will revisit the choice (RRDSCRUM-980).

## Where things are

- New screens need a new Library version (`studio:put` only replaces); a version is capped at 1 MiB.
- Starter pages: one screen per page pattern in the Page patterns area (`page-patterns`), from
  `apps/dev/starter-pages/` in buildproveship; `npm run studio:starters -- <project>` adds the area to a project once
  (RRDSCRUM-806).
