// An AI agent builds this game incrementally, one feature per commit.

const SAVE_KEY = 'agent-game-score';
const POWER_KEY = 'agent-game-click-power';
const COST_KEY = 'agent-game-upgrade-cost';
const TOTAL_KEY = 'agent-game-total-earned';
const AUTO_COUNT_KEY = 'agent-game-auto-count';
const AUTO_COST_KEY = 'agent-game-auto-cost';
const MUTED_KEY = 'agent-game-muted';

let score = Number(localStorage.getItem(SAVE_KEY)) || 0;
let clickPower = Number(localStorage.getItem(POWER_KEY)) || 1;
let upgradeCost = Number(localStorage.getItem(COST_KEY)) || 10;
let totalEarned = Number(localStorage.getItem(TOTAL_KEY)) || 0;
let autoCount = Number(localStorage.getItem(AUTO_COUNT_KEY)) || 0;
let autoCost = Number(localStorage.getItem(AUTO_COST_KEY)) || 25;
let muted = localStorage.getItem(MUTED_KEY) === 'true';

const scoreEl = document.getElementById('score');
const powerEl = document.getElementById('power');
const autoEl = document.getElementById('auto');
const clickBtn = document.getElementById('click-btn');
const upgradeBtn = document.getElementById('upgrade-btn');
const autoBtn = document.getElementById('auto-btn');
const muteBtn = document.getElementById('mute-btn');
const achievementsListEl = document.getElementById('achievements-list');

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
  { id: 'first-click', label: 'First Click', goal: 1 },
  { id: 'fifty-points', label: 'Earn 50 total points', goal: 50 },
  { id: 'two-hundred', label: 'Earn 200 total points', goal: 200 },
  { id: 'one-thousand', label: 'Earn 1,000 total points', goal: 1000 },
  { id: 'five-thousand', label: 'Earn 5,000 total points', goal: 5000 },
];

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

function render() {
  scoreEl.textContent = `Points: ${score}`;
  powerEl.textContent = `Per click: ${clickPower}`;
  autoEl.textContent = `Auto clickers: ${autoCount} (+${autoCount}/sec)`;
  upgradeBtn.textContent = `Upgrade Click Power (cost: ${upgradeCost})`;
  upgradeBtn.disabled = score < upgradeCost;
  autoBtn.textContent = `Buy Auto Clicker (cost: ${autoCost})`;
  autoBtn.disabled = score < autoCost;
  muteBtn.textContent = muted ? '🔇 Muted' : '🔊 Sound';
  renderAchievements();
}

function save() {
  localStorage.setItem(SAVE_KEY, score);
  localStorage.setItem(POWER_KEY, clickPower);
  localStorage.setItem(COST_KEY, upgradeCost);
  localStorage.setItem(TOTAL_KEY, totalEarned);
  localStorage.setItem(AUTO_COUNT_KEY, autoCount);
  localStorage.setItem(AUTO_COST_KEY, autoCost);
}

function spawnFloatingText(amount, isCrit) {
  const el = document.createElement('span');
  el.className = isCrit ? 'float-text crit' : 'float-text';
  el.textContent = isCrit ? `CRIT! +${amount}` : `+${amount}`;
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
  spawnFloatingText(amount, isCrit);
  if (isCrit) {
    clickBtn.classList.add('crit-flash');
    setTimeout(() => clickBtn.classList.remove('crit-flash'), 250);
  }
  playClickSound();
  save();
  render();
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
  if (autoCount <= 0) return;
  score += autoCount;
  totalEarned += autoCount;
  save();
  render();
}, 1000);

render();
