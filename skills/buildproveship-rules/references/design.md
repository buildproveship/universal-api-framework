# Design rules and conventions

Every BuildProveShip design follows these, ours and those Design Studio makes for customers. One rule per line, each
with its date and tickets; history and the owner's words live in Jira. The design system is v8
(`@buildproveship/tokens`, `@buildproveship/ui-web`); the full standard is `docs/design/design-standard.md` in
frontend-ui. Checks: Design Studio's agent gate (`agentGateFindings`), `npm run design:review` (drawn checks, AI
review, Actual and Expected in Dark and Light) and the app's browser tests.

## Look

- 2026-11-28: Every design looks finished, like the owner's reference screenshots: never a wireframe, grey
  placeholder bars, hatched or dotted fills, dashed buttons or tall empty boxes. Thumbnails show the real screen, or a
  dashed "No preview" box with the action to add one (RRDSCRUM-762, 787, 788, 811, 856, 857, 869).
- 2026-11-18: Colours and components come only from v8 tokens and ui-web: no literal colours, no local copies.
- 2026-11-28: Plain words a non-technical person understands. No internal names, ids, raw UUIDs, retired terms, Jira
  keys, "Placeholder:" labels, approval dates or notes about the design on screen; "Draft" belongs in the version
  name, never a banner or label on the screen (RRDSCRUM-869, 963).
- 2026-11-29: Titles are words, never code names (`UsageMeter` is "Usage Meter"); add a category chip when it helps
  (RRDSCRUM-856).
- 2026-12-02: A screen built from an AI mockup takes its layout, never its flaws: no garbled or invented text, lorem
  ipsum or stock names, no repeated value where each must differ (every contrast ratio is computed), no duplicate
  card, no invented or third-party logo (generic type icons), and its Title Case becomes sentence case. Gate:
  `mockup-filler` (RRDSCRUM-1031, 1034, 1038).
- 2026-11-29: Contrast in Dark and Light: text and every button label 4.5:1 against its own fill (a button never keeps
  its Dark fill in Light; white on a light accent fails), field borders and focus rings 3:1, metadata at least 12px
  (RRDSCRUM-783, 869).
- 2026-11-30: Surfaces come in four tiers of the v8 names: `canvas` (page), `surface` (cards, side menu, top bar,
  dialogs), `surface-sunken` (hover, segmented-control tracks, secondary inputs) and `mint` (current side-menu item,
  selected card), outlined by 1px `rule` borders; the active card, focused input and current tab get a 2px `focus`
  border. Light pairs the border with `shadow-sm`; Dark uses borders and no card shadow; never pure black
  (RRDSCRUM-888).
- 2026-11-30: Radii: `radius-sm` (6px) side-menu rows and badges, `radius-control` (8px) buttons and inputs,
  `radius-md` (12px) cards and dialogs, `radius-pill` status pills. Type: Inter for UI, Schibsted Grotesk for
  headings, IBM Plex Mono for IDs, environment badges and run hashes; small labels and eyebrows sentence case at 13px,
  never uppercase (no `text-transform: uppercase`, no capitals typed in) or under 12px, on marketing pages too
  (RRDSCRUM-682, 888, 963).
- 2026-11-29: Icons everywhere a meaning needs one: every side-menu item, every callout (info, warning, error,
  success), every status (spinner Generating, dot Draft and In review, warning Changes requested and Requirement
  changed, check Approved, arrows Superseded, cross Failed). A blank or filled square is a defect (RRDSCRUM-856).
- 2026-12-02: Status colours (green, amber, red, blue) mark a status, a review state or a value's meaning (Required
  amber, Separate approval blue, Not granted red, others neutral), and coloured dots may mark the plain facts of a
  file a drop zone takes ("JSON manifest", "Up to 1 MiB"), as Google's target draws them (RRDSCRUM-989, 991, 992;
  owner, 2 Dec 2026). No gate yet.

## Layout

- 2026-11-29: Headers are compact: title and one subtitle line, no stacked empty blocks, content within the first
  screen. The eyebrow adds context (workspace, Jira site) and never repeats the title or product (RRDSCRUM-785, 790,
  856).
- 2026-11-29: Cards side by side in a row are the same height, with their actions pinned to the bottom on one line
  (RRDSCRUM-856, 869).
- 2026-12-05: A summary or preview panel (`<aside>`) beside a form keeps its own height and stays in view while the
  form scrolls; peer cards in a row still match (owner decision, RRDSCRUM-1079).
- 2026-12-06: A layout that stacks at 390 px keeps each value's label (column headers become row labels), shows no
  debug outlines, and never cuts a title mid-sentence without an ellipsis and a way to read it all. An empty state
  uses a meaningful icon, never a solid colour block (Gemini review, RRDSCRUM-1107).
- 2026-12-02: A segmented control has no empty track: its options share the track's width equally (`grid`, one
  column each), or the track hugs the options (`inline-flex`, `width: fit-content`). Never a full-width track with the
  options pressed to the left (RRDSCRUM-963).
- 2026-11-29: Page tabs are one line, at most 40px, underline for the current one, with a count pill (RRDSCRUM-780).
- 2026-11-29: A collection page has one toolbar row at 1280px and wider: search, filter chips (+ More), sort, the
  grid/list toggle, then the primary action. A filter with more than 6 options is a dropdown with counts; each filter is
  offered once; segments are one row of pills, empty ones last. The first item shows above the fold at 1280x800
  (RRDSCRUM-762, 781, 809, 810).
