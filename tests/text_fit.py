"""Home-screen text health check for the Arcade and every game.

For each page, language (en es fr de pt) and width (320, 360, 412 px) it reports:
  overflow  text that runs outside its button or card (or is cut off by it)
  broken    a word split across two lines (mid-word wrap)
  wrapped   a short label (1-3 words) in a button that wraps onto a second line, between words (a note, not a failure)
320 px stands in for a 412 px phone with larger system text (about 130%).
Needs tests/server.py serving docs/ at /arcade/. Exit code 1 if any overflow or split word is found.
Usage: python3 tests/text_fit.py [page ...]   (pages: arcade, sweep, shipfight, ...)"""
import asyncio, json, sys
from playwright.async_api import async_playwright
U = 'http://localhost:8771/arcade/'
PAGES = ['arcade', 'sweep', 'shipfight', 'snake', 't2048', 'linefall', 'drift', 'tilecraft', 'solitaire',
         'mahjong', 'sudoku', 'chess', 'quintessence', 'starling', 'spellsight', 'forage', 'nonograms',
         'gridlight', 'froth', 'gildedcrypt', 'keystone', 'safeacross', 'rankfile', 'freecell',
         'spider', 'reversi', 'checkers', 'backgammon', 'fourinarow', 'pool']
# Screens beyond the home screens: (name, path, script that opens it). Sheets are scanned too on these.
EXTRA = [('arcade-friends', '', "(async()=>{ await ArcadeNet.ready(); ArcadeNet.addFriend({code:(await NetCore.newIdentity()).code,name:'Kai'}); show('friends'); })()"),
         ('arcade-settings', '', "show('set')"),
         ('chess-2player', 'chess/', "openTp()"),
         ('chess-nearby', 'chess/', "openTp(); nearSheet(null)"),
         ('chess-invite', 'chess/', "openTp(); nearSetup(null)")]
LANGS = ['en', 'es', 'fr', 'de', 'pt']
WIDTHS = [320, 360, 412]

SCAN = r"""(withSheets) => {
  const out = [], seen = new Set();
  const vis = el => { for (let e = el; e && e !== document.body; e = e.parentElement) { const s = getComputedStyle(e);
      if (s.display === 'none' || s.visibility === 'hidden' || +s.opacity === 0) return false;
      if (s.position === 'fixed' && e.id !== 'home' && !e.matches('.screen.on,.screen.active,.scr.on')) {
        // overlays (sheets, toasts, first-run cards) aren't the home screen
        if (!(withSheets && /sheet|^ov$|\bov\b|anet/i.test(e.id + ' ' + e.className)) && /sheet|ov|modal|toast|dialog|overlay|cover|tip|intro|backdrop/i.test(e.id + ' ' + e.className)) return false; } }
    return true; };
  const box = el => el.closest('button,a,[role=button],.card,.btn,.tile,.chip,.pill,.game,.row,.mode,.stat') || null;
  const path = el => { const p = []; for (let e = el; e && e !== document.body && p.length < 4; e = e.parentElement)
      p.unshift(e.tagName.toLowerCase() + (e.id ? '#' + e.id : '') + (e.classList.length ? '.' + [...e.classList].slice(0, 2).join('.') : '')); return p.join(' > '); };
  const W = innerWidth;
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  for (let n; (n = walker.nextNode());) {
    const txt = n.nodeValue; if (!txt.trim()) continue;
    const el = n.parentElement; if (!el || !vis(el) || el.closest('svg,script,style,canvas,textarea,input,select')) continue;
    const r = document.createRange(); r.selectNodeContents(n); const rects = [...r.getClientRects()].filter(q => q.width > 0.5);
    if (!rects.length) continue;
    const top = Math.min(...rects.map(q => q.top)); if (top > innerHeight * 4) continue;
    const b = box(el), key = path(el) + '|' + txt.trim();
    if (seen.has(key)) continue; seen.add(key);
    const label = txt.trim().replace(/\s+/g, ' ').slice(0, 60);
    // 1. overflow: outside its box, outside the screen, or clipped by an ancestor
    const lim = b ? b.getBoundingClientRect() : {left: 0, right: W};
    const L = Math.min(...rects.map(q => q.left)), R = Math.max(...rects.map(q => q.right));
    const slides = el.closest('.types'); // a row that scrolls sideways may run past the screen edge
    let over = L < Math.max(lim.left, slides ? -1e4 : 0) - 1 || R > Math.min(lim.right, slides ? 1e4 : W) + 1;
    for (let e = el; e && e !== document.body && !over; e = e.parentElement) { const s = getComputedStyle(e);
      if (/(hidden|clip)/.test(s.overflowX + s.overflow) && e.scrollWidth > e.clientWidth + 1 && e.clientWidth > 0) over = true;
      if (e === b) break; }
    if (over) out.push({kind: 'overflow', text: label, where: path(el)});
    // 2. a word split across lines
    const re = /[\p{L}\p{N}'’]+/gu; let m;
    while ((m = re.exec(txt))) { if (m[0].length < 2) continue;
      const wr = document.createRange(); wr.setStart(n, m.index); wr.setEnd(n, m.index + m[0].length);
      const tops = new Set([...wr.getClientRects()].filter(q => q.width > 0.5).map(q => Math.round(q.top)));
      if (tops.size > 1) { out.push({kind: 'broken', text: m[0], where: path(el)}); break; } }
    // 3. a short button label that wraps
    const words = label.split(' ').length, lines = new Set(rects.map(q => Math.round(q.top))).size;
    if (b && words <= 3 && lines > 1) out.push({kind: 'wrapped', text: label, where: path(el)});
  }
  return out; }"""

