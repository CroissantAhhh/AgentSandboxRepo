// Drive disc stat tables, sourced from community wikis/guides as of mid-2026.
// Not officially confirmed by HoYoverse — selection weights in particular are
// assumed uniform (no evidence found of Genshin-style CRIT weighting). Values
// are S-rank (fully upgraded, +15). Edit freely if you find more accurate numbers.

const SUBSTATS = {
  hp: { label: "HP", type: "flat", perRoll: 112 },
  hpPct: { label: "HP%", type: "percent", perRoll: 3.0 },
  atk: { label: "ATK", type: "flat", perRoll: 19 },
  atkPct: { label: "ATK%", type: "percent", perRoll: 3.0 },
  def: { label: "DEF", type: "flat", perRoll: 15 },
  defPct: { label: "DEF%", type: "percent", perRoll: 4.8 },
  pen: { label: "PEN", type: "flat", perRoll: 9 },
  critRate: { label: "CRIT Rate", type: "percent", perRoll: 2.4 },
  critDmg: { label: "CRIT DMG", type: "percent", perRoll: 4.8 },
  anomProf: { label: "Anomaly Proficiency", type: "flat", perRoll: 9 },
};

// Main stat labels — separate from SUBSTATS because a few (anomMastery,
// penRatio, dmgBonus, impact, energyRegen) only ever appear as main stats,
// and main stat value doesn't roll/vary — it's fixed by level, so we only
// need identity here, not a perRoll value.
const MAIN_STATS = {
  ...Object.fromEntries(Object.entries(SUBSTATS).map(([k, v]) => [k, v.label])),
  anomMastery: "Anomaly Mastery",
  penRatio: "PEN Ratio",
  dmgBonus: "DMG Bonus",
  impact: "Impact",
  energyRegen: "Energy Regen",
};

const MAIN_STAT_POOLS = {
  1: ["hp"],
  2: ["atk"],
  3: ["def"],
  4: ["hpPct", "atkPct", "defPct", "critRate", "critDmg", "anomMastery"],
  5: ["hpPct", "atkPct", "defPct", "penRatio", "dmgBonus"],
  6: ["hpPct", "atkPct", "defPct", "impact", "anomMastery", "energyRegen"],
};

const INITIAL_FOUR_SUBSTAT_CHANCE = 0.2; // assumption: 80% start with 3, 20% with 4
const UPGRADE_MILESTONES = 5; // levels +3, +6, +9, +12, +15
