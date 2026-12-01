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
- 2026-11-30: The Jira writer reads links and latest results with no signed-in person as a read-only service observer,
  limited to one connected site's tenant, project and environment. It can never edit cases, links or results. Writing
  status only when someone opens the Tests panel was rejected because Jira search would go stale (RRDTM-135).
- 2026-12-01: Inside Jira the Tests panel draws no head of its own (Jira shows the title), unbuilt issue actions show
  "Not open yet", and "Link a case" opens the approved Link a case dialog; the old case editor is not in the Jira
  panel (RRDTM-152).
