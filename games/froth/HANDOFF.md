# Froth v0.1.0: handoff

**Released 2026-12-24 in Arcade 0.23, with Alasdair's approval.** This folder is the master copy; notes below about waiting for approval describe the demo.

A calm bubble shooter in a soda fountain. **Demo only: nothing is merged or released until Alasdair approves it.** Built 2026-12-22/23 from `knowledge/claude/froth-kickoff.md`, on Quintessence's shell.

**Private playable demo:** https://claude.ai/artifact/KiVwdqotXqKBpVVF3khqpN (`dist/demo.html`). "Save file" in Backup does nothing inside that preview; "Copy code" is the way to back up there.

## What's in it
- **Classic:** endless; Easy, Normal and Hard; score modifiers; a Relaxed switch.
- **Campaign:** The Counter, The Parlour and The Works, 15 levels each, with a trick-shot level at 10 and a finale at 15.
- **Daily Pour:** 728 stored dates from 21 December 2026, each with a stored winning solution, then the list repeats on the same weekdays.
- 10 XP levels, 28 achievements, 25 cosmetics, records, hints (5 a day, +1 per level-up), backup code, original music and sounds, high contrast, left-handed, English plus machine-assisted Spanish, French, German and Brazilian Portuguese.

## Decisions taken while building
- All six open decisions in the kickoff took the proposed default (name, soda fountain, drag on the board, generous shot limit, no boosters, unlimited swap).
- **Shot limit** is never closer than two shots above the person bot's typical count, so some levels are easier than the kickoff's percentages.
- In Drag, a very short touch only shows the line and costs no shot. The aim style that shoots where you touch is labelled Touch, because the shooter itself is a tap.
- A cork is freed when a bubble beside it pops. Syrup is washed away by a match beside it. A waiting bubble changes if its flavour has left the board.
- On trick-shot levels, the goal star and the shot star come together, because the level gives exactly the bubbles needed.
- Classic tops the board up with new rows when it runs low.
- The Daily repeats after two years. The kickoff's idea of generating new ones on the phone was too slow to prove.

## Shot targets (for people, not the solver)
The person bot looks one shot ahead, rarely banks and sometimes misses its slot. Target = its middle winning count plus 10%. One constant tunes all of it: `SLACK` in `tools/lib.js`, then run `tools/grade.js` and `tools/daily.js`. No real player has been timed or counted yet.

| Level | Name | Shots | Target | Person bot wins |
|---|---|---|---|---|
| c1 | First Pour | 12 | 10 | 96% |
| c2 | Two Scoops | 15 | 13 | 98% |
| c3 | Cherry Rescue | 12 | 9 | 99% |
| c4 | Sweetheart | 18 | 16 | 92% |
| c5 | On the Rocks | 19 | 17 | 94% |
| c6 | Pop the Cork | 10 | 8 | 91% |
| c7 | No Second Choice | 18 | 16 | 93% |
| c8 | Diamond Dish | 16 | 14 | 88% |
| c9 | Fizzy Business | 21 | 19 | 96% |
| c10 | Off the Glass | 3 | 3 | exact solution, no luck |
| c11 | Sinking Feeling | 19 | 16 | 89% |
| c12 | Sundae Best | 13 | 11 | 97% |
| c13 | Five Flavours | 25 | 23 | 89% |
| c14 | Steady Hand | 12 | 10 | 96% |
| c15 | Counter Service | 30 | 28 | 91% |
| p1 | Cream on Top | 18 | 16 | 96% |
| p2 | Double Dip | 20 | 17 | 83% |
| p3 | Fruit Salad | 22 | 20 | 84% |
| p4 | Last Orders | 23 | 21 | 85% |
| p5 | Capped | 23 | 17 | 75% |
| p6 | Cork Board | 21 | 19 | 88% |
| p7 | Closing In | 18 | 16 | 97% |
| p8 | Onion Ring | 24 | 20 | 72% |
| p9 | Marble Swirl | 23 | 21 | 81% |
| p10 | Cushion Shot | 4 | 4 | exact solution, no luck |
| p11 | High Tide | 17 | 15 | 97% |
| p12 | Twin Fountains | 18 | 16 | 74% |
| p13 | Full Menu | 27 | 25 | 67% |
| p14 | Blind Pour | 26 | 22 | 89% |
| p15 | The Parlour Special | 37 | 35 | 75% |
| w1 | Clocking On | 26 | 24 | 77% |
| w2 | Bottling Line | 27 | 25 | 72% |
| w3 | Deep Freeze | 29 | 27 | 66% |
| w4 | Swiss Cheese | 28 | 26 | 75% |
| w5 | Sticky Fingers | 26 | 24 | 83% |
| w6 | Pressure Valve | 27 | 25 | 81% |
| w7 | Lights Out | 25 | 22 | 97% |
| w8 | Gear Cross | 19 | 17 | 93% |
| w9 | Mixed Batch | 27 | 25 | 76% |
| w10 | Perfect Break | 5 | 5 | exact solution, no luck |
| w11 | The Press | 26 | 24 | 87% |
| w12 | Crown Caps | 29 | 27 | 69% |
| w13 | Seven Taps | 36 | 34 | 82% |
| w14 | Night Shift | 21 | 15 | 58% |
| w15 | Froth | 52 | 50 | 70% |

Classic, six bot runs each (stopped at 400 shots): Easy lasts 215 to 400+ shots, Normal 129 to 400+, Hard 114 to 288.

## Tests
- `node tests/run.js` (about 30 s): 329 checks. Flight, matches, every special bubble, all 45 stored solutions, all 728 Dailies, trick shots, hints, saves, the Arcade contract, translations.
- `python3 build.py && node tests/layout.js` (about 30 s): 279 checks in Chrome. Every music track plays through. Every screen at 360 and 390 px in English and German, home in five languages, small, wide and landscape screens, greyscale, touch, mouse and keyboard, Android back, reload, the Arcade build, same results in Chrome and Node. Drawing a frame takes 0.4 ms at the 90th percentile on the test computer.
- `node tests/sim.js`: how long Classic lasts for the person bot.
- **Not tested:** a real phone (aiming on the Galaxy S20 FE above all), sound by ear, native speakers' review of the translations, the Arcade's own import, flow, offline and text-fit tests.

## For the Arcade, once approved
- **Id** `froth` · build file `dist/froth/index.html` (249 KB; standalone 340 KB) · `#arcadeBtn`, `#settingsBtn`, `#game-settings` · leaves with `location.replace`.
- **Registry:** `{id:'froth',name:'Froth',desc:'Aim, pop, let it all drop',path:'froth/index.html',prefix:'froth.',art:'froth'}`. The card art, an avatar (at the end of `web/avatars.js`) and the description's translations still have to be made.
- **Storage:** `froth.v1` and `arcade.summary.froth`. Reads `arcade.v1`, never writes it.
- The remaining steps are section 15 of the kickoff. Add a What's new to the Arcade.

## Files
- `src/`: `app.html` (screens, drawing, input, audio), `engine.js` (rules), `solver.js` (solver, person bot), `core.js` (save, XP, unlocks, Arcade contract), `daily.js`, `i18n_*.js`, and the generated `levels_campaign.js` and `levels_daily.js`.
- `tools/`: `recipes.js` (what each level contains), `grade.js`, `daily.js`, `trick.js`. Re-running them can change levels and upcoming Dailies, so check the pinned dates in `tests/run.js`.
