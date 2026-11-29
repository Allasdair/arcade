"""Build Forage's word data: src/dict.js (valid finds) and src/words.js (the common-word tiers).

  python3 tools/build_words.py            build both files and print the counts and the review summary
  python3 tools/build_words.py --review   print only the review list (common words that may be unsuitable)

Inputs (data/ is public; the two private lists are not in the public repo):
  data/enable1.txt         ENABLE, public domain (the valid-word list, as in Tilecraft)
  data/scowl/*.json        SCOWL English + American word lists by size level (npm package wordlist-english);
                           data/scowl/Copyright is SCOWL's copyright and permission notice
  src/banned.js            PRIVATE. Tilecraft's banned list (slurs, obscenities, words for sexual abuse). Never valid,
                           never common. Or point FORAGE_BANNED at a copy. git must ignore it.
  src/excluded.js          PRIVATE. Common-list removals from the review pass (Spellsight's, plus Forage's own). These
                           stay valid finds but are never goals, hints, "what you missed" words or bot words. Or point
                           FORAGE_EXCLUDED at a copy. git must ignore it.

Valid finds: ENABLE minus banned, 2-16 letters, as a minimised DAWG (Tilecraft's builder and packed format).
Common words: ENABLE words that are also in SCOWL (cumulative English + American levels), lowercase letters only (no
proper nouns, abbreviations or non-letters), 3+ letters, PLURALS INCLUDED (Forage counts every form), minus banned,
excluded and Tilecraft-KEPT words and the simple plurals of excluded/KEPT words. Tiers, 2 bits per valid word, in the
DAWG's word order:
  0 not common    1 Common (SCOWL <= 35)    2 Standard (<= 50)    3 Broad (<= 60)
Forage's "common list" (goals, hints, grid checks, the bot, What you missed) is tiers 1 and 2. Broad words score the
rare-find bonus like any other word outside the list.
"""
import os, re, sys, json, base64, hashlib

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
MINLEN, MAXLEN, CMIN = 2, 16, 3
TIERS = [(1, 'Common', [10, 20, 35]), (2, 'Standard', [40, 50]), (3, 'Broad', [55, 60])]


def private(env, name, consts, required):
    path = os.environ.get(env, os.path.join(ROOT, 'src', name))
    if not os.path.exists(path):
        if required:
            raise SystemExit(f'The private list src/{name} is needed to build the word data (or set {env}=<path>). '
                             'The copy is in the Forage ZIP in the Arcade Game Lab project. Nothing was changed.')
        return set()
    src = open(path, encoding='utf-8').read()
    out = set()
    for c in consts:
        m = re.search(r'const ' + c + r'=`(.*?)`', src, re.S)
        if m:
            out.update(w.upper() for w in m.group(1).split())
    return out


def banned():
    return private('FORAGE_BANNED', 'banned.js', ['BANNED_SLURS', 'BANNED_OBSCENE', 'BANNED_ABUSE'], True)


def excluded():
    return private('FORAGE_EXCLUDED', 'excluded.js', ['EXCLUDED', 'EXCLUDED_FORAGE'], True)


def kept_words():
    path = os.environ.get('FORAGE_BANNED', os.path.join(ROOT, 'src', 'banned.js'))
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
# Strong substrings (rarely innocent), and sensitive roots that flag only as the whole word or the root plus an ending
# (so TIT flags TITS but not TITLE). Wider than Spellsight's: Forage's list has 3-letter words, 9+ letters and plurals.
REVIEW_RE = re.compile(r'(SEX|PORN|EROT|ORGASM|MASTURB|GENITAL|PENIS|PENILE|VAGIN|SPERM|SEMEN|RAPIST|MOLEST|INCEST|PEDOPH|'
                       r'WHOR|SLUT|PIMP|PROSTITU|BROTHEL|NAZI|LYNCH|SUICID|COCAINE|HEROIN|CONDOM|PISS|FART|TURD|BITCH|'
                       r'BASTARD|DAMN|CRAP|BUGGER|WANK|HOOKER|NIPPLE|BOOB|TESTIC|SCROT|RECTUM|FECES|FAECES|RETARD|SLAVE|'
                       r'ABORT|BOOZ|DRUGG|NARCOT|OPIUM|OPIAT|AMPHET|BROTHEL|HOMOSEX|LESBIAN|BISEX|TRANSSEX|BREAST|BOSOM|'
                       r'BUTTOCK|NUDIS|NUDIT|STRIPPER|STRIPTEAS|HORNY|HORNIER|LUSTFUL|LECHER|LEWD|OBSCEN|SMUT|PERVER|'
                       r'GODDAM|HELLUVA|HELLHOLE|TORTUR|GENOCID|MASSACR|BEHEAD|DISEMBOWEL|SCALP)')
