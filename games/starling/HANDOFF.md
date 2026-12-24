# Starling v0.2.0 — handoff

**Imported into the Arcade 2026-12-22 (v0.2.0, Arcade 0.19).** Differences from the expansion demo:
- `VERSION` is 0.2.0, so players of the Neptune version see a What's new sheet that explains the campaign reset.
- The daily world tour starts on **2026-12-24** (`DAILY_WORLDS_FROM`; the demo used 12-04), because the live game flew Neptune until the import. Every Daily from 11-27 to 12-23 plays as it did live.
- The Arcade's text-fit styles (Arcade 0.16) are kept in `src/app.html`.

**Expansion complete, phase 4 of 4 (2026-12-03):** **Mercury and the Sun** are built, so all ten campaigns are playable (233 levels, 699 stars, 46 flagships). Their unique units: the **Blinker** (Mercury; hops sideways without warning, every 2 s in formation and more often in dives) and the **Flare** (the Sun; bursts into a ring of 8 slow shots when destroyed). The finale **Sol** is the only five-phase flagship: each phase brings back tricks from the worlds you've crossed (orbiting plates with Tumbler and Hooper hangars; eruptions, a beam, Stormcells and Sappers; shields with Eclipsers and Smoggers; Neso's arcs with Blinkers; then the core with Flares and a storm). Beating Sol the first time plays the **Mission Complete** ending: a pixel-art screen of your ship heading home to Earth, with the Moon beside it, and MISSION COMPLETE typing out over it in pixel letters; Records then has "Watch the ending". **Classic** now tours the system, a new world every 10 stages (Pluto 1-10, Neptune 11-20 … the Sun 91-100, then round again), with that world's look, enemies, unique unit and flagship names. The **Daily** flies a different world each day, in turn, from 2026-12-24 (days before that stay over Neptune so missions already played don't change). Backdrops: Mercury, cratered and grey, with the Caloris basin, a long scarp, bright hollows and a Sun three times wider than ours; the Sun itself, behind a solar filter (it dims more as you get closer, so enemy shots stay readable), with corona streamers, prominences, granulation, sunspots and a darkened limb. Names and tips use real features again (Discovery Rupes, the Spider, BepiColombo, the Carrington event, Parker's wake, the eight-minute trip of sunlight). Final tuning: the Sun's curve tops out at heat 90 (was 95), swarm stages are capped at heat 90, and Quicksilver was eased toward its target clear rate; Sol, as built, already sits on the Sun's lower target (about 3 in 10).

**Expansion, phase 3 of 4 (2026-12-03):** **Mars, Moon & Earth and Venus** are built, 25 levels each with five flagships and a unique unit: the **Sapper** (Mars; drops a mine in the flight zone on each dive; mines hit the ship, can be shot, and clear after 5 s), the **Eclipser** (the Moon; unseen in the dark until a shot passes close, it fires or it's hit; aimed auto-fire ignores it while hidden) and the **Smogger** (Venus; leaves acid clouds that drift down and hide enemy shots). Backdrops: Mars with Valles Marineris, the three Tharsis volcanoes in a row and Olympus Mons, the north polar cap, a thin blue haze at its edge and Phobos; the Moon growing chapter by chapter, its seas where they really lie on the near side and Tycho's rays, its night side lit faintly blue by earthshine, and Earth farther back, blue with white cloud; Venus, a bright cream cloud deck with the sideways Y its clouds make and its thick air glowing round the edge. Names and tips draw on real features again (Utopia Planitia, Jezero, Hadley Rille, Tranquility, Venera, Maat Mons…).

**Expansion, phase 2 of 4 (2026-11-29):** **Uranus, Saturn and Jupiter** are built, 25 levels each with five flagships and a unique unit: the **Tumbler** (Uranus; rolls side to side in formation and weaves in dives), the **Hooper** (Saturn; two orbiting rings that each stop one shot and grow back) and the **Stormcell** (Jupiter; bends your shots toward itself). Backdrops show the real worlds: Uranus tipped on its side with its thin rings standing on end, a bright pole and Miranda; Saturn's C, B and A rings with the Cassini Division and Encke Gap, the rings' shadow, the north-pole hexagon and orange Titan; Jupiter's belts and zones, the Great Red Spot, white ovals, and Io with its shadow on the clouds. Level, chapter and boss names and tips draw on real features (Verona Rupes, Herschel crater, Kraken Mare, Loki Patera, Valhalla…). A bug where a boss using the "weave" movement without halves got a NaN position was fixed (only the new Uranian bosses used it).

**Expansion, phase 1 of 4 (2026-11-29):** the campaign is now ten worlds, from Pluto to the Sun (plan: `claude/starling-expansion-kickoff.md`). This build has the framework and the first two worlds: **Pluto**, an 8-level tutorial ending with the small boss Charon, and **Neptune**, cut from 45 levels to 25 in three chapters (the Rings 1-10, the Deep 11-20, the Far Reaches 21-25) with bosses Thalassa, Despina, Proteus, Triton and Neso. Naiad (its design became Charon), Galatea, Nereid and Halimede are retired. Bosses are now faction flagships (ship hulls) instead of rock clusters. The other eight worlds are listed and locked as "Coming in a later update". Saves move to v2: campaign stars reset; XP, hints, cosmetics, achievements and records stay.

**Revised 2026-11-28 after Alasdair's first phone playtest:** the stars are drawn every frame (smooth), the ship is 50% faster (5.4 → 8.1 units a tick), and aimed auto-fire was tightened so it stops wasting shots. The bots and every table below were re-run.

**Balance pass, 2026-11-28 (second playtest):** The Rings and The Deep were too easy and most levels gave three stars. The Rings' heat range is now 10-50 (was 5-35) and The Deep's 42-72 (was 30-65), with denser formations (×1.35 and ×1.2, the campaign's `dens`) and two more dive groups in the air at once. Neso's phase 1 was eased (it took all of Alasdair's lives): 8 shields of 5 hits (was 10 of 7), hangars launch 1 Dart every 420 ticks (was 2 every 300), spread turrets fire every 180 ticks (was 120). The accuracy targets were re-derived. Phases 2-4 of Neso are unchanged.

Built 2026-11-27/28 from the kickoff (`claude/starling-kickoff.md` in the Arcade Game Lab project), starting from Drift's folder in the arcade repo (`games/drift`: console UI, multi-touch zone, fixed-timestep loop, the pure `step()` with integer angle tables, spatial hash, particles, saving with a 3-2-1 resume, bots, `core.js`, `build.py`, the test setup). Daily plumbing, hints and the Style screen follow Quintessence; the curated Daily combinations follow Linefall; campaign recipes, linear unlocks and cumulative stars follow Sweep. The Arcade contract follows `claude/arcade-integration.md`.

**Private playable demo:** https://claude.ai/artifact/3br4GteAQjZaFG6PGNa4V7 (`dist/demo.html`)

**For the Arcade build:** game id `starling`, Arcade build file `dist/starling/index.html`, "‹ Arcade" button `#arcadeBtn`, settings button **`#settingsBtn`**, settings screen `#set`. Arcade build page size: 500 KB.

**0.2.1 (Arcade 0.23):** a touch that began on the console can no longer press a button on a sheet that opened under it (`downOnZone` in `src/app.html`).

## What's in v0.2.0
- **Classic:** tours the system, a new world every 10 stages (Pluto first, the Sun at 91-100, then round again), each with its look, enemies, unique unit and flagship names. Easy / Normal / Hard and eight modifiers (Lives 3/1, Power-ups, Enemy speed, Bullet storm, Glass cannon, Roll, Wingman start, Swarm), each with a score multiplier; choices remembered, multiplier and best shown. Endless stages until game over: every 4th stage is a Gauntlet, every 5th a boss assembled from the kit by the run's seed; heat rises each stage. Records: best score and best stage per difficulty, separately for modified runs. Milestones every 5 stages pay XP (25, rising by 5, max 50 each and 200 a run; half when assisted).
- **Campaign:** ten worlds played in order, Pluto → Neptune → Uranus → Saturn → Jupiter → Mars → Moon & Earth → Venus → Mercury → the Sun (`CAMPAIGNS` in `levels.js`). All ten are built (233 levels, 699 stars). Pluto (8 levels: one lesson each — moving and firing, divers, the roll, the leader and power-ups, splitters, bombers and bombs, shields and the Gauntlet — then Charon) and Neptune (25 levels; the roles arrive over its first chapter, the Siren at 3; Gauntlets at 4, 9, 13, 18, 23; twists at 7 No roll, 14 Darkness, 22 One life; four rising stages at 12 and 19; four swarm stages at 24; a boss every 5 levels). Uranus, Saturn and Jupiter follow the same 25-level recipe with their own unique unit at 3 and their own twists (Uranus 7 No power-ups, 14 Bullet storm, 22 Darkness; Saturn 7 No roll, 14 Darkness, 22 One life; Jupiter 7 Bullet storm, 14 No power-ups, 22 One life). Mars, the Moon and Venus too (twists: Mars 7 Darkness, 14 No roll, 22 One life; Moon 7 Darkness, 14 No power-ups, 22 No roll; Venus 7 No roll, 14 Bullet storm, 23 Darkness), and Mercury and the Sun (Mercury 7 Bullet storm, 14 No power-ups, 22 One life; the Sun 7 Bullet storm, 14 No roll, 22 One life). Each world has its own heat curve (Pluto 0-15, Neptune 10-60, Uranus 14-63, Saturn 18-66, Jupiter 22-70, Mars 26-74, Moon 30-78, Venus 34-83, Mercury 38-88, the Sun 45-90). The campaign screen lists the worlds; a world shows its levels under chapter headings. A world opens when the previous world's last level is cleared. So far stars build up across attempts: ★ clear ★ no lives lost ★ accuracy target.
- **Daily Mission:** flies a different world each day, in turn, from 2026-12-24 (`DAILY_WORLDS_FROM`; earlier days stay over Neptune). `STD1|YYYY-MM-DD` picks the type by weekday (Mon Eliminate low heat … Sun Boss high heat), its target, stage seeds and 0-3 modifiers from the curated table. One scored attempt (saved and resumable; "End attempt" uses it up), then unlimited practice that doesn't score. 20 XP, doubled on its release day. Streak, the last 7, the Full Week tracker, and a share line like `Starling Daily · Fri 27 Nov · Boss "Laomedeia-2" · 2:41 · 78% · ★★☆`.
- **The formation:** groups of up to 8 fly in on curved Bézier entry paths (mirrored pairs), loop and settle into a 10-column grid that sways and then breathes. Dives start once it's (mostly) full: enemies peel off in ones, pairs and Nautilus squads, dive on curved attack paths toward you while firing, then loop back to their slots or leave by the bottom and come back in from the top. A soft timer (45 s after the formation fills) makes the rest dive twice as often.
- **Enemies (our own designs; distinct silhouettes):** every world fields the same roles under its faction's own names, look and colours (`units` in each world; `SHAPES_W`/`TYPE_COL_W` in `app.html`). Pluto's Plutonians: Mite, Shard, Warden, Floe, Sleet, Crust (faceted ice machines). Uranians: Gyro, Spindle, Pivot, Twinling, Hailer, Bulwark, and the Tumbler (gyroscopes and wheels around tilted rings). Saturnians: Pebble, Sliver, Herald, Fracture, Hexer, Ringguard, and the Hooper (hexagons and gold ring-bands). Jovians: Cirrus, Bolt, Tempest, Gust, Thunderhead, Anvil, and the Stormcell (clouds, lightning and swirls). Martians: Scrapper, Lancer, Marshal, Cluster, Mortar, Bastion, and the Sapper (rugged war machines). Lunarians: Dustling, Glider, Crescent, Halfmoon, Crater, Regolith, and the Eclipser (pale crescents and craters). Venusians: Wisp, Stinger, Matriarch, Spore, Blister, Carapace, and the Smogger (cloud-wrapped, sulphur and acid green). Mercurians: Spark, Streak, Courier, Droplet, Cinder, Slag, and the Blinker (quicksilver droplets and winged darts). Solarians: Ember, Comet, Sunspot, Fission, Nova, Aegis, and the Flare (blazing discs and flames). Neptune's Neptonians: Krill (arc dive, loops back), Dart (fast straight dive at your position), Nautilus (leader; dives with 2 escorts; always drops a power-up; escorts shot first make it worth 800/1,600), Jelly (splits into two fast Krill), Spout (ice bombs that burst into 5 shards), Shellback (front shell blocks ±42°; hit the side, or while it turns), Siren (tethers and steals your Wingman, carries it up to the formation where it fires at you; destroying the Siren frees it, with a 1,000 bonus). Everything hit mid-dive is worth double.
- **Power-ups:** Spread (12 s), Rapid (12 s), Lance (10 s, pierces, even the Shellback's shell), Shield (no timer), Bomb (Select slot, max 2: clears ordinary shots, damages everything), Wingman (fires with you until hit once). A Nautilus always drops one; others 3%.
- **Bosses from a modular kit** (`src/bosses.js`): core, turrets (aim, spread, fan, ring, sweeping beam with a 1 s telegraph), hangars (units up to a cap), armour plates and orbiting rings, shield generators, arcs, fragments. A phase ends when its vital parts are destroyed; the health bar shows every phase's vital health with a pip at each boundary. Bosses are **faction flagships**: a hull drawn in code from the faction's kit, nose toward the player, with the parts mounted on it (Neptonian: manta-like warships with swept wings and glowing lines; Plutonian: blocky frost-armoured slabs in icy steel). 46 campaign bosses. Mercurians (quicksilver winged darts): Borealis (quick and cold), Hollows (Blinker hangars), Perihelion (orbiting plates, beams), Caloris (eruptions, shields), Quicksilver (4 phases, Blinkers throughout). Solarians (blazing discs with rays): Prominence (small; turrets then core), Chromos (Flare hangars), Corona (orbiting plates, storm), Helios (low line, beams, eruptions, shields), Sol (5 phases, a trick from every world). Martians (riveted rust war hulls with track pods and twin barrels): Deimos (small, fast), Phobos (darts, Sapper hangar, beam), Valles (two halves like canyon walls; a beam down one), Tharsis (three turrets in a row, eruptions, Sappers), Olympus (4 phases, dust storm). Lunarians (pale crescent hulls pitted with craters): Nubium, Crisium (crater-rim plates), Imbrium (Eclipser hangars, shields), Serenity (twin beams), Tranquility (4 phases). Venusians (cloud-wrapped hulls with acid-green vents): Lada, Alpha (shields), Aphrodite (eruptions, Smoggers), Ishtar (low line, beam, winds), Vesper (4 phases, winds). Uranians (crystal-lens hulls with an upright ring): Miranda (patchwork armour), Ariel (beam, Tumbler hangars), Umbriel (orbiting plates, a dark storm, shielded core), Titania (low line, beam, shields), Oberon (4 phases). Saturnians (golden saucers in a ring hull with a hexagonal bridge): Mimas (one great staring core), Enceladus (geysers, Hoopers), Tethys (beam, orbiting plates, shields), Rhea (counter-rotating rings of plates, Hoopers), Titan (4 phases, haze storm). Jovians (massive banded hulls with a red storm-eye reactor): Amalthea (small and fast), Io (volcanic plumes throughout, Stormcells), Europa (three shield generators over the core), Callisto (heavy armour, charges), Ganymede (4 phases, magnetic storm). Neptune's and Pluto's: Charon (Pluto; Naiad's former design), Thalassa (two weaving halves; breaking one enrages the other), Despina (orbiting ring plates; shield generators before the core), Proteus (turret form, hangar form, then it charges down to the flight line), Triton (drifts against the formation's sway; telegraphed geysers; conch blast), Neso (4 phases reusing every trick; a dark storm bends enemy shots in its last). Seeded Daily and Classic bosses take a name from the world they fly in (small moons, regions and features: Neptune's Larissa or Sao, Saturn's Daphnis, the Moon's Nectaris, Mercury's Suisei, the Sun's Penumbra…) with a number.
- **Heat** (0-100) drives everything from one table in `src/heat.js`, with every multiplier, accuracy target and Classic curve beside it.
- **Lives:** 3, an extra life every 30,000 up to 5; losing one clears enemy fire and sends divers home; respawn at the bottom centre with 2 s of protection.
- **Progression:** XP on Sweep's first 10 steps with a reward at every level 2-10; hints on Sweep's counter (5 a day, +1 per level-up, stack to 99); 92 achievements; 35 cosmetics (7 ships, 6 enemy styles, 7 colour themes including the default World colours, which takes the palette of the world being played, 4 trails, 3 shot styles, 3 win effects, 3 soundtracks, 2 sound packs) drawn in their Style cards. Accessibility is never locked: High contrast and Larger enemy shots are settings.
- **Console UI:** Drift's (57% screen, control zone the only in-game touch area; wide console in landscape). The screen is about 0.8 wide to 1 tall and shows the whole field; the flight zone's ceiling is a shimmering band of ring dust. Layouts: D-pad + A/B (default), D-pad only (aimed auto-fire), Thumbstick (left half: the ship follows your drag, relative; right half: hold to fire, double-tap to roll). Select = bomb, Start = pause. Auto-fire On (default on touch) / Hold A / Off. Left-handed swap, Normal/Large buttons, haptics. Keyboard: arrows/WASD, Space, Shift/X, C, P/Esc.
- **Look and sound:** each world draws its own backdrop: Neptune at the field's edge with moving bands, a dark storm and ring arcs, farther away in each chapter; Pluto with its pale heart, Charon close by and the Sun as a far, bright star; Uranus to the Sun as in the phase notes above. The Mission Complete ending is drawn at 128 pixels wide and scaled up, with its own pixel font. Enemies flash and get knocked back; explosions throw debris; boss parts break with shake and a bigger blast; divers whistle; combo popups; a slow-motion moment on a boss's final hit; Darkness twist (only the ship, your shots and enemy muzzle flashes are lit). All sound synthesized: new effects, **Deepwater** (128 BPM, default), **Ice Giant** (level 6), Drift's **Orbit**, a darker boss variant of Deepwater that plays on its own, and an ambience that follows the Music switch. Music layers in as heat rises. Reduce motion / Animations off: no shake or slow motion, fewer particles.
- **Saving:** a run saves on pause, Save & quit, backgrounding and page hide, and resumes with a 3-2-1.
- **Languages:** the i18n watcher; `src/i18n_0_ui.js` (shared rows) and `src/i18n_1_starling.js` (Starling's own), machine-assisted es/fr/de/pt-BR. Level, boss, cosmetic and achievement names stay English.

## Files
```
starling/
  src/app.html          UI, console layout, canvas drawing (Neptune backdrop, sprite-cached enemies, bosses, HUD and boss bar), input, audio, particles
  src/engine.js         the run: ship, roll, fire and volleys, enemies, formation, dives, Wingman/Siren, power-ups, lives, Gauntlet, stages, Daily missions, collisions, bots
  src/paths.js          named entry and Gauntlet paths (Bézier, mirrored), the formation grid
  src/bosses.js         the boss kit and the 46 campaign bosses, seeded bosses
  src/heat.js           the heat table and every multiplier (one place for tuning)
  src/levels.js         the ten worlds (factions, unit names, curves, chapters), Pluto's and the 25-level recipes, tips, accuracy targets, Classic config, the Daily
  src/core.js           save, XP/levels, hints, stars, records, milestones, the Daily, achievements, cosmetics, backup, Arcade contract (no DOM)
  src/i18n_0_ui.js, src/i18n_1_starling.js
  fonts/                Inter, JetBrains Mono (SIL OFL, licences included)
  tests/run.js          node tests/run.js  (QUICK=1 for short sims)
  tests/layout.js       node tests/layout.js  (Playwright + Chrome; python3 build.py first)
  tests/sim.js          node tests/sim.js levels|classic|daily|bosses [N]
  tests/heatcurve.js    lives lost per stage at fixed heats, for tuning heat.js
  tests/daily_pins.json four Daily dates pinned by fingerprint (two before the world tour, a Saturn day and a Sun day)
  tools/missing.js      lists untranslated text in a language
  build.py              python3 build.py -> dist/
  dist/starling/index.html   Arcade build: window.__ARCADE__=1, links ../fonts.css, strict CSP
  dist/standalone.html       single file, fonts inlined, strict CSP
  dist/demo.html             standalone without the CSP meta, for the claude.ai preview
```

## What the Arcade chat does
1. Unzip into `games/starling/` in the arcade repo.
2. Registry entry: `{id:'starling', name:'Starling', desc:'Break the swarm, conquer Neptune',  /* consider 'Fight home from Pluto to the Sun' once more worlds are in */ path:'starling/index.html', prefix:'starling.', art:'starling'}` and `starling` card art (a new avatar for Starling would be number 15).
3. Build step: id `starling`, folder `games/starling`, Arcade build file `dist/starling/index.html`, settings button `#settingsBtn`. A cache part in the service worker, rows in `tests/games_flow.py` (name "Starling", "‹ Arcade" `#arcadeBtn`, settings `#settingsBtn`, settings screen `#set`) and `tests/offline_test.py`.
4. Run the import check (should print `ok, nothing to fix`: it leaves through `leaveTo(url)` with `location.replace` and handles `#game-settings`), Arcade's flow and offline tests, and `node tests/run.js` for every game.
5. Republish the Arcade demo. No push until Alasdair says so.

## Arcade contract, as implemented
- **Storage:** writes `starling.v1` and, in Arcade mode only, `arcade.summary.starling`. Reads `arcade.v1`, never writes it. A one-off `starling.probe` is written and removed at start-up.
- **Arcade mode:** `const ARCADE=!!window.__ARCADE__`. After the save loads, `appearance, motion, sfx, music, haptics, fullscreen, cb, lefty, lang` and `.name` come from `arcade.v1` in memory only (`P`), re-read on `pageshow`. The Arcade's colourblind setting also turns on the game's high contrast.
- **Summary:** 300 ms after each save, immediately when leaving, and on page hide: `{v:1, game:'starling', ver:'0.2.0', level, maxLevel:10, xp, xpLevel, xpNext, ach:[[name,desc,done]×92], hi:[['Best Classic stage',…],['Campaign stars','n/549'],['Bosses defeated','k/36']] (both totals grow as worlds are added), last}`.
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

### Campaign (casual: 8 runs a level with aimed auto-fire; strong: 2 runs; 2026-11-29, later worlds as built, Mercury and the Sun 2026-12-03)
| Level | Name | Casual clears | Lives lost (median) | No lives lost (★2) | Accuracy (median) | Target | Winning runs reaching it | All 3 stars | Strong clears | Casual time (median) |
|---|---|---|---|---|---|---|---|---|---|---|
| pl1 | Arrival | 8/8 | 0 | 100% | 87% | 70% | 100% | 100% | 2/2 | 0:10 |
| pl2 | Thin Ice | 8/8 | 0 | 100% | 91% | 70% | 100% | 100% | 2/2 | 0:21 |
| pl3 | Roll Call | 8/8 | 0 | 100% | 91% | 70% | 100% | 100% | 2/2 | 0:22 |
| pl4 | Supply Line | 8/8 | 0 | 100% | 95% | 70% | 100% | 100% | 2/2 | 0:28 |
| pl5 | Cracks | 8/8 | 0 | 100% | 95% | 70% | 100% | 100% | 2/2 | 0:26 |
| pl6 | Hailstones | 8/8 | 0 | 100% | 91% | 70% | 100% | 100% | 2/2 | 0:28 |
| pl7 | Hard Crust | 8/8 | 0 | 100% | 87% | 70% | 100% | 100% | 2/2 | 0:32 |
| pl8 | Charon | 8/8 | 0 | 88% | 73% | 70% | 88% | 88% | 2/2 | 0:27 |
| ne1 | First Light | 8/8 | 0 | 100% | 100% | 90% | 75% | 75% | 2/2 | 0:14 |
| ne2 | Ring Dust | 8/8 | 0 | 100% | 83% | 80% | 50% | 50% | 2/2 | 0:21 |
| ne3 | Siren Song | 8/8 | 0 | 100% | 86% | 85% | 50% | 50% | 2/2 | 0:35 |
| ne4 | Shepherd Moons | 8/8 | 0 | 100% | 91% | 90% | 100% | 100% | 2/2 | 0:14 |
| ne5 | Thalassa | 8/8 | 0 | 100% | 96% | 90% | 100% | 100% | 2/2 | 0:28 |
| ne6 | Spiral Shells | 8/8 | 0 | 88% | 95% | 90% | 88% | 75% | 2/2 | 0:37 |
| ne7 | Standing Ground | 8/8 | 0 | 88% | 92% | 90% | 100% | 88% | 2/2 | 0:32 |
| ne8 | Through the Arcs | 8/8 | 0 | 100% | 82% | 80% | 75% | 75% | 2/2 | 1:01 |
| ne9 | Ringfall | 8/8 | 0 | 75% | 80% | 80% | 50% | 38% | 2/2 | 0:37 |
| ne10 | Despina | 8/8 | 1 | 50% | 93% | 90% | 88% | 50% | 2/2 | 0:46 |
| ne11 | Undertow | 8/8 | 0 | 88% | 88% | 85% | 88% | 88% | 2/2 | 0:51 |
| ne12 | Pressure | 8/8 | 0 | 88% | 90% | 90% | 50% | 38% | 2/2 | 1:12 |
| ne13 | Current Run | 8/8 | 0 | 100% | 87% | 85% | 100% | 100% | 2/2 | 0:16 |
| ne14 | Lights Out | 8/8 | 0 | 88% | 89% | 85% | 50% | 50% | 2/2 | 0:49 |
| ne15 | Proteus | 8/8 | 0 | 88% | 95% | 90% | 100% | 88% | 2/2 | 0:46 |
| ne16 | Bloom | 8/8 | 0 | 100% | 89% | 85% | 50% | 50% | 2/2 | 0:37 |
| ne17 | Squall | 8/8 | 0 | 100% | 90% | 85% | 75% | 75% | 2/2 | 0:55 |
| ne18 | Rip Current | 8/8 | 0 | 100% | 93% | 90% | 88% | 88% | 2/2 | 0:36 |
| ne19 | The Great Dark Spot | 7/8 | 0 | 75% | 88% | 85% | 57% | 38% | 2/2 | 1:09 |
| ne20 | Triton | 6/8 | 2 | 13% | 97% | 90% | 100% | 13% | 2/2 | 1:00 |
| ne21 | Long Orbit | 8/8 | 0 | 88% | 92% | 90% | 63% | 50% | 2/2 | 0:51 |
| ne22 | Last Chance | 7/8 | 0 | 88% | 92% | 90% | 71% | 63% | 2/2 | 0:22 |
| ne23 | Night Side | 8/8 | 0 | 100% | 91% | 90% | 75% | 75% | 2/2 | 0:45 |
| ne24 | The Long Dark | 7/8 | 1 | 50% | 81% | 80% | 71% | 50% | 2/2 | 1:05 |
| ne25 | Neso | 5/8 | 2 | 13% | 84% | 80% | 100% | 13% | 2/2 | 1:42 |
| ur1 | Cold Approach | 8/8 | 0 | 100% | 94% | 90% | 63% | 63% | 2/2 | 0:14 |
| ur2 | Methane Blue | 8/8 | 0 | 100% | 78% | 75% | 63% | 63% | 2/2 | 0:31 |
| ur3 | Sideways Spin | 8/8 | 0 | 88% | 81% | 80% | 88% | 75% | 2/2 | 0:32 |
| ur4 | Epsilon Ring | 8/8 | 0 | 100% | 77% | 75% | 100% | 100% | 2/2 | 0:18 |
| ur5 | Miranda | 8/8 | 0 | 100% | 93% | 90% | 100% | 100% | 2/2 | 0:22 |
| ur6 | Verona Rupes | 8/8 | 0 | 100% | 95% | 90% | 100% | 100% | 2/2 | 0:39 |
| ur7 | Ninety-Eight Degrees | 8/8 | 0 | 88% | 88% | 85% | 100% | 88% | 2/2 | 0:42 |
| ur8 | Long Polar Night | 8/8 | 0 | 88% | 90% | 90% | 63% | 50% | 2/2 | 0:52 |
| ur9 | Ring Dance | 8/8 | 0 | 100% | 91% | 90% | 50% | 50% | 2/2 | 0:33 |
| ur10 | Ariel | 8/8 | 1 | 50% | 96% | 90% | 100% | 50% | 2/2 | 0:37 |
| ur11 | Herschel's Comet | 8/8 | 0 | 100% | 78% | 75% | 88% | 88% | 2/2 | 0:41 |
| ur12 | Diamond Rain | 8/8 | 0 | 88% | 83% | 80% | 50% | 50% | 2/2 | 1:12 |
| ur13 | Dark Ice | 8/8 | 0 | 100% | 95% | 90% | 100% | 100% | 2/2 | 0:14 |
| ur14 | Polar Hood | 8/8 | 1 | 50% | 82% | 80% | 63% | 38% | 2/2 | 1:03 |
| ur15 | Umbriel | 8/8 | 0 | 100% | 89% | 85% | 100% | 100% | 2/2 | 0:50 |
| ur16 | Wunda | 8/8 | 0 | 100% | 87% | 85% | 75% | 75% | 2/2 | 0:31 |
| ur17 | The Coldest Sky | 8/8 | 0 | 63% | 81% | 80% | 63% | 38% | 2/2 | 0:58 |
| ur18 | Upright Rings | 8/8 | 0 | 75% | 87% | 85% | 63% | 38% | 2/2 | 0:32 |
| ur19 | Twenty-Year Summer | 7/8 | 0 | 75% | 85% | 80% | 71% | 63% | 2/2 | 1:08 |
| ur20 | Titania | 8/8 | 1 | 38% | 98% | 90% | 100% | 38% | 2/2 | 0:57 |
| ur21 | Messina Chasma | 8/8 | 0 | 75% | 80% | 80% | 50% | 38% | 2/2 | 0:58 |
| ur22 | Last Light | 7/8 | 0 | 63% | 90% | 90% | 71% | 38% | 2/2 | 0:52 |
| ur23 | The Crooked Field | 8/8 | 0 | 75% | 86% | 85% | 50% | 50% | 2/2 | 0:56 |
| ur24 | Ice Giant Storm | 6/8 | 1 | 25% | 88% | 85% | 67% | 13% | 2/2 | 1:18 |
| ur25 | Oberon | 3/8 | 3 | 25% | 88% | 85% | 100% | 25% | 2/2 | 1:27 |
| sa1 | Golden Hour | 8/8 | 0 | 100% | 97% | 90% | 88% | 88% | 2/2 | 0:15 |
| sa2 | Lighter Than Water | 8/8 | 0 | 100% | 74% | 70% | 88% | 88% | 2/2 | 0:32 |
| sa3 | Prometheus | 8/8 | 0 | 88% | 95% | 90% | 100% | 88% | 2/2 | 0:39 |
| sa4 | Ring Plane Crossing | 8/8 | 0 | 100% | 88% | 85% | 100% | 100% | 2/2 | 0:14 |
| sa5 | Mimas | 8/8 | 0 | 63% | 94% | 90% | 100% | 63% | 2/2 | 0:20 |
| sa6 | Herschel Crater | 8/8 | 0 | 75% | 93% | 90% | 88% | 75% | 2/2 | 0:39 |
| sa7 | Cassini Division | 8/8 | 0 | 63% | 95% | 90% | 63% | 38% | 2/2 | 0:37 |
| sa8 | Spokes | 8/8 | 0 | 100% | 87% | 85% | 75% | 75% | 2/2 | 1:01 |
| sa9 | The F Ring | 8/8 | 0 | 75% | 92% | 90% | 75% | 63% | 2/2 | 0:37 |
| sa10 | Enceladus | 8/8 | 0 | 75% | 97% | 90% | 100% | 75% | 2/2 | 0:42 |
| sa11 | Tiger Stripes | 8/8 | 0 | 88% | 86% | 85% | 50% | 38% | 2/2 | 0:53 |
| sa12 | The Hexagon | 8/8 | 0 | 75% | 90% | 90% | 50% | 50% | 2/2 | 1:12 |
| sa13 | Encke Gap | 8/8 | 0 | 100% | 88% | 85% | 100% | 100% | 2/2 | 0:16 |
| sa14 | The Long Season | 8/8 | 0 | 75% | 93% | 90% | 63% | 50% | 2/2 | 0:56 |
| sa15 | Tethys | 8/8 | 0 | 63% | 88% | 85% | 100% | 63% | 2/2 | 0:49 |
| sa16 | Ithaca Chasma | 8/8 | 0 | 100% | 86% | 85% | 50% | 50% | 2/2 | 0:34 |
| sa17 | Odysseus | 8/8 | 0 | 75% | 87% | 85% | 63% | 38% | 2/2 | 0:48 |
| sa18 | Two-Faced Iapetus | 8/8 | 0 | 88% | 90% | 85% | 88% | 75% | 2/2 | 0:41 |
| sa19 | The Great White Spot | 8/8 | 0 | 75% | 88% | 85% | 50% | 50% | 2/2 | 1:00 |
| sa20 | Rhea | 7/8 | 1 | 50% | 96% | 90% | 100% | 50% | 2/2 | 1:16 |
| sa21 | Methane Seas | 8/8 | 1 | 50% | 89% | 85% | 75% | 38% | 2/2 | 1:03 |
| sa22 | Kraken Mare | 7/8 | 0 | 88% | 80% | 80% | 43% | 38% | 2/2 | 0:13 |
| sa23 | Orange Haze | 7/8 | 1 | 38% | 88% | 85% | 71% | 25% | 2/2 | 0:50 |
| sa24 | Under the Clouds | 7/8 | 1 | 50% | 88% | 85% | 100% | 50% | 2/2 | 1:12 |
| sa25 | Titan | 5/8 | 2 | 13% | 90% | 90% | 60% | 13% | 2/2 | 1:27 |
| ju1 | King of Planets | 8/8 | 0 | 100% | 85% | 80% | 100% | 100% | 2/2 | 0:13 |
| ju2 | Cloud Belts | 8/8 | 0 | 100% | 75% | 75% | 50% | 50% | 2/2 | 0:26 |
| ju3 | Zones and Belts | 8/8 | 0 | 100% | 92% | 90% | 63% | 63% | 2/2 | 0:42 |
| ju4 | Jet Streams | 8/8 | 0 | 100% | 90% | 90% | 100% | 100% | 2/2 | 0:16 |
| ju5 | Amalthea | 8/8 | 0 | 75% | 65% | 65% | 50% | 38% | 2/2 | 0:42 |
| ju6 | Lightning | 8/8 | 0 | 88% | 93% | 90% | 100% | 88% | 2/2 | 0:46 |
| ju7 | Ammonia Ice | 8/8 | 0 | 75% | 89% | 85% | 75% | 63% | 2/2 | 0:41 |
| ju8 | Ten-Hour Day | 8/8 | 0 | 63% | 84% | 80% | 88% | 50% | 2/2 | 1:10 |
| ju9 | The Faint Rings | 8/8 | 0 | 88% | 90% | 90% | 50% | 50% | 2/2 | 0:38 |
| ju10 | Io | 8/8 | 1 | 50% | 98% | 90% | 100% | 50% | 2/2 | 0:37 |
| ju11 | Loki Patera | 8/8 | 0 | 75% | 87% | 85% | 50% | 38% | 2/2 | 1:04 |
| ju12 | Tvashtar | 7/8 | 1 | 25% | 89% | 85% | 57% | 25% | 2/2 | 1:17 |
| ju13 | Sulphur Snow | 8/8 | 0 | 100% | 77% | 75% | 100% | 100% | 2/2 | 0:15 |
| ju14 | The Red Spot | 8/8 | 0 | 63% | 92% | 90% | 63% | 50% | 2/2 | 1:09 |
| ju15 | Europa | 8/8 | 0 | 63% | 92% | 90% | 100% | 63% | 2/2 | 0:58 |
| ju16 | Under the Ice | 8/8 | 0 | 88% | 90% | 85% | 75% | 63% | 2/2 | 0:39 |
| ju17 | Conamara Chaos | 7/8 | 0 | 63% | 87% | 85% | 71% | 50% | 2/2 | 0:48 |
| ju18 | Valhalla | 8/8 | 0 | 63% | 91% | 90% | 75% | 50% | 2/2 | 0:41 |
| ju19 | Radiation Belts | 7/8 | 0 | 63% | 84% | 80% | 86% | 50% | 2/2 | 1:06 |
| ju20 | Callisto | 7/8 | 1 | 25% | 95% | 90% | 100% | 25% | 2/2 | 1:02 |
| ju21 | Magnetosphere | 8/8 | 0 | 100% | 90% | 90% | 50% | 50% | 2/2 | 0:55 |
| ju22 | Galileo's Moons | 5/8 | 0 | 63% | 98% | 90% | 100% | 63% | 2/2 | 0:21 |
| ju23 | Aurora | 8/8 | 0 | 63% | 86% | 85% | 63% | 38% | 2/2 | 0:57 |
| ju24 | The Storm Below | 7/8 | 2 | 25% | 85% | 80% | 100% | 25% | 2/2 | 1:22 |
| ju25 | Ganymede | 5/8 | 2 | 0% | 93% | 90% | 60% | 0% | 2/2 | 1:31 |
| ma1 | Red Planet | 8/8 | 0 | 100% | 92% | 90% | 50% | 50% | 2/2 | 0:16 |
| ma2 | Thin Air | 8/8 | 0 | 88% | 86% | 85% | 63% | 50% | 2/2 | 0:33 |
| ma3 | Utopia Planitia | 8/8 | 0 | 88% | 91% | 90% | 75% | 63% | 2/2 | 0:35 |
| ma4 | Dust Devils | 8/8 | 0 | 100% | 82% | 80% | 100% | 100% | 2/2 | 0:17 |
| ma5 | Deimos | 7/8 | 1 | 38% | 78% | 75% | 86% | 38% | 2/2 | 0:39 |
| ma6 | Acidalia | 8/8 | 0 | 75% | 93% | 90% | 88% | 63% | 2/2 | 0:45 |
| ma7 | Blue Sunset | 8/8 | 0 | 63% | 90% | 85% | 88% | 50% | 2/2 | 0:38 |
| ma8 | Gale Crater | 8/8 | 0 | 88% | 87% | 85% | 75% | 63% | 2/2 | 1:14 |
| ma9 | Stickney | 8/8 | 0 | 75% | 89% | 85% | 63% | 50% | 2/2 | 0:31 |
| ma10 | Phobos | 8/8 | 1 | 38% | 65% | 65% | 50% | 13% | 2/2 | 1:26 |
| ma11 | Hellas Basin | 8/8 | 0 | 100% | 90% | 90% | 50% | 50% | 2/2 | 0:55 |
| ma12 | Jezero | 8/8 | 0 | 88% | 90% | 85% | 88% | 75% | 2/2 | 1:11 |
| ma13 | Global Dust Storm | 8/8 | 0 | 100% | 92% | 90% | 63% | 63% | 2/2 | 0:18 |
| ma14 | Noctis Labyrinthus | 8/8 | 0 | 100% | 86% | 85% | 50% | 50% | 2/2 | 0:54 |
| ma15 | Valles | 8/8 | 0 | 88% | 97% | 90% | 100% | 88% | 2/2 | 0:39 |
| ma16 | Syrtis Major | 7/8 | 1 | 50% | 90% | 90% | 43% | 25% | 2/2 | 0:41 |
| ma17 | Arsia Mons | 8/8 | 0 | 63% | 85% | 80% | 88% | 63% | 2/2 | 0:50 |
| ma18 | Pavonis Mons | 8/8 | 1 | 50% | 84% | 80% | 88% | 38% | 2/2 | 0:40 |
| ma19 | Ascraeus Mons | 8/8 | 1 | 0% | 88% | 85% | 63% | 0% | 2/2 | 1:22 |
| ma20 | Tharsis | 8/8 | 0 | 63% | 96% | 90% | 100% | 63% | 2/2 | 0:53 |
| ma21 | Polar Cap | 7/8 | 1 | 50% | 88% | 85% | 71% | 25% | 2/2 | 0:48 |
| ma22 | Elysium | 5/8 | 0 | 63% | 82% | 80% | 60% | 38% | 2/2 | 0:16 |
| ma23 | Long Shadows | 7/8 | 1 | 50% | 84% | 80% | 71% | 38% | 2/2 | 1:03 |
| ma24 | Roof of the World | 6/8 | 2 | 13% | 84% | 80% | 67% | 0% | 2/2 | 1:19 |
| ma25 | Olympus | 4/8 | 3 | 0% | 94% | 90% | 100% | 0% | 2/2 | 1:28 |
| mo1 | Earthrise | 8/8 | 0 | 100% | 90% | 85% | 100% | 100% | 2/2 | 0:13 |
| mo2 | Earthshine | 8/8 | 0 | 88% | 74% | 70% | 63% | 50% | 2/2 | 0:31 |
| mo3 | Shadowed Craters | 8/8 | 0 | 88% | 90% | 85% | 63% | 50% | 2/2 | 0:48 |
| mo4 | Lunar Highlands | 8/8 | 0 | 100% | 85% | 85% | 100% | 100% | 2/2 | 0:16 |
| mo5 | Nubium | 8/8 | 0 | 88% | 90% | 85% | 100% | 88% | 2/2 | 0:19 |
| mo6 | Copernicus | 8/8 | 0 | 75% | 88% | 85% | 75% | 63% | 2/2 | 0:40 |
| mo7 | New Moon | 7/8 | 0 | 63% | 94% | 90% | 86% | 63% | 2/2 | 0:39 |
| mo8 | Tycho's Rays | 8/8 | 0 | 63% | 85% | 85% | 75% | 50% | 2/2 | 1:13 |
| mo9 | Ocean of Storms | 8/8 | 0 | 100% | 91% | 90% | 50% | 50% | 2/2 | 0:34 |
| mo10 | Crisium | 8/8 | 0 | 75% | 89% | 85% | 100% | 75% | 2/2 | 0:50 |
| mo11 | The Far Side | 8/8 | 0 | 75% | 85% | 80% | 75% | 50% | 2/2 | 1:00 |
| mo12 | Tidal Lock | 8/8 | 0 | 63% | 92% | 90% | 63% | 25% | 2/2 | 1:12 |
| mo13 | Rilles | 8/8 | 0 | 100% | 93% | 90% | 100% | 100% | 2/2 | 0:16 |
| mo14 | Lunar Night | 7/8 | 1 | 38% | 92% | 90% | 86% | 38% | 2/2 | 1:11 |
| mo15 | Imbrium | 7/8 | 0 | 63% | 94% | 90% | 100% | 63% | 2/2 | 0:57 |
| mo16 | South Pole | 8/8 | 0 | 63% | 91% | 90% | 50% | 25% | 2/2 | 0:42 |
| mo17 | Shackleton | 7/8 | 1 | 38% | 90% | 85% | 71% | 25% | 2/2 | 0:54 |
| mo18 | Moonquake | 8/8 | 0 | 100% | 93% | 90% | 75% | 75% | 2/2 | 0:30 |
| mo19 | Ice in the Dark | 8/8 | 2 | 25% | 88% | 85% | 100% | 25% | 2/2 | 1:23 |
| mo20 | Serenity | 8/8 | 1 | 13% | 97% | 90% | 100% | 13% | 2/2 | 1:03 |
| mo21 | Apennine Mountains | 7/8 | 1 | 25% | 84% | 80% | 43% | 25% | 2/2 | 0:57 |
| mo22 | Hadley Rille | 6/8 | 1 | 25% | 90% | 85% | 100% | 25% | 2/2 | 0:53 |
| mo23 | Eagle | 7/8 | 1 | 25% | 86% | 85% | 43% | 13% | 2/2 | 0:57 |
| mo24 | Footprints | 4/8 | 3 | 13% | 89% | 85% | 25% | 0% | 2/2 | 1:08 |
| mo25 | Tranquility | 5/8 | 2 | 0% | 94% | 90% | 100% | 0% | 2/2 | 1:32 |
| ve1 | Morning Star | 8/8 | 0 | 100% | 80% | 75% | 100% | 100% | 2/2 | 0:16 |
| ve2 | Acid Clouds | 8/8 | 0 | 75% | 78% | 75% | 75% | 50% | 2/2 | 0:30 |
| ve3 | Sulphuric Rain | 8/8 | 0 | 75% | 94% | 90% | 88% | 63% | 2/2 | 0:46 |
| ve4 | Super-Rotation | 8/8 | 0 | 100% | 85% | 85% | 100% | 100% | 2/2 | 0:16 |
| ve5 | Lada | 8/8 | 0 | 100% | 94% | 90% | 100% | 100% | 2/2 | 0:18 |
| ve6 | The Y Cloud | 8/8 | 1 | 50% | 90% | 85% | 100% | 50% | 2/2 | 0:46 |
| ve7 | Backwards Sunrise | 7/8 | 1 | 38% | 93% | 90% | 43% | 25% | 2/2 | 0:44 |
| ve8 | Greenhouse | 7/8 | 0 | 75% | 85% | 80% | 86% | 63% | 2/2 | 1:01 |
| ve9 | Ninety Atmospheres | 8/8 | 1 | 50% | 87% | 85% | 63% | 25% | 2/2 | 0:39 |
| ve10 | Alpha | 8/8 | 1 | 50% | 98% | 90% | 100% | 50% | 2/2 | 0:42 |
| ve11 | Longer Than a Year | 8/8 | 0 | 75% | 89% | 85% | 75% | 63% | 2/2 | 1:12 |
| ve12 | Pancake Domes | 7/8 | 1 | 25% | 87% | 85% | 71% | 25% | 2/2 | 1:20 |
| ve13 | Phases | 8/8 | 0 | 100% | 89% | 85% | 100% | 100% | 2/2 | 0:16 |
| ve14 | Hottest Planet | 7/8 | 0 | 63% | 81% | 80% | 43% | 25% | 2/2 | 0:43 |
| ve15 | Aphrodite | 7/8 | 1 | 50% | 98% | 90% | 100% | 50% | 2/2 | 0:47 |
| ve16 | Venera | 7/8 | 1 | 38% | 84% | 80% | 86% | 25% | 2/2 | 0:42 |
| ve17 | Maat Mons | 8/8 | 0 | 63% | 90% | 90% | 50% | 50% | 2/2 | 0:48 |
| ve18 | Ashen Light | 8/8 | 0 | 75% | 87% | 85% | 63% | 50% | 2/2 | 0:32 |
| ve19 | Coronae | 6/8 | 2 | 25% | 87% | 85% | 50% | 13% | 2/2 | 1:14 |
| ve20 | Ishtar | 8/8 | 1 | 38% | 97% | 90% | 100% | 38% | 2/2 | 0:58 |
| ve21 | Maxwell Montes | 7/8 | 0 | 63% | 87% | 85% | 71% | 38% | 2/2 | 0:52 |
| ve22 | Transit | 5/8 | 2 | 13% | 89% | 85% | 80% | 13% | 2/2 | 1:09 |
| ve23 | Under the Veil | 7/8 | 0 | 63% | 87% | 85% | 57% | 25% | 2/2 | 0:55 |
| ve24 | Furnace | 5/8 | 3 | 13% | 86% | 85% | 80% | 13% | 2/2 | 1:12 |
| ve25 | Vesper | 3/8 | 3 | 0% | 94% | 90% | 100% | 0% | 2/2 | 1:25 |
| me1 | Swift Messenger | 8/8 | 0 | 75% | 90% | 90% | 50% | 38% | 2/2 | 0:16 |
| me2 | Closest to the Sun | 8/8 | 0 | 100% | 84% | 80% | 63% | 63% | 2/2 | 0:28 |
| me3 | Twin Sunrise | 8/8 | 1 | 38% | 84% | 80% | 100% | 38% | 2/2 | 0:43 |
| me4 | Bright Rays | 8/8 | 0 | 100% | 86% | 85% | 100% | 100% | 2/2 | 0:16 |
| me5 | Borealis | 8/8 | 0 | 63% | 68% | 65% | 75% | 63% | 2/2 | 0:41 |
| me6 | Ice at the Poles | 8/8 | 1 | 0% | 95% | 90% | 100% | 0% | 2/2 | 0:49 |
| me7 | Hot Poles | 7/8 | 1 | 25% | 92% | 90% | 57% | 25% | 2/2 | 0:37 |
| me8 | Three Spins, Two Years | 6/8 | 0 | 63% | 87% | 85% | 50% | 25% | 2/2 | 1:14 |
| me9 | Discovery Rupes | 8/8 | 1 | 38% | 79% | 75% | 63% | 13% | 2/2 | 0:35 |
| me10 | Hollows | 7/8 | 2 | 38% | 66% | 65% | 43% | 13% | 2/2 | 1:24 |
| me11 | Shrinking World | 8/8 | 1 | 50% | 86% | 85% | 63% | 38% | 2/2 | 0:54 |
| me12 | Iron Heart | 6/8 | 1 | 38% | 90% | 90% | 50% | 25% | 2/2 | 1:20 |
| me13 | The Spider | 8/8 | 0 | 100% | 85% | 85% | 63% | 63% | 2/2 | 0:15 |
| me14 | The Long Day | 6/8 | 1 | 0% | 88% | 85% | 83% | 0% | 2/2 | 1:11 |
| me15 | Perihelion | 7/8 | 0 | 63% | 95% | 90% | 86% | 50% | 2/2 | 0:58 |
| me16 | Einstein's Orbit | 6/8 | 2 | 38% | 87% | 85% | 67% | 25% | 2/2 | 0:45 |
| me17 | Weird Terrain | 6/8 | 1 | 38% | 82% | 80% | 33% | 13% | 2/2 | 0:54 |
| me18 | Terminator Line | 8/8 | 0 | 63% | 87% | 85% | 63% | 25% | 2/2 | 0:38 |
| me19 | Messenger | 4/8 | 3 | 13% | 84% | 80% | 75% | 0% | 2/2 | 1:23 |
| me20 | Caloris | 6/8 | 1 | 0% | 90% | 85% | 100% | 0% | 2/2 | 1:23 |
| me21 | BepiColombo | 5/8 | 2 | 0% | 85% | 85% | 40% | 0% | 2/2 | 0:49 |
| me22 | Four Hundred Degrees | 2/8 | 1 | 25% | 80% | 80% | 100% | 25% | 2/2 | 0:21 |
| me23 | Sunward | 5/8 | 2 | 0% | 88% | 85% | 80% | 0% | 2/2 | 1:00 |
| me24 | The Glare | 3/8 | 3 | 0% | 89% | 85% | 67% | 0% | 2/2 | 1:19 |
| me25 | Quicksilver | 2/8 | 3 | 13% | 81% | 80% | 50% | 0% | 2/2 | 1:55 |
| su1 | Eight Minutes | 8/8 | 0 | 75% | 90% | 90% | 50% | 50% | 2/2 | 0:18 |
| su2 | Solar Wind | 8/8 | 0 | 63% | 83% | 80% | 63% | 25% | 2/2 | 0:29 |
| su3 | First Flare | 8/8 | 0 | 88% | 90% | 90% | 50% | 50% | 2/2 | 0:42 |
| su4 | Granulation | 8/8 | 0 | 100% | 78% | 75% | 88% | 88% | 2/2 | 0:16 |
| su5 | Prominence | 7/8 | 1 | 38% | 94% | 90% | 100% | 38% | 2/2 | 0:25 |
| su6 | Sunspots | 8/8 | 0 | 75% | 94% | 90% | 100% | 75% | 2/2 | 0:40 |
| su7 | Solar Maximum | 8/8 | 1 | 50% | 94% | 90% | 88% | 38% | 2/2 | 0:37 |
| su8 | Helium | 7/8 | 2 | 25% | 87% | 85% | 43% | 0% | 2/2 | 1:15 |
| su9 | Spicules | 8/8 | 0 | 75% | 82% | 80% | 75% | 50% | 2/2 | 0:40 |
| su10 | Chromos | 8/8 | 0 | 63% | 95% | 90% | 100% | 63% | 2/2 | 0:51 |
| su11 | Magnetic Loops | 8/8 | 1 | 38% | 88% | 85% | 75% | 25% | 2/2 | 0:50 |
| su12 | Coronal Rain | 8/8 | 0 | 75% | 92% | 90% | 50% | 38% | 2/2 | 1:08 |
| su13 | Sunspot Cycle | 8/8 | 0 | 100% | 79% | 75% | 100% | 100% | 2/2 | 0:14 |
| su14 | Carrington | 8/8 | 1 | 38% | 89% | 85% | 50% | 25% | 2/2 | 0:56 |
| su15 | Corona | 8/8 | 1 | 50% | 94% | 90% | 100% | 50% | 2/2 | 1:06 |
| su16 | Million Degrees | 8/8 | 1 | 13% | 89% | 85% | 75% | 13% | 2/2 | 0:40 |
| su17 | Mass Ejection | 6/8 | 1 | 50% | 88% | 85% | 67% | 38% | 2/2 | 0:48 |
| su18 | Parker's Wake | 8/8 | 0 | 75% | 88% | 85% | 50% | 38% | 2/2 | 0:34 |
| su19 | Supergranules | 5/8 | 2 | 25% | 84% | 80% | 100% | 25% | 2/2 | 1:02 |
| su20 | Helios | 7/8 | 1 | 38% | 98% | 90% | 100% | 38% | 2/2 | 1:02 |
| su21 | Photosphere | 5/8 | 1 | 38% | 86% | 85% | 80% | 38% | 2/2 | 0:57 |
| su22 | Ninety-Nine Percent | 7/8 | 0 | 88% | 94% | 90% | 57% | 50% | 2/2 | 0:19 |
| su23 | Convection Zone | 5/8 | 2 | 13% | 84% | 80% | 60% | 13% | 2/2 | 0:59 |
| su24 | Heart of the Sun | 3/8 | 3 | 0% | 91% | 90% | 33% | 0% | 2/2 | 1:32 |
| su25 | Sol | 3/10 | 3 | 0% | 87% | 85% | 67% | 0% | 7/8 | 2:34 |

- **Accuracy targets (third star):** per level (`ACC_LEVEL` in `levels.js`), the casual bot's median accuracy rounded down to 5% and capped at 90%; on Pluto (the tutorial) capped at 70%. they mostly run 80-90%; players who fire by hand will find them hard. `ACC_TARGETS` in `heat.js` stays as the fallback for levels not yet measured.
- **Three stars:** the casual bot earns all three on about 98% of Pluto attempts (a tutorial), 63% on Neptune, 61% on Uranus, 59% on Saturn, 54% on Jupiter, 46% on Mars, 48% on the Moon, 46% on Venus, 26% on Mercury and 39% on the Sun.
- **Boss time targets** (Speedkill and the Daily boss's target): the casual bot's median clear time × 1.25, rounded to 5 s: Charon 0:35, Thalassa 0:35, Despina 1:00, Proteus 1:00, Triton 1:15, Neso 2:10; Miranda 0:30, Ariel 0:45, Umbriel 1:05, Titania 1:10, Oberon 1:50; Mimas 0:25, Enceladus 0:55, Tethys 1:00, Rhea 1:35, Titan 1:50; Amalthea 0:55, Io 0:45, Europa 1:15, Callisto 1:20, Ganymede 1:55; Deimos 0:50, Phobos 1:50, Valles 0:50, Tharsis 1:05, Olympus 1:50; Nubium 0:25, Crisium 1:05, Imbrium 1:10, Serenity 1:20, Tranquility 1:55; Lada 0:25, Alpha 0:55, Aphrodite 1:00, Ishtar 1:15, Vesper 1:45; Borealis 0:50, Hollows 1:45, Perihelion 1:15, Caloris 1:45, Quicksilver 2:25; Prominence 0:30, Chromos 1:05, Corona 1:25, Helios 1:20, Sol 3:15. Seeded bosses: 12 s + 0.5 s per point of vital health + 5 s a phase.
- **Targets met** (expansion kickoff): Pluto is cleared every time. Neptune: the casual bot clears levels 1-18 every time, levels 19-25 in 5-8 of 8 (Triton 6, Neso 5); Uranus, Saturn and Jupiter: levels 1-15 cleared every time; levels 20-25 in 6-8 of 8; the finales Oberon 3/8, Titan 5/8, Ganymede 5/8. Mars, the Moon and Venus: levels 1-15 cleared 7-8 of 8; levels 20-25 4-8 of 8; the finales Olympus 4/8, Tranquility 5/8, Vesper 3/8. Mercury and the Sun: levels 1-16 cleared 6-8 of 8; levels 17-25 2-8 of 8; level 24 (four swarm stages) 3/8 on both, Mercury's One life level 2/8; the finales Quicksilver 3/10 and Sol 3/10 (the kickoff's targets: about 4 in 10, and about 3 in 10 for the Sun's last boss). The strong bot clears all 233 levels; Sol is its hardest, won in 7 of 8 runs. Neptune now peaks at heat 60 (it used to run to 95), as the first of nine worlds; later worlds climb higher.


### Classic (5 runs each, median stage reached; 2026-12-03, touring the worlds)
| Difficulty | Casual (median stage) | Strong (median stage) |
|---|---|---|
| Easy | 17 (21, 17, 15, 17, 17) | 35 (37, 35, 29, 22, 37) |
| Normal | 10 (9, 10, 14, 7, 10) | 21 (18, 40, 26, 21, 21) |
| Hard | 9 (9, 11, 7, 9, 10) | 21 (22, 21, 17, 19, 21) |

Before the tour (2026-11-28): Easy 15 / 25, Normal 11 / 23, Hard 10 / 23. The tour's unique units arrive from stage 11 (Neptune's Siren) on; heat still follows the difficulty, not the world. Kickoff targets: casual about stage 10 on Normal (10: met), strong about 25 (21: short; `SURGE_PER` in `heat.js` is the knob). Heat starts by difficulty and rises each stage (Easy 16 + 6/stage, Normal 36 + 8.5, Hard 52 + 10); past heat 100 Classic keeps getting harder with a "surge" (faster dives and shots, more bullets) that maxes out 120 heat points later.

### Daily Missions
The casual bot plays every Daily from 2026-11-28 for 120 days (2 runs each). Two days were re-rolled with the next combination in the first tuning pass (`DAILY_REROLL`: 2026-12-12 and 2027-02-14; kept so those days don't change). After the speed and auto-fire changes none fail and no more re-rolls were needed. Re-run 2026-12-03 with the daily worlds (unique units and world-named flagships): none fail, no re-rolls. The strong bot beats every seeded Daily boss in those 120 days (`tests/run.js`).

### Heat curve (casual / strong lives lost per stage at fixed heat, `tests/heatcurve.js`)
Heat 30: 0 / 0 · heat 60: about 0.3 / 0 · heat 90: about 0.7 / 0.2 · heat 100: about 1.3-1.8 / 0.1. The flight zone's full 2-D movement makes dodging much easier than in the originals, so the top of the table is steep: fast aimed bursts, more divers, faster dives.

## Tests
- `node tests/run.js`: 1,110 checks (about 130 s; QUICK=1: 851). Phase 4: all ten campaigns built (233 levels); Mercury's and the Sun's curves, bosses and unique units; the Blinker hopping; the Flare's ring of 8 shots on death; Sol's five phases with a unique unit from every world; Classic flying Mercury's units at stage 83 and a Mercurian flagship at stage 85; the Daily's world in turn, Neptune before the tour, ten days flying all ten worlds; 92 achievements. Phase 3: the three worlds; the Sapper laying one mine a dive, a shot clearing a mine, a mine hitting the ship, mines clearing themselves; an unseen Eclipser ignored by auto-fire and lit by a passing shot; the Smogger's drifting clouds; mines and clouds saved with a run. Phase 2: the three worlds' bosses, unique unit at 3 and curves; the Tumbler rolling, the Hooper's rings stopping a shot and growing back, the Stormcell bending shots (not Lance); every campaign boss staying on the field for 15 s. The ten worlds in order; Pluto's 8 levels (roles arriving one by one, power-ups from level 4, Charon at 8); Neptune's 25 (bosses every 5, chapters of 10/10/5, the Siren at 3, Gauntlets, twists, its own heat curve); later worlds locked; unlocks across worlds; the v1→v2 save migration (stars reset, XP kept, the Prism ship kept); no boss shatters (Halimede retired). Campaign density and Neso's eased phase 1. Aimed auto-fire: straight above, a radius to the side, leading a moving enemy, no overkill volley, two-hit enemies, the Shellback's shell and Lance. Movement, the ceiling and edges, thumbstick drag; roll distance, 0.3 s invincibility, 2.5 s cooldown, Roll off; fire rate, the volley cap, Rapid, Spread; mirrored paths, entry paths above the flight zone, every enemy ending in its own slot, sway, dives that return or wrap, the soft timer raising the dive rate; Jelly splits, Spout bursts, the Shellback's shell (front, side, back, Lance), the Siren stealing, firing with and freeing the Wingman, a Siren with no Wingman diving normally, Nautilus escorts and their score, double score mid-dive; drop rates over 10,000 kills, every power-up's effect, Shield with no timer, bombs, the Wingman lost on one hit; lives, respawn protection, bullets cleared, extra lives to 5, Glass cannon; the Gauntlet (40 in 5 groups, no fire, no dives, no life lost, group and Perfect bonuses); the boss kit (turrets, hangars and their cap, armour, the phase change at its pip, the shield generator covering the core, the 1 s beam telegraph, defeat), every campaign boss's phases, Thalassa's enrage, seeded bosses by heat; the heat table never gets easier and is capped; determinism and the mid-boss save; Classic's stage pattern, milestones, records and surge; all 33 built recipes, cumulative stars and unlocks, the strong bot clearing every level; the Daily (same date same mission, weekday table, curated combinations only, two pinned dates, one scored attempt, release-day XP, streak, share line, Survive and Eliminate endings, the strong bot beating 120 days of seeded bosses); core (old saves, Sweep's level steps, a reward at 2-10, hints, cosmetics and their unlocks, 36 achievements, backup round trip, the Arcade summary and shared settings).
- `node tests/layout.js`: 195 checks (about 75 s). Includes the worlds list; the new themes pass the enemy-shot contrast check. No sideways scroll at 360 and 390 px in English and German on every screen, sheet and result; German shows no untranslated English; the ship starts clear of the HUD at 360 px; enemy shots contrast ≥ 3:1 with every theme's background; screen touches ignored; holding ◀ while pressing A both register; one thumb holds a diagonal; B / Select / Start; Android back pauses; reload → Continue → resume; keyboard; all three layouts and the left-handed swap; aimed auto-fire on by default on touch; a Neso fight with 12 units and the bullet cap draws in under 10 ms a frame (90th percentile); standalone CSP and no outside requests; the whole Arcade build contract.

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
16. **Expansion structure:** level ids are the world's code and number (`pl1`…`pl8`, `ne1`…`ne25`; later `ur`, `sa`, `ju`, `ma`, `mo`, `ve`, `me`, `su`); seeds `STC2|<id>`. Engine unit types stay the roles (krill = swarmer … shellback = shield); names and looks come from the world.
17. **Neptune's role order:** swarmer and diver at 1, leader at 2, Siren at 3, splitter at 6, bomber at 7, shield at 8 (level 4 is a Gauntlet, so it introduces nobody).
18. **World colours** is the new default theme (old saves on Neptune Deep move to it); the other themes still override it. Menus use Neptune's palette.
19. **Achievements:** Ring Runner / Deep Diver / Far Voyager and their masteries became Homecoming (finish Pluto, still unlocks the Prism ship; players who earned it from Ring Runner keep it) and Ice Giant (finish Neptune), with a mastery each; phase 2 adds Sideways (Uranus), Ring Crosser (Saturn) and Storm Chaser (Jupiter), phase 3 Red Planet (Mars), Earthrise (Moon & Earth) and Evening Star (Venus), each with a mastery. Every campaign boss also has its own achievement. Moon Walker is now 3 stars on Neptune's five boss levels. Boss achievements follow the six campaign bosses.
20. **Unique units** (`engine.js`): Tumbler rolls ±0.45 slot every 2 s in formation and weaves ±38 in dives (hp 2); Hooper's two rings orbit 44 units out, each stops one non-Lance shot (counted as a hit for accuracy) and one regrows every 6 s (hp 2); Stormcell pulls non-Lance shots within 170 units toward itself, up to 0.55 units a tick sideways (hp 3). Sapper mines (radius 13, 5 s, up to 6), Eclipser light (70 ticks after a shot passes within 110, it fires or is hit; drawn at 10-15% while unseen), Smogger clouds (every 3.5 s, radius 64, 5.5 s, up to 6; drawn over enemy shots, no effect on hits). Mines and clouds are saved with a run, and bots see mines. Blinker: jumps to a new sideways offset of up to ±70 units every 110 ticks in formation and every 40 in a dive, hp 2. Flare: 8 slow 'drop' shots at 0.55× shot speed when destroyed, hp 2. Classic and the Daily use the unique unit of the world they're flying (from heat 20); the Siren only appears over Neptune.
21. **Finales tuned:** Titan and Ganymede got more plumes (3 every 220 ticks), and Titan faster fans and a Hooper hangar in its core phase, to bring the casual bot down from 8/8 and 6/8 to 5/8.
22. **Sol has five phases** (every other flagship has at most four) so it can bring back something from every world; the test allows it for Sol only.
23. **Swarm cap:** level 24's four swarm stages top out at heat 90 (`SWARM_CAP` in `levels.js`); Mercury's and the Sun's would have reached 94-101, and the casual bot cleared the Sun's 0 times in 8. The Sun's curve also ends at 90, not the planned 95.
24. **Finale easing:** Quicksilver's third phase launches one Blinker (was two) with slower fans, and its core phase has a little less health and slower spread turrets (casual 2/8 → 3/10). Easing Sol the same way took it to 5/10, above the Sun's target, so Sol stays as built (3/10).
25. **The ending** plays once, the first time Sol is beaten in the campaign (not in Classic or the Daily, and not on a replay of su25 after that); "Watch the ending" in Records replays it. Tap or any key closes it after 1.5 s.
26. **Daily worlds start on 2026-12-24**, a Neptune day, so Dailies already played keep their mission, score and share line.


## Open items for playtesting
- **Expansion phase 4 to check:** the Mercury and Sun looks on a phone (the Sun is dimmed behind a solar filter; is it still bright enough to feel like the Sun, and are shots readable?); whether Blinkers and Flares feel fair; Sol's length (about 2:30 for the casual bot); the Mission Complete ending (Records → Watch the ending replays it); Classic's tour and the daily worlds.
- **Expansion phase 3 to check:** the Mars, Moon and Venus looks on a phone; whether mines, Eclipsers (dark until lit) and acid clouds feel fair to a human (the bots see through the dark and the clouds).
- **Expansion phase 2 to check:** the three backdrops and faction looks on a phone; whether the Tumbler, Hooper and Stormcell read clearly and feel fair; the new flagships.
- **Expansion phase 1 to check:** the Plutonian look and Pluto's tutorial tips; the new flagship hulls (Neptonian and Plutonian); whether Neptune at 25 levels, now peaking at heat 60, feels right as the second stop.
- Two phone playtests done: fixed the choppy stars, ship speed, wasted auto-fire shots, then the balance pass (Rings and Deep harder, Neso's phase 1 eased, stricter accuracy targets). Still to judge: whether The Rings' first levels are still gentle enough for a new player, the new star rates, roll distance (~100 units), and the thumbstick gain (1.5×).
- Neso's phases 2-4 haven't been playtested yet; in the sims most of the bot's Neso deaths now come in phases 2 and 4.
- With auto-fire off, the accuracy targets (65-90%) are very hard: they were set with auto-fire on.
- **Known test flake (pre-existing):** about 1 run in 5 under heavy CPU load (e.g. with bot sims running alongside), `tests/layout.js` reports "after a reload, Continue is on home" failing: the reloaded save has no run. It hasn't reproduced in 12 isolated loops or 8 full runs on an idle machine; the test now prints the stored save when it fails, to pin it down.
- Translations are machine-assisted.
- In the claude.ai preview, "Save to file" in Backup does nothing (the viewer blocks downloads); Copy works.
- **Name:** "Starling" also names a 2025 student game on Steam and a game-jam bullet-hell; check properly before any public release (not legal advice). The original games' names and "challenging stage" wording appear nowhere in the game or its source; the bonus stage is the Gauntlet; no capture of the player's own ship.
- **The expansion is complete** (all four phases of `claude/starling-expansion-kickoff.md`).
- **Later (not in the demo):** co-op, challenge codes and League for the Daily, a boss rush.
