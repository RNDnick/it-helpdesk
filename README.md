# DeskFlow

A lightweight IT service desk for small teams that have outgrown a shared
inbox but don't want to pay per-agent for an enterprise ITSM platform. Log
tickets, keep track of SLAs, talk to users and work through a team board.

Like its sibling project TradeFlow (the tradesman CRM it's built from), this
is a **static, front-end-only prototype**. Everything runs in the browser and
data is stored in `localStorage`, so it resets if you clear site data or open
it on another device. There's no backend, no logins and no email integration
yet. See "What's mocked" below.

## Features

- **Dashboard**: open tickets, unassigned, SLA breaches and resolved this
  week, plus the 30-day average resolution time and percentage resolved
  within SLA. It also has an opened-vs-resolved chart for the last 8 weeks,
  a **Needs attention** list (anything breached, at risk or unassigned) and
  **Your queue** (what's assigned to you).
- **Reports**: team performance over the last 4 or 8 weeks.
  - Headline tiles for tickets resolved, % within SLA, average first
    response and average time to resolve, each compared with the previous
    period.
  - Opened vs resolved per week.
  - Weekly SLA compliance against a 90% target.
  - Average time to resolve by priority, with each SLA target marked.
  - Tickets by category.
  - The current backlog by age.
  - A team table: resolved, within SLA, average resolve time, time logged
    and open tickets per technician.

  Charts are hand-built SVG with no library. Each chart has hover and
  keyboard tooltips and a **Table** toggle showing the same numbers. The
  series colours are checked for colour-blind separation and contrast in
  light and dark mode.
- **Board**: New → In Progress → Waiting on User → Resolved → Closed.
  Drag-and-drop Kanban on desktop, stage tabs on mobile, and one-tap buttons
  on each card (Start work, Waiting, Resolve, Close, Reopen).
- **Archive**: tickets that have been Resolved or Closed for more than
  14 days move off the board into the Archive automatically, so the board
  stays clear. Open tickets are never archived, however old they are.
  Nothing is deleted: the app works out what to archive each time it
  draws, and reopening a ticket puts it straight back on the board.
  - On desktop, Archive has its own item in the side menu (between Tickets
    and Users) with a count. It opens a searchable list of archived
    tickets, newest first; click one to read or reopen it.
  - On mobile, where the bottom bar is full, a "View archive" link sits
    at the bottom of the Board page and opens the same list.
  - The Tickets list, user histories and Reports still include archived
    tickets.
- **Tickets**: a searchable list (by summary, user, department or INC
  number) with filters for Open, Mine, Unassigned, Breached, Resolved and
  All. Open tickets are sorted by urgency: breached first, then priority,
  then soonest due.
- **Ticket detail**:
  - an **activity thread** with the original request, **public replies**,
    **internal notes** (only the team sees these) and an automatic audit
    trail of every status, priority, category and assignment change;
  - "Send & wait on user" and "Send & resolve" shortcuts;
  - **SLA clocks** for first response and resolution, showing time left or
    time overdue, and whether the target was met or missed;
  - status, priority, assignee and category controls;
  - **time logging** (+15m / +30m / +1h);
  - a **checklist** for troubleshooting steps or onboarding tasks, which can
    be assigned to technicians;
  - **screenshot attachments**.
- **Users**: the people who raise tickets, with department, location and
  primary device asset tag. Each user's page has one-tap Call, Email and Text
  buttons, their open tickets, their ticket history and notes.
- **Settings**: organisation and desk name, which technician you are, the
  support team, SLA targets per priority, light/dark/system theme, and a
  reset-to-demo-data button.
- A **sun/moon button** in the top bar switches between light and dark
  mode in one click. By default the app follows your device setting;
  choose System in Settings to go back to that.
- A **+** button on every screen to log a ticket (and create a new user
  inline) or add a user.

### SLA rules

| Priority | First response | Resolve |
|---|---|---|
| P1 · Critical | 15 min | 4 h |
| P2 · High | 1 h | 8 h |
| P3 · Medium | 4 h | 24 h |
| P4 · Low | 8 h | 3 days |

Targets can be changed in Settings. A clock is **at risk** when less than 25%
of its target remains. The response clock stops at the first public reply
(an internal note doesn't count). The resolution clock stops when the ticket
is resolved and restarts from the original log time if the ticket is
reopened.

## What's mocked

- **SLA clocks run 24/7.** There's no business-hours calendar and no pausing
  while a ticket is waiting on the user.
- **Replies don't send email.** The Email button opens your mail app with the
  INC number in the subject, but replies posted in the thread stay in the app.
- **Data** is seeded with a fictional company (Northgate Logistics), its users, its live tickets and eight weeks of resolved history behind the Reports charts. The history is generated the same way for every visitor. It is
  stored only in that browser's `localStorage`.
  Timestamps are relative to when you first open the app, so the SLA states
  always show a realistic mix.
- **Screenshots** are stored in `localStorage`, which most browsers cap at a
  few MB.

## Running it locally

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File serve.ps1
```

Then open `http://localhost:8937`.

## Hosting

Plain HTML/CSS/JS with no build step, hosted directly on GitHub Pages.
