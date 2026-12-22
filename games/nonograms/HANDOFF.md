# Nonograms v0.1.0 — handoff

In the Arcade since Arcade 0.22 (2026-12-22); this folder is the master copy. Built 2026-12-22 from the kickoff (`claude/nonograms-kickoff.md`) and the Arcade contract (`claude/arcade-integration.md`), on Sudoku v0.1.0's shell.

**Private playable demo:** https://claude.ai/artifact/Pi4GupH9pvaZVXdLcFDFdR (`dist/demo.html`). "Save file" in Backup does nothing inside that preview; "Copy code" is the way to back up there.

## In the Arcade
- **Game id:** `nonograms` · **Arcade build file:** `dist/nonograms/index.html` · **"‹ Arcade" button:** `#arcadeBtn` · **settings button:** `#settingsBtn`
- **Registry entry:** `{id:'nonograms', name:'Nonograms', desc:'Solve the grid, reveal the picture', path:'nonograms/index.html', prefix:'nonograms.', art:'nonograms'}`.
- **Page size:** Arcade build 308 KB, standalone 399 KB. Fonts: Inter and JetBrains Mono from `../fonts.css`.
- **Leaving and settings:** only through `leaveTo(url)` → `location.replace(url)`; handles `#game-settings`. No service worker, no outside requests.
- **Storage:** `nonograms.v1`, plus `arcade.summary.nonograms` in Arcade mode. Reads `arcade.v1`, never writes it.
- **Licence notice to ship:** `pictures/LICENSE-FluentEmoji.txt` must stay in the repo. Settings → About the pictures credits Microsoft in the game.

## Pictures: where they come from
| Source | Pictures | Licence |
|---|---|---|
| Microsoft Fluent Emoji, flat set (github.com/microsoft/fluentui-emoji) | 370 | MIT, copyright Microsoft Corporation |
| Drawn for this game (39 at 5×5, plus "Masterpiece") | 40 | the Arcade's own MIT |
| Sweep's board shapes | 9 | the Arcade's own MIT |

Each emoji was shrunk to a small grid, checked by eye, and changed by at most 4% of its cells where that was needed to make it solvable without guessing. Every picture carries its source in the `pictures/` files and in `src/pictures.js`. No characters or logos. Kenney's 1-Bit Pack (CC0) is a possible later source; nothing from it is used.

| Size | Pictures | Classic pool: Easy / Normal / Hard / Expert | Daily reserve | Median par, minutes: Easy / Normal / Hard / Expert |
|---|---|---|---|---|
| 5×5 | 39 | 32 / 5 / 0 / 0 | 0 | 2 / 3 / – / – |
| 10×10 | 112 | 20 / 27 / 27 / 10 | 17 | 4.5 / 6 / 10 / 15.5 |
| 15×15 | 89 | 6 / 12 / 14 / 29 | 17 | 7.5 / 11.5 / 17.5 / 24.5 |
| 20×20 | 77 | 3 / 15 / 9 / 29 | 14 | 12 / 17.5 / 27 / 43 |
| 10×15 | 44 | 8 / 4 / 16 / 9 | 4 | 6.5 / 8.5 / 13.5 / 16.5 |
| 15×20 | 51 | 2 / 9 / 7 / 23 | 6 | 11 / 14 / 21 / 31 |

Seven more are shape puzzles in odd sizes (9×9 to 19×19). In all: 316 for Classic, 45 for the campaign, 58 kept for the Daily. When a Classic pool is used up, symmetric patterns are generated on the phone at the same size and difficulty.

## Rules of the game's logic
- **Never a guess:** the solver works one line at a time with three deductions (1 counting, 2 edges, 3 comparing every fit). A picture is accepted only if they solve it completely, which also proves it has one solution.
- **Difficulty:** effort = (counting steps × 1 + edge steps × 2 + comparing steps × 4) ÷ (rows + columns). Easy < 1.3 ≤ Normal < 2 ≤ Hard < 3 ≤ Expert (`GRADE_AT` in `solver.js`). 5×5 stops at Normal.
- **Par time (for people, not the solver):** each solving step is timed as a person would take it: finding the line, reading its clue, thinking (2.5, 6 or 12 s by deduction) and painting; then doubled and rounded up to 30 s. One constant to tune: `PAR` in `solver.js`.
  - Compared with two published guides for people: 10×10 in 5–15 min, 15×15 in 15–45, 20×20 in 30–60. Hard medians are 10, 17.5 and 27 min and Expert 15.5, 24.5 and 43, so they sit in or within a few minutes of those ranges. Easy and Normal at 15×15 and 20×20 are shorter (7.5 to 17.5 min), because those puzzles need far fewer steps.
  - These are estimates. No real player has been timed yet; loosen `PAR.slack` if testers miss the star.

