# Spider v0.1.0 — handoff

Demo, waiting for Alasdair's review. Nothing goes into the live Arcade until he approves it. Built 2026-12-23 from `claude/spider-kickoff.md` on FreeCell's working copy.

**Private playable demo:** @URL (`dist/demo.html`). "Save file" in Backup does nothing inside that preview; "Copy code" works there.
**Code:** `games/spider/` on branch `claude/project-thread-lx0q50` of the arcade repo (no pull request yet), and `/mnt/project-files/spider/`.

## For the Arcade release (after approval)
- **Id** `spider`, **file** `dist/spider/index.html`, buttons `#arcadeBtn` and `#settingsBtn`, handles `#game-settings`, leaves only through `leaveTo(url)`.
- **Registry:** `{id:'spider', name:'Spider', desc:'Weave eight runs, every deal winnable', path:'spider/index.html', prefix:'spider.', art:'spider'}`. Card art still to draw. Title is plain "Spider", never "Spider Solitaire" (kickoff section 1).
- **Size:** @SIZE. Fonts from `../fonts.css`.
- **Storage:** `spider.v1`, and `arcade.summary.spider` in Arcade mode. Reads `arcade.v1`, never writes it. No service worker, no outside requests.
- **Not run yet:** the Arcade's own import check, flow test and offline test.

## Deals
2,550 deals, each stored with a winning line that the tests replay. Each group is split into equal thirds: Easy, Medium, Hard.

@TABLE

**Difficulty:** with 1 suit, how often a simple player who sees only face-up cards wins in 20 tries. With 2 and 4 suits, how wide a search has to be to win.

**Par moves** = the stored win + 30%. **Par time** = 5 / 7 / 9 seconds per par move for 1 / 2 / 4 suits. No real player timed; tune `PAR_SPM` in `src/core.js`. This is the weakest number in the game.

Deals whose best win was very long were left out, because their par would be absurd (`LONG` in `tools/build_bank.js`).

## What's in it
Classic (1, 2 or 4 suits, Full or Short, three difficulties, Open deck), three campaigns of 15 levels, a Daily (seed `SPD1|date`), 10 XP levels, 30 achievements, 51 cosmetics, records by suits, hints, backup code, five languages (machine-assisted).

## Decisions taken while building
- On narrow cards the rank and suit sit side by side, not stacked, so a covered card still shows both.
- The solver was tuned further than in the kickoff and finds shorter wins, so pars are a little tighter than the kickoff's estimates.
- "Can't be won from here" shows only when proven, which means after the last deal. Before that, a hint may say it can't find a win and offers to go back.
- Early Bird counts only if the game is then won.
- An unfinished Daily from an earlier day is offered before today's.
- Open deck games keep separate records.

## Checks
@CHECKS

**Not checked:** a real phone, sound by ear, native review of the translations, pars against real players, whether Hard feels harder than Easy to a person.

## Rebuilding
`node tools/build_bank.js` (@MIN minutes on 4 cores, carries on if interrupted) → `node tools/build_levels.js` → `python3 build.py` → `node tests/run.js` and `node tests/layout.js` (both take one part as an argument). The Daily, the campaign and saved games depend on the bank and on the order of legal moves: once released, don't change either.
