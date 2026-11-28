"""Build Spellsight's word data: src/dict.js (valid guesses) and src/words.js (answer pools).

  python3 tools/build_words.py            build both files and print the counts and the review list
  python3 tools/build_words.py --review   print only the review list (common words that may be unsuitable)

Inputs (data/ is public; the two private lists are not in the public repo):
  data/enable1.txt         ENABLE, public domain (the valid-word list, as in Tilecraft)
  data/scowl/*.json        SCOWL English + American word lists by size level (npm package wordlist-english);
                           data/scowl/Copyright is SCOWL's copyright and permission notice
  src/banned.js            PRIVATE. Tilecraft's banned list (slurs, obscenities, words for sexual abuse). Never valid,
                           never an answer. Or point SPELLSIGHT_BANNED at a copy. git must ignore it.
  src/excluded.js          PRIVATE. Answer-only removals from the review pass (still valid guesses). Or point
                           SPELLSIGHT_EXCLUDED at a copy. git must ignore it.

Valid guesses: ENABLE minus banned, 4-8 letters, as a minimised DAWG (Tilecraft's builder and format).
Answers: ENABLE words that are also in SCOWL (cumulative English + American levels), lowercase letters only (no proper
nouns, abbreviations or non-letters), minus simple plurals, banned and excluded words. Tiers:
  1 Common   SCOWL <= 35     2 Standard <= 50     3 Broad <= 60
A "simple plural" is a word ending in S (not SS) whose stem without -S or -ES is also an ENABLE word.
"""
import os, re, sys, json, base64, hashlib

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
MINLEN, MAXLEN = 4, 8
TIERS = [(1, 'Common', [10, 20, 35]), (2, 'Standard', [40, 50]), (3, 'Broad', [55, 60])]


def private(env, name, consts, required):
    path = os.environ.get(env, os.path.join(ROOT, 'src', name))
    if not os.path.exists(path):
        if required:
            raise SystemExit(f'The private list src/{name} is needed to build the word data (or set {env}=<path>). '
                             'The copy is in the Spellsight ZIP in the Arcade Game Lab project. Nothing was changed.')
        return set()
    src = open(path, encoding='utf-8').read()
    out = set()
    for c in consts:
        m = re.search(r'const ' + c + r'=`(.*?)`', src, re.S)
        if m:
            out.update(w.upper() for w in m.group(1).split())
    return out


def banned():
    return private('SPELLSIGHT_BANNED', 'banned.js', ['BANNED_SLURS', 'BANNED_OBSCENE', 'BANNED_ABUSE'], True)


def excluded():
    return private('SPELLSIGHT_EXCLUDED', 'excluded.js', ['EXCLUDED'], False)


def kept_review():
    # Tilecraft's KEPT words (valid on purpose: anatomy, or an innocent main meaning) are never answers here.
    path = os.environ.get('SPELLSIGHT_BANNED', os.path.join(ROOT, 'src', 'banned.js'))
    src = open(path, encoding='utf-8').read()
    m = re.search(r'const KEPT=\{(.*?)\};', src, re.S)
    out = set()
    if m:
        for s in re.findall(r"'([A-Z ]+)'", m.group(1)):
            out.update(s.split())
    return out


def enable():
    with open(os.path.join(ROOT, 'data', 'enable1.txt')) as f:
        return [w.strip().upper() for w in f if w.strip()]


def scowl_levels():
    lv = {}
    for kind in ['english', 'american']:
        for n in [10, 20, 35, 40, 50, 55, 60]:
            p = os.path.join(ROOT, 'data', 'scowl', f'{kind}-words-{n}.json')
            for w in json.load(open(p, encoding='utf-8')):
                if not (w.isalpha() and w.isascii() and w.islower()):
                    continue  # proper nouns, abbreviations, anything with non-letters
                W = w.upper()
                lv[W] = min(lv.get(W, 99), n)
    return lv


def tier_of(level):
    for t, _, ns in TIERS:
        if level <= max(ns):
            return t
    return 0


# ---------- Tilecraft's DAWG builder (tools/build_dict.py), unchanged ----------
class Node:
    __slots__ = ('edges', 'final', 'id')

    def __init__(self):
        self.edges = {}
        self.final = False
        self.id = None

    def key(self):
        return (self.final, tuple((c, id(n)) for c, n in sorted(self.edges.items())))


def build_dawg(words):
    root = Node()
    reg = {}
    unchecked = []
    prev = ''

    def minimise(down_to):
        while len(unchecked) > down_to:
            parent, letter, child = unchecked.pop()
            k = child.key()
            if k in reg:
                parent.edges[letter] = reg[k]
            else:
                reg[k] = child

    for w in words:
        cp = 0
        while cp < min(len(w), len(prev)) and w[cp] == prev[cp]:
            cp += 1
        minimise(cp)
        node = unchecked[-1][2] if unchecked else root
        for ch in w[cp:]:
            nxt = Node()
            node.edges[ch] = nxt
            unchecked.append((node, ch, nxt))
            node = nxt
        node.final = True
        prev = w
    minimise(0)
    return root


