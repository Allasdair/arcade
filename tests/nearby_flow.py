"""Online Features 0.1: two browsers connect for real over WebRTC (on this machine) and play Nearby Chess.

The camera is replaced by the sheets' own "Show as text" / "Paste text instead" fallback, which carries exactly the
payload the QR shows. Covers: friends by QR (Verified) and by typed code (Unverified → Verified at the first match),
a mismatched code, a full game to mate, clocks and a flag fall decided by the host, a dropped link → Reconnect →
finish, a dropped link → Continue by code → finish by CHF1 code, records and achievements, no Nearby option outside
the Arcade, and no request leaving this machine. Needs tests/server.py serving docs/ at /arcade/.
"""
import asyncio, os, re, sys
from playwright.async_api import async_playwright
U = 'http://localhost:8771/arcade/'
fails = []
def check(ok, msg, extra=''):
    print(('✓ ' if ok else '✗ ') + msg + (f'  ({extra})' if extra else ''))
    if not ok: fails.append(msg)

async def sheet_btn(pg, sel, timeout=8000):
    await pg.wait_for_selector('.anet-ov.on ' + sel, timeout=timeout); await pg.click('.anet-ov.on ' + sel)

async def lna(pg):  # the one-time "Same Wi-Fi" note before the first Invite or Join
    try:
        await pg.wait_for_selector('.anet-ov.on [data-b="0"]', timeout=1500)
        txt = await pg.inner_text('.anet-ov.on h2')
        if 'Wi-Fi' in txt: await pg.click('.anet-ov.on [data-b="0"]')
    except Exception: pass

async def handshake(H, J):
    """H shows an invite, J scans it (pasted text) and shows an answer, H scans that."""
    await lna(H); await sheet_btn(H, '[data-tt]', 15000)
    offer = await H.input_value('.anet-ov.on [data-txt]')
    await lna(J); await sheet_btn(J, '[data-pl]', 15000)
    await J.fill('.anet-ov.on [data-pin]', offer); await J.click('.anet-ov.on [data-use]')
    await sheet_btn(J, '[data-tt]', 15000)
    ans = await J.input_value('.anet-ov.on [data-txt]')
    await sheet_btn(H, '[data-next]'); await sheet_btn(H, '[data-pl]')
    await H.fill('.anet-ov.on [data-pin]', ans); await H.click('.anet-ov.on [data-use]')
    return offer, ans

async def setup(ctx, name, av):
    pg = await ctx.new_page()
    errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
    await pg.goto(U + 'fonts.css')
    await pg.evaluate("""([n,a])=>{ localStorage.clear(); localStorage.setItem('arcade.v1',JSON.stringify({v:1,name:n,askedName:true,avatar:a,seenVer:'0.17',netIntro:true,set:{lang:'en',motion:false}}));
      localStorage.setItem('chess.v1',JSON.stringify({v:1,seenVer:'0.3.0',howto:true,name:n})); }""", [name, av])
    await pg.goto(U); await pg.wait_for_timeout(500)
    await pg.evaluate("ArcadeNet.ready()")
    return pg, errs

async def open_chess(pg, hash=''):
    await pg.goto(U + 'chess/' + hash); await pg.wait_for_timeout(700)
    for _ in range(3):  # first-run sheets
        got = pg.get_by_role('button', name='Got it')
        if await got.count() and await got.first.is_visible(): await got.first.click(); await pg.wait_for_timeout(200)

async def invite(H, opts):
    """From the 2-Player screen: Nearby → Invite → settings → Invite."""
    await H.click('#nInv'); await H.wait_for_selector('#nGo')
    for k, v in opts.items(): await H.click(f'#sheet [data-seg="{k}"] button[data-v="{v}"]')
    await H.click('#nGo')

