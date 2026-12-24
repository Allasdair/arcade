// node tests/layout.js   (Playwright + Chrome; run python3 build.py first)
// No sideways scroll at 360 and 390 px in English and German on every screen and sheet, and on the home screen in all five
// languages from 320 to 412 px; German shows no untranslated text; card corners readable in every court art and frame;
// cells and foundations line up with the columns; the longest column fits; drag, tap, double-tap, select mode and keyboard;
// left-handed; Android back; typed deals; the "can't be won" banner and the way back; Daily targets; resume after a reload;
// auto-complete to the win. Served over http, because Chrome can lose a file:// page's storage on a quick reload.
const path=require('path'), fs=require('fs'), http=require('http');
let pw; try{ pw=require('playwright'); }catch(e){ pw=require('/opt/npm-tools/node_modules/playwright'); }
const HTML=fs.readFileSync(path.join(__dirname,'..','dist','standalone.html'));
let pass=0, fail=0; const ok=(c,m)=>{ if(c) pass++; else { fail++; console.log('  FAIL: '+m); } };
(async()=>{ const srv=http.createServer((q,r)=>{ r.setHeader('content-type','text/html; charset=utf-8'); r.end(HTML); }); await new Promise(r=>srv.listen(0,r)); const URL='http://localhost:'+srv.address().port+'/';
  const exe=['/usr/bin/google-chrome','/usr/bin/chromium'].find(f=>fs.existsSync(f)), b=await pw.chromium.launch(exe?{executablePath:exe}:{}), t0=Date.now();
  const only=process.argv[2]; // node tests/layout.js cards|input|typed|play|screens|sizes runs one part
  async function page(w,lang,extra,h){ const ctx=await b.newContext({viewport:{width:w,height:h||740},hasTouch:true,locale:'en-US'});
    await ctx.addInitScript(s=>{ window.__i18nMiss=new Set(); if(!localStorage.getItem('freecell.v1')) localStorage.setItem('freecell.v1',s); },JSON.stringify(Object.assign({v:1,xp:0,lang:lang||'en',seenVer:'0.1.0'},extra||{})));
    const p=await ctx.newPage(); p.errs=[]; p.on('pageerror',e=>p.errs.push(e.message)); await p.goto(URL); await p.waitForTimeout(250); return p; }
  const end=async(p,what)=>{ ok(!p.errs.length,`${what}: no page errors ${p.errs.join('; ')}`); await p.context().close(); };
  const noSide=async(p,what)=>{ const r=await p.evaluate(()=>{ const bad=[]; const chk=el=>{ if(el&&el.scrollWidth>el.clientWidth+1) bad.push((el.id||el.className)+' '+el.scrollWidth+'>'+el.clientWidth); };
      chk(document.documentElement); $$('.screen.on .scroll').forEach(chk); if(sheetOn) chk($('#sheet')); $$('.screen.on .card, #sheet .srow, #sheet .goal, .screen.on .tcard, .screen.on .seg button, #sheet .seg button, #sheet .btns button, #gbot button span').forEach(e=>{ if(e.scrollWidth>e.clientWidth+1) bad.push('el '+e.textContent.slice(0,30)); }); return bad; });
    ok(!r.length,`${what}: no sideways scroll ${r.join(', ')}`); };
  // a position set up by hand: columns, cells and foundations; every other card goes under the last column
  const put=(p,cols,cells,f,cfg)=>p.evaluate(([cols,cells,f,cfg])=>{ stopJobs(); const st=G.st, seen=new Set([...cols.flat(),...cells.filter(c=>c>=0)]); f.forEach((n,s)=>{ for(let r=0;r<n;r++) seen.add(s*13+r); });
    const rest=[...Array(52).keys()].filter(c=>!seen.has(c)); st.cols=cols.map(c=>c.slice()); if(rest.length) st.cols[7]=rest.concat(st.cols[7]); st.cells=cells.slice(); st.f=f.slice(); st.won=false; st.hist=[]; st.moves=0; Object.assign(st.cfg,cfg||{}); G.over=false; G.dead=false; G.autoRun=false; G.known=new Map(); G.deal.unscored=true; tapCycle=null; setSel(null); hideBanner(); layoutTable(); render(false); },[cols,cells,f,cfg]);
  const start=async(p,prefs)=>{ await p.evaluate(pr=>{ Object.assign(S,{motion:false,sfx:false,music:false}); Object.assign(S.prefs,{auto:false},pr||{}); refreshShared(); S.setup={cells:4,grade:'easy'}; startClassic(); },prefs); await p.waitForTimeout(150); };

  const screens=[['home',()=>goHome()],['classic sheet',()=>openSetup()],['classic sheet, one cell',()=>{ S.setup={cells:1,grade:'any'}; openSetup(); }],['typed deal',()=>{ $('#sheet [data-seg=typed] [data-v="1"]').click(); }],['campaign',()=>{ closeSheet(); openCamp(0); }],['campaign 3',()=>{ S.campTab=2; renderCamp(); }],
    ['puzzle sheet',()=>openLevel(LEVELS.find(L=>L.type==='puzzle')||LEVELS[9])],['twist sheet',()=>openLevel(LEVELS[13])],['first level sheet',()=>openLevel(LEVELS[0])],['daily sheet',()=>{ closeSheet(); openDaily(); }],['daily targets',()=>$('#dGo').click()],['progress levels',()=>{ closeSheet(); openProgress('levels'); }],
    ['progress achievements',()=>openProgress('ach')],['progress records',()=>openProgress('rec')],
    ...['cell','table','cards','back','motion','sound'].map(k=>['style '+k,`()=>{ styleTab='${k}'; openStyle(); }`]),['settings',()=>openSettings()],['language',()=>openLang()],['backup',async()=>{ closeSheet(); await openBackup(); }],
    ['how to play',()=>{ closeSheet(); openHowto(); }],['what\'s new',()=>{ closeSheet(); openNews(); }],
    ['game',()=>{ closeSheet(); S.motion=false; refreshShared(); S.setup={cells:3,grade:'any'}; startClassic(); }],['pause',()=>openPause()],['game campaign',()=>{ resume(); startLevel(LEVELS[6]); }],
    ['stuck sheet',()=>showStuck()],['banner',()=>{ closeSheet(); showBanner('<b>This deal can\'t be won from here.</b><button>Undo</button><button>'+esc(TF('Back {0} moves',12))+'</button>'); }],
    ['results',()=>{ hideBanner(); showResults({won:true,stars:[1,1,0],fresh:[0],ach:['c1','s3'],recs:['Best time'],xp:{xp:30,before:1,after:2,rewards:rewardsAt(2),hints:1},camp:{finished:true}}); }],
    ['daily game',()=>{ closeSheet(); G=null; startDaily('daily',todayStr()); }]];
  if(!only||only==='screens') await Promise.all([[360,'en'],[390,'en'],[360,'de'],[390,'de']].map(async([w,lang])=>{ const p=await page(w,lang), tag=`${w}px ${lang}`;
    for(const [name,fn] of screens){ try{ await p.evaluate(`(${typeof fn==='string'?fn:fn.toString()})()`); }catch(e){ ok(false,`${tag} ${name}: ${e.message.split('\n')[0]}`); } await p.waitForTimeout(120); await noSide(p,`${tag} ${name}`); }
    if(lang==='de'){ const miss=await p.evaluate(()=>[...window.__i18nMiss].filter(t=>!/^[\d\s·:/+★☆%–—.,()?!-]+$/.test(t))); ok(!miss.length,`German: untranslated text: ${miss.slice(0,20).join(' | ')}`); }
    await end(p,tag); }));
  if(!only||only==='screens') for(const lang of ['en','es','fr','de','pt']){ const p=await page(320,lang,{xp:400}); for(const w of [320,360,412]){ await p.setViewportSize({width:w,height:700}); await p.waitForTimeout(80); await noSide(p,`home ${lang} ${w}px`); } await end(p,'home '+lang); }

  // ---- cards ----
  if(!only||only==='cards') { const p=await page(360); await start(p);
    for(const court of ['outline','classic','minimal','botanical','pixel','constellation']) for(const frame of ['rounded','gilt','ink','shadow']) for(const [four,hc] of [[false,false],[true,false],[false,true]]){
      const r=await p.evaluate(([court,frame,four,hc])=>{ S.xp=99999; for(const a of ACH) S.ach[a.id]=1; const has=(k,id)=>COS[k].some(i=>i.id===id); if(!has('court',court)||!has('frame',frame)) return null; S.look.court=court; S.look.frame=frame; S.prefs.four=four; S.prefs.contrast=hc; buildTable(); layoutTable(); render(false);
        if(look('court')!==court||look('frame')!==frame) return {bad:look('court')+'/'+look('frame')};
        let minH=99; for(const c of [0,9,10,11,12,25,38,51]){ const el=EL.cards[c]; minH=Math.min(minH,el.querySelector('.cr b').getBoundingClientRect().height,el.querySelector('.cr i').getBoundingClientRect().height); }
        const st=positions(), col=s=>getComputedStyle(EL.cards[s*13+5].querySelector('.cr')).color; return {minH,cols:[0,1,2,3].map(col)}; },[court,frame,four,hc]);
      if(!r) continue; if(r.bad){ ok(false,`${court}/${frame} could not be shown (${r.bad})`); continue; }
      ok(r.minH>=11,`corner ≥ 11 px: ${court}/${frame}/${four?'4-colour':''}${hc?'contrast':''} (${r.minH.toFixed(1)} px)`);
      if(four) ok(new Set(r.cols).size===4,'four colours'); else ok(r.cols[0]===r.cols[3]&&r.cols[1]===r.cols[2]&&r.cols[0]!==r.cols[1],'red and black'); }
    const r=await p.evaluate(()=>{ S.prefs.four=S.prefs.contrast=false; buildTable(); layoutTable(); render(false); const x=k=>Math.round(EL.slots[k].getBoundingClientRect().x); return {cw:EL.cards[0].getBoundingClientRect().width,top:['c0','c1','c2','c3','f0','f1','f2','f3'].map(x).join(),cols:[0,1,2,3,4,5,6,7].map(i=>x('t'+i)).join()}; });
    ok(r.cw>=40&&r.cw<=45,`cards about 42 px wide at 360 px (${r.cw})`); ok(r.top===r.cols,'cells and foundations line up with the columns');
    // the longest possible column: 7 dealt cards with a run from the Queen under them
    for(const [w,h] of [[360,640],[360,740],[412,915]]){ await p.setViewportSize({width:w,height:h}); await p.waitForTimeout(80); await put(p,[[25,38,51,24,37,50,12,...Array.from({length:12},(_,i)=>{ const r=11-i; return (r%2?1:0)*13+r; })],[],[],[],[],[],[],[]],[-1,-1,-1,-1],[0,0,0,0]);
      const f=await p.evaluate(()=>{ const c=G.st.cols[0], a=EL.cards[c[c.length-1]].getBoundingClientRect(), z=$('#tableWrap').getBoundingClientRect(), n=EL.cards[c[1]].getBoundingClientRect().top-EL.cards[c[0]].getBoundingClientRect().top; return {n:c.length,fits:a.bottom<=z.bottom+1,step:n}; });
      ok(f.n===19&&f.fits&&f.step>=11,`a 19-card column fits at ${w}×${h} (${JSON.stringify(f)})`); }
    await end(p,'cards'); }

  // ---- input ---- 0-12 ♠, 13-25 ♥, 26-38 ♦, 39-51 ♣
  if(!only||only==='input') { const p=await page(360); await start(p); const E=[-1,-1,-1,-1], st=f=>p.evaluate(f);
    const at=c=>p.evaluate(c=>{ const r=EL.cards[c].getBoundingClientRect(); return {x:r.x+r.width/2,y:r.y+6}; },c), pile=k=>p.evaluate(k=>{ const r=pileEl({k:k[0],i:+k[1]}).getBoundingClientRect(); return {x:r.x+r.width/2,y:r.y+r.height/2}; },k);
    const drag=async(c,k)=>{ const a=await at(c), t=await pile(k); await p.mouse.move(a.x,a.y); await p.mouse.down(); await p.mouse.move(a.x+8,a.y+8,{steps:2}); await p.mouse.move(t.x,t.y,{steps:8}); await p.mouse.up(); await p.waitForTimeout(80); };
    const tap=async c=>{ const a=await at(c); await p.mouse.click(a.x,a.y); await p.waitForTimeout(60); }, wait=()=>p.waitForTimeout(400);
    const board=()=>put(p,[[8,20,6],[22],[31],[18],[38],[25],[],[12]],E,[1,0,0,0]); // [9♠ 8♥ 7♠] [10♥] [6♦] [6♥] [K♦] [K♥] [ ] […K♠]
    await board(); await drag(31,'t0'); ok(await st(()=>G.st.cols[0].join()==='8,20,6,31'&&G.st.moves===1),'drag one card');
    await board(); await drag(8,'t1'); ok(await st(()=>G.st.cols[1].join()==='22,8,20,6'&&G.st.moves===1),'drag a run, as one move');
    await board(); await drag(31,'c2'); ok(await st(()=>G.st.cells[2]===31),'drag to a free cell'); await drag(31,'t0'); ok(await st(()=>G.st.cols[0].includes(31)),'and back out');
    await board(); await drag(31,'t3'); ok(await st(()=>G.st.moves===0&&G.st.cols[2].join()==='31'&&!$('#toast').classList.contains('on')),'a wrong drop slides back');
    await put(p,[[8,20,6],[22],[31],[18],[38],[25],[34],[12]],[1,2,3,-1],[1,0,0,0]); await drag(8,'t1'); ok(await st(()=>G.st.moves===0&&/2 cards/.test($('#toast').textContent)),'a run that is too long is refused, and says why');
    await wait(); await board(); await tap(31); ok(await st(()=>G.st.cols[0].includes(31)),'tap: the best place'); await wait(); await tap(31); ok(await st(()=>G.st.cols[6].join()==='31'||G.st.cells.includes(31)),'tap again: the next place'); ok(await st(()=>G.st.moves===1),'still one move'); 
    await wait(); await put(p,[[1],[22],[15],[18],[38],[25],[],[12]],E,[1,0,0,0]); { const a=await at(1); await p.mouse.dblclick(a.x,a.y); await wait(); } ok(await st(()=>G.st.f[0]===2),'double-tap: to the foundation');
    await board(); { const a=await at(31); await p.mouse.dblclick(a.x,a.y); await wait(); } ok(await st(()=>G.st.cells.includes(31)&&G.st.moves===1),'double-tap: otherwise to a free cell, as one move');
    await p.evaluate(()=>S.prefs.tap='select'); await board(); await tap(8); ok(await st(()=>G.st.moves===0&&!!sel),'select mode: first tap picks up'); { const a=await pile('t1'); await p.mouse.click(a.x,a.y); await wait(); } ok(await st(()=>G.st.cols[1].length===4),'second tap puts down'); await p.evaluate(()=>S.prefs.tap='best');
    await board(); await p.click('#bUndo',{force:true}).catch(()=>{}); await drag(31,'t0'); await p.keyboard.press('u'); ok(await st(()=>G.st.cols[2].join()==='31'&&G.st.moves===2),'U undoes, counting a move');
    await board(); for(const k of ['ArrowRight','ArrowRight','ArrowRight','Enter']) await p.keyboard.press(k); ok(await st(()=>G.st.moves===1),'arrow keys and Enter move a card');
    const l=await st(()=>{ const x=k=>EL.slots[k].getBoundingClientRect().x, a=x('c0')<x('f0'); S.lefty=true; refreshShared(); layoutTable(); render(false); return [a,x('c0')>x('f0')]; }); ok(l[0]&&l[1],'left-handed swaps cells and foundations');
    await board(); await drag(31,'c2'); ok(await st(()=>G.st.cells.includes(31)),'left-handed: drag to a cell'); await p.evaluate(()=>{ S.lefty=false; refreshShared(); layoutTable(); render(false); });
    await p.evaluate(()=>history.back()); await p.waitForTimeout(200); ok(await st(()=>coverOn()),'Android back opens the pause menu'); await p.click('#pQuit'); ok(await st(()=>cur==='home'),'Save and quit'); await end(p,'input'); }

  // ---- typed deals ----
  if(!only||only==='typed') { const p=await page(360); await p.evaluate(()=>{ S.motion=false; refreshShared(); openSetup(); $('#sheet [data-seg=typed] [data-v="1"]').click(); });
    const type=async(v,re)=>{ await p.fill('#dealIn',v); await p.waitForFunction(s=>new RegExp(s).test($('#dealMsg').textContent),re,{timeout:30000}).catch(()=>{}); return p.evaluate(()=>[$('#dealMsg').textContent,$('#goDeal').disabled]); };
    let r=await type('0','go from'); ok(/1 to 1,000,000/.test(r[0])&&r[1],'typed: out of range'); r=await type('11982','can.t be won'); ok(/can't be won/.test(r[0])&&!r[1],'typed: 11982 can\'t be won, but can be played'); r=await type('617','par'); ok(/par \d+/.test(r[0])&&!r[1],'typed: 617 '+r[0]);
    await p.click('#goDeal'); await p.waitForTimeout(200); ok(await p.evaluate(()=>G&&G.deal.n===617&&G.deal.casual&&/617/.test($('#gtag').textContent)),'it is dealt'); await end(p,'typed deals'); }

  // ---- the warning, the way back, resume, hints and the win ----
  if(!only||only==='play') { const p=await page(360); await p.evaluate(()=>{ Object.assign(S,{motion:false,sfx:false,music:false}); refreshShared(); S.hints=99; startLevel(LEVELS.find(L=>L.type==='puzzle')||LEVELS[0]); });
    const lost=await p.evaluate(async()=>{ for(const m of legalMoves(G.st)){ const g=cloneSt(G.st); move(g,m.from,m.to); safeAll(g); if(winCheck(g,60000).result==='no'&&legalMoves(g).some(q=>{ const h=cloneSt(g); move(h,q.from,q.to); safeAll(h); return legalMoves(h).length>0; })){ doMove(m.from,m.to); return true; } } return false; });
    if(lost){ await p.waitForFunction(()=>!$('#banner').hidden,null,{timeout:15000}).catch(()=>{}); ok(await p.evaluate(()=>/can't be won/.test($('#banner').textContent)),'a losing move brings up the banner');
      const h=await p.evaluate(()=>{ const m=legalMoves(G.st).find(q=>{ const h=cloneSt(G.st); move(h,q.from,q.to); safeAll(h); return legalMoves(h).length>0; }); doMove(m.from,m.to); return G.st.hist.length; }); await p.waitForFunction(()=>!!$('#bnBack')||sheetOn,null,{timeout:15000}).catch(()=>{});
      if(await p.evaluate(()=>!!$('#bnBack'))){ ok(/Back 2 moves/.test(await p.textContent('#bnBack')),'it offers the way back'); await p.click('#bnBack'); ok(await p.evaluate(()=>G.st.hist.length===0&&$('#banner').hidden&&!G.dead),'back to the last winnable position'); } else ok(false,'no way back offered after '+h+' moves'); }
    else console.log('  (no puzzle level in this build: warning not tried)');
    await p.evaluate(()=>{ const m=legalMoves(G.st)[0]; doMove(m.from,m.to); }); const before=await p.evaluate(()=>{ saveGame(); return snap(G.st); }); await p.reload(); await p.waitForTimeout(300);
    ok(await p.evaluate(s=>S.run&&snap(S.run.st)===s,before),'the game is still there after a reload'); await p.evaluate(()=>resumeRun(S.run)); ok(await p.evaluate(s=>snap(G.st)===s,before),'and resumes as it was');
    await p.evaluate(()=>{ startLevel(LEVELS[0]); }); const n0=await p.evaluate(()=>S.hints); await p.click('#bHint'); await p.waitForFunction(()=>$$('#table .hint').length>0,null,{timeout:20000}).catch(()=>{}); ok(await p.evaluate(n=>$$('#table .hint').length>=2&&S.hints===n-1,n0),'Hint marks a card and where it goes');
    for(let k=0;k<120;k++){ const over=await p.evaluate(()=>!G||G.over||G.autoRun||new Promise(r=>judge(200000,o=>{ if(o.line){ const m=decMove(G.st,o.line[0]); doMove(m.from,m.to); } r(false); }))); if(over) break; }
    await p.waitForFunction(()=>sheetOn,null,{timeout:15000}).catch(()=>{}); const w=await p.evaluate(()=>[G&&G.st.won,campCleared(S,LEVELS[0].id),campOf(S,LEVELS[0].id).s[2]]); ok(w[0]&&w[1]&&!w[2],`hints play to the win; the no-hint star stays unearned (${w})`); await end(p,'play'); }

  // ---- larger screens ----
  if(!only||only==='sizes') for(const [w,h] of [[740,360],[820,1180],[1280,800]]){ const p=await page(w,'en',null,h); await start(p); await noSide(p,`${w}×${h}`); const r=await p.evaluate(()=>{ const z=$('#tableWrap').getBoundingClientRect(); return EL.cards.every(e=>{ const a=e.getBoundingClientRect(); return a.left>=z.left-1&&a.right<=z.right+1&&a.bottom<=z.bottom+1; }); }); ok(r,`${w}×${h}: every card is on the table`); await put(p,[[25,38,51,24,37,50,12,11,23,9,21,7,19],[],[],[],[],[],[],[]],[-1,-1,-1,-1],[0,0,0,0]); ok(await p.evaluate(()=>{ const c=G.st.cols[0], z=$('#tableWrap').getBoundingClientRect(); return LY.H===Math.round(z.height)&&EL.cards[c[c.length-1]].getBoundingClientRect().bottom<=z.bottom+1; }),`${w}×${h}: a long column stays clear of the buttons`); ok(await p.evaluate(()=>parseFloat(getComputedStyle(EL.cards[0].querySelector('.fc')).borderTopLeftRadius)>1),'rounded corners'); await end(p,`${w}×${h}`); }
  await b.close(); srv.close(); console.log(`\n${fail?'FAILED':'ok'}: ${pass} passed, ${fail} failed · ${((Date.now()-t0)/1000).toFixed(1)} s`); process.exit(fail?1:0); })();
