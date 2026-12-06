import { seedData, generateHistory, TICKET_STATUSES, OPEN_STATUSES, PRIORITIES, CATEGORIES, DEFAULT_SLA } from "./data.js";

const STORAGE_KEY = "deskflow.state.v1";

// Backfills fields added after a user's state was first saved, so older
// localStorage data doesn't break when the schema grows.
function migrate(state) {
  state.agents ||= [];
  state.users ||= [];
  state.tickets ||= [];
  state.updates ||= [];
  state.tasks ||= [];
  state.attachments ||= [];
  state.settings.sla ||= JSON.parse(JSON.stringify(DEFAULT_SLA));
  state.settings.nextNumber ??= Math.max(1000, ...state.tickets.map((t) => t.number)) + 1;
  // v0.2 added eight weeks of resolved-ticket history for the Reports charts.
  if (!state.settings.historySeeded) {
    const lowest = Math.min(1001, ...state.tickets.map((t) => t.number));
    state.tickets.unshift(...generateHistory(state.users, state.agents, lowest));
    state.settings.historySeeded = true;
  }
  return state;
}

function load() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const migrated = migrate(JSON.parse(raw));
      save(migrated);
      return migrated;
    }
  } catch (e) {
    console.warn("Failed to load state, reseeding.", e);
  }
  const fresh = seedData();
  save(fresh);
  return fresh;
}

function save(state) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch (e) {
    console.warn("Failed to save state.", e);
  }
}

let state = load();
const listeners = new Set();

export function getState() {
  return state;
}