## What's in v0.1.0
- **Classic:** 5×5, 10×10, 10×15, 15×15, 15×20, 20×20 by difficulty. Unsolved pictures first, then patterns.
- **Campaign:** Sketch, Canvas, Mural, 15 levels each. Shapes at 4, 8 and 12, twists at 7 and 14, a technique puzzle at 10, a finale at 15.
- **Daily:** seed `NOND1|YYYY-MM-DD`, Monday 10×10 Easy up to Sunday 20×20 Expert. Its own pictures, one a week per weekday from 21 December 2026; when a weekday runs out (Wednesday first, after 4 weeks; the others after 6 to 14) new patterns and repeats alternate. One scored attempt. The share line never names the picture.
- **Stars:** clear, under par, no assists. A hint or a red mistake is an assist, as in Sudoku.
- **Input:** tap, drag locked to a line with a run counter, long press to cross, pinch zoom with the clues pinned, keyboard. Auto-cross and faded clues can be switched off.
- **Progress:** 10 XP levels, 42 achievements, 39 cosmetics, gallery, records, hints (5 a day, +1 per level-up), backup code.
- **Sound:** original music Still Life and Night Gallery, plus Sweep's Daylight.
- **Languages:** English, and machine-assisted Spanish, French, German, Brazilian Portuguese, picture names included. Level, achievement and cosmetic names stay English.

Defaults taken from the kickoff's open decisions: the name Nonograms, pictures stored as data, a Daily reserve that later mixes in patterns, and a red mistake costing the third star.

## Campaign
| # | Sketch | Canvas | Mural |
|---|---|---|---|
| 1 | Goblet (5×5 easy, par 2) | Cactus (10×15 normal, par 8.5) | Raccoon (15×15 hard, par 17.5) |
| 2 | House (5×5 easy, par 2) | Ice cream (10×15 normal, par 8) | Backpack (15×20 normal, par 13) |
| 3 | Strawberry (10×10 easy, par 5) | Traffic light (10×15 normal, par 10) | Christmas tree (15×20 hard, par 19) |
| 4 | Heart (9×9 normal, par 5, Sweep shape) | Ring (13×13 hard, par 16.5, Sweep shape) | Swiss Cheese (15×15 easy, par 8, Sweep shape) |
| 5 | Palm tree (10×10 easy, par 4) | Mushroom (15×15 normal, par 10.5) | Giraffe (15×20 hard, par 23.5) |
| 6 | Golf flag (10×10 easy, par 4.5) | Fox (15×15 normal, par 11.5) | City (20×20 normal, par 15.5) |
| 7 | Mushroom (10×10 normal, par 5.5, undefined) | Bus (15×15 normal, par 12, undefined) | Tiger (20×20 hard, par 28.5, undefined) |
| 8 | Diamond (9×9 easy, par 4.5, Sweep shape) | Hourglass (13×15 easy, par 8, Sweep shape) | Heart (19×17 normal, par 14, Sweep shape) |
| 9 | Cat (10×10 normal, par 6) | Rhino (15×15 normal, par 11.5) | Bathtub (20×20 hard, par 22.5) |
| 10 | Padlock (10×10 normal, par 4.5, technique: overlap) | Saxophone (15×15 hard, par 15, technique: edge) | Circus tent (15×20 expert, par 24, technique: compare) |
| 11 | Teddy bear (10×10 normal, par 7) | Snail (15×15 hard, par 14) | Flamingo (20×20 expert, par 44.5) |
| 12 | Cross (10×10 easy, par 3, Sweep shape) | Twin Islands (15×13 easy, par 6, Sweep shape) | Ring (19×19 expert, par 44, Sweep shape) |
| 13 | House (10×10 normal, par 7) | Crown (15×15 hard, par 15) | Dragon (20×20 expert, par 51.5) |
| 14 | Ladybird (10×10 normal, par 5.5, undefined) | Umbrella (15×15 hard, par 15, undefined) | Ferris wheel (20×20 expert, par 53.5, undefined) |
| 15 | Whale (10×10 hard, par 9.5) | Dragon (15×15 expert, par 22.5) | Masterpiece (20×20 expert, par 40) |

## Tests
- `node tests/run.js`: 331 checks, about 2 s. Line logic against brute force, every picture and level, patterns, hints, Daily (120 days), campaign, saves, Arcade contract, translations.
- `python3 build.py && node tests/layout.js`: 338 checks, about 30 s, in Chrome. Every screen at 360 and 390 px, five languages, grayscale readability of every style, touch input including zoomed grids, whole puzzles solved by touch in each mode, Android back, the Arcade build. `ONLY=screens|look|input|arcade` runs one part.
- **Not tested:** a real phone, sound by ear, native speakers' review of the translations.

## Files
- `src/`: `app.html` (screens, drawing, input, audio), `engine.js` (rules, strokes, undo, hints, patterns), `solver.js` (deductions, difficulty, par), `core.js` (save, modes, unlocks, Arcade contract), `i18n_*.js`, and the generated `pictures.js` and `levels.js`.
- `pictures/`: the picture sources as text grids, with the Fluent Emoji licence.
- `tools/`: `import_fluent.js` (needs `@iconify-json/fluent-emoji-flat` and `@resvg/resvg-js`), `build_shapes.js`, `campaign.js`, `build_levels.js` then `build_pictures.js`, `fix_picture.js` (makes a new drawing solvable), `preview.js` (a contact sheet of every picture).
- `build.py` → `dist/`.

To add a picture: draw it in a `pictures/` file, run `tools/fix_picture.js` on it, run the two build tools, and add its name to `src/i18n_2_pictures.js`. Rebuilding can change upcoming Dailies, so check the pinned dates in `tests/run.js`.
