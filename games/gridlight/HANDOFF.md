# Gridlight v0.1.0: handoff

**Released 2026-12-24 in Arcade 0.23, with Alasdair's approval.** This folder is the master copy; notes below about waiting for approval describe the demo.

Built 2026-12-22 from `claude/gridlight-kickoff.md`, on Nonograms' shell. **Demo only: nothing goes into the Arcade until Alasdair approves it.**

**Private playable demo:** https://claude.ai/artifact/WdjWFTV3qRAer87NeYow68 (`dist/demo.html`). The demo hides "Save to file" in Backup, because the preview can't save files; "Copy code" is the way to back up there.

## For the Arcade
- **Game id:** `gridlight` · **Arcade build file:** `dist/gridlight/index.html` · **Arcade button:** `#arcadeBtn` · **settings button:** `#settingsBtn`
- **Registry entry:** `{id:'gridlight', name:'Gridlight', desc:'Every light, fewest presses', path:'gridlight/index.html', prefix:'gridlight.', art:'lights'}`. The other release steps are in the kickoff, "Handoff and release".
- **Page size:** Arcade build 217 KB, standalone 308 KB. Fonts come from `../fonts.css` in the Arcade.
- **Storage:** `gridlight.v1`, plus `arcade.summary.gridlight`. Reads `arcade.v1`, never writes it. No service worker, no outside requests. Leaves with `location.replace`; handles `#game-settings`.
- **Build and test:** `python3 build.py`, `node tests/run.js`, `node tests/layout.js` (`ONLY=screens|look|input|arcade` runs one part). `node tools/build_levels.js` rebuilds the levels and ceilings; that would change the Dailies, so don't run it after release.

## Boards and grades
- Every board is made by pressing cells on a dark board, so it can always be cleared. The fewest presses is exact (elimination plus every null-space combination).
- A grade is the board's fewest presses as a share of a ceiling (the count 95% of random boards stay within): Easy to 35%, Normal to 60%, Hard to 85%, Expert above.
- All 100+ board × pattern × Colour combinations fill all four grades. Only 3×3 X in Colour on Easy is small, with 6 boards; the rest gave 25 or more different boards in the test's 60 tries.

## Par, in presses
Par is the fewest presses plus a quarter of the cells on Easy, or half on the other grades. In Colour the extra is doubled. Tune `PAR` in `src/solver.js`.

How often someone who only uses the light-chasing method makes par (Easy / Normal / Hard / Expert, %):

| Board | Easy | Normal | Hard | Expert |
|---|---|---|---|---|
| 3×3 | 42 | 76 | 99 | 100 |
| 4×4 | 84 | 100 | 100 | 100 |
| 5×5 | 45 | 51 | 76 | 96 |
| 6×6 | 39 | 44 | 70 | 99 |
| 7×7 | 38 | 45 | 68 | 98 |
| 9×9 | 55 | 73 | 91 | 99 |

Averaged over sizes, every grade is above the kickoff's 40% line. **6×6 and 7×7 Easy are just under it on their own (39% and 38%).** These come from a program that chases lights, not from timed players.

## Decisions taken while building
1. In Colour the par allowance is doubled, because a cell can need two presses. Light chasing takes about 20 presses more than the fewest on 5×5, and the allowance is 25.
2. Easy starts at 2 presses wherever the board allows it.
3. Swiss Cheese has smaller, closer holes than in Sweep, to suit a 9×9.
4. Friday's Daily goes through the five shapes in turn, one a week.
5. A hint makes a win "assisted": half XP in Classic, and no Perfect.
6. Colour's red and green carry a dot and a diamond; high contrast uses orange and blue.
7. Campaign, level, cosmetic and achievement names stay English, as in the other games.

## Tests
- `tests/run.js`: 78 checks passed. Patterns are worked out a second way; the fewest presses match brute force on every board up to 4×4 and on random 5×5 boards; 120 Dailies repeat exactly, two of them pinned.
- `tests/layout.js`: screens 618, look 13, input 44 and Arcade 8 checks passed, at 320, 360 and 390 px in five languages, plus desktop.

## Not tested
- A real phone, including the Samsung Galaxy S20 FE.
- Sound, music and vibration by ear and hand.
- The translations, by a native speaker.
- Par with real players.

## Campaign

### Spark

