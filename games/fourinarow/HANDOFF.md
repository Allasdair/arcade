# Four in a Row v0.1.0: handoff

**Released 2026-12-24 in Arcade 0.23, with Alasdair's approval.** This folder is the master copy; notes below about waiting for approval describe the demo.

A private demo, not in the Arcade: nothing is merged or released until Alasdair approves it. Built 2026-12-22 and 23 from `claude/fourinarow-kickoff.md` on Chess's shell, on branch `claude/project-thread-55kdsz` (`games/fourinarow/`).

**Private playable demo:** https://claude.ai/artifact/PDBQnzQEcmvWacpiKpj6PZ (`dist/demo.html`). "Save file" in Backup does nothing inside that preview; "Copy code" works. Nearby needs the Arcade, so the demo doesn't show it.

## Bringing it into the Arcade
Follow section 13 of the kickoff.
- **Game id:** `fourinarow` · **Arcade build file:** `dist/fourinarow/index.html` · **buttons:** `#arcadeBtn`, `#settingsBtn`
- **Registry entry:** `{id:'fourinarow', name:'Four in a Row', desc:'Drop four, block theirs', path:'fourinarow/index.html', prefix:'fourinarow.', art:'fourinarow', nearby:true}`
- **Avatar:** Token (four small discs on a diagonal), added at the end of `web/avatars.js`, never in between.
- **Page size:** Arcade build 575 KB (the kickoff aimed for under 550; the extra is Titan's stored replies), standalone 667 KB.
- **Leaving and settings:** only through `leaveTo(url)` and `location.replace(url)`; handles `#game-settings`. No service worker, no outside requests.
- **Storage:** `fourinarow.v1`, plus `arcade.summary.fourinarow` in Arcade mode. Reads `arcade.v1`, never writes it.
- **Nearby** uses the Arcade's `ArcadeNet`, like Chess. The Friends screen's intro names only Chess, so reword it.
- **Names to keep out:** the brand names of the commercial game appear nowhere; `tests/run.js` checks every file. The grid is slate with coral and cream discs, not blue with red and yellow.

## The computer
- **Our own solver** (`src/solver.js`): exact on Small and Standard from any position. Few-disc positions are too slow to solve live, so `src/book.js` (169 KB) holds the result of all 613,297 Standard positions with up to 8 discs, or exactly 10, where nobody can win at once. Made by `tools/build_book.c` (roughly two hours on 4 cores), packed by `tools/pack_book.js` as sums instead of a list, so no position is stored.
- **Checked:** the 8-disc totals match the published ones exactly (44,473 won, 6,449 drawn, 16,635 lost), first moves too (middle wins, its neighbours draw, the other four lose), and a sample was solved again without the table.
- **Titan (8)** never gave away a win or a draw in 879 test games against strengths 1 to 7. Early versions did, twice in 490 games, when a position took longer to solve than its 12 second limit. So its replies up to 11 discs are now stored too (`src/replies.js`, 29 KB, made by `tools/build_replies.c` and `tools/pack_replies.js`), and it thinks ahead during your turn. After a time-out on a very slow device it would play from an ordinary search and could in theory slip. On Wide it plays as well as it can see in 2 seconds.
- **Strengths** (`STRENGTHS` in `src/search.js`): 1 to 3 look only at the current drop, 4 to 7 search 4, 6, 8 and 12 discs ahead with some noise. Share of points the stronger one won against the one below, equal starts:

| Pairing | Standard (going first / second) | Small | Wide |
|---|---|---|---|
| 2 v 1 | 69% (73 / 65) | 69% | 88% |
| 3 v 2 | 78% (84 / 72) | 72% | 74% |
| 4 v 3 | 71% (80 / 62) | 66% | 60% |
| 5 v 4 | 68% (66 / 69) | 64% | 63% |
| 6 v 5 | 69% (65 / 73) | 65% | 83% |
| 7 v 6 | 73% (64 / 83) | 80% | not measured |
| 8 v 7 | 93% (93 / 92) | 75% (100 / 50) | not measured |

  200 games a row on Standard (72 for 8 v 7), 100 on Small (60 for 8 v 7), 40 on Wide. The aim was 70 to 80%. The step to Titan on Standard is bigger, because it never makes a mistake, and a few of the Small and Wide steps are smaller.

  Measured by self-play only, never against people. To measure again: `node tools/calibrate.js 200 1 8 seed standard`.
- **Accuracy:** after a game every column at every turn is solved (on Wide: searched 9 discs deep). A choice is real when the columns don't all lead to the same result. Accuracy = real choices that kept your best result ÷ all your real choices, 100% if there were none. The third star needs 75%.
- **Speed:** in Chrome slowed 3 times to imitate a phone, Titan's slowest reply in 12 games was 1.6 s, typically 0.4 s. Without time to think ahead, on a desktop core, about 1 game in 200 has a move over 2.5 s (longest seen 5.9 s). The after-game analysis takes 2 to 9 s on a desktop core and longer on a phone; it runs in the background and resumes.

## Puzzles
All found and proved by our own solver (`tools/build_puzzles.js`), no outside sets. Classic: 1450 (316 / 346 / 507 / 281 Easy / Normal / Hard / Expert). By theme: Win in 1 80, Win in 2 190, Win in 3 200, Win in 4 200, Win in 5 170, Win in 6 150, Win in 7 120, Win in 8 90, Block 160, Rescue 90.

Daily (seed `FWD1`, its own puzzles, one a week per weekday from 21 December 2026, then reshuffled): Monday Win in 2 (156), Tuesday Block (156), Wednesday Win in 3 (156), Thursday Win in 4 (156), Friday Rescue (156), Saturday Win in 5 or 6 (156), Sunday Win in 7 or 8 (156).

Every sentence of the "why" explanations is a fact read from the position; the tests check each one again with a second, simpler reading of the rules.

## Campaign
Par is in discs of yours, not time: the fastest possible win × 1.5, rounded up, + 2, and never more than the discs you have left. So it is set for people, and no level asks for the solver's best.

| # | Row | Column | Diagonal |
|---|---|---|---|
| 1 | Four Across (puzzles) | Two Ways (puzzles) | Long Plan (puzzles) |
| 2 | Block It (puzzles) | Steady (game v Brook) | Iron (game v Tower) |
| 3 | Going Up (puzzles) | Win in Three (puzzles) | Only Move (puzzles) |
| 4 | Open Three (drill, wins in 2, par 5) | Stacked (drill, wins in 4, par 8) | Odd Row (drill, wins in 6, par 9) |
| 5 | Win in Two (puzzles) | Do Not Feed (puzzles) | Win in Six (puzzles) |
| 6 | First Game (game v Pebble) | Midway (game v Falcon) | High Tower (game v Tower) |
| 7 | Small Grid (game v Twig, small) | Wide Grid (game v Brook, wide) | Their Opening (game v Falcon, they start) |
| 8 | Middle Ground (drill, wins in 3, par 7) | Seven Trap (drill, wins in 4, par 8) | Even Row (drill, wins in 5, par 8) |
| 9 | Diagonals (puzzles) | Win in Four (puzzles) | Rescue (puzzles) |
| 10 | The Double Threat (technique) | The Poisoned Space (technique) | Odd and Even Rows (technique) |
| 11 | Ahead (position v Twig, wins in 4, par 8) | Ahead Again (position v Falcon, wins in 6, par 11) | Ahead at Last (position v Sage, wins in 8, par 13) |
| 12 | Full Columns (drill, wins in 4, par 7) | Tempo (drill, wins in 5, par 9) | Zugzwang (drill, wins in 7, par 11) |
| 13 | Sharp Eyes (puzzles) | Tactics Mix (puzzles) | Master Mix (puzzles) |
| 14 | No Help (game v Lantern, no assists) | They Start (game v Brook, they start, no assists) | Wide and Alone (game v Tower, wide, no assists) |
| 15 | Row Finale (game v Lantern) | Column Finale (game v Falcon) | Diagonal Finale (position v Titan, wins in 6, par 11) |

"Odd Row" (Diagonal 4) starts from a position with a little less room than the kickoff asked for (at least 3 discs more than the fastest win), because longer ones were rare.

## What's in v0.1.0
Classic against 8 strengths on Small 6×5, Standard 7×6 and Wide 8×7; puzzles by difficulty, theme or streak; 45 campaign levels; the Daily; 2-Player by pass-and-play, share codes (`FWF1.`) and Nearby; hints with reasons; analysis with the disc that decided the game; 10 XP levels, 46 achievements, 32 cosmetics; backup codes; original music and sounds; five languages (machine-assisted; names of levels, strengths, achievements and cosmetics stay English).

Defaults taken from the kickoff's open decisions: the name Four in a Row, three grids, the stored table for perfect play, Nearby in the first version.

## Tests
- `node tests/run.js`: 231 checks, about 2 minutes, in parallel. Rules against a second plain reading, solver against brute force, the table, every puzzle proved again, every explanation sentence, all levels, 120 Dailies, Titan, saves, codes, Arcade contract, translations, brand names. `ONLY=rules|solver|bank0|bank1|bank2|play|core` runs one part.
- `python3 build.py && node tests/layout.js`: 537 checks, about 30 s, in Chrome. Every screen at 360 and 390 px, five languages, landscape, grayscale contrast of every disc set, touch, keyboard, whole games, share codes between two players, Android back, the Arcade build, Nearby between two browsers with bad messages. `ONLY=screens|look|play|modes|arcade|nearby` runs one part.
- **Not tested:** a real phone, sound by ear, native speakers' review of the translations, Nearby over real Wi-Fi (tested with a stand-in for the Arcade's network code), the strengths against real players.

## Files
- `src/`: `app.html` (screens, drawing, input, audio), `engine.js` (rules), `solver.js`, `search.js` (strengths, hints, analysis), `explain.js`, `codes.js`, `core.js` (save, modes, unlocks, Arcade contract), `i18n_*.js`, and the generated `book.js`, `replies.js`, `puzzles.js`, `levels.js`.
- `tools/`: `build_book.c`, `pack_book.js`, `build_replies.c`, `pack_replies.js`, `build_puzzles.js`, `build_levels.js`, `calibrate.js`.
- `build.py` makes `dist/`. Rebuilding the puzzles changes upcoming Dailies; `tests/daily-pins.json` pins the first week.
