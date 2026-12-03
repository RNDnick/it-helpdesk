// Seed / mock data for the DeskFlow prototype. Everything here is fictional
// demo content used only to populate the app on first run. Timestamps are
// relative to "now" so SLA countdowns always show a realistic mix.

function minsAgo(mins) {
  return new Date(Date.now() - mins * 60000).toISOString();
}

const HOUR = 60;
const DAY = 24 * HOUR;

export const AVATAR_COLORS = ["#1a73e8", "#188038", "#e37400", "#d93025", "#9334e6", "#00838f"];

export function colorForId(id) {
  let hash = 0;
  for (let i = 0; i < id.length; i++) hash = (hash * 31 + id.charCodeAt(i)) >>> 0;
  return AVATAR_COLORS[hash % AVATAR_COLORS.length];
}

export const TICKET_STATUSES = [
  { id: "new", label: "New" },
  { id: "in_progress", label: "In Progress" },
  { id: "waiting", label: "Waiting on User" },
  { id: "resolved", label: "Resolved" },
  { id: "closed", label: "Closed" },
];

export const OPEN_STATUSES = ["new", "in_progress", "waiting"];

export const STATUS_TONE = { new: "blue", in_progress: "amber", waiting: "purple", resolved: "green", closed: "neutral" };

export const PRIORITIES = [
  { id: "p1", label: "P1 · Critical", short: "P1", tone: "red" },
  { id: "p2", label: "P2 · High", short: "P2", tone: "amber" },
  { id: "p3", label: "P3 · Medium", short: "P3", tone: "blue" },
  { id: "p4", label: "P4 · Low", short: "P4", tone: "neutral" },
];

export const CATEGORIES = [
  { id: "hardware", label: "Hardware", icon: "devices" },
  { id: "software", label: "Software", icon: "apps" },
  { id: "network", label: "Network", icon: "wifi" },
  { id: "access", label: "Access & accounts", icon: "key" },
  { id: "email", label: "Email & Teams", icon: "mail" },
  { id: "other", label: "Other", icon: "help" },
];

// Default SLA targets in minutes, measured on the wall clock (no business-hours calendar).
export const DEFAULT_SLA = {
  p1: { respond: 15, resolve: 4 * HOUR },
  p2: { respond: 1 * HOUR, resolve: 8 * HOUR },
  p3: { respond: 4 * HOUR, resolve: 1 * DAY },
  p4: { respond: 8 * HOUR, resolve: 3 * DAY },
};