| # | Level | Board | Grade | Rule | Fewest | Par |
|---|---|---|---|---|---|---|
| 1 | First Switch | 3×3 · Plus | Easy | std | 1 | 3 |
| 2 | Two Lamps | 3×3 · Plus | Easy | std | 2 | 4 |
| 3 | Four Corners | 3×3 · Plus | Normal | std | 4 | 9 |
| 4 | Diamond | Diamond · Plus | Hard | shape | 4 | 11 |
| 5 | Porch Lights | 4×4 · Plus | Normal | std | 3 | 11 |
| 6 | Stairwell | 4×4 · Plus | Hard | std | 4 | 12 |
| 7 | Exactly Three | 4×4 · Plus | Normal | exact | 3 | 3 |
| 8 | Heart | Heart · Plus | Easy | shape | 5 | 12 |
| 9 | Full House | 5×5 · Plus | Normal | std | 5 | 18 |
| 10 | Chase the Lights | 5×5 · Plus | Normal | tech | 6 | 19 |
| 11 | Crosswise | 4×4 · X | Normal | std | 3 | 11 |
| 12 | Crossroads | Cross · Plus | Normal | shape | 6 | 23 |
| 13 | X Marks the Spot | 5×5 · X | Normal | std | 5 | 18 |
| 14 | No Take-Backs | 5×5 · Plus | Normal | noundo | 7 | 20 |
| 15 | Blackout | 5×5 · Plus | Expert | final | 15 | 28 |

### Glow

| # | Level | Board | Grade | Rule | Fewest | Par |
|---|---|---|---|---|---|---|
| 1 | Honeycomb | 5×5 · Hex | Easy | std | 3 | 9 |
| 2 | Six Sides | 5×5 · Hex | Normal | std | 5 | 18 |
| 3 | Over the Edge | 4×4 · Wrap | Easy | std | 3 | 7 |
| 4 | Ring | Ring · Hex | Easy | shape | 5 | 12 |
| 5 | Beehive | 6×6 · Hex | Easy | std | 7 | 16 |
| 6 | Round Trip | 5×5 · Wrap | Hard | std | 5 | 18 |
| 7 | Exactly Four | 5×5 · Hex | Easy | exact | 4 | 4 |
| 8 | Hourglass | Hourglass · Plus | Hard | shape | 8 | 24 |
| 9 | Seven Up | 7×7 · Plus | Easy | std | 8 | 20 |
| 10 | The Top Row | 5×5 · Plus | Hard | tech | 9 | 22 |
| 11 | Seamless | 6×6 · Wrap | Hard | std | 9 | 27 |
| 12 | Twin Islands | Twin Islands · Hex | Normal | shape | 9 | 26 |
| 13 | Wide Hive | 7×7 · Hex | Normal | std | 11 | 36 |
| 14 | One Way | 6×6 · Wrap | Hard | noundo | 7 | 25 |
| 15 | Around the World | 7×7 · Wrap | Normal | final | 17 | 42 |

### Blaze

| # | Level | Board | Grade | Rule | Fewest | Par |
|---|---|---|---|---|---|---|
| 1 | Knight Moves | 5×5 · Knight | Easy | std | 3 | 9 |
| 2 | Night Rider | 5×5 · Knight | Normal | std | 6 | 19 |
| 3 | Traffic Lights | 4×4 · Plus · Colour | Normal | std | 5 | 21 |
| 4 | Swiss Cheese | Swiss Cheese · Plus | Easy | shape | 10 | 28 |
| 5 | Red, Green, Off | 5×5 · Plus · Colour | Normal | std | 8 | 33 |
| 6 | Cavalry | 6×6 · Knight | Normal | std | 8 | 26 |
| 7 | Lights Down | 5×5 · Plus | Easy | dark | 3 | 9 |
| 8 | Ring | Ring · Plus | Normal | shape | 11 | 35 |
| 9 | The Big Board | 9×9 · Plus | Normal | std | 13 | 54 |
| 10 | Seven Switches | 7×7 · Plus | Hard | tech | 22 | 47 |
| 11 | Painted Hive | 5×5 · Hex · Colour | Normal | std | 10 | 35 |
| 12 | Heart | Heart · Knight | Normal | shape | 11 | 36 |
| 13 | Stampede | 7×7 · Knight | Normal | std | 11 | 36 |
| 14 | Exactly Five | 6×6 · Knight | Easy | exact | 5 | 5 |
| 15 | Aurora | 7×7 · Plus · Colour | Normal | final | 28 | 77 |