ROOTS = set("""ASS ARSE BUTT POO POOP PEE PEED PEES TIT TITS TITTY BALLS NUTS DICK DICKS HUMP SCREW SCREWED LUST NAKED NUDE NUDES
 ORGY ORGIES STRIP KILL KILLER CORPSE GAY GAYS QUEER DYKE HOMO NEGRO GYP GYPPED WOP JAP HOE HOES METH DOPE DOPED JUNKIE
 BONG POT STONED WEED HOOCH SPANK SPANKED KINK KINKY FETISH BONDAGE SUCK SUCKED SUCKER LICK HELL HELLS BLOODY GORY
 MURDER MURDERER NOOSE HANGED SATAN DEVIL MORON IDIOT CRIPPLE MIDGET SPAZ LOON LUNATIC SPIC DAGO COON GOOK SQUAW
 PUSSY COCK COCKS SHAG SHAGGED BONK BONKED SNOG HUSSY TART TARTS VIXEN BIMBO SISSY FAG FAGS FAGGOT HOMIE HONKY CRACKER
 BEAVER KNOB KNOCKERS JUGS MELONS BUSTY BRA BRAS PANTIES THONG LINGERIE KNICKERS UNDIES BUM BUMS ANUS ANAL ENEMA URINE
 URINATE VOMIT PUKE PUKED BARF SNOT POOPER BOOGER CRUD TURDS SCUM SKANK SLEAZE SLEAZY TRAMP WENCH HAG HAGS CRONE
 DRUNK DRUNKARD DRUNKEN SOT LUSH TIPSY HUNG HORN HORNS GROPE GROPED FONDLE FONDLED NECK NECKED NECKING PET PETTING
 SEDUCE SEDUCED SEDUCTION SULTRY RACY RAUNCHY RISQUE NAUGHTY BAWDY RIBALD""".split())
SUFFIXES = ['', 'S', 'ES', 'ED', 'D', 'ING', 'ER', 'ERS', 'Y', 'IER', 'IEST', 'IES', 'LY', 'ISH']


def root_hit(w):
    for suf in SUFFIXES:
        if suf and not w.endswith(suf):
            continue
        st = w[:len(w) - len(suf)] if suf else w
        if st in ROOTS or (suf in ('ED', 'ING', 'ER', 'ERS', 'Y', 'IER', 'IEST') and len(st) > 2 and st[-1] == st[-2] and st[:-1] in ROOTS):
            return True
    return False


def review_list(common, kept):
    flag = []
    for w, t in sorted(common.items()):
        why = []
        if w in kept:
            why.append('Tilecraft KEPT (sensitive but valid)')
        if REVIEW_RE.search(w):
            why.append('sensitive substring')
        if root_hit(w):
            why.append('sensitive root')
        if not re.search('[AEIOUY]', w):
            why.append('no vowel (abbreviation or interjection)')
        if why:
            flag.append((w, t, '; '.join(why)))
    return flag


