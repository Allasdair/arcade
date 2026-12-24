# Pool v0.1.0: handoff

**Released 2026-12-24 in Arcade 0.23, with Alasdair's approval.** This folder is the master copy; notes below about waiting for approval describe the demo.

8-Ball and 9-Ball seen from above. **Demo only: nothing is merged or released until Alasdair approves it.** Built 2026-12-22/23 from `knowledge/claude/pool-kickoff.md`. Alasdair liked the table and physics of stage 1 ("really good"), so `src/tune.js` and the simulation are unchanged since then.

**Private playable demo:** https://claude.ai/artifact/7Z14TJ89CHbTUthZHbqJrZ (`dist/demo.html`)

## What's in it
- **Classic:** 8-Ball or 9-Ball against Beginner, Casual, Regular, League, Shark or Champion; 1 rack, best of 3 or best of 5; guide lines Off, Standard or Full; more options for table size, pockets, calling every shot, where the cue ball goes after a foul, push out and a shot clock.
- **Campaign:** The Back Room, The Club and The Arena, 15 levels each (table below). **Daily Table:** 728 stored days from 21 December 2026, then mirrored; Wednesday is a trick shot.
- **2-Player** on one phone, and a **practice table** without rules (retake, move balls, saved layouts, cloth speed).
- 10 XP levels, 35 achievements, 29 cosmetics, records, hints (5 a day, +1 per level-up), backup code (`POOL1Z.`), original music (Corner Pocket, Blue Chalk, plus Sweep's Daylight), one-hand mode, large numbers, left-handed, slow motion on the last ball, English plus machine-assisted Spanish, French, German and Brazilian Portuguese.

## Decisions taken while building
- All kickoff defaults were kept: name Pool, id `pool`, 7-foot table on phones, only the 8 is called unless he turns on calling every shot, no Nearby, top-down view.
- A shot is judged and saved the moment it is struck, so closing the game while balls roll can't take a shot back.
- "Ball and pocket" is simplified: with calling on, any of your balls in the called pocket counts.
- A Classic match that has begun and is then replaced counts as a loss.
- Classic's third star needs no hints and guide lines not on Full. A Daily's third star needs no fouls and no hints. XP for a rack is halved after a hint.
- 2-Player players have letter badges. The Arcade's avatars are not used.

## Results
- Opponents, racks won by the stronger one. 8-Ball: Casual over Beginner 137 of 200, Regular over Casual 135 of 200, League over Regular 98 of 150, Shark over League 40 of 61, Champion over Shark 42 of 67. 9-Ball: 113 of 200, 126 of 200, 124 of 200, 97 of 150, 104 of 150. Three 9-Ball steps are below the kickoff's 65%, because one 9-Ball rack holds more luck.
- Pots on 200 standard shots: 34, 49, 65, 77, 88 and 97%, all within 5 points of the targets.
- Every set shot and every trick-shot Daily has a stored solution that is replayed in the tests. Every table to clear was cleared by Champion within its target. Dailies: all were built that way, and a sample is replayed.
- CPU slowed 6 times in Chrome: a full break is worked out in about 30 ms, a frame drawn in 3 to 5 ms. An opponent's shot takes about 2 seconds including lining up.
- **Not tested:** the finished game on a real phone, Firefox, sound by ear, translations by a native reader, opponent strengths and shot targets against real people.

## Files and tests
- `src/`: `tune.js` (every physical value), `physics.js`, `rules.js`, `ai.js`, `tasks.js` (goals), `levels.js` and `daily_data.js` (generated), `daily.js`, `core.js` (save, XP, records, cosmetics, Arcade contract), `i18n_*.js`, `app.html`.
- `python3 build.py` makes `dist/pool/index.html` (Arcade), `dist/standalone.html` and `dist/demo.html`.
- `node tests/run.js` (physics), `node tests/logic.js` (`PART=rules|ai|levels|dailies|core`), `node tests/layout.js` (`PART=screens|sizes|touch|mouse|flow|two|arcade`, `LANGS=de`).
- `tools/build_levels.js` and `tools/build_dailies.js` make the levels and Dailies; `tools/potrate.js` measures the opponents. A change to `tune.js` means running them again and raising `TUNE.version`.

## Bringing it into the Arcade (after approval)
1. `games/pool/` is already on branch `claude/project-thread-dw83vw`. Copy `dist/pool/index.html` to the Arcade's `pool/index.html`.
2. Add Pool to the Arcade's game list with id `pool`, its icon and its What's new, and to the service worker's file list, like the other games.
3. It reads `arcade.v1`, writes only `pool.v1` and `arcade.summary.pool`, opens Settings on `#game-settings`, and needs `../fonts.css`.
4. Run the Arcade's own tests, then release with a What's new in the Arcade and in Pool.

## Campaign
Targets come from a Casual player's typical count plus 10%.

| Level | Name | Kind | Target shots |
|---|---|---|---|
| 1-1 | Straight In | set shots | 5 |
| 1-2 | A Little Angle | set shots | 7 |
| 1-3 | Three to Clear | clear the table | 10 |
| 1-4 | Stop Right There | set shots | 8 |
| 1-5 | First Frame | match | first to 1 v Beginner |
| 1-6 | Follow Through | set shots | 8 |
| 1-7 | Trust Your Eye | clear the table | 7 |
| 1-8 | Pull It Back | set shots | 9 |
| 1-9 | Count Them Down | clear the table | 11 |
| 1-10 | Two for One | set shots | 6 |
| 1-11 | Off the Cushion | set shots | 9 |
| 1-12 | Nine on the Table | match | first to 1 v Beginner |
| 1-13 | Breaking Time | set shots | 7 |
| 1-14 | Gentle Hands | clear the table | 9 |
| 1-15 | King of the Back Room | match | first to 2 v Casual |
| 2-1 | Stop and Go | set shots | 10 |
| 2-2 | Leave It There | set shots | 11 |
| 2-3 | Five to Clear | clear the table | 11 |
| 2-4 | Spin the Rail | set shots | 19 |
| 2-5 | Sharp Nines | match | first to 1 v Regular |
| 2-6 | Bank Clerk | set shots | 14 |
| 2-7 | Tight Spot | clear the table | 13 |
| 2-8 | Domino | set shots | 3 |
| 2-9 | Six in a Row | clear the table | 22 |
| 2-10 | The Long Way Round | set shots | 5 |
| 2-11 | Nothing to Hit | set shots | 7 |
| 2-12 | Club Night | match | first to 1 v Regular |
| 2-13 | Break and Stay | set shots | 11 |
| 2-14 | No Spin Zone | clear the table | 14 |
| 2-15 | Club Champion | match | first to 3 v League |
| 3-1 | From Downtown | set shots | 9 |
| 3-2 | Rush Hour | set shots | 18 |
| 3-3 | Seven to Clear | clear the table | 17 |
| 3-4 | Two Rails Home | set shots | 19 |
| 3-5 | Fast Company | match | first to 1 v League |
| 3-6 | Break It Up | set shots | 15 |
| 3-7 | Flying Blind | clear the table | 15 |
| 3-8 | The Kiss | set shots | 6 |
| 3-9 | Nine in Order | clear the table | 33 |
| 3-10 | Three Shots Left | clear the table | 3 |
| 3-11 | War of Nerves | set shots | 9 |
| 3-12 | Shark Tank | match | first to 1 v Shark |
| 3-13 | Break and Run | clear the table | 35 |
| 3-14 | Sudden Death | clear the table | 4 |
| 3-15 | The Arena Final | match | first to 3 v Champion |
