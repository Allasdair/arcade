# Spellsight v0.1.0 — handoff

Demo only. Nothing has been pushed to GitHub. Built 2026-11-28 from the kickoff (`claude/spellsight-kickoff.md`), the Arcade contract (`claude/arcade-integration.md`), `claude/arcade-updates-for-game-chats.md`, and a read-only clone of `github.com/Allasdair/arcade` (commit `17e0088`, Arcade 0.14): Quintessence (`games/quintessence`: shell, screens, sheets, i18n watcher and the shared `i18n_0_ui.js` rows, Web Audio synth, Style screen, settings, backup, hint counter, weekday Daily, campaign stars, `core.js`, `build.py`, `tests/lib.js`, Arcade contract code), Tilecraft (`games/tilecraft`: the DAWG builder and lookup, the banned-word handling) and Sweep's patterns (cyrb128 → sfc32, 15-level campaigns with linear unlocks, stars that build up, a puzzle at level 10). Spellsight shows no other players, so no avatar code.

**Private playable demo:** https://claude.ai/artifact/VF8d5G975qoM85oUjDXQJ2 (`dist/demo.html`)

## Summary for the Arcade chat
- **Game id:** `spellsight` · **Arcade build file:** `dist/spellsight/index.html` · **"‹ Arcade" button:** `#arcadeBtn` · **settings button:** `#settingsBtn`
- **Registry entry:** `{id:'spellsight', name:'Spellsight', desc:'Uncover the hidden word, cast the spell', path:'spellsight/index.html', prefix:'spellsight.', art:'spellsight'}`
- **Page size:** Arcade build **644 KB** (fonts linked), standalone **736 KB** (fonts inlined). The valid-guess DAWG is 240 KB of that, the answer pools 182 KB, translations about 110 KB. Mind it in the service worker's cache part.
- **Import check:** leaves only through `leaveTo(url)` → `location.replace(url)` and handles `#game-settings`, so it should print `ok, nothing to fix`.
- **Storage:** `spellsight.v1` and, in Arcade mode, `arcade.summary.spellsight`. Reads `arcade.v1`, never writes it. Summary highlights: Spells cast, Best streak, Campaign stars (n/135).
- **Credits for the Arcade's About page:** ENABLE (public domain); SCOWL by Kevin Atkinson (its copyright and permission notice must be shown; it is on Spellsight's About screen and in `data/scowl/Copyright`); banned-word review started from LDNOOBW (CC BY 4.0); Inter, JetBrains Mono (SIL OFL).
- **Private lists (important):** `src/banned.js` (Tilecraft's list) and `src/excluded.js` (answer-only removals) are build inputs only and must never be committed. The folder carries its own `.gitignore` that ignores both; keep it when unzipping into `games/spellsight/`, or add both paths to the repo's `.gitignore`. The ZIP in the project files includes them, as Tilecraft's did. `build.py` refuses to build if either list would ship, and the tests check `dist/`.
- **Its own avatar** (position 15 in `web/avatars.js`) is up to the Arcade chat: a rune stone with a star sigil would suit.

## What's in v0.1.0
- **Marks:** Lit (filled stone with a star sigil), Glimmer (outlined stone with a glowing ring), Dark (dim, flat). The shapes stay in every skin and in high contrast; the layout test checks the three differ by shape, not colour. The standard two-pass rule for repeated letters. The keyboard shows each letter's best mark with the same shapes; a Twin spell keyboard splits each key in two halves.
- **Classic:** 5–8 letters, Easy (Common) / Normal (Standard) / Hard (Broad) / Expert (Broad + Binding), modifiers Binding ×1.25, Hourglass 3:00/2:00/1:00 ×1.15/1.3/1.5, Tight ×1.3, Blind runes ×1.15, Twin spell ×1.5 (+1 try), Generous (+2 tries, assisted), capped at ×3. Records per length × difficulty (played, win %, streak and best, a wins-by-tries chart) and fastest solve per length.
- **Campaign:** Apprentice, Adept, Archmage, 15 levels each, a fresh random word on every attempt (no repeats within the last 300 per length, across Classic and campaign). Levels 1–6 skip the hardest 10% of their tier. Twists: Omen (Apprentice 7: a random first guess, counted as a try), Veiled rune (Adept and Archmage 7: one place never shows its mark until solved, and teaches the keyboard nothing), Prophecy at 10 (2–3 given rows that leave exactly one word of the level's pool, 2 tries, random every attempt), Binding at 14, Twin spell finales at 15 (+1 try). Stars ★ Cast ★ Sure-handed (par tries) ★ Quickened (time), built up across attempts; an assisted solve gives only Cast. 30/75/135-star unlocks.
- **Daily:** `SSD1|YYYY-MM-DD`; Mon/Tue 5, Wed/Thu 6, Fri 7, Sat 7 + Binding, Sun 8. Each length's Daily pool (Common minus the hardest 10%) is shuffled once a year (seed `SSD1|YYYY|L`) and walked in order, so no Daily word repeats within a year (tested for 2026 and 2027). One scored attempt with no hints (resumable; "End attempt" uses it up), unlimited practice with other words of the same setup, 20 XP doubled on its day, streak, last 7, Full Week. Share line, symbols only:
  ```
  Spellsight · Thu 2026-11-26 · 6 letters
  2/7 · 1:00 · ★★★
  ○●··○·
  ●●●●●●
  ```
- **Hints:** Sweep's counter (5 a day, +1 per level-up, stacks to 99). Reveal shows one rune in its right place as a dashed ghost stone in the row you're typing; Dispel marks up to five unused letters Dark. Either makes the round assisted.
- **Restart** deals a new word and counts as a loss (Classic) or a failed attempt (campaign), with a confirm sheet saying so. Starting another round over an unfinished one counts the same way; an untouched round costs nothing. The round saves after every guess and every letter (debounced) and on page hide; the answer is stored as a scrambled pool index, never as text.
- **Progression:** XP and 10 levels on Sweep's steps, a reward at every level 2–10, 34 achievements, 28 cosmetics in 7 categories (tablets Slate/Parchment/Obsidian/Moonstone/Neon/Pixel, stones Carved/Etched/Soft/Chunky/Retro LCD, marks Arcane/Ember/Ocean/Mono, keyboards Rune/Typewriter/Flat, win effects Spellburst/Sparks/Starfall/Portal, music Runelight/Moonwell/Daylight, sounds Chimes/Soft/Chiptune) on the Style screen with live previews. High contrast and large tiles are free settings; the Arcade's colourblind setting turns high contrast on.
- **Feel and sound:** stones turn one by one (fast setting; fades with Animations off / Reduce Motion), a tap per letter, a chime per Lit stone climbing along the row, a rising shimmer when the spell is cast, rows flare on a solve. Music synthesized live: **Runelight** (84 BPM, D Dorian, harp arpeggios; default), **Moonwell** (66 BPM, E minor bells; level 7), Sweep's **Daylight** (Daily Star).
- **Controls:** on-screen rune keyboard (Cast on the right; left-handed or the Cast key setting moves it left), physical keys (letters, Enter, Backspace, Esc pauses). Android back opens the pause menu first.
- **Languages:** `[en, es, fr, de, pt]`, machine-assisted; the word list is English in every language (Settings, Classic and How to play say so). Level, campaign, achievement and cosmetic names stay English.

## Word data
- **Valid guesses:** ENABLE minus the banned list, 4–8 letters: **79,103 words**, a minimised DAWG of 61,021 edges in Tilecraft's format (238 KB base64).
- **Answers:** ENABLE ∩ SCOWL (English + American, cumulative), lowercase letters only, minus 10,273 simple plurals, 135 banned words, 49 of Tilecraft's KEPT words (valid but never answers) and **74 review-pass removals** (crude or sexual words, drugs, slavery, lynching, suicide, a vowel-less interjection). Final counts:

| Length | Common (≤ 35) | Standard (≤ 50) | Broad (≤ 60) |
|---|---|---|---|
| 4 | 1,503 | — (Common only) | — |
| 5 | 2,278 | 2,975 | 3,400 |
| 6 | 3,900 | 5,157 | 5,967 |
| 7 | 4,933 | 6,939 | 8,114 |
| 8 | 4,866 | 7,324 | 8,772 |

- `python3 tools/build_words.py` rebuilds both files (needs the private lists); `--review` prints the words the review pass flags.

## Bots and targets (`node tools/grade.js`, ~6 min on 2 cores; QUICK=1 for a short run)
- **careful** bot: the guess that splits the remaining answers into the most groups, from Common words (plus remaining answers once 50 or fewer are left); deterministic, memoised as a tree. **casual** bot: a random Common word that fits every mark so far. Both see only what a player sees (veiled places hidden). Twin spells: the single-word opening, then the guess that splits both sets best.
- **Hardest 10%:** each answer's difficulty = careful tries + casual average over 3 runs; the top 10% per pool is a bitset in `src/levels.js` (pools 4C, 5–8C, 5–6S, 6–7B).
- **Sure-handed par** = the careful bot's 75th-percentile tries, **but never fewer than the tries − 2**, plus 1 on levels 1–4, and always at least one under the limit. The floor is my change to the kickoff's rule: the bots know every word, so on 7 and 8 letters they solve in 3 (careful p75 = 3), which would make the star near-impossible for people — the Solitaire/Mahjong lesson again. One constant (`humanSpare`) in `tools/grade.js`.
- **Quickened time** = max(the casual bot's median tries, tries − 2) × (20 s + 4 s per letter; 14 + 3 before v0.1.1) × 1.45 at level 1 down to × 1.31 at level 15 (Twin spells × 1.5; the Prophecy counts as 3 guesses of thinking; the Daily × 1.4), rounded up to 10 s. All constants are `K` at the top of `tools/grade.js`.

| Level | Name | Letters | Tier | Twist | Tries | ★★ par | ★★★ time | careful avg / p75 | casual avg / median |
|---|---|---|---|---|---|---|---|---|---|
| a1 | First Light | 4 | Common | — | 6 | 5 | 3:30 | 4.01 / 5 | 4.9 / 5 |
| a2 | Ember Script | 4 | Common | — | 6 | 5 | 3:30 | 3.92 / 4 | 4.86 / 5 |
| a3 | Chalk Circle | 4 | Common | — | 6 | 5 | 3:30 | 3.96 / 4 | 4.81 / 5 |
| a4 | Quill and Ink | 4 | Common | — | 6 | 5 | 3:30 | 3.94 / 4 | 4.97 / 5 |
| a5 | Open Tome | 5 | Common | — | 6 | 4 | 3:00 | 3.41 / 4 | 4.05 / 4 |
| a6 | Candlewick | 5 | Common | — | 6 | 4 | 3:00 | 3.34 / 4 | 4.11 / 4 |
| a7 | The Omen | 5 | Common | omen | 6 | 4 | 3:00 | 3.65 / 4 | 4.09 / 4 |
| a8 | Moth Wing | 5 | Common | — | 6 | 4 | 2:50 | 3.44 / 4 | 4.13 / 4 |
| a9 | Lantern Path | 5 | Common | — | 6 | 4 | 2:50 | 3.53 / 4 | 4.21 / 4 |
| a10 | Small Prophecy | 5 | Common | prophecy | 2 | 1 | 2:10 | — | — |
| a11 | Silver Thread | 5 | Common | — | 6 | 4 | 2:50 | 3.53 / 4 | 4.2 / 4 |
| a12 | Hearthstone | 5 | Common | — | 6 | 4 | 2:50 | 3.47 / 4 | 4.22 / 4 |
| a13 | Wandering Star | 5 | Common | — | 6 | 4 | 2:40 | 3.54 / 4 | 4.19 / 4 |
| a14 | First Binding | 5 | Common | binding | 6 | 4 | 2:40 | 3.62 / 4 | 4.14 / 4 |
| a15 | Twin Flame | 5 | Common | twin | 7 | 5 | 5:50 | 4.89 / 5 | 5.74 / 6 |
| d1 | Moonrise | 5 | Standard | — | 6 | 5 | 3:10 | 3.51 / 4 | 4.14 / 4 |
| d2 | Hollow Oak | 5 | Standard | — | 6 | 5 | 3:10 | 3.48 / 4 | 4.17 / 4 |
| d3 | Salt Ring | 5 | Standard | — | 6 | 5 | 3:10 | 3.46 / 4 | 4.17 / 4 |
| d4 | Mirror Pool | 5 | Standard | — | 6 | 5 | 3:00 | 3.48 / 4 | 4.14 / 4 |
| d5 | Owl Feather | 6 | Standard | — | 7 | 5 | 4:10 | 3.26 / 4 | 3.86 / 4 |
| d6 | Witchlight | 6 | Standard | — | 7 | 5 | 4:00 | 3.12 / 3 | 3.84 / 4 |
| d7 | Veiled Rune | 6 | Standard | veil | 7 | 5 | 4:00 | 4.2 / 4 | 4.4 / 4 |
| d8 | Thornwood | 6 | Standard | — | 7 | 5 | 4:00 | 3.3 / 4 | 4.02 / 4 |
| d9 | Crystal Ball | 6 | Standard | — | 7 | 5 | 4:00 | 3.31 / 4 | 3.84 / 4 |
| d10 | The Prophecy | 6 | Standard | prophecy | 2 | 1 | 2:20 | — | — |
| d11 | Ravenmark | 6 | Standard | — | 7 | 5 | 3:50 | 3.33 / 4 | 4.08 / 4 |
| d12 | Storm Glass | 6 | Standard | — | 7 | 5 | 3:50 | 3.3 / 4 | 4 / 4 |
| d13 | Starchart | 6 | Standard | — | 7 | 5 | 3:40 | 3.35 / 4 | 4.01 / 4 |
| d14 | The Binding | 6 | Standard | binding | 7 | 5 | 3:40 | 3.42 / 4 | 3.94 / 4 |
| d15 | Twin Moons | 6 | Standard | twin | 8 | 6 | 6:30 | 4.73 / 5 | 5.61 / 6 |
| m1 | Iron Sigil | 6 | Broad | — | 7 | 6 | 4:20 | 3.27 / 4 | 3.94 / 4 |
| m2 | Ashen Gate | 6 | Broad | — | 7 | 6 | 4:20 | 3.25 / 4 | 3.84 / 4 |
| m3 | Deep Archive | 6 | Broad | — | 7 | 6 | 4:10 | 3.26 / 4 | 3.88 / 4 |
| m4 | Dragon Script | 6 | Broad | — | 7 | 6 | 4:10 | 3.26 / 4 | 3.87 / 4 |
| m5 | Obsidian Eye | 7 | Broad | — | 7 | 5 | 4:30 | 2.95 / 3 | 3.5 / 3 |
| m6 | Sky Lattice | 7 | Broad | — | 7 | 5 | 4:30 | 2.99 / 3 | 3.5 / 3 |
| m7 | Deep Veil | 7 | Broad | veil | 7 | 5 | 4:20 | 4.25 / 4 | 4.08 / 4 |
| m8 | Worldroot | 7 | Broad | — | 7 | 5 | 4:20 | 3.12 / 3 | 3.69 / 4 |
| m9 | Void Lantern | 7 | Broad | — | 7 | 5 | 4:20 | 3.1 / 3 | 3.64 / 3 |
| m10 | Grand Prophecy | 7 | Broad | prophecy | 2 | 1 | 2:30 | — | — |
| m11 | Elder Tongue | 8 | Broad | — | 8 | 6 | 5:20 | 2.95 / 3 | 3.35 / 3 |
| m12 | Starforge | 8 | Broad | — | 8 | 6 | 5:20 | 2.89 / 3 | 3.41 / 3 |
| m13 | Grand Codex | 8 | Broad | — | 8 | 6 | 5:20 | 2.92 / 3 | 3.28 / 3 |
| m14 | Iron Binding | 8 | Broad | binding | 8 | 6 | 5:10 | 2.9 / 3 | 3.25 / 3 |
| m15 | Twin Suns | 7 | Broad | twin | 8 | 6 | 7:00 | 4.39 / 5 | 5.1 / 5 |

| Day | Letters | Tries | ★★ par | ★★★ time | careful avg / p75 | casual avg / median |
|---|---|---|---|---|---|---|
| Mon | 5 | 6 | 4 | 3:00 | 3.37 / 4 | 4.04 / 4 |
| Tue | 5 | 6 | 4 | 3:00 | 3.32 / 4 | 4 / 4 |
| Wed | 6 | 7 | 5 | 4:00 | 3.16 / 3 | 3.79 / 4 |
| Thu | 6 | 7 | 5 | 4:00 | 3.14 / 3 | 3.86 / 4 |
| Fri | 7 | 7 | 5 | 4:30 | 2.94 / 3 | 3.46 / 3 |
| Sat | 7 + Binding | 7 | 5 | 4:30 | 2.99 / 3 | 3.43 / 3 |
| Sun | 8 | 8 | 6 | 5:50 | 2.67 / 3 | 3.12 / 3 |

## Tests
- `node tests/run.js` — **284 checks, ~3 s:** marks (16 hand-checked repeated-letter cases incl. SPEED/ABIDE, plus 50,000 random pairs against an independent reference); veil; `consistent()` against re-marking; Binding (Lit stays, Glimmer counts, never blocks the answer); invalid and short guesses use no try; every answer is a valid guess; keyboard best marks; Twin spell (both marked, one solved leaves the other); Reveal and Dispel; Omen; the Prophecy leaves exactly one word (5/6/7 letters); pools (packing, tiers, sorted, no simple plurals, all in ENABLE, over 1,000 per tier, no banned or excluded word, no private list in `src/` or `dist/`, `.gitignore`); draws (300 rounds without repeats, guarded levels never draw a hard word); campaign (45 levels, layout per the plan, every level sets up, a new word every attempt, stars build up, assisted gives only Cast, abandon = failed attempt, unlocks, campaign XP); Classic (tries, multiplier cap, XP, streaks, fastest, tries chart, Generous half XP); Daily (same word on every load, weekday table, no repeats or hard words within a year, pinned words, one scored attempt, release-day XP, share line has no letters and no coloured squares, practice never today's word); core (old saves, exact resume, rewards at every level 2–10, hints, 28 cosmetics, 34 achievements, backup); sources (Arcade contract, only `spellsight.*` keys, no service worker, no outside URLs, none of the Times' words or tile colours).
- `node tests/layout.js` (Playwright + Chrome; `python3 build.py` first) — **173 checks, ~80 s:** no sideways scroll at 360 and 390 px in English and German on every screen, sheet and game state (8 letters, Twin, Prophecy, Veil, Omen, Binding, hints, pause, restart, results, Daily); German shows no untranslated text; 8 letters × 8 tries fits 360×740 with the keyboard (and 412×915, 1280×800); a 7-letter Twin spell fits 360; left-handed / Cast key setting; large tiles; high contrast; marks differ by shape; reload resumes the same word, rows and typing; invalid guess uses no try; Restart deals a new word and counts as a loss; back opens pause; the Daily plays the day's word with no hints and leaves practice only; the Arcade build (`#game-settings`, Arcade settings row, shared settings hidden, colourblind → high contrast, shared left-handed, ‹ Arcade button, only `spellsight.*` keys, summary, `arcade.v1` untouched, no outside requests); CSPs.

## Files
```
spellsight/
  src/app.html        UI, screens, tablets and rune stones, keyboard, input, reveal animation, audio, win effects
  src/engine.js       marks, consistency, Binding, answer draws, rounds (one word or a Twin spell), hints, Prophecy, Daily
  src/bot.js          careful and casual bots (grading only)
  src/levels.js       generated by tools/grade.js: 45 levels, Daily targets, hardest-10% bitsets
  src/core.js         save, XP/levels, hints, records, Classic, campaign, Daily, achievements, cosmetics, backup, Arcade contract
  src/dict.js         generated: the 4–8 letter DAWG          src/words.js   generated: the answer pools
  src/i18n_0_ui.js    shared rows (from Quintessence)         src/i18n_1_game.js   Spellsight's own rows
  src/banned.js, src/excluded.js   PRIVATE build inputs (git-ignored)
  tools/build_words.py, tools/grade.js, tools/grade_report.json
  data/enable1.txt, data/scowl/*.json, data/scowl/Copyright, data/README.md
  tests/run.js, tests/layout.js, tests/lib.js, tests/daily_pins.json
  fonts/              Inter, JetBrains Mono (SIL OFL)
  build.py, package.json, .gitignore
```

## Decisions taken (all easy to change)
1. **Par floor of tries − 2** (see Bots and targets): the kickoff's bot-only rule gave par 3 on 7–8 letters.
2. **Twin spell + Binding** follows the first unsolved word (the two words could need different letters in one place).
3. **Omen's first guess counts as a try**; Prophecy rows don't (2 tries on top of them). Prophecy uniqueness is checked against the level's own tier.
4. **Practice** counts nothing (no casts, no achievements); hints are allowed there.
5. **A word joins the recent list when its round ends** (won, lost, restarted or replaced), not when drawn, so the save never points at the live answer.
6. **The clock** shows by default (setting to hide it); the Hourglass always shows. Classic rounds are timed too, for the fastest-solve records.
7. **Cast key:** on the right by default (Auto follows left-handed); the kickoff left the default side open.
8. **4-letter answers** are Common only and appear only in Apprentice 1–4.
9. **Review pass removals** are answer-only: those words stay valid guesses.
10. **Cosmetic unlocks:** levels 2–10 give Parchment, Etched, Ember, Typewriter, Sparks, Moonwell, Soft sounds, Obsidian, Ocean; stars 30/75/135 give Soft stones, Moonstone, Portal; achievements give Neon (Expert Caster), Pixel (Full Week), Chunky (Long Haul), Retro LCD (Puzzle Master), Mono (Close Shave), Flat (Two-Step), Starfall (Star Collector), Daylight (Daily Star), Chiptune (15 streak).

## Open items for playtesting
- **Not yet tried on a real phone** (Galaxy S20 FE): key feel, tile size at 8 letters, and the Twin spell at 7 letters (tiles about 20 px at 360 px wide; readable but small).
- **Targets** are a first guess at a human pace; loosen or tighten with `K` in `tools/grade.js` and re-run it.
- **The Times** — no "Wordle", no green/yellow/grey, no square share grid, no copied praise words; the default Glimmer colour is gold as the kickoff chose. Check the name properly before any public release (not legal advice).
- **Translations** are machine-assisted.
- In the claude.ai preview, "Save to file" in Backup does nothing (the viewer blocks downloads); Copy works.
- **Later (not in the demo):** challenge codes with names and avatars, other word lists, definitions.