def pack(root):
    order, seen, q = [], set(), [root]
    while q:
        n = q.pop(0)
        if id(n) in seen:
            continue
        seen.add(id(n))
        order.append(n)
        for c in sorted(n.edges):
            ch = n.edges[c]
            if id(ch) not in seen:
                q.append(ch)
    pos, at = {}, 1
    for n in order:
        if n.edges:
            pos[id(n)] = at
            at += len(n.edges)
    total = at
    assert total < (1 << 17), f'too many edges for 17-bit pointers: {total}'
    out = bytearray(3 * total)
    for n in order:
        if not n.edges:
            continue
        i = pos[id(n)]
        ks = sorted(n.edges)
        for j, c in enumerate(ks):
            ch = n.edges[c]
            v = ((ord(c) - 65) << 19) | ((1 if ch.final else 0) << 18) | ((1 if j == len(ks) - 1 else 0) << 17) | (pos.get(id(ch), 0))
            out[3 * i] = v >> 16
            out[3 * i + 1] = (v >> 8) & 255
            out[3 * i + 2] = v & 255
            i += 1
    return bytes(out), total


def check(data, words, sample_bad):
    def child(i):
        b = data[3 * i:3 * i + 3]
        v = (b[0] << 16) | (b[1] << 8) | b[2]
        return v >> 19, (v >> 18) & 1, (v >> 17) & 1, v & 0x1FFFF

    def has(w):
        node, end = 1, 0
        for ch in w:
            if node == 0:
                return False
            k = ord(ch) - 65
            i = node
            while True:
                l, e, last, c = child(i)
                if l == k:
                    node, end = c, e
                    break
                if last:
                    return False
                i += 1
        return end == 1
    for w in words:
        assert has(w), w
    for w in sample_bad:
        assert not has(w), w


# ---------- review pass ----------
REVIEW_RE = re.compile(r'(SEX|PORN|NUDE|NAKED|ORGY|ORGIES|LUST|EROT|BREAST|BOSOM|GENITAL|HORNY|DAMN|HELL|CRAP|BUGGER|BLOODY|PEE|POO|FART|TURD|BUTT|BOOZE|DRUG|COCAINE|HEROIN|OPIUM|KILL|MURDER|SUICID|CORPSE|NAZI|SLAVE|LYNCH)')


def review_list(answers, kept):
    flag = []
    for w, t in sorted(answers.items()):
        why = []
        if w in kept:
            why.append('Tilecraft KEPT (sensitive but valid)')
        if REVIEW_RE.search(w):
            why.append('sensitive substring')
        if not re.search('[AEIOUY]', w):
            why.append('no vowel (abbreviation or interjection)')
        if why:
            flag.append((w, t, '; '.join(why)))
    return flag


