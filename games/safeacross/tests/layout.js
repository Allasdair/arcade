// node tests/layout.js [screens|play|arcade]   (Playwright + Chrome; run python3 build.py first)
// SHOTS=folder saves screenshots of every screen it opens.
const {chromium}=require('playwright'); const path=require('path'), fs=require('fs'), http=require('http');
const DIST=path.join(__dirname,'..','dist'), ONLY=process.argv[2]||'', SHOTS=process.env.SHOTS||''; let pass=0, fail=0, PORT=0; const ok=(c,m)=>{ if(c) pass++; else { fail++; console.log('  FAIL: '+m); } };
// served over http: Chrome sometimes reads an empty localStorage after a quick reload of a file:// page
const srv=http.createServer((q,r)=>{ const f=path.join(DIST,decodeURIComponent(q.url.split(/[?#]/)[0])); if(!f.startsWith(DIST)||!fs.existsSync(f)){ r.writeHead(204); r.end(); return; } r.setHeader('content-type',f.endsWith('.html')?'text/html':'application/octet-stream'); r.end(fs.readFileSync(f)); });
const SEEN={seenVer:'0.1.0',howto:true};
async function page(b,o){ o=o||{}; const vp=o.vp||{width:390,height:844}; const p=await b.newPage({viewport:vp,hasTouch:true,isMobile:vp.width<600,deviceScaleFactor:o.dpr||2});
  p.errs=[]; p.on('pageerror',e=>p.errs.push(e.message)); p.on('console',m=>{ if(m.type()==='error') p.errs.push(m.text()); }); p.reqs=[]; p.on('request',r=>p.reqs.push(r.url()));
  await p.addInitScript(o=>{ window.__i18nMiss=new Set(); if(window.name==='seeded') return; window.name='seeded'; if(o.save) localStorage.setItem('safeacross.v1',JSON.stringify(o.save)); if(o.arcade) localStorage.setItem('arcade.v1',JSON.stringify(o.arcade)); },{save:o.save||null,arcade:o.arcade||null});
  await p.goto(`http://localhost:${PORT}/${o.file||'standalone.html'}${o.hash||''}`); await p.waitForTimeout(250); return p; }
// nothing scrolls sideways, and no button or label is cut off
const fits=async(p,what)=>{ const r=await p.evaluate(()=>{ const els=[document.documentElement,...document.querySelectorAll('.screen.on .scroll,#sheet')], cut=[];
    for(const e of document.querySelectorAll('.screen.on button,.screen.on b,.screen.on .n,#sheet button,#sheet .n,#sheet b')){ if(!e.offsetParent) continue; if(e.scrollWidth-e.clientWidth>1&&getComputedStyle(e).display!=='inline') cut.push(e.textContent.trim().slice(0,30)); }
    return {w:Math.max(...els.map(e=>e.scrollWidth-e.clientWidth)),cut}; });
  ok(r.w<=1,`${what}: no sideways scroll (${r.w}px)`); ok(!r.cut.length,`${what}: text is cut off: ${r.cut.join(' | ')}`); };
const play=(p,o)=>p.evaluate(o=>{ closeSheet(); goHome(); startGame(o); },o);

async function screens(b){ await Promise.all([[360,740,'en'],[360,740,'de'],[390,844,'es'],[390,844,'fr'],[390,844,'pt']].map(async([w,h,lang])=>{ const p=await page(b,{vp:{width:w,height:h},save:Object.assign({lang,xp:900},SEEN)}), tag=`${w}px ${lang}`;
    let n=0; const vis=async(name,fn)=>{ await p.evaluate(fn); await p.waitForTimeout(110); await fits(p,`${tag} ${name}`); if(SHOTS) await p.screenshot({path:`${SHOTS}/${lang}-${String(++n).padStart(2,'0')}-${name.replace(/\W+/g,'-')}.png`}); };
    for(const [name,fn] of [['home','renderHome()'],['classic sheet','openSetup()'],['endless sheet','S.setup.length="endless";openSetup()'],['campaign','S.setup.length="medium";closeSheet();openCamp(0)'],['level sheet','openLevel(LEVEL_BY.v7)'],['quiet level','openLevel(LEVEL_BY.v10)'],['daily','closeSheet();goHome();openDaily()'],
      ['records','closeSheet();openRecords()'],['progress','openProgress("levels")'],['achievements','openProgress("ach")'],['style','styleTab="animal";openStyle()'],['style countryside','styleTab="side";renderStyle()'],['style traffic','styleTab="traffic";renderStyle()'],['style sound','styleTab="sound";renderStyle()'],
      ['settings','openSettings()'],['settings d-pad','S.ctl.pad="on";renderSettings&&renderSettings()'],['how to play','S.ctl.pad="off";openHowto()'],['whats new','closeSheet();openNews()'],['backup','closeSheet();openBackup()'],['game','closeSheet();goHome();startGame({mode:"campaign",lid:"r5"})']]) await vis(name,fn);
    await p.waitForTimeout(700); await vis('pause','pauseGame()');
    await vis('results','closeSheet();G.st.phase="done";G.st.got=worldFor(G.st.cfg).littles.map((_,i)=>i);G.st.clock=1900;G.state="end";finishGame()');
    ok(await p.evaluate(()=>sheetOn&&!!document.querySelector('#rHome')),`${tag}: a finished level shows results`);
    await vis('daily results','closeSheet();goHome();startGame({mode:"daily",date:todayStr()});G.st.phase="over";G.st.how="splash";G.state="end";finishGame()');
    await vis('endless results','closeSheet();goHome();S.setup.length="endless";startGame({mode:"classic"});G.st.max=61;G.st.phase="over";G.st.how="dawn";G.state="end";finishGame()');
    ok(!p.errs.length,`${tag}: no page errors ${p.errs.join(' | ')}`);
    if(lang!=='en'){ const miss=await p.evaluate(()=>[...window.__i18nMiss].filter(t=>/\b(the|and|your|with|lives|home|hop|rows?|little|best|play|lanes?|every)\b/i.test(t)&&tr(t)==null&&![...DICT.values()].some(v=>v===t||v.includes(t)))); ok(!miss.length,`${lang}: untranslated English: ${miss.join(' | ')}`); }
    await p.close(); })); }

async function playing(b){
  await Promise.all([
  (async()=>{ // touch, keyboard, pause and resume
    const p=await page(b,{save:SEEN}); await p.evaluate(()=>{ startGame({mode:'campaign',lid:'v1'}); worldFor(G.st.cfg).lane=(f=>r=>{ const L=f(r); return r>0&&r<6&&L?{t:'grass',block:[]}:L; })(worldFor(G.st.cfg).lane); }); await p.waitForTimeout(150);
    const sb=await p.$eval('#scr',e=>{ const r=e.getBoundingClientRect(); return [r.left+r.width/2,r.top+r.height/2]; }); const cdp=await p.context().newCDPSession(p);
    const pos=()=>p.evaluate(()=>[G.st.row,Math.round((G.st.x-U/2)/U)]);
    const swipe=async(dx,dy)=>{ await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:sb[0],y:sb[1],id:1}]}); for(let i=1;i<=3;i++) await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:sb[0]+dx*i/3,y:sb[1]+dy*i/3,id:1}]}); await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]}); await p.waitForTimeout(260); };
    let a=await pos(); await p.touchscreen.tap(sb[0],sb[1]); await p.waitForTimeout(260); let z=await pos(); ok(z[0]===a[0]+1&&z[1]===a[1],`a tap hops forward (${a} to ${z})`);
    a=z; await swipe(-60,5); z=await pos(); ok(z[1]===a[1]-1&&z[0]===a[0],`a left swipe hops left (${a} to ${z})`); a=z; await swipe(60,5); z=await pos(); ok(z[1]===a[1]+1,`a right swipe hops right (${a} to ${z})`);
    a=z; await swipe(4,60); z=await pos(); ok(z[0]===a[0]-1,`a swipe down hops back (${a} to ${z})`); a=z; await swipe(4,-60); z=await pos(); ok(z[0]===a[0]+1,`a swipe up hops forward once (${a} to ${z})`);
    for(const [k,i,d] of [['ArrowUp',0,1],['a',1,-1],['ArrowRight',1,1],['s',0,-1],[' ',0,1]]){ a=await pos(); await p.keyboard.press(k); await p.waitForTimeout(240); z=await pos(); ok(z[i]===a[i]+d,`keyboard ${JSON.stringify(k)} (${a} to ${z})`); }
    await p.keyboard.press('p'); await p.waitForTimeout(100); ok(await p.evaluate(()=>G.state==='pause'),'P pauses'); await p.keyboard.press('p'); await p.waitForTimeout(2300); ok(await p.evaluate(()=>G.state==='play'),'P resumes after 3-2-1');
    await p.goBack(); await p.waitForTimeout(450); ok(await p.evaluate(()=>G&&G.state==='pause'),'Android back pauses the game'); const was=await p.evaluate(()=>[G.st.row,G.st.tick]);
    await p.reload(); await p.waitForSelector('#hCont',{timeout:4000}).catch(()=>{}); ok(await p.evaluate(()=>!!document.querySelector('#hCont')),'after a reload, Continue is on home'); await p.click('#hCont'); await p.waitForTimeout(700);
    const now=await p.evaluate(()=>[G.st.row,G.st.tick]); ok(now[0]===was[0]&&now[1]===was[1],`Continue puts you back in the same place (${was} and ${now})`); ok(!p.errs.length,'touch and keyboard: no page errors '+p.errs.join(' | ')); await p.close(); })(),
  (async()=>{ // D-pad and left-handed
    const p=await page(b,{vp:{width:360,height:740},save:Object.assign({ctl:{pad:'on'}},SEEN)}); await play(p,{mode:'campaign',lid:'v1'}); await p.waitForTimeout(150); const r0=await p.evaluate(()=>[G.st.row,G.st.x]); await p.tap('#dpad [data-d="l"]'); await p.waitForTimeout(260);
    ok(await p.evaluate(r=>G.st.x<r[1],r0),'D-pad: left hops left'); await fits(p,'D-pad game'); if(SHOTS) await p.screenshot({path:SHOTS+'/x-dpad.png'}); const L=await p.$eval('#dpad',e=>e.getBoundingClientRect().left+e.getBoundingClientRect().width/2); const min=await p.$$eval('#dpad [data-d]',e=>Math.min(...e.map(x=>Math.min(x.offsetWidth,x.offsetHeight)))); ok(min>=44,`D-pad buttons are at least 44 px (${min})`);
    await p.evaluate(()=>{ S.lefty=true; P.lefty=true; applyLook(); resize(); }); await p.waitForTimeout(100); ok(await p.$eval('#dpad',e=>e.getBoundingClientRect().left+e.getBoundingClientRect().width/2)>=L,'left-handed: the D-pad is not further left'); await p.close(); })(),
  (async()=>{ // a whole run in the real page: the answers of a Quiet Road, hop by hop
    const p=await page(b,{save:SEEN}); await play(p,{mode:'campaign',lid:'v10'}); const ans=await p.evaluate(()=>LEVEL_DATA.v10.ans); for(const d of ans){ await p.evaluate(d=>send(d),d); await p.waitForTimeout(210); } await p.waitForSelector('#rHome',{timeout:6000}).catch(()=>{});
    const r=await p.evaluate(()=>({s:campOf(S,'v10').s,open:sheetOn,next:!!document.querySelector('#rNext'),run:S.run})); ok(r.open&&r.s.join()==='1,1,1',`Quiet Road: its answer brings everyone home for three stars (${r.s})`); ok(!r.run,'a finished level leaves nothing to continue'); ok(!p.errs.length,'quiet: no page errors '+p.errs.join(' | ')); await p.close(); })(),
  (async()=>{ // computer screen, dark, colourblind, no motion
    const p=await page(b,{vp:{width:1280,height:800},dpr:1,save:Object.assign({appearance:'dark',cb:true,motion:false},SEEN)}); await fits(p,'1280 px home'); if(SHOTS) await p.screenshot({path:SHOTS+'/x-wide-home.png'}); await play(p,{mode:'campaign',lid:'c5'}); await p.waitForTimeout(400); await fits(p,'1280 px game'); if(SHOTS) await p.screenshot({path:SHOTS+'/x-wide-game.png'}); ok(!p.errs.length,'wide: no page errors '+p.errs.join(' | ')); await p.close();
    const q=await page(b,{vp:{width:844,height:390},save:SEEN}); await fits(q,'landscape home'); await play(q,{mode:'campaign',lid:'c5'}); await q.waitForTimeout(400); await fits(q,'landscape game'); if(SHOTS) await q.screenshot({path:SHOTS+'/x-landscape.png'}); ok(await q.evaluate(()=>rowsAhead()>=3),'landscape: at least 3 rows ahead are in view'); await q.close(); })()]);
  // speed: on its own, so nothing else slows it
  { const p=await page(b,{vp:{width:412,height:915},dpr:3,save:SEEN}); await play(p,{mode:'campaign',lid:'c14'}); await p.evaluate(()=>{ DT.length=0; const t=setInterval(()=>{ if(!G||G.state!=='play') return clearInterval(t); G.st.inv=99; G.st.lives=5; send('u'); },300); }); await p.waitForTimeout(3500);
    const d=await p.evaluate(()=>{ const a=[...DT].sort((x,y)=>x-y); return [a[Math.floor(a.length*.9)],a.length]; }); ok(d[0]<10,`a night level draws in ${d[0].toFixed(2)} ms at 90% (${d[1]} frames)`); console.log(`  (drawing: ${d[0].toFixed(2)} ms, 90th percentile, ${d[1]} frames)`); await p.close(); } }

