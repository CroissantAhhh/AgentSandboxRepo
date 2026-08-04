// An AI agent builds this game incrementally, one feature per commit.

const SAVE_KEY = 'agent-game-score';
const POWER_KEY = 'agent-game-click-power';
const COST_KEY = 'agent-game-upgrade-cost';
const TOTAL_KEY = 'agent-game-total-earned';

let score = Number(localStorage.getItem(SAVE_KEY)) || 0;
let clickPower = Number(localStorage.getItem(POWER_KEY)) || 1;
let upgradeCost = Number(localStorage.getItem(COST_KEY)) || 10;
let totalEarned = Number(localStorage.getItem(TOTAL_KEY)) || 0;

const scoreEl = document.getElementById('score');
const powerEl = document.getElementById('power');
const clickBtn = document.getElementById('click-btn');
const upgradeBtn = document.getElementById('upgrade-btn');
const achievementsListEl = document.getElementById('achievements-list');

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
  upgradeBtn.textContent = `Upgrade Click Power (cost: ${upgradeCost})`;
  upgradeBtn.disabled = score < upgradeCost;
  renderAchievements();
}

function save() {
  localStorage.setItem(SAVE_KEY, score);
  localStorage.setItem(POWER_KEY, clickPower);
  localStorage.setItem(COST_KEY, upgradeCost);
  localStorage.setItem(TOTAL_KEY, totalEarned);
}

function spawnFloatingText(amount) {
  const el = document.createElement('span');
  el.className = 'float-text';
  el.textContent = `+${amount}`;
  const offsetX = (Math.random() - 0.5) * 40;
  el.style.left = `${clickBtn.offsetLeft + clickBtn.offsetWidth / 2 + offsetX}px`;
  el.style.top = `${clickBtn.offsetTop}px`;
  clickBtn.insertAdjacentElement('afterend', el);
  el.addEventListener('animationend', () => el.remove());
}

clickBtn.addEventListener('click', () => {
  score += clickPower;
  totalEarned += clickPower;
  spawnFloatingText(clickPower);
  save();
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

render();
