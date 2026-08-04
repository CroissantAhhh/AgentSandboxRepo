# Planner Notes

The planner agent's reasoning for each feature it chose, in order.

- Stats panel (total clicks, playtime, clicks-per-second): the game already tracks points, achievements, and critical hits, but has no way for players to see their own activity metrics. This is a small, self-contained addition (just reads/derives existing state) that adds visible progress feedback and lays groundwork for future features like prestige or leaderboards that would want the same underlying stats.
- Abbreviated number formatting (1.2K, 3.4M, 5.6B): with click-power upgrades, auto-clickers, and crits all compounding, point totals and upgrade costs will soon become long unreadable strings; this is a small, purely presentational change (one formatting utility applied at display sites) that keeps the UI readable as numbers scale, and it's a prerequisite for any future high-cost content like prestige.
- Offline earnings: the game already persists score and has an auto-clicker producing passive income plus a playtime stat, but currently that passive income only accrues while the tab is open, undercutting the point of an "idle" upgrade; this is a small, self-contained addition (store a last-saved timestamp, diff it against auto-clicker rate on load) that rewards players for returning and reinforces the existing idle mechanic without needing any new systems.
