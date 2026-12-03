import { icon, esc, formatMs, formatMinutes, avatar } from "./components.js";
import { lineChart, barChart, columnChart, legendHtml } from "./charts.js";
import { weekBuckets, periodRange, summary, weeklyVolume, weeklySla, resolutionByPriority, volumeByCategory, teamStats, backlogAge } from "./metrics.js";

export const meta = { title: "Reports" };

const RANGES = [
  { id: "4w", weeks: 4, label: "Last 4 weeks" },
  { id: "8w", weeks: 8, label: "Last 8 weeks" },
];
const SLA_TARGET = 90;
const C1 = "var(--viz-1)";
const C2 = "var(--viz-2)";

let rangeId = "4w";

const pct = (v) => (v == null ? "—" : `${Math.round(v)}%`);
const dur = (ms) => (ms == null ? "—" : formatMs(ms));

// Delta vs the previous period. goodWhenUp decides the colour; text always carries the sign too.
function deltaHtml(cur, prev, { goodWhenUp, kind } = {}) {
  if (cur == null || prev == null || prev === 0) return `<div class="stat-delta muted">No earlier period to compare</div>`;
  const diff = cur - prev;
  if (Math.abs(diff) < 1e-9) return `<div class="stat-delta muted">${icon("trending_flat")} Same as previous period</div>`;
  const up = diff > 0;
  const good = up === goodWhenUp;
  let text;
  if (kind === "pct-points") text = `${Math.abs(Math.round(diff))} pts`;
  else if (kind === "duration") text = formatMs(Math.abs(diff));
  else text = `${Math.abs(Math.round((diff / prev) * 100))}%`;
  return `<div class="stat-delta ${good ? "good" : "bad"}">${icon(up ? "trending_up" : "trending_down")} ${up ? "Up" : "Down"} ${text} vs previous ${RANGES.find((r) => r.id === rangeId).weeks} weeks</div>`;
}

function tile(label, value, delta) {
  return `
    <div class="report-tile">
      <div class="report-tile-label">${label}</div>
      <div class="report-tile-value">${value}</div>
      ${delta}
    </div>`;
}

function card(id, title, sub, { legend = "", wide = false } = {}) {
  return `
    <section class="card report-card ${wide ? "wide" : ""}" data-card="${id}">
      <div class="report-card-head">
        <div>
          <h2 class="report-card-title">${title}</h2>
          <p class="report-card-sub">${sub}</p>
        </div>
        <button class="btn btn-text btn-sm" data-toggle-table aria-pressed="false">${icon("table")} Table</button>
      </div>
      ${legend}
      <div class="report-chart" id="chart-${id}"></div>
      <div class="report-table" id="table-${id}" hidden></div>
    </section>`;
}

function table(headers, rows) {
  return `<div class="table-scroll"><table class="data-table"><thead><tr>${headers.map((h, i) => `<th${i ? ' class="num"' : ""}>${h}</th>`).join("")}</tr></thead><tbody>${rows
    .map((r) => `<tr>${r.map((c, i) => `<td${i ? ' class="num"' : ""}>${c}</td>`).join("")}</tr>`)
    .join("")}</tbody></table></div>`;
}

