# Planner Notes

The planner agent's reasoning for each feature it chose, in order.

- Stats panel (total clicks, playtime, clicks-per-second): the game already tracks points, achievements, and critical hits, but has no way for players to see their own activity metrics. This is a small, self-contained addition (just reads/derives existing state) that adds visible progress feedback and lays groundwork for future features like prestige or leaderboards that would want the same underlying stats.