- 2026-11-29: Gallery cards and queue rows show the picture, plain title, area chip, Jira key, status pill, progress
  saying what it counts, and one action, with numbered pages. Queues are compact rows (about 48px) with search, status
  filters with counts (default: needs action), grouping, Prev and Next, and done groups collapsed (RRDSCRUM-762, 796,
  798, 799, 811, 857).
- 2026-11-29: Lists of things are rows or cards, never bare bullets or comma lists: states, tags and statuses are
  subtle pills; switchers are one compact row of pills; metadata of different kinds sits in its own chip, pill or
  column (RRDSCRUM-789, 793, 812, 856, 869).
- 2026-11-29: Labels never break inside a word: wrap between words or cut with an ellipsis and a hover title
  (RRDSCRUM-784). A button label is one line (RRDSCRUM-856).
- 2026-11-29: Work pages use the available width; only reading text caps its line length. Sizes are rem/em and grow
  with browser zoom to 200%. A design preview keeps its designed width, scaled and centred (RRDSCRUM-820, 821, 825).

## Shell and components

- 2026-11-30: The top bar is 56px (`layout-top-bar`), sticky, `surface` with a `rule` bottom border. Left: brand mark
  and wordmark, a slash, the workspace switcher pill; the product switcher only on product routes, never on Workspace
  or Settings. Right: the environment pill ("Dev · Mock data") and a 32px avatar that opens the Account menu
  (RRDSCRUM-888).
- 2026-11-30: The side menu is 240px (`layout-side-menu`) on `surface` with a `rule` right border; rows are 36px
  (`layout-nav-row`) with a 16px icon. Default `ink-muted`; hover `ink` on `surface-sunken`; current `teal` text and
  icon on `mint` at weight 500 (RRDSCRUM-888).
- 2026-12-02: A hovered side-menu row is subtler than the current row: hover is `nav-hover`, closer to `surface` than
  `mint` is, in Dark and Light, so hover never reads as selected. Guard: ui-web `v8-tokens.test.ts` (RRDSCRUM-1032).
- 2026-11-30: Appearance offers three theme cards in a row (Light, Dark, System split diagonally), each a mini
  wireframe of the real tokens, a title and a selection circle that fills with a check when chosen; the chosen card
  has a 2px `focus` border on `mint` (RRDSCRUM-888).
- 2026-11-30: Metric cards in a row show a label, the value and one action ("Link a run →"); a passive status
  becomes an entry point. An empty state is one dashed-`rule` panel: a 40px icon badge, a heading, one short
  description of at most 420px and one primary action (RRDSCRUM-782, 888).
- 2026-12-02: Every signed-in page draws the one shared top bar (project and environment once, from the shared
  environment pill; the Account avatar with the person's initials); no page keeps an older header with the project as
  an underlined link and the environment as text after a slash (RRDSCRUM-969 to 978).
- 2026-12-02: A popover or menu opens anchored under its trigger, on an elevated surface, and never clips the heading
  behind it. Status tags inside a menu ("Current", "Coming soon") are borderless text, not bordered boxes
  (RRDSCRUM-977).
- 2026-12-02: A menu trigger is a button with a chevron, never a bare text link. The Account menu starts with who is
  signed in (name and email). Two items never differ only by a qualifier ("Profile settings" and "Settings"): each
  says what it is for (RRDSCRUM-978). The Account menu lists Tutorials, Profile settings, Appearance, Project access and
  Sign out; there is no generic "Settings" item (owner, 2 Dec 2026, RRDSCRUM-978).
- 2026-12-02: Read-only settings are a label/value list, never disabled inputs; a page with no real action has no
  primary button (RRDSCRUM-976).
- 2026-12-02: A segmented control's selected option differs from its track by at least 3:1 (fill or border, WCAG
  1.4.11) in Dark and Light, with one even inset on every side; one shared component draws every segmented control
  (RRDSCRUM-977, 964).

## Words

- 2026-11-30: Active voice. Headings are 3 to 6 words; descriptions say what the person gets, never system internals.
  Sign up and Sign in have their own heading and side panel, and the primary button matches the chosen tab. Counts
  include the owner ("1 member · 0 invitations pending") (RRDSCRUM-888).
- 2026-12-02: Never invent prices, plan limits, customer counts or other facts the owner has not given; leave the item
  out and ask (RRDSCRUM-963).
- 2026-12-02: Every step of a sequence has its own label; two steps never share a word such as "Prove"
  (RRDSCRUM-963).
- 2026-12-02: What is available now carries the weight: a product that is live gets the lead card and the primary
  action; the rest are visibly secondary with a "Coming soon" pill (RRDSCRUM-963).
- 2026-12-02: A list shown in more than one place (products in the switcher, cards and footer) renders from one source
  (ui-web `portalProducts`) and is never a hand-copied subset (RRDSCRUM-963).
- 2026-12-02: A marketing page (the website, a landing page) may repeat its one call to action, same label and same
  target, in the hero and the closing section; app and account screens keep one primary (owner, RRDSCRUM-963).
- 2026-11-30: A page has one primary action, never repeated in a table footer. A recovery action sits where the event
  is shown ("Tour skipped. Replay tour"), never only in Account settings (RRDSCRUM-888).
  An empty state may hold its own filled primary even when the header has one, as Google's target draws it (owner, 2 Dec 2026: Google's target mockups win; the other form stays an allowed variant).
