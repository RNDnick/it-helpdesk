import { getState, subscribe, update } from "./store.js";
import { icon, esc } from "./components.js";
import { openQuickAddSheet } from "./quick-add.js";

import * as DashboardView from "./dashboard-view.js";
import * as BoardView from "./board-view.js";
import * as TicketsView from "./tickets-view.js";
import * as TicketDetailView from "./ticket-detail-view.js";
import * as UsersView from "./users-view.js";
import * as UserDetailView from "./user-detail-view.js";
import * as ArchiveView from "./archive-view.js";
import { archivedTickets } from "./archive-view.js";
import * as ReportsView from "./reports-view.js";
import * as SettingsView from "./settings-view.js";

const NAV_ITEMS = [
  { path: "#/", icon: "home", label: "Home" },
  { path: "#/board", icon: "view_kanban", label: "Board" },
  { path: "#/tickets", icon: "confirmation_number", label: "Tickets" },
  // Desktop only: on phones the bottom bar is full, so the Board links to it instead.
  { path: "#/archive", icon: "inventory_2", label: "Archive", desktopOnly: true, count: true },
  { path: "#/users", icon: "group", label: "Users" },
  { path: "#/reports", icon: "insights", label: "Reports" },
];

const ROUTES = [
  { pattern: /^#\/$/, view: DashboardView, section: "#/" },
  { pattern: /^#\/board$/, view: BoardView, section: "#/board" },
  { pattern: /^#\/tickets(?:\?(\w+))?$/, view: TicketsView, section: "#/tickets" },
  { pattern: /^#\/tickets\/([\w]+)$/, view: TicketDetailView, section: "#/tickets" },
  { pattern: /^#\/users$/, view: UsersView, section: "#/users" },
  { pattern: /^#\/users\/([\w]+)$/, view: UserDetailView, section: "#/users" },
  { pattern: /^#\/archive$/, view: ArchiveView, section: "#/archive" },
  { pattern: /^#\/reports$/, view: ReportsView, section: "#/reports" },
  { pattern: /^#\/settings$/, view: SettingsView, section: "#/settings" },
];

const root = document.getElementById("app-root");

const systemDark = window.matchMedia("(prefers-color-scheme: dark)");

// The theme actually on screen: an explicit choice, or the device setting for "System".
function effectiveTheme() {
  const { theme } = getState().settings;
  if (theme === "light" || theme === "dark") return theme;
  return systemDark.matches ? "dark" : "light";
}

function applyTheme() {
  const { theme } = getState().settings;
  if (theme === "light" || theme === "dark") {
    document.documentElement.setAttribute("data-theme", theme);
  } else {
    document.documentElement.removeAttribute("data-theme");
  }
  updateThemeToggle();
}

// The top-bar button shows what clicking it switches to: a moon in light mode, a sun in dark mode.
function updateThemeToggle() {
  const btn = document.getElementById("theme-toggle");
  if (!btn) return;
  const next = effectiveTheme() === "dark" ? "light" : "dark";
  btn.innerHTML = icon(next === "dark" ? "dark_mode" : "light_mode");
  btn.setAttribute("aria-label", `Switch to ${next} mode`);
  btn.title = `Switch to ${next} mode`;
}

function shellHtml() {
  const { settings } = getState();
  return `
    <nav class="bottom-nav">
      <div class="nav-brand desktop-only">
        <div class="topbar-logo">${icon("support_agent")}</div>
        <div>
          <div class="nav-brand-title">DeskFlow</div>
          <div class="nav-brand-sub" id="nav-brand-sub">${esc(settings.orgName)}</div>
        </div>
      </div>
      ${NAV_ITEMS.map(
        (item) => `
        <a class="nav-item${item.desktopOnly ? " desktop-only" : ""}" data-path="${item.path}" href="${item.path}">
          ${icon(item.icon)}
          <span>${item.label}</span>
          ${item.count ? `<span class="nav-count" id="nav-archive-count"></span>` : ""}
        </a>`
      ).join("")}
    </nav>
    <div class="app-body">
      <header class="topbar">
        <span class="topbar-title" id="topbar-title">DeskFlow</span>
        <button class="topbar-icon-btn" id="theme-toggle" type="button"></button>
        <a class="topbar-icon-btn" href="#/settings" aria-label="Settings">${icon("settings")}</a>
      </header>
      <main class="main-content" id="main-content"></main>
      <button class="fab" id="fab-btn" aria-label="Log a ticket">${icon("add")}</button>
    </div>
  `;
}

function renderShellOnce() {
  root.innerHTML = shellHtml();
  document.getElementById("fab-btn").addEventListener("click", openQuickAddSheet);
  // Picks Light or Dark explicitly; Settings → Appearance can switch back to System.
  document.getElementById("theme-toggle").addEventListener("click", () => {
    const next = effectiveTheme() === "dark" ? "light" : "dark";
    update((s) => (s.settings.theme = next));
  });
  updateThemeToggle();
}

function currentRoute() {
  const hash = location.hash || "#/";
  for (const route of ROUTES) {
    const match = hash.match(route.pattern);
    if (match) return { route, params: match.slice(1) };
  }
  return { route: ROUTES[0], params: [] };
}

function updateNavActive(section) {
  document.querySelectorAll(".nav-item").forEach((el) => {
    el.classList.toggle("active", el.dataset.path === section);
  });
}

let lastHash = null;

function renderView() {
  const { route, params } = currentRoute();
  document.getElementById("topbar-title").textContent = route.view.meta.title;
  document.getElementById("nav-brand-sub").textContent = getState().settings.orgName;
  updateNavActive(route.section);
  const archiveCount = archivedTickets().length;
  const countEl = document.getElementById("nav-archive-count");
  countEl.textContent = archiveCount || "";
  countEl.closest(".nav-item").setAttribute("aria-label", `Archive, ${archiveCount} tickets`);
  const container = document.getElementById("main-content");
  const sameRoute = location.hash === lastHash;
  const scrollY = window.scrollY;
  container.innerHTML = "";
  route.view.render(container, ...params);
  // Keep the scroll position when re-rendering the same screen (e.g. after
  // ticking a checklist item); jump to the top when navigating somewhere new.
  window.scrollTo({ top: sameRoute ? scrollY : 0 });
  lastHash = location.hash;
}

// SLA countdowns are time-based, so refresh the screen once a minute —
// but never while someone is typing or has a sheet open.
function refreshClock() {
  const active = document.activeElement;
  const typing = active && ["INPUT", "TEXTAREA", "SELECT"].includes(active.tagName);
  if (typing || document.querySelector(".sheet-backdrop")) return;
  renderView();
}

function boot() {
  applyTheme();
  renderShellOnce();
  renderView();
  window.addEventListener("hashchange", renderView);
  subscribe(() => {
    applyTheme();
    renderView();
  });
  setInterval(refreshClock, 60000);
  // Keep the toggle icon right if the device switches theme while on "System".
  systemDark.addEventListener("change", updateThemeToggle);
}

boot();