async def moves(pg): return await pg.evaluate("G?G.g.moves.length:-1")
async def wait_moves(pg, n, t=8000):
    for _ in range(t // 100):
        if await moves(pg) == n: return True
        await pg.wait_for_timeout(100)
    return False
async def play(pg, uci): await pg.evaluate("u=>humanMove(fromUci(G.pos,u))", uci)
async def friend(pg, code): return await pg.evaluate("c=>ArcadeNet.friend(c)", code)

async def main():
    async with async_playwright() as p:
        br = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--disable-features=WebRtcHideLocalIpsWithMdns'])
        outside = []
        ctxA = await br.new_context(viewport={'width': 390, 'height': 844}); ctxB = await br.new_context(viewport={'width': 390, 'height': 844})
        for c in (ctxA, ctxB): c.on('request', lambda r: outside.append(r.url) if not re.match(r'^(https?://(localhost|127\.0\.0\.1)(:\d+)?/|data:|blob:|about:|file:)', r.url) else None)
        A, errA = await setup(ctxA, 'Alasdair', 'knight'); B, errB = await setup(ctxB, 'Kai', 'rocket')
        codeA = await A.evaluate("ArcadeNet.me().code"); codeB = await B.evaluate("ArcadeNet.me().code")
        check(codeA != codeB and re.match(r'^[0-9A-Z]{4}-[0-9A-Z]{4}-[0-9A-Z*~$=U]{4}$', codeA), 'each player has a friend code', codeA)

        # ---- friends: B scans A's QR (Verified); A types B's code (Unverified until they play)
        qrA = await A.evaluate("(async()=>ArcadeNet.textForm(await ArcadeNet.myQr()))()")
        r = await B.evaluate("t=>ArcadeNet.addFromQr(t)", qrA)
        check(r['ok'] and r['friend']['verified'] and r['friend']['name'] == 'Alasdair', 'B adds A by QR: Verified with name and avatar')
        r = await A.evaluate("c=>ArcadeNet.addFriend({code:c.toLowerCase().replace(/-/g,' '),name:'K'})", codeB)
        check(r['ok'] and not r['friend']['verified'] and r['friend']['name'] == 'K', 'A adds B by typed code: Unverified with the given name')
        bad = codeB[:5] + ('2' if codeB[5] != '2' else '3') + codeB[6:]
        check(not (await A.evaluate("c=>ArcadeNet.checkCode(c)", bad))['ok'], 'a typo in a typed code is caught')
        await A.goto(U + '#friends'); await A.wait_for_timeout(600)
        check(await A.locator('#frBody .frow.unv').count() == 1, 'the Friends list shows B as Unverified')
        await A.screenshot(path='tests/shots/n1_friends.png')

        # ---- game 1: A invites B (A is White, 10 min); fool's mate, Black wins
        await open_chess(A, '#nearby=' + codeB); await open_chess(B)
        await A.wait_for_selector('#nInv'); await invite(A, {'colour': 'white', 'clock': '10'})
        await B.evaluate("openTp(); nearSheet(null)"); await B.click('#nJoin')
        await handshake(A, B)
        await B.wait_for_selector('#jYes', timeout=15000)
        check('Alasdair' in await B.inner_text('#sheet h2'), 'B sees "Join Alasdair\'s game" with the host\'s settings')
        await B.screenshot(path='tests/shots/n2_join.png')
        await B.click('#jYes')
        ok0 = await wait_moves(A, 0) and await wait_moves(B, 0)
        if not ok0: print("  page errors:", errA[:3], errB[:3], await A.evaluate("String(G&&G.mode)"), await B.evaluate("String(G&&G.mode)"))
        check(ok0, 'both phones open the game')
        await A.wait_for_timeout(400)
        check(await A.evaluate("!!G.left&&G.left[0]===600000") and await B.evaluate("!!G.left&&G.left[1]===600000"), 'both have the 10-minute clock')
        fA = await friend(A, codeB)
        check(fA and fA['verified'] and fA['name'] == 'Kai', 'the typed code is verified at the first match: real name and avatar')
        check(await B.evaluate("G.me")==1 and await A.evaluate("G.me")==0, 'A plays White, B plays Black')
        await A.screenshot(path='tests/shots/n3_board_A.png')
        for i, (pg, u) in enumerate([(A, 'f2f3'), (B, 'e7e5'), (A, 'g2g4')]):
            await play(pg, u); ok = await wait_moves(A, i + 1) and await wait_moves(B, i + 1)
            check(ok, f'move {u} reaches the other phone')
        await A.wait_for_timeout(300)
        la = await A.evaluate("[leftNow(0),leftNow(1)]"); lb = await B.evaluate("[leftNow(0),leftNow(1)]")
        check(abs(la[0] - lb[0]) < 1500 and abs(la[1] - lb[1]) < 1500, 'both clocks agree', f'{la} vs {lb}')
        await play(B, 'd8h4'); await wait_moves(A, 4)
        await A.wait_for_timeout(1600)
        check(await A.evaluate("G.over&&G.result==='0-1'") and await B.evaluate("G.over&&G.result==='0-1'"), 'mate ends the game on both phones')
        recA = (await friend(A, codeB))['rec'].get('chess'); recB = (await friend(B, codeA))['rec'].get('chess')
        check(recA == [0, 0, 1] and recB == [1, 0, 0], 'records against each other: A 0–0–1, B 1–0–0', f'{recA} {recB}')
        achB = await B.evaluate("Object.keys(S.ach)")
        check('neigh' in achB and await B.evaluate("S.tp.wins")==1, 'B earns Neighbours, and the win counts toward Rivals')
        await B.screenshot(path='tests/shots/n4_result_B.png')
        await A.click('#rTp'); await B.click('#rTp'); await A.wait_for_timeout(300)

        # ---- game 2: drop mid-game → Reconnect → finish by resignation
        await A.evaluate("nearSheet(null)"); await A.click('#nInv'); await A.wait_for_selector('#nGo'); await A.click('#sheet [data-seg="colour"] button[data-v="black"]'); await A.click('#nGo')
        await B.evaluate("nearSheet(null)"); await B.click('#nJoin')
        await handshake(A, B); await B.wait_for_selector('#jYes', timeout=15000); await B.click('#jYes')
        await wait_moves(A, 0); await A.wait_for_timeout(400)
        check(await A.evaluate("G.me")==1, 'game 2: A plays Black as chosen')
        await play(B, 'e2e4'); await wait_moves(A, 1); await play(A, 'c7c5'); await wait_moves(B, 2)
        await A.evaluate("NEAR.conn._drop()")
        await A.wait_for_selector('.anet-ov.on [data-b="0"]', timeout=20000); await B.wait_for_selector('.anet-ov.on [data-b="0"]', timeout=25000)
        check('Connection lost' in await A.inner_text('.anet-ov.on h2') and 'Connection lost' in await B.inner_text('.anet-ov.on h2'), 'a dropped link shows "Connection lost" on both phones')
        await B.screenshot(path='tests/shots/n5_lost.png')
        check(not await B.evaluate("canMoveNow()") and await moves(B) == 2, 'no moves while disconnected')
        await A.click('.anet-ov.on [data-b="0"]'); await B.click('.anet-ov.on [data-b="0"]')  # Reconnect: A was host, so A invites again
        await handshake(A, B)
        for _ in range(60):
            if await A.evaluate("nearLive(G&&G.gid)") and await B.evaluate("nearLive(G&&G.gid)"): break
            await A.wait_for_timeout(200)
        check(await moves(A) == 2 and await moves(B) == 2, 'reconnected: both phones still have both moves')
        await play(B, 'g1f3'); check(await wait_moves(A, 3), 'play continues after reconnecting')
        await A.evaluate("resign()"); await A.wait_for_timeout(900)
        check(await B.evaluate("G.over&&G.result==='1-0'"), 'a resignation reaches the other phone')
        await A.click('#rTp'); await B.click('#rTp')

        # ---- game 3: drop → Continue by code → finish by CHF1 codes
        await A.evaluate("nearSheet(null)"); await A.click('#nInv'); await A.wait_for_selector('#nGo'); await A.click('#sheet [data-seg="colour"] button[data-v="white"]'); await A.click('#nGo')
        await B.evaluate("nearSheet(null)"); await B.click('#nJoin')
        await handshake(A, B); await B.wait_for_selector('#jYes', timeout=15000); await B.click('#jYes'); await wait_moves(A, 0); await A.wait_for_timeout(300)
        await play(A, 'e2e4'); await wait_moves(B, 1)
        await B.evaluate("NEAR.conn._drop()")
        await A.wait_for_selector('.anet-ov.on [data-b="1"]', timeout=25000); await B.wait_for_selector('.anet-ov.on [data-b="1"]', timeout=25000)
        await A.click('.anet-ov.on [data-b="1"]'); await B.click('.anet-ov.on [data-b="1"]')  # Continue by code
        await B.wait_for_timeout(500)
        check(await B.evaluate("tpFind(S,G.gid).mode")=='code' and await A.evaluate("tpFind(S,G.gid).mode")=='code', 'Continue by code turns it into a share-code game on both phones')
        code = await A.evaluate("document.getElementById('tpCode')&&document.getElementById('tpCode').value")
        check(bool(code) and 'CHF1.' in code, 'the player who moved last gets the code to send')
        await B.evaluate("c=>tpImport(c)", code); await B.wait_for_timeout(300)
        await play(B, 'f7f6'); await B.wait_for_timeout(300)
        reply = await B.evaluate("document.getElementById('tpCode').value"); await A.evaluate("()=>{ closeSheet(); }")
        await A.evaluate("c=>tpImport(c)", reply); await A.wait_for_timeout(300)
        await play(A, 'd2d4'); await A.wait_for_timeout(300); c2 = await A.evaluate("document.getElementById('tpCode').value")
        await B.evaluate("c=>{ closeSheet(); tpImport(c); }", c2); await B.wait_for_timeout(300); await play(B, 'g7g5'); await B.wait_for_timeout(300)
        c3 = await B.evaluate("document.getElementById('tpCode').value"); await A.evaluate("c=>{ closeSheet(); tpImport(c); }", c3); await A.wait_for_timeout(300)
        await play(A, 'd1h5'); await A.wait_for_timeout(1500)
        check(await A.evaluate("G.over&&G.result==='1-0'"), 'the game finishes apart, by share code (mate)')
        av = await A.evaluate("decodeGame(document.getElementById('tpCode')?document.getElementById('tpCode').value:tpCodeText(tpFind(S,G.gid))).avs")
        check(av[0] > 0 and av[1] > 0, 'the code carries both avatars', str(av))

        # ---- the host decides flag falls
        await A.evaluate("()=>{ closeSheet(); G=null; openTp(); }"); await B.evaluate("()=>{ closeSheet(); G=null; openTp(); }")
        await A.evaluate("nearSheet(null)"); await A.click('#nInv'); await A.wait_for_selector('#nGo'); await A.click('#sheet [data-seg="colour"] button[data-v="white"]'); await A.click('#sheet [data-seg="clock"] button[data-v="3+2"]'); await A.click('#nGo')
        await B.evaluate("nearSheet(null)"); await B.click('#nJoin')
        await handshake(A, B); await B.wait_for_selector('#jYes', timeout=15000); await B.click('#jYes'); await wait_moves(A, 0); await A.wait_for_timeout(300)
        await play(A, 'e2e4'); await wait_moves(B, 1); await A.wait_for_timeout(200)
        await A.evaluate("()=>{ commitClock(); G.left[1]=600; }")  # the host's view: Black is almost out of time
        await A.wait_for_timeout(2200)
        check(await A.evaluate("G.over&&G.reason==='time'") and await B.evaluate("G.over&&G.reason==='time'&&G.result==='1-0'"), 'the host\'s phone decides a flag fall; the guest gets the result')
        await A.evaluate("()=>{ closeSheet(); nearClose(); G=null; openTp(); }"); await B.evaluate("()=>{ closeSheet(); G=null; openTp(); }")

        # ---- a code that doesn't match the person who connects stays Unverified, with a warning
        other = await A.evaluate("(async()=>(await NetCore.newIdentity()).code)()")
        await A.evaluate("c=>ArcadeNet.addFriend({code:c,name:'Someone'})", other)
        await A.evaluate("c=>nearSheet(c)", other); await A.click('#nInv'); await A.wait_for_selector('#nGo'); await A.click('#nGo')
        await B.evaluate("nearSheet(null)"); await B.click('#nJoin')
        await handshake(A, B); await A.wait_for_selector('#nwX', timeout=15000)
        check("isn't the code you added" in await A.inner_text('#sheet'), 'connecting to someone else than the typed code says so')
        check(not (await friend(A, other))['verified'], 'that typed code stays Unverified')
        await A.click('#nwX'); await A.wait_for_timeout(300)

        # ---- Circle of Friends: three different saved friends (two more simulated on A's record)
        await A.evaluate("()=>{ S.tp.nearFriends=['X1','X2']; persist(); }")
        await A.evaluate("()=>{ const a=checkAch(S,{mode:'tp'}); }")
        check('circle' not in await A.evaluate("Object.keys(S.ach)"), 'Circle of Friends needs 3 friends')
        await A.evaluate("c=>{ S.tp.nearFriends.push(c); checkAch(S,{mode:'tp'}); }", codeB)
        check('circle' in await A.evaluate("Object.keys(S.ach)"), 'Circle of Friends with 3 different friends')

        # ---- backup holds the identity
        bk = await A.evaluate("(async()=>{ const c=await makeCode(); const o=await readCode(c); return JSON.parse(o.keys['arcade.net.v1']).code; })()") if await A.evaluate("typeof makeCode") == 'function' else None
        if bk is None:
            await A.goto(U); await A.wait_for_timeout(500)
            bk = await A.evaluate("(async()=>{ const c=await makeCode(); const o=await readCode(c); return JSON.parse(o.keys['arcade.net.v1']).code; })()")
        check(bk == codeA, 'the Arcade backup holds the friend code')

        # ---- a misbehaving phone: everything it sends is checked
        await open_chess(A); await open_chess(B); await A.evaluate("openTp()"); await B.evaluate("openTp()")
        await A.evaluate("nearSheet(null)"); await A.click('#nInv'); await A.wait_for_selector('#nGo'); await A.click('#sheet [data-seg="colour"] button[data-v="white"]'); await A.click('#sheet [data-seg="clock"] button[data-v="10"]'); await A.click('#nGo')
        await B.evaluate("nearSheet(null)"); await B.click('#nJoin')
        await handshake(A, B); await B.wait_for_selector('#jYes', timeout=15000); await B.click('#jYes'); await wait_moves(A, 0); await A.wait_for_timeout(400)
        await play(A, 'e2e4'); await wait_moves(B, 1); await play(B, 'e7e5'); await wait_moves(A, 2); await A.wait_for_timeout(300)
        # A (White) to move. B claims A resigned, offers no draw but "accepts" one, moves for A, and flags A
        await B.evaluate("()=>{ NEAR.conn.send({k:'end',end:1}); NEAR.conn.send({k:'end',end:3}); NEAR.conn.send({k:'over',result:'0-1',reason:'time'}); }")
        await B.evaluate("()=>{ const L=sortedLegal(G.pos); NEAR.conn.send({k:'mv',i:0,ply:3,h:0,left:[1,1]}); }"); await A.wait_for_timeout(600)
        check(await A.evaluate("!G.over&&G.g.moves.length===2&&!tpFind(S,G.gid).end&&!tpFind(S,G.gid).flag"), 'a peer can\'t resign for you, accept a draw you never offered, flag you as guest, or move for you')
        # a longer line that adds a move for A, and a line that rewrites history
        await B.evaluate("()=>NEAR.conn.send({k:'sync',moves:['e2e4','e7e5','g1f3'],end:0,left:[5,5]})"); await A.wait_for_timeout(400)
        check(await A.evaluate("G.g.moves.length===2"), 'a sync can\'t add moves for you')
        await B.evaluate("()=>NEAR.conn.send({k:'sync',moves:['x9z9',{a:1},'<b>'],end:0})"); await A.wait_for_timeout(300)
        check(await A.evaluate("G.g.moves.length===2&&nearLive(G.gid)"), 'a malformed sync is ignored')
        await B.evaluate("()=>{ NEAR.conn._raw('x'.repeat(70000)); NEAR.conn._raw('[1,2]'); NEAR.conn._raw('{\"t\":\"game\",\"d\":{\"k\":\"end\",\"end\":1}}'); NEAR.conn._raw('{\"t\":\"game\",\"s\":\"9\",\"d\":{\"k\":\"end\",\"end\":1}}'); }")
        await A.wait_for_timeout(400)
        check(await A.evaluate("!G.over&&nearLive(G.gid)"), 'oversized, non-object and unsequenced messages are dropped')
        await play(A, 'g1f3'); check(await wait_moves(B, 3), 'the game carries on normally after all that')
        await B.evaluate("()=>NEAR.conn.send({k:'sync',moves:['d2d4','d7d5','c2c4'],end:0})"); await A.wait_for_timeout(600)
        check(await A.evaluate("G.g.moves.join()==='e2e4,e7e5,g1f3'&&!nearLive(G.gid)"), 'a sync that rewrites history is refused: the link closes, the game is unchanged')
        await A.evaluate("()=>{ closeSheet(); nearClose(); G=null; openTp(); }"); await B.evaluate("()=>{ closeSheet(); nearClose(); G=null; openTp(); }")
        for pg in (A, B):
            if await pg.locator('.anet-ov.on [data-b="2"]').count(): await pg.click('.anet-ov.on [data-b="2"]')
        # a hostile invite: markup in the game id and in the host's name
        await A.evaluate("()=>{ const a=JSON.parse(localStorage.getItem('arcade.v1')); a.name='<img src=x onerror=window.__pwned=1>'; localStorage.setItem('arcade.v1',JSON.stringify(a)); }")
        await A.evaluate("()=>{ window.__h=ArcadeNet.host({game:'chess',title:'Chess',meta:{v:1,id:'\"><img src=x onerror=window.__pwned=1>',idb:[1,2,3,4,5,6],c960:-1,p0black:false,clock:null}}).then(c=>{ window.__hc=c; }).catch(()=>{}); }")
        await B.evaluate("nearSheet(null)"); await B.click('#nJoin')
        await handshake(A, B); await B.wait_for_timeout(1200)
        check(await B.evaluate("!window.__pwned&&!document.querySelector('img[src=x]')&&!S.tp.games.some(g=>g.id.includes('<'))"), 'an invite with markup in its game id is refused, nothing runs')
        check(await A.evaluate("!!window.__hc&&window.__hc.peer.name==='Kai'") and await B.evaluate("!window.__pwned"), 'no markup runs from a hostile name')
        hn = await B.evaluate("(window.__lastPeer||'')")
        await A.evaluate("()=>{ window.__hc&&window.__hc.close(); const a=JSON.parse(localStorage.getItem('arcade.v1')); a.name='Alasdair'; localStorage.setItem('arcade.v1',JSON.stringify(a)); }")
        # the same identity on both ends (a backup restored onto a second phone) is refused
        C = await (await br.new_context()).new_page()
        await C.goto(U + 'fonts.css'); netA = await A.evaluate("localStorage.getItem('arcade.net.v1')")
        await C.evaluate("v=>{ localStorage.clear(); localStorage.setItem('arcade.net.v1',v); localStorage.setItem('arcade.v1',JSON.stringify({v:1,name:'Twin',askedName:true,seenVer:'0.17',netIntro:true,set:{lang:'en',motion:false}})); }", netA)
        await C.goto(U); await C.wait_for_timeout(400)
        await A.evaluate("()=>{ ArcadeNet.host({game:'chess',title:'Chess',meta:{}}).catch(e=>{ window.__self=e.message; }); }")
        await C.evaluate("()=>{ ArcadeNet.join({game:'chess',title:'Chess'}).catch(e=>{ window.__self=e.message; }); }")
        await lna(A); await sheet_btn(A, '[data-tt]', 15000); offer = await A.input_value('.anet-ov.on [data-txt]')
        await lna(C); await sheet_btn(C, '[data-pl]', 15000); await C.fill('.anet-ov.on [data-pin]', offer); await C.click('.anet-ov.on [data-use]'); await C.wait_for_timeout(800)
        txt = (await C.inner_text('.anet-ov.on')) if await C.locator('.anet-ov.on').count() else ''
        if 'own invite' not in txt: print('  self:', repr(txt[:200]))
        check("own invite" in txt, 'connecting to your own identity is refused ("That\'s your own invite.")')
        for pg in (A, C):
            if await pg.locator('.anet-ov.on [data-b="2"]').count(): await pg.click('.anet-ov.on [data-b="2"]')

        # ---- outside the Arcade: no Nearby option
        sa = await ctxA.new_page(); await sa.goto('file://' + os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), 'games/chess/dist/standalone.html')); await sa.wait_for_timeout(600)
        await sa.evaluate("openTp()"); await sa.wait_for_timeout(200)
        check(await sa.locator('#tNear').count() == 0 and await sa.evaluate("typeof ArcadeNet") == 'undefined', 'the standalone Chess build has no Nearby option')
        check(not outside, 'no request leaves this machine', ', '.join(outside[:3]))
        check(not errA and not errB, 'no page errors', '; '.join((errA + errB)[:3]))
        await br.close()
        # ---- camera-first: with camera permission the invite carries a real home-network address, not a .local name
        # (Chrome reveals real addresses once camera permission is granted, so the no-camera case needs its own browser)
        for cam in (False, True):
            br2 = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream'] if cam else [])
            ctx = await br2.new_context(); pg = await ctx.new_page(); await pg.goto(U + 'fonts.css')
            await pg.evaluate("c=>{ localStorage.clear(); localStorage.setItem('arcade.net.v1',JSON.stringify({v:1,key:null,code:'',friends:[],seen:{lna:1,cam:c?1:0}})); localStorage.setItem('arcade.v1',JSON.stringify({v:1,name:'T',askedName:true,seenVer:'0.17',set:{lang:'en'}})); }", cam)
            await pg.goto(U); await pg.wait_for_timeout(400)
            await pg.evaluate("()=>{ ArcadeNet.host({game:'chess',title:'Chess',meta:{}}).catch(()=>{}); }")
            await sheet_btn(pg, '[data-tt]', 15000); txt = await pg.input_value('.anet-ov.on [data-txt]')
            kinds = await pg.evaluate("t=>NetCore.unpackConn(t).cands.map(c=>c.t)", txt)
            if cam: check(kinds and kinds[0] == 1, 'with the camera allowed, the invite carries a real home-network address', str(kinds))
            else: check(kinds and all(k == 2 for k in kinds), 'without the camera, only .local names (as before)', str(kinds))
            live = await pg.evaluate("navigator.mediaDevices.enumerateDevices().then(()=>true)")
            await ctx.close(); await br2.close()
    print('all passed' if not fails else f'{len(fails)} FAILED'); sys.exit(1 if fails else 0)

asyncio.run(main())
