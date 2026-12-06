import {
  getState,
  getTicket,
  getUser,
  getAgent,
  setStatus,
  setPriority,
  setCategory,
  assignTicket,
  addUpdate,
  updatesForTicket,
  authorName,
  logTime,
  tasksForTicket,
  taskProgress,
  addTask,
  toggleTask,
  deleteTask,
  attachmentsForTicket,
  addAttachment,
  deleteAttachment,
  slaFor,
  isOpen,
  ticketRef,
  priorityOf,
  categoryOf,
  statusLabel,
  isArchived,
  ARCHIVE_AFTER_DAYS,
} from "./store.js";
import { icon, esc, avatar, formatDate, formatTime, formatMinutes, formatMs, timeAgo, statusChip, priorityChip, contactQuickActions, toast } from "./components.js";
import { TICKET_STATUSES, STATUS_TONE, PRIORITIES, CATEGORIES } from "./data.js";

export const meta = { title: "Ticket" };

// Unsent composer text survives re-renders (status changes, the minute clock tick).
const drafts = {};

function when(iso) {
  return `${formatDate(iso)}, ${formatTime(iso)}`;
}

// ---------- Activity thread ----------

function threadItemHtml(u, ticket) {
  if (u.type === "system") {
    return `<div class="thread-system">${icon("history")}<span>${esc(u.body)} &middot; ${esc(authorName(u, ticket))} &middot; ${timeAgo(u.at)}</span></div>`;
  }
  const isRequester = u.authorId === "requester";
  const name = authorName(u, ticket);
  const avatarId = isRequester ? ticket.requesterId : u.authorId;
  const label = u.type === "note" ? `<span class="chip chip-amber thread-kind">${icon("lock")}Internal note</span>` : isRequester ? "" : `<span class="chip chip-blue thread-kind">Reply</span>`;
  return `
    <div class="thread-item ${u.type === "note" ? "note" : ""} ${isRequester ? "from-requester" : ""}">
      ${avatar(name, avatarId, "sm")}
      <div class="thread-bubble">
        <div class="thread-head"><b>${esc(name)}</b>${label}<span class="thread-time" title="${when(u.at)}">${timeAgo(u.at)}</span></div>
        <div class="thread-body">${esc(u.body)}</div>
      </div>
    </div>`;
}

function renderThread(container, ticket) {
  const user = getUser(ticket.requesterId);
  const items = updatesForTicket(ticket.id);
  const draft = drafts[ticket.id] || { text: "", mode: "reply" };
  const open = isOpen(ticket);

  container.innerHTML = `
    <div class="section-title">Activity</div>
    <div class="card thread">
      <div class="thread-item from-requester">
        ${avatar(user?.name || "?", ticket.requesterId, "sm")}
        <div class="thread-bubble">
          <div class="thread-head"><b>${esc(user?.name || "Unknown user")}</b><span class="chip chip-neutral thread-kind">Original request</span><span class="thread-time" title="${when(ticket.createdAt)}">${timeAgo(ticket.createdAt)}</span></div>
          <div class="thread-body">${esc(ticket.description) || "<i>No description given.</i>"}</div>
        </div>
      </div>
      ${items.map((u) => threadItemHtml(u, ticket)).join("")}
    </div>

    <div class="card composer ${draft.mode === "note" ? "note" : ""}">
      <div class="segmented composer-mode">
        <button data-mode="reply" class="${draft.mode === "reply" ? "active" : ""}">${icon("reply")} Reply to user</button>
        <button data-mode="note" class="${draft.mode === "note" ? "active" : ""}">${icon("lock")} Internal note</button>
      </div>
      <div class="field" style="margin:12px 0">
        <textarea id="composer-text" placeholder="${draft.mode === "note" ? "Only the support team sees internal notes…" : `Write a reply to ${esc(user?.name.split(" ")[0] || "the user")}…`}">${esc(draft.text)}</textarea>
      </div>
      <div class="composer-actions">
        ${open && draft.mode === "reply" ? `<button class="btn btn-text btn-sm" id="send-waiting">Send &amp; wait on user</button><button class="btn btn-text btn-sm" id="send-resolve">Send &amp; resolve</button>` : ""}
        <button class="btn btn-filled btn-sm" id="send-update">${icon("send")} ${draft.mode === "note" ? "Add note" : "Send reply"}</button>
      </div>
    </div>
  `;

  const textarea = container.querySelector("#composer-text");
  textarea.addEventListener("input", () => {
    drafts[ticket.id] = { ...(drafts[ticket.id] || { mode: "reply" }), text: textarea.value };
  });

  container.querySelectorAll("[data-mode]").forEach((btn) => {
    btn.addEventListener("click", () => {
      drafts[ticket.id] = { text: textarea.value, mode: btn.dataset.mode };
      renderThread(container, ticket);
      container.querySelector("#composer-text").focus();
    });
  });

  function send(thenStatus) {
    const body = textarea.value.trim();
    if (!body) return toast("Write something first.");
    const mode = draft.mode;
    drafts[ticket.id] = { text: "", mode };
    addUpdate(ticket.id, mode, body, { thenStatus });
    toast(mode === "note" ? "Note added" : thenStatus === "resolved" ? "Reply sent, ticket resolved" : "Reply sent");
  }
  container.querySelector("#send-update").addEventListener("click", () => send());
  container.querySelector("#send-waiting")?.addEventListener("click", () => send("waiting"));
  container.querySelector("#send-resolve")?.addEventListener("click", () => send("resolved"));
}

