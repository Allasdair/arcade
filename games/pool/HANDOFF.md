# Pool v0.0.1 handoff (stage 1: the bare table)

Built 2026-12-22 from `knowledge/claude/pool-kickoff.md`. Stage 1 only: no rules, opponent, levels, XP, translations or Arcade build. **Stage 2 waits for Alasdair's verdict on the feel.** Nothing is merged or released until he approves.

**Private playable demo:** https://claude.ai/artifact/7Z14TJ89CHbTUthZHbqJrZ (`dist/demo.html`)

## Files
- `src/tune.js`: every physical value. `src/physics.js`: the pure simulation (returns final balls, events, and paths for playback). `src/app.html`: drawing, aiming, playback, sound.
- `node tests/run.js` (QUICK=1 for a short run; the full run takes about a minute). `python3 build.py && node tests/layout.js` (needs Playwright; `PART=sizes|touch|mouse` runs one section).
- `physics-spike.js` in the project's `pool/` folder is the old throwaway test, not game code.

## Physics as built
- Kickoff section 5 values, 480 steps a second with exact contact times. Three were settled while building:
  - Cushion bounce 0.82, falling 0.02 for each m/s, never under 0.6 (the kickoff's starting value was 0.75). A cushion also takes away nearly all forward roll, so a rolling ball leaves with a bit under 60% of its speed.
  - Pocket jaws bounce 20% less than cushions.
  - Softest shot 0.2 m/s, hardest 9 m/s; the slider is gentle at the soft end.
- A shot is four whole numbers for now: aim (0.01 degree), power 0-1000, side and follow/draw -100 to 100. The called pocket comes with the rules.
- The 90 degree rule holds within 3 degrees for half-ball hits and thinner. Fuller hits are up to 4.5 degrees off, because balls lose 5% on contact.
- Cloth speed (slow, normal, fast) was added as a setting so he can say which feels right. It wasn't in the kickoff.

## Results
- 10,000 random shots and 10,000 full-power breaks: energy never rises, no overlap, no ball lost. About 0.4 balls potted per break.
- 1,000 shots end identically in Node and Chrome. **Firefox not tested** (not installed in the cloud).
- Cloud computer: typical shot 1.5 ms, break 3 ms. Chrome with the CPU slowed 4 to 6 times: break about 40 ms, a frame 4 to 5 ms. **Not measured on a real phone:** Settings, "How this device is coping" shows it there.
- Ball size: 15 px at 412x780, 9.5 px at 360x560.

## Left for later stages
One-hand mode, slow motion for the deciding ball, hints, saved practice layouts, Arcade contract, translations, everything else in kickoff sections 6 to 12. Settings and the table are kept in `localStorage` under `pool.feel1`, a throwaway key; the real save is `pool.v1`.
