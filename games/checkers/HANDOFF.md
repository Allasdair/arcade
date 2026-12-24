# Checkers: handoff (v0.1.0, demo)

**Released 2026-12-24 in Arcade 0.23, with Alasdair's approval.** This folder is the master copy; notes below about waiting for approval describe the demo.

Built 2026-12-22/23 from `claude/checkers-kickoff.md` on the Chess 0.3.0 template. **Not in the Arcade.** It waits for Alasdair's approval. Source: branch `claude/project-thread-qwp0ql` in the arcade repo, `games/checkers/`. No shared Arcade file was changed.

**Private playable demo:** https://claude.ai/artifact/35CCTVdXdApntH84jRwx7E (`dist/demo.html`)

## For the Arcade import
- **Game id** `checkers` · **build file** `dist/checkers/index.html` · back button `#arcadeBtn` · settings button `#settingsBtn`
- **Registry entry:** `{id:'checkers', name:'Checkers', desc:'Jump, crown, win', path:'checkers/index.html', prefix:'checkers.', art:'checkers'}`. The tile art still has to be drawn in the Arcade.
- **Page size:** Arcade build 450 KB, standalone 541 KB (fonts inlined). Puzzle bank 42 KB, translations about 110 KB.
- **Storage:** `checkers.v1`, `checkers.*`, and `arcade.summary.checkers` inside the Arcade. Reads `arcade.v1`, never writes it. Leaves only with `location.replace`; handles `#game-settings`.
- **Nearby:** the button shows only when `ArcadeNet` is present. The Friends screen intro names only Chess, so reword it when this ships.
- **Codes:** `CKF1.` (avatars after the moves, as in Chess). Daily seed `CKD1|date`.
- **Credits:** Inter and JetBrains Mono (SIL OFL). Everything else is our own.

## What's in it
- **Play the computer:** 8 strengths, either side, clocks, takebacks, two-step hints with reasons, draw offers, three-move openings (189 that our engine rates fair), Giveaway.
- **Puzzles:** 1,400, made from our engine's own games and proved against every reply. By difficulty, by theme, or as a streak.
- **Daily:** 1,092 separate puzzles, 156 for each weekday (3 years without a repeat): Mon shot in 2, Tue crowning, Wed shot in 3, Thu trap, Fri endgame, Sat shot in 4, Sun long shot or rescue.
- **Campaign:** Man, King, Master, 15 levels each, 135 stars.
- **2-Player:** pass-and-play, share codes, Nearby (in the Arcade).
- Post-game analysis, 46 achievements, 10 levels, 6 piece sets plus the free Marked set, 4 crowns, 5 boards plus high contrast, 5 languages.

## Rules
American Checkers (8×8): men move and jump forwards, jumps are compulsory and explained when a player tries something else, any jump may be chosen, a man crowned during a jump stops there. Dark moves first. Draws: a position three times, 40 moves each without a jump or a man moved, or agreement.

## Puzzle bank
| | Shot | Crowning | Trap | Endgame | Rescue | Total |
|---|---|---|---|---|---|---|
| Easy | 181 | 56 | 44 | 80 | 57 | 418 |
| Normal | 179 | 147 | 36 | 77 | 13 | 452 |
| Hard | 212 | 36 | 19 | 67 | 0 | 334 |
| Expert | 188 | 1 | 1 | 6 | 0 | 196 |

"Expert", "Hard" and so on are steps we worked out (length, pieces given up, quiet moves, tempting wrong moves), not ratings from real players.

## Strengths (self-play, stronger side's score; a draw is half)
| Pair | Score | Games |
|---|---|---|
| Twig v Pebble | 90% | 24 |
| Lantern v Twig | 74% | 24 |
| Brook v Lantern | 77% | 24 |
| Falcon v Brook | 81% | 24 |
| Tower v Falcon | 69% | 24 |
| Sage v Tower | 85% | 10 |
| Titan v Sage | 100% | 6 |

The aim was 70 to 80% a step. The first and last steps are bigger. Titan is meant to be the hardest our engine can offer, and a weaker Titan would only hide that; weakening or strengthening Sage moves the gap from one side to the other. (Falcon's error setting was raised a touch after its 81% was measured.)

Small samples, so read them as about ±10 points. Tuning: `STRENGTHS` in `src/search.js`, measured with `tools/calibrate.js`.

## Accuracy star (75%)
Win chance W = 100/(1+e^(−score/110)). A move that loses L points of win chance scores 100·e^(−L/3); accuracy is the average. Left out: forced moves, a drawn opening, and moves made when the game was already decided (win chance above 95% or below 5%). The kickoff's formula gave nearly every winner over 90%, which is why the last exclusion and the steeper curve were added. Winners of self-play games reaching 75% (16 wins each): strength 1 25%, strength 2 38%, strengths 3 and 4 together 72%; about 52% overall. This stands in for real people and should be checked against them. Tools: `tools/accuracy.js`, `ACC_K`.

## Pars (moves by the player)
Twice the moves our own engine needs, plus 6 (drills at most 40), so that a person has room. The engine's numbers are in `tools/levels_report.json`. No star depends on time.

| Level | Par | Level | Par | Level | Par |
|---|---|---|---|---|---|
| Man 4 King Hunt | 28 | King 4 Three on Two | 32 | Master 4 Opposition | 34 |
| Man 7 Give It Away | 40 | King 8 Back Row | 20 | Master 7 Give It All Away | 56 |
| Man 8 Numbers | 26 | King 11 Piece Up Again | 72 | Master 8 Corner Pocket | 36 |
| Man 11 A Piece Up | 38 | King 12 Bridge | 30 | Master 11 Small Edge | 88 |
| Man 12 Two Kings Home | 22 | | | Master 12 Long Road | 38 |

## Decisions taken from the kickoff's defaults
All four modes; American rules only (International 10×10 could be added later); jumps always compulsory; Giveaway and three-move openings in the demo; Nearby in the first version. The last campaign level also clears with a draw, because perfect play is a draw.

## Tests
`python3 build.py`, then `node tests/run.js [rules bank1 bank2 bank3 engine play core]` and `node tests/layout.js [screens-en screens-de board flows arcade]`. The parts can run side by side; all together about 4 minutes. Move counts match the published numbers to depth 9 (3,963,680). Every puzzle is proved again, every statement about a solution is checked, and every drill is won within par by the engine.

A test caught a rare error in the 3-piece endgame table (a few wins marked as losses). It is fixed, and the rescue puzzles it affected were replaced.

**Not tested:** a real phone, sound by ear, Nearby between two real phones (a stand-in was used), native review of the translations, real players on pars, strengths and accuracy.

## Files
`src/engine.js` rules · `endgame.js` 3-piece table, built on the device · `search.js` computer player, hints, analysis · `solve.js` puzzle prover · `explain.js` reasons · `puzzles.js`, `openings.js`, `levels.js` generated · `codes.js` share codes · `pieces.js` drawings · `core.js` saves, XP, Daily, campaign · `app.html` screens · `i18n_*.js` texts · `tools/` generators. `build_puzzles.js pack` needs the mined files, which aren't kept; `mine` makes new ones, and then the Daily and campaign puzzles change.
