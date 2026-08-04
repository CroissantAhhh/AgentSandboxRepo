// An AI agent builds this game incrementally, one feature per commit.

const SAVE_KEY = 'agent-game-score';

let score = Number(localStorage.getItem(SAVE_KEY)) || 0;
const scoreEl = document.getElementById('score');
const clickBtn = document.getElementById('click-btn');

scoreEl.textContent = `Points: ${score}`;

clickBtn.addEventListener('click', () => {
  score += 1;
  scoreEl.textContent = `Points: ${score}`;
  localStorage.setItem(SAVE_KEY, score);
});
