# Starling v0.1.0 — handoff to the Arcade chat

Demo only. Nothing has been pushed to GitHub.

**Revised 2026-11-28 after Alasdair's first phone playtest:** the stars are drawn every frame (smooth), the ship is 50% faster (5.4 → 8.1 units a tick), and aimed auto-fire was tightened so it stops wasting shots. The bots and every table below were re-run.

**Balance pass, 2026-11-28 (second playtest):** The Rings and The Deep were too easy and most levels gave three stars. The Rings' heat range is now 10-50 (was 5-35) and The Deep's 42-72 (was 30-65), with denser formations (×1.35 and ×1.2, the campaign's `dens`) and two more dive groups in the air at once. Neso's phase 1 was eased (it took all of Alasdair's lives): 8 shields of 5 hits (was 10 of 7), hangars launch 1 Dart every 420 ticks (was 2 every 300), spread turrets fire every 180 ticks (was 120). The accuracy targets were re-derived. Phases 2-4 of Neso are unchanged.

Built 2026-11-27/28 from the kickoff (`claude/starling-kickoff.md` in the Arcade Game Lab project), starting from Drift's folder in the arcade repo (`games/drift`: console UI, multi-touch zone, fixed-timestep loop, the pure `step()` with integer angle tables, spatial hash, particles, saving with a 3-2-1 resume, bots, `core.js`, `build.py`, the test setup). Daily plumbing, hints and the Style screen follow Quintessence; the curated Daily combinations follow Linefall; campaign recipes, linear unlocks and cumulative stars follow Sweep. The Arcade contract follows `claude/arcade-integration.md`.

**Private playable demo:** https://claude.ai/artifact/3br4GteAQjZaFG6PGNa4V7 (`dist/demo.html`)

**For the Arcade build:** game id `starling`, Arcade build file `dist/starling/index.html`, "‹ Arcade" button `#arcadeBtn`, settings button **`#settingsBtn`**, settings screen `#set`. Arcade build page size: 319 KB.

## What's in v0.1.0
- **Classic:** Easy / Normal / Hard and eight modifiers (Lives 3/1, Power-ups, Enemy speed, Bullet storm, Glass cannon, Roll, Wingman start, Swarm), each with a score multiplier; choices remembered, multiplier and best shown. Endless stages until game over: every 4th stage is a Gauntlet, every 5th a boss assembled from the kit by the run's seed; heat rises each stage. Records: best score and best stage per difficulty, separately for modified runs. Milestones every 5 stages pay XP (25, rising by 5, max 50 each and 200 a run; half when assisted).
- **Campaign:** The Rings, The Deep and The Far Reaches, 15 levels each (45 levels, 135 stars), following the kickoff's mix (1-2 basics, 3 Gauntlet, 4 three stages, 5 Boss I, 6 new type, 7 twist, 8 Gauntlet, 9 mixed, 10 Boss II, 11 second new type, 12 four stages, 13 twist, 14 hardest, 15 finale). Linear unlocks; stars build up across attempts: ★ clear ★ no lives lost ★ accuracy target.
- **Daily Mission:** `STD1|YYYY-MM-DD` picks the type by weekday (Mon Eliminate low heat … Sun Boss high heat), its target, stage seeds and 0-3 modifiers from the curated table. One scored attempt (saved and resumable; "End attempt" uses it up), then unlimited practice that doesn't score. 20 XP, doubled on its release day. Streak, the last 7, the Full Week tracker, and a share line like `Starling Daily · Fri 27 Nov · Boss "Laomedeia-2" · 2:41 · 78% · ★★☆`.
- **The formation:** groups of up to 8 fly in on curved Bézier entry paths (mirrored pairs), loop and settle into a 10-column grid that sways and then breathes. Dives start once it's (mostly) full: enemies peel off in ones, pairs and Nautilus squads, dive on curved attack paths toward you while firing, then loop back to their slots or leave by the bottom and come back in from the top. A soft timer (45 s after the formation fills) makes the rest dive twice as often.
- **Enemies (our own designs; distinct silhouettes):** Krill (arc dive, loops back), Dart (fast straight dive at your position), Nautilus (leader; dives with 2 escorts; always drops a power-up; escorts shot first make it worth 800/1,600), Jelly (splits into two fast Krill), Spout (ice bombs that burst into 5 shards), Shellback (front shell blocks ±42°; hit the side, or while it turns), Siren (tethers and steals your Wingman, carries it up to the formation where it fires at you; destroying the Siren frees it, with a 1,000 bonus). Everything hit mid-dive is worth double.
- **Power-ups:** Spread (12 s), Rapid (12 s), Lance (10 s, pierces, even the Shellback's shell), Shield (no timer), Bomb (Select slot, max 2: clears ordinary shots, damages everything), Wingman (fires with you until hit once). A Nautilus always drops one; others 3%.
- **Bosses from a modular kit** (`src/bosses.js`): core, turrets (aim, spread, fan, ring, sweeping beam with a 1 s telegraph), hangars (units up to a cap), armour plates and orbiting rings, shield generators, arcs, fragments. A phase ends when its vital parts are destroyed; the health bar shows every phase's vital health with a pip at each boundary. Nine moon bosses: Naiad, Thalassa (two weaving halves; breaking one enrages the other), Despina (orbiting ring plates; shield generators before the core), Galatea (four named arcs; each one broken changes its attack), Proteus (turret form, hangar form, then it charges down to the flight line), Triton (drifts against the formation's sway; telegraphed geysers; conch blast), Nereid (swoops in and out of view; releases Sirens), Halimede (shatters into 3 fragments that rejoin and heal if not destroyed in 30 s), Neso (4 phases reusing every trick; a dark storm bends enemy shots in its last). Seeded Daily and Classic bosses are named Larissa, Hippocamp, Sao, Laomedeia and Psamathe with a number.
- **Heat** (0-100) drives everything from one table in `src/heat.js`, with every multiplier, accuracy target and Classic curve beside it.
- **Lives:** 3, an extra life every 30,000 up to 5; losing one clears enemy fire and sends divers home; respawn at the bottom centre with 2 s of protection.
- **Progression:** XP on Sweep's first 10 steps with a reward at every level 2-10; hints on Sweep's counter (5 a day, +1 per level-up, stack to 99); 41 achievements; 34 cosmetics (7 ships, 6 enemy styles, 6 colour themes, 4 trails, 3 shot styles, 3 win effects, 3 soundtracks, 2 sound packs) drawn in their Style cards. Accessibility is never locked: High contrast and Larger enemy shots are settings.
- **Console UI:** Drift's (57% screen, control zone the only in-game touch area; wide console in landscape). The screen is about 0.8 wide to 1 tall and shows the whole field; the flight zone's ceiling is a shimmering band of ring dust. Layouts: D-pad + A/B (default), D-pad only (aimed auto-fire), Thumbstick (left half: the ship follows your drag, relative; right half: hold to fire, double-tap to roll). Select = bomb, Start = pause. Auto-fire On (default on touch) / Hold A / Off. Left-handed swap, Normal/Large buttons, haptics. Keyboard: arrows/WASD, Space, Shift/X, C, P/Esc.
- **Look and sound:** Neptune at the field's edge with moving bands, a dark storm and ring arcs, farther away in each campaign. Enemies flash and get knocked back; explosions throw debris; boss parts break with shake and a bigger blast; divers whistle; combo popups; a slow-motion moment on a boss's final hit; Darkness twist (only the ship, your shots and enemy muzzle flashes are lit). All sound synthesized: new effects, **Deepwater** (128 BPM, default), **Ice Giant** (level 6), Drift's **Orbit**, a darker boss variant of Deepwater that plays on its own, and an ambience that follows the Music switch. Music layers in as heat rises. Reduce motion / Animations off: no shake or slow motion, fewer particles.
- **Saving:** a run saves on pause, Save & quit, backgrounding and page hide, and resumes with a 3-2-1.
- **Languages:** the i18n watcher; `src/i18n_0_ui.js` (shared rows) and `src/i18n_1_starling.js` (Starling's own), machine-assisted es/fr/de/pt-BR. Level, boss, cosmetic and achievement names stay English.

## Files
```
starling/
  src/app.html          UI, console layout, canvas drawing (Neptune backdrop, sprite-cached enemies, bosses, HUD and boss bar), input, audio, particles
  src/engine.js         the run: ship, roll, fire and volleys, enemies, formation, dives, Wingman/Siren, power-ups, lives, Gauntlet, stages, Daily missions, collisions, bots
  src/paths.js          named entry and Gauntlet paths (Bézier, mirrored), the formation grid
  src/bosses.js         the boss kit and the nine moon bosses, seeded bosses
  src/heat.js           the heat table and every multiplier (one place for tuning)
  src/levels.js         the 45 recipes, accuracy targets, Classic config, the Daily mission and its curated table
  src/core.js           save, XP/levels, hints, stars, records, milestones, the Daily, achievements, cosmetics, backup, Arcade contract (no DOM)
  src/i18n_0_ui.js, src/i18n_1_starling.js
  fonts/                Inter, JetBrains Mono (SIL OFL, licences included)
  tests/run.js          node tests/run.js  (QUICK=1 for short sims)
  tests/layout.js       node tests/layout.js  (Playwright + Chrome; python3 build.py first)
  tests/sim.js          node tests/sim.js levels|classic|daily|bosses [N]
  tests/heatcurve.js    lives lost per stage at fixed heats, for tuning heat.js
  tests/daily_pins.json two Daily dates pinned by fingerprint
  tools/missing.js      lists untranslated text in a language
  build.py              python3 build.py -> dist/
  dist/starling/index.html   Arcade build: window.__ARCADE__=1, links ../fonts.css, strict CSP
  dist/standalone.html       single file, fonts inlined, strict CSP
  dist/demo.html             standalone without the CSP meta, for the claude.ai preview
```

## What the Arcade chat does
1. Unzip into `games/starling/` in the arcade repo.
2. Registry entry: `{id:'starling', name:'Starling', desc:'Break the swarm, conquer Neptune', path:'starling/index.html', prefix:'starling.', art:'starling'}` and `starling` card art (a new avatar for Starling would be number 15).
3. Build step: id `starling`, folder `games/starling`, Arcade build file `dist/starling/index.html`, settings button `#settingsBtn`. A cache part in the service worker, rows in `tests/games_flow.py` (name "Starling", "‹ Arcade" `#arcadeBtn`, settings `#settingsBtn`, settings screen `#set`) and `tests/offline_test.py`.
4. Run the import check (should print `ok, nothing to fix`: it leaves through `leaveTo(url)` with `location.replace` and handles `#game-settings`), Arcade's flow and offline tests, and `node tests/run.js` for every game.
5. Republish the Arcade demo. No push until Alasdair says so.

## Arcade contract, as implemented
- **Storage:** writes `starling.v1` and, in Arcade mode only, `arcade.summary.starling`. Reads `arcade.v1`, never writes it. A one-off `starling.probe` is written and removed at start-up.
- **Arcade mode:** `const ARCADE=!!window.__ARCADE__`. After the save loads, `appearance, motion, sfx, music, haptics, fullscreen, cb, lefty, lang` and `.name` come from `arcade.v1` in memory only (`P`), re-read on `pageshow`. The Arcade's colourblind setting also turns on the game's high contrast.
- **Summary:** 300 ms after each save, immediately when leaving, and on page hide: `{v:1, game:'starling', ver:'0.1.0', level, maxLevel:10, xp, xpLevel, xpNext, ach:[[name,desc,done]×41], hi:[['Best Classic stage',…],['Campaign stars','n/135'],['Bosses defeated','k/9']], last}`.
- **Navigation:** `const ARCADE_HOME='../index.html', ARCADE_PREFS='../index.html#prefs';` leaves with `location.replace(…)` only, through `leaveTo(url)`. "‹ Arcade" on home (hidden standalone). Android back: in a game it pauses first; then closes a sheet; then returns home; then, on home in Arcade, goes to Arcade.
- **`#game-settings`:** opens the settings screen and clears the hash with `history.replaceState`. No other hashes are used.
- **Settings inside Arcade:** layout, auto-fire, button size, danger pulse, high contrast, larger enemy shots, How to play, What's new, Starling-only backup (`STARLING1Z.` gzip / `STARLING1.` plain), and an "Arcade settings" row. Shared settings are hidden.
- **No service worker. CSP:** `default-src 'self'`, inline scripts and styles, `data:` fonts and images, no outside requests. No avatars needed (Starling shows no other players).

## Engine notes
- `step(st, inputs)` is pure: one 60 Hz tick, all state plain JSON. Inputs: `['p'|'r', key]` for left/right/up/down/fire, `['p','roll']`, `['p','bomb']`, `['mv',dx,dy]` (thumbstick, relative, field units).
- Determinism: seeded RNG (cyrb128 → sfc32); 256-step angle tables (motion uses an interpolated version); Bézier paths in plain arithmetic. Same seed + inputs → same fingerprint; a save mid-boss resumes exactly (tested).
- Field 800 × 1000, always fully on screen. The flight zone is `ZONE_FRAC=0.40` (one constant); Triton's and Neso's fights lower the line to 38% (a boss def's `zone`).
- Accuracy = volleys that hit ÷ volleys fired: a Spread volley or a Lance shot counts once; Gauntlet shots count. Aimed auto-fire (`enemyAbove`) fires only when a shot would meet an enemy: it leads the target fully, narrows its margin for far, fast targets (`AUTO_TOL`, `AUTO_FAR`), holds fire at an enemy the volleys already in the air will finish, and doesn't fire into a Shellback's shell unless Lance is on.
- Volley cap: 2 on screen (the genre's classic two-shot limit), 4 with Rapid.

## Tuning from the bot sims
Two bots play through `step()` with real inputs: they dodge (a look-ahead over bullets, divers, beams with their sweep, geysers and tethers), prioritise divers, units and each Nautilus, aim with lead, roll when a hit is about to land, collect power-ups and use bombs. The casual bot uses aimed auto-fire (the touch default), re-plans every 12 ticks, sees shots 8 ticks late and misses 18% of them (a different 18% in each run); the strong bot re-plans every 4 ticks and misses 5%. Both let go of the D-pad a little before reaching their spot, as a player does (the ship coasts after a key is released).

### Campaign (casual: 8 runs a level with aimed auto-fire; strong: 2 runs)
| Level | Name | Casual clears | Lives lost (median) | No lives lost (★2) | Accuracy (median) | Target | Winning runs reaching it | All 3 stars | Strong clears | Casual time (median) |
|---|---|---|---|---|---|---|---|---|---|---|
| r1 | First Light | 8/8 | 0 | 100% | 70% | 65% | 100% | 100% | 2/2 | 0:16 |
| r2 | Ring Dust | 8/8 | 0 | 100% | 85% | 85% | 50% | 50% | 2/2 | 0:32 |
| r3 | Arc Run | 8/8 | 0 | 100% | 93% | 90% | 100% | 100% | 2/2 | 0:17 |
| r4 | Shepherd Moons | 8/8 | 0 | 75% | 92% | 90% | 75% | 50% | 2/2 | 0:49 |
| r5 | Naiad | 8/8 | 0 | 63% | 68% | 65% | 63% | 50% | 2/2 | 0:44 |
| r6 | Spiral Shells | 8/8 | 0 | 100% | 93% | 90% | 75% | 75% | 2/2 | 0:31 |
| r7 | Standing Ground | 8/8 | 0 | 100% | 97% | 90% | 88% | 88% | 2/2 | 0:33 |
| r8 | Through the Arcs | 8/8 | 0 | 100% | 92% | 90% | 50% | 50% | 2/2 | 0:29 |
| r9 | Ringfall | 8/8 | 0 | 88% | 76% | 75% | 50% | 50% | 2/2 | 0:51 |
| r10 | Thalassa | 8/8 | 0 | 88% | 95% | 90% | 100% | 88% | 2/2 | 0:31 |
| r11 | Needle Swarm | 8/8 | 0 | 100% | 85% | 85% | 50% | 50% | 2/2 | 0:33 |
| r12 | Inner Orbit | 8/8 | 0 | 75% | 83% | 80% | 88% | 63% | 2/2 | 1:06 |
| r13 | Bare Hands | 8/8 | 0 | 100% | 82% | 80% | 100% | 100% | 2/2 | 0:57 |
| r14 | Ring Breaker | 8/8 | 0 | 100% | 77% | 75% | 63% | 63% | 2/2 | 1:05 |
| r15 | Despina | 8/8 | 0 | 88% | 89% | 85% | 100% | 88% | 2/2 | 0:49 |
| d1 | Undertow | 8/8 | 0 | 100% | 96% | 90% | 100% | 100% | 2/2 | 0:18 |
| d2 | Pressure | 8/8 | 0 | 88% | 83% | 80% | 50% | 38% | 2/2 | 0:33 |
| d3 | Current Run | 8/8 | 0 | 100% | 85% | 85% | 100% | 100% | 2/2 | 0:17 |
| d4 | Storm Wall | 8/8 | 0 | 100% | 79% | 75% | 75% | 75% | 2/2 | 0:44 |
| d5 | Galatea | 8/8 | 0 | 75% | 86% | 85% | 50% | 50% | 2/2 | 0:45 |
| d6 | Bloom | 8/8 | 0 | 100% | 94% | 90% | 63% | 63% | 2/2 | 0:38 |
| d7 | Squall | 8/8 | 0 | 75% | 86% | 85% | 63% | 38% | 2/2 | 0:35 |
| d8 | Rip Current | 8/8 | 0 | 100% | 79% | 75% | 88% | 88% | 2/2 | 0:33 |
| d9 | Dark Water | 8/8 | 1 | 38% | 88% | 85% | 63% | 25% | 2/2 | 1:06 |
| d10 | Proteus | 8/8 | 0 | 63% | 94% | 90% | 100% | 63% | 2/2 | 0:48 |
| d11 | Geyser Field | 8/8 | 0 | 63% | 90% | 85% | 75% | 38% | 2/2 | 0:38 |
| d12 | Supersonic | 7/8 | 0 | 75% | 89% | 85% | 71% | 50% | 2/2 | 1:09 |
| d13 | Lights Out | 4/8 | 3 | 13% | 90% | 85% | 100% | 13% | 2/2 | 1:10 |
| d14 | The Great Dark Spot | 6/8 | 2 | 38% | 86% | 85% | 50% | 13% | 2/2 | 1:08 |
| d15 | Triton | 7/8 | 2 | 13% | 97% | 90% | 100% | 13% | 2/2 | 1:04 |
| f1 | Outbound | 8/8 | 0 | 100% | 88% | 85% | 88% | 88% | 2/2 | 0:17 |
| f2 | Long Orbit | 7/8 | 1 | 50% | 91% | 90% | 43% | 38% | 2/2 | 0:30 |
| f3 | Drift Lanes | 8/8 | 0 | 100% | 84% | 80% | 100% | 100% | 2/2 | 0:15 |
| f4 | Cold Light | 8/8 | 1 | 50% | 88% | 85% | 63% | 38% | 2/2 | 0:46 |
| f5 | Nereid | 8/8 | 0 | 63% | 88% | 85% | 75% | 50% | 2/2 | 0:49 |
| f6 | Hardshell | 8/8 | 1 | 25% | 81% | 80% | 50% | 13% | 2/2 | 0:45 |
| f7 | Last Chance | 4/8 | 1 | 50% | 83% | 80% | 75% | 38% | 2/2 | 0:19 |
| f8 | Far Gauntlet | 7/8 | 1 | 25% | 84% | 80% | 57% | 13% | 2/2 | 0:40 |
| f9 | Retrograde | 5/8 | 2 | 38% | 82% | 80% | 80% | 25% | 2/2 | 0:52 |
| f10 | Halimede | 8/8 | 1 | 50% | 77% | 75% | 75% | 38% | 2/2 | 1:08 |
| f11 | Siren Song | 7/8 | 2 | 25% | 89% | 85% | 86% | 25% | 2/2 | 0:37 |
| f12 | Edge of the System | 4/8 | 3 | 0% | 86% | 85% | 75% | 0% | 2/2 | 1:07 |
| f13 | Night Side | 5/8 | 2 | 13% | 89% | 85% | 80% | 13% | 2/2 | 0:54 |
| f14 | The Long Dark | 4/8 | 3 | 25% | 85% | 85% | 50% | 13% | 2/2 | 1:02 |
| f15 | Neso | 1/8 | 3 | 0% | 82% | 80% | 100% | 0% | 2/2 | 1:53 |

- **Accuracy targets (third star):** per level (`ACC_LEVEL` in `levels.js`), the casual bot's median accuracy (with the tightened auto-fire) rounded down to 5% and capped at 90%, so it reaches the target in a bit over half its winning runs. They now run 65-90%; players who fire by hand will find them hard. `ACC_TARGETS` in `heat.js` stays as the fallback.
- **Three stars:** the casual bot earns all three in 71% of its Rings attempts, 51% in The Deep and 33% in The Far Reaches (the table's "All 3 stars" column, averaged).
- **Boss time targets** (Speedkill and the Daily boss's target): the casual bot's median clear time × 1.25, rounded to 5 s: Naiad 0:55, Thalassa 0:40, Despina 1:00, Galatea 0:55, Proteus 1:00, Triton 1:20, Nereid 1:10, Halimede 1:20, Neso 2:20 (re-measured in the balance pass). Seeded bosses: 12 s + 0.5 s per point of vital health + 5 s a phase (casual clears came in at 50-75% of that).
- **Targets met:** The Rings: the casual bot clears every level, and now loses lives on some (no-lives-lost 63-100%). The Deep: most levels 7-8 in 8, the late ones cost lives (Lights Out 4 in 8, Triton 7 in 8, no-lives-lost 13% on both). The Far Reaches: Nereid and Halimede are cleared every time; Neso about 3 in 10 (7 of 24 in a longer run; the table's 8 runs gave 1); the hardest levels (12, 13, 14) 4-5 in 8. The strong bot clears all 45.

### Classic (5 runs each, median stage reached)
| Difficulty | Casual (median stage) | Strong (median stage) |
|---|---|---|
| Easy | 15 (18, 18, 15, 15, 15) | 25 (33, 30, 22, 25, 22) |
| Normal | 11 (6, 11, 11, 11, 10) | 23 (27, 22, 23, 23, 21) |
| Hard | 10 (7, 10, 10, 6, 14) | 23 (15, 31, 29, 19, 23) |

Kickoff targets: casual about stage 10 on Normal (11: met), strong about 25 (23: slightly short; `SURGE_PER` in `heat.js` is the knob). Heat starts by difficulty and rises each stage (Easy 16 + 6/stage, Normal 36 + 8.5, Hard 52 + 10); past heat 100 Classic keeps getting harder with a "surge" (faster dives and shots, more bullets) that maxes out 120 heat points later.

### Daily Missions
The casual bot plays every Daily from 2026-11-28 for 120 days (2 runs each). Two days were re-rolled with the next combination in the first tuning pass (`DAILY_REROLL`: 2026-12-12 and 2027-02-14; kept so those days don't change). After the speed and auto-fire changes none fail and no more re-rolls were needed. The strong bot beats every seeded Daily boss in those 120 days (`tests/run.js`).

### Heat curve (casual / strong lives lost per stage at fixed heat, `tests/heatcurve.js`)
Heat 30: 0 / 0 · heat 60: about 0.3 / 0 · heat 90: about 0.7 / 0.2 · heat 100: about 1.3-1.8 / 0.1. The flight zone's full 2-D movement makes dodging much easier than in the originals, so the top of the table is steep: fast aimed bursts, more divers, faster dives.

## Tests
- `node tests/run.js`: 494 checks (about 30 s; QUICK=1: 423). Campaign density (bigger formations and more divers in The Rings and The Deep, none in boss stages) and Neso's eased phase 1. Aimed auto-fire: straight above, a radius to the side, leading a moving enemy, no overkill volley, two-hit enemies, the Shellback's shell and Lance. Movement, the ceiling and edges, thumbstick drag; roll distance, 0.3 s invincibility, 2.5 s cooldown, Roll off; fire rate, the volley cap, Rapid, Spread; mirrored paths, entry paths above the flight zone, every enemy ending in its own slot, sway, dives that return or wrap, the soft timer raising the dive rate; Jelly splits, Spout bursts, the Shellback's shell (front, side, back, Lance), the Siren stealing, firing with and freeing the Wingman, a Siren with no Wingman diving normally, Nautilus escorts and their score, double score mid-dive; drop rates over 10,000 kills, every power-up's effect, Shield with no timer, bombs, the Wingman lost on one hit; lives, respawn protection, bullets cleared, extra lives to 5, Glass cannon; the Gauntlet (40 in 5 groups, no fire, no dives, no life lost, group and Perfect bonuses); the boss kit (turrets, hangars and their cap, armour, the phase change at its pip, the shield generator covering the core, the 1 s beam telegraph, defeat), every campaign boss's phases, Halimede's rejoin, Thalassa's enrage, seeded bosses by heat; the heat table never gets easier and is capped; determinism and the mid-boss save; Classic's stage pattern, milestones, records and surge; all 45 recipes (seeds, bosses at 5/10/15, Gauntlets, twists, new types, rising heat), cumulative stars and unlocks, the strong bot clearing every level; the Daily (same date same mission, weekday table, curated combinations only, two pinned dates, one scored attempt, release-day XP, streak, share line, Survive and Eliminate endings, the strong bot beating 120 days of seeded bosses); core (old saves, Sweep's level steps, a reward at 2-10, hints, cosmetics and their unlocks, 41 achievements, backup round trip, the Arcade summary and shared settings).
- `node tests/layout.js`: 159 checks (about 75 s). No sideways scroll at 360 and 390 px in English and German on every screen, sheet and result; German shows no untranslated English; the ship starts clear of the HUD at 360 px; enemy shots contrast ≥ 3:1 with every theme's background; screen touches ignored; holding ◀ while pressing A both register; one thumb holds a diagonal; B / Select / Start; Android back pauses; reload → Continue → resume; keyboard; all three layouts and the left-handed swap; aimed auto-fire on by default on touch; a Neso fight with 12 units and the bullet cap draws in under 10 ms a frame (90th percentile); standalone CSP and no outside requests; the whole Arcade build contract.

## Decisions taken
1. **Classic XP:** Classic is endless (decision 7), so there's no "Classic win": it pays only its milestones (half when a Lifeline was used). The kickoff's Easy/Normal/Hard/Expert win XP isn't used.
2. **Hints:** a hint buys a **Lifeline**: the run starts with a Shield. An assisted run can't earn the "no lives lost" star, Classic milestones pay half, and the Daily share line says "assisted". Restart keeps it assisted.
3. **Volley cap 2** (4 with Rapid), like the originals' two-shot limit; 3 made stages melt before enemies could dive.
4. **Ship speed 8.1 units a tick** (raised from 5.4 after the first phone playtest), enemies and the ship drawn larger than first planned (Krill radius 18 on an 800-wide field) so they read on a 360-412 px phone.
5. **Jelly splits when destroyed** (it takes 2 hits like the table says); the two Krill dive at once.
6. **Shellback shell:** ±30 steps (≈ ±42°) around the way it faces; in formation it faces down, so hit it on the side; Lance pierces it.
7. **Siren tendrils** reach through the flight zone (480 units, 34 wide), so a Wingman isn't safe at the bottom. Only one Siren goes for it at a time. Boss-launched Sirens that catch it perch near the boss.
8. **Losing a life loses the Wingman** too.
9. **Gauntlet enemies take one hit** and drop nothing.
10. **The One life twist** is a single, slightly cooler stage (two stages at full heat were cleared only 1 time in 8).
11. **Level 14** in each campaign is four Swarm stages (bigger formations, more divers); the Gauntlet moved out of it.
12. **Beams** sweep slowly enough to outrun (about 2 units a tick at the flight zone) and never fire while a geyser is up; **geysers** wait during a conch blast, which pushes down and away.
13. **Darkness** also lights your own shots a little, so you can see what you're aiming at.
14. **Daily Saturday** picks Eliminate or Survive by the seed; Sunday has 2-3 modifiers.
15. **Accuracy targets and boss par times** come from the casual bot (above), not the first estimates.

## Open items for playtesting
- Two phone playtests done: fixed the choppy stars, ship speed, wasted auto-fire shots, then the balance pass (Rings and Deep harder, Neso's phase 1 eased, stricter accuracy targets). Still to judge: whether The Rings' first levels are still gentle enough for a new player, the new star rates, roll distance (~100 units), and the thumbstick gain (1.5×).
- The Far Reaches is meant to be hard: its levels 12-15 and the one-life level are where to look first. Neso's phases 2-4 haven't been playtested yet; in the sims most of the bot's Neso deaths now come in phases 2 and 4.
- With auto-fire off, the accuracy targets (65-90%) are very hard: they were set with auto-fire on.
- Translations are machine-assisted.
- In the claude.ai preview, "Save to file" in Backup does nothing (the viewer blocks downloads); Copy works.
- **Name:** "Starling" also names a 2025 student game on Steam and a game-jam bullet-hell; check properly before any public release (not legal advice). The original games' names and "challenging stage" wording appear nowhere in the game or its source; the bonus stage is the Gauntlet; no capture of the player's own ship.
- **Later (not in the demo):** co-op, challenge codes and League for the Daily, a boss rush, more campaigns.
