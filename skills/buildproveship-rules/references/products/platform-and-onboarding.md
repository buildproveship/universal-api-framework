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

## Where things are

- Dev: http://127.0.0.1:33336, Cognito pool `ap-south-1_LFrjGruGB`; start only through the repo script (RRDSCRUM-768).
- E2E scenarios: buildproveship-product-tests, feature tree `portal-and-onboarding`.
