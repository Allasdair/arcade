# Keystone v0.1.0: handoff

**Released 2026-12-24 in Arcade 0.23, with Alasdair's approval.** This folder is the master copy; notes below about waiting for approval describe the demo.

A brick breaker where every wall is a building and breaking its keystone brings it down. Demo only: nothing is merged or released until Alasdair approves it. Built 2026-12-22 from `keystone-kickoff.md` and `arcade-integration.md`, on Starling's shell.

**Private playable demo:** https://claude.ai/artifact/JBKfkUFSgmWPuuUTZCoWL1 (`dist/demo.html`). "Save to file" in Backup does nothing inside that preview; "Copy" works.
**Code:** branch `claude/project-thread-dq7jys` of the arcade repo, `games/keystone/`. No shared Arcade file was changed.

## For the Arcade import (after approval)
- **Game id** `keystone` · **file** `dist/keystone/index.html` · **buttons** `#arcadeBtn`, `#settingsBtn` · **settings link** `#game-settings`
- **Registry entry:** `{id:'keystone', name:'Keystone', desc:'Break the keystone and the wall falls', path:'keystone/index.html', prefix:'keystone.', art:'keystone'}`. Card art still has to be drawn.
- **Storage:** `keystone.v1` and `arcade.summary.keystone`. Reads `arcade.v1`, never writes it. No service worker, no outside requests, strict CSP.
- **Size:** Arcade build 255 KB, standalone about 350 KB (fonts inlined).
- **Not run yet:** the Arcade's own import, flow, offline and `text_fit.py` tests. The game's own layout test covers the home screen's text.

## What differs from the kickoff, and why
| Kickoff | Built | Why |
|---|---|---|
| Ball starts at 300 / 360 / 420 | 370 / 440 / 510 (Easy / Normal / Hard) | walls dragged in bot runs |
| Last-brick help: 3 left, 15 s, 20° a second | 5 left, 5 s, 36° a second | the end of a wall was the slowest part |
| (nothing) | the last 5 or fewer bricks give way after 20 s without a hit | a wall can never stall |
| A keystone holds everything joined to it | up to 5 steps away; demolition puzzles and bosses have no limit | one keystone emptied whole walls |
| Extra ball at a fixed score | each one needs 20,000 points more than the last | Classic went on far too long |
| (nothing) | each Classic wall starts 3.5% faster | same reason |
| (nothing) | no target time under 1:00 | chains can clear a wall in seconds; people need a fair chance |

All of these are constants in `src/tune.js` (target floor: `parOf` in `levels.js`).

## Balance (bots, not people)
The person bot reacts in about 0.3 s, misjudges, doesn't aim, and sometimes misses. It sets every target time: its median winning time plus 10% (`node tools/par.js`).
- Campaign, person bot, 10 runs a level: Village 149/150, Abbey 148/150, Citadel 137/150. The kickoff wanted about half on the hardest Citadel levels, so **the Citadel is easier than planned**. Left as it is until Alasdair has played it.
- Classic, median wall reached over 16 runs: Easy 26, Normal 12, Hard 8 (goal: about 8 on Normal; an earlier sample gave 9).
- The strong bot clears all 45 levels and the 120 Dailies from 2026-12-22. It never sets a time.

## Tests
- `node tests/run.js`: 551 checks (paddle angles, 10,000 shots without tunnelling, every brick and power-up, keystone chains, Strike, determinism, resuming mid-collapse, 45 levels, 120 Dailies, XP, stars, backup, Arcade contract).
- `node tests/layout.js`: 209 checks in Chrome (no sideways scroll at 320 to 390 px in five languages, touch, all three layouts, mouse, keyboard, left-handed, back pauses, resume, Arcade mode). Busiest scene: 1.2 ms a frame on the cloud machine.
- `node tools/missing.js de`: lists text with no translation. None in the four languages.
- **Not tested:** a real phone, sound by ear, native review of the translations, target times against real players.

## Where things are
`src/tune.js` constants · `engine.js` rules and bots · `walls.js` generator · `bosses.js` · `levels.js` levels, targets, Daily · `core.js` save, XP, achievements, cosmetics · `app.html` screens, sound, drawing · `i18n_*.js`. Build with `python3 build.py`. A change to the rules or levels needs `tools/par.js` again, and changes the pinned Dailies in `tests/daily_pins.json`.
