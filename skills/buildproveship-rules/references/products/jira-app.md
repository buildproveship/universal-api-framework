# Jira app

The BuildProveShip app for Jira: links, test generation, gates and panels.

## Rules

- 2026-11-25: Design Studio writes back to Jira with comments and design links only; no status moves for now.
- 2026-11-25: Local Dev may read our own Jira with a read-only token kept on the owner's Mac, Dev only, until the Jira
  app ships (RRDTM-70, RRDTM-71).
- 2026-11-28: Customers must be able to use BuildProveShip without Jira.
- 2026-11-29: Jira owns workflow status. BuildProveShip reads each linked ticket's Jira status and shows it as one of
  the 11 delivery statuses through the customer's mapping (an unmapped status shows as Not mapped, never guessed); it
  never moves a ticket in the customer's Jira. Customers without Jira choose Manage in BuildProveShip and move status
  in our app (RRDSCRUM-711, RRDSCRUM-814).
- 2026-11-29: A defect can be reported from every product, inside the app, and goes to the customer's Jira or to the
  Jira we manage for them (Epic RRDSCRUM-840).
