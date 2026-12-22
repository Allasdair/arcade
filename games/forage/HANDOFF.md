# Forage v0.1.0 — handoff

Demo only. Nothing has been pushed to GitHub. Built 2026-11-29 from the kickoff (`claude/forage-kickoff.md`), the Arcade
contract (`claude/arcade-integration.md`), `claude/arcade-updates-for-game-chats.md`, and a read-only clone of
`github.com/Allasdair/arcade` (commit `f811d33`, Arcade 0.17): Spellsight (`games/spellsight`, the newest finished game
and itself built on Quintessence's shell: screens, sheets, i18n watcher and shared `i18n_0_ui.js` rows, Web Audio synth,
Style screen, settings, backup, hint counter, weekday Daily, campaign stars, `core.js`, `build.py`, `tests/lib.js`,
Arcade contract code, the text-fit CSS block), Tilecraft's DAWG builder and lookup (via Spellsight's
`tools/build_words.py`), the banned-word handling as the repo does it now (private, git-ignored, `build.py` refuses to
ship it), and Sweep's patterns (cyrb128 → sfc32, 15-level campaigns with linear unlocks, stars that build up, a puzzle
at level 10). Forage shows no other players, so no avatar or Nearby code.

**Private playable demo:** https://claude.ai/artifact/LbmkXgEypR6AXA22uA9Mk2 (`dist/demo.html`)