export function subscribe(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

export function update(mutator) {
  mutator(state);
  save(state);
  listeners.forEach((fn) => fn(state));
}

export function uid(prefix) {
  return `${prefix}_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`;
}

export function resetDemoData() {
  state = seedData();
  save(state);
  listeners.forEach((fn) => fn(state));
}

// --- Lookups ---

export function getTicket(id) {
  return state.tickets.find((t) => t.id === id);
}

export function getUser(id) {
  return state.users.find((u) => u.id === id);
}

export function getAgent(id) {
  return state.agents.find((a) => a.id === id);
}

export function currentAgent() {
  return getAgent(state.settings.currentAgentId) || state.agents[0] || { id: "", name: "You" };
}

export function ticketsForUser(userId) {
  return state.tickets.filter((t) => t.requesterId === userId);
}

export function isOpen(ticket) {
  return OPEN_STATUSES.includes(ticket.status);
}

// Auto-archive: a Resolved or Closed ticket moves to the board's Archive once it
// has been resolved for longer than this. Worked out on the fly — nothing is stored
// or deleted — so reopening a ticket (which clears resolvedAt) brings it straight back.
export const ARCHIVE_AFTER_DAYS = 14;

export function isArchived(ticket, now = Date.now()) {
  if (isOpen(ticket) || !ticket.resolvedAt) return false;
  return now - new Date(ticket.resolvedAt).getTime() > ARCHIVE_AFTER_DAYS * 86400000;
}

export function ticketRef(ticket) {
  return `INC-${ticket.number}`;
}

export function statusLabel(id) {
  return TICKET_STATUSES.find((s) => s.id === id)?.label || id;
}

export function priorityOf(id) {
  return PRIORITIES.find((p) => p.id === id) || PRIORITIES[2];
}

export function categoryOf(id) {
  return CATEGORIES.find((c) => c.id === id) || CATEGORIES[CATEGORIES.length - 1];
}

export function authorName(update, ticket) {
  if (update.authorId === "requester") return getUser(ticket.requesterId)?.name || "Requester";
  return getAgent(update.authorId)?.name || "Former agent";
}

// --- SLA ---

// Returns the response and resolution SLA state for a ticket.
// state is one of: met, missed (stopped clocks) or on_track, at_risk, breached (running clocks).
export function slaFor(ticket, now = Date.now()) {
  const target = state.settings.sla[ticket.priority] || DEFAULT_SLA.p3;
  const created = new Date(ticket.createdAt).getTime();

  function clock(targetMins, stoppedIso) {
    const total = targetMins * 60000;
    const due = created + total;
    if (stoppedIso) {
      const at = new Date(stoppedIso).getTime();
      return { state: at <= due ? "met" : "missed", due, at, total, elapsed: at - created };
    }
    const remaining = due - now;
    let s = "on_track";
    if (remaining < 0) s = "breached";
    else if (remaining < total * 0.25) s = "at_risk";
    return { state: s, due, remaining, total, elapsed: now - created };
  }

  // A ticket that was resolved without a public reply still counts as responded at resolution.
  const responseStop = ticket.firstResponseAt || ticket.resolvedAt;
  return {
    response: clock(target.respond, responseStop),
    resolution: clock(target.resolve, ticket.resolvedAt),
  };
}

export function isBreached(ticket) {
  if (!isOpen(ticket)) return false;
  const sla = slaFor(ticket);
  return sla.resolution.state === "breached" || sla.response.state === "breached";
}

export function isAtRisk(ticket) {
  if (!isOpen(ticket) || isBreached(ticket)) return false;
  const sla = slaFor(ticket);
  return sla.resolution.state === "at_risk" || sla.response.state === "at_risk";
}

// Sort open work by urgency: breached first, then priority, then soonest resolution due.
export function byUrgency(a, b) {
  const rank = (t) => (isBreached(t) ? 0 : isAtRisk(t) ? 1 : 2);
  return rank(a) - rank(b) || a.priority.localeCompare(b.priority) || slaFor(a).resolution.due - slaFor(b).resolution.due;
}

// --- Ticket mutations ---

function logSystem(s, ticketId, body) {
  s.updates.push({ id: uid("up"), ticketId, type: "system", authorId: s.settings.currentAgentId, body, at: new Date().toISOString() });
}

export function createTicket(fields) {
  const id = uid("t");
  update((s) => {
    const number = s.settings.nextNumber++;
    s.tickets.push({
      id,
      number,
      title: fields.title,
      description: fields.description || "",
      requesterId: fields.requesterId,
      status: "new",
      priority: fields.priority || "p3",
      category: fields.category || "other",
      assigneeId: fields.assigneeId || null,
      createdAt: new Date().toISOString(),
      firstResponseAt: null,
      resolvedAt: null,
      timeLogged: 0,
    });
    logSystem(s, id, "Ticket logged");
  });
  return id;
}

export function setStatus(ticketId, status) {
  update((s) => {
    const t = s.tickets.find((x) => x.id === ticketId);
    if (!t || t.status === status) return;
    const from = statusLabel(t.status);
    t.status = status;
    if (status === "resolved" || status === "closed") {
      t.resolvedAt ||= new Date().toISOString();
    } else {
      t.resolvedAt = null;
    }
    logSystem(s, ticketId, `Status changed from ${from} to ${statusLabel(status)}`);
  });
}

export function setPriority(ticketId, priority) {
  update((s) => {
    const t = s.tickets.find((x) => x.id === ticketId);
    if (!t || t.priority === priority) return;
    logSystem(s, ticketId, `Priority changed from ${priorityOf(t.priority).short} to ${priorityOf(priority).short}`);
    t.priority = priority;
  });
}

export function setCategory(ticketId, category) {
  update((s) => {
    const t = s.tickets.find((x) => x.id === ticketId);
    if (!t || t.category === category) return;
    logSystem(s, ticketId, `Category changed to ${categoryOf(category).label}`);
    t.category = category;
  });
}

export function assignTicket(ticketId, agentId) {
  update((s) => {
    const t = s.tickets.find((x) => x.id === ticketId);
    if (!t || t.assigneeId === (agentId || null)) return;
    t.assigneeId = agentId || null;
    const name = agentId ? s.agents.find((a) => a.id === agentId)?.name : null;
    logSystem(s, ticketId, name ? `Assigned to ${name}` : "Unassigned");
  });
}

// Posting a public reply stops the response clock and moves a New ticket into In Progress.
export function addUpdate(ticketId, type, body, { thenStatus } = {}) {
  update((s) => {
    const t = s.tickets.find((x) => x.id === ticketId);
    if (!t) return;
    const now = new Date().toISOString();
    s.updates.push({ id: uid("up"), ticketId, type, authorId: s.settings.currentAgentId, body, at: now });
    if (type === "reply" && !t.firstResponseAt) t.firstResponseAt = now;
    if (type === "reply" && !t.assigneeId) {
      t.assigneeId = s.settings.currentAgentId;
      logSystem(s, ticketId, `Assigned to ${s.agents.find((a) => a.id === t.assigneeId)?.name || "you"}`);
    }
    const target = thenStatus || (type === "reply" && t.status === "new" ? "in_progress" : null);
    if (target && target !== t.status) {
      const from = statusLabel(t.status);
      t.status = target;
      if (target === "resolved" || target === "closed") t.resolvedAt ||= now;
      else t.resolvedAt = null;
      logSystem(s, ticketId, `Status changed from ${from} to ${statusLabel(target)}`);
    }
  });
}

export function updatesForTicket(ticketId) {
  return state.updates.filter((u) => u.ticketId === ticketId).sort((a, b) => new Date(a.at) - new Date(b.at));
}

export function logTime(ticketId, minutes) {
  update((s) => {
    const t = s.tickets.find((x) => x.id === ticketId);
    if (t) t.timeLogged = Math.max(0, (t.timeLogged || 0) + minutes);
  });
}

// --- Checklist ---

export function tasksForTicket(ticketId) {
  return state.tasks.filter((t) => t.ticketId === ticketId);
}

export function taskProgress(ticketId) {
  const list = tasksForTicket(ticketId);
  return { done: list.filter((t) => t.done).length, total: list.length };
}

export function addTask(ticketId, title, assigneeId) {
  update((s) => s.tasks.push({ id: uid("k"), ticketId, title, done: false, assigneeId: assigneeId || null }));
}

export function toggleTask(taskId) {
  update((s) => {
    const task = s.tasks.find((t) => t.id === taskId);
    if (task) task.done = !task.done;
  });
}

export function deleteTask(taskId) {
  update((s) => {
    s.tasks = s.tasks.filter((t) => t.id !== taskId);
  });
}

// --- Attachments ---

export function attachmentsForTicket(ticketId) {
  return state.attachments.filter((p) => p.ticketId === ticketId);
}

export function addAttachment(ticketId, dataUrl) {
  update((s) => s.attachments.push({ id: uid("at"), ticketId, dataUrl, addedAt: new Date().toISOString() }));
}

export function deleteAttachment(id) {
  update((s) => {
    s.attachments = s.attachments.filter((p) => p.id !== id);
  });
}

// --- Team ---

export function addAgent(name) {
  update((s) => s.agents.push({ id: uid("ag"), name }));
}

export function removeAgent(id) {
  update((s) => {
    if (s.agents.length <= 1) return;
    s.agents = s.agents.filter((a) => a.id !== id);
    s.tickets.forEach((t) => {
      if (t.assigneeId === id) t.assigneeId = null;
    });
    s.tasks.forEach((t) => {
      if (t.assigneeId === id) t.assigneeId = null;
    });
    if (s.settings.currentAgentId === id) s.settings.currentAgentId = s.agents[0].id;
  });
}

export function addUser(fields) {
  const id = uid("u");
  update((s) => s.users.push({ id, name: fields.name, email: fields.email || "", phone: fields.phone || "", department: fields.department || "", location: fields.location || "", device: fields.device || "", notes: "" }));
  return id;
}
