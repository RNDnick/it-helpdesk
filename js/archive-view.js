import { getState, getUser, getAgent, isArchived, ARCHIVE_AFTER_DAYS, ticketRef, priorityOf } from "./store.js";
import { icon, esc, emptyState, priorityChip, assigneeTag, daysAgo } from "./components.js";

export const meta = { title: "Archive" };

let query = "";

export function archivedTickets() {
  return getState()
    .tickets.filter((t) => isArchived(t))
    .sort((a, b) => new Date(b.resolvedAt) - new Date(a.resolvedAt));
}

function matches(t, q) {
  if (!q) return true;
  const user = getUser(t.requesterId);
  const hay = `inc-${t.number} ${t.number} ${t.title} ${t.description} ${user?.name || ""} ${user?.department || ""}`.toLowerCase();
  return hay.includes(q);
}

function rowHtml(t) {
  const user = getUser(t.requesterId);
  return `
    <a class="ticket-row archive-row" href="#/tickets/${t.id}">
      ${priorityChip(priorityOf(t.priority))}
      <div class="ticket-row-body">
        <div class="ticket-row-title"><span class="ticket-num">${ticketRef(t)}</span> ${esc(t.title)}</div>
        <div class="ticket-row-sub">${esc(user?.name || "Unknown user")}${user?.department ? ` &middot; ${esc(user.department)}` : ""}</div>
      </div>
      <div class="ticket-row-side">
        <span class="archive-when">${icon(t.status === "closed" ? "archive" : "check_circle")}${t.status === "closed" ? "Closed" : "Resolved"} ${daysAgo(t.resolvedAt)}</span>
        ${assigneeTag(getAgent(t.assigneeId))}
      </div>
    </a>`;
}

export function render(container) {
  const all = archivedTickets();

  container.innerHTML = `
    <div class="section-row" style="margin-top:0">
      <div class="section-title" style="margin:0">Archived tickets</div>
      <span style="font-size:13px;color:var(--on-surface-variant)" id="archive-count">${all.length} archived</span>
    </div>
    <p class="archive-note">Tickets move here automatically ${ARCHIVE_AFTER_DAYS} days after they're resolved or closed, to keep the board clear. Open one to read it or reopen it.</p>
    <div class="search-bar">
      ${icon("search")}
      <input type="search" id="archive-search" placeholder="Search archived tickets, users or INC numbers" value="${esc(query)}" />
    </div>
    <div class="card ticket-list" id="archive-list"></div>
  `;

  const listEl = container.querySelector("#archive-list");
  const countEl = container.querySelector("#archive-count");
  function paint() {
    const q = query.trim().toLowerCase();
    const list = all.filter((t) => matches(t, q));
    countEl.textContent = q ? `${list.length} of ${all.length} archived` : `${all.length} archived`;
    listEl.innerHTML = list.length
      ? list.map(rowHtml).join("")
      : q
        ? emptyState("search_off", "No matching tickets", "Try a different search.")
        : emptyState("inventory_2", "Nothing archived yet", `Tickets move here ${ARCHIVE_AFTER_DAYS} days after they're resolved.`);
  }
  paint();

  container.querySelector("#archive-search").addEventListener("input", (e) => {
    query = e.target.value;
    paint();
  });
}