## Summary for the Arcade chat
- **Game id:** `forage` · **Arcade build file:** `dist/forage/index.html` · **"‹ Arcade" button:** `#arcadeBtn` · **settings button:** `#settingsBtn`
- **Registry entry:** `{id:'forage', name:'Forage', desc:'Trace the stones, gather words', path:'forage/index.html', prefix:'forage.', art:'forage'}`
- **Page size:** Arcade build **788 KB** (fonts linked), standalone **880 KB** (fonts inlined). The valid-word DAWG is
  480 KB of that (as Tilecraft's), the common-word tiers 57 KB, translations about 75 KB. Mind it in the service worker's
  cache part.
- **Import check:** leaves only through `leaveTo(url)` → `location.replace(url)` and handles `#game-settings`, so it
  should print `ok, nothing to fix`.
- **Storage:** `forage.v1` and, in Arcade mode, `arcade.summary.forage`. Reads `arcade.v1`, never writes it. Summary
  highlights: Words found, Best 4x4 score, Campaign stars (n/135).
- **Credits for the Arcade's About page:** ENABLE (public domain); SCOWL by Kevin Atkinson (its copyright and permission
  notice must be shown; it is on Forage's About screen and in `data/scowl/Copyright`); banned-word review started from
  LDNOOBW (CC BY 4.0); Inter, JetBrains Mono (SIL OFL).
- **Private lists (important):** `src/banned.js` (Tilecraft's list) and `src/excluded.js` (common-list removals) are
  build inputs only and must never be committed. The folder carries its own `.gitignore` that ignores both; keep it when
  unzipping into `games/forage/`, or add both paths to the repo's `.gitignore`. The ZIP in the project files includes
  them, as Tilecraft's and Spellsight's did. `build.py` refuses to build if a list name, or any banned word outside the
  packed data, would ship; `tests/run.js` checks `src/` and `dist/`.
- **Its own avatar** (number 17, at the end of `web/avatars.js`) is up to the Arcade chat: a woven basket or an acorn would suit.

## What's in v0.1.0
- **Tracing:** drag through touching stones (8 directions; a strict inner hit circle so diagonals don't catch
  neighbours; dragging back drops the last stone), tap stones in turn then tap the last one again or the word bar, or
  type on a keyboard (the game finds a path, preferring golden stones and keeping the lit path when it can; Enter
  submits; no path shakes the word bar). Input setting Drag / Tap / Both; Submit on release; Show the word as you trace;
  a Rotate button (turns the grid 90°, animated). The trace runs between the stones and their letters, so it never hides one.
- **Feedback:** a new word flies into the basket with its points (rare finds and golden doubles marked); a repeat
  flashes the earlier entry; an invalid word shakes the bar and costs nothing (Thorns: 3 s; Basket levels: the round ends).
- **Scoring:** 1 / 2 / 4 / 6 / 9 / 12 for 3–8 letters, +3 per extra letter; 2-letter words 1 (Seedlings); +1 for a word
  outside the common list; a golden stone on the path doubles the word. Qu is one stone, two letters.
- **Grids:** our own weighted letter bag (one table in `src/grid.js`) with the balance rules (35–45% vowels, ≤ 2 of any
  rare letter, ≤ 1 Qu, ≤ 3/4/5 of a letter on 4×4/5×5/6×6); floors 60 / 150 / 300 valid words; every campaign grid must
  also hold 2.5× its third target in common words; generation runs in 8 ms slices per frame.
- **Classic:** 4×4, 5×5, 6×6; 1:30 / 3:00 / 4:00 / 5:00 / Zen (default 3:00, 3:00, 4:00); modifiers Seedlings ×1.0,
  Long roots ×1.2, Sunset ×1.4, Golden stones ×1.0, Overgrowth ×1.25, Thorns ×1.15 (capped ×3; Sunset and Thorns need a
  timer). Easy 10 / Normal 15 / Hard 22 / Expert 30 XP on a clear; untimed and assisted halve it. Records per grid and
  timer (best score, most words, best %), longest word, clear streak.
- **Campaign:** Meadow (4×4), Woodland (5×5), Wildwood (6×6 with some 5×5), 15 levels each, a fresh grid on every
  attempt; goals Gather, Harvest, Rush, Long stems, Prize find, Basket; twists Golden stones, Overgrowth, Mossy tiles at
  7 and 14; Full Basket at 10 (3×3 in Meadow, 4×4 after; 6–25 / 10–25 common 4+ words; ★ 60 / 80 / 100%, untimed); The
  Gathering at 15 (Harvest + Long stems). Stars build up; a hint keeps only ★ for that attempt; three stars, the prize or
  a full basket end the round at once. Restart deals a new grid and counts as a failed attempt.
- **Daily:** `FRD1|YYYY-MM-DD`; Mon 4×4 3:00, Tue 4×4 2:00, Wed 5×5 3:00, Thu 5×5 3:00 + Golden stones, Fri 5×5 2:00,
  Sat 6×6 4:00, Sun 6×6 4:00 Long roots. One scored attempt (resumable, no hints, End attempt uses it up), unlimited
  practice on other grids, 20 XP doubled on its day, streak, last 7, Full Week. Share line, no letters:
  ```
  Forage · Sat 2026-11-28 · 6×6
  ★★☆ · 87 pts · 41 words · longest 8
  ```
- **End of a round:** points, words, % of the grid; stars or the clear; best word on the grid; a small copy of the grid;
  the basket sorted by length; What you missed (every common word, longest first, plus a count of rarer ones). Tap any
  word to light its path.
- **Hints:** Sweep's counter (5 a day, +1 per level-up, stacks to 99). Sprout (first two letters, length, first stone
  pulses); Scent (5 s: every stone that starts an unfound common word of 5+). No hints in the scored Daily.
- **Progression:** XP and 10 levels on Sweep's steps, a reward at every level 2–10 (Wooden discs, Meadow, Satchel, Ink,
  Hourglass bar, Stillwater, Soft sounds, Leaves, Autumn), 29 achievements, 27 cosmetics in 7 categories exactly as the
  kickoff lists them, on the Style screen with live previews. Stars 30 / 60 / 100 / 135 unlock Paper, Fireflies, Snow,
  Night; achievements unlock Plain (1,000 words), Ring (50% of a grid), Jar (Clean basket), Daylight (Daily Star),
  Chiptune (Rare Finds), Pixel (Full Week), Neon (175 on 6×6). High-contrast stones, large tiles and a thicker trace are
  free settings; the Arcade's colourblind setting turns high contrast on.
- **Feel and sound:** Web Audio, synthesized live. Sound packs Wood (default: knocks and a marimba), Soft, Chiptune: a
  knock per stone rising with the word, a chime per word (higher for longer), a sparkle for rare finds and gold, a thorn
  hit, moss and overgrowth rustles, a tick in the last 10 s. Music: **Hedgerow** (92 BPM, G major, plucked arpeggio and a
  whistled tune; default), **Stillwater** (64 BPM, F Lydian bells; level 7), Sweep's **Daylight** (Daily Star). Ambience
  (a breeze and the odd bird) plays during rounds and follows the Music switch. Falling leaves at the end of a good round.