// ---------- Side panel ----------

function slaClockHtml(label, clock) {
  const stopped = clock.state === "met" || clock.state === "missed";
  const tone = { met: "ok", on_track: "ok", at_risk: "warn", breached: "bad", missed: "bad" }[clock.state];
  const pct = Math.min(100, Math.max(0, (clock.elapsed / clock.total) * 100));
  let text;
  if (clock.state === "met") text = `Met in ${formatMs(clock.elapsed)}`;
  else if (clock.state === "missed") text = `Missed by ${formatMs(clock.at - clock.due)}`;
  else if (clock.state === "breached") text = `Overdue by ${formatMs(-clock.remaining)}`;
  else text = `${formatMs(clock.remaining)} left`;
  return `
    <div class="sla-clock">
      <div class="sla-clock-top">
        <span>${label} <span class="sla-target">· target ${formatMs(clock.total)}</span></span>
        <span class="sla-text sla-${tone}">${text}</span>
      </div>
      <div class="job-progress sla-bar"><div class="job-progress-bar sla-fill-${tone}" style="width:${stopped ? 100 : pct}%"></div></div>
      ${stopped ? "" : `<div class="sla-due">Due ${when(new Date(clock.due).toISOString())}</div>`}
    </div>`;
}

function renderDetails(container, ticket) {
  const { agents } = getState();
  const sla = slaFor(ticket);
  container.innerHTML = `
    <div class="section-title">Details</div>
    <div class="card">
      <div class="meta-grid">
        <div class="field">
          <label>Status</label>
          <select id="f-status">${TICKET_STATUSES.map((s) => `<option value="${s.id}" ${s.id === ticket.status ? "selected" : ""}>${s.label}</option>`).join("")}</select>
        </div>
        <div class="field">
          <label>Priority</label>
          <select id="f-priority">${PRIORITIES.map((p) => `<option value="${p.id}" ${p.id === ticket.priority ? "selected" : ""}>${p.label}</option>`).join("")}</select>
        </div>
        <div class="field">
          <label>Assigned to</label>
          <select id="f-assignee"><option value="">Unassigned</option>${agents.map((a) => `<option value="${a.id}" ${a.id === ticket.assigneeId ? "selected" : ""}>${esc(a.name)}</option>`).join("")}</select>
        </div>
        <div class="field">
          <label>Category</label>
          <select id="f-category">${CATEGORIES.map((c) => `<option value="${c.id}" ${c.id === ticket.category ? "selected" : ""}>${c.label}</option>`).join("")}</select>
        </div>
      </div>
    </div>

    <div class="section-title">SLA</div>
    <div class="card">
      ${slaClockHtml("First response", sla.response)}
      ${slaClockHtml("Resolution", sla.resolution)}
    </div>

    <div class="section-title">Time spent</div>
    <div class="card">
      <div class="time-row">
        <div><div class="kpi-value">${formatMinutes(ticket.timeLogged || 0)}</div><div class="kpi-label">logged on this ticket</div></div>
        <div class="time-buttons">
          <button class="btn btn-outlined btn-sm" data-time="15">+15m</button>
          <button class="btn btn-outlined btn-sm" data-time="30">+30m</button>
          <button class="btn btn-outlined btn-sm" data-time="60">+1h</button>
          ${ticket.timeLogged ? `<button class="btn btn-text btn-sm" data-time="-15" aria-label="Remove 15 minutes">${icon("remove")}</button>` : ""}
        </div>
      </div>
    </div>
  `;

  container.querySelector("#f-status").addEventListener("change", (e) => setStatus(ticket.id, e.target.value));
  container.querySelector("#f-priority").addEventListener("change", (e) => setPriority(ticket.id, e.target.value));
  container.querySelector("#f-assignee").addEventListener("change", (e) => assignTicket(ticket.id, e.target.value));
  container.querySelector("#f-category").addEventListener("change", (e) => setCategory(ticket.id, e.target.value));
  container.querySelectorAll("[data-time]").forEach((btn) => btn.addEventListener("click", () => logTime(ticket.id, Number(btn.dataset.time))));
}

