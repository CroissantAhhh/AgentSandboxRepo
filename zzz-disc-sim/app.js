const slotSelect = document.getElementById("slot-select");
const mainStatSelect = document.getElementById("main-stat-select");
const substatChecklist = document.getElementById("substat-checklist");
const mainStatTrigger = document.getElementById("main-stat-trigger");
const mainStatList = document.getElementById("main-stat-list");

function renderMainStatOptions() {
  const slot = Number(slotSelect.value);
  const pool = MAIN_STAT_POOLS[slot];
  mainStatSelect.innerHTML = "";

  const anyOpt = document.createElement("option");
  anyOpt.value = "";
  anyOpt.textContent = "Any";
  if (pool.length > 1) mainStatSelect.appendChild(anyOpt);

  for (const key of pool) {
    const opt = document.createElement("option");
    opt.value = key;
    opt.textContent = MAIN_STATS[key];
    mainStatSelect.appendChild(opt);
  }

  syncMainStatDropdown();
}

function syncMainStatDropdown() {
  mainStatList.innerHTML = "";
  for (const opt of mainStatSelect.options) {
    const li = document.createElement("li");
    li.textContent = opt.textContent;
    if (opt.value === mainStatSelect.value) li.classList.add("selected");
    li.addEventListener("click", () => {
      mainStatSelect.value = opt.value;
      mainStatList.classList.remove("open");
      syncMainStatDropdown();
    });
    mainStatList.appendChild(li);
  }
  mainStatTrigger.textContent = mainStatSelect.selectedOptions[0]?.textContent || "";
}

mainStatTrigger.addEventListener("click", () => {
  mainStatList.classList.toggle("open");
});

document.addEventListener("click", (e) => {
  if (!document.getElementById("main-stat-dropdown").contains(e.target)) {
    mainStatList.classList.remove("open");
  }
});

function renderSubstatChecklist() {
  substatChecklist.innerHTML = "";
  for (const [key, stat] of Object.entries(SUBSTATS)) {
    const row = document.createElement("label");
    row.className = "substat-row";

    const checkbox = document.createElement("input");
    checkbox.type = "checkbox";
    checkbox.dataset.key = key;
    checkbox.className = "substat-check";

    const name = document.createElement("span");
    name.textContent = stat.label;
    name.className = "substat-name";

    const minRolls = document.createElement("input");
    minRolls.type = "number";
    minRolls.min = "1";
    minRolls.max = "6";
    minRolls.value = "1";
    minRolls.className = "substat-min";
    minRolls.disabled = true;

    checkbox.addEventListener("change", () => {
      minRolls.disabled = !checkbox.checked;
      updateSubstatCount();
    });

    row.append(checkbox, name, document.createTextNode("min rolls:"), minRolls);
    substatChecklist.appendChild(row);
  }
}

function updateSubstatCount() {
  const n = substatChecklist.querySelectorAll(".substat-check:checked").length;
  const countEl = document.getElementById("substat-count");
  countEl.textContent = n > 0 ? `(${n} selected)` : "";
}

function buildSlotWheel(containerId, selectEl) {
  const container = document.getElementById(containerId);
  container.innerHTML = "";
  for (let slot = 1; slot <= 6; slot++) {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = `slot-btn slot-pos-${slot}${Number(selectEl.value) === slot ? " active" : ""}`;
    btn.textContent = slot;
    btn.addEventListener("click", () => {
      selectEl.value = String(slot);
      selectEl.dispatchEvent(new Event("change"));
      container.querySelectorAll(".slot-btn").forEach((b) => b.classList.remove("active"));
      btn.classList.add("active");
    });
    container.appendChild(btn);
  }
  const hub = document.createElement("div");
  hub.className = "slot-hub";
  container.appendChild(hub);
}

function getTarget() {
  const slot = Number(slotSelect.value);
  const mainStat = mainStatSelect.value || null;
  const substats = [];
  for (const row of substatChecklist.querySelectorAll(".substat-row")) {
    const checkbox = row.querySelector(".substat-check");
    if (checkbox.checked) {
      const minInput = row.querySelector(".substat-min");
      substats.push({ key: checkbox.dataset.key, minRolls: Number(minInput.value) });
    }
  }
  return { slot, mainStat, substats };
}

function discCardHTML(disc, extraClass = "") {
  const rows = Object.entries(disc.substats)
    .map(([key, rolls]) => {
      const badge = rolls - 1 > 0 ? ` <span class="roll-count">+${rolls - 1}</span>` : "";
      return `<li><span>${SUBSTATS[key].label}${badge}</span><span class="val">${substatValue(key, rolls)}</span></li>`;
    })
    .join("");
  return `
    <div class="disc-card ${extraClass}">
      <div class="disc-card-top">
        <span class="disc-slot-badge">${disc.slot}</span>
        <span class="disc-rarity-badge">S</span>
        ${extraClass.includes("match") ? '<span class="disc-match-badge">MATCH</span>' : ""}
      </div>
      <div class="disc-icon"></div>
      <ul class="disc-substats">
        <li><span>${MAIN_STATS[disc.mainStat]}</span><span class="val">Main</span></li>
        ${rows}
      </ul>
    </div>`;
}

// --- Simulator tab ---

const rollOnceBtn = document.getElementById("roll-once");
const rollUntilBtn = document.getElementById("roll-until-match");
const simResult = document.getElementById("sim-result");
const simHistory = document.getElementById("sim-history");
const history = [];

rollOnceBtn.addEventListener("click", () => {
  const target = getTarget();
  const disc = rollNewDisc(target.slot);
  const isMatch = matches(disc, target);

  simResult.innerHTML = discCardHTML(disc, isMatch ? "match" : "");
  history.unshift({ disc, isMatch });
  history.length = Math.min(history.length, 10);
  simHistory.innerHTML = history
    .map(({ disc, isMatch }) => discCardHTML(disc, isMatch ? "match compact" : "compact"))
    .join("");
});