export function render(container) {
  const range = RANGES.find((r) => r.id === rangeId);
  const days = range.weeks * 7;
  const period = periodRange(days);
  const prev = periodRange(days, 1);
  const cur = summary(period);
  const before = summary(prev);
  const hasBefore = before.resolved > 0;

  const weeks = weekBuckets(range.weeks);
  const weekTitles = weeks.map((w) => `Week of ${w.label}${w.current ? " (so far)" : ""}`);
  const volume = weeklyVolume(weeks);
  const sla = weeklySla(weeks);
  const byPriority = resolutionByPriority(period);
  const byCategory = volumeByCategory(period);
  const team = teamStats(period).sort((a, b) => b.resolved - a.resolved);
  const backlog = backlogAge();

  container.innerHTML = `
    <div class="report-filters">
      <div class="segmented" role="group" aria-label="Reporting period">
        ${RANGES.map((r) => `<button data-range="${r.id}" class="${r.id === rangeId ? "active" : ""}" aria-pressed="${r.id === rangeId}">${r.label}</button>`).join("")}
      </div>
      <span class="report-filters-note">${icon("info")} Weeks run Monday to Sunday. The current week is partial.</span>
    </div>

    <div class="report-tiles">
      ${tile("Tickets resolved", cur.resolved, hasBefore ? deltaHtml(cur.resolved, before.resolved, { goodWhenUp: true }) : deltaHtml(null))}
      ${tile("Resolved within SLA", pct(cur.slaPct), hasBefore ? deltaHtml(cur.slaPct, before.slaPct, { goodWhenUp: true, kind: "pct-points" }) : deltaHtml(null))}
      ${tile("Avg. first response", dur(cur.avgResponseMs), hasBefore ? deltaHtml(cur.avgResponseMs, before.avgResponseMs, { goodWhenUp: false, kind: "duration" }) : deltaHtml(null))}
      ${tile("Avg. time to resolve", dur(cur.avgResolveMs), hasBefore ? deltaHtml(cur.avgResolveMs, before.avgResolveMs, { goodWhenUp: false, kind: "duration" }) : deltaHtml(null))}
    </div>

    <div class="report-grid">
      ${card("volume", "Tickets opened vs resolved", "Per week. When resolved stays above opened, the backlog is shrinking.", {
        wide: true,
        legend: legendHtml([
          { label: "Opened", color: C1, kind: "box" },
          { label: "Resolved", color: C2, kind: "box" },
        ]),
      })}
      ${card("sla", "SLA compliance", `Share of each week's resolved tickets that met their resolution target. Target line at ${SLA_TARGET}%.`)}
      ${card("priority", "Average time to resolve, by priority", "The tick on each bar marks that priority's SLA target.")}
      ${card("category", "Tickets by category", `Tickets logged in the ${range.label.toLowerCase()}.`)}
      ${card("backlog", "Open backlog by age", "How long the current open tickets have been waiting. Not affected by the period filter.")}
      ${card("team", "Team performance", `Tickets each technician resolved in the ${range.label.toLowerCase()}.`, { wide: true })}
    </div>
  `;

  // --- Charts ---
  columnChart(container.querySelector("#chart-volume"), {
    labels: weeks.map((w) => w.label),
    tooltipTitles: weekTitles,
    series: [
      { name: "opened", color: C1, values: volume.map((v) => v.opened) },
      { name: "resolved", color: C2, values: volume.map((v) => v.resolved) },
    ],
    ariaLabel: `Column chart of tickets opened and resolved per week. ${volume.map((v, i) => `${weeks[i].label}: ${v.opened} opened, ${v.resolved} resolved`).join("; ")}.`,
  });

  lineChart(container.querySelector("#chart-sla"), {
    labels: weeks.map((w) => w.label),
    tooltipTitles: weekTitles,
    series: [{ name: "met SLA", color: C1, values: sla.map((s) => s.pct) }],
    format: (v) => `${Math.round(v)}%`,
    yMax: 100,
    target: { value: SLA_TARGET, label: `Target ${SLA_TARGET}%` },
    ariaLabel: `Line chart of weekly SLA compliance. ${sla.map((s, i) => `${weeks[i].label}: ${pct(s.pct)}`).join("; ")}.`,
  });

  barChart(container.querySelector("#chart-priority"), {
    color: C1,
    rows: byPriority.map((p) => ({
      label: p.priority.label,
      value: p.avgMs ?? 0,
      valueLabel: p.avgMs == null ? "No tickets" : formatMs(p.avgMs),
      target: p.targetMs,
      tooltip: [
        { value: p.avgMs == null ? "—" : formatMs(p.avgMs), label: "average", color: C1, key: "box" },
        { value: formatMs(p.targetMs), label: "SLA target" },
        { value: String(p.count), label: `ticket${p.count === 1 ? "" : "s"} resolved` },
      ],
    })),
    ariaLabel: `Bar chart of average resolution time by priority. ${byPriority.map((p) => `${p.priority.label}: ${p.avgMs == null ? "none" : formatMs(p.avgMs)} against a ${formatMs(p.targetMs)} target`).join("; ")}.`,
  });

  barChart(container.querySelector("#chart-category"), {
    color: C1,
    rows: byCategory.map((c) => ({ label: c.category.label, value: c.count, valueLabel: String(c.count) })),
    ariaLabel: `Bar chart of tickets by category. ${byCategory.map((c) => `${c.category.label}: ${c.count}`).join("; ")}.`,
  });

  barChart(container.querySelector("#chart-backlog"), {
    color: C1,
    rows: backlog.map((b) => ({ label: b.label, value: b.count, valueLabel: String(b.count) })),
    ariaLabel: `Bar chart of open tickets by age. ${backlog.map((b) => `${b.label}: ${b.count}`).join("; ")}.`,
  });

  barChart(container.querySelector("#chart-team"), {
    color: C1,
    rows: team.map((t) => ({
      label: t.agent.name,
      value: t.resolved,
      valueLabel: String(t.resolved),
      tooltip: [
        { value: String(t.resolved), label: "resolved", color: C1, key: "box" },
        { value: pct(t.slaPct), label: "within SLA" },
        { value: dur(t.avgResolveMs), label: "avg. time to resolve" },
        { value: String(t.open), label: "open now" },
      ],
    })),
    ariaLabel: `Bar chart of tickets resolved per technician. ${team.map((t) => `${t.agent.name}: ${t.resolved}`).join("; ")}.`,
  });

  // Team gets a permanent summary table under the chart: it's the detail a manager reads.
  const teamCard = container.querySelector('[data-card="team"]');
  teamCard.insertAdjacentHTML(
    "beforeend",
    `<div class="team-table">${table(
      ["Technician", "Resolved", "Within SLA", "Avg. resolve", "Time logged", "Open now"],
      team.map((t) => [
        `<span class="team-name">${avatar(t.agent.name, t.agent.id, "xs")}${esc(t.agent.name)}</span>`,
        t.resolved,
        pct(t.slaPct),
        dur(t.avgResolveMs),
        `${Math.round(t.timeLoggedMins / 60)}h`,
        t.open,
      ])
    )}</div>`
  );
  teamCard.querySelector("[data-toggle-table]").remove();

  // --- Table views (same numbers as the charts, readable without hovering) ---
  const tables = {
    volume: table(["Week", "Opened", "Resolved"], weeks.map((w, i) => [weekTitles[i], volume[i].opened, volume[i].resolved])),
    sla: table(["Week", "Met SLA", "Resolved", "Compliance"], weeks.map((w, i) => [weekTitles[i], sla[i].met, sla[i].total, pct(sla[i].pct)])),
    priority: table(["Priority", "Resolved", "Avg. time", "SLA target"], byPriority.map((p) => [p.priority.label, p.count, dur(p.avgMs), formatMs(p.targetMs)])),
    category: table(["Category", "Tickets"], byCategory.map((c) => [c.category.label, c.count])),
    backlog: table(["Age", "Open tickets"], backlog.map((b) => [b.label, b.count])),
  };
  Object.entries(tables).forEach(([id, html]) => (container.querySelector(`#table-${id}`).innerHTML = html));

  container.querySelectorAll("[data-toggle-table]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const cardEl = btn.closest("[data-card]");
      const id = cardEl.dataset.card;
      const showTable = btn.getAttribute("aria-pressed") !== "true";
      btn.setAttribute("aria-pressed", String(showTable));
      btn.innerHTML = showTable ? `${icon("show_chart")} Chart` : `${icon("table")} Table`;
      cardEl.querySelector(`#table-${id}`).hidden = !showTable;
      cardEl.querySelector(`#chart-${id}`).hidden = showTable;
      cardEl.querySelector(".viz-legend")?.toggleAttribute("hidden", showTable);
    });
  });

  container.querySelectorAll("[data-range]").forEach((btn) => {
    btn.addEventListener("click", () => {
      rangeId = btn.dataset.range;
      render(container);
    });
  });
}