async function arcade(b){
  { const p=await page(b,{save:SEEN}); ok(await p.evaluate(()=>!!document.querySelector('meta[http-equiv="Content-Security-Policy"]')),'standalone has a strict CSP'); await play(p,{mode:'classic'}); await p.waitForTimeout(800); ok(p.reqs.every(u=>u.startsWith(`http://localhost:${PORT}/`)||/^(data|blob):/.test(u)),'no outside requests'); await p.close(); }
  { const p=await page(b,{file:'demo.html'}); await p.waitForTimeout(500); if(SHOTS) await p.screenshot({path:SHOTS+'/x-first.png'}); ok(await p.evaluate(()=>cur==='home'&&!!document.querySelector('#homeBody button')),'the demo opens on home for a new player'); ok(!p.errs.length,'demo: no page errors '+p.errs.join(' | ')); await p.close(); }
  const arc={name:'Ali',avatar:3,set:{appearance:'dark',motion:false,sfx:false,music:false,haptics:false,fullscreen:false,cb:true,lefty:true,lang:'en'}}, file='safeacross/index.html';
  { const p=await page(b,{file,arcade:arc,save:Object.assign({xp:60},SEEN)});
    const r=await p.evaluate(()=>({arcade:ARCADE,P:{name:P.name,sfx:P.sfx,cb:P.cb,lefty:P.lefty,motion:P.motion},btn:!document.querySelector('#arcadeBtn').hidden,set:!!document.querySelector('#settingsBtn'),fonts:!!document.querySelector('link[href="../fonts.css"]')}));
    ok(r.arcade,'window.__ARCADE__ is set'); ok(r.P.name==='Ali'&&r.P.sfx===false&&r.P.cb===true&&r.P.lefty===true&&r.P.motion===false,'shared settings and the name come from arcade.v1'); ok(r.btn,'#arcadeBtn shows on home'); ok(r.set,'#settingsBtn exists'); ok(r.fonts,'links ../fonts.css');
    await p.evaluate(()=>{ S.xp+=10; persist(); }); await p.waitForTimeout(450); const keys=await p.evaluate(()=>Object.keys(localStorage)); ok(keys.every(k=>k.startsWith('safeacross.')||k==='arcade.v1'||k==='arcade.summary.safeacross'),`only safeacross.* keys are written (${keys.join(', ')})`);
    ok(await p.evaluate(()=>localStorage.getItem('arcade.v1'))===JSON.stringify(arc),'arcade.v1 is never written'); const sm=await p.evaluate(()=>JSON.parse(localStorage.getItem('arcade.summary.safeacross'))); ok(sm&&sm.game==='safeacross'&&sm.maxLevel===10&&sm.ach.length===30&&sm.hi.length===3&&sm.xp===70,'the summary has every field, written 300 ms after a save');
    ok(!/frog/i.test(JSON.stringify(sm)),'the summary doesn\'t give the secret away');
    await p.evaluate(()=>openSettings()); const st=await p.evaluate(()=>({arc:!!document.querySelector('#arcSet'),lang:!!document.querySelector('#langBtn'),lefty:!!document.querySelector('[data-sw="lefty"]'),music:!!document.querySelector('[data-sw="music"]')})); ok(st.arc&&!st.lang&&!st.lefty&&!st.music,'inside Arcade, settings show only game options plus "Arcade settings"');
    const src=await p.evaluate(()=>[leaveTo.toString(),ARCADE_HOME,ARCADE_PREFS]); ok(/location\.replace\(url\)/.test(src[0]),'leaves with location.replace'); ok(src[1]==='../index.html'&&src[2]==='../index.html#prefs','ARCADE_HOME and ARCADE_PREFS'); ok(!/serviceWorker\.register/.test(await p.content()),'no service worker'); await p.close(); }
  { const q=await page(b,{file,arcade:arc,hash:'#game-settings',save:SEEN}); await q.waitForTimeout(200); ok(await q.evaluate(()=>cur==='set'&&location.hash===''),'#game-settings opens settings and clears the hash'); await q.close(); } }

srv.listen(0,async()=>{ PORT=srv.address().port; if(SHOTS) fs.mkdirSync(SHOTS,{recursive:true}); const b=await chromium.launch(), t0=Date.now(); const parts={screens,play:playing,arcade}; for(const k of Object.keys(parts)) if(!ONLY||ONLY===k) await parts[k](b);
  await b.close(); srv.close(); console.log(`\n${pass} passed, ${fail} failed (${((Date.now()-t0)/1000).toFixed(0)} s)`); process.exit(fail?1:0); });
