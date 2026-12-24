# Backgammon v0.1.0: handoff

**Released 2026-12-24 in Arcade 0.23, with Alasdair's approval.** This folder is the master copy; notes below about waiting for approval describe the demo.

Demo only: nothing is merged or released until Alasdair approves it. Built 2026-12-22/23 from `claude/backgammon-kickoff.md` (its proposed defaults accepted) and the Arcade contract, on Chess 0.3.0's shell. Branch `claude/project-thread-mujcfr`.

**Private playable demo:** https://claude.ai/artifact/LDWqcy5bjd2KAE76L3WWZG (`dist/demo.html`). "Save file" in Backup does nothing inside that preview; "Copy code" is the way to back up there.

## For the Arcade import (after approval)
- **Game id:** `backgammon` · **Arcade build:** `dist/backgammon/index.html` · **"‹ Arcade" button:** `#arcadeBtn` · **settings button:** `#settingsBtn`
- **Registry entry:** `{id:'backgammon', name:'Backgammon', desc:'Race home, block the way', path:'backgammon/index.html', prefix:'backgammon.', art:'backgammon'}`. The library card's art still has to be drawn in the Arcade.
- **Page size:** Arcade build 495 KB (target: under 500), standalone 587 KB. Fonts: Inter and JetBrains Mono from `../fonts.css`.
- **Storage:** `backgammon.v1`, and `arcade.summary.backgammon` in Arcade mode. Reads `arcade.v1`, never writes it. Leaves only through `leaveTo(url)`; handles `#game-settings`. No outside requests.
- **Nearby** uses the Arcade's shared code and is guarded, so it only shows inside the Arcade. The Friends screen names only Chess: reword it when this ships.
- **Codes:** `BGF1` share codes, `BGD1` Daily seed.
- **Credits:** Inter and JetBrains Mono (SIL OFL). Everything else is our own: engine, trained networks, positions, art, sound.

