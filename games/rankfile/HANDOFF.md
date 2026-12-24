# Rank & File v0.1.0: handoff

**Released 2026-12-24 in Arcade 0.23, with Alasdair's approval.** This folder is the master copy; notes below about waiting for approval describe the demo.

A Space Invaders-style game with a clockwork toy army. **Demo only: nothing is merged or released until Alasdair approves it.** Built 2026-12-22/23 from `knowledge/claude/rankfile-kickoff.md`, on Starling's handheld console.

**Private playable demo:** https://claude.ai/artifact/Wwb1oA9LYibMvH4NuY9STL (`dist/demo.html`). "Save to file" in Backup does nothing inside that preview; "Copy" works.

**Code:** `games/rankfile` on branch `claude/project-thread-7djk1m` of the arcade repo (no pull request). Copies: `/mnt/project-files/rankfile/` and `knowledge/rankfile-v0.1.0.zip`.

## What's in it
- Three campaigns of 15 levels (The Nursery, The Toy Shop, The Clock Tower), each with a Drill puzzle and a boss; endless Classic with three difficulties and modifiers; the Daily Muster.
- Eight kinds of toy, five special shells, the Supply Train, wall repairs from scrap, Quick hands (file) and Broken step (rank), Parades, three bosses.
- 10 XP levels, 31 achievements, 31 cosmetics, two original soundtracks plus Sweep's Daylight (the tempo follows the march), three control layouts, keyboard, left-handed, high contrast, larger enemy shots, English plus machine-assisted Spanish, French, German and Brazilian Portuguese.

## Decisions taken while building
- Every open decision in the kickoff took its proposed default, the name included.
- Each toy counts for one line only, and a line needs at least three toys that still count. Without this, a finished battalion paid for every rank and file twice.
- A second line within 4 seconds pays 50% more, up to three times.
- The walls-standing star is 75% / 70% / 65% by campaign, up from the kickoff's 50 / 45 / 40, which was too easy. Bosses and some long levels have their own target (`wt` in `src/levels.js`).
- Levels with a twist (no walls, one life and so on) use a streak of hits as the third star: 10, 12 or 14. A Drill's third star is one shell to spare, with two spare shells given.
- There are no hints: Drills restart for free apart from the life.

## Difficulty, measured with bots (no real player yet)
- Person bot, 16 runs a level: The Nursery 94-100% (One Good Shot, one life only, 56%); The Toy Shop 81-100%; The Clock Tower 44-100% (hardest: Three Quarters 44%, Spire 69%, Last Watch 69%).
- The strong bot clears every level, and gets three stars on nearly all. On Bare Boards it never met the 10-hit streak in 4 runs, but the person bot met it in 94% of its clears.
- Classic, person bot's middle result: battalion 18 on Easy, 11 on Normal (the kickoff aimed for about 8), 7 on Hard.
- **Does planning lines pay?** Only when it gets hot. Against the same bot without a plan: no gain at low heat, +2% at medium, +7 to 12% at high; for the person bot, nothing on Easy, about +10% on Normal and +24% on Hard. Shooting straight up a file clears files anyway. If he finds it too thin, raise `FILE_PTS`, `RANK_PTS` or `LINE_COMBO` in `src/heat.js`.
- 125 Dailies from 22 December 2026 were cleared by the person bot or proven by search. All 29 Drills are proven solvable.

Tune in `src/heat.js`; check with `node tests/sim.js levels 16`, `classic` or `daily`.

## Tests
- `node tests/run.js` (engine, levels, saves, Arcade contract): 144 pass.
- `node tests/layout.js [screens|controls|arcade]` (360 and 390 px, English and German, touch, multi-touch, keyboard, back button, speed): 184 pass. Drawing takes 1.5 ms a frame in the busiest scene, or 9 ms including painting on a machine with no graphics chip.
- `node tools/textfit.js` (the Arcade's own text check, 5 languages at 320, 360 and 412 px, 16 screens): nothing overflows or splits.
- `node tools/missing.js de` lists untranslated text.

**Not tested:** a real phone, the sound by ear, the translations by a native speaker.

## Found on the way: a bug that is live in Starling
Pressing Start opens the pause sheet under your finger, and letting go then presses whatever button is there (Resume or Controls). Reproduced in Starling's current code with simulated touches. The fix is the three lines at `downOnZone` in `src/app.html`. Other console games copied from Starling probably need it too.

## Adding it to the Arcade, once approved
Follow `arcade-integration.md`. The id is `rankfile`, the save is `rankfile.v1`, the summary is `arcade.summary.rankfile`. The name has an `&`: write `&amp;` in any markup. Add `rankfile` to `PAGES` in `tests/text_fit.py`, a tile, and What's new entries in the Arcade and the game.
