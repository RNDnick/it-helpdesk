import { getState, getUser, getAgent, currentAgent, isOpen, isBreached, isAtRisk, byUrgency, slaFor, ticketRef, priorityOf } from "./store.js";
import { icon, esc, emptyState, priorityChip, slaBadge, assigneeTag, formatMs } from "./components.js";
import { APP_VERSION } from "./version.js";
import { columnChart, legendHtml } from "./charts.js";
import { weekBuckets, periodRange, summary, weeklyVolume } from "./metrics.js";

export const meta = { title: "Home" };

function greetingWord() {
  const h = new Date().getHours();
  if (h < 12) return "Good morning";
  if (h < 18) return "Good afternoon";
  return "Good evening";
}

const TONE_VARS = {
  blue: ["--primary-container", "--on-primary-container"],
  amber: ["--warning-container", "--warning"],
  red: ["--error-container", "--error"],
  green: ["--success-container", "--success"],
};

function statCard(iconName, tone, value, label, href) {
  const [bg, fg] = TONE_VARS[tone];
  return `
    <a class="stat-card" href="${href}">
      <div class="stat-icon" style="background:var(${bg});color:var(${fg})">${icon(iconName)}</div>
      <div class="stat-value">${value}</div>
      <div class="stat-label">${label}</div>
    </a>`;
}

export function ticketRowHtml(t) {
  const user = getUser(t.requesterId);
  return `
    <a class="ticket-row" href="#/tickets/${t.id}">
      ${priorityChip(priorityOf(t.priority))}
      <div class="ticket-row-body">
        <div class="ticket-row-title"><span class="ticket-num">${ticketRef(t)}</span> ${esc(t.title)}</div>
        <div class="ticket-row-sub">${esc(user?.name || "Unknown user")}${user?.department ? ` &middot; ${esc(user.department)}` : ""}</div>
      </div>
      <div class="ticket-row-side">
        ${slaBadge(slaFor(t), isOpen(t))}
        ${assigneeTag(getAgent(t.assigneeId))}
      </div>
    </a>`;
}

export function render(container) {
  const { settings, tickets } = getState();
  const me = currentAgent();
  const open = tickets.filter(isOpen);
  const unassigned = open.filter((t) => !t.assigneeId);
  const breached = open.filter(isBreached);
  const weekAgo = Date.now() - 7 * 86400000;
  const resolvedThisWeek = tickets.filter((t) => t.resolvedAt && new Date(t.resolvedAt).getTime() >= weekAgo);

  const month = summary(periodRange(30));
  const weeks = weekBuckets(8);
  const volume = weeklyVolume(weeks);

  const attention = open.filter((t) => isBreached(t) || isAtRisk(t) || !t.assigneeId).sort(byUrgency).slice(0, 6);
  const mine = open.filter((t) => t.assigneeId === me.id).sort(byUrgency);

  container.innerHTML = `
    <div class="greeting">${greetingWord()}, ${esc(me.name.split(" ")[0])}</div>
    <div class="greeting-sub">${esc(settings.orgName)} ${esc(settings.deskName)} &middot; ${open.length} open ticket${open.length === 1 ? "" : "s"}</div>

    <div class="stat-grid">
      ${statCard("inbox", "blue", open.length, "Open tickets", "#/tickets")}
      ${statCard("person_off", "amber", unassigned.length, "Unassigned", "#/tickets?unassigned")}
      ${statCard("alarm", "red", breached.length, "SLA breached", "#/tickets?breached")}
      ${statCard("task_alt", "green", resolvedThisWeek.length, "Resolved this week", "#/tickets?resolved")}
    </div>

    <div class="kpi-strip">
      <div><span class="kpi-label">Avg. time to resolve (30 days)</span><span class="kpi-value">${month.avgResolveMs == null ? "—" : formatMs(month.avgResolveMs)}</span></div>
      <div><span class="kpi-label">Resolved within SLA (30 days)</span><span class="kpi-value">${month.slaPct == null ? "—" : `${Math.round(month.slaPct)}%`}</span></div>
      <div><span class="kpi-label">Assigned to you</span><span class="kpi-value">${mine.length}</span></div>
    </div>

    <div class="section-row">
      <div class="section-title">Opened vs resolved, last 8 weeks</div>
      <a class="btn-text" href="#/reports" style="font-size:13px">All reports</a>
    </div>
    <div class="card dash-chart-card">
      ${legendHtml([
        { label: "Opened", color: "var(--viz-1)", kind: "box" },
        { label: "Resolved", color: "var(--viz-2)", kind: "box" },
      ])}
      <div id="dash-volume-chart"></div>
    </div>

    <div class="section-row">
      <div class="section-title">Needs attention</div>
      <a class="btn-text" href="#/board" style="font-size:13px">Open board</a>
    </div>
    <div class="card ticket-list">${attention.length ? attention.map(ticketRowHtml).join("") : emptyState("verified", "Nothing urgent", "Every open ticket is assigned and inside its SLA.")}</div>

    <div class="section-title">Your queue</div>
    <div class="card ticket-list">${mine.length ? mine.map(ticketRowHtml).join("") : emptyState("inbox", "Your queue is clear", "Pick something up from the unassigned list.")}</div>

    <p class="version-tag">DeskFlow v${APP_VERSION}</p>
    <footer class="app-footer">© 2026 RND Tech</footer>
  `;

  columnChart(container.querySelector("#dash-volume-chart"), {
    labels: weeks.map((w) => w.label),
    tooltipTitles: weeks.map((w) => `Week of ${w.label}${w.current ? " (so far)" : ""}`),
    series: [
      { name: "opened", color: "var(--viz-1)", values: volume.map((v) => v.opened) },
      { name: "resolved", color: "var(--viz-2)", values: volume.map((v) => v.resolved) },
    ],
    height: 180,
    ariaLabel: `Tickets opened and resolved per week over the last 8 weeks. ${volume.map((v, i) => `${weeks[i].label}: ${v.opened} opened, ${v.resolved} resolved`).join("; ")}.`,
  });
}
