import { colorForId } from "./data.js";

export function icon(name, cls = "") {
  return `<span class="material-symbols-outlined icon ${cls}">${name}</span>`;
}

export function initials(name) {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0].toUpperCase())
    .join("");
}

export function avatar(name, id, size = "md") {
  const bg = colorForId(id || name);
  return `<span class="avatar avatar-${size}" style="background:${bg}">${esc(initials(name))}</span>`;
}

// Escapes user-entered text before it goes into innerHTML.
export function esc(value) {
  return String(value ?? "").replace(/[&<>"']/g, (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[ch]);
}

// 95 -> "1h 35m", 3000 -> "2d 2h"
export function formatMinutes(mins) {
  mins = Math.round(Math.abs(mins));
  if (mins < 60) return `${mins}m`;
  if (mins < 1440) {
    const h = Math.floor(mins / 60);
    const m = mins % 60;
    return m ? `${h}h ${m}m` : `${h}h`;
  }
  const d = Math.floor(mins / 1440);
  const h = Math.floor((mins % 1440) / 60);
  return h ? `${d}d ${h}h` : `${d}d`;
}

export function formatMs(ms) {
  return formatMinutes(ms / 60000);
}

export function timeAgo(iso) {
  const mins = Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / 60000));
  if (mins < 1) return "just now";
  return `${formatMinutes(mins)} ago`;
}

export function formatDate(iso, opts = {}) {
  const d = new Date(iso);
  return d.toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short", ...opts });
}

export function formatTime(iso) {
  const d = new Date(iso);
  return d.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" });
}

export function relativeDay(iso) {
  const target = new Date(iso);
  const today = new Date();
  const t0 = new Date(today.toDateString());
  const t1 = new Date(target.toDateString());
  const diff = Math.round((t1 - t0) / 86400000);
  if (diff === 0) return "Today";
  if (diff === 1) return "Tomorrow";
  if (diff === -1) return "Yesterday";
  if (diff > 1 && diff < 7) return target.toLocaleDateString("en-GB", { weekday: "long" });
  return formatDate(iso);
}

export function daysAgo(iso) {
  const diff = Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / 86400000));
  if (diff === 0) return "today";
  if (diff === 1) return "1 day ago";
  return `${diff} days ago`;
}

export function telHref(phone) {
  return `tel:${phone.replace(/\s+/g, "")}`;
}

export function mailHref(email, subject = "") {
  return subject ? `mailto:${email}?subject=${encodeURIComponent(subject)}` : `mailto:${email}`;
}

export function smsHref(phone) {
  return `sms:${phone.replace(/\s+/g, "")}`;
}

export function mapsHref(address) {
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(address)}`;
}

export function contactQuickActions(contact, { compact = false, subject = "" } = {}) {
  const label = compact ? "" : `<span>Call</span>`;
  const label2 = compact ? "" : `<span>Email</span>`;
  return `
    <div class="quick-actions" onclick="event.stopPropagation()">
      ${contact.phone ? `<a class="quick-action call" href="${telHref(contact.phone)}" aria-label="Call ${esc(contact.name)}">${icon("call")}${label}</a>` : ""}
      ${contact.email ? `<a class="quick-action mail" href="${esc(mailHref(contact.email, subject))}" aria-label="Email ${esc(contact.name)}">${icon("mail")}${label2}</a>` : ""}
    </div>`;
}

export function statusChip(label, tone = "neutral") {
  return `<span class="chip chip-${tone}">${label}</span>`;
}

export function toast(message) {
  const el = document.createElement("div");
  el.className = "toast";
  el.textContent = message;
  document.body.appendChild(el);
  requestAnimationFrame(() => el.classList.add("show"));
  setTimeout(() => {
    el.classList.remove("show");
    setTimeout(() => el.remove(), 250);
  }, 2400);
}

let sheetBackdrop = null;

export function openSheet(html, { onOpen } = {}) {
  closeSheet();
  const backdrop = document.createElement("div");
  backdrop.className = "sheet-backdrop";
  backdrop.innerHTML = `<div class="sheet" role="dialog">${html}</div>`;
  backdrop.addEventListener("click", (e) => {
    if (e.target === backdrop) closeSheet();
  });
  document.body.appendChild(backdrop);
  sheetBackdrop = backdrop;
  requestAnimationFrame(() => backdrop.classList.add("show"));
  const closeEls = backdrop.querySelectorAll("[data-close-sheet]");
  closeEls.forEach((el) => el.addEventListener("click", closeSheet));
  if (onOpen) onOpen(backdrop);
  return backdrop;
}

export function closeSheet() {
  if (!sheetBackdrop) return;
  sheetBackdrop.classList.remove("show");
  const el = sheetBackdrop;
  setTimeout(() => el.remove(), 200);
  sheetBackdrop = null;
}

export function emptyState(iconName, title, subtitle) {
  return `
    <div class="empty-state">
      ${icon(iconName, "empty-icon")}
      <p class="empty-title">${title}</p>
      <p class="empty-subtitle">${subtitle}</p>
    </div>`;
}

// --- Helpdesk-specific bits ---

export function priorityChip(priority) {
  return `<span class="chip chip-${priority.tone} prio-chip" title="${priority.label}">${priority.short}</span>`;
}

// Compact SLA badge for lists and cards. Expects the object returned by slaFor().
export function slaBadge(sla, open) {
  const res = sla.resolution;
  const resp = sla.response;
  if (!open) {
    return res.state === "met"
      ? `<span class="sla-badge sla-ok">${icon("verified")}SLA met</span>`
      : `<span class="sla-badge sla-bad">${icon("timer_off")}SLA missed</span>`;
  }
  if (res.state === "breached") return `<span class="sla-badge sla-bad">${icon("alarm")}Overdue ${formatMs(-res.remaining)}</span>`;
  if (resp.state === "breached") return `<span class="sla-badge sla-bad">${icon("mark_chat_unread")}No response</span>`;
  if (res.state === "at_risk" || resp.state === "at_risk") {
    const soonest = resp.state === "at_risk" ? resp : res;
    return `<span class="sla-badge sla-warn">${icon("timer")}Due ${formatMs(soonest.remaining)}</span>`;
  }
  return `<span class="sla-badge">${icon("schedule")}Due ${formatMs(res.remaining)}</span>`;
}

export function assigneeTag(agent) {
  if (!agent) return `<span class="assignee-tag unassigned">${icon("person_off")}Unassigned</span>`;
  return `<span class="assignee-tag">${avatar(agent.name, agent.id, "xs")}${esc(agent.name.split(" ")[0])}</span>`;
}
