import { getUser, ticketsForUser, isOpen, update } from "./store.js";
import { icon, esc, avatar, telHref, mailHref, smsHref, toast, emptyState } from "./components.js";
import { ticketRowHtml } from "./dashboard-view.js";
import { openTicketForm } from "./quick-add.js";

export const meta = { title: "User" };

function infoRow(iconName, label, value) {
  if (!value) return "";
  return `<div class="info-row">${icon(iconName)}<div class="info-row-text"><div class="info-row-label">${label}</div>${esc(value)}</div></div>`;
}

export function render(container, userId) {
  const user = getUser(userId);
  if (!user) {
    container.innerHTML = `<div class="card">User not found. <a class="btn-text" href="#/users">Back to users</a></div>`;
    return;
  }

  const tickets = ticketsForUser(userId).sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
  const open = tickets.filter(isOpen);
  const past = tickets.filter((t) => !isOpen(t));

  container.innerHTML = `
    <a href="#/users" class="btn-text" style="margin-bottom:8px;display:inline-flex;padding-left:0">${icon("arrow_back")} Users</a>

    <div class="detail-header">
      ${avatar(user.name, user.id, "lg")}
      <div class="detail-name">${esc(user.name)}</div>
      <div class="detail-sub">${esc([user.department, user.location].filter(Boolean).join(" · ") || user.email)}</div>
      <div class="detail-actions">
        ${user.phone ? `<a class="detail-action" href="${telHref(user.phone)}"><span class="icon-circle-btn call">${icon("call")}</span>Call</a>` : ""}
        ${user.email ? `<a class="detail-action" href="${esc(mailHref(user.email))}"><span class="icon-circle-btn mail">${icon("mail")}</span>Email</a>` : ""}
        ${user.phone ? `<a class="detail-action" href="${smsHref(user.phone)}"><span class="icon-circle-btn sms">${icon("sms")}</span>Text</a>` : ""}
        <button class="detail-action" id="log-for-user"><span class="icon-circle-btn map">${icon("add_circle")}</span>New ticket</button>
      </div>
    </div>

    <div class="section-title">Details</div>
    <div class="card">
      ${infoRow("mail", "Email", user.email)}
      ${infoRow("call", "Phone", user.phone)}
      ${infoRow("corporate_fare", "Department", user.department)}
      ${infoRow("location_on", "Location", user.location)}
      ${infoRow("laptop", "Primary device (asset tag)", user.device)}
    </div>

    <div class="section-title">Open tickets &middot; ${open.length}</div>
    <div class="card ticket-list">${open.length ? open.map(ticketRowHtml).join("") : emptyState("task_alt", "No open tickets", `${esc(user.name.split(" ")[0])} has nothing waiting on IT.`)}</div>

    ${past.length ? `<div class="section-title">History &middot; ${past.length}</div><div class="card ticket-list">${past.map(ticketRowHtml).join("")}</div>` : ""}

    <div class="section-title">Notes</div>
    <div class="card">
      <div class="field" style="margin-bottom:0">
        <textarea id="user-notes" placeholder="Anything the team should know about this user…">${esc(user.notes)}</textarea>
      </div>
    </div>
  `;

  container.querySelector("#log-for-user").addEventListener("click", () => openTicketForm(user.id));

  const notesField = container.querySelector("#user-notes");
  let initialNotes = user.notes || "";
  notesField.addEventListener("blur", () => {
    if (notesField.value === initialNotes) return;
    initialNotes = notesField.value;
    update((s) => {
      const u = s.users.find((x) => x.id === userId);
      if (u) u.notes = notesField.value;
    });
    toast("Note saved");
  });
}
