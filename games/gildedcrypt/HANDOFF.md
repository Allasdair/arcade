# Gilded Crypt v0.1.0: handoff

**Released 2026-12-24 in Arcade 0.23, with Alasdair's approval.** This folder is the master copy; notes below about waiting for approval describe the demo.

A dungeon maze chase for the Arcade. Demo for Alasdair's review; nothing is in the Arcade repo yet and nothing goes in until he approves.

- **Game id:** `gildedcrypt` · **Arcade build file:** `dist/gildedcrypt/index.html` (about 232 KB) · **"‹ Arcade" button:** `#arcadeBtn` · **settings button:** `#settingsBtn` · `#game-settings` opens settings
- **Save key:** `gildedcrypt.v1` · **summary:** `arcade.summary.gildedcrypt` · backup codes start `GILDEDCRYPT1.` or `GILDEDCRYPT1Z.`
- **Build:** `python3 build.py`. **Tests:** `node tests/run.js` (rules, levels, 120 Dailies; about 3 minutes) and `node tests/layout.js` (Playwright; `ONLY=screens|input|arcade|look|fps` for one part).
- **Layout of the source:** `maze.js` dungeons, `engine.js` rules (never knows about skins), `levels.js` campaign, par and Daily, `core.js` save, XP, unlocks and the Arcade contract, `art.js` drawing, `app.html` screens, `i18n_*.js` translations, `bot.js` test players (not shipped).
- `dist/demo.html` alone has Settings > "Unlock everything", for reviewing. The other two builds don't.

## Changed from the kickoff
- A turn is remembered for 0.5 s (kickoff 0.4) and positions are 1/1,024 of a cell.
- Monster speeds on Hard and Expert are 89% and 94% of the hero's (93% and 98% were too hard for the casual test player).
- Twist levels keep the par time as their third star.
- Silent Step: being caught or running out of steps resets the puzzle, as often as you like; the second star needs a clean run.
- Classic and Daily par = the walk with no monsters × 2.2 to 2.5 (`PAR_K`). Campaign par also has to be 1.25 × the casual player's median.
- Defaults Alasdair hasn't commented on: monster packs change only the look; the Minotaur is each campaign's final boss.

## Campaign, measured with the casual test player (40 to 120 runs a level)
The strong test player clears all 42 real-time levels and all 120 Dailies checked (up to 3 tries). Levels are 1 to 15; 10 is a Silent Step puzzle (answers 14, 16 and 24 steps).

| Level | Crypt (clears, median, par) | Mines | Labyrinth |
|---|---|---|---|
| 1 | 98%, 39 s, 65 s | 90%, 44 s, 55 s | 65%, 52 s, 80 s |
| 2 | 100%, 25 s, 55 s | 93%, 46 s, 110 s | 73%, 47 s, 75 s |
| 3 | 100%, 23 s, 55 s | 65%, 57 s, 75 s | 43%, 76 s, 105 s |
| 4 | 98%, 40 s, 65 s | 78%, 63 s, 80 s | 83%, 48 s, 90 s |
| 5 | 100%, 58 s, 80 s | 95%, 52 s, 90 s | 55%, 55 s, 85 s |
| 6 | 95%, 38 s, 65 s | 83%, 50 s, 80 s | 28%, 89 s, 110 s |
| 7 | 78%, 29 s, 55 s | 65%, 54 s, 95 s | 85%, 35 s, 70 s |
| 8 | 90%, 53 s, 65 s | 63%, 57 s, 85 s | 70%, 48 s, 80 s |
| 9 | 98%, 45 s, 85 s | 73%, 53 s, 95 s | 65%, 41 s, 70 s |
| 10 | Silent Step | Silent Step | Silent Step |
| 11 | 98%, 43 s, 105 s | 83%, 58 s, 100 s | 43%, 63 s, 115 s |
| 12 | 83%, 61 s, 95 s | 83%, 38 s, 65 s | 60%, 54 s, 80 s |
| 13 | 93%, 75 s, 115 s | 88%, 63 s, 115 s | 53%, 73 s, 125 s |
| 14 | 100%, 55 s, 105 s | 73%, 45 s, 70 s | 38%, 51 s, 95 s |
| 15 | 80%, 67 s, 120 s | 57%, 77 s, 115 s | 48%, 78 s, 100 s |

## Not tested
A real phone (touch feel, speed, sound), the music and sounds by ear, the translations by native speakers, and par times against real players. Tune par in `src/levels.js` (`PAR_K`, or rerun `tools/build_levels.js`, which picks new seeds for every level).

## Adding it to the Arcade, once approved
1. Copy this folder to `games/gildedcrypt/` (without `dist/`), and the Arcade build to where the other games' builds live, as `games/nonograms/HANDOFF.md` describes.
2. Add its card, icon and library entry, the What's new notes (base Arcade and this game) and the offline file list. No ghosts in the icon or card art.
3. Run both test files and the Arcade's own checks, then open a pull request.