async def setup(pg, page, lang):
    await pg.goto(U + 'fonts.css')
    await pg.evaluate("""l => { localStorage.clear(); localStorage.setItem('arcade.v1', JSON.stringify({v:1, name:'Alasdair',
        askedName:true, avatar:'pad', seenVer:'9.9', netIntro:true, set:{lang:l, appearance:'light'}}));
        localStorage.setItem('chess.v1', JSON.stringify({v:1, seenVer:'9.9', howto:true})); }""", lang)
    ex = next((x for x in EXTRA if x[0] == page), None)
    await pg.goto(U + (ex[1] if ex else '' if page == 'arcade' else page + '/'))
    await pg.wait_for_timeout(900)
    if ex:
        await pg.evaluate("()=>{ for(const id of ['ov','sheet']){ } }")
        await pg.evaluate(ex[2]); await pg.wait_for_timeout(500)

async def main(pages):
    found = {}
    async with async_playwright() as p:
        br = await p.chromium.launch(executable_path='/usr/bin/google-chrome')
        for w in WIDTHS:
            ctx = await br.new_context(viewport={'width': w, 'height': 800}, device_scale_factor=2, is_mobile=True, has_touch=True)
            pg = await ctx.new_page()
            for page in pages:
                for lang in LANGS:
                    await setup(pg, page, lang)
                    for it in await pg.evaluate(SCAN, any(x[0] == page for x in EXTRA)):
                        k = (page, it['kind'], it['text'], it['where'])
                        found.setdefault(k, []).append(f'{lang}@{w}')
                    if lang in ('en', 'de') and w in (320, 360):
                        await pg.screenshot(path=f'tests/shots/fit_{page}_{lang}_{w}.png', full_page=True)
            await ctx.close()
        await br.close()
    for (page, kind, text, where), at in sorted(found.items()):
        print(f'{page:13} {kind:8} {text!r:40} {" ".join(at)}\n{"":23}{where}')
    bad = [k for k in found if k[1] != 'wrapped']
    print(f'{len(bad)} problem(s), {len(found) - len(bad)} note(s) (labels wrapping between words)' if found else 'all home screens fit')
    return bad

if __name__ == '__main__':
    import os; os.makedirs('tests/shots', exist_ok=True)
    f = asyncio.run(main(sys.argv[1:] or PAGES + [x[0] for x in EXTRA]))
    sys.exit(1 if f else 0)
