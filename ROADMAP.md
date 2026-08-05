# Roadmap

Planned and completed features for the agent-built game, one item per planning cycle.

- [x] Add a stats panel showing lifetime total clicks, total playtime, and current clicks-per-second
- [x] Add abbreviated number formatting (e.g. 1.2K, 3.4M, 5.6B) for score, stats, and upgrade costs once values grow large
- [x] Add offline earnings: on load, compute elapsed time since the last saved timestamp and award points for that period based on the player's auto-clicker rate, shown as a one-time "Welcome back, you earned +N while away" summary
- [x] Add a toast notification that pops up briefly whenever a new achievement is unlocked, showing its name/description, instead of requiring the player to notice it in the achievements panel
- [x] Add keyboard support so pressing the spacebar triggers a click (same effect as clicking the button), including the floating-text feedback, crit chance, and sound, for players who prefer not to click with a mouse
