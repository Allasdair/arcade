# Reversi 0.1.0 handoff

**Released 2026-12-24 in Arcade 0.23, with Alasdair's approval.** This folder is the master copy; notes below about waiting for approval describe the demo.

A playable demo built from `reversi-kickoff.md` with all its proposed defaults. **Not merged, not in the Arcade.** It waits for
Alasdair's approval. Source: `games/reversi/` on branch `claude/project-thread-gfg888` of the arcade repo, and
`/mnt/project-files/reversi/`.

## What is in it
- Classic: 8 strengths (Pebble, Twig, Lantern, Brook, Falcon, Tower, Sage, Titan), 8×8 or 6×6, Most or Fewest discs, Standard
  or Shuffled opening, clocks None / 10 / 5 min.
- Puzzles: 1,408 in four themes (Endgame, Corner, Pass, Rescue) × four grades, 88 each, and a Puzzle Streak.
- Campaign: Edge, Corner, Crown, 15 levels each. The finale is strength 7.
- Daily: 156 puzzles for each weekday, 1,092 in all, apart from Classic (about three years before a repeat).
- 2-Player: pass-and-play, share codes (RVF1), Nearby (only inside the Arcade).
- Analysis with accuracy, move labels and a margin graph; the last 12 squares are exact and marked "proven".
- English, Spanish, French, German, Portuguese. The translations are machine-assisted; a native check is still to do.

## Build and test
- `python3 build.py` → `dist/reversi/index.html` (Arcade build, 437 KB), `dist/standalone.html`, `dist/demo.html` (the preview).
- `node tests/run.js` rules against a second plain implementation, the exact solver, every puzzle proven again, codes, saves.
- `node tests/layout.js` every screen at 360 and 390 px in English and German, whole games and puzzles, the Arcade build.
- `node tests/nearby.js` two browsers linked over WebRTC with the Arcade's own `docs/net.js`.
- `tools/` regenerates the evaluation, book, puzzles and levels. Generated files say so in their first line.

## Strength table (share of points, each against the one below)
| Pair | 8×8 (40 games) | 6×6 (32 games) |
|---|---|---|
| 2 v 1 | 69% | 59% |
| 3 v 2 | 88% | 91% |
| 4 v 3 | 63% | 81% |
| 5 v 4 | 80% | 72% |
| 6 v 5 | 90% | not run |
| 7 v 6 | 95% | not run |
| 8 v 7 | 94% (60 games) | not run |

Strengths 7 and 8 were tested at 10 to 15% of their thinking time. Small samples, so read them as "in the right order". The steps
from 5 to 8 are large. Fewest discs was not calibrated on its own. To make a level easier raise `noise` or `blunder` in
`STRENGTHS` (src/search.js); the numbers that matter are how it feels to a person.

## Choices made while building
- Accuracy: each move scores by how much it lowered the chance of winning, a margin of m discs counting as a logistic curve with
  scale 22 (`ACC_K`). The accuracy star needs 75%.
- Monday's Daily is always "take a corner in 2"; the other weekdays each have one kind too (`DAILY_NAME` in src/core.js).
- Draw offers exist only between people. The computer is never offered one.
- 6×6 wins pay half XP, because the game is about half as long.
- No star depends on time. Times are only records.
- k4 "One Disc" asks for a margin of 4, the engine's own result; k11 "Behind" is against strength 5 because the engine
  mostly lost it against 6.

## Into the Arcade, after approval
1. Merge `games/reversi/`; add it to `build.py` (`('reversi','reversi','reversi/index.html','settingsBtn')` and `GAME_PAGES`).
2. Home card, card art, What's new, summary and backup lists, League and Friends lists, as for Chess.
3. The Friends intro names only Chess: reword it, since Reversi has Nearby play too.
4. Merge this folder's `tests/nearby.js` flow into the Arcade's test run if wanted.

## Not tested
A real phone (including Titan's thinking time on it), sound by ear, a real camera scan for Nearby, native review of the
translations, how hard the levels feel to people.
