// node tests/layout.js   (Playwright + Chrome; run python3 build.py first)
const {chromium}=require('playwright'); const path=require('path');
const DIST=path.join(__dirname,'..','dist'); let pass=0, fail=0; const ok=(c,m)=>{ if(c) pass++; else { fail++; console.log('  FAIL: '+m); } };
const url=f=>'file://'+path.join(DIST,f);
async function page(b,o){ o=o||{}; const vp=o.vp||{width:390,height:844}; const p=await b.newPage({viewport:vp,hasTouch:true,isMobile:vp.width<600,deviceScaleFactor:2});
  p.errs=[]; p.on('pageerror',e=>p.errs.push(e.message)); p.on('console',m=>{ if(m.type()==='error') p.errs.push(m.text()); });
  p.reqs=[]; p.on('request',r=>p.reqs.push(r.url()));
  await p.addInitScript(o=>{ window.__i18nMiss=new Set(); if(window.name==='seeded') return; window.name='seeded'; try{ sessionStorage.setItem('seedCount',String(+(sessionStorage.getItem('seedCount')||0)+1)); }catch(e){} if(o.save) localStorage.setItem('starling.v1',JSON.stringify(o.save)); if(o.arcade) localStorage.setItem('arcade.v1',JSON.stringify(o.arcade)); },{save:o.save||null,arcade:o.arcade||null});
  await p.goto(url(o.file||'standalone.html')+(o.hash||'')); await p.waitForTimeout(250); return p; }
const noSide=async(p,what)=>{ const w=await p.evaluate(()=>{ const els=[document.documentElement,...document.querySelectorAll('.screen.on .scroll,#sheet')]; return Math.max(...els.map(e=>e.scrollWidth-e.clientWidth)); }); ok(w<=1,`${what}: no sideways scroll (${w}px)`); };
async function screens(p,tag){ const vis=async(name,fn)=>{ await p.evaluate(fn); await p.waitForTimeout(110); await noSide(p,`${tag} ${name}`); };
  for(const [n,fn] of [['home','renderHome()'],['classic sheet','openSetup()'],['campaign','closeSheet();openCamp(0)'],['level sheet','openLevel(LEVEL_BY.ne5)'],['worlds','closeSheet();openCamp(-1)'],['level twist','openLevel(LEVEL_BY.ne14)'],['daily','closeSheet();goHome();openDaily()'],
    ['records','closeSheet();openRecords()'],['progress','openProgress("levels")'],['achievements','openProgress("ach")'],['style','openStyle()'],['style enemies','styleTab="enemy";renderStyle()'],['style sounds','styleTab="sound";renderStyle()'],['settings','openSettings()'],['how to play','openHowto()'],['what\'s new','closeSheet();openNews()'],['backup','closeSheet();openBackup()'],
    ['game','closeSheet();goHome();startGame({mode:"campaign",lid:"pl1"})']]) await vis(n,fn);
  await p.waitForTimeout(2100); await vis('pause','pauseGame()');
  await p.evaluate(()=>{ closeSheet(); G.state='play'; G.st.enemies=[]; G.st.stage.lastSpawn=0; }); await p.waitForTimeout(2600);
  await noSide(p,`${tag} results`); ok(await p.evaluate(()=>sheetOn&&!!document.querySelector('#rHome')),`${tag}: a cleared level shows results`);
  await p.evaluate(()=>{ closeSheet(); goHome(); startGame({mode:'daily',date:todayStr()}); }); await p.waitForTimeout(2200); await p.evaluate(()=>{ G.state='play'; finish(G.st,false); G.state='end'; finishGame(); }); await p.waitForTimeout(200); await noSide(p,`${tag} daily results`); await p.evaluate(()=>goHome()); }

