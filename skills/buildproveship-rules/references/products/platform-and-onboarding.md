# Platform, sign-in and onboarding

Sign-up, sign-in, account recovery, the five onboarding steps, the Products switcher, profile and settings.

## Rules

- 2026-11-25: One account for customers and the community; there is no separate community user pool.
- 2026-11-25: MFA is optional in every environment (authenticator app). A mistyped code can be re-entered while the
  challenge is valid; a failed token refresh is retried once before sign-out.
- 2026-11-25: "Account already exists" is neutral: Create account goes on to Verify email as normal and the existing
  owner gets an email (RRDSCRUM-660).
- 2026-11-28: Forgot password uses one small DynamoDB table per environment as the revocation authority; Dev uses a
  local stand-in (RRDSCRUM-732).
- 2026-11-28: Dev mocks Google and other social sign-in; real Google sign-in is on UAT only (RRDSCRUM-733).
- 2026-11-28: Dev and UAT send email through Mailpit; UAT Mailpit sits behind Cloudflare Access. Production starts on
  the Cognito built-in sender.
- 2026-11-28: Production launches with sign-up off; people who try are asked to email us and get an account and a
  temporary password from us.
- 2026-11-28: The owner reviews every onboarding test case in Dev Test Management before the Dev E2E check.
- 2026-11-28: No tutorials work until the final screens are in Production.
- 2026-11-30: Copy (RRDSCRUM-888): Sign up heading "Create your BuildProveShip account", button "Create account",
  side panel "Ship with verified evidence" / "Turn requirements into traceable test runs, design reviews, and release
  approvals in one workspace." Appearance subtitle "Choose how BuildProveShip looks for you. Synced across all your
  devices."; System card "Matches your device's Light or Dark appearance automatically." Workspace Overview users
  card "1 member · 0 invitations pending". Workspace Users subtitle "Manage workspace members and their default
  product access." with one top-right "Invite member".
- 2026-11-30: One email rule for every account flow (sign-up, sign-in, forgot password, admin-created accounts,
  invitations, email change, waitlist) in Dev, UAT and Production: import `validEmail` from
  `apps/shared/account-validation.ts`, never write another email pattern. It accepts only unquoted RFC 5322 atoms
  before the @ (so `a()@example.test`, quotes, brackets and `..` fail) and dotted host labels after it, 64 before the @
  and 128 in all. Every change to it adds the address to the unit table and to the sign-up E2E journey (RRDSCRUM-870).
- 2026-11-30: BuildProveShip Hive (planning and knowledge across the SDLC, Jira space HIVE) is a seventh product. It
  is not open yet, so the Products switcher, the catalog and `/products/hive` show it as Coming soon; ui-web
  `portalProducts` holds the list (RRDSCRUM-924).
- 2026-12-01: One membership source (RRDSCRUM-952). Seeded and test people (Dev's accounts, UAT test users, the owner
  and every Super Admin) get access through the same workspace store customers use: the environment's reviewed grants
  are written into that store at startup, keeping the existing workspace and project ids, so sign-in opens their
  workspace. Never add a second membership path that sign-in, the workspace list or Design Studio reads on its own.
  Dev refuses to start when one of its Super Admins or platform admins has no grant.
- 2026-12-01: BuildProveShip's own work never sits in a customer's or a POC's workspace (RRDSCRUM-954). Each
  workspace in test data (Dev, UAT) is named and seeded on its own: the approved pilot project is the customer's, and
  the memberships' `workspaces` list names BuildProveShip's own, with fixed ids, an owner grant and every Super Admin.
  Design Studio's workspace is the open project's id, never the workspace's tenant id.
- 2026-12-02: The owner's onboarding fix list (Dev pages 2-29) is built straight from its target-state table and
  each fixed screen is published to Design Studio from code: equal-width Existing / Create / Invitation tabs, back
  link and "Email verified" inside the card header, a security and recovery summary instead of the stepper on
  recovery screens, footers on the card's bottom edge, arrowed primaries, Google, LinkedIn and GitHub on both tabs, an
  invite code or link field, Create project that finishes on the server, and the current Dev pill with a live
  12-character meter on Set your password (RRDSCRUM-961, 962, 963).

## Where things are

- Dev: http://127.0.0.1:33336, Cognito pool `ap-south-1_LFrjGruGB`; start only through the repo script (RRDSCRUM-768).
- E2E scenarios: buildproveship-product-tests, feature tree `portal-and-onboarding`.
