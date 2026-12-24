# FreeCell v0.1.0 — handoff

**Released 2026-12-24 in Arcade 0.23, with Alasdair's approval.** This folder is the master copy; notes below about waiting for approval describe the demo.

Demo, waiting for Alasdair's review. Nothing goes into the live Arcade until he approves it. Built 2026-12-22/23 from `claude/freecell-kickoff.md` on Solitaire's shell.

**Private playable demo:** https://claude.ai/artifact/4cvDmnPy2asciSJAnfPr2p (`dist/demo.html`). "Save file" in Backup does nothing inside that preview; "Copy code" works there.
**Code:** `games/freecell/` on branch `claude/project-thread-19wukk` of the arcade repo (no pull request yet), and `/mnt/project-files/freecell/`.

## For the Arcade release (after approval)
- **Id** `freecell`, **file** `dist/freecell/index.html`, buttons `#arcadeBtn` and `#settingsBtn`, handles `#game-settings`, leaves only through `leaveTo(url)`.
- **Registry:** `{id:'freecell', name:'FreeCell', desc:'Every card in view, every deal winnable', path:'freecell/index.html', prefix:'freecell.', art:'freecell'}`. Card art still to draw; a King avatar goes at the end of `web/avatars.js`. All steps: kickoff section 14.
- **Size:** Arcade build 244 KB, standalone 335 KB. Fonts from `../fonts.css`.
- **Storage:** `freecell.v1`, and `arcade.summary.freecell` in Arcade mode. Reads `arcade.v1`, never writes it. No service worker, no outside requests.
- **Not run yet:** the Arcade's own import check, flow test and offline test.

## Deals
1,750 numbered deals, using the numbering other FreeCell games use (checked card for card on deal 1). Each is proven winnable with the cells it needs and, above one cell, proven impossible with one fewer. They come from deals 1–38,900; 280 were skipped because a search didn't finish, and only 11982 can't be won with four cells.

| Fewest cells needed | Deals | Median par with 4 / 3 / 2 / 1 cells |
|---|---|---|
| 1 | 500 | 58 / 60 / 64 / 72 |
| 2 | 500 | 60 / 63 / 70 |
| 3 | 500 | 62 / 67 |
| 4 | 250 | 65 |

**Difficulty** = cells you have minus fewest needed: 3 spare is Easy, 2 Medium, 1 Hard, 0 Expert. So 4 cells offers all four, 1 cell only Expert.

**Par moves** = a win found by a quick search + 25%. A slower search finds near-perfect lines of about 41 moves on ordinary deals; those are deliberately not used. Only pars above 90 got more searching (`tools/trim_par.js`), because a few were absurd (up to 253).

**Par time** = 7 / 8 / 9 / 10 seconds per par move (Easy to Expert), plus 15% for each cell taken away. Typical: 7 minutes Easy, 11 Expert with 4 cells. An estimate, no real player timed; tune `PAR_SPM` in `src/core.js`.

## What's in it
Classic (4, 3, 2 or 1 cells, by difficulty, or type a deal number 1–1,000,000), campaigns Open Cells, Tight Cells and Last Cell (15 levels each; twists at 7 and 14, puzzle at 10, finale at 15), a Daily that shows its targets first (seed `FCD1|date`), 10 XP levels, 32 achievements, 45 cosmetics, records, hints, backup code, five languages (machine-assisted).

## Decisions taken while building
- A move or a whole run counts 1, an undo counts 1, safe foundation cards and auto-complete count 0.
- Tapping the same card again sends it to its next legal place, still as one move.
- The warning offers Undo and "Back N moves" to the last winnable position.
- Puzzle levels: 2 or 3 of the moves still win (the kickoff said one or two, which hardly ever occurs in the Medium and Hard deals tried).
- Typed deals earn Easy XP and set no records. One that can't be won says so and can be played unscored.

## Checks
- `tests/run.js`: 6,492 passed. Every stored win replayed; samples of the "impossible with one fewer" claims searched again.
- `tests/layout.js`: 328 passed (every screen at 360 and 390 px in English and German, home in five languages from 320 px, drag, tap, double-tap, select mode, keyboard, left-handed, back, typed deals, warning, reload, a level played to a win). Takes one part as an argument.
- `tests/warning.js [seed]`: a second, separately written search checks the warning. Seeds 1–5: 580 "can't be won" answers all confirmed, 8,888 "can be won" answers all replayed to a win, 171 left unanswered (the game then stays quiet).

**Not checked:** a real phone, sound by ear, native review of the translations, pars against real players.

## For Spider
Reusable: `app.html`'s table, drag and tap code, card faces, backs, tables and motion; the job runner and `judge()`; the "Back N moves" search; `core.js` progress, records, Daily and backup; `tools/build_bank.js`'s worker set-up; `tests/lib.js`, `tests/layout.js`. FreeCell-only: the solver, the cells, the run-size rule and the "fewest cells" difficulty. A lost Spider position usually can't be proven lost, so its warning needs its own approach.

**Bug found in Solitaire's shell:** its card corners are meant to be rounded but show square, because `--rad` uses `--cw` where that isn't defined. Fixed here (`--rad` is now a plain number, multiplied by the card width where it is used). Solitaire itself is unchanged.
**Also fixed here, worth checking in Spider:** the table is measured again when the bars around it change height (`ResizeObserver`), so a long column can't run under the buttons.

## Rebuilding
`node tools/build_bank.js` (about 25 minutes on 4 cores) → `node tools/trim_par.js` → `node tools/build_levels.js` → `python3 build.py` → tests. The Daily and the campaign depend on the bank: once released, don't regenerate it.
