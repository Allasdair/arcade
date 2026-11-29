// Forage layout and browser tests: python3 build.py && node tests/layout.js
// Needs Playwright and Chrome (PW_CHROME=/path/to/chrome to choose a browser). MISS=1 prints untranslated text.
const path=require('path'), fs=require('fs');
let chromium; try{ ({chromium}=require('playwright')); }catch(e){ ({chromium}=require(path.join(process.env.NODE_PATH||'/opt/npm-tools/node_modules','playwright'))); }
const ROOT=path.join(__dirname,'..'), DIST=path.join(ROOT,'dist');
let pass=0, fail=0; const ok=(c,m)=>{ if(c) pass++; else { fail++; console.log('  FAIL: '+m); } };
const exe=process.env.PW_CHROME||(fs.existsSync('/usr/bin/google-chrome')?'/usr/bin/google-chrome':undefined);
const SHOTS=path.join(__dirname,'shots'); fs.mkdirSync(SHOTS,{recursive:true});
const sec=n=>console.log('— '+n);
(async()=>{ const t0=Date.now(), b=await chromium.launch({executablePath:exe}); const miss=new Set();
  async function page(opts){ const o=opts||{}; const ctx=await b.newContext({viewport:{width:o.w||360,height:o.h||740},hasTouch:!!o.touch,deviceScaleFactor:1});
    const p=await ctx.newPage(); p.ctx=ctx; p.errs=[]; p.reqs=[]; p.on('pageerror',e=>p.errs.push(e.message)); p.on('console',m=>{ if(m.type()==='error') p.errs.push(m.text()); });
    await ctx.route('**/*',r=>{ const u=r.request().url(); if(!u.startsWith('file:')&&!u.startsWith('data:')&&!u.startsWith('blob:')){ p.reqs.push(u); return r.abort(); } return r.continue(); });
    await p.addInitScript(s=>{ if(s.save&&!localStorage.getItem('forage.v1')) localStorage.setItem('forage.v1',s.save); if(s.arcade) localStorage.setItem('arcade.v1',s.arcade); if(s.miss) window.__i18nMiss=new Set(); },{save:o.save||null,arcade:o.arcade||null,miss:!!o.miss});
    await p.goto('file://'+path.join(DIST,o.file||'standalone.html')+(o.hash||'')); await p.waitForTimeout(250); return p; }
  const noScroll=async(p,tag)=>{ const r=await p.evaluate(()=>{ const el=document.querySelector('.screen.on .scroll')||document.querySelector('.screen.on'); const sh=document.querySelector('#ov.on #sheet');
      return {doc:document.documentElement.scrollWidth<=innerWidth+1,el:!el||el.scrollWidth<=el.clientWidth+1,sh:!sh||sh.scrollWidth<=sh.clientWidth+1}; });
    ok(r.doc&&r.el&&r.sh,`no sideways scroll: ${tag} ${JSON.stringify(r)}`); };
  const grabMiss=async p=>{ const m=await p.evaluate(()=>window.__i18nMiss?[...window.__i18nMiss]:[]); m.forEach(x=>miss.add(x)); };
  const waitGame=async p=>{ await p.waitForFunction(()=>typeof G!=='undefined'&&G&&cur==='game',null,{timeout:8000}); await p.waitForTimeout(250); };
  // centres of a word's tiles on screen
  const wordRects=(p,filter)=>p.evaluate(f=>{ const st=G.st, sol=solOf(st); const e=[...sol].find(([w,x])=>isCommonTier(x.t)&&w.length>=Math.max(3,st.minLen)&&!st.found.some(q=>q.w===w)&&x.p.every(i=>!st.cov[i])&&(!f||w.length===f));
    return e?{w:e[0],p:e[1].p,r:e[1].p.map(i=>{ const r=tileEl(i).getBoundingClientRect(); return [r.left+r.width/2,r.top+r.height/2]; })}:null; },filter||0);
  const dragMouse=async(p,r)=>{ await p.mouse.move(...r[0]); await p.mouse.down(); for(const x of r.slice(1)) await p.mouse.move(x[0],x[1],{steps:6}); await p.mouse.up(); await p.waitForTimeout(120); };
  const dragTouch=async(p,r)=>{ const c=await p.ctx.newCDPSession(p); const pt=([x,y])=>[{x,y,id:1}];
    await c.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:pt(r[0])});
    for(let k=1;k<r.length;k++){ const [a,bb]=r[k-1], [x,y]=r[k]; for(let s=1;s<=6;s++) await c.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:pt([a+(x-a)*s/6,bb+(y-bb)*s/6])}); }
    await c.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]}); await p.waitForTimeout(150); };
  const inView=(p,sel)=>p.evaluate(s=>{ const r=document.querySelector(s).getBoundingClientRect(); return r.top>=-1&&r.left>=-1&&r.bottom<=innerHeight+1&&r.right<=innerWidth+1&&r.width>0; },sel);
  const SEEN=JSON.stringify({v:1,xp:900,seenVer:'0.1.0'});
  const withLang=(lang,o)=>JSON.stringify(Object.assign({v:1,xp:900,lang,seenVer:'0.1.0'},o||{}));

  // ---------- every screen and sheet, in English and German, at 360 and 390 px ----------
  sec('Screens and sheets (en, de × 360, 390)');
  for(const lang of ['en','de']) for(const w of [360,390]){ const p=await page({w,save:withLang(lang),miss:lang==='de'}); const tag=s=>`${lang} ${w} ${s}`;
    await noScroll(p,tag('home'));
    const sheets=[['classic',()=>openSetup()],['daily',()=>openDaily()],['howto',()=>openHowto()],['news',()=>openNews()],['about',()=>openAbout()],['lang',()=>openLang()],['backup',()=>openBackup()],['level',()=>openLevel(levelById('m15'))],['level2',()=>openLevel(levelById('w9'))],['level3',()=>openLevel(levelById('x10'))],['level4',()=>openLevel(levelById('m12'))]];
    for(const [n,f] of sheets){ await p.evaluate(`(${f})()`); await p.waitForTimeout(150); await noScroll(p,tag(n)); await p.evaluate(()=>closeSheet()); }
    for(const t of [0,1,2]){ await p.evaluate(t=>openCamp(t),t); await p.waitForTimeout(80); await noScroll(p,tag('campaign '+t)); }
    for(const t of ['levels','ach','rec']){ await p.evaluate(t=>openProgress(t),t); await p.waitForTimeout(80); await noScroll(p,tag('progress '+t)); }
    for(const t of ['stones','ground','trace','timer','basket','sound']){ await p.evaluate(t=>{ styleTab=t; openStyle(); },t); await p.waitForTimeout(80); await noScroll(p,tag('style '+t)); }
    await p.evaluate(()=>openSettings()); await noScroll(p,tag('settings'));
    // game states: Classic with every modifier, the campaign goals, hints, pause, restart, finish, results, the Daily
    await p.evaluate(()=>{ S.setup={n:6,time:-1,seedlings:false,longroots:true,sunset:true,golden:true,overgrowth:true,thorns:true}; startClassic(); }); await waitGame(p);
    await noScroll(p,tag('classic 6x6')); const wr=await wordRects(p); await dragMouse(p,wr.r); await p.keyboard.type('XQZ'); await p.keyboard.press('Enter'); await p.waitForTimeout(100);
    await p.evaluate(()=>openHints()); await p.waitForTimeout(100); await noScroll(p,tag('hints')); await p.click('#hS'); await p.waitForTimeout(100);
    await p.evaluate(()=>openHints()); await p.click('#hC'); await p.waitForTimeout(100);
    await p.evaluate(()=>openPause()); await p.waitForTimeout(80); await p.click('#pRestart'); await p.waitForTimeout(100); await noScroll(p,tag('restart')); await p.evaluate(()=>closeSheet()); await p.evaluate(()=>resume());
    await p.evaluate(()=>confirmFinish()); await p.waitForTimeout(80); await noScroll(p,tag('finish')); await p.click('#fGo'); await p.waitForSelector('#rHome',{timeout:8000}); await p.waitForTimeout(200); await noScroll(p,tag('results classic'));
    await p.click('#sheet .mchips button'); await p.waitForTimeout(80); await p.click('#rHome');
    for(const id of ['m11','m10','m15','w7','x7','m12']){ await p.evaluate(id=>startLevel(levelById(id)),id); await waitGame(p); await noScroll(p,tag('level '+id)); const r2=await wordRects(p); if(r2) await dragMouse(p,r2.r);
      await p.evaluate(()=>{ G.st.over=true; G.st.ended='time'; endGame(); }); await p.waitForSelector('#rHome',{timeout:8000}); await p.waitForTimeout(150); await noScroll(p,tag('results '+id)); await p.click('#rHome'); }
    await p.evaluate(()=>openDaily()); await p.click('#dGo'); await waitGame(p); await noScroll(p,tag('daily')); await p.evaluate(()=>openPause()); await p.waitForTimeout(80); await p.click('#pEnd'); await p.click('#pEnd'); await p.waitForSelector('#rHome',{timeout:8000}); await p.waitForTimeout(150); await noScroll(p,tag('results daily'));
    await p.click('#rPrac'); await waitGame(p); await p.evaluate(()=>{ G.st.over=true; G.st.ended='time'; endGame(); }); await p.waitForSelector('#rHome',{timeout:8000}); await p.click('#rHome');
    await p.evaluate(()=>openDaily()); await p.waitForTimeout(100); await noScroll(p,tag('daily after'));
    if(lang==='de') await grabMiss(p); ok(!p.errs.length,tag('no page errors: '+p.errs.join(' | ')));
    await p.ctx.close(); }
  ok(miss.size===0,`German shows no untranslated text (${miss.size} strings)`); if(miss.size&&(process.env.MISS||miss.size<40)) console.log([...miss].map(x=>JSON.stringify(x)).join('\n'));
  if(process.env.MISS_ONLY){ fs.writeFileSync('/tmp/miss.json',JSON.stringify([...miss],null,0)); await b.close(); return; }

  // ---------- the game fits: 6x6 on a 360 x 740 phone, a big phone and a desktop window ----------
  sec('Fit');
  for(const [w,h] of [[360,740],[412,915],[1280,800],[800,1280],[740,360]]){ const p=await page({w,h,save:SEEN});
    await p.evaluate(()=>{ S.setup={n:6,time:-1}; startClassic(); }); await waitGame(p);
    for(const s of ['#board','#wordBar','#basket','#tWrap','#bPause','#bHint','#bDone']) ok(await inView(p,s),`${w}x${h}: ${s} on screen`);
    const r=await p.evaluate(()=>{ const b=$('#board').getBoundingClientRect(), k=$('#basket').getBoundingClientRect(), t=$('#bList').getBoundingClientRect(); return {B:b.width,bh:k.height,side:LY.side,ts:LY.ts,over:k.top<b.bottom-1&&k.left<b.right-1&&k.right>b.left+1,bt:t.height}; });
    ok(r.ts>=(w<500?40:44)||(w===740),`${w}x${h}: tiles at least ${w<500?40:44} px (${r.ts})`); ok(!r.over,`${w}x${h}: the basket doesn't cover the board`); ok(r.bt>=(h<400?20:50),`${w}x${h}: room in the basket (${Math.round(r.bt)} px)`);
    ok(r.side===(w>=720&&w/h>1.05),`${w}x${h}: ${r.side?'side':'stacked'} layout`);
    await p.screenshot({path:path.join(SHOTS,`fit-${w}x${h}.png`)}); await p.ctx.close(); }

  // ---------- input: drag with mouse and touch, tap, keyboard; left-handed ----------
  sec('Input');
  { const p=await page({w:360,h:740,touch:true,save:SEEN});
    await p.evaluate(()=>{ S.setup={n:5,time:-1}; startClassic(); }); await waitGame(p);
    let wr=await wordRects(p); await dragTouch(p,wr.r); ok(await p.evaluate(w=>G.st.found.some(f=>f.w===w),wr.w),'touch drag finds '+wr.w);
    ok(await p.evaluate(()=>G.started&&G.t>=0),'the clock starts on the first move');
    wr=await wordRects(p); await dragMouse(p,wr.r); ok(await p.evaluate(w=>G.st.found.some(f=>f.w===w),wr.w),'mouse drag finds '+wr.w);
    // diagonal steps through tile corners don't pick up the neighbours
    const diag=await p.evaluate(()=>{ const sol=solOf(G.st); for(const [w,x] of sol){ if(G.st.found.some(f=>f.w===w)) continue; const p=x.p; if(p.length>=3&&p.every((c,k)=>!k||(Math.abs((c/5|0)-(p[k-1]/5|0))===1&&Math.abs(c%5-p[k-1]%5)===1))) return {w,r:p.map(i=>{ const r=tileEl(i).getBoundingClientRect(); return [r.left+r.width/2,r.top+r.height/2]; })}; } return null; });
    if(diag){ await dragMouse(p,diag.r); ok(await p.evaluate(w=>G.st.found.some(f=>f.w===w),diag.w),'an all-diagonal word traces cleanly: '+diag.w); } else ok(true,'(no all-diagonal word on this grid)');
    // backtracking: drag A→B→A drops B
    wr=await wordRects(p); await p.mouse.move(...wr.r[0]); await p.mouse.down(); await p.mouse.move(wr.r[1][0],wr.r[1][1],{steps:6}); await p.mouse.move(wr.r[0][0],wr.r[0][1],{steps:6});
    eq_(await p.evaluate(()=>G.path.length),1,'dragging back drops the last stone'); await p.mouse.up(); await p.waitForTimeout(100);
    // tap: tiles in turn, then the last one again
    await p.evaluate(()=>{ S.prefs.input='tap'; }); wr=await wordRects(p);
    for(const r of wr.r) await p.mouse.click(r[0],r[1]); ok(await p.evaluate(()=>G.path.length)===wr.r.length,'tap builds the path'); await p.mouse.click(...wr.r[wr.r.length-1]); await p.waitForTimeout(120);
    ok(await p.evaluate(w=>G.st.found.some(f=>f.w===w),wr.w),'tapping the last stone again submits '+wr.w);
    wr=await wordRects(p); for(const r of wr.r) await p.mouse.click(r[0],r[1]); await p.click('#wordBar'); await p.waitForTimeout(120); ok(await p.evaluate(w=>G.st.found.some(f=>f.w===w),wr.w),'tapping the word bar submits');
    // release off: a drag stays lit until the word bar is tapped
    await p.evaluate(()=>{ S.prefs.input='both'; S.prefs.release=false; }); wr=await wordRects(p); await dragMouse(p,wr.r);
    ok(await p.evaluate(n=>G.path.length===n,wr.r.length),'Submit on release off: the trace stays'); await p.click('#wordBar'); await p.waitForTimeout(120); ok(await p.evaluate(w=>G.st.found.some(f=>f.w===w),wr.w),'… until the word bar is tapped');
    await p.evaluate(()=>{ S.prefs.release=true; });
    // keyboard
    wr=await wordRects(p); await p.keyboard.type(wr.w.toLowerCase()); ok(await p.evaluate(n=>G.path.length===n,wr.p.length),'typing lights the path'); await p.keyboard.press('Enter'); await p.waitForTimeout(120);
    ok(await p.evaluate(w=>G.st.found.some(f=>f.w===w),wr.w),'Enter submits the typed word '+wr.w);
    await p.keyboard.type('zzzq'); await p.waitForTimeout(60); ok(await p.evaluate(()=>$('#wordBar').classList.contains('shake')&&!G.path.length),'no path: the word bar shakes');
    await p.keyboard.press('Escape'); ok(await p.evaluate(()=>!G.typed&&!G.path.length),'Esc clears');
    // repeat and invalid feedback
    const first=await p.evaluate(()=>G.st.found[0].p); await p.evaluate(pp=>{ G.path=pp; submitPath(); },first); ok(await p.evaluate(()=>$('#wordBar').classList.contains('rep')&&!!$('#bList .hl')),'a repeat flashes the earlier entry');
    const sc=await p.evaluate(()=>G.st.score), bad=await p.evaluate(()=>G.st.bad); await p.evaluate(()=>{ const n=G.st.n; G.path=[0,1,2]; if(isWord(curWord())) G.path=[0,1]; submitPath(); });
    ok(await p.evaluate(s=>G.st.score===s,sc),'wrong words cost nothing');
    // rotation
    await p.evaluate(()=>{ S.prefs.rotate=true; updateBar(); }); const before=await p.evaluate(()=>tileEl(0).getBoundingClientRect().left); await p.click('#bRot'); await p.waitForTimeout(450);
    const after=await p.evaluate(()=>[tileEl(0).getBoundingClientRect().left,G.rot]); ok(after[1]===1&&Math.abs(after[0]-before)>20,'Rotate turns the grid 90°');
    wr=await wordRects(p); await dragMouse(p,wr.r); ok(await p.evaluate(w=>G.st.found.some(f=>f.w===w),wr.w),'tracing works on the turned grid');
    // reload resumes the same grid, words, clock and rotation
    const snap=await p.evaluate(()=>{ saveGame(); return JSON.stringify({g:G.st.g,f:G.st.found.map(f=>f.w),rot:G.rot}); }), t1=await p.evaluate(()=>G.t);
    await p.reload(); await p.waitForTimeout(300);
    if(!await p.$('#hCont')) console.log('DIAG',await p.evaluate(()=>JSON.stringify({run:!!S.run,over:S.run&&S.run.st.over,ended:S.run&&S.run.st.ended,cur,sheet:sheetOn,html:$('#homeBody').innerHTML.slice(0,300)})));
    await p.click('#hCont'); await waitGame(p);
    const back=await p.evaluate(()=>JSON.stringify({g:G.st.g,f:G.st.found.map(f=>f.w),rot:G.rot})), t2=await p.evaluate(()=>G.t); ok(Math.abs(t2-t1)<2500,`the clock resumes (${Math.round(t1)} → ${Math.round(t2)} ms)`); ok(back===snap,'reload resumes the same grid, basket, clock and rotation'+(back===snap?'':' '+snap+' / '+back));
    // back opens the pause menu
    await p.evaluate(()=>history.back()); await p.waitForTimeout(250); ok(await p.evaluate(()=>coverOn()),'back opens the pause menu');
    await p.evaluate(()=>history.back()); await p.waitForTimeout(250); ok(await p.evaluate(()=>!coverOn()&&cur==='game'),'back again resumes');
    // Restart deals a new grid and counts as a loss
    await p.evaluate(()=>{ S.rec.cur=3; }); const g0=await p.evaluate(()=>G.st.g.join()); await p.evaluate(()=>openPause()); await p.click('#pRestart'); await p.click('#rsGo'); await waitGame(p);
    ok(await p.evaluate(g=>G.st.g.join()!==g&&G.st.found.length===0,g0),'Restart deals a new grid'); ok(await p.evaluate(()=>S.rec.cur===0),'and counts as a loss');
    ok(!p.errs.length,'no page errors: '+p.errs.join(' | ')); await p.ctx.close(); }
  { const p=await page({w:1280,h:800,save:JSON.stringify({v:1,seenVer:'0.1.0',lefty:false})});
    await p.evaluate(()=>{ S.setup={n:5,time:-1}; startClassic(); }); await waitGame(p);
    const right=await p.evaluate(()=>$('#basket').getBoundingClientRect().left>$('#board').getBoundingClientRect().left); await p.evaluate(()=>{ S.lefty=true; refreshShared(); layoutGame(); });
    const left=await p.evaluate(()=>$('#basket').getBoundingClientRect().left<$('#board').getBoundingClientRect().left); ok(right&&left,'left-handed puts the basket on the other side');
    await p.screenshot({path:path.join(SHOTS,'desktop-lefty.png')}); await p.ctx.close(); }

  // ---------- campaign, Daily ----------
  sec('Campaign and Daily');
  { const p=await page({w:360,h:740,save:SEEN});
    await p.evaluate(()=>startLevel(levelById('m1'))); await waitGame(p); const g1=await p.evaluate(()=>G.st.g.join());
    ok(await p.evaluate(()=>!$('#goal').hidden&&/★/.test($('#goal').textContent)),'the goal strip shows the targets');
    await p.evaluate(()=>{ G.st.over=true; G.st.ended='time'; endGame(); }); await p.waitForSelector('#rRetry',{timeout:8000}); await p.click('#rRetry'); await waitGame(p);
    ok(await p.evaluate(g=>G.st.g.join()!==g,g1),'a fresh grid on every attempt'); ok(await p.evaluate(()=>campOf(S,'m1').tries===1),'the attempt was counted');
    // three stars end the round
    await p.evaluate(()=>{ const L=levelById('m1'); let k=0; for(const [w,x] of solOf(G.st)){ if(isCommonTier(x.t)&&k<L.goal.T[2]){ G.path=x.p.slice(); submitPath(); k++; } } });
    await p.waitForSelector('#rHome',{timeout:8000}); ok(await p.evaluate(()=>campStars(S,'m1')===3),'reaching the third target ends the round with 3 stars');
    await p.click('#rNext'); await p.waitForTimeout(200); ok(await p.evaluate(()=>sheetOn&&/Clover Patch/.test($('#sheet').textContent)),'Next level opens level 2');
    // prize: the round ends when the prize is found
    await p.evaluate(()=>{ closeSheet(); startLevel(levelById('m11')); }); await waitGame(p);
    await p.evaluate(()=>{ const L=levelById('m11'); const e=[...solOf(G.st)].find(([w,x])=>isCommonTier(x.t)&&w.length>=L.goal.L); G.started=true; G.path=e[1].p.slice(); submitPath(); }); await p.waitForSelector('#rHome',{timeout:8000});
    ok(await p.evaluate(()=>campStars(S,'m11')===3),'Prize find: found at once, three stars');
    // Full Basket shows its count
    await p.evaluate(()=>{ closeSheet(); G=null; startLevel(levelById('m10')); }); await waitGame(p); ok(await p.evaluate(()=>G.st.full.length>=6&&G.st.time===0&&/\/ \d+/.test($('#goal').textContent)),'Full Basket: untimed, with the count shown');
    // hints make the round assisted: ★ only
    await p.evaluate(()=>{ G=null; startLevel(levelById('m2')); }); await waitGame(p); await p.evaluate(()=>openHints()); await p.click('#hS'); await p.waitForTimeout(100);
    ok(await p.evaluate(()=>$('#wordBar').textContent.includes('Sprout')&&!!$('#board .tile.sprout')),'Sprout shows the start of a word and lights its first stone');
    await p.evaluate(()=>{ let k=0; const L=levelById('m2'); for(const [w,x] of solOf(G.st)){ if(isCommonTier(x.t)&&k<L.goal.T[2]){ G.path=x.p.slice(); submitPath(); k++; } } if(!G.over){ G.st.over=true; G.st.ended='gave'; endGame(); } });
    await p.waitForSelector('#rHome',{timeout:8000}); const s2=await p.evaluate(()=>JSON.stringify(campOf(S,'m2').s)); ok(s2==='[1,0,0]','an assisted round earns only the first star '+s2);
    ok(!p.errs.length,'no page errors: '+p.errs.join(' | ')); await p.ctx.close(); }
  { const p=await page({w:360,h:740,save:SEEN});
    await p.evaluate(()=>openDaily()); await p.click('#dGo'); await waitGame(p);
    ok(await p.evaluate(()=>G.st.g.join()===dailyGrid(todayStr()).g.join()),'the Daily plays the day\'s grid'); ok(await p.evaluate(()=>$('#bHint').disabled),'no hints in the scored Daily');
    ok(await p.evaluate(()=>!$('#pRestart')),'(no Restart in the Daily)');
    const wr=await wordRects(p); await dragMouse(p,wr.r); await p.reload(); await p.waitForTimeout(300); await p.evaluate(()=>openDaily()); await p.click('#dGo'); await waitGame(p);
    ok(await p.evaluate(w=>G.st.found.some(f=>f.w===w),wr.w),'the scored attempt resumes');
    await p.evaluate(()=>openPause()); ok(await p.evaluate(()=>!$('#pRestart')),'the scored Daily can\'t restart'); await p.click('#pEnd'); await p.click('#pEnd'); await p.waitForSelector('#rHome',{timeout:8000});
    ok(await p.evaluate(()=>S.daily.scored),'End attempt uses it up'); await p.click('#rHome'); await p.evaluate(()=>openDaily()); await p.waitForTimeout(100);
    ok(await p.evaluate(()=>!$('#dGo')&&!!$('#dPrac')&&!!$('#dShare')),'after it: practice and share only');
    await p.click('#dPrac'); await waitGame(p); ok(await p.evaluate(()=>G.mode==='practice'&&G.st.g.join()!==dailyGrid(todayStr()).g.join()&&!$('#bHint').disabled),'practice: another grid, hints allowed');
    ok(!p.errs.length,'no page errors: '+p.errs.join(' | ')); await p.ctx.close(); }

  // ---------- accessibility ----------
  sec('Accessibility');
  { const p=await page({w:360,h:740,save:JSON.stringify({v:1,seenVer:'0.1.0',prefs:{large:true,contrast:true,thick:true}})});
    await p.evaluate(()=>{ S.setup={n:4,time:-1}; startClassic(); }); await waitGame(p); const wr=await wordRects(p); await p.mouse.move(...wr.r[0]); await p.mouse.down(); await p.mouse.move(wr.r[1][0],wr.r[1][1],{steps:5});
    const r=await p.evaluate(()=>({bg:getComputedStyle($('#board .tile:not(.on) .st')).backgroundColor,lit:getComputedStyle($('#board .tile.on .st')).backgroundColor,w:+$('#trace path').getAttribute('stroke-width'),ts:LY.ts}));
    ok(r.bg==='rgb(255, 255, 255)'&&r.lit==='rgb(0, 0, 0)','high-contrast stones: white, traced black'); ok(r.w>=r.ts*.18,'thicker trace');
    await p.screenshot({path:path.join(SHOTS,'contrast.png')}); await p.mouse.up();
    await p.evaluate(()=>{ S.prefs.contrast=false; S.prefs.large=false; applyLook(); }); const small=await p.evaluate(()=>LY.ts); await p.evaluate(()=>{ S.prefs.large=true; layoutGame(); }); ok(await p.evaluate(()=>LY.ts)>=small,'large tiles are not smaller'); await p.ctx.close(); }
  { const p=await page({w:360,h:740,save:JSON.stringify({v:1,seenVer:'0.1.0',motion:false})});
    await p.evaluate(()=>{ S.setup={n:4,time:-1}; startClassic(); }); await waitGame(p); const wr=await wordRects(p); await dragMouse(p,wr.r);
    ok(await p.evaluate(()=>!document.querySelector('.fly')),'Animations off: no flying words'); await p.ctx.close(); }

  // ---------- the Arcade build ----------
  sec('Arcade build');
  { const arcade=JSON.stringify({v:1,name:'Alasdair',set:{appearance:'dark',motion:true,sfx:false,music:false,haptics:false,fullscreen:false,cb:true,lefty:true,lang:'en'}});
    const p=await page({w:360,h:740,file:'forage/index.html',hash:'#game-settings',arcade,save:SEEN});
    ok(await p.evaluate(()=>cur==='set'&&location.hash===''),'#game-settings opens the settings and clears the hash');
    ok(await p.evaluate(()=>!!$('#arcSet')&&!$('[data-seg="appearance"]')&&!$('[data-sw="lefty"]')&&!$('[data-sw="music"]')),'an Arcade settings row; shared settings hidden');
    ok(await p.evaluate(()=>window.__ARCADE__===1&&ARCADE&&P.cb&&contrastOn()),'the colourblind setting turns on high contrast'); ok(await p.evaluate(()=>P.lefty&&P.appearance==='dark'&&document.body.classList.contains('dark')),'shared left-handed and appearance');
    await p.evaluate(()=>goHome()); ok(await p.evaluate(()=>!$('#arcadeBtn').hidden),'‹ Arcade button shown'); ok(await p.evaluate(()=>!!document.querySelector('link[href="../fonts.css"]')),'links ../fonts.css');
    await p.evaluate(()=>{ S.setup={n:4,time:-1}; startClassic(); }); await waitGame(p); const wr=await wordRects(p); await dragMouse(p,wr.r); await p.evaluate(()=>{ G.st.over=true; G.st.ended='gave'; endGame(); }); await p.waitForSelector('#rHome',{timeout:8000}); await p.click('#rHome');
    await p.waitForTimeout(400);
    const keys=await p.evaluate(()=>Object.keys(localStorage)); ok(keys.every(k=>k.startsWith('forage.')||k==='arcade.summary.forage'||k==='arcade.v1'),'only forage.* keys written: '+keys.join(','));
    ok(await p.evaluate(a=>localStorage.getItem('arcade.v1')===a,arcade),'arcade.v1 untouched');
    const sm=await p.evaluate(()=>JSON.parse(localStorage.getItem('arcade.summary.forage'))); ok(sm&&sm.game==='forage'&&sm.maxLevel===10&&sm.ach.length===29&&sm.hi.length===3&&sm.hi[0][0]==='Words found','the summary is written');
    let nav=null; await p.exposeFunction('__nav',u=>{ nav=u; }).catch(()=>{});
    const replaced=await p.evaluate(()=>{ let used=''; const o=location.replace.bind(location); try{ Object.defineProperty(location,'replace',{value:u=>{ used=u; }}); }catch(e){} return typeof used; });
    ok(/location\.replace\(url\)/.test(await p.evaluate(()=>leaveTo.toString())),'leaves with location.replace');
    ok(!p.reqs.length,'no outside requests: '+p.reqs.join(',')); ok(await p.evaluate(()=>!('serviceWorker' in navigator)||!navigator.serviceWorker.controller),'no service worker');
    const errs=p.errs.filter(e=>!/ERR_FILE_NOT_FOUND/.test(e)); ok(!errs.length,'no page errors (../fonts.css is the Arcade\'s): '+errs.join(' | ')); await p.ctx.close(); }
  for(const f of ['forage/index.html','standalone.html','demo.html']){ const t=fs.readFileSync(path.join(DIST,f),'utf8'); ok(f==='demo.html'?!t.includes('Content-Security-Policy'):t.includes("default-src 'self'"),f+': CSP '+(f==='demo.html'?'left out for the preview':'strict')); }
  console.log(`\n${pass} passed, ${fail} failed (${((Date.now()-t0)/1000).toFixed(0)} s)`); await b.close(); process.exit(fail?1:0); })();
function eq_(a,b,m){ ok(JSON.stringify(a)===JSON.stringify(b),`${m} (got ${JSON.stringify(a)}, want ${JSON.stringify(b)})`); }
