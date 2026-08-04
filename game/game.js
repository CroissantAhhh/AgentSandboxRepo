// An AI agent builds this game incrementally, one feature per commit.

const SAVE_KEY = 'agent-game-score';
const POWER_KEY = 'agent-game-click-power';
const COST_KEY = 'agent-game-upgrade-cost';

let score = Number(localStorage.getItem(SAVE_KEY)) || 0;
let clickPower = Number(localStorage.getItem(POWER_KEY)) || 1;
let upgradeCost = Number(localStorage.getItem(COST_KEY)) || 10;

const scoreEl = document.getElementById('score');
const powerEl = document.getElementById('power');
const clickBtn = document.getElementById('click-btn');
const upgradeBtn = document.getElementById('upgrade-btn');

function render() {
  scoreEl.textContent = `Points: ${score}`;
  powerEl.textContent = `Per click: ${clickPower}`;
  upgradeBtn.textContent = `Upgrade Click Power (cost: ${upgradeCost})`;
  upgradeBtn.disabled = score < upgradeCost;
}

function save() {
  localStorage.setItem(SAVE_KEY, score);
  localStorage.setItem(POWER_KEY, clickPower);
  localStorage.setItem(COST_KEY, upgradeCost);
}

clickBtn.addEventListener('click', () => {
  score += clickPower;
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