- 2026-12-02: One word per thing: a page, its buttons and its empty states use the nav's word ("Test cases", so "Go to
  test cases", never "Go to scenarios"). No implementation words in customer copy ("immutable row", "run
  associations", "bundle", "versioned settings determine the scope") (RRDSCRUM-972 to 975, 976).
- 2026-12-02: A heading never promises what the page cannot do: invitation-only sign-up says "Request workspace
  access", not "Create your account" (RRDSCRUM-979).
- 2026-12-02: Customer copy never says UUID, alias, obsolete (outside the "Show obsolete" filter), read-only or
  Unexecuted; a test is a "test case", never a "scenario". Every button label is sentence case ("Run selected",
  "Link to test plan", never "Trigger Selected Runs"). Gate: `test-intake-forms.component.test.tsx` in buildproveship
  (RRDSCRUM-989, 992, 993).

## Say it once

- 2026-11-30: The logo appears once per screen (the top bar); value panels and cards never repeat it. No developer
  notes in user copy ("illustration, not live results") (RRDSCRUM-900).
- 2026-11-30: An environment or mode state ("Preview · Execution disabled") is a pill in the top bar, never a loose
  sentence above the page (RRDSCRUM-902).
- 2026-11-29: Each piece of context appears once on a screen: no title or product repeated in the eyebrow, no group
  label repeated in its rows, no list shown twice (pills, then the same words in a table), no sentence repeated in a
  card and a side panel. A heading under a switcher names the chosen option only (RRDSCRUM-785, 794, 856, 869).
- 2026-11-29: Sibling rows say what differs ("Normal · 46%", "Limit reached · 100%") (RRDSCRUM-856).
- 2026-12-02: An explanation shared by several pages ("Execution requirements") lives on one page (Application
  settings) and is never repeated at the top of every page. A disclosure is a quiet text toggle, never a full-width
  brand-colour bar. No box sits inside another box of the same surface (RRDSCRUM-972 to 976).
- 2026-12-06: The project and environment are shown once, in the top bar; the page description never repeats them
  as a breadcrumb line (Gemini review, RRDSCRUM-1105).
