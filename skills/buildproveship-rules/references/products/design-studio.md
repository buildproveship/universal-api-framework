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
- 2026-12-02: Customers build screens from our component library first and use AI only for what it cannot cover, to save
  their AI quota. The library grows slowly over time from `@buildproveship/ui-web` and the page patterns, one source and
  never copied: a component enters only through ui-web with an owner-approved design. Design Studio offers a component
  picker, composes AI output from library components first, and shows the quota used and saved (RRDSCRUM-995 to 999).

- 2026-12-02: Brand and Data sources belong to the workspace and work with no design project; New from Jira starts a
  design project itself (name, Jira site, tickets, requirements summary, Propose screens). A page that needs a project
  shows its own next step, never "Back to Design Studio" (RRDSCRUM-1031, 1033, 1038).
- 2026-12-02: Design Studio pages follow Google's high-fidelity mockups (owner standing decision; only WCAG AA may
  darken a colour, keeping its hue); our logo, top bar and left nav never change. A replaced look stays as a named
  alternative, nothing deleted (RRDSCRUM-1030 to 1038).
- 2026-12-06: A start-up migration of saved versions (such as the bps- rename) copies only what keeps the current
  screens drawn correctly, never every version a wider "in use" list finds, so it always fits the 100-per-kind limit.
  Before its PR merges it is dry-run on a VACUUM INTO copy of the real Dev store, and a refusal names its counts
  (RRDSCRUM-1169, after a Dev start was blocked by 27 needless successors).
- 2026-12-09: Screen review never hides a waiting draft behind the Library version picker: the queue and search surface
  waiting screens in other Library versions with a one-click switch, and Overview's "N screens waiting for review" opens
  them directly (BPSDS-125).
- 2026-12-10: AI screen proposals build their guide from `design.md` and the page pattern starters, run static gate,
  computed-render (Dark, Light, 360px) and review checks with up to 2 fix rounds, record first-round pass metrics and
  render evidence bound to the saved revision, and report "Needs fixing" with findings instead of saving a failing draft
  (BPSDS-13).
- 2026-12-11: Design Studio Components & Manual Composition (BPSDS-176 / BPSDS-28 / BPSDS-114 / BPSDS-47 / BPSDS-26):
  1. The Components catalogue uses plain customer copy (no legacy "Hub" wording), search, category filter chips, Light/Dark
     live thumbnails, and a responsive categorized card grid backed by `activeComponentCatalogue` (single source of truth
     from `@buildproveship/ui-web` + starter patterns).
  2. Component Detail previews every component state across Light, Dark, and Mobile (390px) viewports and displays three
     separate version sections: workspace versions (workspace-private by default, never auto-shared), BuildProveShip
     library versions, and reviewed community components.
  3. Retired legacy catalogue entries remain read-only for history and are excluded from active browsing, the Component
     Picker, and AI composition.
  4. Manual Screen Editor and Component Picker insert approved components and save new `In review` Library versions via
     `putScreen` with zero AI calls, leaving older approved versions intact and read-only.

## Where things are

- New screens need a new Library version (`studio:put` only replaces); a version is capped at 1 MiB.
- Starter pages: one screen per page pattern in the Page patterns area (`page-patterns`), from
  `apps/dev/starter-pages/` in buildproveship; `npm run studio:starters -- <project>` adds the area to a project once
  (RRDSCRUM-806).
