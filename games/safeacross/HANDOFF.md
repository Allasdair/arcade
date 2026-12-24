# Safe Across v0.1.0: handoff

**Released 2026-12-24 in Arcade 0.23, with Alasdair's approval.** This folder is the master copy; notes below about waiting for approval describe the demo.

Playable demo, built 2026-12-22/23 from `claude/safeacross-kickoff.md` on Starling 0.2.0's shell. **Not in the Arcade yet: import only after Alasdair approves the demo.**

**Private playable demo:** https://claude.ai/artifact/MW4AUi3jPopmLhvFpTEW1k (`dist/demo.html`). "Save to file" does nothing inside that preview; Copy works.

## In the Arcade
- **Game id:** `safeacross` · **Arcade build file:** `dist/safeacross/index.html` · **"‹ Arcade" button:** `#arcadeBtn` · **settings button:** `#settingsBtn`
- **Registry entry:** `{id:'safeacross', name:'Safe Across', desc:'Hop the lanes, bring everyone home', path:'safeacross/index.html', prefix:'safeacross.', art:'safeacross'}`. The card art and the 512 px icon are still to be made (hedgehog and hoglets, never the secret animal).
- **Page size:** Arcade build 250 KB, standalone 342 KB. Fonts come from `../fonts.css`.
- **Storage:** `safeacross.v1`, plus `arcade.summary.safeacross`. Reads `arcade.v1`, never writes it. Leaves with `location.replace`; handles `#game-settings`. No service worker, no outside requests.

## Rules to keep
- Never name or hint at another crossing game, anywhere. The frog is called just "Frog", stays hidden until 100 rivers are crossed, and never appears in icons, card art, avatars or screenshots.
- No chickens, home bays, crocodiles, turtles, blocky 3D look or slanted camera.
- Fixed world order: changing `lanes.js`, `TUNE` or `COUNTRY` changes past and coming Dailies and campaign levels. `tests/daily_pins.json` catches it; re-run `tools/build_levels.js` for the campaign.

## Tests
- `node tests/run.js [engine|worlds|levels|save]`, `node tests/layout.js [screens|play|arcade]` (Playwright), `node tests/sim.js [easy|normal|hard|expert|endless|campaign]`.

## Difficulty and par
Two test players replay the real engine: "casual" (slow reactions, unhurried hops, a slip now and then) and "strong". Medium length, Mixed country:

| Difficulty | Casual gets home | Strong gets home | Casual median time | Typical par |
|---|---|---|---|---|
| Easy | 24 of 24 | 8 of 8 | 34 s | 75 s |
| Normal | 16 of 24 | 8 of 8 | 42 s | 70 s |
| Hard | 3 of 24 | 8 of 8 | about 2 to 2.5 min (3 finishes) | 135 s |
| Expert | 0 of 24 | 5 of 8 | none finished | 145 s |

The Long Way Home: casual 48 to 114 rows, strong 103 to 408.

Par = the checked route's time × a multiplier (`PAR_K` in `levels.js`: 2.5 / 2.6 / 4.6 / 5). These are models, not timed people. The campaign's pars are stored in `level_data.js`.

### Campaign
| Level | Name | Casual gets home | Casual median | Par |
|---|---|---|---|---|
| v1 | First Steps | 100% | 8 s | 20 s |
| v2 | Morning Round | 100% | 13.2 s | 30 s |
| v3 | Garden Wall | 100% | 20.8 s | 40 s |
| v4 | Market Day | 100% | 29.3 s | 55 s |
| v5 | The Stream | 100% | 16.4 s | 45 s |
| v6 | Mill Lane | 100% | 18.4 s | 40 s |
| v7 | No Turning Back | 100% | 20.7 s | 40 s |
| v8 | Stepping Out | 100% | 30.5 s | 50 s |
| v9 | Bell Ahead | 100% | 20.5 s | 55 s |
| v10 | Quiet Road | puzzle | best 16 hops | 20 |
| v11 | Long Meadow | 100% | 24.4 s | 60 s |
| v12 | Branch Line | 100% | 16.8 s | 45 s |
| v13 | Milk Run | 96% | 31.4 s | 60 s |
| v14 | Lamplight | 100% | 28 s | 70 s |
| v15 | Home by Dusk | 100% | 34.1 s | 80 s |
| r1 | Towpath | 96% | 23.3 s | 50 s |
| r2 | Boatyard | 88% | 39.2 s | 55 s |
| r3 | Ferry Lane | 92% | 39.5 s | 70 s |
| r4 | Ring Road | 88% | 37.7 s | 60 s |
| r5 | Lily Pond | 63% | 28.4 s | 50 s |
| r6 | Weir Side | 92% | 31.9 s | 70 s |
| r7 | Slim Pickings | 75% | 44.7 s | 60 s |
| r8 | Wide Water | 92% | 24.4 s | 50 s |
| r9 | Junction | 79% | 60.7 s | 80 s |
| r10 | Quiet Road II | puzzle | best 24 hops | 30 |
| r11 | Regatta | 71% | 39.3 s | 75 s |
| r12 | Main Line | 88% | 36.5 s | 60 s |
| r13 | Spring Tide | 71% | 46.7 s | 70 s |
| r14 | Before Sunrise | 83% | 36.6 s | 65 s |
| r15 | The Long Bridge | 63% | 47.5 s | 90 s |
| c1 | Outskirts | 83% | 42.8 s | 65 s |
| c2 | Bypass | 42% | 53.8 s | 80 s |
| c3 | Canal Street | 79% | 40.7 s | 60 s |
| c4 | Rush Hour | 38% | 78.8 s | 100 s |
| c5 | City Farm | 67% | 56.1 s | 75 s |
| c6 | Roadworks | 38% | 36.3 s | 80 s |
| c7 | One Chance | 79% | 23.4 s | 45 s |
| c8 | Floodplain | 79% | 36 s | 65 s |
| c9 | Five Lanes | 75% | 62.4 s | 80 s |
| c10 | Quiet Road III | puzzle | best 37 hops | 47 |
| c11 | Crosstown | 42% | 62.3 s | 100 s |
| c12 | Express | 71% | 53 s | 70 s |
| c13 | Evening Peak | 38% | 48.5 s | 90 s |
| c14 | City Lights | 71% | 52.9 s | 75 s |
| c15 | The Way Home | 46% | 85.6 s | 120 s |

## Changed from the kickoff
- City Edge 15 and the Sunday Daily were eased; Quiet Road has sparser traffic so that every puzzle has an answer.
- Bushes never form pockets you can get stuck in.
- Hard and Expert pars are more generous than first planned.

## Not tested
A real phone, sound by ear, a native read of the translations, and par times against real people.