- 2026-12-06: No design-preview, synthetic-data or prototype notice, unresolved engineering note ("length limit
  unresolved"), owner-review remark or placeholder status badge ("Policy pending") appears in a screen. A status
  message states the real state and the next action ("We couldn't confirm the save." with Retry). Gate:
  `internal-note-on-screen` in buildproveship `design-lint/review-rules.ts` (Gemini review, RRDSCRUM-1108, 1109).
- 2026-12-06: No approval note ("Approved by Rahul on …", "Not in any approved design") or Jira key appears in a
  screen. Gates: `internal-note-on-screen`, `design-note-on-screen` (Gemini review, RRDSCRUM-1166).

## Actions

- 2026-12-06: Actions in one list follow one pattern, verb first and naming the thing ("Review test cases", "Review
  failures", "Record decision"), never a mix of "Review", "Open run" and "Open". A form's submit sits with Cancel in
  its footer, never floating alone. A secondary table action (Clear selection) keeps its control type and place in
  every state (Gemini review, RRDSCRUM-1105, 1107, 1108).

"Execution requirements" may also sit as a quiet disclosure at the bottom of "Review this version" on Create a test
case, as Google's target draws it (owner, 2 Dec 2026: Google's target mockups win; the other form stays an allowed variant).

- 2026-11-29: An action is a button, never a link in a sentence. It sits next to what it acts on: row actions on the
  row ("Continue →", whole row clickable with hover), list actions (Add, See all) at the right of the list header,
  form actions in one footer bar (helper line left, Cancel and the primary right, cost stated: "It uses 1
  generation"), a note about an action directly under it (RRDSCRUM-797, 856, 857, 869).
  A drop zone's sentence may carry its picker as a link ("Drop your file here or browse files") (owner, 2 Dec 2026: Google's target mockups win; the other form stays an allowed variant).
- 2026-11-29: A primary action is never enabled when it would act on nothing: on a one-field form it stays disabled
  until the field has a value; a count-based action names the count and is disabled at 0 with the reason; every
  choice shows how many items it covers. A disabled or locked control says why on hover and focus ("Create a design
  project first", "Complete steps 1 and 2 first") (RRDSCRUM-834, 888; owner decision 30 Nov 2026 on Verify email,
  RRDSCRUM-869).
- 2026-12-02: Exception, from Google's target (RRDSCRUM-1035): a "New design project" create form is never greyed out
  for an empty name; pressing it shows the inline error on the field.
- 2026-11-29: A confirm offers only choices that do something; a required reason is a textarea with a placeholder and
  a required marker; inline choices keep their fieldset and legend (RRDSCRUM-834).
- 2026-11-29: Confirmations ("Unlink LinkedIn?") and sign-in checks ("Confirm it is you") are modal dialogs centred
  over the page with a backdrop, never in place of the page or below it (RRDSCRUM-869).
- 2026-11-29: Wherever a person can approve, they can request changes beside it; the decision stays visible without
  scrolling, follows the acceptance criteria, and on a queue moves to the next item (Approve & Next, key A)
  (RRDSCRUM-795, 800, 801, 857).
- 2026-11-29: Batch approval still records one approval per screen, pinned to its version, by the person who confirmed
  (RRDSCRUM-802).
- 2026-12-02: A disabled control says why in visible text; `aria-describedby` from the control to visible text that
  explains it ("Page 1 of 1" for a disabled Next) counts. Gate: `test-intake-forms.component.test.tsx` (RRDSCRUM-993).
- 2026-12-02: A flow has one filled primary. Its dismiss is one "Cancel" in the footer, or, as Google's target draws
  Reconcile, Cancel at the top of the card and Close in its footer (owner, 2 Dec 2026: Google's target mockups win; the other form stays an allowed variant). Gate:
  `test-intake-forms.component.test.tsx` (RRDSCRUM-991, 992).
- 2026-12-02: No control for a switched-off feature: it is left out ("Run selected" only with execution, "Link to test
  plan" only with test plans). A bulk bar is always shown, its actions disabled with one helper line until something
  is selected, as Google's target draws it; showing it only after a selection stays an allowed variant (owner, 2 Dec
  2026). Gate: `test-intake-forms.component.test.tsx` (RRDSCRUM-993).
- 2026-12-02: Alternative ways to do one job ("Reconcile existing source cases", "Import source definitions", "Preview
  BDD feature file") are one ui-web tab row, each tab one card (heading, one or two plain lines, a large drop zone, a
  row of facts, a footer with the dismiss and an arrowed primary) (RRDSCRUM-991, 992; Google target). No gate yet.
- 2026-12-02: A short "?" help button beside a section heading opens that section's explanation in place
  (ui-web `HelpButton`); it never leads nowhere (RRDSCRUM-993; owner, 2 Dec 2026).

## Progress and sequences

- 2026-11-29: A wizard step shows a stepper in its header (done steps checked, the current one highlighted, later
  ones plain), with no numbered subheading repeating the title. Any sequence is numbered, joined by one centred
  connector and an ordered list for screen readers (RRDSCRUM-791, 856).
- 2026-11-30: A one-step flow (sign in) shows no stepper or progress rail; account screens are one card (the form,
  one value panel) under the top bar (RRDSCRUM-898).
- 2026-11-29: Every "X of Y" has a progress bar with the same numbers; a staged job shows its step ("step 3 of 5")
  (RRDSCRUM-856).
- 2026-11-29: A busy button shows a spinner inside it and says what is happening once; a loading state shows a
  spinner and what is happening, never grey bars alone (RRDSCRUM-869).

## States and forms

- 2026-11-30: Every sign-in offers a way to get an account (a Sign in / Create account switch; where sign-up is off it
  says how to request access). A sign-in field says what it accepts ("Email or username", placeholder
  name@company.com) and "Forgot password?" sits at the right of the Password label (RRDSCRUM-899, 901).
- 2026-11-29: Every state keeps the screen's frame: heading, mode switcher, field labels and placeholders. Only the
  message and the part it is about change (RRDSCRUM-869).
- 2026-11-29: A failed load hides what it could not load and offers Try again (RRDSCRUM-869).
- 2026-12-06: An access-denied or error state is never a dead end: it offers a way back ("Back to test cases") and,
  where it helps, Request access. It hides the page actions the person cannot use (Create, Import) and the details it
  says are hidden (title, path, owner, breadcrumbs). Gate: `dead-end-state` (Gemini review, RRDSCRUM-1107, 1109).
- 2026-12-06: A state's own name ("Denied", "Stale", "Uncertain") is never shown as a label above its heading; the
  heading says what happened. Gate: `state-name-eyebrow` (Gemini review, RRDSCRUM-1166).
- 2026-12-06: A loading state always shows a spinner, progress bar or a skeleton that mirrors the loaded layout; it is
  never a blank page. Gate: `blank-loading-state` (Gemini review, RRDSCRUM-1166).
- 2026-12-06: Every part of a state describes the record that state shows: a footer or summary never names another
  run or another count. Gate: `run-id-mismatch` (Gemini review, RRDSCRUM-1166).
- 2026-12-02: "We couldn't reach …" means a request failed to reach us, nothing else. A step that stops before any
  request, or a server refusal, says what actually happened, and its Retry sends the request again (RRDSCRUM-961).
- 2026-11-29: Never stack two full-width callouts; a second message is a quiet one-line note with its icon
  (RRDSCRUM-856).
- 2026-11-29: An inline error says what went wrong, never a format rule the value already meets (RRDSCRUM-869).
- 2026-11-30: A form never opens red: a field shows its error only after the person leaves it on this screen or
  submits. Moving between screens (Sign in to Create account) starts with no field marked. Gate:
  `error-on-fresh-form` (RRDSCRUM-925).
- 2026-11-30: An error keeps the person on the step where it happened, with that step's form, so they can fix it and
  try again (a refused new password stays on Set a new password). An error notice is red with the error icon, never
  the teal or blue info callout. Every such flow has a browser journey test end to end, on Dev's mock and on UAT's
  Cognito (owner, "ensure that these kind of issues dont happen for customers or me in the future"; RRDSCRUM-920).
- 2026-12-02: An error marks only the field it is about, and that field names the error with `aria-describedby`; a
  wrong code never outlines the password field too (owner, reset screen on Dev). Gate: `invalid-without-its-error`.
  Dev's sign-in mock accepts 123456 for any address, so a reset on Dev never fails for a missing account (RRDSCRUM-963).
- 2026-11-29: A one-time code is one field (`autocomplete="one-time-code"`, numeric keyboard), never one-digit boxes
  (RRDSCRUM-869).
- 2026-11-29: Labels sit above fields. A list the person chooses from has a checkbox per row (key and title on one
  line, status pill beside it) and, from 3 rows, "Select all (N)" in its header (RRDSCRUM-856).
- 2026-11-29: An uploaded image shows a thumbnail and Replace (or Upload when empty); an input that imports or fetches
  has its button beside it and says what it brings in (RRDSCRUM-857).
- 2026-12-02: A blocked state ("Execution is not configured", "Choose a test case first") is one panel that says why
  once and offers exactly one next step; never a dead end, never four big "Unavailable" values (one quiet line says
  why) (RRDSCRUM-971, 973, 974).
- 2026-12-02: An empty or blocked page offers its own next step ("New from Jira", "Add data source"): never "No X yet"
  whose only action is "Back to …", and never a page that asks for the thing it exists to start ("Start a design
  project first" on New from Jira). Gate: `dead-end-state`; guard: Design Studio `no-project.test.tsx`
  (RRDSCRUM-1032, 1033).
- 2026-12-02: An empty list keeps its filter row and columns and shows its empty state inside the list body; a list
  page puts its actions in the header row (one filled primary) and its filters in one aligned row above the list
  (RRDSCRUM-972, 973).
- 2026-12-02: Every text field, text area and select draws a visible border and fill, at least 3:1 against its
  surface in Light and Dark, with one fixed spacing between label, field and hint: ui-web `Field`, `TextArea` and
  `Select`, never a bare native control. File choice uses ui-web `FileDrop`; no visible native file input, checkbox or
  select outside ui-web. Gates: `packages/ui-web/tests/v8-form-controls.test.tsx`,
  `test-intake-forms.component.test.tsx` and `test-intake-native-controls.test.ts` (counts may only go down)
  (RRDSCRUM-989, 991, 992, 993).
- 2026-12-02: A create or edit page's heading names the action ("Create a test case") with its state pill, has a
  "← Test cases" link to its list above it, its actions at the right of the header, one progress strip with one
  guidance line, and the form and "Review this version" as two cards side by side (RRDSCRUM-989; Google target). A
  form's own step rows take "+ Add step" under them; a page total ("Showing 0 of 0 test cases") needs no progress bar
  (screen check `add-action-below-list`, `completion-without-progress`). No gate yet for the page layout.
- 2026-12-02: A list loads when its page opens, never behind a "Browse" button. A failed load shows a notice row
  with its message and one Retry above the list; as Google's target draws Project defects, the list may keep its
  empty state under it (owner, 2 Dec 2026: Google's target mockups win; the other form stays an allowed variant). Each failure has its own message: 403 (your
  role does not allow it), 404 (not found) and a server or network failure; never one "X, Y or Z is unavailable"
  catch-all. Gate: `defect-list.component.test.tsx` in buildproveship (RRDSCRUM-990).

## Account screens

Sign-in, sign-up, verify, recovery and workspace steps, ours and customers'. Design Studio's agent gate refuses the
marked ones (`authRuleFindings`) and warns customers as they edit; the app's browser tests check the rest.

- 2026-11-30: An "or continue with email" divider always has sign-in providers above it. Gate: `orphan-divider`
  (RRDSCRUM-911).
- 2026-11-30: A provider that is not live yet is a visibly disabled button (dimmed, not-allowed cursor) with a
  "Coming soon" pill inside it; never an active-looking button with a helper line under it saying it does not work.
  Gate: `dead-provider` (RRDSCRUM-925, replaces the "says why" line of RRDSCRUM-911).
- 2026-12-01: Every sign-in provider the product offers shows on Sign in and Create account, live or Coming soon: a
  planned one is never hidden while another shows as Coming soon (BuildProveShip: Google, LinkedIn, GitHub, in that
  order). Each is a full-width button on its own row with its mark before the label, so the "Coming soon" pill fits
  inside (replaces "in one row" of RRDSCRUM-911). Nothing shows until the provider's availability is known, so a
  button never flashes Coming soon and then turns live. Gate: `unmarked-provider`; guard: `account-card-browser.test.ts`
  (RRDSCRUM-951).
- 2026-12-01: Sign in and Create account offer the same providers from one list, rendered by one component; no
  per-tab list. Guard: `account-card-browser.test.ts` compares the provider names on both tabs (RRDSCRUM-951).
- 2026-11-30: "Forgot your password?" is right-aligned on the Password label row, never centred below the field. Gate:
  `forgot-link-below-field` (RRDSCRUM-914).
- 2026-11-30: A note under the main action sits in a footer with a rule above it, never pressed against the button.
  Gate: `note-against-action` (RRDSCRUM-915).
- 2026-11-30: A callout's icon is an outlined symbol (info, warning), never a filled dot or digit that reads as a count.
  Gate: `numbered-callout` (RRDSCRUM-919).
- 2026-11-30: "Back to …" is a text link with a left arrow, never a boxed button that looks disabled. Gate:
  `back-link-as-box`; `action-as-link` allows a "Back to …" link (RRDSCRUM-918).
- 2026-11-30: The rail, form and context panel are one elevated card whose panes have equal heights, on a soft ambient
  background; never separate flat boxes of different heights (RRDSCRUM-913).
- 2026-11-30: The context panel is written for its step: sign-in shows the product at work (run progress and recent
  activity), recovery shows account and approval integrity, verify shows email verification and audit trail, workspace
  steps show roles and isolation. No two steps share a title or illustration (RRDSCRUM-912, 916).
- 2026-11-30: A showcase is never a bare status line: it uses ui-web `RunStatus` (progress bar and result chips) and
  `Timeline`, with realistic sample data (RRDSCRUM-912). Any activity feed or timeline reads newest first. Gate:
  `activity-oldest-first` (RRDSCRUM-925).
- 2026-11-30: The step rail runs the full card height and ends in a footer. "Encrypted connection" shows only on https;
  a local page says it is not encrypted (RRDSCRUM-917).
- 2026-11-30: Where a Sign in / Create account switch is shown, it is the only way between the two: no second
  "Already have an account? Sign in" or "New here?" link under the form. Gate: `duplicate-account-switch`
  (RRDSCRUM-925).
- 2026-11-30: The sign-up context panel is about creating an account and shipping releases (a release readiness gate),
  never content copied from sign-in such as a "Sign-in regression" run; each step's showcase has its own run or facts.
  Gate: `showcase-off-step` (RRDSCRUM-925).
- 2026-11-30: An account or onboarding screen's primary action points forward with an arrow ("Sign in →", "Create
  account →", "Continue with this experience →", "Create workspace →", "Create project →", "Review invitation →",
  "Set password and sign in →"), drawn by the shared button, never typed per screen; its accessible name stays the
  plain verb (2 Dec 2026: five onboarding primaries had lost it, RRDSCRUM-963). Gate: `primary-without-arrow` (RRDSCRUM-925).
- 2026-11-30: The context panel's "Illustrative workspace · not live data" foot sits on the panel's bottom edge: no
  dead band between the illustration and the foot. The step rail's connectors meet 3:1 (rule-strong, never the
  1.4:1 rule colour) and every step note shares the title's left edge. Guard: `account-card-browser.test.ts`
  (RRDSCRUM-925).
- 2026-11-30: Every step a sign-in can stop at has its own screen in the account card, built from the same parts as
  the others: the temporary password of an account an admin created opens "Set your password" (New password, the
  12-character rule, "Set password and sign in", "← Back to sign in") with its own context panel. A step the portal
  cannot show is never reported as "We couldn't reach …"; a refused password keeps the step. Guard: the account
  boundary's unit tests and the Dev mock's browser journey (RRDSCRUM-923).
- 2026-12-01: A screen that confirms a finished action ("Password reset", "Email verified") opens with a green check
  badge (64px, `green` fill, `green-tint` ring) over a centred heading and lead, and its next step is one full-width
  primary button ("Continue to sign in →"), never only a small "← Back to sign in" link. Gate:
  `success-without-mark`, `success-next-as-link` (RRDSCRUM-927).
- 2026-12-01: Every pane of the account card fills its height: a footer note (the community line, the rail's
  connection note) sits on the card's bottom edge, level with the other panes' feet, never above a void. Guard:
  `renderProblems` (a footer more than 48px above its pane's edge) and `account-card-browser.test.ts` (RRDSCRUM-927).
- 2026-12-01: A stepper is one continuous line from circle to circle, drawn in every step but the last; the rail is
  wide enough that no step note runs to its edge (the longest, "Make BuildProveShip yours.", keeps 8px clear). Gate:
  `unjoined-stepper`; guard: `renderProblems` and `account-card-browser.test.ts` (RRDSCRUM-925, 927).
- 2026-12-01: A line never ends with one word alone ("expire", "you"): each fact in a side panel is at most 44
  characters so it fits one line at 1280px, and short text uses `text-wrap: pretty`. Tighten the copy before widening
  the panel. Gate: `fact-too-long`; guard: `renderProblems` (a list item whose last word sits alone) (RRDSCRUM-927).
- 2026-12-01: Every account-screen fix ships in Dark and Light together, checked in both at 1280 and 1440
  (RRDSCRUM-927).

- 2026-12-02: Nothing sits above the account card or pushes it down: "← Choose an available experience" and other
  back links go in the card's header, and a confirmation such as "Email verified" is a dismissible notice inside the
  card's header. The card's top edge is level on every account screen (RRDSCRUM-963).
- 2026-12-02: Recovery screens (Forgot password, the reset code, Set a new password, Set your password) never show the
  onboarding stepper; their rail shows a "Security and account recovery" summary in the rail footer's style
  (RRDSCRUM-963, extends RRDSCRUM-898).
- 2026-12-02: Every account screen uses the one current environment pill ("Dev environment · Mock accounts and test
  data"), from one shared component, fully inside the viewport at every window size and zoom; no screen keeps an
  older header (RRDSCRUM-963).
- 2026-12-05: The environment pill names the environment the server says it is in, never a label written into the
  page: Dev "Dev environment · Mock accounts and test data", UAT "UAT environment · Test data", Production no pill
  (owner card, RRDSCRUM-1092).
- 2026-12-02: A field's placeholder is an example of the value ("Paste the invitation link or code"), never an
  instruction or note that reads as static text. A field that takes a code also accepts the link that carries it
  (RRDSCRUM-963).
- 2026-12-02: A new password shows live progress against the 12-character rule under the field as the person types
  (RRDSCRUM-963).
- 2026-12-02: Sign in, Create account and their links appear once per page, in the account switch or the top bar;
  never again as "Already have an account? Sign in" in a sentence, on account screens and marketing pages alike
  (RRDSCRUM-963, extends RRDSCRUM-925).
- 2026-12-02: A sign-in or create-account form anywhere, a landing page or mockup included, is drawn from the account
  card pattern (switch, providers, arrowed primary, joined stepper), never freshly (RRDSCRUM-963).
- 2026-12-02: A heading focused by code after a step change (`tabIndex={-1}`) never draws a focus ring; only keyboard
  focus does (`:focus-visible`). Sibling actions ("Request a new code", "← Back to sign in") never touch: they sit in
  the card footer with the footer's gap. A code step shows the code field at once, never an "I have a code" button
  first (RRDSCRUM-965 to 967).
- 2026-12-02: The account-card gates and `account-card-browser.test.ts` run on every account card the app renders,
  the customer IdentityPortal card included, not only the Dev portal's (RRDSCRUM-964 to 968, 979).

## Website and signed-out pages

- 2026-12-05: buildproveship.com is a marketing page with one call to action, "Start free trial" with "14 days, no
  card", in the hero and the closing section, and a small "Sign in" text link at the top right; the top bar holds no
  other button and no theme switch. Sections in order: hero (the outcome, "Prove every release is ready", and a real
  product screenshot), How it works in the four MVP steps (Import tests, Run with evidence, Sign off, Share proof),
  who it is for (Build = Dev, Prove = QA, Ship = DevOps), a sample proof page anyone can open without an account,
  trust (security and where data lives), pricing (one plan plus the trial), FAQ, and a final call to action (owner,
  5 Dec 2026, RRDSCRUM-1094).
- 2026-12-05: The website keeps the earlier site's key messages: "You can vibe code it. But can you trust it?", from
  "it works" to "it's ready", "Missing evidence is not a passing result" and "People decide what ships" (owner,
  RRDSCRUM-1094).
- 2026-12-05: Sign up and Sign in are separate pages, each one card with a single form: no marketing text, side
  panel, step rail or account switch. The other page is one top-bar link ("Sign in" on Sign up, "Start free trial"
  on Sign in). For these two pages this replaces the rail and context panel of the account card and the Words rule
  "Sign up and Sign in have their own heading and side panel"; the steps after sign-up keep the account card
  (owner, 5 Dec 2026, RRDSCRUM-1094).
- 2026-12-07: On the full product (every feature on: Dev on main), Sign in and Sign up carry a brand panel beside
  the form: Build, Prove, Ship, one headline, the four MVP steps, a sample proof and "You can vibe code it. But can
  you trust it?". The panel uses the night tokens in both themes and moves under the form on narrow screens; the form
  card, its states and the top-bar link stay as above. The MVP feature set (release Dev, UAT, Production) keeps the
  single form with no panel until the owner says otherwise. This narrows the 2026-12-05 "no side panel" rule to the
  MVP (owner, 7 Dec 2026, RRDSCRUM-1175).
- 2026-12-05: The website shows only what the product does today: no grid of planned products, and a sign-in
  provider that is not live is a Coming soon button. Trust, pricing and FAQ state only facts the owner has given
  (RRDSCRUM-1094, 1019).

## Real data

- 2026-11-28: Every list and table holds up with 0 items, 1,000+ items and long text: the Empty, Many and Long text
  states are drawn before approval, and Design Studio previews Normal and Stress (RRDSCRUM-739).
- 2026-11-28: Long lists have search, filters, sort, paging and a total; titles truncate cleanly. Every empty state
  names the next action and offers it, visible in Dark and Light (RRDSCRUM-782).
- 2026-12-06: A label beside a value (a meter, a stat, a key and value row) keeps its whole words: the value wraps or
  moves under it, and the label never shrinks to one letter per line. Nothing inside a card reaches past its edge: a
  card's content column is at most the card's width, and a long chip or version name is cut with an ellipsis and read
  whole on hover. Test it with the longest real value, counts in the thousands, in Dark and Light. Guard: ui-web Meter
  stylesheet test and Design Studio `overview-status-browser.e2e.test.ts` (RRDSCRUM-1085).
- 2026-12-06: The sample company in code, tests, designs and Dev data is "Pamir Ascent Pvt Limited"; the retired
  sample names never come back, in stored Dev data either (RRDSCRUM-1104, RRDSCRUM-1085 follow-up).
- 2026-12-06: Sample rows are distinct records; a list never shows the same row twice. Counts agree everywhere in a
  state: side menu, cards and main content (Empty shows 0 or no count). "Page x of y" matches "Showing a–b of n", and
  Next is disabled on the last page. Gates: `repeated-list-row`, `pager-mismatch` (Gemini review, RRDSCRUM-1105,
  1107).

## Themes

- 2026-11-28: Every design ships in Dark and Light, both drawn and checked before review. The default is System
  (RRDSCRUM-631).
- 2026-12-05: The theme switch never sits in the top bar of the sign-in page or any signed-out page. Signed out
  (public, sign-in, sign-up, onboarding) the page follows the device (System), with at most a small theme icon in
  the footer. Signed in, the choice lives in Account settings > Appearance with a quick switch in the account menu,
  and is saved to the account so it follows the person to every device. Choices are System, Light and Dark;
  System is the default (owner, 5 Dec 2026, RRDSCRUM-1093).
- 2026-11-29: The app matches the approved palette exactly; colours exist only as semantic tokens. Themes (palette,
  accent, Dark/Light/System) switch with no reload, and a customer's brand becomes a theme once it passes AA
  (RRDSCRUM-823, 824).
- 2026-11-29: Every preview toolbar offers Light and Dark next to the device sizes; a brand preview uses every token
  set (logo, colours, fonts) in both; a token table shows swatches with contrast chips and samples, with search and
  category chips (RRDSCRUM-857).

- 2026-11-30: Design and UI code follows the official practice of its platform: CSS custom properties hold every
  token and are read with `var()` (no Sass copies, no colour in a component); theme switching changes variables on
  one root attribute; React components are function components with typed props, semantic elements before ARIA,
  keys from data ids, effects only for syncing with the outside world, and no component defined inside another.
  Anything else is a refactor ticket (RRDSCRUM-888).

## Navigation

- 2026-11-28: Inside a product the side menu shows only that product, Overview first; other products are reached
  through the Products switcher; products not open yet are left out (RRDSCRUM-754, 755).
- 2026-11-29: A detail page is reached and left through a breadcrumb ending in its name, never a floating Back. Coming
  back restores tab, selection, filters, scroll and zoom (RRDSCRUM-792, 827).
- 2026-11-28: Every count and item that can be clicked opens the data behind it. A review header's version is a
  switcher (v2 ▾ to open or compare) (RRDSCRUM-857).
- 2026-12-09: A review queue and its search cover every item waiting for review across versions, or name items waiting
  in other versions with a one-click switch, so an owner never has to guess a version picker to find a draft; a count
  that links to the queue ("N screens waiting for review") leads to every item it counts. Guard: Design Studio
  `screen-review.test.tsx` and `screen-review-browser.e2e.test.ts` (BPSDS-125).
- 2026-11-29: Preview in Dev opens the real built screen, or is disabled with a tooltip until it is built
  (RRDSCRUM-826).
- 2026-12-02: A page heading equals its nav label ("Reviews", not "Review scope and data") (RRDSCRUM-975).

## How a design moves

- 2026-11-26: Design Studio (the Design Library in the app) is the source of truth; the old hub is retired. Design
  pages show only the current rule; history lives in Jira and `approvals.md`.
- 2026-11-28: Every new or fixed design is a new Dev Design Studio version in Dark and Light, In review, and the owner
  is told where. Build only after approval of that exact version, or of a fix list the owner wrote with its target
  state (2 Dec 2026, below); "as is" written approval allows a build, aligned with these rules. One component per approved screen, every mode drawn and built.
- 2026-11-28: For each reference design the owner sends: a Jira design ticket with the screenshot and his words, then
  a Design Studio version, then the build.
- 2026-11-29: Screens are built from a page pattern taken from the owner's references (collection, table,
  review-queue, detail, overview, form). Before review every screen passes the agent gate and `npm run design:review`
  (drawn checks, AI review, Actual next to Expected in Dark and Light); `studio:put` refuses a failing screen
  (RRDSCRUM-803, 804, 869).
- 2026-12-01: Agents start every new screen from its page pattern's approved starter, never from a blank file:
  `npm run studio:new -- <project> <area> <screen-id> --pattern <name>` copies it, the agent edits the copy and puts it
  with `studio:put --new`. The starters live in Design Studio's Page patterns area; only the owner approves them, and
  `studio:new` refuses a starter that is not approved (RRDSCRUM-806).
- 2026-11-30: Customers' designs are right the first time: Design Studio runs every check on every screen it
  generates and fixes what they find before the customer sees it, and checks customers' own edits as they work
  (RRDSCRUM-808).
- 2026-12-02: A built screen is its own design: `npm run design:publish` draws the real screen in each state, Dark and
  Light, and saves it as the In review version in Design Studio, so no screen is drawn by hand and then coded again.
  A fix list the owner writes with its target state counts as approval to build; the published version is what he
  approves (owner, 2 Dec 2026, RRDSCRUM-962, 963).
- 2026-12-02: Any design shown to the owner, a canvas or artifact included, first passes the agent gate
  (`studio:put` or `npm run design:review`); a design that skipped it is not shown (RRDSCRUM-963).
- 2026-11-29: Every lesson becomes one rule here and one check. Owner, 2 Dec 2026: "for all design flaws that we
  find, ensure no agents make the same bad choices again", so each flaw found gets its rule line and its gate or test
  in the same piece of work as the fix (RRDSCRUM-963). A repeat is fixed in the shared component (header,
  badge, callout, stat, table), and its check covers every page that shows the element, in Dark and Light at 1280 and
  1440; a defect that comes back gets its root cause in Jira and a wider check (RRDSCRUM-813, 856).
- 2026-12-10: Newly generated drafts pass computed-render checks in Dark and Light (desktop and 360px mobile) before
  entering review — catching a CSS-hidden main region, a hidden sole primary action or a horizontally clipped primary
  action — and persist server-trusted render evidence bound to the exact screen and Design System digests; static checks
  or model opinion alone are not proof, and old approved revisions stay untouched. Guard:
  `render-checks-browser.e2e.test.ts` and `screen-brief-http.test.ts` (BPSDS-13).
- 2026-12-11: Shared component library standards (BPSDS-176 / BPSDS-28 / BPSDS-114):
  1. Timed notifications (`ToastRegion`) must pause auto-dismiss timers on pointer hover and keyboard focus and resume
     only the remaining time on leave/blur (WCAG 2.2.1); guarded by `v8-controls.test.tsx`.
  2. Starter page containers (`.bps-starter`) declare `container-type: inline-size` so `@container (max-width:48rem)`
     responsive stack rules activate reliably on 390px viewports.
  3. Design Studio Components views render categorized card grids (never bare lists > 12 items) from one canonical
     catalogue sourced from `@buildproveship/ui-web` and starter pages, with every active specimen checked against
     `checkScreen` in both Light and Dark themes (`component-catalogue.test.ts`).
