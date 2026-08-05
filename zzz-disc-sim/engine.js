function pickMainStat(slot) {
  const pool = MAIN_STAT_POOLS[slot];
  return pool[Math.floor(Math.random() * pool.length)];
}

function shuffle(arr) {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

// Rolls one fully-upgraded (+15) S-rank disc for the given slot.
// Returns { slot, mainStat, substats: { [key]: rollCount } }.
function rollNewDisc(slot) {
  const mainStat = pickMainStat(slot);

  // "Duplicate rule": a substat can't be the same stat as the main stat.
  const eligible = shuffle(Object.keys(SUBSTATS).filter((k) => k !== mainStat));

  const initialCount = Math.random() < INITIAL_FOUR_SUBSTAT_CHANCE ? 4 : 3;
  const substats = {};
  for (const key of eligible.slice(0, initialCount)) substats[key] = 1;
  const unrevealed = eligible.slice(initialCount);

  for (let i = 0; i < UPGRADE_MILESTONES; i++) {
    const active = Object.keys(substats);
    if (active.length < 4) {
      const revealed = unrevealed.splice(Math.floor(Math.random() * unrevealed.length), 1)[0];
      substats[revealed] = 1;
    } else {
      const pick = active[Math.floor(Math.random() * active.length)];
      substats[pick] += 1;
    }
  }

  return { slot, mainStat, substats };
}

function substatValue(key, rollCount) {
  const stat = SUBSTATS[key];
  const total = stat.perRoll * rollCount;
  return stat.type === "percent" ? `${total.toFixed(1)}%` : `${Math.round(total)}`;
}

// target = { slot, mainStat: key|null, substats: [{ key, minRolls }] }
function matches(disc, target) {
  if (target.slot && disc.slot !== target.slot) return false;
  if (target.mainStat && disc.mainStat !== target.mainStat) return false;
  for (const req of target.substats) {
    if ((disc.substats[req.key] || 0) < req.minRolls) return false;
  }
  return true;
}