export function seedData() {
  const agents = [
    { id: "ag1", name: "Sam Reid" },
    { id: "ag2", name: "Leon Carter" },
    { id: "ag3", name: "Abi Moss" },
  ];

  const users = [
    { id: "u1", name: "Gareth Pike", email: "gareth.pike@northgate.example", phone: "+44 7700 900201", department: "Warehouse", location: "Avonmouth DC", device: "NG-LT-0412", notes: "Shift supervisor, nights. Best reached on the warehouse radio after 10pm." },
    { id: "u2", name: "Fiona Marsh", email: "fiona.marsh@northgate.example", phone: "+44 7700 900202", department: "Finance", location: "Head office", device: "NG-LT-0188", notes: "Runs payroll — month-end is the 25th." },
    { id: "u3", name: "Kwame Asante", email: "kwame.asante@northgate.example", phone: "+44 7700 900203", department: "Finance", location: "Head office", device: "", notes: "New starter, joins Monday." },
    { id: "u4", name: "Leah Dobson", email: "leah.dobson@northgate.example", phone: "+44 7700 900204", department: "Customer Service", location: "Head office", device: "NG-DT-0077", notes: "Team lead for the CS shared mailbox." },
    { id: "u5", name: "Owen Price", email: "owen.price@northgate.example", phone: "+44 7700 900205", department: "Transport", location: "Avonmouth DC", device: "NG-LT-0350", notes: "" },
    { id: "u6", name: "Hannah Lowe", email: "hannah.lowe@northgate.example", phone: "+44 7700 900206", department: "HR", location: "Head office", device: "NG-LT-0291", notes: "Works from home Tues/Thurs." },
    { id: "u7", name: "Raj Bhatt", email: "raj.bhatt@northgate.example", phone: "+44 7700 900207", department: "Despatch", location: "Avonmouth DC", device: "NG-DT-0102", notes: "" },
    { id: "u8", name: "Megan Shaw", email: "megan.shaw@northgate.example", phone: "+44 7700 900208", department: "Sales", location: "Remote", device: "NG-LT-0433", notes: "Field sales, mostly on the road. Prefers Teams messages." },
    { id: "u9", name: "Callum Hart", email: "callum.hart@northgate.example", phone: "+44 7700 900209", department: "Operations", location: "Head office", device: "NG-LT-0215", notes: "Ops director — escalate anything affecting the warehouse floor." },
  ];

  const tickets = [
    { id: "t1001", number: 1001, title: "Handheld scanners dropping off Wi-Fi in Bay 4", description: "Since about 6pm the RF scanners in Bay 4 keep losing connection. Pickers are having to walk back to the desk to re-sync. About 12 devices affected, other bays seem fine.", requesterId: "u1", status: "in_progress", priority: "p1", category: "network", assigneeId: "ag1", createdAt: minsAgo(200), firstResponseAt: minsAgo(192), resolvedAt: null, timeLogged: 95 },
    { id: "t1002", number: 1002, title: "Payroll export failing in finance system", description: "Getting 'Export failed — file locked' every time I run the BACS export. Payroll needs to go tomorrow morning.", requesterId: "u2", status: "new", priority: "p2", category: "software", assigneeId: null, createdAt: minsAgo(75), firstResponseAt: null, resolvedAt: null, timeLogged: 0 },
    { id: "t1003", number: 1003, title: "New starter setup — Kwame Asante (Finance)", description: "Kwame starts Monday in Finance. Needs a laptop, AD account, email, finance system access (read-only to start) and a desk phone.", requesterId: "u6", status: "in_progress", priority: "p3", category: "access", assigneeId: "ag2", createdAt: minsAgo(22 * HOUR), firstResponseAt: minsAgo(21 * HOUR), resolvedAt: null, timeLogged: 60 },
    { id: "t1004", number: 1004, title: "Access to Customer Service shared mailbox", description: "Can Owen be given send-as access to the customerservice@ mailbox? He's covering the phones this week.", requesterId: "u4", status: "waiting", priority: "p3", category: "email", assigneeId: "ag1", createdAt: minsAgo(5 * HOUR), firstResponseAt: minsAgo(4 * HOUR), resolvedAt: null, timeLogged: 10 },
    { id: "t1005", number: 1005, title: "Request: second monitor for hot desk", description: "Would like a second screen on the hot desk by the window. There's a spare in the comms cupboard I think.", requesterId: "u8", status: "in_progress", priority: "p4", category: "hardware", assigneeId: "ag3", createdAt: minsAgo(2 * DAY), firstResponseAt: minsAgo(2 * DAY - 3 * HOUR), resolvedAt: null, timeLogged: 15 },
    { id: "t1006", number: 1006, title: "Outlook keeps asking for password", description: "Outlook pops up a password box every 10 minutes or so. I type it in and it goes away, then comes back.", requesterId: "u6", status: "in_progress", priority: "p3", category: "email", assigneeId: "ag3", createdAt: minsAgo(30 * HOUR), firstResponseAt: minsAgo(28 * HOUR), resolvedAt: null, timeLogged: 40 },
    { id: "t1007", number: 1007, title: "Head office phones down", description: "None of the desk phones at head office have a dial tone. Mobiles are fine.", requesterId: "u9", status: "resolved", priority: "p1", category: "network", assigneeId: "ag1", createdAt: minsAgo(3 * DAY), firstResponseAt: minsAgo(3 * DAY - 6), resolvedAt: minsAgo(3 * DAY - 150), timeLogged: 140 },
    { id: "t1008", number: 1008, title: "VPN won't connect from home", description: "VPN client says 'authentication failed' even though my password works on webmail.", requesterId: "u5", status: "closed", priority: "p3", category: "access", assigneeId: "ag2", createdAt: minsAgo(6 * DAY), firstResponseAt: minsAgo(6 * DAY - 50), resolvedAt: minsAgo(6 * DAY - 5 * HOUR), timeLogged: 35 },
    { id: "t1009", number: 1009, title: "Label printer offline — Despatch", description: "The Zebra label printer on despatch line 2 shows offline. Line 1 is OK.", requesterId: "u7", status: "resolved", priority: "p2", category: "hardware", assigneeId: "ag3", createdAt: minsAgo(1 * DAY + 4 * HOUR), firstResponseAt: minsAgo(1 * DAY + 3 * HOUR + 30), resolvedAt: minsAgo(1 * DAY + 1 * HOUR), timeLogged: 45 },
    { id: "t1010", number: 1010, title: "Teams camera not detected", description: "My webcam isn't showing up in Teams. Got a client call at 3.", requesterId: "u8", status: "new", priority: "p3", category: "email", assigneeId: null, createdAt: minsAgo(20), firstResponseAt: null, resolvedAt: null, timeLogged: 0 },
    { id: "t1011", number: 1011, title: "Install Visio for process mapping", description: "Need Visio to draw up the new goods-in process. Manager has approved.", requesterId: "u9", status: "waiting", priority: "p4", category: "software", assigneeId: "ag2", createdAt: minsAgo(1 * DAY), firstResponseAt: minsAgo(1 * DAY - 2 * HOUR), resolvedAt: null, timeLogged: 5 },
    { id: "t1012", number: 1012, title: "Locked out after password change", description: "Changed my password this morning and now I'm locked out of everything.", requesterId: "u5", status: "closed", priority: "p2", category: "access", assigneeId: "ag1", createdAt: minsAgo(5 * DAY), firstResponseAt: minsAgo(5 * DAY - 4), resolvedAt: minsAgo(5 * DAY - 20), timeLogged: 15 },
    { id: "t1013", number: 1013, title: "Forklift tablet app crashes on login", description: "The tablet on FLT 7 crashes straight after login. Tried restarting it twice.", requesterId: "u1", status: "in_progress", priority: "p2", category: "software", assigneeId: "ag2", createdAt: minsAgo(3 * HOUR), firstResponseAt: minsAgo(2 * HOUR + 40), resolvedAt: null, timeLogged: 30 },
  ];

  // Activity thread. type: "reply" (visible to requester), "note" (internal), "system" (audit trail).
  // authorId is an agent id, or "requester" for the ticket's requester.
  const updates = [
    { id: "up1", ticketId: "t1001", type: "reply", authorId: "ag1", body: "Thanks Gareth — on it. Can you confirm whether the scanners show the NG-WH SSID at all, or no networks?", at: minsAgo(192) },
    { id: "up2", ticketId: "t1001", type: "reply", authorId: "requester", body: "They see NG-WH but won't hold the connection for more than a minute.", at: minsAgo(170) },
    { id: "up3", ticketId: "t1001", type: "note", authorId: "ag1", body: "AP-WH-04 is rebooting every few minutes per the controller log. Suspect the PoE port on the Bay 4 switch. Leon to check the cabinet.", at: minsAgo(120) },
    { id: "up4", ticketId: "t1001", type: "system", authorId: "ag1", body: "Status changed from New to In Progress", at: minsAgo(191) },
    { id: "up5", ticketId: "t1004", type: "reply", authorId: "ag1", body: "Hi Leah — I can set that up. Could you get Callum to approve send-as access by replying here? That's needed for shared mailboxes.", at: minsAgo(4 * HOUR) },
    { id: "up6", ticketId: "t1004", type: "system", authorId: "ag1", body: "Status changed from In Progress to Waiting on User", at: minsAgo(4 * HOUR) },
    { id: "up7", ticketId: "t1006", type: "reply", authorId: "ag3", body: "Hi Hannah, this is usually a stale saved credential. I'll clear it from Credential Manager remotely — are you free at 2?", at: minsAgo(28 * HOUR) },
    { id: "up8", ticketId: "t1006", type: "note", authorId: "ag3", body: "Cleared creds, still prompting. Next: check modern auth registry keys and rebuild the profile if needed.", at: minsAgo(6 * HOUR) },
    { id: "up9", ticketId: "t1007", type: "note", authorId: "ag1", body: "SIP trunk down. Raised P1 with the telephony provider, ref 88213.", at: minsAgo(3 * DAY - 10) },
    { id: "up10", ticketId: "t1007", type: "reply", authorId: "ag1", body: "Provider has restored the trunk and all handsets are registering again. Please let us know if any phone still has no dial tone.", at: minsAgo(3 * DAY - 150) },
    { id: "up11", ticketId: "t1007", type: "system", authorId: "ag1", body: "Status changed from In Progress to Resolved", at: minsAgo(3 * DAY - 150) },
  ];

  const tasks = [
    { id: "k1", ticketId: "t1001", title: "Check controller log for AP-WH-04", done: true, assigneeId: "ag1" },
    { id: "k2", ticketId: "t1001", title: "Inspect PoE port on Bay 4 switch", done: false, assigneeId: "ag2" },
    { id: "k3", ticketId: "t1001", title: "Swap AP if port is fine", done: false, assigneeId: null },
    { id: "k4", ticketId: "t1001", title: "Confirm with Gareth that scanners hold connection", done: false, assigneeId: "ag1" },
    { id: "k5", ticketId: "t1003", title: "Create AD account and mailbox", done: true, assigneeId: "ag2" },
    { id: "k6", ticketId: "t1003", title: "Image laptop and enrol in Intune", done: true, assigneeId: "ag2" },
    { id: "k7", ticketId: "t1003", title: "Grant read-only finance system access", done: false, assigneeId: "ag2" },
    { id: "k8", ticketId: "t1003", title: "Provision desk phone extension", done: false, assigneeId: "ag3" },
    { id: "k9", ticketId: "t1003", title: "Hand over kit and first-login walkthrough", done: false, assigneeId: null },
  ];

  const attachments = [];

  const settings = {
    orgName: "Northgate Logistics",
    deskName: "IT Service Desk",
    currentAgentId: "ag1",
    theme: "system",
    sla: JSON.parse(JSON.stringify(DEFAULT_SLA)),
    nextNumber: 1014,
    historySeeded: true,
  };

  tickets.unshift(...generateHistory(users, agents, 1001));

  return { agents, users, tickets, updates, tasks, attachments, settings };
}

