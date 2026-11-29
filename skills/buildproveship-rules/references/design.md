# Design rules and conventions

Every BuildProveShip design follows these, ours and those Design Studio makes for customers. The design system is v8
(`@buildproveship/tokens`, `@buildproveship/ui-web`). The full standard with the owner's words is
`docs/design/design-standard.md` in frontend-ui; the mechanical checks are the `buildproveship-design-guardrails`
skill there.

## Look and quality

- 2026-11-28: Every design looks professional, like the owner's reference screenshots, not a wireframe. A collection
  page has page tabs with counts, a search box with filter chips, a grid/list toggle, one clear primary action, cards
  with a real thumbnail, a plain title, a category chip, the Jira key and a progress bar that says what it counts, an
  empty state that says what to do, and pagination (RRDSCRUM-762).
- 2026-11-28: Every side-menu item has an icon.
- 2026-11-28: Plain words a non-technical person understands. No internal names, ids or retired terms on screen.
- 2026-11-18: Colours and components come only from v8 tokens and ui-web. No literal colours and no local copies of a
  component.

## Themes

- 2026-11-28: Every design ships in both Dark and Light; both are drawn and checked before review. A draft in one theme
  is not ready.
- 2026-11-28: The default theme is System (follows the device). This replaces "dark is the default" (RRDSCRUM-631).

## Real data

- 2026-11-28: Every list and table design holds up with 0 items, 1,000+ items and long text. Draw the Empty, Many and
  Long text states; a list or table cannot be approved without them (RRDSCRUM-739).
- 2026-11-28: Design Studio offers a Normal and a Stress preview (Empty, 1,000 rows, Long text) for every such screen.
- 2026-11-28: Long lists have search, filters, sort, paging and a total. Titles truncate cleanly; raw UUIDs are never
  shown.

## Navigation and products

- 2026-11-28: Inside a product, the side menu shows only that product. Other products are reached only through the
  Products switcher.
- 2026-11-28: Each product has its own Overview.
- 2026-11-28: Products that are not open yet ("Coming soon") are left out of the side menu (RRDSCRUM-754). This
  replaces the older "always-visible Coming soon rows".
- 2026-11-28: Every count and item that can be clicked opens the data behind it.

## Screens and components

- 2026-11-28: One component per approved screen. Do not keep placeholders for only some modes; every mode the screen
  supports is drawn and built.
- 2026-11-25: Design pages show only the current rule. Decision history lives in Jira and `approvals.md`.

## How a design moves

- 2026-11-26: Design Studio, the Design Library in the BuildProveShip app, is the source of truth for design. The old
  hub is retired.
- 2026-11-28: Every new or fixed design is saved in Dev Design Studio as a new version, In review, and the owner is told
  where it is. Implement only after approval recorded against that exact version.
- 2026-11-28: For each reference design the owner sends: a Jira design ticket with the screenshot and his words, a
  Design Studio version in Dark and Light, then the build after the work he has put first.
- 2026-11-28: The owner's written approval "as is" lets a draft be built: align it with these conventions, record the
  approval in Jira and `approvals.md`, build it. Issues found later become Bugs.
