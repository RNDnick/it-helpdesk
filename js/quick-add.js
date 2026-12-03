import { getState, createTicket, addUser, currentAgent } from "./store.js";
import { icon, esc, toast, openSheet, closeSheet } from "./components.js";
import { PRIORITIES, CATEGORIES } from "./data.js";

function userOptions(selectedId) {
  return getState()
    .users.slice()
    .sort((a, b) => a.name.localeCompare(b.name))
    .map((u) => `<option value="${u.id}" ${u.id === selectedId ? "selected" : ""}>${esc(u.name)}${u.department ? ` — ${esc(u.department)}` : ""}</option>`)
    .join("");
}

function userFields(prefix) {
  return `
    <div class="field">
      <label>Full name</label>
      <input type="text" id="${prefix}-name" placeholder="e.g. Jo Bloggs" />
    </div>
    <div class="field">
      <label>Email</label>
      <input type="email" id="${prefix}-email" placeholder="name@company.example" />
    </div>
    <div style="display:flex;gap:10px">
      <div class="field" style="flex:1">
        <label>Department</label>
        <input type="text" id="${prefix}-department" placeholder="e.g. Finance" />
      </div>
      <div class="field" style="flex:1">
        <label>Location</label>
        <input type="text" id="${prefix}-location" placeholder="e.g. Head office" />
      </div>
    </div>`;
}

function readUserFields(prefix) {
  const val = (k) => document.getElementById(`${prefix}-${k}`)?.value.trim() || "";
  return { name: val("name"), email: val("email"), phone: val("phone"), department: val("department"), location: val("location"), device: val("device") };
}

export function openQuickAddSheet() {
  openSheet(
    `
    <div class="sheet-handle"></div>
    <div class="sheet-title">Add new</div>
    <div class="sheet-action-item" data-action="ticket" role="button">
      ${icon("confirmation_number")}
      <span>Log a ticket</span>
    </div>
    <div class="sheet-action-item" data-action="user" role="button">
      ${icon("person_add")}
      <span>New user</span>
    </div>
  `,
    {
      onOpen: (el) => {
        el.querySelectorAll("[data-action]").forEach((row) => {
          row.addEventListener("click", () => {
            const action = row.dataset.action;
            closeSheet();
            setTimeout(() => (action === "ticket" ? openTicketForm() : openUserForm()), 180);
          });
        });
      },
    }
  );
}

export function openTicketForm(requesterId) {
  const { agents } = getState();
  const me = currentAgent();
  openSheet(
    `
    <div class="sheet-handle"></div>
    <div class="sheet-title">Log a ticket</div>
    <div class="field">
      <label>Requester</label>
      <select id="tk-user">${userOptions(requesterId)}</select>
      <div style="margin-top:8px">
        <button class="btn-text" style="padding:0;height:auto" id="tk-toggle-new">+ New user instead</button>
      </div>
    </div>
    <div id="tk-new-user" style="display:none">${userFields("tk-nu")}</div>
    <div class="field">
      <label>Summary</label>
      <input type="text" id="tk-title" placeholder="e.g. Can't print to the 2nd floor printer" />
    </div>
    <div class="field">
      <label>Description</label>
      <textarea id="tk-description" placeholder="What's happening, since when, who's affected, what's been tried…"></textarea>
    </div>
    <div style="display:flex;gap:10px">
      <div class="field" style="flex:1">
        <label>Priority</label>
        <select id="tk-priority">${PRIORITIES.map((p) => `<option value="${p.id}" ${p.id === "p3" ? "selected" : ""}>${p.label}</option>`).join("")}</select>
      </div>
      <div class="field" style="flex:1">
        <label>Category</label>
        <select id="tk-category">${CATEGORIES.map((c) => `<option value="${c.id}">${c.label}</option>`).join("")}</select>
      </div>
    </div>
    <div class="field">
      <label>Assign to</label>
      <select id="tk-assignee">
        <option value="">Unassigned (team queue)</option>
        ${agents.map((a) => `<option value="${a.id}">${esc(a.name)}${a.id === me.id ? " (you)" : ""}</option>`).join("")}
      </select>
    </div>
    <div class="sheet-actions">
      <button class="btn btn-text" data-close-sheet style="flex:1">Cancel</button>
      <button class="btn btn-filled" id="tk-save" style="flex:1">Log ticket</button>
    </div>
  `,
    {
      onOpen: () => {
        const select = document.getElementById("tk-user");
        const wrap = document.getElementById("tk-new-user");
        const toggleBtn = document.getElementById("tk-toggle-new");
        toggleBtn.addEventListener("click", () => {
          const showing = wrap.style.display !== "none";
          wrap.style.display = showing ? "none" : "block";
          select.disabled = !showing;
          select.style.opacity = showing ? "1" : "0.5";
          toggleBtn.textContent = showing ? "+ New user instead" : "Use an existing user instead";
        });

        document.getElementById("tk-save").addEventListener("click", () => {
          const title = document.getElementById("tk-title").value.trim();
          let userId = select.value;
          if (wrap.style.display !== "none") {
            const fields = readUserFields("tk-nu");
            if (!fields.name) return toast("Enter the user's name.");
            if (!title) return toast("Add a short summary.");
            userId = addUser(fields);
          }
          if (!userId) return toast("Choose who raised it.");
          if (!title) return toast("Add a short summary.");
          const id = createTicket({
            title,
            description: document.getElementById("tk-description").value.trim(),
            requesterId: userId,
            priority: document.getElementById("tk-priority").value,
            category: document.getElementById("tk-category").value,
            assigneeId: document.getElementById("tk-assignee").value || null,
          });
          closeSheet();
          toast("Ticket logged");
          location.hash = `#/tickets/${id}`;
        });
      },
    }
  );
}

function openUserForm() {
  openSheet(
    `
    <div class="sheet-handle"></div>
    <div class="sheet-title">New user</div>
    ${userFields("nu")}
    <div class="field">
      <label>Phone</label>
      <input type="tel" id="nu-phone" placeholder="+44 7700 900000" />
    </div>
    <div class="field">
      <label>Primary device (asset tag)</label>
      <input type="text" id="nu-device" placeholder="e.g. NG-LT-0500" />
    </div>
    <div class="sheet-actions">
      <button class="btn btn-text" data-close-sheet style="flex:1">Cancel</button>
      <button class="btn btn-filled" id="nu-save" style="flex:1">Save user</button>
    </div>
  `,
    {
      onOpen: () => {
        document.getElementById("nu-save").addEventListener("click", () => {
          const fields = readUserFields("nu");
          if (!fields.name) return toast("Enter the user's name.");
          const id = addUser(fields);
          closeSheet();
          toast("User added");
          location.hash = `#/users/${id}`;
        });
      },
    }
  );
}
