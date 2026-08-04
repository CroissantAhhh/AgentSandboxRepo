// An AI agent builds this game incrementally, one feature per commit.

let score = 0;
const scoreEl = document.getElementById('score');
const clickBtn = document.getElementById('click-btn');

clickBtn.addEventListener('click', () => {
  score += 1;
  scoreEl.textContent = `Points: ${score}`;
});
