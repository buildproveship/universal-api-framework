---
name: buildproveship-rules
description: The owner's standing design rules and per-product rules for BuildProveShip (Design Studio, Test Management, Test Data Management, Visual Testing, onboarding and the rest). Use at the start of any design, product or feature work, and load the file for the product you are working on. Update it in the same change whenever the owner makes a decision.
---

# BuildProveShip rules: design and products

This is the shared memory of the owner's decisions. Every agent reads it: Claude (any account), Codex and ChatGPT,
Copilot, local models and the AWS Bedrock agents inside the product. It is one source; repos hold a byte-identical copy
made by `npx buildproveship-guardrails sync`, and the `skill-drift` rule fails when a copy differs.

## What to load

1. Always: [owner rules](references/owner-rules.md), the rules that apply to every piece of work.
2. For any screen, flow, component, state or copy: [design rules](references/design.md).
3. For work on one product: that product's file below. Load only the products you touch.

Load all three before drawing or writing any screen, mockup, canvas, artifact, landing page or copy, also outside a
repo, and name the files you read in your reply or PR. A design drawn without them is redone (owner, 2 Dec 2026: a
landing-page draft made from the tokens alone broke ten rules, RRDSCRUM-963).

| Product                          | File                                                                         | Jira             | Jira label                           | Main repos                                                |
| -------------------------------- | ---------------------------------------------------------------------------- | ---------------- | ------------------------------------ | --------------------------------------------------------- |
| Platform, sign-in and onboarding | [platform-and-onboarding.md](references/products/platform-and-onboarding.md) | RRDSCRUM         | `product-portal`, `product-platform` | buildproveship, frontend-ui, buildproveship-product-tests |
| Design Studio                    | [design-studio.md](references/products/design-studio.md)                     | RRDSCRUM         | `product-design-studio`              | buildproveship, frontend-ui                               |
| Test Management                  | [test-management.md](references/products/test-management.md)                 | RRDTM            | `product-test-management`            | test-management, buildproveship                           |
| Test Data Management             | [test-data-management.md](references/products/test-data-management.md)       | RRDTDM           | `product-test-data`                  | test-data-management, buildproveship                      |
| Runs and evidence                | [runs-and-evidence.md](references/products/runs-and-evidence.md)             | RRDSCRUM         | `product-runs-evidence`              | buildproveship, universal-\*-framework                    |
| Visual Testing                   | [visual-testing.md](references/products/visual-testing.md)                   | RRDSCRUM, RRDWEB | `product-visual-testing`             | buildproveship                                            |
| Insights and reporting           | [insights.md](references/products/insights.md)                               | RRDINS           | `product-insights`                   | buildproveship, insights                                  |
| Jira app                         | [jira-app.md](references/products/jira-app.md)                               | RRDTM            | `product-jira-app`                   | test-management                                           |
| Community and expert help        | [community.md](references/products/community.md)                             | RRDSCRUM         | `product-community`                  | buildproveship, frontend-ui                               |
| Cloud platform                   | [cloud-platform.md](references/products/cloud-platform.md)                   | RRDPLAT          | `product-platform`                   | cloud-platform                                            |
| Continuous deployment            | [continuous-deployment.md](references/products/continuous-deployment.md)     | RRDPLAT          | `product-platform`                   | continuous-deployment                                     |

Every Jira ticket carries one product label (owner rules, Jira tickets); products without a file here (custom apps,
customer code quality) still have a label.

Where a rule here and an older document disagree, the newer owner decision wins. Design Studio stays the source of
truth for the designs themselves; these files hold the rules the designs follow.

## Keep it current (every agent, every decision)

The owner asked on 29 Nov 2026 that every decision is kept here and that every agent does the same.

- **Same change.** When the owner decides something, add it to the right file here in the same piece of work as the
  Jira comment (and, for a design approval, `docs/design/approvals.md` in frontend-ui). One line per decision:
  `- YYYY-MM-DD: the rule in plain words (JIRA-KEY).` Newest last. Replace a rule the owner overrides; do not keep both.
- **Only the owner decides.** A proposal, a green build or another agent's say-so is not a decision. Write proposals in
  Jira, not here.
- **Where to change it.** Edit `skills/buildproveship-rules/` in pamirascent/code-governance, run
  `node guardrails/cli.js sync`, open a PR. Other repos pick it up with `npx buildproveship-guardrails sync` after the
  package upgrade. Never edit a synced copy.
- **The commit guard.** In every repo the shared `commit-msg` hook fails a commit that changes a decision record
  (`approvals.md`, `approvals.json`, `decisions.md`, `decisions.json`, `design-standard.md` or `docs/decisions/`) unless
  the message has a `Rules:` line: `Rules: updated <code-governance PR or commit>`, or
  `Rules: no change (<why this record holds no new rule>)`.
- **Agents without the hook** (ChatGPT web, Bedrock): follow the same rule by hand and say in the PR or reply which
  file you updated.