// ---------- Ticket history for the Reports charts ----------

// Small deterministic PRNG so every visitor sees the same shape of history.
function mulberry32(seed) {
  return function () {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const HISTORY_TITLES = {
  hardware: ["Laptop won't power on", "Docking station not detecting monitors", "Keyboard missing keys", "Replace failing laptop battery", "Label printer jamming", "Desk phone handset faulty", "Scanner cradle not charging"],
  software: ["Excel crashing on large workbook", "WMS client update failing", "Adobe Reader won't open PDFs", "Install Power BI Desktop", "Finance system report timing out", "Browser extension blocked"],
  network: ["Slow Wi-Fi in the canteen", "Can't reach shared drive from Avonmouth", "VPN dropping every hour", "Yard camera offline", "Guest Wi-Fi password request"],
  access: ["Password reset", "Account locked out", "Access to HR shared folder", "MFA reset after new phone", "Leaver: disable account", "New starter account setup"],
  email: ["Mailbox full warning", "Calendar delegation for manager", "Teams meeting audio not working", "Distribution list update", "Phishing email reported"],
  other: ["Move desk equipment to new office", "Request for IT induction", "Advice on buying a tablet"],
};

// Generates resolved/closed tickets spread over the last 8 weeks, with a gentle
// improvement in resolution speed over time so the trend charts have a story.
// Ticket numbers count down from firstOpenNumber so they sit before the live tickets.
export function generateHistory(users, agents, firstOpenNumber) {
  if (!users.length || !agents.length) return [];
  const rand = mulberry32(20261203);
  const pick = (arr) => arr[Math.floor(rand() * arr.length)];
  const weighted = (pairs) => {
    let r = rand() * pairs.reduce((s, [, w]) => s + w, 0);
    for (const [v, w] of pairs) if ((r -= w) <= 0) return v;
    return pairs[0][0];
  };

  const now = Date.now();
  const out = [];
  for (let day = 56; day >= 2; day--) {
    const date = new Date(now - day * DAY * 60000);
    const dow = date.getDay();
    const weekend = dow === 0 || dow === 6;
    const count = weekend ? (rand() < 0.4 ? 1 : 0) : 1 + Math.floor(rand() * 3);
    // 0 at eight weeks ago -> 1 at the most recent day: older tickets ran slower.
    const progress = 1 - day / 56;
    for (let i = 0; i < count; i++) {
      const priority = weighted([["p1", 0.6], ["p2", 2], ["p3", 5], ["p4", 2.4]]);
      const category = weighted([["access", 3], ["software", 2.6], ["hardware", 2.2], ["email", 2], ["network", 1.4], ["other", 0.6]]);
      const target = DEFAULT_SLA[priority];
      const created = new Date(date);
      created.setHours(7 + Math.floor(rand() * 10), Math.floor(rand() * 60), 0, 0);
      // Fraction of the SLA target used: mostly inside it, occasionally over, faster in later weeks.
      const speed = 0.95 - progress * 0.3;
      const resolveFrac = rand() < 0.12 - progress * 0.06 ? 1.05 + rand() * 0.8 : 0.08 + rand() * speed;
      const respondFrac = rand() < 0.08 ? 1.1 + rand() * 0.6 : 0.05 + rand() * 0.7;
      let resolvedAt = created.getTime() + target.resolve * resolveFrac * 60000;
      // Only P1/P2 get weekend cover: lower-priority work finishing on a weekend rolls to Monday morning.
      const done = new Date(resolvedAt);
      if ((priority === "p3" || priority === "p4") && (done.getDay() === 0 || done.getDay() === 6)) {
        done.setDate(done.getDate() + (done.getDay() === 6 ? 2 : 1));
        done.setHours(9 + Math.floor(rand() * 3), Math.floor(rand() * 60), 0, 0);
        resolvedAt = done.getTime();
      }
      const firstResponseAt = Math.min(resolvedAt, created.getTime() + target.respond * respondFrac * 60000);
      out.push({
        id: "",
        number: 0,
        title: pick(HISTORY_TITLES[category]),
        description: "",
        requesterId: pick(users).id,
        status: resolvedAt < now - 3 * DAY * 60000 ? "closed" : "resolved",
        priority,
        category,
        assigneeId: weighted(agents.map((a, idx) => [a.id, [1.2, 1, 0.8][idx] ?? 1])),
        createdAt: created.toISOString(),
        firstResponseAt: new Date(firstResponseAt).toISOString(),
        resolvedAt: new Date(Math.min(resolvedAt, now - 60000)).toISOString(),
        timeLogged: Math.min(240, Math.max(5, Math.round((resolveFrac * target.resolve * 0.15) / 5) * 5)),
        history: true,
      });
    }
  }
  out.forEach((t, i) => {
    t.number = firstOpenNumber - out.length + i;
    t.id = `h${t.number}`;
  });
  return out;
}