def main():
    review_only = '--review' in sys.argv
    ws = enable()
    E = set(ws)
    ban, exc, kept = banned(), excluded(), kept_words()
    valid = sorted(w for w in E if MINLEN <= len(w) <= MAXLEN and w.isalpha() and w not in ban)
    V = set(valid)
    lv = scowl_levels()
    off = exc | kept
    stem_off = lambda w: w in off or (w.endswith('S') and not w.endswith('SS') and (w[:-1] in off or (w.endswith('ES') and w[:-2] in off)))
    cand = {}
    stats = {'banned': 0, 'excluded': 0}
    for w, n in lv.items():
        if not (CMIN <= len(w) <= MAXLEN) or w not in V:
            if w in ban:
                stats['banned'] += 1
            continue
        t = tier_of(n)
        if t:
            cand[w] = t
    flagged = review_list(cand, kept)
    if review_only:
        for w, t, why in flagged:
            if not stem_off(w):
                print(f'{w:12} tier {t}  {why}')
        print(f'{len(flagged)} flagged, {sum(1 for f in flagged if not stem_off(f[0]))} not yet decided')
        return
    common = {}
    for w, t in cand.items():
        if stem_off(w):
            stats['excluded'] += 1
            continue
        common[w] = t

    # dict.js: the 2-16 letter DAWG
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
    js = f"""// ===================== Forage dictionary (generated by tools/build_words.py; do not edit) =====================
// ENABLE (public domain) minus the private banned list, uppercased, {MINLEN}-{MAXLEN} letters: {len(valid)} words,
// as a minimised DAWG of {edges} edges, 3 bytes each (letter 5 bits, end-of-word, last-edge, child index 17 bits).
// Tilecraft's format and builder. Word ranks (a word's place in alphabetical order) come from per-edge counts made at
// load, so words.js can hold one 2-bit tier per word.
const DICT_WORDS={len(valid)}, DICT_EDGES={edges}, DICT_FP='{fp}', DICT_MINLEN={MINLEN}, DICT_MAXLEN={MAXLEN};
const DICT_B64='{b64}';
let DAWG=null;
// L letter (0-25), F flags (1 end-of-word, 2 last edge of its node), C child node (first edge index, 0 = none),
// P = words in the earlier sibling edges (for ranks), W = words through this edge
function dawg(){{ if(DAWG) return DAWG;
  const s=typeof atob==='function'?atob(DICT_B64):Buffer.from(DICT_B64,'base64').toString('binary'), n=s.length/3, L=new Uint8Array(n), F=new Uint8Array(n), C=new Uint32Array(n), P=new Uint32Array(n), W=new Uint32Array(n), cnt=new Int32Array(n).fill(-1);
  for(let i=0;i<n;i++){{ const v=(s.charCodeAt(3*i)<<16)|(s.charCodeAt(3*i+1)<<8)|s.charCodeAt(3*i+2); L[i]=v>>>19; F[i]=((v>>>18)&1)|(((v>>>17)&1)<<1); C[i]=v&0x1FFFF; }}
  // words below a node (iterative, children before parents)
  const count=node=>{{ if(!node) return 0; if(cnt[node]>=0) return cnt[node]; const st=[node];
    while(st.length){{ const nd=st[st.length-1]; let ready=true;
      for(let i=nd;;i++){{ const c=C[i]; if(c&&cnt[c]<0){{ st.push(c); ready=false; }} if(F[i]&2) break; }}
      if(!ready) continue; st.pop(); if(cnt[nd]>=0) continue; let t=0;
      for(let i=nd;;i++){{ P[i]=t; W[i]=(F[i]&1)+(C[i]?cnt[C[i]]:0); t+=W[i]; if(F[i]&2) break; }} cnt[nd]=t; }}
    return cnt[node]; }};
  count(1);
  return (DAWG={{L,F,C,P,W,root:1}}); }}
function dEdge(i,k){{ if(!i) return -1; const D=DAWG||dawg(); for(;;){{ const l=D.L[i]; if(l===k) return i; if(l>k||(D.F[i]&2)) return -1; i++; }} }}
// is the word (A-Z string) a valid find
function isWord(w){{ const D=DAWG||dawg(); let node=D.root, e=-1; if(w.length<DICT_MINLEN||w.length>DICT_MAXLEN) return false;
  for(let j=0;j<w.length;j++){{ const k=w.charCodeAt(j)-65; if(k<0||k>25) return false; e=dEdge(node,k); if(e<0) return false; node=D.C[e]; }}
  return (D.F[e]&1)===1; }}
// a valid word's rank (0-based, alphabetical), or -1
function wordRank(w){{ const D=DAWG||dawg(); let node=D.root, e=-1, r=0; if(w.length<DICT_MINLEN||w.length>DICT_MAXLEN) return -1;
  for(let j=0;j<w.length;j++){{ const k=w.charCodeAt(j)-65; if(k<0||k>25) return -1; if(e>=0&&(D.F[e]&1)) r++; e=dEdge(node,k); if(e<0) return -1; r+=D.P[e]; node=D.C[e]; }}
  return (D.F[e]&1)===1?r:-1; }}
"""
    open(os.path.join(ROOT, 'src', 'dict.js'), 'w', encoding='utf-8').write(js)

    # words.js: 2 bits per valid word (rank order), base64
    rank = {w: i for i, w in enumerate(valid)}
    bits = bytearray((len(valid) * 2 + 7) // 8)
    counts = {}
    for w, t in common.items():
        i = rank[w]
        bits[(2 * i) >> 3] |= t << ((2 * i) & 7)
        c = counts.setdefault(len(w), [0, 0, 0])
        c[t - 1] += 1
    tb64 = base64.b64encode(bytes(bits)).decode()
    afp = hashlib.sha1(json.dumps(sorted(common.items())).encode()).hexdigest()[:8]
    nC = sum(1 for t in common.values() if t <= 2)
    wjs = f"""// ===================== Forage common words (generated by tools/build_words.py; do not edit) =====================
// ENABLE words also in SCOWL (Kevin Atkinson's Spell Checker Oriented Word Lists; copyright notice in
// data/scowl/Copyright and on the About screen), 3+ letters, plurals included, with banned and review-excluded words
// removed. One 2-bit tier per valid word, in rank order (dict.js wordRank): 0 none, 1 Common (SCOWL <= 35),
// 2 Standard (<= 50), 3 Broad (<= 60). Forage's common list = tiers 1-2 ({nC} words).
const WORDS_FP='{afp}', COMMON_N={nC};
const TIER_B64='{tb64}';
let TIERS=null;
function tiers(){{ if(TIERS) return TIERS; const s=typeof atob==='function'?atob(TIER_B64):Buffer.from(TIER_B64,'base64').toString('binary'), u=new Uint8Array(s.length);
  for(let i=0;i<s.length;i++) u[i]=s.charCodeAt(i); return (TIERS=u); }}
const tierAt=r=>r<0?0:((TIERS||tiers())[(2*r)>>3]>>((2*r)&7))&3;
// 1 Common, 2 Standard, 3 Broad, 0 not in SCOWL (or excluded); tiers 1-2 are Forage's common list
const tierOf=w=>tierAt(wordRank(w));
const isCommon=w=>{{ const t=tierOf(w); return t===1||t===2; }};
"""
    open(os.path.join(ROOT, 'src', 'words.js'), 'w', encoding='utf-8').write(wjs)
    report = {'valid': len(valid), 'edges': edges, 'dict_fp': fp, 'words_fp': afp, 'removed_banned_scowl': stats['banned'],
              'removed_excluded': stats['excluded'], 'review_flagged': len(flagged),
              'counts': {L: counts.get(L, [0, 0, 0]) for L in range(CMIN, MAXLEN + 1)}}
    json.dump(report, open(os.path.join(ROOT, 'tools', 'words_report.json'), 'w'), indent=1)
    kb = lambda s: len(s.encode()) / 1024
    print(f'ENABLE {len(ws)} words; valid finds {MINLEN}-{MAXLEN} letters: {len(valid)} words, {edges} edges, '
          f'dict.js {kb(js):.0f} KB, fingerprint {fp}')
    print(f'common: {stats["banned"]} SCOWL words banned, {stats["excluded"]} review-excluded (incl. plurals and KEPT); '
          f'words.js {kb(wjs):.0f} KB, fingerprint {afp}')
    print('length  Common  Standard  Broad   (per tier; the common list = Common + Standard)')
    for L in range(CMIN, MAXLEN + 1):
        c = counts.get(L, [0, 0, 0])
        print(f'{L:6}  {c[0]:6}  {c[1]:8}  {c[2]:5}   list {c[0] + c[1]}')
    print(f'common list: {nC} words; review list: {len(flagged)} flagged (run with --review to see the words)')


if __name__ == '__main__':
    main()