- **Layout:** phones stack the bar, timer, word bar, board and basket; wide screens (≥ 720 px and landscape) put the
  word bar and basket beside the board, on the other side when left-handed.
- **Languages:** `[en, es, fr, de, pt]`, machine-assisted; the word list is English in every language (Settings, Classic
  and How to play say so). Level, campaign, achievement and cosmetic names stay English.

## Word data
- **Valid finds:** ENABLE minus the banned list, 2–16 letters: **170,237 words**, a minimised DAWG of 122,216 edges in
  Tilecraft's format (480 KB base64). Word ranks (alphabetical order) come from per-edge counts made at load, so
  `words.js` holds one 2-bit tier per word (57 KB).
- **Common list** (goals, hints, grid checks, the bot, What you missed): ENABLE ∩ SCOWL (English + American,
  cumulative) ≤ 50, lowercase letters only, 3+ letters, **plurals included**: **59,948 words** (38,565 Common ≤ 35,
  21,383 Standard ≤ 50; 13,422 more Broad ≤ 60 words count as rare finds). Removed: 169 banned SCOWL words, and 561
  review removals in all (Spellsight's 75, Forage's own **347**, Tilecraft's KEPT words and the simple plurals of all of
  them). The review pass flagged 905 common words; the rest were kept after reading them.

| Length | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 | 12 | 13 | 14 | 15 | 16 |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| Common list | 563 | 2,233 | 4,315 | 6,858 | 9,386 | 9,933 | 8,788 | 7,019 | 4,812 | 3,067 | 1,717 | 760 | 361 | 136 |

- `python3 tools/build_words.py` rebuilds both files (needs the private lists); `--review` prints the common words the
  review pass flags that aren't removed yet.

## Bots and targets (`node tools/grade.js`, ~90 s on 2 cores; QUICK=1 for a short run)
- **The casual bot** (`src/bot.js`, constants in `BOT`) plays through the real engine: it "knows" a common word with a
  chance by tier (Common .72, Standard .36) falling ×0.9 per letter over 3; picks short, very common words first (and
  leans toward words that count for Long stems and Prize find); takes 5.2 s + 1.4 s per letter over 3 + 2.5 s per letter
  over 5 + a search cost that grows as easy words run out, × 0.6–1.5; and makes an invalid try 5% of the time (1.2% in
  Basket levels). Untimed puzzles: 7 minutes, and it spots more (×1.35). On a 4×4 in 3:00 it finds about 19 words, 35 points.
