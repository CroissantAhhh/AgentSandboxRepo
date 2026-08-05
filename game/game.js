// An AI agent builds this game incrementally, one feature per commit.

const SAVE_KEY = 'agent-game-score';
const POWER_KEY = 'agent-game-click-power';
const COST_KEY = 'agent-game-upgrade-cost';
const TOTAL_KEY = 'agent-game-total-earned';
const AUTO_COUNT_KEY = 'agent-game-auto-count';
const AUTO_COST_KEY = 'agent-game-auto-cost';
const MUTED_KEY = 'agent-game-muted';
const CLICKS_KEY = 'agent-game-total-clicks';
const PLAYTIME_KEY = 'agent-game-playtime-seconds';
const LAST_SAVE_KEY = 'agent-game-last-save-timestamp';
const ACHIEVEMENTS_UNLOCKED_KEY = 'agent-game-achievements-unlocked';

let score = Number(localStorage.getItem(SAVE_KEY)) || 0;
let clickPower = Number(localStorage.getItem(POWER_KEY)) || 1;
let upgradeCost = Number(localStorage.getItem(COST_KEY)) || 10;
let totalEarned = Number(localStorage.getItem(TOTAL_KEY)) || 0;
let autoCount = Number(localStorage.getItem(AUTO_COUNT_KEY)) || 0;
let autoCost = Number(localStorage.getItem(AUTO_COST_KEY)) || 25;
let muted = localStorage.getItem(MUTED_KEY) === 'true';
let totalClicks = Number(localStorage.getItem(CLICKS_KEY)) || 0;
let playtimeSeconds = Number(localStorage.getItem(PLAYTIME_KEY)) || 0;
// Timestamp of the last save from a previous session, read once at startup
// (before this session's first save overwrites it) so offline earnings can
// be computed relative to it.
const lastSaveTimestamp = Number(localStorage.getItem(LAST_SAVE_KEY)) || null;

// In-memory only (not persisted): timestamps of recent manual clicks, used
// to compute a rolling clicks-per-second stat.
let clickTimestamps = [];
const CPS_WINDOW_MS = 5000;

const scoreEl = document.getElementById('score');
const powerEl = document.getElementById('power');
const autoEl = document.getElementById('auto');
const clickBtn = document.getElementById('click-btn');
const upgradeBtn = document.getElementById('upgrade-btn');
const autoBtn = document.getElementById('auto-btn');
const muteBtn = document.getElementById('mute-btn');
const achievementsListEl = document.getElementById('achievements-list');
const statClicksEl = document.getElementById('stat-clicks');
const statPlaytimeEl = document.getElementById('stat-playtime');
const statCpsEl = document.getElementById('stat-cps');
const offlineBannerEl = document.getElementById('offline-banner');
const offlineBannerTextEl = document.getElementById('offline-banner-text');
const offlineBannerCloseEl = document.getElementById('offline-banner-close');
const toastContainerEl = document.getElementById('toast-container');

let audioCtx = null;
function playClickSound() {
  if (muted) return;
  try {
    audioCtx = audioCtx || new (window.AudioContext || window.webkitAudioContext)();
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.type = 'sine';
    osc.frequency.value = 720;
    gain.gain.setValueAtTime(0.15, audioCtx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + 0.12);
    osc.connect(gain).connect(audioCtx.destination);
    osc.start();
    osc.stop(audioCtx.currentTime + 0.12);
  } catch (e) {
    // Web Audio unavailable; fail silently.
  }
}

const ACHIEVEMENTS = [
  { id: 'first-click', label: 'First Click', desc: 'Click the button for the first time.', goal: 1 },
  { id: 'fifty-points', label: 'Earn 50 total points', desc: 'Reach 50 total points earned.', goal: 50 },
  { id: 'two-hundred', label: 'Earn 200 total points', desc: 'Reach 200 total points earned.', goal: 200 },
  { id: 'one-thousand', label: 'Earn 1,000 total points', desc: 'Reach 1,000 total points earned.', goal: 1000 },
  { id: 'five-thousand', label: 'Earn 5,000 total points', desc: 'Reach 5,000 total points earned.', goal: 5000 },
];

