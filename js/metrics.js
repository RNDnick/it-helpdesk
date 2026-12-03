// Team-performance metrics derived from ticket data. Pure functions, no DOM.
import { getState, slaFor, isOpen } from "./store.js";
import { PRIORITIES, CATEGORIES } from "./data.js";

const DAY_MS = 86400000;

function startOfWeek(d) {
  const n = new Date(d);
  n.setHours(0, 0, 0, 0);
  n.setDate(n.getDate() - ((n.getDay() + 6) % 7)); // Monday
  return n;
}

// The last `count` Monday-start weeks, oldest first; the final one is the current (partial) week.
export function weekBuckets(count) {
  const current = startOfWeek(new Date());
  return Array.from({ length: count }, (_, i) => {
    const start = new Date(current.getTime() - (count - 1 - i) * 7 * DAY_MS);
    // Rebuild via setDate to stay correct across clock changes.
    const s = startOfWeek(new Date(start.getTime() + DAY_MS / 2));
    const e = new Date(s);
    e.setDate(e.getDate() + 7);
    return {
      start: s.getTime(),
      end: e.getTime(),
      label: s.toLocaleDateString("en-GB", { day: "numeric", month: "short" }),
      current: i === count - 1,
    };
  });
}

const ts = (iso) => (iso ? new Date(iso).getTime() : null);
const within = (t, from, to) => t != null && t >= from && t < to;
const avg = (arr) => (arr.length ? arr.reduce((a, b) => a + b, 0) / arr.length : null);

// Period = the last `days` days up to now; previous = the same length immediately before it.
export function periodRange(days, offset = 0) {
  const to = Date.now() - offset * days * DAY_MS;
  return { from: to - days * DAY_MS, to };
}

export function summary(range) {
  const { tickets } = getState();
  const resolved = tickets.filter((t) => within(ts(t.resolvedAt), range.from, range.to));
  const opened = tickets.filter((t) => within(ts(t.createdAt), range.from, range.to));
  const responded = tickets.filter((t) => within(ts(t.firstResponseAt), range.from, range.to));
  const met = resolved.filter((t) => slaFor(t).resolution.state === "met").length;
  return {
    opened: opened.length,
    resolved: resolved.length,
    slaPct: resolved.length ? (met / resolved.length) * 100 : null,
    avgResolveMs: avg(resolved.map((t) => ts(t.resolvedAt) - ts(t.createdAt))),
    avgResponseMs: avg(responded.map((t) => ts(t.firstResponseAt) - ts(t.createdAt))),
  };
}

export function weeklyVolume(weeks) {
  const { tickets } = getState();
  return weeks.map((w) => ({
    opened: tickets.filter((t) => within(ts(t.createdAt), w.start, w.end)).length,
    resolved: tickets.filter((t) => within(ts(t.resolvedAt), w.start, w.end)).length,
  }));
}

// Share of tickets resolved in each week that met their resolution SLA (null if none resolved).
export function weeklySla(weeks) {
  const { tickets } = getState();
  return weeks.map((w) => {
    const resolved = tickets.filter((t) => within(ts(t.resolvedAt), w.start, w.end));
    if (!resolved.length) return { pct: null, met: 0, total: 0 };
    const met = resolved.filter((t) => slaFor(t).resolution.state === "met").length;
    return { pct: (met / resolved.length) * 100, met, total: resolved.length };
  });
}

export function resolutionByPriority(range) {
  const { tickets, settings } = getState();
  return PRIORITIES.map((p) => {
    const list = tickets.filter((t) => t.priority === p.id && within(ts(t.resolvedAt), range.from, range.to));
    return {
      priority: p,
      count: list.length,
      avgMs: avg(list.map((t) => ts(t.resolvedAt) - ts(t.createdAt))),
      targetMs: settings.sla[p.id].resolve * 60000,
    };
  });
}

export function volumeByCategory(range) {
  const { tickets } = getState();
  return CATEGORIES.map((c) => ({
    category: c,
    count: tickets.filter((t) => t.category === c.id && within(ts(t.createdAt), range.from, range.to)).length,
  })).sort((a, b) => b.count - a.count);
}

export function teamStats(range) {
  const { tickets, agents } = getState();
  return agents.map((a) => {
    const mine = tickets.filter((t) => t.assigneeId === a.id);
    const resolved = mine.filter((t) => within(ts(t.resolvedAt), range.from, range.to));
    const met = resolved.filter((t) => slaFor(t).resolution.state === "met").length;
    return {
      agent: a,
      open: mine.filter(isOpen).length,
      resolved: resolved.length,
      slaPct: resolved.length ? (met / resolved.length) * 100 : null,
      avgResolveMs: avg(resolved.map((t) => ts(t.resolvedAt) - ts(t.createdAt))),
      timeLoggedMins: resolved.reduce((s, t) => s + (t.timeLogged || 0), 0),
    };
  });
}

// Open tickets by age band — the backlog shape right now.
export function backlogAge() {
  const { tickets } = getState();
  const bands = [
    { label: "Under 4h", max: 4 * 3600000 },
    { label: "4–24h", max: DAY_MS },
    { label: "1–3 days", max: 3 * DAY_MS },
    { label: "Over 3 days", max: Infinity },
  ];
  const open = tickets.filter(isOpen);
  let prev = 0;
  return bands.map((b) => {
    const count = open.filter((t) => {
      const age = Date.now() - ts(t.createdAt);
      return age >= prev && age < b.max;
    }).length;
    prev = b.max;
    return { label: b.label, count };
  });
}