const MAX_ATTEMPTS = 2_000_000;

rollUntilBtn.addEventListener("click", () => {
  const target = getTarget();
  let attempts = 0;
  let found = null;

  while (attempts < MAX_ATTEMPTS) {
    attempts++;
    const disc = rollNewDisc(target.slot);
    if (matches(disc, target)) {
      found = disc;
      break;
    }
  }

  if (found) {
    simResult.innerHTML = `<p class="attempt-count">Found a match after <strong>${attempts.toLocaleString()}</strong> discs.</p>${discCardHTML(found, "match")}`;
  } else {
    simResult.innerHTML = `<p class="attempt-count">No match in ${MAX_ATTEMPTS.toLocaleString()} simulated discs — this target is extremely rare. Check the Statistics tab for a probability estimate.</p>`;
  }
});

// --- Bulk Roll tab ---

const bulkSlotSelect = document.getElementById("bulk-slot-select");
const bulkCountInput = document.getElementById("bulk-count");
const bulkRollBtn = document.getElementById("bulk-roll");
const bulkSummary = document.getElementById("bulk-summary");
const bulkResult = document.getElementById("bulk-result");

function bulkSlotMode() {
  return document.querySelector('input[name="bulk-slot-mode"]:checked').value;
}

const bulkWheelPanel = document.getElementById("bulk-wheel-panel");

function syncBulkWheelState() {
  const specific = bulkSlotMode() === "specific";
  bulkSlotSelect.disabled = !specific;
  bulkWheelPanel.classList.toggle("disabled", !specific);
}

syncBulkWheelState();
for (const radio of document.querySelectorAll('input[name="bulk-slot-mode"]')) {
  radio.addEventListener("change", syncBulkWheelState);
}

bulkRollBtn.addEventListener("click", () => {
  const target = getTarget();
  const count = Math.max(1, Math.min(200, Number(bulkCountInput.value) || 1));
  const specificSlot = Number(bulkSlotSelect.value);
  const mode = bulkSlotMode();

  const discs = [];
  const perSlot = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0, 6: 0 };
  let matchCount = 0;

  for (let i = 0; i < count; i++) {
    const slot = mode === "specific" ? specificSlot : 1 + Math.floor(Math.random() * 6);
    const disc = rollNewDisc(slot);
    perSlot[slot]++;
    const isMatch = matches(disc, target);
    if (isMatch) matchCount++;
    discs.push({ disc, isMatch });
  }

  const slotBreakdown = Object.entries(perSlot)
    .filter(([, n]) => n > 0)
    .map(([slot, n]) => `slot ${slot}: ${n}`)
    .join(", ");
  bulkSummary.innerHTML = `<p>Rolled ${count} discs (${slotBreakdown}) — <strong>${matchCount}</strong> matched your Target.</p>`;

  bulkResult.innerHTML = discs
    .map(({ disc, isMatch }) => discCardHTML(disc, isMatch ? "match compact" : "compact"))
    .join("");
});

// --- Statistics tab ---

const calculateBtn = document.getElementById("calculate-stats");
const statsResult = document.getElementById("stats-result");
const TRIALS = 200_000;

calculateBtn.addEventListener("click", () => {
  const target = getTarget();
  const randomSlot = document.querySelector('input[name="stats-slot-mode"]:checked').value === "random";
  let hits = 0;
  for (let i = 0; i < TRIALS; i++) {
    const slot = randomSlot ? 1 + Math.floor(Math.random() * 6) : target.slot;
    if (matches(rollNewDisc(slot), target)) hits++;
  }

  const p = hits / TRIALS;
  if (hits === 0) {
    statsResult.innerHTML = `<p>0 matches in ${TRIALS.toLocaleString()} simulated discs — probability is below roughly ${(100 / TRIALS).toFixed(4)}%. Too rare to estimate precisely; try loosening the criteria.</p>`;
    return;
  }

  const discsFor = (confidence) => Math.ceil(Math.log(1 - confidence) / Math.log(1 - p));

  statsResult.innerHTML = `
    <ul class="stats-list">
      <li>Chance per disc: <strong>${(p * 100).toFixed(4)}%</strong> (1 in ${Math.round(1 / p).toLocaleString()})</li>
      <li>Expected discs needed: <strong>${Math.round(1 / p).toLocaleString()}</strong></li>
      <li>Discs needed for 50% confidence: ${discsFor(0.5).toLocaleString()}</li>
      <li>Discs needed for 90% confidence: ${discsFor(0.9).toLocaleString()}</li>
      <li>Discs needed for 99% confidence: ${discsFor(0.99).toLocaleString()}</li>
    </ul>
    <p class="fine-print">Based on ${TRIALS.toLocaleString()} simulated discs (${hits.toLocaleString()} matched).</p>`;
});

// --- Tabs ---

for (const btn of document.querySelectorAll(".tab-btn")) {
  btn.addEventListener("click", () => {
    document.querySelectorAll(".tab-btn").forEach((b) => b.classList.remove("active"));
    document.querySelectorAll(".tab-panel").forEach((p) => p.classList.remove("active"));
    btn.classList.add("active");
    document.getElementById(btn.dataset.tab).classList.add("active");
  });
}

// --- Init ---

slotSelect.addEventListener("change", renderMainStatOptions);
renderMainStatOptions();
renderSubstatChecklist();
buildSlotWheel("target-slot-wheel", slotSelect);
buildSlotWheel("bulk-slot-wheel", bulkSlotSelect);
