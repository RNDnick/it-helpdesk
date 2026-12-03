import { getState, getUser, currentAgent, isOpen, isBreached, byUrgency } from "./store.js";
import { icon, esc, emptyState } from "./components.js";
import { ticketRowHtml } from "./dashboard-view.js";

export const meta = { title: "Tickets" };

const FILTERS = [
  { id: "open", label: "Open" },
  { id: "mine", label: "Mine" },
  { id: "unassigned", label: "Unassigned" },
  { id: "breached", label: "Breached" },
  { id: "resolved", label: "Resolved" },
  { id: "all", label: "All" },
];

let activeFilter = "open";
let query = "";

function applyFilter(tickets, filter) {
  const me = currentAgent().id;
  switch (filter) {
    case "mine":
      return tickets.filter((t) => isOpen(t) && t.assigneeId === me);
    case "unassigned":
      return tickets.filter((t) => isOpen(t) && !t.assigneeId);
    case "breached":
      return tickets.filter(isBreached);
    case "resolved":
      return tickets.filter((t) => !isOpen(t));
    case "all":
      return tickets.slice();
    default:
      return tickets.filter(isOpen);
  }
}

function sortTickets(list, filter) {
  if (filter === "resolved" || filter === "all") {
    return list.sort((a, b) => (isOpen(b) - isOpen(a)) || new Date(b.createdAt) - new Date(a.createdAt));
  }
  return list.sort(byUrgency);
}

function matches(t, q) {
  if (!q) return true;
  const user = getUser(t.requesterId);
  const hay = `inc-${t.number} ${t.number} ${t.title} ${t.description} ${user?.name || ""} ${user?.department || ""}`.toLowerCase();
  return hay.includes(q);
}

export function render(container, filterParam) {
  if (filterParam && FILTERS.some((f) => f.id === filterParam)) {
    activeFilter = filterParam;
    // Drop the query string so later re-renders don't keep forcing this filter.
    history.replaceState(null, "", "#/tickets");
  }
  const { tickets } = getState();

  container.innerHTML = `
    <div class="search-bar">
      ${icon("search")}
      <input type="search" id="ticket-search" placeholder="Search tickets, users or INC numbers" value="${esc(query)}" />
    </div>
    <div class="filter-chips" id="filter-chips">
      ${FILTERS.map((f) => `<button class="stage-tab ${f.id === activeFilter ? "active" : ""}" data-filter="${f.id}">${f.label} <span class="count">${applyFilter(tickets, f.id).length}</span></button>`).join("")}
    </div>
    <div class="card ticket-list" id="ticket-list"></div>
  `;

  const listEl = container.querySelector("#ticket-list");
  function paint() {
    const q = query.trim().toLowerCase();
    const list = sortTickets(applyFilter(tickets, activeFilter).filter((t) => matches(t, q)), activeFilter);
    listEl.innerHTML = list.length
      ? list.map(ticketRowHtml).join("")
      : emptyState(q ? "search_off" : "inbox", q ? "No matching tickets" : "Nothing here", q ? "Try a different search." : "Log a new ticket with the + button.");
  }
  paint();

  container.querySelectorAll("[data-filter]").forEach((btn) => {
    btn.addEventListener("click", () => {
      activeFilter = btn.dataset.filter;
      container.querySelectorAll("[data-filter]").forEach((b) => b.classList.toggle("active", b === btn));
      paint();
    });
  });

  container.querySelector("#ticket-search").addEventListener("input", (e) => {
    query = e.target.value;
    paint();
  });
}
