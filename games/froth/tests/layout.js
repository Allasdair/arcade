// node tests/layout.js   (Playwright + Chrome; run python3 build.py first)   DUMP=1 lists every untranslated German text
// No sideways scroll at 360 and 390 px in English and German on every screen, sheet and game state; German shows no
// untranslated text; every bubble distinguishable in grayscale in every style; drag, touch, fine, mouse and keyboard aiming,
// cancelling and the swap; drawing time per frame; Android back opens the pause menu; the Arcade build follows the contract.
const path=require('path'), fs=require('fs'), http=require('http');
let pw; try{ pw=require('playwright'); }catch(e){ pw=require('/opt/npm-tools/node_modules/playwright'); }
const DIST=path.join(__dirname,'..','dist'), DUMP=!!process.env.DUMP;
let pass=0, fail=0; const ok=(c,m)=>{ if(c) pass++; else { fail++; console.log('  FAIL: '+m); } };
// served over http: Chrome sometimes reads an empty localStorage after a quick reload of a file:// page
const srv=http.createServer((q,r)=>{ const f=path.join(DIST,decodeURIComponent(q.url.split(/[?#]/)[0])); fs.readFile(f,(e,d)=>{ if(e){ r.writeHead(404); r.end(); return; } r.writeHead(200,{'content-type':'text/html; charset=utf-8'}); r.end(d); }); });
(async()=>{ await new Promise(r=>srv.listen(0,'127.0.0.1',r)); const BASE=`http://127.0.0.1:${srv.address().port}/`, FILE=BASE+'standalone.html';
  const b=await pw.chromium.launch(), t0=Date.now(), missAll=new Set();
  async function page(w,h,lang,prefs){ const ctx=await b.newContext({viewport:{width:w,height:h},hasTouch:true,locale:lang==='de'?'de-DE':'en-US'});
    await ctx.addInitScript(([l,pr])=>{ window.__i18nMiss=new Set(); if(!localStorage.getItem('froth.v1')) localStorage.setItem('froth.v1',JSON.stringify({v:1,xp:0,lang:l||'en',seenVer:'0.1.0',prefs:pr||{}})); },[lang,prefs]);
    const p=await ctx.newPage(); p.errs=[]; p.reqs=[]; p.on('pageerror',e=>p.errs.push(e.message)); p.on('request',r=>{ if(!r.url().startsWith(BASE)&&!/^(data|blob):/.test(r.url())&&!/favicon/.test(r.url())) p.reqs.push(r.url()); });
    await p.goto(FILE); await p.waitForTimeout(250); return p; }
  const noSide=async(p,what)=>{ const r=await p.evaluate(()=>{ const bad=[]; const chk=el=>{ if(el&&el.scrollWidth>el.clientWidth+1) bad.push((el.id||el.className||el.tagName)+' '+el.scrollWidth+'>'+el.clientWidth); };
      chk(document.documentElement); $$('.screen.on .scroll').forEach(chk); if(sheetOn) chk($('#sheet')); if(cur==='game') chk($('.gbar'));
      $$('.screen.on .card, #sheet .srow, #sheet .goal, #sheet button, #cover.on button, #game.on button, .screen.on .gl, #gShots, #gScore').forEach(e=>{ if(e.offsetParent&&e.scrollWidth>e.clientWidth+1) bad.push('cut: '+(e.textContent.trim()||e.id).slice(0,30)); });
      if(cur==='game'&&G){ const r=BC.getBoundingClientRect(); if(r.left<-1||r.right>innerWidth+1||r.bottom>innerHeight+1) bad.push('board outside the screen'); }
      return bad; });
    ok(!r.length,`${what}: fits ${r.join(', ')}`); };
  const settle=p=>p.waitForFunction(()=>!AN.fly,null,{timeout:8000}).then(()=>p.waitForTimeout(60));

  async function screens(w,lang){ const p=await page(w,740,lang), tag=`${w}px ${lang}`;
    const L=[['home',()=>goHome()],['setup',()=>openSetup()],['campaign 1',()=>{ closeSheet(); openCamp(0); }],['campaign 2',()=>{ S.campTab=1; renderCamp(); }],['campaign 3',()=>{ S.campTab=2; renderCamp(); }],
      ['level first',()=>openLevel(LEVELS[0])],['level trick',()=>{ closeSheet(); openLevel(LEVELS[9]); }],['level finale',()=>{ closeSheet(); openLevel(LEVELS[44]); }],['daily',()=>{ closeSheet(); openDaily(); }],
      ...['levels','ach','rec'].map(k=>['progress '+k,`()=>{ closeSheet(); openProgress('${k}'); }`]),['progress records full',()=>{ S.rec.cl['normal']={best:123456,round:12}; openProgress('rec'); }],
      ['style',()=>openStyle()],...[0,1,2,3].map(k=>['style tab '+k,`()=>{ styleTab=STABS[${k}][0]; openStyle(); }`]),
      ['settings',()=>openSettings()],['language',()=>openLang()],['backup',async()=>{ closeSheet(); await openBackup(); }],['how to play',()=>{ closeSheet(); openHowto(); }],['what\'s new',()=>{ closeSheet(); openNews(); }],
      ['game classic',()=>{ closeSheet(); startClassic(); G.st.score=123456; updateHud(); }],['pause classic',()=>openPause()],['game narrow',()=>{ resume(); G=null; S.setup=Object.assign({},S.setup,{diff:'hard',guide:'one',swap:'off',spec:'off',board:'narrow',ceil:'fast'}); startClassic(); }],['setup changed',()=>{ leaveGame(); openSetup(); }],
      ['game level',()=>{ closeSheet(); startLevel(LEVELS[0]); }],['pause level',()=>openPause()],['game trick',()=>{ resume(); G=null; startLevel(LEVELS[9]); }],['game finale',()=>{ G=null; startLevel(LEVELS[44]); G.st.score=123456; updateHud(); }],
      ['results won',()=>{ G.over=true; showResults({won:true,stars:[1,1,0],fresh:[0],ach:[ACH[0].id,ACH[5].id],xp:{xp:30,before:1,after:2,rewards:rewardsAt(2),hints:1},camp:{finished:true}}); }],
      ['results lost',()=>{ G.st.ended='shots'; showResults({won:false,stars:[0,0,0],fresh:[],ach:[]}); }],['results overflow',()=>{ G.st.ended='over'; showResults({won:false,stars:[0,0,0],fresh:[],ach:[]}); }],
      ['daily game',()=>{ G=null; closeSheet(); const d=todayStr(), cfg=dailyCfg(d); startGame({mode:'daily',date:d,cfg,par:cfg.par,st:newGame(cfg)}); }],['daily pause',()=>openPause()],
      ['daily results',()=>{ resume(); G.over=true; showResults({won:true,stars:[1,1,1],fresh:[],ach:[],xp:{xp:40,before:1,after:1,rewards:[],hints:0}}); }],
      ['practice',()=>{ G=null; closeSheet(); startPractice('2026-12-24'); }],['practice results',()=>{ G.over=true; showResults({won:true,stars:[1,0,1],fresh:[],ach:[]}); }],
      ['classic results',()=>{ G=null; closeSheet(); startClassic(); G.over=true; G.st.ended='over'; showResults({won:false,fresh:[],ach:[],cl:{record:true},xp:null}); }],
      ['home with a run',()=>{ G=null; closeSheet(); startLevel(LEVELS[1]); leaveGame(); }]];
    for(const [name,fn] of L){ try{ await p.evaluate(`(${fn.toString()})()`); }catch(e){ ok(false,`${tag} ${name}: ${e.message.split('\n')[0]}`); } await p.waitForTimeout(/game|practice/.test(name)?300:90); await noSide(p,`${tag} ${name}`); }
    if(lang==='de'){ /* "Ring" is the German word too */ const miss=await p.evaluate(()=>{ const out=[], chk=t=>{ if(t&&t!=='Ring'&&T(t)===t&&/[A-Za-z]{3}/.test(t)) out.push(t); };
        LEVELS.forEach(l=>chk(l.tip)); ACH.forEach(a=>{ chk(a.desc); if(a.reward) chk(a.reward); }); COS_KINDS.forEach(([k,n])=>chk(n)); Object.values(TWISTS).forEach(chk); Object.values(SHAPE_NAMES).forEach(chk); Object.values(DDESC).forEach(chk); Object.values(GOAL_SHORT).forEach(chk); DAILY_LABELS.forEach(chk); WDN.forEach(chk); Object.values(MOD_NAMES).forEach(o=>Object.values(o).forEach(chk));
        for(let l=2;l<=10;l++) rewardsAt(l).forEach(chk); starUnlocks().forEach(u=>chk(u.text));
        ['No hints left today. You get +1 for every level-up.','No hint found','No win found from here, but that isn\'t certain. This is the best shot found.','Swapped for you: shoot along the gold line','No swap on this level','Clean glass! +1,000','Can\'t be won from here','Every shot has been tried, and none of them wins from this position. The hint wasn\'t used.','Keep playing','Tap again','Replace saved run?','Thinking…','Clear the level before to unlock this one','Copied','Progress restored',
         'Run ended','The glass overflowed','Practice cleared','Level complete!','Attempt ended','Out of shots','Practise again','End run','End attempt','Relaxed runs aren\'t recorded.','New best score!'].forEach(chk);
        return [...new Set([...window.__i18nMiss,...out])].filter(t=>t!=='Ring'&&!/^[\d\s·:/+★☆%–—.,()?!×✓k-]+$/.test(t)); });
      miss.forEach(m=>missAll.add(m)); ok(!miss.length,`${tag}: untranslated German (${miss.length}): ${miss.slice(0,20).join(' | ')}`); }
    ok(!p.errs.length,`${tag}: no page errors ${p.errs.join('; ')}`); ok(!p.reqs.length,`${tag}: no outside requests ${p.reqs.join(' ')}`); await p.context().close(); }

  async function input(){ const p=await page(360,740,'en');
    // every music track plays its whole eight bars: each melody note and bass line sounds once a loop
    const mus=await p.evaluate(()=>{ audio(); const out=[], keep=SG; for(const it of COS.track){ const g=SONGS[it.id], o={id:it.id,err:'',mel:0,want:0,known:!!g}; out.push(o); if(!g) continue; SG=g; const sd=60/g.bpm/4, t0=AU.ctx.currentTime+5; let made=0; const C=AU.ctx, was=C.createOscillator; C.createOscillator=function(){ made++; return was.call(C); };
        try{ for(let s=0;s<g.len*8;s++){ const b=made; musicStep(s,t0+s*sd,sd); if(g.mel[Math.floor(s/g.len)].some(n=>n[0]===s%g.len)){ o.want++; if(made>b) o.mel++; } } if(!(g.len>0)) o.err='no bar length'; }catch(e){ o.err=e.message; } delete C.createOscillator; } SG=keep; return out; });
    for(const m of mus) ok(m.known&&!m.err&&m.want>0&&m.mel===m.want,`music: ${m.id} plays through (${m.mel} of ${m.want} melody steps) ${m.err}`);
    // grayscale: every pair of cells must differ in every style, on a light and a dark board
    const gs=await p.evaluate(()=>{ const out=[], cells=[1,2,3,4,5,6,7].map(f=>bub(f)).concat([ICE,FIZZ,CREAM,CAP,SYRUP,FRUIT,CORK]), n=48;
      for(const bg of ['#f3e6d0','#1d2a3a']) for(const skin of COS.skin.map(c=>c.id).concat(['hc'])){ const im=cells.map(cell=>{ const c=document.createElement('canvas'); c.width=c.height=n; const g=c.getContext('2d'); g.fillStyle=bg; g.fillRect(0,0,n,n); drawBubble(g,cell,n,skin==='hc'?'soda':skin,skin==='hc'); const d=g.getImageData(0,0,n,n).data, y=[]; for(let i=0;i<d.length;i+=4) y.push(.299*d[i]+.587*d[i+1]+.114*d[i+2]); return y; });
        let min=1e9, pair=''; for(let a=0;a<im.length;a++) for(let c=a+1;c<im.length;c++){ let x=0; for(let i=0;i<n*n;i++) if(Math.abs(im[a][i]-im[c][i])>40) x++; const r=x/(n*n)*100; if(r<min){ min=r; pair=a+'/'+c; } } out.push([skin+' on '+bg,min,pair]); } return out; });
    for(const [s,min,pair] of gs) ok(min>=8,`grayscale: cells distinct in ${s} (closest pair ${pair}: ${min.toFixed(1)}% differs)`);
    await p.evaluate(()=>startLevel(LEVELS[14])); await p.waitForTimeout(350);
    const geo=()=>p.evaluate(()=>{ const r=BC.getBoundingClientRect(), n=nextPos(); return {x:r.left+LY.tx,y:r.top+LY.ty,u:LY.u,nx:r.left+n.x,ny:r.top+n.y}; }), shots=()=>p.evaluate(()=>G.st.shots), aim=()=>p.evaluate(()=>[G.aim,G.aiming]);
    const cdp=await p.context().newCDPSession(p), touch=(type,x,y)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:type==='touchEnd'?[]:[{x,y}]});
    const g=await geo(); ok(g.u*2>=26,`bubbles are ${(g.u*2).toFixed(0)} px across at 360 px`);
    await touch('touchStart',g.x+40,g.y-200); await touch('touchMove',g.x+80,g.y-190); await p.waitForTimeout(60); const a1=await aim(); await touch('touchMove',g.x-60,g.y-190); await p.waitForTimeout(60); const a2=await aim();
    ok(a1[1]&&a1[0]<800&&a2[0]>800,'dragging turns the aim after the finger'); eq0(await shots(),0,'nothing is shot before the finger lifts'); await touch('touchEnd'); await settle(p); eq0(await shots(),1,'lifting the finger shoots');
    await touch('touchStart',g.x+40,g.y-200); await touch('touchMove',g.x+20,g.y-150); await touch('touchMove',g.x,g.y); await p.waitForTimeout(40); await touch('touchEnd'); await p.waitForTimeout(150); eq0(await shots(),1,'sliding back onto the tap cancels');
    await p.touchscreen.tap(g.x+30,g.y-180); await p.waitForTimeout(200); eq0(await shots(),1,'a stray touch in Drag costs no shot'); await p.click('#bShoot'); await settle(p); eq0(await shots(),2,'Shoot fires the line on show');
    const y0=await p.evaluate(()=>[scrollY,G.st.cur,G.st.next]); await p.touchscreen.tap(g.nx,g.ny); await p.waitForTimeout(150); eq0(await p.evaluate(()=>[G.st.cur,G.st.next]),[y0[2],y0[1]],'touching the next bubble swaps'); await p.click('#bSwap'); await p.waitForTimeout(60); eq0(await p.evaluate(()=>[G.st.cur,G.st.next]),[y0[1],y0[2]],'the Swap button swaps back');
    await touch('touchStart',g.x+20,g.y-300); for(let k=1;k<6;k++) await touch('touchMove',g.x+20,g.y-300+k*30); await p.waitForTimeout(40); ok(await p.evaluate(()=>scrollY===0&&document.documentElement.scrollTop===0),'dragging never scrolls the page'); await touch('touchMove',g.x,g.y); await touch('touchEnd');
    await p.evaluate(()=>{ S.prefs.aim='fine'; G.aim=800; G.fine=false; }); await touch('touchStart',g.x,g.y-200); await touch('touchMove',g.x+20,g.y-200); await p.waitForTimeout(40); await touch('touchEnd'); await p.waitForTimeout(60); const f=await aim(); eq0(await shots(),2,'Fine never shoots on lifting'); ok(f[0]<800&&f[0]>=750,'Fine turns slowly ('+f[0]+')');
    await p.evaluate(()=>{ S.prefs.aim='tap'; G.fine=false; }); await p.touchscreen.tap(g.x-40,g.y-250); await settle(p); eq0(await shots(),3,'Touch shoots where you touch');
    await p.evaluate(()=>{ S.prefs.aim='drag'; }); await p.mouse.move(g.x+30,g.y-220); await p.waitForTimeout(40); const m=await aim(); await p.mouse.move(g.x-30,g.y-220); await p.waitForTimeout(40); ok((await aim())[0]>m[0],'the line follows the mouse'); await p.mouse.down(); await p.mouse.up(); await settle(p); eq0(await shots(),4,'a click shoots');
    const k0=(await aim())[0]; await p.keyboard.press('ArrowRight'); ok((await aim())[0]===k0-8,'arrow keys aim'); await p.keyboard.press('Shift+ArrowLeft'); ok((await aim())[0]===k0-7,'Shift aims finely'); await p.keyboard.press('Space'); await settle(p); eq0(await shots(),5,'Space shoots');
    ok(await p.evaluate(()=>!!G.st&&!G.over),'the level is still running');
    // a hint in the finale: shown, and its line is a real shot
    await p.evaluate(()=>{ startLevel(LEVELS[44]); }); await p.waitForTimeout(100); const hn=await p.evaluate(()=>{ const h=S.hints; doHint(); return h; }); await p.waitForFunction(()=>G.hint,null,{timeout:9000}).catch(()=>{}); ok(await p.evaluate(h=>!!G.hint&&S.hints===h-1&&G.st.cur===G.hint.cell,hn),'a hint shows its line and costs one hint');
    // drawing time: full board, flight, pops and drops
    const ms=await p.evaluate(async()=>{ startLevel(LEVELS[44]); const sol=LEVELS[44].sol.map(v=>[v>>1,v&1]), t=[], od=drawBoard; let on=true; const samp=()=>{ if(!on) return; const a=performance.now(); drawBoard(performance.now()); t.push(performance.now()-a); requestAnimationFrame(samp); }; samp();
      for(const [a,w] of sol.slice(0,6)){ if(w) doSwapUI(); G.aim=a; G.aiming=true; doShoot(); while(AN.fly) await new Promise(r=>setTimeout(r,30)); await new Promise(r=>setTimeout(r,350)); } on=false; t.sort((x,y)=>x-y); return [t[t.length>>1],t[Math.floor(t.length*.9)],t.length]; });
    ok(ms[1]<10,`drawing a frame takes ${ms[0].toFixed(1)} ms, ${ms[1].toFixed(1)} ms at the 90th percentile (${ms[2]} frames, no graphics chip)`); console.log(`  frame drawing: median ${ms[0].toFixed(1)} ms, p90 ${ms[1].toFixed(1)} ms`);
    await p.evaluate(()=>history.back()); await p.waitForTimeout(250); ok(await p.evaluate(()=>coverOn()),'Android back opens the pause menu');
    await p.evaluate(()=>resume()); const fp=await p.evaluate(()=>{ saveGame(); return fingerprint(G.st); }); await p.reload(); await p.waitForTimeout(300); ok(await p.evaluate(x=>{ resumeRun(S.run); return fingerprint(G.st)===x; },fp),'after a reload, Continue resumes exactly');
    // play a whole level by its stored solution, through the results sheet
    const won=await p.evaluate(async()=>{ const L=LEVELS[0]; startLevel(L); for(const v of L.sol){ if(v&1) doSwapUI(); G.aim=v>>1; G.aiming=true; if(!doShoot()) return 'shot refused'; for(let i=0;i<200&&(AN.fly||(!G.st.over&&!canAct()));i++) await new Promise(r=>setTimeout(r,20)); } await new Promise(r=>setTimeout(r,2800)); return [G&&G.st.won,sheetOn,campStars(S,L.id)]; });
    eq0([won[0],won[1],won[2]>=2],[true,true,true],'playing the stored solution wins the level, shows the results and gives stars'); ok(!p.errs.length,'input: no page errors '+p.errs.join('; ')); await p.context().close(); }
  const eq0=(a,c,m)=>ok(JSON.stringify(a)===JSON.stringify(c),`${m} (got ${JSON.stringify(a)}, want ${JSON.stringify(c)})`);

  // the home screen in five languages (as the Arcade's own text-fit test does), and the same boards here as in Node
  async function langs(){ for(const l of ['en','es','fr','de','pt']){ const p=await page(320,640,l); for(const w of [320,360,412]){ await p.setViewportSize({width:w,height:740}); await p.evaluate(()=>goHome()); await p.waitForTimeout(80); await noSide(p,`${w}px ${l} home`); } 
      if(l==='en'){ const pins=JSON.parse(fs.readFileSync(path.join(__dirname,'daily_pins.json'),'utf8')); for(const d in pins) eq0(await p.evaluate(x=>dailyFingerprint(x),d),pins[d],`Chrome makes the same Daily as Node (${d})`);
        const X=require('./lib.js').load(); for(const id of ['c4','p8','w15']){ const L=X.levelById(id), st=X.newGame(X.campCfg(L)); for(const v of L.sol) X.shoot(st,v>>1,v&1); eq0(await p.evaluate(i=>{ const L=levelById(i), st=newGame(campCfg(L)); for(const v of L.sol) shoot(st,v>>1,v&1); return fingerprint(st); },id),X.fingerprint(st),`Chrome plays ${id} out exactly as Node does`); } }
      ok(!p.errs.length,`${l}: no page errors ${p.errs.join('; ')}`); await p.context().close(); } }

  // other shapes of screen, left-handed, high contrast
  async function shapes(){ for(const [w,h] of [[320,568],[412,915],[915,412],[1280,800],[820,1180]]){ const p=await page(w,h,'de',{contrast:w===412}); for(const [n,fn] of [['home',()=>goHome()],['finale',()=>startLevel(LEVELS[44])],['left-handed classic',()=>{ G=null; S.lefty=true; refreshShared(); applyLook(); startClassic(); }],['pause',()=>openPause()]]){ await p.evaluate(`(${fn.toString()})()`); await p.waitForTimeout(250); await noSide(p,`${w}×${h} ${n}`); }
      const u=await p.evaluate(()=>{ const o={}; resume(); const bs=['#bSwap','#bShoot','#bHint','#bPause'].map(q=>$(q).getBoundingClientRect()); o.small=bs.filter(r=>r.height<40||r.width<40).length; o.out=bs.filter(r=>r.right>innerWidth+1||r.bottom>innerHeight+1||r.left<-1).length; o.u=LY.u; return o; }); ok(!u.small&&!u.out,`${w}×${h}: buttons on screen and at least 40 px (${JSON.stringify(u)})`); ok(!p.errs.length,`${w}×${h}: no page errors ${p.errs.join('; ')}`); await p.context().close(); } }

  async function arcade(){ const ctx=await b.newContext({viewport:{width:360,height:740},hasTouch:true}); await ctx.addInitScript(()=>{ if(!localStorage.getItem('arcade.v1')) localStorage.setItem('arcade.v1',JSON.stringify({set:{appearance:'dark',motion:true,sfx:false,music:false,haptics:false,fullscreen:false,cb:true,lefty:false,lang:'en'},name:'Tester'})); });
    const p=await ctx.newPage(), errs=[]; p.on('pageerror',e=>errs.push(e.message)); await p.goto(BASE+'froth/index.html#game-settings'); await p.waitForTimeout(300); const arc0=await p.evaluate(()=>localStorage.getItem('arcade.v1'));
    ok(await p.evaluate(()=>cur==='set'&&!location.hash),'#game-settings opens settings and clears the hash'); ok(await p.evaluate(()=>!!$('#arcSet')&&!$('#langBtn')),'inside Arcade: an Arcade settings row; shared settings hidden');
    ok(await p.evaluate(()=>P.cb&&contrastOn()&&document.documentElement.classList.contains('dark')),'shared settings apply'); await p.evaluate(()=>goHome()); ok(await p.evaluate(()=>!$('#arcadeBtn').hidden),'‹ Arcade button shows');
    await p.evaluate(()=>{ startClassic(); G.aim=700; doShoot(); }); await p.waitForTimeout(1200); await p.evaluate(()=>{ persist(); writeSummary(); }); const keys=await p.evaluate(()=>Object.keys(localStorage)); ok(keys.every(k=>k.startsWith('froth.')||k==='arcade.v1'||k==='arcade.summary.froth'),'only froth.* keys plus the summary: '+keys.join(','));
    const s=await p.evaluate(()=>[JSON.parse(localStorage.getItem('arcade.summary.froth')),localStorage.getItem('arcade.v1')]); ok(s[0]&&s[0].game==='froth'&&s[0].ach.length===28,'summary written'); ok(s[1]===arc0,'the Arcade\'s own data is untouched'); ok(!errs.length,'Arcade build: no page errors '+errs.join('; ')); await ctx.close(); }

  const run=async f=>{ try{ await f(); }catch(e){ ok(false,'crashed: '+e.message.split('\n')[0]); } };
  await run(input); // alone first: it times drawing
  await Promise.all([run(()=>screens(360,'en')),run(()=>screens(360,'de')),run(()=>screens(390,'en')),run(()=>screens(390,'de'))]); await Promise.all([run(shapes),run(arcade),run(langs)]);
  if(DUMP) fs.writeFileSync('/tmp/froth_miss.json',JSON.stringify([...missAll],null,1));
  await b.close(); srv.close(); console.log(`\n${pass} passed, ${fail} failed in ${((Date.now()-t0)/1000).toFixed(0)} s`); process.exit(fail?1:0); })();
