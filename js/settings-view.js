import { getState, update, resetDemoData, addAgent, removeAgent } from "./store.js";
import { icon, esc, avatar, toast } from "./components.js";
import { PRIORITIES, DEFAULT_SLA } from "./data.js";

export const meta = { title: "Settings" };

function hours(mins) {
  return Math.round((mins / 60) * 100) / 100;
}

export function render(container) {
  const { settings, agents } = getState();

  container.innerHTML = `
    <div style="max-width:720px">
    <div class="section-title" style="margin-top:0">Service desk</div>
    <div class="card">
      <div class="field">
        <label>Organisation</label>
        <input type="text" id="settings-org" value="${esc(settings.orgName)}" />
      </div>
      <div class="field">
        <label>Desk name</label>
        <input type="text" id="settings-desk" value="${esc(settings.deskName)}" />
      </div>
      <div class="field" style="margin-bottom:0">
        <label>You are signed in as</label>
        <select id="settings-me">${agents.map((a) => `<option value="${a.id}" ${a.id === settings.currentAgentId ? "selected" : ""}>${esc(a.name)}</option>`).join("")}</select>
      </div>
    </div>

    <div class="section-title">Support team</div>
    <div class="card">
      <div id="crew-list">
        ${agents
          .map(
            (a) => `
          <div class="crew-row" data-agent-id="${a.id}">
            <span style="display:flex;align-items:center;gap:10px">${avatar(a.name, a.id, "sm")}<span class="crew-row-name">${esc(a.name)}${a.id === settings.currentAgentId ? " <span class='chip chip-blue'>You</span>" : ""}</span></span>
            ${agents.length > 1 ? `<button class="task-delete" data-remove-agent aria-label="Remove ${esc(a.name)}">${icon("close")}</button>` : ""}
          </div>`
          )
          .join("")}
      </div>
      <div class="add-crew-row">
        <input type="text" id="new-agent-name" placeholder="Add a technician's name" />
        <button class="btn btn-tonal btn-sm" id="add-agent" aria-label="Add technician">${icon("add")}</button>
      </div>
    </div>

    <div class="section-title">SLA targets</div>
    <div class="card">
      <p class="settings-hint">Hours from when a ticket is logged. Clocks run 24/7 — there's no business-hours calendar in this prototype.</p>
      <div class="sla-table">
        <div class="sla-table-head"><span>Priority</span><span>First response (h)</span><span>Resolve (h)</span></div>
        ${PRIORITIES.map(
          (p) => `
          <div class="sla-table-row">
            <span><span class="chip chip-${p.tone}">${p.short}</span> ${p.label.split("· ")[1]}</span>
            <input type="number" min="0.25" step="0.25" data-sla="${p.id}" data-kind="respond" value="${hours(settings.sla[p.id].respond)}" aria-label="${p.short} first response hours" />
            <input type="number" min="0.25" step="0.25" data-sla="${p.id}" data-kind="resolve" value="${hours(settings.sla[p.id].resolve)}" aria-label="${p.short} resolve hours" />
          </div>`
        ).join("")}
      </div>
      <button class="btn btn-text btn-sm" id="sla-defaults" style="margin-top:8px">${icon("restart_alt")} Restore default targets</button>
    </div>

    <div class="section-title">Appearance</div>
    <div class="card">
      <div class="segmented">
        <button data-theme="system" class="${settings.theme === "system" ? "active" : ""}">System</button>
        <button data-theme="light" class="${settings.theme === "light" ? "active" : ""}">Light</button>
        <button data-theme="dark" class="${settings.theme === "dark" ? "active" : ""}">Dark</button>
      </div>
    </div>

    <div class="section-title">Data</div>
    <div class="card">
      <p class="settings-hint">Everything is stored in this browser only. Resetting brings back the demo tickets with fresh timestamps.</p>
      <button class="btn btn-outlined btn-danger btn-block" id="reset-demo">${icon("restart_alt")} Reset demo data</button>
    </div>
    </div>
  `;

  const org = container.querySelector("#settings-org");
  const desk = container.querySelector("#settings-desk");
  const saveProfile = () => {
    const o = org.value.trim();
    const d = desk.value.trim();
    if (o === getState().settings.orgName && d === getState().settings.deskName) return;
    update((s) => {
      s.settings.orgName = o || s.settings.orgName;
      s.settings.deskName = d || s.settings.deskName;
    });
    toast("Saved");
  };
  [org, desk].forEach((el) => el.addEventListener("blur", saveProfile));

  container.querySelector("#settings-me").addEventListener("change", (e) => {
    update((s) => (s.settings.currentAgentId = e.target.value));
  });

  container.querySelectorAll("[data-remove-agent]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const id = btn.closest("[data-agent-id]").dataset.agentId;
      const name = getState().agents.find((a) => a.id === id)?.name;
      if (confirm(`Remove ${name}? Their tickets will go back to the unassigned queue.`)) removeAgent(id);
    });
  });

  const agentInput = container.querySelector("#new-agent-name");
  const addIt = () => {
    const name = agentInput.value.trim();
    if (!name) return toast("Enter a name first.");
    addAgent(name);
  };
  container.querySelector("#add-agent").addEventListener("click", addIt);
  agentInput.addEventListener("keydown", (e) => e.key === "Enter" && addIt());

  container.querySelectorAll("[data-sla]").forEach((input) => {
    input.addEventListener("change", () => {
      const h = Number(input.value);
      if (!(h > 0)) return toast("Enter a number of hours above zero.");
      update((s) => (s.settings.sla[input.dataset.sla][input.dataset.kind] = Math.round(h * 60)));
      toast("SLA target updated");
    });
  });

  container.querySelector("#sla-defaults").addEventListener("click", () => {
    update((s) => (s.settings.sla = JSON.parse(JSON.stringify(DEFAULT_SLA))));
    toast("Default SLA targets restored");
  });

  container.querySelectorAll("[data-theme]").forEach((btn) => {
    btn.addEventListener("click", () => update((s) => (s.settings.theme = btn.dataset.theme)));
  });

  container.querySelector("#reset-demo").addEventListener("click", () => {
    if (confirm("Reset all data back to the original demo content? This can't be undone.")) {
      resetDemoData();
      toast("Demo data reset");
    }
  });
}