function taskRowHtml(task) {
  const agent = getAgent(task.assigneeId);
  return `
    <div class="task-row" data-task-id="${task.id}">
      <span class="material-symbols-outlined icon icon-fill task-check" role="checkbox" aria-checked="${task.done}" style="color:${task.done ? "var(--success)" : "var(--outline)"}" data-toggle>${task.done ? "check_circle" : "radio_button_unchecked"}</span>
      <div style="flex:1;min-width:0">
        <div class="task-title ${task.done ? "done" : ""}">${esc(task.title)}</div>
        <div class="task-meta">${agent ? esc(agent.name) : "Anyone"}</div>
      </div>
      <button class="task-delete" data-delete aria-label="Delete step">${icon("close")}</button>
    </div>`;
}

function renderChecklist(container, ticket) {
  const list = tasksForTicket(ticket.id);
  const progress = taskProgress(ticket.id);
  const pct = progress.total ? Math.round((progress.done / progress.total) * 100) : 0;
  container.innerHTML = `
    <div class="section-title">Checklist${progress.total ? ` &middot; ${progress.done} of ${progress.total} done` : ""}</div>
    <div class="card">
      ${progress.total ? `<div class="job-progress" style="margin:0 0 12px"><div class="job-progress-bar" style="width:${pct}%"></div></div>` : ""}
      <div>${list.length ? list.map(taskRowHtml).join("") : `<p style="font-size:13px;color:var(--on-surface-variant)">No steps yet — break the fix down or list what's been tried.</p>`}</div>
      <div class="add-task-row">
        <input type="text" id="new-task" placeholder="Add a step" />
        <select id="new-task-assignee"><option value="">Anyone</option>${getState().agents.map((a) => `<option value="${a.id}">${esc(a.name)}</option>`).join("")}</select>
        <button class="btn btn-tonal btn-sm" id="add-task" aria-label="Add step">${icon("add")}</button>
      </div>
    </div>
  `;
  container.querySelectorAll("[data-toggle]").forEach((el) => el.addEventListener("click", () => toggleTask(el.closest("[data-task-id]").dataset.taskId)));
  container.querySelectorAll("[data-delete]").forEach((el) => el.addEventListener("click", () => deleteTask(el.closest("[data-task-id]").dataset.taskId)));
  const input = container.querySelector("#new-task");
  const add = () => {
    const title = input.value.trim();
    if (!title) return toast("Describe the step first.");
    addTask(ticket.id, title, container.querySelector("#new-task-assignee").value || null);
  };
  container.querySelector("#add-task").addEventListener("click", add);
  input.addEventListener("keydown", (e) => {
    if (e.key === "Enter") add();
  });
}

function renderAttachments(container, ticket) {
  const items = attachmentsForTicket(ticket.id);
  container.innerHTML = `
    <div class="section-title">Screenshots</div>
    <div class="photo-row">
      ${items
        .map(
          (a) => `
        <div class="photo-thumb" data-att-id="${a.id}">
          <a href="${a.dataUrl}" target="_blank" rel="noopener"><img src="${a.dataUrl}" alt="Ticket attachment" /></a>
          <button class="photo-delete" data-delete-att aria-label="Delete screenshot">${icon("close")}</button>
        </div>`
        )
        .join("")}
      <label class="photo-thumb add" for="att-input" title="Add a screenshot">${icon("add_photo_alternate")}</label>
      <input type="file" accept="image/*" id="att-input" style="display:none" />
    </div>
  `;
  container.querySelectorAll("[data-delete-att]").forEach((btn) =>
    btn.addEventListener("click", (e) => {
      e.preventDefault();
      deleteAttachment(btn.closest("[data-att-id]").dataset.attId);
    })
  );
  container.querySelector("#att-input").addEventListener("change", (e) => {
    const file = e.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      addAttachment(ticket.id, reader.result);
      toast("Screenshot attached");
    };
    reader.readAsDataURL(file);
  });
}

// ---------- Page ----------

function primaryAction(ticket) {
  switch (ticket.status) {
    case "new":
      return { to: "in_progress", label: "Start work", icon: "play_arrow" };
    case "in_progress":
    case "waiting":
      return { to: "resolved", label: "Resolve", icon: "check" };
    case "resolved":
      return { to: "closed", label: "Close", icon: "archive" };
    default:
      return { to: "in_progress", label: "Reopen", icon: "refresh" };
  }
}

export function render(container, ticketId) {
  const ticket = getTicket(ticketId);
  if (!ticket) {
    container.innerHTML = `<div class="card">Ticket not found. <a class="btn-text" href="#/tickets">Back to tickets</a></div>`;
    return;
  }
  const user = getUser(ticket.requesterId) || { name: "Unknown user", id: "", email: "", phone: "" };
  const category = categoryOf(ticket.category);
  const action = primaryAction(ticket);

  container.innerHTML = `
    <a href="#/tickets" class="btn-text" style="margin-bottom:8px;display:inline-flex;padding-left:0">${icon("arrow_back")} Tickets</a>

    <div class="ticket-header">
      <div class="ticket-num">${ticketRef(ticket)} &middot; logged ${when(ticket.createdAt)}</div>
      <h1 class="ticket-title">${esc(ticket.title)}</h1>
      <div class="ticket-chips">
        ${statusChip(statusLabel(ticket.status), STATUS_TONE[ticket.status])}
        ${priorityChip(priorityOf(ticket.priority))}
        <span class="chip chip-neutral">${icon(category.icon)}${category.label}</span>
        ${isArchived(ticket) ? `<span class="chip chip-neutral" title="Resolved more than ${ARCHIVE_AFTER_DAYS} days ago — reopen it to put it back on the board">${icon("inventory_2")}Archived</span>` : ""}
      </div>
      <div class="ticket-requester">
        <a href="#/users/${user.id}" class="ticket-requester-link">
          ${avatar(user.name, user.id, "sm")}
          <span><b>${esc(user.name)}</b><br><span class="lead-name">${esc([user.department, user.location].filter(Boolean).join(" · "))}${user.device ? ` &middot; ${icon("laptop")}${esc(user.device)}` : ""}</span></span>
        </a>
        <div style="display:flex;gap:8px;align-items:center">
          ${contactQuickActions(user, { compact: true, subject: `${ticketRef(ticket)}: ${ticket.title}` })}
          <button class="btn btn-tonal btn-sm" id="primary-action">${icon(action.icon)} ${action.label}</button>
        </div>
      </div>
    </div>

    <div class="ticket-layout">
      <div class="ticket-main" id="thread-section"></div>
      <div class="ticket-side">
        <div id="details-section"></div>
        <div id="checklist-section"></div>
        <div id="attachments-section"></div>
      </div>
    </div>
  `;

  container.querySelector("#primary-action").addEventListener("click", () => setStatus(ticket.id, action.to));
  renderThread(container.querySelector("#thread-section"), ticket);
  renderDetails(container.querySelector("#details-section"), ticket);
  renderChecklist(container.querySelector("#checklist-section"), ticket);
  renderAttachments(container.querySelector("#attachments-section"), ticket);
}