// Tracks which achievements have already been unlocked (persisted) so we can
// detect newly-crossed thresholds and pop a toast for just those, instead of
// re-notifying for ones unlocked in a previous session.
let unlockedAchievements;
const storedUnlockedAchievements = localStorage.getItem(ACHIEVEMENTS_UNLOCKED_KEY);
if (storedUnlockedAchievements === null) {
  // First time this feature runs: silently seed with any achievements
  // already met so existing progress doesn't trigger a flood of toasts.
  unlockedAchievements = new Set(ACHIEVEMENTS.filter((a) => totalEarned >= a.goal).map((a) => a.id));
  localStorage.setItem(ACHIEVEMENTS_UNLOCKED_KEY, JSON.stringify([...unlockedAchievements]));
} else {
  unlockedAchievements = new Set(JSON.parse(storedUnlockedAchievements));
}

const TOAST_DURATION_MS = 4000;

function showAchievementToast(achievement) {
  const toast = document.createElement('div');
  toast.className = 'achievement-toast';
  const titleEl = document.createElement('div');
  titleEl.className = 'toast-title';
  titleEl.textContent = 'Achievement Unlocked';
  const nameEl = document.createElement('div');
  nameEl.className = 'toast-name';
  nameEl.textContent = achievement.label;
  const descEl = document.createElement('div');
  descEl.className = 'toast-desc';
  descEl.textContent = achievement.desc;
  toast.append(titleEl, nameEl, descEl);
  toastContainerEl.appendChild(toast);
  setTimeout(() => toast.remove(), TOAST_DURATION_MS);
}

// Checks for achievements newly crossed since the last check, marks them
// unlocked, and pops a toast for each.
function checkAchievements() {
  ACHIEVEMENTS.forEach((a) => {
    if (totalEarned >= a.goal && !unlockedAchievements.has(a.id)) {
      unlockedAchievements.add(a.id);
      localStorage.setItem(ACHIEVEMENTS_UNLOCKED_KEY, JSON.stringify([...unlockedAchievements]));
      showAchievementToast(a);
    }
  });
}

function renderAchievements() {
  achievementsListEl.innerHTML = '';
  ACHIEVEMENTS.forEach((a) => {
    const li = document.createElement('li');
    const unlocked = totalEarned >= a.goal;
    li.textContent = unlocked ? `✅ ${a.label}` : `\u{1F512} ${a.label}`;
    li.className = unlocked ? 'unlocked' : '';
    achievementsListEl.appendChild(li);
  });
}

function formatPlaytime(totalSeconds) {
  const h = Math.floor(totalSeconds / 3600);
  const m = Math.floor((totalSeconds % 3600) / 60);
  const s = Math.floor(totalSeconds % 60);
  const parts = [];
  if (h > 0) parts.push(`${h}h`);
  if (h > 0 || m > 0) parts.push(`${m}m`);
  parts.push(`${s}s`);
  return parts.join(' ');
}

// Abbreviates large numbers for display (e.g. 1200 -> "1.2K", 3400000 -> "3.4M").
// Values below 1000 are shown in full so small numbers stay precise.
const ABBREVIATION_UNITS = ['K', 'M', 'B', 'T', 'Q'];
function formatNumber(num) {
  const sign = num < 0 ? '-' : '';
  let n = Math.abs(num);
  if (n < 1000) return `${sign}${Math.floor(n)}`;
  let unitIndex = -1;
  while (n >= 1000 && unitIndex < ABBREVIATION_UNITS.length - 1) {
    n /= 1000;
    unitIndex++;
  }
  return `${sign}${n.toFixed(1)}${ABBREVIATION_UNITS[unitIndex]}`;
}

function getCurrentCps() {
  const now = Date.now();
  clickTimestamps = clickTimestamps.filter((t) => now - t <= CPS_WINDOW_MS);
  return clickTimestamps.length / (CPS_WINDOW_MS / 1000);
}

function renderStats() {
  statClicksEl.textContent = `Lifetime clicks: ${formatNumber(totalClicks)}`;
  statPlaytimeEl.textContent = `Total playtime: ${formatPlaytime(playtimeSeconds)}`;
  statCpsEl.textContent = `Clicks/sec: ${getCurrentCps().toFixed(1)}`;
}

function render() {
  scoreEl.textContent = `Points: ${formatNumber(score)}`;
  powerEl.textContent = `Per click: ${formatNumber(clickPower)}`;
  autoEl.textContent = `Auto clickers: ${formatNumber(autoCount)} (+${formatNumber(autoCount)}/sec)`;
  upgradeBtn.textContent = `Upgrade Click Power (cost: ${formatNumber(upgradeCost)})`;
  upgradeBtn.disabled = score < upgradeCost;
  autoBtn.textContent = `Buy Auto Clicker (cost: ${formatNumber(autoCost)})`;
  autoBtn.disabled = score < autoCost;
  muteBtn.textContent = muted ? '🔇 Muted' : '🔊 Sound';
  checkAchievements();
  renderAchievements();
  renderStats();
}

