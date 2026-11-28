# Word data

- `enable1.txt` is ENABLE (Enhanced North American Benchmark Lexicon), 172,823 words, placed in the public domain by its
  authors (the same copy as Tilecraft's). It decides which guesses are valid.
- `scowl/*.json` are SCOWL's English and American word lists by size level (10, 20, 35, 40, 50, 55, 60), from the npm
  package `wordlist-english` 1.2.1. SCOWL (Spell Checker Oriented Word Lists) is by Kevin Atkinson; its copyright and
  permission notice is `scowl/Copyright` and must stay with the lists. The game shows it on the About screen.

`tools/build_words.py` builds `src/dict.js` (valid guesses: ENABLE minus the banned list, 4–8 letters, as Tilecraft's
packed DAWG) and `src/words.js` (answers: ENABLE words also in SCOWL, minus simple plurals and the banned and excluded
lists, in three tiers: Common = SCOWL ≤ 35, Standard ≤ 50, Broad ≤ 60).

The two lists that remove words are private and not in the public repo (`.gitignore` keeps them out):
- `src/banned.js` — Tilecraft's banned list (slurs, obscenities, words for sexual abuse). Its review started from the
  "List of Dirty, Naughty, Obscene and Otherwise Bad Words" by the LDNOOBW contributors (CC BY 4.0).
- `src/excluded.js` — answer-only removals from Spellsight's review pass (still valid guesses).
The copies are in the Spellsight ZIP in the Arcade Game Lab project. Point `SPELLSIGHT_BANNED` / `SPELLSIGHT_EXCLUDED`
at them if they live elsewhere.
