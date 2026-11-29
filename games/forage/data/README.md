# Word data

- `enable1.txt` is ENABLE (Enhanced North American Benchmark Lexicon), 172,823 words, placed in the public domain by its
  authors (the same copy as Tilecraft's and Spellsight's). It decides which words are valid finds.
- `scowl/*.json` are SCOWL's English and American word lists by size level (10, 20, 35, 40, 50, 55, 60), from the npm
  package `wordlist-english` 1.2.1. SCOWL (Spell Checker Oriented Word Lists) is by Kevin Atkinson; its copyright and
  permission notice is `scowl/Copyright` and must stay with the lists. The game shows it on the About screen.

`tools/build_words.py` builds `src/dict.js` (valid finds: ENABLE minus the banned list, 2–16 letters, as Tilecraft's
packed DAWG, with word ranks computed at load) and `src/words.js` (one 2-bit tier per valid word: Common = SCOWL ≤ 35,
Standard ≤ 50, Broad ≤ 60). Forage's common list is Common + Standard, plurals included; it sets goals, hints, grid
checks, the bot and What you missed. Any other valid word still scores, with a +1 rare-find bonus.

The two lists that remove words are private and not in the public repo (`.gitignore` keeps them out):
- `src/banned.js` — Tilecraft's banned list (slurs, obscenities, words for sexual abuse). Its review started from the
  "List of Dirty, Naughty, Obscene and Otherwise Bad Words" by the LDNOOBW contributors (CC BY 4.0). Banned words are
  never valid and never common.
- `src/excluded.js` — common-list removals from Spellsight's review pass plus Forage's own (`EXCLUDED_FORAGE`). They stay
  valid finds but are never goals, hints, What you missed words or bot words. Simple plurals of excluded words and of
  Tilecraft's KEPT words are removed from the common list too.
The copies are in the Forage ZIP in the Arcade Game Lab project. Point `FORAGE_BANNED` / `FORAGE_EXCLUDED` at them if
they live elsewhere.
