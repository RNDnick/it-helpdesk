import { getState, ticketsForUser, isOpen } from "./store.js";
import { icon, esc, avatar, contactQuickActions, emptyState } from "./components.js";

export const meta = { title: "Users" };

let query = "";

function subtitle(user) {
  const open = ticketsForUser(user.id).filter(isOpen).length;
  const parts = [user.department, user.location].filter(Boolean).map(esc).join(" &middot; ");
  const badge = open ? `<span class="chip chip-amber user-open-chip">${open} open</span>` : "";
  return `${parts || esc(user.email)} ${badge}`;
}

function rowHtml(user) {
  return `
    <a class="contact-row" href="#/users/${user.id}">
      ${avatar(user.name, user.id, "md")}
      <div class="contact-row-body">
        <div class="contact-row-name">${esc(user.name)}</div>
        <div class="contact-row-sub">${subtitle(user)}</div>
      </div>
      ${contactQuickActions(user, { compact: true })}
    </a>`;
}

export function render(container) {
  const { users } = getState();
  container.innerHTML = `
    <div style="max-width:720px">
      <div class="search-bar">
        ${icon("search")}
        <input type="search" id="user-search" placeholder="Search by name, department, location or asset tag" value="${esc(query)}" />
      </div>
      <div class="card" id="users-list" style="padding:0 16px"></div>
    </div>
  `;

  const list = container.querySelector("#users-list");
  function paint() {
    const q = query.trim().toLowerCase();
    const filtered = users
      .filter((u) => !q || [u.name, u.department, u.location, u.device, u.email].join(" ").toLowerCase().includes(q))
      .sort((a, b) => a.name.localeCompare(b.name));
    list.innerHTML = filtered.length ? filtered.map(rowHtml).join("") : emptyState("person_search", "No users found", "Try a different search, or add one with the + button.");
  }
  paint();

  container.querySelector("#user-search").addEventListener("input", (e) => {
    query = e.target.value;
    paint();
  });
}
