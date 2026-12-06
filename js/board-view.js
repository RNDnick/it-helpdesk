import { getState, getUser, getAgent, setStatus, slaFor, isOpen, isArchived, ARCHIVE_AFTER_DAYS, byUrgency, ticketRef, priorityOf } from "./store.js";
import { icon, esc, statusChip, emptyState, priorityChip, slaBadge, assigneeTag, timeAgo } from "./components.js";
import { TICKET_STATUSES, STATUS_TONE } from "./data.js";

export const meta = { title: "Board" };

let activeStatus = "new";

function byRecentlyResolved(a, b) {
  return new Date(b.resolvedAt) - new Date(a.resolvedAt);
}

function ticketsByStatus(status) {
  const list = getState().tickets.filter((t) => t.status === status && !isArchived(t));
  if (status === "resolved" || status === "closed") return list.sort(byRecentlyResolved);
  return list.sort(byUrgency);
}

function statusActions(t) {
  switch (t.status) {
    case "new":
      return `<button class="btn btn-tonal btn-sm" data-move="in_progress">${icon("play_arrow")} Start work</button>`;
    case "in_progress":
      return `
        <button class="btn btn-text btn-sm" data-move="waiting">${icon("hourglass_top")} Waiting</button>
        <button class="btn btn-tonal btn-sm btn-success" data-move="resolved">${icon("check")} Resolve</button>`;
    case "waiting":
      return `
        <button class="btn btn-text btn-sm" data-move="in_progress">${icon("play_arrow")} Resume</button>
        <button class="btn btn-tonal btn-sm btn-success" data-move="resolved">${icon("check")} Resolve</button>`;
    case "resolved":
      return `
        <button class="btn btn-text btn-sm" data-move="in_progress">${icon("refresh")} Reopen</button>
        <button class="btn btn-tonal btn-sm" data-move="closed">${icon("archive")} Close</button>`;
    case "closed":
      return `<button class="btn btn-text btn-sm" data-move="in_progress">${icon("refresh")} Reopen</button>`;
    default:
      return "";
  }
}

function cardHtml(t) {
  const user = getUser(t.requesterId);
  return `
    <div class="card lead-card ticket-card" data-ticket-id="${t.id}" draggable="true">
      <div class="lead-card-top">
        <span class="ticket-num">${ticketRef(t)}</span>
        ${priorityChip(priorityOf(t.priority))}
      </div>
      <a href="#/tickets/${t.id}" class="lead-title ticket-card-title">${esc(t.title)}</a>
      <div class="lead-name">${esc(user?.name || "Unknown user")} &middot; ${timeAgo(t.createdAt)}</div>
      <div class="lead-meta-row">
        ${slaBadge(slaFor(t), isOpen(t))}
        ${assigneeTag(getAgent(t.assigneeId))}
      </div>
      <div class="stage-move" onclick="event.stopPropagation()">${statusActions(t)}</div>
    </div>`;
}

function wireCardActions(root) {
  root.querySelectorAll("[data-move]").forEach((btn) => {
    btn.addEventListener("click", (e) => {
      e.preventDefault();
      setStatus(btn.closest("[data-ticket-id]").dataset.ticketId, btn.dataset.move);
    });
  });
}

function wireDragAndDrop(kanbanEl) {
  kanbanEl.querySelectorAll(".lead-card").forEach((card) => {
    card.addEventListener("dragstart", () => card.classList.add("dragging"));
    card.addEventListener("dragend", () => card.classList.remove("dragging"));
  });
  kanbanEl.querySelectorAll(".kanban-col").forEach((col) => {
    col.addEventListener("dragover", (e) => {
      e.preventDefault();
      col.classList.add("drag-over");
    });
    col.addEventListener("dragleave", () => col.classList.remove("drag-over"));
    col.addEventListener("drop", (e) => {
      e.preventDefault();
      col.classList.remove("drag-over");
      const dragging = kanbanEl.querySelector(".dragging");
      if (dragging) setStatus(dragging.dataset.ticketId, col.dataset.stage);
    });
  });
}

export function render(container) {
  const counts = Object.fromEntries(TICKET_STATUSES.map((s) => [s.id, ticketsByStatus(s.id).length]));
  const archivedCount = getState().tickets.filter((t) => isArchived(t)).length;
  if (!counts[activeStatus]) {
    const firstNonEmpty = TICKET_STATUSES.find((s) => counts[s.id] > 0);
    activeStatus = firstNonEmpty ? firstNonEmpty.id : "new";
  }
  const openCount = getState().tickets.filter(isOpen).length;

  container.innerHTML = `
    <div class="section-row" style="margin-top:0">
      <div class="section-title" style="margin:0">Ticket board</div>
      <span style="font-size:13px;color:var(--on-surface-variant)">${openCount} open &middot; drag cards between columns</span>
    </div>

    <div class="stage-tabs">
      ${TICKET_STATUSES.map(
        (s) => `<button class="stage-tab ${s.id === activeStatus ? "active" : ""}" data-stage="${s.id}">${s.label} <span class="count">${counts[s.id]}</span></button>`
      ).join("")}
    </div>

    <div class="pipeline-mobile" id="board-mobile-list"></div>

    <div class="kanban">
      ${TICKET_STATUSES.map(
        (s) => `
        <div class="kanban-col" data-stage="${s.id}">
          <div class="kanban-col-header">${statusChip(s.label, STATUS_TONE[s.id])} <span>${counts[s.id]}</span></div>
          <div class="kanban-col-body">${ticketsByStatus(s.id).map(cardHtml).join("")}</div>
        </div>`
      ).join("")}
    </div>

    <a class="board-archive-link mobile-only" href="#/archive">
      ${icon("inventory_2")}
      <span>View archive</span>
      <span class="count">${archivedCount}</span>
      ${icon("chevron_right")}
    </a>
    <p class="board-archive-note mobile-only">Resolved and closed tickets move to the archive after ${ARCHIVE_AFTER_DAYS} days.</p>
  `;

  const mobileList = container.querySelector("#board-mobile-list");
  function renderMobileList() {
    const list = ticketsByStatus(activeStatus);
    mobileList.innerHTML = list.length ? list.map(cardHtml).join("") : emptyState("inbox", "No tickets here", "Move tickets into this column or log a new one with the + button.");
    wireCardActions(mobileList);
  }
  renderMobileList();

  container.querySelectorAll(".stage-tab").forEach((tab) => {
    tab.addEventListener("click", () => {
      activeStatus = tab.dataset.stage;
      container.querySelectorAll(".stage-tab").forEach((t) => t.classList.toggle("active", t === tab));
      renderMobileList();
    });
  });

  const kanban = container.querySelector(".kanban");
  wireCardActions(kanban);
  wireDragAndDrop(kanban);
}