(async()=>{ const b=await chromium.launch(); const t0=Date.now();
  for(const w of [360,390]) for(const lang of ['en','de']){ const p=await page(b,{vp:{width:w,height:780},save:{lang,seenVer:'0.2.1',howto:true,xp:900}}); await screens(p,`${w}px ${lang}`);
    ok(!p.errs.length,`${w}px ${lang}: no page errors ${p.errs.join(' | ')}`);
    if(lang==='de'&&w===390){ const miss=await p.evaluate(()=>[...window.__i18nMiss].filter(t=>!/^[\d\s.,:/×·—★☆+%-]+$/.test(t)&&!/^(SELECT|START)$/.test(t)));
      const en=miss.filter(t=>/\b(the|and|your|stage|stages|enemies|level|clear|with|lives|shots?|fire|roll)\b/i.test(t)&&!/[äöüß]|Welle|Level \d|\d Level|Gegner|Leben/.test(t)); console.log(`  (German: ${en.length} English strings seen${en.length?': '+en.join(' | '):''})`); ok(!en.length,'German shows no untranslated English'); }
    await p.close(); }

  // the ship and HUD don't overlap at 360 px; enemy shots contrast with every theme's background
  { const p=await page(b,{vp:{width:360,height:740},save:{seenVer:'0.2.1'}}); await p.evaluate(()=>startGame({mode:'campaign',lid:'ne1'})); await p.waitForTimeout(2300);
    const r=await p.evaluate(()=>{ const sh=G.st.ship, x=LY.ox+sh.x*LY.s, y=LY.oy+sh.y*LY.s, R=SHIP_R*1.45*LY.s; return {x,y,R,w:LY.w,h:LY.h}; });
    const boxes=[[0,0,140,50],[r.w-90,0,r.w,40],[0,r.h-34,120,r.h],[r.w-34,r.h-34,r.w,r.h]];
    const hit=boxes.some(([x0,y0,x1,y1])=>r.x+r.R>x0&&r.x-r.R<x1&&r.y+r.R>y0&&r.y-r.R<y1); ok(!hit,`the ship starts clear of the HUD at 360 px (${r.x|0},${r.y|0} in ${r.w|0}×${r.h|0})`);
    const lum=h=>{ const n=parseInt(h.slice(1),16), c=[n>>16,n>>8&255,n&255].map(v=>{ v/=255; return v<=.03928?v/12.92:Math.pow((v+.055)/1.055,2.4); }); return .2126*c[0]+.7152*c[1]+.0722*c[2]; };
    const th=await p.evaluate(()=>THEMES); for(const [k,t] of Object.entries(th)) for(const c of [t.es,t.es2]){ for(const bg of [t.bg,t.bg2]){ const a=lum(c), z=lum(bg), cr=(Math.max(a,z)+.05)/(Math.min(a,z)+.05); ok(cr>=3,`${k}: enemy shots ${c} contrast ${cr.toFixed(1)}:1 with ${bg}`); } }
    await p.close(); }

  // controls
  { const p=await page(b,{save:{seenVer:'0.2.1',ctl:{layout:'dpad',autofire:'hold',size:'normal'}}}); await p.evaluate(()=>startGame({mode:'campaign',lid:'ne1'})); await p.waitForTimeout(2200);
    const before=await p.evaluate(()=>[G.st.stats.volleys,G.st.ship.x]); const sb=await p.$eval('#scr',e=>{ const r=e.getBoundingClientRect(); return [r.left+r.width/2,r.top+r.height/2]; });
    await p.touchscreen.tap(sb[0],sb[1]); await p.waitForTimeout(150); ok(await p.evaluate(b=>G.st.stats.volleys===b[0]&&G.state==='play',before),'screen touches are ignored during play');
    const cdp=await p.context().newCDPSession(p); const at=async(sel,dx,dy)=>p.$eval(sel,(e,d)=>{ const r=e.getBoundingClientRect(); return [r.left+r.width/2+d[0]*r.width,r.top+r.height/2+d[1]*r.height]; },[dx||0,dy||0]);
    const left=await at('#dpad',-0.35,0), A=await at('.ab .a');
    await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:left[0],y:left[1],id:1}]}); await p.waitForTimeout(80);
    await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:left[0],y:left[1],id:1},{x:A[0],y:A[1],id:2}]}); await p.waitForTimeout(500);
    const both=await p.evaluate(b=>[G.st.in.left,G.st.in.fire,G.st.stats.volleys>b[0],G.st.ship.x<b[1]],before); ok(both[0]===1&&both[1]===1&&both[2]&&both[3],`holding ◀ while pressing A both register (${both})`);
    await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]}); await p.waitForTimeout(80); ok(await p.evaluate(()=>!G.st.in.left&&!G.st.in.fire),'releasing lets go of both');
    const dg=await at('#dpad',-0.33,-0.33); await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:dg[0],y:dg[1],id:3}]}); await p.waitForTimeout(80);
    ok(await p.evaluate(()=>G.st.in.up&&G.st.in.left),'one thumb holds a diagonal on the D-pad'); await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
    await p.evaluate(()=>{ G.st.ship.rollCd=0; G.st.bombs=1; }); await p.tap('.ab .b'); await p.waitForTimeout(80); ok(await p.evaluate(()=>G.st.stats.rolls===1),'B rolls');
    await p.tap('[data-b="select"]'); await p.waitForTimeout(80); ok(await p.evaluate(()=>G.st.bombs===0&&G.st.stats.bombs===1),'Select drops a bomb');
    await p.tap('[data-b="start"]'); await p.waitForTimeout(120); ok(await p.evaluate(()=>G.state==='pause'),'Start pauses');
    await p.evaluate(()=>{ closeSheet(); resumeGame(); }); await p.waitForTimeout(2200); await p.goBack(); await p.waitForTimeout(450); ok(await p.evaluate(()=>G&&G.state==='pause'),'Android back pauses the game');
    const sc=await p.evaluate(()=>G.st.tick); await p.reload(); await p.waitForSelector('#hCont',{timeout:4000}).catch(()=>{}); ok(await p.evaluate(()=>!!document.querySelector('#hCont')),'after a reload, Continue is on home'); if(!await p.evaluate(()=>!!document.querySelector('#hCont'))) console.log('  debug:',await p.evaluate(()=>{ const r=localStorage.getItem('starling.v1'), s=r&&JSON.parse(r); return JSON.stringify({len:r&&r.length,v:s&&s.v,run:s&&s.run&&s.run.lid,mode:s&&s.run&&s.run.mode,cur,url:location.href,seeds:sessionStorage.getItem('seedCount'),hist:history.length}); }));
    await p.click('#hCont'); await p.waitForTimeout(2300); ok(await p.evaluate(t=>G&&G.st.tick>=t,sc),'Continue resumes the run with a 3-2-1');
    await p.keyboard.down('ArrowLeft'); await p.keyboard.down(' '); await p.waitForTimeout(300); ok(await p.evaluate(()=>G.st.in.left&&G.st.in.fire),'keyboard: arrows and Space'); await p.keyboard.up('ArrowLeft'); await p.keyboard.up(' ');
    await p.keyboard.down('w'); await p.waitForTimeout(100); ok(await p.evaluate(()=>G.st.in.up),'keyboard: WASD'); await p.keyboard.up('w');
    await p.evaluate(()=>{ G.st.ship.rollCd=0; }); await p.keyboard.press('Shift'); await p.waitForTimeout(80); ok(await p.evaluate(()=>G.st.stats.rolls>=1),'keyboard: Shift rolls');
    await p.evaluate(()=>{ G.st.bombs=1; }); await p.keyboard.press('c'); await p.waitForTimeout(80); ok(await p.evaluate(()=>G.st.bombs===0),'keyboard: C drops a bomb'); await p.keyboard.press('p'); await p.waitForTimeout(80); ok(await p.evaluate(()=>G.state==='pause'),'keyboard: P pauses');
    ok(!p.errs.length,'controls: no page errors '+p.errs.join(' | ')); await p.close(); }
  // the three layouts and the left-handed swap
  for(const layout of ['dpad','donly','stick']){ const p=await page(b,{save:{seenVer:'0.2.1',ctl:{layout,autofire:'hold',size:'normal'}}});
    await p.evaluate(()=>startGame({mode:'campaign',lid:'ne1'})); await p.waitForTimeout(2200); const x0=await p.evaluate(()=>G.st.ship.x);
    if(layout==='stick'){ const cdp=await p.context().newCDPSession(p); const r=await p.$eval('#steerPad',e=>{ const q=e.getBoundingClientRect(); return [q.left+q.width/2,q.top+q.height/2]; });
      await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:r[0],y:r[1],id:1}]}); for(let i=1;i<=6;i++){ await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:r[0]-i*8,y:r[1],id:1}]}); await p.waitForTimeout(30); }
      await p.waitForTimeout(400); ok(await p.evaluate(x=>G.st.ship.x<x-40,x0),'thumbstick: the ship follows a drag'); await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
      const fr=await p.$eval('#firePad',e=>{ const q=e.getBoundingClientRect(); return [q.left+q.width/2,q.top+q.height/2]; }); await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:fr[0],y:fr[1],id:2}]}); await p.waitForTimeout(300);
      ok(await p.evaluate(()=>G.st.stats.volleys>0),'thumbstick: holding the right half fires'); await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]}); }
    else { const l=await p.$eval('#dpad',e=>{ const q=e.getBoundingClientRect(); return [q.left+q.width*.15,q.top+q.height/2]; }); await p.touchscreen.tap(l[0],l[1]);
      const cdp=await p.context().newCDPSession(p); await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:l[0],y:l[1],id:1}]}); await p.waitForTimeout(400); await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
      ok(await p.evaluate(x=>G.st.ship.x<x-20,x0),`${layout}: ◀ flies left`);
      if(layout==='donly'){ ok(await p.evaluate(()=>G.st.cfg.fire==='on'),'D-pad only: fire is automatic (aimed)'); ok(await p.$eval('.ab .a',e=>getComputedStyle(e).visibility==='hidden'),'D-pad only hides A'); } }
    await p.close(); }
  { const p=await page(b,{save:{seenVer:'0.2.1',lefty:true}}); await p.evaluate(()=>startGame({mode:'campaign',lid:'ne1'})); await p.waitForTimeout(300);
    const xs=await p.evaluate(()=>[document.querySelector('#dpad').getBoundingClientRect().left,document.querySelector('.ab').getBoundingClientRect().left]); ok(xs[0]>xs[1],'left-handed: the D-pad moves to the right'); await p.close(); }
  // aimed auto-fire on touch by default
  { const p=await page(b,{save:{seenVer:'0.2.1'}}); ok(await p.evaluate(()=>autoMode()==='on'),'auto-fire is On by default on touch'); await p.close(); }

  // speed: a boss with full hangars and the bullet cap on screen draws in under 10 ms a frame (90th percentile)
  { const p=await page(b,{vp:{width:412,height:915},save:{seenVer:'0.2.1'}}); await p.evaluate(()=>{ startGame({mode:'campaign',lid:'ne25'}); }); await p.waitForTimeout(2300);
    await p.evaluate(()=>{ G.st.ship.prot=1e9; for(let i=0;i<200;i++) step(G.st,[]); const b=G.st.boss; b.cap=12; for(let i=0;i<12;i++){ const e=mkEnemy(G.st,'dart',{unit:1,from:b.id}); G.st.enemies.push(e); unitDive(G.st,e,200+i*30,300); }
      for(let i=0;i<22;i++) G.st.ebul.push({k:i%3?'drop':'shard',x:80+i*30,y:400+(i%5)*60,vx:0,vy:.5,r:5,t:0,id:9e6+i}); DT.length=0; });
    await p.waitForTimeout(3000); const d=await p.evaluate(()=>{ const a=[...DT].sort((x,y)=>x-y); return [a[Math.floor(a.length*.9)],a.length,G.st.enemies.length,G.st.ebul.length]; });
    ok(d[0]<10,`a boss with units and the bullet cap draws in ${d[0].toFixed(2)} ms (90th percentile, ${d[1]} frames, ${d[2]} enemies, ${d[3]} shots)`); await p.close(); }

  // standalone: strict CSP and no outside requests; the demo has no CSP
  { const p=await page(b,{save:{seenVer:'0.2.1'}}); const csp=await p.evaluate(()=>!!document.querySelector('meta[http-equiv="Content-Security-Policy"]')); ok(csp,'standalone has a strict CSP');
    await p.evaluate(()=>startGame({mode:'classic'})); await p.waitForTimeout(2500); ok(p.reqs.every(u=>u.startsWith('file:')||u.startsWith('data:')||u.startsWith('blob:')),'no outside requests'); await p.close(); }

  // the Arcade build
  { const arc={name:'Ali',avatar:3,set:{appearance:'dark',motion:false,sfx:false,music:false,haptics:false,fullscreen:false,cb:true,lefty:true,lang:'en'}};
    const p=await page(b,{file:'starling/index.html',arcade:arc,save:{seenVer:'0.2.1',xp:60}});
    const r=await p.evaluate(()=>({arcade:ARCADE,P:{name:P.name,sfx:P.sfx,cb:P.cb,lefty:P.lefty,motion:P.motion},btn:!!document.querySelector('#arcadeBtn')&&!document.querySelector('#arcadeBtn').hidden,set:!!document.querySelector('#settingsBtn'),
      fonts:!!document.querySelector('link[href="../fonts.css"]'),sw:'serviceWorker' in navigator&&navigator.serviceWorker.controller!==null}));
    ok(r.arcade,'window.__ARCADE__ is set'); ok(r.P.name==='Ali'&&r.P.sfx===false&&r.P.cb===true&&r.P.lefty===true&&r.P.motion===false,'shared settings and the name come from arcade.v1'); ok(r.btn,'#arcadeBtn shows on home'); ok(r.set,'#settingsBtn exists'); ok(r.fonts,'links ../fonts.css');
    ok(await p.evaluate(()=>hiContrast()),'the Arcade\'s colourblind setting also turns on high contrast');
    await p.evaluate(()=>{ S.xp+=10; persist(); }); await p.waitForTimeout(450);
    const keys=await p.evaluate(()=>Object.keys(localStorage)); ok(keys.every(k=>k.startsWith('starling.')||k==='arcade.v1'||k==='arcade.summary.starling'),`only starling.* keys are written (${keys.join(', ')})`);
    ok(await p.evaluate(()=>localStorage.getItem('arcade.v1'))===JSON.stringify(arc),'arcade.v1 is never written');
    const sm=await p.evaluate(()=>JSON.parse(localStorage.getItem('arcade.summary.starling'))); ok(sm&&sm.game==='starling'&&sm.maxLevel===10&&sm.ach.length===92&&sm.hi.length===3&&sm.xp===70,'the summary has every field, written 300 ms after a save');
    // settings inside Arcade: game options plus an Arcade settings row
    await p.evaluate(()=>openSettings()); const st=await p.evaluate(()=>({arc:!!document.querySelector('#arcSet'),lang:!!document.querySelector('#langBtn'),lefty:!!document.querySelector('[data-sw="lefty"]'),music:!!document.querySelector('[data-sw="music"]')}));
    ok(st.arc&&!st.lang&&!st.lefty&&!st.music,'inside Arcade, settings show only game options plus "Arcade settings"');
    const src=await p.evaluate(()=>[leaveTo.toString(),typeof ARCADE_HOME,ARCADE_HOME,ARCADE_PREFS]); ok(/location\.replace\(url\)/.test(src[0])&&!/location\.href\s*=/.test(src[0]),'leaves with location.replace'); ok(src[2]==='../index.html'&&src[3]==='../index.html#prefs','ARCADE_HOME and ARCADE_PREFS');
    await p.evaluate(()=>{ window.__left=null; window.leaveTo=u=>{ window.__left=u; }; goHome(); }); await p.click('#arcadeBtn').catch(()=>{});
    const html=await p.content(); ok(!/serviceWorker\.register/.test(html),'no service worker'); await p.close();
    const q=await page(b,{file:'starling/index.html',arcade:arc,hash:'#game-settings',save:{seenVer:'0.2.1'}}); await q.waitForTimeout(200); ok(await q.evaluate(()=>cur==='set'&&location.hash===''),'#game-settings opens settings and clears the hash'); await q.close(); }
  await b.close(); console.log(`\n${pass} passed, ${fail} failed (${((Date.now()-t0)/1000).toFixed(0)} s)`); process.exit(fail?1:0); })();