- **Campaign targets** = the bot's median × 0.42 / 0.68 / 0.92 at level 1, rising to × 0.50 / 0.76 / 1.02 at level 15
  (the Gathering's parts × 0.9). Prize find: ★★★ within the median time × 2.5 (at least 1:00), ★★ within the 75th percentile × 2.5 (the bot spots a long word much faster than a person; × 1.3 and × 1.5 before v0.1.1),
  rounded up to 10 s. Full Basket: the kickoff's 60 / 80 / 100%. All constants are `K` at the top of `tools/grade.js`.
- Stage A grades on grids that only pass their floors; stage B checks the targets on grids that must also hold 2.5× the
  third target (the medians and clear rates below are stage B's).

| Level | Name | Grid | Time | Goal and targets | Twist | Bot median (floors only → with goal check) | Bot ★ / ★★ / ★★★ | Grid rejections (floor → floor + goal) |
|---|---|---|---|---|---|---|---|---|
| m1 | Dew Drops | 4×4 | 3:00 | Gather: 8 / 13 / 17 | — | 19 → 19 | 100 / 100 / 95% | 6.3% → 20% |
| m2 | Clover Patch | 4×4 | 3:00 | Gather: 8 / 13 / 18 | — | 19 → 19 | 100 / 100 / 88% | 6.8% → 20.2% |
| m3 | Buttercups | 4×4 | 3:00 | Gather: 8 / 13 / 18 | — | 19 → 19 | 100 / 100 / 87% | 7.1% → 20.4% |
| m4 | Wild Thyme | 4×4 | 3:00 | Harvest: 15 / 25 / 35 | — | 35 → 36 | 100 / 99 / 59% | 9.1% → 20.6% |
| m5 | Bee Line | 4×4 | 1:30 | Rush: 4 / 6 / 9 | — | 9 → 10 | 100 / 100 / 81% | 6.5% → 6% |
| m6 | Daisy Chain | 4×4 | 3:00 | Harvest: 16 / 25 / 35 | — | 35 → 36 | 100 / 98 / 61% | 7.7% → 20.6% |
| m7 | Golden Hour | 4×4 | 3:00 | Harvest: 25 / 40 / 55 | Golden stones | 55 → 63 | 100 / 98 / 75% | 7.4% → 43.6% |
| m8 | Long Grass | 4×4 | 3:00 | Long stems 4+: 6 / 9 / 13 | — | 13 → 14 | 100 / 100 / 85% | 9.6% → 37.4% |
| m9 | Hedgerow | 4×4 | 3:00 | Long stems 4+: 6 / 9 / 13 | — | 13 → 14 | 100 / 100 / 79% | 11% → 33.5% |
| m10 | Seed Pod | 3×3 | untimed | Full Basket: 60 / 80 / 100% | — | 78.6 → 77.8 | 93 / 46 / 7% | 28.2% → 34.2% |
| m11 | Four-Leaf Find | 4×4 | 3:00 | Prize find 5+: any / 1:40 / 1:00 | — | 16 s → 19 s | 100 / 100 / 97% | 6% → 9.4% |
| m12 | Bramble Basket | 4×4 | 3:00 | Basket: 9 / 13 / 18 | — | 18 → 19 | 90 / 86 / 65% | 9.9% → 24.8% |
| m13 | Honey Hunt | 4×4 | 3:00 | Prize find 6+: any / 2:30 / 1:50 | — | 41 s → 32 s | 95 / 94 / 91% | 11% → 35.9% |
| m14 | Mossy Stones | 4×4 | 3:00 | Gather: 9 / 14 / 19 | Mossy tiles | 19 → 19 | 100 / 100 / 57% | 5.4% → 25.9% |
| m15 | The Gathering | 4×4 | 3:30 | Harvest: 25 / 35 / 50 + Long stems 4+: 7 / 10 / 14 | — | 52 + 15 → 55 + 17 | 100 / 100 / 68% | 10.2% → 37% |
| w1 | Acorn Trail | 5×5 | 3:00 | Gather: 9 / 14 / 19 | — | 21 → 21 | 100 / 100 / 89% | 9.6% → 11.8% |
| w2 | Fern Hollow | 5×5 | 3:00 | Harvest: 18 / 30 / 40 | — | 42 → 42 | 100 / 99 / 64% | 8.5% → 11.8% |
| w3 | Bluebell Wood | 5×5 | 3:00 | Gather: 9 / 15 / 20 | — | 21 → 21 | 100 / 100 / 72% | 11.8% → 12% |
| w4 | Squirrel Dash | 5×5 | 1:30 | Rush: 4 / 7 / 9 | — | 10 → 10 | 100 / 100 / 94% | 9.6% → 10.2% |
| w5 | Tall Ferns | 5×5 | 3:00 | Long stems 5+: 4 / 6 / 9 | — | 9 → 9 | 100 / 97 / 65% | 14.5% → 22.3% |
| w6 | Hare Run | 5×5 | 1:30 | Rush: 4 / 7 / 10 | — | 10 → 10 | 100 / 99 / 77% | 12% → 10.7% |
| w7 | Creeping Ivy | 5×5 | 3:00 | Gather: 10 / 15 / 20 | Overgrowth | 21 → 21 | 100 / 100 / 78% | 11.2% → 13.8% |
| w8 | Truffle | 5×5 | 3:00 | Prize find 6+: any / 2:00 / 1:20 | — | 29 s → 26 s | 97 / 94 / 89% | 12.5% → 10.4% |
| w9 | Chanterelle | 5×5 | 3:00 | Prize find 7+: any / 2:30 / 2:00 | — | 69 s → 47 s | 89 / 85 / 81% | 12.3% → 38.1% |
| w10 | Hazel Knot | 4×4 | untimed | Full Basket: 60 / 80 / 100% | — | 76 → 76.9 | 94 / 37 / 2% | 80% → 77.7% |
| w11 | Berry Basket | 5×5 | 3:00 | Basket: 10 / 15 / 20 | — | 20 → 20 | 89 / 84 / 62% | 7.7% → 11.2% |
| w12 | Woodsmoke | 5×5 | 3:00 | Harvest: 20 / 30 / 40 | — | 42 → 41 | 100 / 98 / 61% | 13.5% → 10.2% |
| w13 | Nut Store | 5×5 | 3:00 | Basket: 10 / 15 / 20 | — | 20 → 20 | 86 / 82 / 58% | 10.2% → 11.5% |
| w14 | Sunbeam Glade | 5×5 | 3:00 | Harvest: 30 / 45 / 60 | Golden stones | 61 → 59 | 100 / 87 / 47% | 12.3% → 9.4% |
| w15 | The Gathering | 5×5 | 3:30 | Harvest: 30 / 45 / 60 + Long stems 5+: 5 / 8 / 10 | — | 68 + 11 → 70 + 11 | 100 / 91 / 71% | 12.3% → 23.9% |
| x1 | Old Oak | 5×5 | 3:00 | Harvest: 17 / 30 / 40 | — | 41 → 42 | 100 / 100 / 64% | 12.8% → 12.3% |
| x2 | Bracken Deep | 6×6 | 4:00 | Long stems 5+: 6 / 10 / 13 | — | 14 → 14 | 100 / 97 / 75% | 18% → 16.4% |
| x3 | Wolf Moon | 6×6 | 4:00 | Harvest: 25 / 40 / 55 | — | 61 → 61 | 100 / 100 / 79% | 16.2% → 17.6% |
| x4 | Fox Run | 5×5 | 1:30 | Rush: 4 / 7 / 9 | — | 10 → 10 | 100 / 100 / 94% | 8.5% → 11% |
| x5 | Elder Root | 6×6 | 4:00 | Prize find 7+: any / 3:20 / 1:50 | — | 42 s → 44 s | 95 / 94 / 81% | 17.8% → 18.5% |
| x6 | Owl Flight | 6×6 | 2:00 | Rush: 6 / 10 / 13 | — | 14 → 14 | 100 / 100 / 87% | 17.4% → 16% |
| x7 | Moss Hollow | 6×6 | 4:00 | Gather: 13 / 20 / 27 | Mossy tiles | 28 → 28 | 100 / 100 / 84% | 21.3% → 16.4% |
| x8 | Thorn Basket | 5×5 | 3:00 | Basket: 9 / 14 / 19 | — | 20 → 20 | 90 / 83 / 73% | 11% → 13.3% |
| x9 | Bark Basket | 6×6 | 4:00 | Basket: 13 / 20 / 26 | — | 27 → 27 | 87 / 78 / 67% | 11.2% → 18% |
| x10 | Tangle Root | 4×4 | untimed | Full Basket: 60 / 80 / 100% | — | 75 → 75 | 95 / 36 / 1% | 80.5% → 80.6% |
| x11 | Ancient Yew | 6×6 | 4:00 | Harvest: 30 / 45 / 60 | — | 62 → 61 | 100 / 99 / 55% | 13.3% → 12.8% |
| x12 | Giant Ferns | 6×6 | 4:00 | Long stems 6+: 4 / 6 / 8 | — | 8 → 8 | 97 / 87 / 63% | 14% → 24.4% |
| x13 | Deep Thicket | 6×6 | 4:00 | Harvest: 30 / 45 / 65 | — | 63 → 61 | 100 / 98 / 31% | 17.1% → 18% |
| x14 | Wild Growth | 6×6 | 4:00 | Harvest: 30 / 45 / 65 | Overgrowth | 62 → 63 | 100 / 99 / 43% | 15.3% → 18.7% |
| x15 | The Gathering | 6×6 | 4:30 | Harvest: 40 / 65 / 85 + Long stems 6+: 4 / 5 / 7 | — | 92 + 8 → 95 + 9 | 99 / 95 / 72% | 16.9% → 27.5% |

**Grid rejection rate (floors only), Classic grids:** 4×4 6.7%, 5×5 11.2%, 6×6 15.4% (Long roots, which counts 4+
words against the floor: 32%, 38%, 48%). Per goal: the last column above. Generation stays well under a frame.

### The Daily and the Classic clear — a change to the kickoff (please read)
The kickoff set the Daily stars at 25 / 40 / 55% of the grid's common points and the Classic clear at 25%, and asked
for them to be checked against the bot. They don't hold: a 5×5 has about 300 common points and a 6×6 about 700, so 25%
of a 6×6 is ~175 points in 4 minutes. The casual bot reaches 25% on **0%** of 5×5 and 6×6 Dailies and 39% of Monday's
4×4 (column "Bot ★ at the kickoff's 25 / 40 / 55%"). I kept stars as a share of the grid's points but took the
thresholds from the bot, per weekday: ★ at its 30th percentile (it clears 70%), ★★ at the 75th, ★★★ at the 95th × 1.05.
The Classic clear works the same way per grid, length and time (★ ≈ the bot's 30th percentile). Both tables are
generated into `src/levels.js` (`DAILY_PCT`, `CLEAR_PCT`) and change with `K` in `tools/grade.js`. Going back to fixed
percentages is one line in `src/core.js` (`dailyPct`, `clearPct`).

| Daily | Stars (% of common points) | Bot ★ / ★★ / ★★★ | Bot % p10 / median / p90 | Bot median score / words | Bot ★ at the kickoff's 25 / 40 / 55% | Grid rejections |
|---|---|---|---|---|---|---|
| Sun 6×6 4:00, Long roots | 8 / 11 / 14% | 70 / 23 / 2% | 6.2 / 9.3 / 12.3 | 76 / 25 | 0 / 0 / 0% | 44.4% |
| Mon 4×4 3:00 | 18 / 30 / 41% | 72 / 25 / 4% | 12.9 / 22.2 / 36.8 | 35 / 19 | 39 / 5 / 0% | 5.7% |
| Tue 4×4 2:00 | 11 / 19 / 29% | 73 / 25 / 3% | 8.7 / 14 / 23.8 | 23 / 13 | 9 / 0 / 0% | 4.2% |
| Wed 5×5 3:00 | 9 / 15 / 21% | 70 / 23 / 2% | 6.7 / 11.2 / 17.6 | 41 / 21 | 1 / 0 / 0% | 11.2% |
| Thu 5×5 3:00 + Golden stones | 9 / 14 / 19% | 68 / 23 / 3% | 6.7 / 10.4 / 17 | 60 / 20 | 0 / 0 / 0% | 9.4% |
| Fri 5×5 2:00 | 6 / 9 / 13% | 71 / 26 / 4% | 4.8 / 7.1 / 11.5 | 27 / 14 | 0 / 0 / 0% | 8.3% |
| Sat 6×6 4:00 | 7 / 10 / 14% | 73 / 26 / 3% | 5.6 / 8.4 / 12.1 | 61 / 29 | 0 / 0 / 0% | 17.4% |

| Classic clear (% of common points) | 0:45 | 1:30 | 2:00 | 2:30 | 3:00 | 4:00 | 5:00 | untimed |
|---|---|---|---|---|---|---|---|---|
| 4×4 | 4% (bot 73%; at 25%: 0%) | 8% (bot 77%; at 25%: 1%) | 11% (bot 74%; at 25%: 6%) | 14% (bot 78%; at 25%: 29%) | 17% (bot 75%; at 25%: 33%) | 25% (bot 75%; at 25%: 75%) | 31% (bot 73%; at 25%: 83%) | 42% (bot 71%; at 25%: 98%) |
| 4×4, Long roots | 4% (bot 84%; at 25%: 0%) | 10% (bot 74%; at 25%: 1%) | 15% (bot 74%; at 25%: 21%) | 18% (bot 70%; at 25%: 36%) | 21% (bot 73%; at 25%: 54%) | 29% (bot 70%; at 25%: 79%) | 33% (bot 71%; at 25%: 86%) | 50% (bot 71%; at 25%: 98%) |
| 5×5 | 2% (bot 72%; at 25%: 0%) | 4% (bot 71%; at 25%: 0%) | 5% (bot 81%; at 25%: 0%) | 7% (bot 73%; at 25%: 0%) | 9% (bot 71%; at 25%: 0%) | 12% (bot 73%; at 25%: 8%) | 14% (bot 71%; at 25%: 19%) | 22% (bot 73%; at 25%: 55%) |
| 5×5, Long roots | 2% (bot 74%; at 25%: 0%) | 4% (bot 86%; at 25%: 0%) | 6% (bot 80%; at 25%: 0%) | 9% (bot 76%; at 25%: 0%) | 11% (bot 73%; at 25%: 1%) | 13% (bot 75%; at 25%: 6%) | 17% (bot 73%; at 25%: 25%) | 26% (bot 73%; at 25%: 75%) |
| 6×6 | 1% (bot 86%; at 25%: 0%) | 2% (bot 90%; at 25%: 0%) | 3% (bot 83%; at 25%: 0%) | 4% (bot 73%; at 25%: 0%) | 5% (bot 74%; at 25%: 0%) | 7% (bot 76%; at 25%: 0%) | 9% (bot 79%; at 25%: 0%) | 13% (bot 70%; at 25%: 4%) |
| 6×6, Long roots | 1% (bot 93%; at 25%: 0%) | 3% (bot 70%; at 25%: 0%) | 3% (bot 92%; at 25%: 0%) | 4% (bot 86%; at 25%: 0%) | 6% (bot 73%; at 25%: 0%) | 8% (bot 71%; at 25%: 0%) | 10% (bot 75%; at 25%: 0%) | 14% (bot 78%; at 25%: 4%) |

## Tests
- `node tests/run.js` — **239 checks, ~2 s:** adjacency (8 directions, no wrap, no tile twice, covered tiles); tracing
  and scoring (table, Qu as two letters, repeats, invalid and short words cost nothing, Thorns −3 s, Basket ends the
  round, Seedlings, Long roots, rare bonus, Golden doubles once); Mossy tiles open next to a word; Overgrowth (3 unused
  stones every 30 s, deterministic, found words untouched); the solver against a brute-force walk (3×3 complete, three
  4×4 grids up to 6 tiles) and its speed; typed words (Qu, several paths, golden first, keeps the lit path); the bag's
  balance over 1,200 grids; generator floors and every campaign goal (45 levels × 8 grids), gold and moss placement;
  hints (Sprout, Scent); word data (every DAWG word ranks in order, common counts match the build report, no banned or
  excluded word is valid/common, the banned list is in no public file, `.gitignore`); campaign (plan, twists, Full
  Basket, Gathering, fresh grid, every goal type counts right, stars build up, assisted ★ only, abandon = failed
  attempt, unlocks, campaign XP); Daily (same grid on every load, seed format, weekday table, floors, one scored
  attempt, release-day XP, share line without letters, End attempt, Full Week, practice setup); Classic (timers,
  difficulty, multipliers and cap, XP halves, clear table, records, streak); core (old saves, exact resume incl. trace
  and rotation, XP and levels, a reward at every level 2–10, hints, the 27 cosmetics, 29 achievements, backup); Arcade
  contract (shared settings and name, summary fields, keys, `leaveTo`/`location.replace`, `#game-settings`, button ids,
  no service worker, no outside URLs, only `forage.v1` and the summary written, CSP, no Boggle/Hasbro/Ruzzle anywhere).
- `node tests/layout.js` (Playwright + Chrome; `python3 build.py` first) — **305 checks, ~2 min:** no sideways scroll at
  360 and 390 px in English and German on every screen, sheet and game state (Classic with every modifier, hints,
  pause, restart, finish, results, six campaign levels including Prize, Full Basket, Gathering, Overgrowth, Moss and
  Basket, the Daily and practice); German shows no untranslated text; the 6×6 with word bar, basket and timer fits
  360×740, 412×915, 1280×800, 800×1280 and 740×360; touch drag, mouse drag, an all-diagonal word, backtracking, tap and
  tap-again, the word bar, Submit on release off, typing and Enter, no-path shake, Esc, repeat flash, wrong words cost
  nothing, rotation (and tracing on the turned grid); reload resumes the grid, basket, clock and rotation; back opens
  pause; Restart deals a new grid and counts as a loss; left-handed basket side; campaign (goal strip, fresh grid per
  attempt, three stars end the round, Next level, Prize find ends at once, Full Basket count, Sprout lights a stone,
  assisted ★ only); Daily (the day's grid, no hints, no restart, resumes, End attempt, practice only after, practice is
  another grid with hints); high contrast, thicker trace, large tiles, Animations off; the Arcade build (`#game-settings`,
  Arcade settings row, shared settings hidden, colourblind → high contrast, shared left-handed and dark, ‹ Arcade,
  `../fonts.css`, only `forage.*` keys and the summary, `arcade.v1` untouched, no outside requests); CSPs.

## Files
```
forage/
  src/app.html        UI: screens, the board, tracing (drag, tap, type), trace styles, timers, basket, results, audio, effects
  src/engine.js       seeded RNG, rounds (submit, scoring, Mossy tiles, Overgrowth, Thorns, Basket), hints, goals, the Daily
  src/grid.js         the letter bag and balance rules, the solver, typed-word paths, scoring table, the generator
  src/bot.js          the casual bot (grading only)
  src/levels.js       generated by tools/grade.js: 45 levels with targets, DAILY_PCT, CLEAR_PCT
  src/core.js         save, XP/levels, hints, Classic, campaign, Daily, achievements, cosmetics, backup, Arcade contract
  src/dict.js         generated: the 2–16 letter DAWG          src/words.js   generated: the common-word tiers
  src/i18n_0_ui.js    shared rows (from Spellsight/Quintessence) src/i18n_1_game.js   Forage's own rows
  src/banned.js, src/excluded.js   PRIVATE build inputs (git-ignored)
  tools/build_words.py, tools/words_report.json, tools/plan.js (the campaign plan), tools/grade.js, tools/grade_report.json/.md
  data/enable1.txt, data/scowl/*.json, data/scowl/Copyright, data/README.md
  tests/run.js, tests/layout.js, tests/lib.js
  fonts/              Inter, JetBrains Mono (SIL OFL)
  build.py, package.json, .gitignore, HANDOFF.md
```

## Decisions taken (all easy to change)
1. **Daily stars and the Classic clear come from the bot** (see above): the kickoff's 25 / 40 / 55% and 25% were out of
   reach on 5×5 and 6×6.
2. **% of the grid** = the table points of every word you found (no bonuses, finds outside the list count too) against
   the grid's common points, capped at 100%.
3. **Long roots floors** count 4+ letter words (so a Long roots grid really has 300 words to find on 6×6).
4. **Golden stones** double a word once, however many it crosses. Overgrowth never changes a stone a found word used.
5. **Campaign rounds end at once** when all three stars are reached, the prize is found or the Full Basket is complete.
6. **Practice** counts nothing (no words, no achievements); hints are allowed there.
7. **The timer** for Classic includes 4:00 for every grid (the 6×6 default); Sunset halves the chosen time; Zen
   rounds show the elapsed time.
8. **Cosmetic unlocks** as listed under Progression; the level order follows the kickoff (stones, ground, basket,
   trace, timer, music, sounds, then a second stone and ground).
9. **Review-pass removals** are common-list only: those words stay valid finds and score the rare bonus.
10. **No live "this is a word" colour while tracing**, so Basket levels and Thorns stay meaningful.

## Open items for playtesting
- **Not yet tried on a real phone** (Galaxy S20 FE): drag feel (the hit circle is 42% of a stone), tile size on 6×6
  (about 47 px at 360 px wide), and audio levels.
- **Phone landscape** works but the 6×6 board is small (about 200 px tall at 740×360).
- **Targets** are a first guess at a human pace; loosen or tighten with `K` in `tools/grade.js` (and `BOT` in
  `src/bot.js`) and re-run it.
- **Hasbro** — no "Boggle", no dice, no shaker, lid or sand timer, our own letter bag and scoring table. Check the name
  "Forage" properly before any public release (not legal advice).
- **Translations** are machine-assisted.
- In the claude.ai preview, "Save to file" in Backup does nothing (the viewer blocks downloads); Copy works.
- **Later (not in the demo):** duel codes with names and avatars, other word lists, definitions.
