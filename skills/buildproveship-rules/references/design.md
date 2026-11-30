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
  keys, "Placeholder:" labels, approval dates or notes about the design on screen (RRDSCRUM-869).
- 2026-11-29: Titles are words, never code names (`UsageMeter` is "Usage Meter"); add a category chip when it helps
  (RRDSCRUM-856).
- 2026-11-29: Contrast in Dark and Light: text and every button label 4.5:1 against its own fill (a button never keeps
  its Dark fill in Light; white on a light accent fails), field borders and focus rings 3:1, metadata at least 12px
  (RRDSCRUM-783, 869).
- 2026-11-29: Icons everywhere a meaning needs one: every side-menu item, every callout (info, warning, error,
  success), every status (spinner Generating, dot Draft and In review, warning Changes requested and Requirement
  changed, check Approved, arrows Superseded, cross Failed). A blank or filled square is a defect (RRDSCRUM-856).

## Layout

- 2026-11-29: Headers are compact: title and one subtitle line, no stacked empty blocks, content within the first
  screen. The eyebrow adds context (workspace, Jira site) and never repeats the title or product (RRDSCRUM-785, 790,
  856).
- 2026-11-29: Cards side by side in a row are the same height, with their actions pinned to the bottom on one line
  (RRDSCRUM-856, 869).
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

## Say it once

- 2026-11-30: The logo appears once per screen (the top bar); value panels and cards never repeat it. No developer
  notes in user copy ("illustration, not live results") (RRDSCRUM-900).
- 2026-11-30: An environment or mode state ("Preview · Execution disabled") is a pill in the top bar beside the
  theme choice, never a loose sentence above the page (RRDSCRUM-902).
- 2026-11-29: Each piece of context appears once on a screen: no title or product repeated in the eyebrow, no group
  label repeated in its rows, no list shown twice (pills, then the same words in a table), no sentence repeated in a
  card and a side panel. A heading under a switcher names the chosen option only (RRDSCRUM-785, 794, 856, 869).
- 2026-11-29: Sibling rows say what differs ("Normal · 46%", "Limit reached · 100%") (RRDSCRUM-856).

## Actions

- 2026-11-29: An action is a button, never a link in a sentence. It sits next to what it acts on: row actions on the
  row ("Continue →", whole row clickable with hover), list actions (Add, See all) at the right of the list header,
  form actions in one footer bar (helper line left, Cancel and the primary right, cost stated: "It uses 1
  generation"), a note about an action directly under it (RRDSCRUM-797, 856, 857, 869).
- 2026-11-29: A primary action is never enabled when it would act on nothing: on a one-field form it stays disabled
  until the field has a value; a count-based action names the count and is disabled at 0 with the reason; every
  choice shows how many items it covers (RRDSCRUM-834; owner decision 30 Nov 2026 on Verify email, RRDSCRUM-869).
- 2026-11-29: A confirm offers only choices that do something; a required reason is a textarea with a placeholder and
  a required marker; inline choices keep their fieldset and legend (RRDSCRUM-834).
- 2026-11-29: Confirmations ("Unlink LinkedIn?") and sign-in checks ("Confirm it is you") are modal dialogs centred
  over the page with a backdrop, never in place of the page or below it (RRDSCRUM-869).
- 2026-11-29: Wherever a person can approve, they can request changes beside it; the decision stays visible without
  scrolling, follows the acceptance criteria, and on a queue moves to the next item (Approve & Next, key A)
  (RRDSCRUM-795, 800, 801, 857).
- 2026-11-29: Batch approval still records one approval per screen, pinned to its version, by the person who confirmed
  (RRDSCRUM-802).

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
- 2026-11-29: Never stack two full-width callouts; a second message is a quiet one-line note with its icon
  (RRDSCRUM-856).
- 2026-11-29: An inline error says what went wrong, never a format rule the value already meets (RRDSCRUM-869).
- 2026-11-29: A one-time code is one field (`autocomplete="one-time-code"`, numeric keyboard), never one-digit boxes
  (RRDSCRUM-869).
- 2026-11-29: Labels sit above fields. A list the person chooses from has a checkbox per row (key and title on one
  line, status pill beside it) and, from 3 rows, "Select all (N)" in its header (RRDSCRUM-856).
- 2026-11-29: An uploaded image shows a thumbnail and Replace (or Upload when empty); an input that imports or fetches
  has its button beside it and says what it brings in (RRDSCRUM-857).

## Real data

- 2026-11-28: Every list and table holds up with 0 items, 1,000+ items and long text: the Empty, Many and Long text
  states are drawn before approval, and Design Studio previews Normal and Stress (RRDSCRUM-739).
- 2026-11-28: Long lists have search, filters, sort, paging and a total; titles truncate cleanly. Every empty state
  names the next action and offers it, visible in Dark and Light (RRDSCRUM-782).

## Themes

- 2026-11-28: Every design ships in Dark and Light, both drawn and checked before review. The default is System
  (RRDSCRUM-631).
- 2026-11-29: The app matches the approved palette exactly; colours exist only as semantic tokens. Themes (palette,
  accent, Dark/Light/System) switch with no reload, and a customer's brand becomes a theme once it passes AA
  (RRDSCRUM-823, 824).
- 2026-11-29: Every preview toolbar offers Light and Dark next to the device sizes; a brand preview uses every token
  set (logo, colours, fonts) in both; a token table shows swatches with contrast chips and samples, with search and
  category chips (RRDSCRUM-857).

## Navigation

- 2026-11-28: Inside a product the side menu shows only that product, Overview first; other products are reached
  through the Products switcher; products not open yet are left out (RRDSCRUM-754, 755).
- 2026-11-29: A detail page is reached and left through a breadcrumb ending in its name, never a floating Back. Coming
  back restores tab, selection, filters, scroll and zoom (RRDSCRUM-792, 827).
- 2026-11-28: Every count and item that can be clicked opens the data behind it. A review header's version is a
  switcher (v2 ▾ to open or compare) (RRDSCRUM-857).
- 2026-11-29: Preview in Dev opens the real built screen, or is disabled with a tooltip until it is built
  (RRDSCRUM-826).

## How a design moves

- 2026-11-26: Design Studio (the Design Library in the app) is the source of truth; the old hub is retired. Design
  pages show only the current rule; history lives in Jira and `approvals.md`.
- 2026-11-28: Every new or fixed design is a new Dev Design Studio version in Dark and Light, In review, and the owner
  is told where. Build only after approval of that exact version; "as is" written approval allows a build, aligned
  with these rules. One component per approved screen, every mode drawn and built.
- 2026-11-28: For each reference design the owner sends: a Jira design ticket with the screenshot and his words, then
  a Design Studio version, then the build.
- 2026-11-29: Screens are built from a page pattern taken from the owner's references (collection, table,
  review-queue, detail, overview, form). Before review every screen passes the agent gate and `npm run design:review`
  (drawn checks, AI review, Actual next to Expected in Dark and Light); `studio:put` refuses a failing screen
  (RRDSCRUM-803, 804, 869).
- 2026-11-30: Customers' designs are right the first time: Design Studio runs every check on every screen it
  generates and fixes what they find before the customer sees it, and checks customers' own edits as they work
  (RRDSCRUM-808).
- 2026-11-29: Every lesson becomes one rule here and one check. A repeat is fixed in the shared component (header,
  badge, callout, stat, table), and its check covers every page that shows the element, in Dark and Light at 1280 and
  1440; a defect that comes back gets its root cause in Jira and a wider check (RRDSCRUM-813, 856).