function save() {
  localStorage.setItem(SAVE_KEY, score);
  localStorage.setItem(POWER_KEY, clickPower);
  localStorage.setItem(COST_KEY, upgradeCost);
  localStorage.setItem(TOTAL_KEY, totalEarned);
  localStorage.setItem(AUTO_COUNT_KEY, autoCount);
  localStorage.setItem(AUTO_COST_KEY, autoCost);
  localStorage.setItem(CLICKS_KEY, totalClicks);
  localStorage.setItem(PLAYTIME_KEY, playtimeSeconds);
  localStorage.setItem(LAST_SAVE_KEY, Date.now());
}

// Offline earnings: award points for auto-clicker production that happened
// while the page was closed, based on the elapsed time since the last save.
const MAX_OFFLINE_SECONDS = 24 * 60 * 60; // cap payout at 24 hours of production
const MIN_OFFLINE_SECONDS = 10; // skip the banner for brief reloads/tab switches

function applyOfflineEarnings() {
  if (!lastSaveTimestamp || autoCount <= 0) return;
  const elapsedSeconds = Math.floor((Date.now() - lastSaveTimestamp) / 1000);
  if (elapsedSeconds < MIN_OFFLINE_SECONDS) return;
  const cappedSeconds = Math.min(elapsedSeconds, MAX_OFFLINE_SECONDS);
  const earned = autoCount * cappedSeconds;
  if (earned <= 0) return;
  score += earned;
  totalEarned += earned;
  offlineBannerTextEl.textContent = `Welcome back! You earned +${formatNumber(earned)} while away.`;
  offlineBannerEl.classList.remove('hidden');
  save();
}

offlineBannerCloseEl.addEventListener('click', () => {
  offlineBannerEl.classList.add('hidden');
});

function spawnFloatingText(amount, isCrit) {
  const el = document.createElement('span');
  el.className = isCrit ? 'float-text crit' : 'float-text';
  el.textContent = isCrit ? `CRIT! +${formatNumber(amount)}` : `+${formatNumber(amount)}`;
  const offsetX = (Math.random() - 0.5) * 40;
  el.style.left = `${clickBtn.offsetLeft + clickBtn.offsetWidth / 2 + offsetX}px`;
  el.style.top = `${clickBtn.offsetTop}px`;
  clickBtn.insertAdjacentElement('afterend', el);
  el.addEventListener('animationend', () => el.remove());
}

const CRIT_CHANCE = 0.1;
const CRIT_MULTIPLIER = 5;

clickBtn.addEventListener('click', () => {
  const isCrit = Math.random() < CRIT_CHANCE;
  const amount = isCrit ? clickPower * CRIT_MULTIPLIER : clickPower;
  score += amount;
  totalEarned += amount;
  totalClicks += 1;
  clickTimestamps.push(Date.now());
  spawnFloatingText(amount, isCrit);
  if (isCrit) {
    clickBtn.classList.add('crit-flash');
    setTimeout(() => clickBtn.classList.remove('crit-flash'), 250);
  }
  playClickSound();
  save();
  render();
});

// Let players who prefer not to click with a mouse trigger the main click
// action with the spacebar. Skip this when focus is on a button/input/link so
// native space-activates-focused-control behavior (e.g. Mute, Upgrade) still
// works as expected instead of being hijacked into clicking clickBtn.
document.addEventListener('keydown', (e) => {
  if (e.code !== 'Space') return;
  const active = document.activeElement;
  const isFormControl = active && ['BUTTON', 'INPUT', 'TEXTAREA', 'A'].includes(active.tagName);
  if (isFormControl) return;
  e.preventDefault();
  clickBtn.click();
});

muteBtn.addEventListener('click', () => {
  muted = !muted;
  localStorage.setItem(MUTED_KEY, muted);
  render();
});

upgradeBtn.addEventListener('click', () => {
  if (score < upgradeCost) return;
  score -= upgradeCost;
  clickPower += 1;
  upgradeCost = Math.floor(upgradeCost * 1.6);
  save();
  render();
});

autoBtn.addEventListener('click', () => {
  if (score < autoCost) return;
  score -= autoCost;
  autoCount += 1;
  autoCost = Math.floor(autoCost * 1.8);
  save();
  render();
});

setInterval(() => {
  playtimeSeconds += 1;
  if (autoCount > 0) {
    score += autoCount;
    totalEarned += autoCount;
  }
  save();
  render();
}, 1000);

applyOfflineEarnings();
render();