## The computer player
- **How it was made:** two small networks (96 hidden units while the sides are in contact, 32 for races) taught themselves by playing against themselves, with `tools/train.c`: a published method (Tesauro's TD-Gammon), our own code. Finished bear-offs use an exact table built on the phone.
- **In the page:** 50 KB of text, first layer rounded to 10 bits. The kickoff said 8 bits, but that picked the same play only 96% of the time (every miss under 0.01 points); 10 bits gives 99.2%.
- **Openings:** its first plays match the usual published choices for all 15 opening rolls.
- **Fairness:** it is only given the board, its roll, the cube and the score. Its small misjudgements come from the position, never from a random source or the dice seed; a test checks both.
- **Speed:** works in slices of about 6 ms; the longest measured here was 17 ms.

### Strengths (single games, no cube, both sides of each opening)
| Pairing | Stronger side wins | Games |
|---|---|---|
| Lantern against Pebble | 64.8% | 2,000 |
| Falcon against Lantern | 68.3% | 2,000 |
| Sage against Falcon | 70.3% | 2,000 |
| Titan (without its deeper look) against Sage | 68.8% | 400 |
| Titan, full | 67.5% | 240 |

The kickoff aimed for 60–65% a step. The steps came out a little wider because the distance from Pebble (weak enough for a first game) to Titan is more than four small steps. The numbers are `noise` in `STRENGTHS`, `src/search.js`. Titan's pairing has fewer games because it takes about 0.3 s a move.

## Rules, scoring and stars
- **Accuracy** = 100 × e^(−average loss ÷ 0.09), where the loss is in points per decision, forced plays left out. Labels: best ≤ 0.005, good ≤ 0.02, inaccuracy ≤ 0.05, mistake ≤ 0.11, then blunder.
- **Par values:** none. Nothing in the game is timed for a star.
- **Classic stars:** win; no assists; accuracy 75% or more. A well-played loss (75%+, no assists) gives a quarter of the win's XP.
- **Doubling cube:** in the demo, off by default. Matches to 3, 5 or 7 with the Crawford rule. No Jacoby rule or beavers.
- No gambling words in any language; a test checks.

## Puzzles and the Daily
- Every position comes from our own self-play. Each candidate play was played out 1,296 times; a play within 0.02 points of the best also counts. A second check with new dice (104 plays, 16 cube decisions) agreed with every stored answer.
- **Classic bank:** 960: 240 in each of the four grades, 160 in each of six themes (Opening, Hit or run, Build, Safe play, Bear-off, Cube).
- **Daily:** three positions a day from its own reserve of 693, so **33 weeks without a repeat, to 8 August 2027** (the kickoff's goal was 52, minimum 26). After that the same weeks come round again. More weeks need more rollouts and page space: about 60 KB of play-outs an hour here, and the page is 5 KB under its target.
- **Campaign:** 74 more positions, in neither bank.

## Campaign (45 levels)
| # | Point | Block | Prime |
|---|---|---|---|
| 1 | Moving Home (puzzles ×3) | Openings (puzzles ×4) | Replies (puzzles ×4) |
| 2 | Hit! (puzzles ×3) | Steady (game, Falcon) | Iron (game, Sage) |
| 3 | Safe Spots (puzzles ×3) | Six in a Row (puzzles ×4) | Timing (puzzles ×4) |
| 4 | Bear Off (drill, Pebble) | Bar Fight (drill, Falcon) | Prime Time (drill, Sage) |
| 5 | Coming In (puzzles ×3) | Anchor (puzzles ×4) | Back Game (puzzles ×3) |
| 6 | First Game (game, Pebble) | Midway (game, Falcon) | Tower (match to 3, Sage) |
| 7 | Quick Start (position game, Lantern) | Doubling (game, Falcon) | Cube Match (match to 3, Sage) |
| 8 | Run for It (drill, Lantern) | Closed Board (drill, Falcon) | Save the Gammon (drill, Sage) |
| 9 | Race or Wait (puzzles ×4) | Blitz (puzzles ×4) | Double or Not (puzzles ×4) |
| 10 | Counting Pips (technique ×4) | Counting Shots (technique ×4) | The Cube (technique ×4) |
| 11 | Ahead (position game, Lantern) | Pressure (position game, Falcon) | Fine Line (position game, Sage) |
| 12 | Last Four (drill, Lantern) | Clear from the Back (drill, Falcon) | Holding On (drill, Sage) |
| 13 | Mixed Bag (puzzles ×5) | Midgame Mix (puzzles ×5) | Master Mix (puzzles ×5) |
| 14 | No Help (game, Lantern) | No Help Match (match to 3, Falcon) | No Help Master (match to 3, Sage) |
| 15 | Point Finale (game, Lantern) | Block Finale (match to 3, Falcon) | Prime Finale (match to 5, Sage) |

Drills and position games, how often good play (Sage) reaches the goal: Bear Off 100%, Quick Start 72%, Run for It 77%, Ahead 89%, Last Four 99%, Bar Fight 75%, Closed Board 98%, Pressure 94%, Clear from the Back 89%, Prime Time 77%, Save the Gammon 76%, Fine Line 64%, Holding On 72% (100 games each, so give or take 5–10). Dice can lose any of these, and a retry gives new dice.

## 2-Player
- Pass-and-play, share codes and Nearby. A share code grows from 53 to about 240 characters over a game.
- **Dice between two phones:** each roll is made from a secret from both players, locked before either is shown, so neither can choose it. Changed, reused or re-rolled secrets are refused.

## Tests
- `node tests/run.js` (`QUICK=1` for a short run, `ONLY=rules|dice|ai|puzzles|modes|codes|core`): about 2,800 checks, 25 s. Includes 10,000 positions against a slow rules check, a million rolls, and the campaign drills.
- `python3 build.py && node tests/layout.js`: 599 checks, 100 s, in Chrome: every screen at 360 and 390 px in five languages, grayscale, whole games by touch, a share-code game between two pages, Android back, the Arcade build.
- `node tools/check_puzzles.js rollout tools/nets.bin 100`: fresh dice for a sample of the bank.
- **Not tested:** a real phone, sound by ear, Nearby between two real phones, native speakers' review of the Spanish, French, German and Portuguese.

## Files
- `src/`: `app.html` (screens, drawing, input, audio), `engine.js` (rules), `dice.js`, `eval.js` + `bearoff.js` + `search.js` (the computer), `codes.js` (share codes, Nearby), `explain.js`, `core.js` (save, modes, unlocks, Arcade contract), `i18n_*.js`; generated: `weights.js`, `puzzles.js`, `levels.js`.
- `tools/`: `train.c`, `rollout.c`, `parity.c` (with `bg.h`), `nets.bin` (the full trained numbers), `pack_weights.js`, `build_puzzles.js`, `build_levels.js`, `calibrate.js`, `check_puzzles.js`. The raw play-outs (`*.jsonl`) are in the project files under `backgammon/wip/`.
- Rebuilding the puzzles changes upcoming Dailies: two dates are pinned in `tests/fixtures/daily_pins.json`.