def main():
    review_only = '--review' in sys.argv
    ws = enable()
    E = set(ws)
    ban, exc, kept = banned(), excluded(), kept_review()
    valid = sorted(w for w in E if MINLEN <= len(w) <= MAXLEN and w.isalpha() and w not in ban)
    V = set(valid)
    lv = scowl_levels()
    plural = lambda w: w.endswith('S') and not w.endswith('SS') and (w[:-1] in E or (w.endswith('ES') and w[:-2] in E))
    cand = {}
    stats = {'plural': 0, 'banned': 0, 'excluded': 0, 'kept': 0}
    for w, n in lv.items():
        if not (MINLEN <= len(w) <= MAXLEN) or w not in E:
            continue
        t = tier_of(n)
        if not t:
            continue
        if w in ban:
            stats['banned'] += 1; continue
        if plural(w):
            stats['plural'] += 1; continue
        cand[w] = t
    flagged = review_list(cand, kept)
    if review_only:
        for w, t, why in flagged:
            if w not in exc and w not in kept:
                print(f'{w:10} tier {t}  {why}')
        print(f'{len(flagged)} flagged')
        return
    answers = {}
    for w, t in cand.items():
        if w in exc:
            stats['excluded'] += 1; continue
        if w in kept:
            stats['kept'] += 1; continue
        answers[w] = t
    assert all(w in V for w in answers)

    # dict.js: the 4-8 letter DAWG
    root = build_dawg(valid)
    data, edges = pack(root)
    import random
    rnd = random.Random(1)
    bad = []
    while len(bad) < 2000:
        w = ''.join(rnd.choice('ABCDEFGHIJKLMNOPRSTU') for _ in range(rnd.randint(MINLEN, MAXLEN)))
        if w not in V:
            bad.append(w)
    check(data, valid, bad + sorted(x for x in ban if MINLEN <= len(x) <= MAXLEN))
    b64 = base64.b64encode(data).decode()
    fp = hashlib.sha1('\n'.join(valid).encode()).hexdigest()[:8]
    js = f"""// ===================== Spellsight dictionary (generated by tools/build_words.py; do not edit) =====================
// ENABLE (public domain) minus the private banned list, uppercased, {MINLEN}-{MAXLEN} letters: {len(valid)} words,
// as a minimised DAWG of {edges} edges, 3 bytes each (letter 5 bits, end-of-word, last-edge, child index 17 bits).
// Tilecraft's format and builder.
const DICT_WORDS={len(valid)}, DICT_EDGES={edges}, DICT_FP='{fp}', DICT_MINLEN={MINLEN}, DICT_MAXLEN={MAXLEN};
const DICT_B64='{b64}';
let DAWG=null;
function dawg(){{ if(DAWG) return DAWG;
  const s=typeof atob==='function'?atob(DICT_B64):Buffer.from(DICT_B64,'base64').toString('binary'), n=s.length/3, L=new Uint8Array(n), F=new Uint8Array(n), C=new Uint32Array(n);
  for(let i=0;i<n;i++){{ const v=(s.charCodeAt(3*i)<<16)|(s.charCodeAt(3*i+1)<<8)|s.charCodeAt(3*i+2); L[i]=v>>>19; F[i]=((v>>>18)&1)|(((v>>>17)&1)<<1); C[i]=v&0x1FFFF; }}
  return (DAWG={{L,F,C,root:1}}); }}
function dEdge(i,k){{ if(!i) return -1; const D=DAWG||dawg(); for(;;){{ const l=D.L[i]; if(l===k) return i; if(l>k||(D.F[i]&2)) return -1; i++; }} }}
// is the word (A-Z string) a valid guess
function isWord(w){{ const D=DAWG||dawg(); let node=D.root, e=-1; if(w.length<DICT_MINLEN||w.length>DICT_MAXLEN) return false;
  for(let j=0;j<w.length;j++){{ const k=w.charCodeAt(j)-65; if(k<0||k>25) return false; e=dEdge(node,k); if(e<0) return false; node=D.C[e]; }}
  return (D.F[e]&1)===1; }}
"""
    open(os.path.join(ROOT, 'src', 'dict.js'), 'w', encoding='utf-8').write(js)

    # words.js: per length, the answers sorted by tier then alphabetically, packed as one string; index ranges per tier
    rows, counts = [], {}
    for L in range(MINLEN, MAXLEN + 1):
        byT = [sorted(w for w, t in answers.items() if len(w) == L and t == k) for k in (1, 2, 3)]
        if L == 4:
            byT = [byT[0], [], []]  # 4-letter answers are Common only (Apprentice 1-4)
        ends = [len(byT[0]), len(byT[0]) + len(byT[1]), len(byT[0]) + len(byT[1]) + len(byT[2])]
        counts[L] = ends
        rows.append(f"{L}:{{n:[{ends[0]},{ends[1]},{ends[2]}],s:'{''.join(byT[0] + byT[1] + byT[2])}'}}")
    afp = hashlib.sha1(json.dumps(sorted(answers.items())).encode()).hexdigest()[:8]
    wjs = f"""// ===================== Spellsight answer pools (generated by tools/build_words.py; do not edit) =====================
// Common words: ENABLE words also in SCOWL (Kevin Atkinson's Spell Checker Oriented Word Lists; copyright notice in
// data/scowl/Copyright and on the About screen), with simple plurals, banned and review-excluded words removed.
// Per length: s = every answer, L letters each, sorted by tier then alphabetically; n = the end index of each tier
// (Common = SCOWL <= 35, Standard <= 50, Broad <= 60), so a tier's pool is the first n[t-1] words.
const WORDS_FP='{afp}';
const POOLS={{{','.join(rows)}}};
"""
    open(os.path.join(ROOT, 'src', 'words.js'), 'w', encoding='utf-8').write(wjs)
    kb = lambda s: len(s.encode()) / 1024
    print(f'ENABLE {len(ws)} words; valid guesses {MINLEN}-{MAXLEN} letters: {len(valid)} words, {edges} edges, '
          f'{len(b64)//1024} KB base64, dict.js {kb(js):.0f} KB, fingerprint {fp}')
    print(f'answers: removed {stats["plural"]} simple plurals, {stats["banned"]} banned, {stats["excluded"]} review-excluded, '
          f'{stats["kept"]} Tilecraft-KEPT; words.js {kb(wjs):.0f} KB, fingerprint {afp}')
    print('length  Common  Standard  Broad   (cumulative)')
    for L, e in counts.items():
        print(f'{L:6}  {e[0]:6}  {e[1]:8}  {e[2]:5}')
    print(f'review list: {len(flagged)} flagged (run with --review to see the words)')


if __name__ == '__main__':
    main()
