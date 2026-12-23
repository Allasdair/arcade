// node tests/layout.js [part …]   (Playwright + Chrome; run python3 build.py first)   DUMP=1 lists every untranslated text
// Parts, which can run side by side: screens-en screens-de board flows arcade. All of them when none is named.
// No sideways scroll at 360 and 390 px in English and German on every screen and sheet; German shows no untranslated
// text; squares ≥ 44 px at 360 px; sides and kings distinguishable in every set (also in grayscale); tap-tap, landing
// squares, drag, keyboard; the "You must jump" help; puzzles, hints, explanations and the campaign; saving; Android
// back; the Arcade build (avatars, #game-settings, shared settings, only checkers.* keys, summary).
const path=require('path'), fs=require('fs'), http=require('http');
let pw; try{ pw=require('playwright'); }catch(e){ pw=require('/opt/npm-tools/node_modules/playwright'); }
const DIST=path.join(__dirname,'..','dist'), DUMP=!!process.env.DUMP, PARTS=process.argv.slice(2), want=k=>!PARTS.length||PARTS.includes(k);
const AVATARS=path.join(__dirname,'..','..','..','web','avatars.js');
let pass=0, fail=0; const ok=(c,m)=>{ if(c) pass++; else { fail++; console.log('  FAIL: '+m); } };
const PSETS_LIST=['classic','flat','cap','pixel','glass','marble','marked'], CROWNS=['classic','star','laurel','flame'];
(async()=>{ const srv=http.createServer((q,r)=>{ const u=q.url.split('?')[0]; const send=(f,t)=>{ try{ const b=fs.readFileSync(f); r.setHeader('content-type',t); r.end(b); }catch(e){ r.statusCode=404; r.end(); } };
    if(u==='/avatars.js') return send(AVATARS,'text/javascript'); if(u==='/fonts.css'){ r.setHeader('content-type','text/css'); return r.end(''); }
    if(u==='/checkers/index.html'){ let h=fs.readFileSync(path.join(DIST,'checkers','index.html'),'utf8'); h=h.replace('<script>window.__ARCADE__=1</script>','<script>window.__ARCADE__=1</script><script src="../avatars.js"></script>'); r.setHeader('content-type','text/html'); return r.end(h); }
    send(path.join(DIST,path.basename(u)),'text/html'); }); await new Promise(z=>srv.listen(0,z)); const BASE='http://localhost:'+srv.address().port, FILE=BASE+'/standalone.html';
  const exe=['/usr/bin/google-chrome','/usr/bin/chromium'].find(f=>fs.existsSync(f)); const b=await pw.chromium.launch(exe?{executablePath:exe}:{}); const t0=Date.now(), missAll=new Set();
  async function page(w,lang,h){ const ctx=await b.newContext({viewport:{width:w,height:h||740},hasTouch:true,locale:lang==='de'?'de-DE':'en-US'});
    await ctx.addInitScript(l=>{ window.__i18nMiss=new Set(); if(!localStorage.getItem('checkers.v1')) localStorage.setItem('checkers.v1',JSON.stringify({v:1,xp:0,lang:l,seenVer:'0.1.0'})); },lang==='de'?'de':'en');
    const p=await ctx.newPage(); p.errs=[]; p.on('pageerror',e=>p.errs.push(e.message)); await p.goto(FILE); await p.waitForTimeout(250); return p; }
  const noSide=async(p,what)=>{ const r=await p.evaluate(()=>{ const bad=[]; const chk=el=>{ if(el&&el.scrollWidth>el.clientWidth+1) bad.push((el.id||el.className)+' '+el.scrollWidth+'>'+el.clientWidth); };
      chk(document.documentElement); $$('.screen.on .scroll').forEach(chk); if(sheetOn) chk($('#sheet')); if(cur==='game'){ chk($('.gcol')); chk($('#side')); $$('.pbar').forEach(chk); const t=$('#tools').getBoundingClientRect(); if(t.bottom>innerHeight+1&&!$('#side').classList.contains('walk')) bad.push('tools below the screen '+t.bottom); }
      $$('.screen.on .card, #sheet .srow, #sheet .goal, .screen.on .tcard, #tools button').forEach(e=>{ if(e.scrollWidth>e.clientWidth+1) bad.push('el '+e.textContent.slice(0,30)); }); return bad; });
    ok(!r.length,`${what}: fits ${r.join(', ')}`); };
  const solveNow=p=>p.evaluate(async()=>{ const wait=ms=>new Promise(r=>setTimeout(r,ms)); S.prefs.speed='fast'; for(let i=0;i<400&&G&&!G.over;i++){ if(canMoveNow()){ const g=pzBest(); let r; SR.slice=1e15; do r=g.next(); while(!r.done); puzzleMove(r.value); } await wait(40); } await wait(850); return !!G&&G.over; });
  const at=(p,n)=>p.evaluate(n=>{ const r=$('#boardWrap').getBoundingClientRect(), [x,y]=sqXY(n-1); return {x:r.left+x+LY.cs/2,y:r.top+y+LY.cs/2}; },n);
  const tap=async(p,n)=>{ const a=await at(p,n); await p.mouse.click(a.x,a.y); };
  const setPos=(p,fen,o)=>p.evaluate(([fen,o])=>{ cancelFg(); closeSheet(); $('#cover').classList.remove('on'); G=null; S.run=null; S.prefs.delay=false; const me=fromFEN(fen).side; startGame(newRun(Object.assign({mode:'classic',level:1,me,clock:null,g:gameNew({fen})},o||{}))); },[fen,o]);

  // ---- every screen and sheet ----
  for(const lang of ['en','de']) if(want('screens-'+lang)) await Promise.all([360,390].map(async w=>{ const p=await page(w,lang), tag=`${w}px ${lang}`;
    const lv=id=>`()=>{ closeSheet(); openLevel(levelById('${id}')); }`;
    const screens=[['home',()=>goHome()],['play sheet',()=>openSetup()],['play sheet, all options',()=>{ closeSheet(); S.setup={level:8,colour:'dark',clock:'5+3',start:'open',goal:'give'}; openSetup(); }],['puzzle sheet',()=>{ closeSheet(); openPuzSetup(); }],...['shot','crown','trap','end','save'].map(k=>['puzzle sheet '+k,`()=>{ closeSheet(); S.puz.by='theme'; S.puz.theme='${k}'; openPuzSetup(); }`]),['puzzle sheet streak',()=>{ closeSheet(); S.puz.by='streak'; openPuzSetup(); }],
      ['campaign',()=>{ closeSheet(); openCamp(0); }],['campaign 2',()=>{ S.campTab=1; renderCamp(); }],['campaign 3',()=>{ S.campTab=2; renderCamp(); }],
      ...['m1','m4','m6','m7','m10','m11','k7','k10','k14','t7','t10','t14','t15'].map(id=>['level sheet '+id,lv(id)]),
      ['daily sheet',()=>{ closeSheet(); openDaily(); }],['2-player',()=>{ closeSheet(); openTp(); }],['2-player new',()=>tpSetup('code')],['2-player local',()=>{ closeSheet(); tpSetup('local'); }],['paste code',()=>{ closeSheet(); tpPaste(); }],
      ['progress levels',()=>{ closeSheet(); openProgress('levels'); }],['progress achievements',()=>openProgress('ach')],['progress records',()=>openProgress('rec')],
      ...['pieces','board','fx','sound'].map(k=>['style '+k,`()=>{ styleTab='${k}'; openStyle(); }`]),['settings',()=>openSettings()],['language',()=>openLang()],['backup',async()=>{ closeSheet(); await openBackup(); }],
      ['how to play',()=>{ closeSheet(); openHowto(); }],['what\'s new',()=>{ closeSheet(); openNews(); }],['about',()=>{ closeSheet(); openAbout(); }],
      ['game',()=>{ closeSheet(); S.setup={level:4,colour:'dark',clock:'5+3',start:'open',goal:'clear'}; startClassic(); }],['pause',()=>openPause()],
      ['must jump',()=>{ resume(); G=null; S.run=null; startGame(newRun({mode:'classic',level:1,me:DARK,clock:null,g:gameNew({fen:'B:W18,25,28:B14,15,2'})})); cantMove(1); }],
      ['hint banner',()=>{ G.hint={sq:13}; showBanner(`<b>${esc(T('This piece has the best move.'))}</b><button>${esc(T('Show the move'))}</button>`); }],['hint with its reason',()=>{ showHintMove(legalMoves(G.pos)[0]); }],
      ['results',()=>{ hideBanner(); showResults({won:true,outcome:'win',reason:'captured',stars:[1,1,0],fresh:[0],pendingAcc:true,ach:['beat4','triple'],recs:['Longest win streak'],xp:{xp:25,before:1,after:2,rewards:rewardsAt(2),hints:1}}); }],
      ['results draw',()=>{ closeSheet(); G.level=8; showResults({won:false,draw:true,reason:'forty',stars:[0,0,0],fresh:[],ach:['firm'],recs:['Longest unbeaten run']}); }],
      ['results lost',()=>{ closeSheet(); showResults({won:false,draw:false,reason:'blocked',stars:[0,0,0],fresh:[],ach:[],recs:[]}); }],
      ['giveaway results',()=>{ closeSheet(); G=null; S.run=null; S.setup={level:2,colour:'light',clock:'none',start:'standard',goal:'give'}; startClassic(); G.over=true; showResults({won:true,reason:'gone',stars:[1,1],fresh:[],ach:['giveall'],recs:[]}); }],
      ...['shot','crown','trap','end','save'].map(k=>['puzzle game '+k,`()=>{ closeSheet(); cancelFg(); G=null; S.run=null; S.puz={by:'theme',theme:'${k}',band:'easy'}; startPuzzle(); }`]),['puzzle results',()=>{ showPuzzleResults({solved:true,stars:[1,1,1],fresh:[],ach:['p10'],xp:{xp:2,before:1,after:1,rewards:[],hints:0}}); }],
      ['campaign set',()=>{ closeSheet(); G=null; startLevel(LEVELS[1]); }],['campaign drill',()=>{ leaveGame(); startLevel(levelById('k4')); }],
      ['daily objective',()=>{ leaveGame(); openDaily(); $('#dGo').click(); }],['daily game',()=>{ $('#goStart').click(); }],['daily pause',()=>openPause()],
      ['2-player game',()=>{ resume(); leaveGame(); tpSetup('code'); $('#n1').value='Alexandrina Montgomery'; $('#tGo').click(); }],['send code',()=>{ P.motion=false; humanMove(legalMoves(G.pos)[0]); }],
      ['pass-and-play',()=>{ closeSheet(); G=null; tpSetup('local'); $('#n1').value='Bartholomew Featherstonehaugh'; $('#n2').value='Wilhelmina Ottoline'; $('#tGo').click(); }],['pass cover',()=>{ humanMove(legalMoves(G.pos)[0]); passCover(); }],
      ['analysis',()=>{ $('#cover').classList.remove('on'); leaveGame(); const e={id:'t1',mode:'classic',colour:0,g:gameNew({moves:['11-15','22-18','15x22','25x18','8-11','29-25']}),won:false,evals:[],done:false}; queueAnalysis(S,e); openAnalysis('t1'); }],
      ['home with run',()=>{ leaveGame(); }]];
    for(const [name,fn] of screens){ await p.evaluate(`(${typeof fn==='string'?fn:fn.toString()})()`); await p.waitForTimeout(/game|level|analysis|play/.test(name)?200:90); await noSide(p,`${tag} ${name}`); }
    if(lang==='de'){ await p.evaluate(()=>openAnalysis('t1')); await p.waitForFunction(()=>S.anq.find(e=>e.id==='t1').done,null,{timeout:20000}); await p.evaluate(()=>{ for(let i=1;i<=6;i++) goPly(i); }); await p.waitForTimeout(150);
      const miss=await p.evaluate(()=>[...window.__i18nMiss].filter(t=>!/^[\d\s·:/+★☆%–—.,()?!×x#\-…½]+$/.test(t)&&!/· [0-9A-Z]{6}$/.test(t))); miss.forEach(m=>missAll.add(m)); ok(!miss.length,`German: untranslated text (${miss.length}): ${miss.slice(0,12).join(' | ')}`); }
    ok(!p.errs.length,`${tag}: no page errors ${p.errs.join('; ')}`); await p.context().close(); }));
  // ---- every level tip, achievement, cosmetic, toast, result and twist has a row in every language ----
  if(want('screens-de')){ const p=await page(360,'de'); const r=await p.evaluate(()=>{ const miss=[], have=new Set(I18N_ROWS.filter(r=>r.length===5&&r.every(Boolean)).map(r=>r[0])), chk=t=>{ if(t&&!have.has(t)&&/[A-Za-z]{3}/.test(t)&&!known(T(t))) miss.push(t); };
      LEVELS.forEach(L=>{ chk(L.tip); levelStarText(L).forEach(chk); }); ACH.forEach(a=>{ chk(a.desc); if(a.reward) chk(a.reward); }); Object.values(COS_DESC).forEach(chk); chk(cosDesc('crown','classic')); chk(cosDesc('amb','porch')); COS_KINDS.forEach(([k,n])=>chk(n));
      [TWISTS,TYPE_NAME,RESULT_TEXT,CLS_NAME,THEME_DESC,GOAL_HOW,FACT,TECH_TEXT].forEach(o=>Object.values(o).forEach(chk)); PUZ_THEME_UI.forEach(t=>chk(t[1])); PUZ_BANDS.forEach(b=>chk(b[1])); CAMPS.forEach(c=>chk(c.name)); DAILY_KIND.forEach(chk);
      const tf=(t,...a)=>{ chk(t); return t; }; for(const k of GOAL_KINDS) for(const g of [1,2]) for(const n of [1,3]) goalText({k,g,n},tf); for(const k of GOAL_KINDS) lineSummary({k,given:1,taken:2},tf);
      const src=[...document.scripts].map(s=>s.textContent).join('\n'); for(const m of src.matchAll(/(?:toast|\bT|\bTF)\('((?:[^'\\]|\\.)*)'/g)) chk(m[1].replace(/\\'/g,"'"));
      for(let l=2;l<=10;l++) rewardsAt(l).forEach(chk); starUnlocks().forEach(u=>chk(u.text)); chk(STARTER); return [...new Set(miss)]; });
    r.forEach(m=>missAll.add(m)); ok(!r.length,`rows for every tip, achievement, cosmetic and message (${r.length} missing): ${r.slice(0,8).join(' | ')}`); await p.context().close(); }
  if(DUMP) fs.writeFileSync('/tmp/i18n_missing.json',JSON.stringify([...missAll],null,1));

  // ---- the board: square size, readable pieces, input ----
  if(want('board')){ const p=await page(360,'en');
    await p.evaluate(()=>{ S.setup={level:1,colour:'dark',clock:'none',start:'standard',goal:'clear'}; S.prefs.delay=false; startClassic(); }); await p.waitForTimeout(400);
    const cs=await p.evaluate(()=>LY.cs); ok(cs>=44,`squares ${cs} px at 360 px (≥ 44)`);
    // every set and crown, on every board: the two sides, and men and kings, differ in grayscale (compared pixel by pixel)
    const pix=await p.evaluate(async([sets,crowns])=>{ const sz=44, cv=document.createElement('canvas'); cv.width=cv.height=sz; const g=cv.getContext('2d',{willReadFrequently:true}), out=[];
      const gray=async(set,cr,l,k)=>{ const im=new Image(); im.src='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="${sz}" height="${sz}" viewBox="0 0 100 100"><defs>${PIECE_DEFS}</defs>${pieceBody(set,cr,!!l,!!k)}</svg>`); await im.decode(); g.fillStyle='#8c8c8c'; g.fillRect(0,0,sz,sz); g.drawImage(im,0,0,sz,sz); const d=g.getImageData(0,0,sz,sz).data, a=[]; for(let i=0;i<d.length;i+=4) a.push(d[i]*.3+d[i+1]*.59+d[i+2]*.11); return a; };
      const diff=(a,b)=>a.reduce((s,v,i)=>s+Math.abs(v-b[i]),0)/a.length, mean=a=>a.reduce((s,v)=>s+v,0)/a.length;
      for(const s of sets) for(const c of s==='marked'?['classic']:crowns){ const A=[]; for(const l of [0,1]) for(const k of [0,1]) A.push(await gray(s,c,l,k)); out.push({s,c,side:Math.min(mean(A[2])-mean(A[0]),mean(A[3])-mean(A[1])),king:Math.min(diff(A[0],A[1]),diff(A[2],A[3]))}); } return out; },[PSETS_LIST,CROWNS]);
    for(const r of pix){ ok(r.side>=28,`${r.s}/${r.c}: Light is clearly brighter than Dark (${r.side.toFixed(0)})`); ok(r.king>=7,`${r.s}/${r.c}: a king stands out from a man (${r.king.toFixed(1)})`); }
    ok(await p.evaluate(()=>flip&&$$('.sq.mv').length===4&&$('#status').textContent==='Your move'),'Dark sits at the bottom; the four men that can move are lit');
    await tap(p,11); await p.waitForTimeout(60); ok(await p.evaluate(()=>$$('.sq.tgt').length===2),'tap shows two legal squares for 11'); await tap(p,15); await p.waitForTimeout(1300);
    ok(await p.evaluate(()=>G.g.moves[0]==='11-15'&&G.g.moves.length===2),'tap-tap plays 11-15 and the computer replies');
    // a compulsory jump: only the jumpers are lit, and another piece explains the rule
    await setPos(p,'B:W18,25,28:B14,15,2'); await p.waitForTimeout(100); ok(await p.evaluate(()=>$$('.sq.mv').length===2&&$('#status').textContent==='You must jump'),'only the pieces that can jump are lit, with "You must jump"');
    await tap(p,2); await p.waitForTimeout(120); ok(await p.evaluate(()=>$$('.sq.pulse').length===2&&/must jump/.test($('#toast').textContent)&&G.g.moves.length===0),'tapping another piece makes the jumpers pulse and says why');
    // a long jump: the last square plays all of it when one way leads there
    await setPos(p,'B:W6,15,24,32:B1'); await tap(p,1); await p.waitForTimeout(60); await tap(p,28); await p.waitForTimeout(1100); ok(await p.evaluate(()=>G.g.moves[0]==='1x10x19x28'),'tapping the last square plays the whole jump');
    await setPos(p,'B:W6,15,24,32:B1'); await tap(p,1); await tap(p,10); await p.waitForTimeout(1100); ok(await p.evaluate(()=>G.g.moves[0]==='1x10x19x28'),'only one way: tapping the first landing square plays all of it');
    // two ways: tap each landing square; every landing square can be tapped
    const two='B:W6,14,15,23,24,32:B1'; await setPos(p,two); const land=await p.evaluate(()=>legalMoves(G.pos).map(m=>m.id)); ok(land.length>=2,'a jump with a choice: '+land.join(' '));
    for(const id of land){ await setPos(p,two); const sq=id.split('x').map(Number); await tap(p,sq[0]); for(const n of sq.slice(1)){ await p.waitForTimeout(60); if(await p.evaluate(()=>G.g.moves.length)) break; await tap(p,n); } await p.waitForTimeout(1300); ok(await p.evaluate(id=>G.g.moves[0]===id,id),`tapping the squares of ${id} plays it`); }
    await setPos(p,two); await tap(p,1); await tap(p,10); await p.waitForTimeout(60); ok(await p.evaluate(()=>path.length===2&&$$('#arrows line').length===1&&/next square/.test($('#status').textContent)),'the path so far is drawn'); await tap(p,1); await p.waitForTimeout(60); ok(await p.evaluate(()=>path.length===1),'tapping the piece starts again');
    // drag: one step, and a whole path
    const drag=async(ns)=>{ const a=await at(p,ns[0]); await p.mouse.move(a.x,a.y); await p.mouse.down(); for(const n of ns.slice(1)){ const z=await at(p,n); await p.mouse.move(z.x,z.y,{steps:6}); } await p.mouse.up(); await p.waitForTimeout(700); };
    await setPos(p,'B:W21,22,32:B9,10'); await drag([9,13]); ok(await p.evaluate(()=>G.g.moves[0]==='9-13'),'drag plays a step');
    await setPos(p,two); const last=land[land.length-1].split('x').map(Number); await drag(last); ok(await p.evaluate(id=>G.g.moves[0]===id,land[land.length-1]),'drag along the landing squares plays that path');
    await setPos(p,'B:W21,22,32:B9,10'); await drag([9,30]); ok(await p.evaluate(()=>!G.g.moves.length&&$$('#pcs .pc').length===5),'dropping on a wrong square puts the piece back');
    // crowning, and the end of a game
    await setPos(p,'B:W20,32:B25,1'); await tap(p,25); await tap(p,29); await p.waitForTimeout(700); ok(await p.evaluate(()=>!!$('#pcs [data-s="28"] use[href="#pc-dk"]')),'a man on the far row becomes a king');
    await setPos(p,'B:W7:B3,2'); await p.evaluate(()=>{ S.look.win='none'; }); await tap(p,3); await tap(p,10); await p.waitForTimeout(1600); ok(await p.evaluate(()=>G.over&&sheetOn&&/You won/.test($('#sheet').textContent)&&/Every piece taken/.test($('#sheet').textContent)),'taking the last piece wins');
    // move list, flip, keyboard, takeback, confirm, hints, back
    await p.evaluate(()=>{ closeSheet(); cancelFg(); G=null; S.run=null; startClassic(); }); await tap(p,11); await tap(p,15); await p.waitForFunction(()=>G.g.moves.length===2&&canMoveNow());
    await p.evaluate(()=>goPly(1)); ok(await p.evaluate(()=>viewPly===1&&!$('#banner').hidden),'move list: tap a move to view it'); await p.evaluate(()=>$('#bkGame').click()); ok(await p.evaluate(()=>viewPly===null),'back to game');
    await p.evaluate(()=>$('#bPrev').click()); ok(await p.evaluate(()=>viewPly===G.g.moves.length-1),'◀ steps back'); await p.evaluate(()=>{ $('#bNext').click(); });
    await p.evaluate(()=>$('#bFlip').click()); ok(await p.evaluate(()=>!flip),'flip board'); await p.evaluate(()=>$('#bFlip').click());
    await p.keyboard.press('u'); ok(await p.evaluate(()=>G.g.moves.length===0&&G.takebacks===1&&G.assisted),'U takes back both moves, as an assist');
    await p.keyboard.type('9-14'); await p.keyboard.press('Enter'); await p.waitForTimeout(50); ok(await p.evaluate(()=>G.g.moves[0]==='9-14'),'keyboard: type 9-14 and Enter'); await p.waitForFunction(()=>canMoveNow());
    await p.keyboard.type('1-30'); await p.keyboard.press('Enter'); ok(await p.evaluate(()=>/Not a legal move/.test($('#toast').textContent+tq.join())),'an illegal typed move is refused');
    const h0=await p.evaluate(()=>S.hints); await p.keyboard.press('h'); await p.waitForFunction(()=>G.hint&&G.hint.move,null,{timeout:8000}); ok(await p.evaluate(h=>$$('.sq.hint').length===1&&S.hints===h-1,h0),'first hint lights the piece and uses one hint'); await p.evaluate(()=>$('#hMore').click());
    ok(await p.evaluate(h=>$$('#arrows line').length>=1&&$('#banner .walkT').textContent.length>15&&S.hints===h-1,h0),'second hint shows the move and why, at no extra cost'); await p.evaluate(()=>$('#hOk').click());
    await p.evaluate(()=>{ S.prefs.confirm=true; }); const n0=await p.evaluate(()=>G.g.moves.length); await p.evaluate(()=>preMove(legalMoves(G.pos)[0])); ok(await p.evaluate(n=>G.g.moves.length===n&&!!$('#cfYes'),n0),'confirm move asks first'); await p.evaluate(()=>{ $('#cfYes').click(); S.prefs.confirm=false; }); ok(await p.evaluate(n=>G.g.moves.length===n+1,n0),'and plays on yes');
    await p.waitForTimeout(900); const mv=await p.evaluate(()=>G.g.moves.join()); await p.reload(); await p.waitForTimeout(300); await p.evaluate(()=>$('#hCont').click()); ok(await p.evaluate(m=>G.g.moves.join().startsWith(m),mv),'a reload resumes the exact game');
    await p.goBack().catch(()=>{}); await p.waitForTimeout(200); ok(await p.evaluate(()=>coverOn()&&cur==='game'),'Android back opens the pause menu in a game');
    // animations off, landscape, and a game against the computer from start to end
    await p.evaluate(()=>{ resume(); S.motion=false; P.motion=false; }); await setPos(p,'B:W6,15,24,32:B1'); await tap(p,1); await tap(p,28); ok(await p.evaluate(()=>G.g.moves[0]==='1x10x19x28'&&!$$('.fx').length),'animations off: the piece goes straight to its square');
    const done=await p.evaluate(async()=>{ cancelFg(); closeSheet(); G=null; S.run=null; startClassic(); const r=rngFor('auto'); for(let i=0;i<2500&&G&&!G.over;i++){ if(canMoveNow()){ const ms=legalMoves(G.pos); humanMove(ms[Math.floor(r()*ms.length)]); } await new Promise(z=>setTimeout(z,8)); } await new Promise(z=>setTimeout(z,900)); return [G.over,G.reason,sheetOn,S.rec.games]; }); ok(done[0]&&done[2]&&done[3]>=1,'a whole game runs to its result sheet: '+done.join(' '));
    await p.setViewportSize({width:844,height:390}); await p.evaluate(()=>{ closeSheet(); G=null; S.run=null; startClassic(); }); await p.waitForTimeout(150); ok(await p.evaluate(()=>{ const a=$('#boardWrap').getBoundingClientRect(), s=$('#side').getBoundingClientRect(); return s.left>=a.right&&a.bottom<=innerHeight&&LY.cs>=32; }),'landscape: the move list sits beside the board');
    ok(!p.errs.length,`board page: no errors ${p.errs.join('; ')}`); await p.context().close(); }

  // ---- puzzles, the Daily's objective, why a move is best, the campaign, on a short phone ----
  if(want('flows')){ const p=await page(360,'en',640); const inView=what=>p.evaluate(()=>{ const r=[...$$('#banner:not([hidden]) button, #tools button')].filter(e=>e.offsetParent).map(e=>e.getBoundingClientRect()); return r.length>0&&r.every(x=>x.bottom<=innerHeight+1); }).then(v=>ok(v,what+': buttons on screen at 360×640'));
    await p.waitForFunction(()=>EG.ready,null,{timeout:15000}); ok(true,'the endgame table is built in the background');
    await p.evaluate(()=>openDaily()); await p.click('#dGo'); const goal=await p.evaluate(()=>$('#sheet .objective').textContent); ok(/move/.test(goal)&&await p.evaluate(()=>!G),'Daily: Play shows the objective before the board: '+goal);
    await p.click('#goBack'); ok(await p.evaluate(()=>!!$('#dGo')),'objective: Back returns to the Daily'); await p.click('#dGo'); await p.click('#goStart');
    ok(await p.evaluate(g=>!$('#goalbar').hidden&&$('#goalbar').textContent.endsWith(g)&&!G.clockOn,goal),'the objective stays on screen; the clock waits for the first move'); await inView('Daily');
    await p.evaluate(()=>puzzleHint()); await p.waitForFunction(()=>G.hintStage===1); await p.evaluate(()=>puzzleHint()); await p.waitForFunction(()=>G.hintStage===2); ok(await p.evaluate(()=>$('#banner .walkT').textContent.length>20&&G.hints===1),'the second hint says why, for one hint'); await inView('hint');
    ok(await solveNow(p),'the Daily can be solved'); ok(await p.evaluate(()=>S.daily.scored&&S.daily.cleared&&S.daily.stars===2&&$$('#sheet .why .st').length===G.why.steps.length+1),'results: one explanation a move, and a summary');
    await p.click('#whyGo'); await inView('walk'); ok(await p.evaluate(()=>!!G.walk&&viewPly===1),'the walk starts after the first move'); await p.keyboard.press('ArrowRight'); await p.evaluate(()=>{ while(G.walk) $('#wkNext').click(); }); ok(await p.evaluate(()=>sheetOn&&!!$('#rHome')&&viewPly===null),'the walk ends on the results');
    // a wrong move: shown, explained, taken back
    await p.evaluate(()=>{ closeSheet(); G=null; S.run=null; S.puz={by:'theme',theme:'shot',band:'easy'}; startPuzzle(); }); await p.evaluate(()=>{ const g=workingMoves(G.pos,pzGoal(),G.pz.n), m=legalMoves(G.pos).find(x=>!g.some(y=>y.id===x.id)); puzzleMove(m); }); await p.waitForTimeout(1300);
    ok(await p.evaluate(()=>G.wrong===1&&G.g.moves.length===0&&!G.busy&&/Try again/.test($('#banner').textContent)&&toFEN(G.pos)===G.pz.fen),'a wrong move says what it allows and is taken back');
    for(const k of ['shot','crown','trap','end','save']) for(let i=0;i<2;i++){ await p.evaluate(k=>{ closeSheet(); cancelFg(); G=null; S.run=null; S.puz={by:'theme',theme:k,band:'easy'}; startPuzzle(); },k); const s=await solveNow(p); ok(s&&await p.evaluate(()=>/Solved/.test($('#sheet h2').textContent)&&$$('#sheet .goal.got').length===3),`a ${k} puzzle is solved with three stars`); }
    // the campaign
    await p.evaluate(()=>{ closeSheet(); G=null; S.run=null; startLevel(LEVELS[0]); }); await solveNow(p);
    ok(await p.evaluate(()=>!!$('#stNext')&&S.run.set.i===1&&S.run.pz.id===LEVELS[0].puzzles[1]),'campaign set: explained between puzzles, with the next puzzle saved');
    await p.evaluate(()=>{ closeSheet(); leaveGame(); }); ok(await p.evaluate(()=>S.run&&S.run.set.i===1),'leaving between puzzles keeps the set'); await p.evaluate(()=>resumeRun(S.run)); await solveNow(p); await p.click('#stNext'); await solveNow(p);
    ok(await p.evaluate(()=>!!$('#rRetry')&&S.run===null&&campCleared(S,LEVELS[0].id)&&campStars(S,LEVELS[0].id)===3),'the last puzzle clears the level with three stars');
    // a failed streak plays the answer
    await p.evaluate(()=>{ closeSheet(); G=null; S.puz={by:'streak',band:'easy',theme:'shot'}; startPuzzle(0); }); await p.evaluate(()=>{ const m=legalMoves(G.pos).find(x=>G.pz.k==='save'?x.id!==G.pz.line[0]:!workingMoves(G.pos,pzGoal(),G.pz.n).some(y=>y.id===x.id)); puzzleMove(m); }); await p.waitForFunction(()=>sheetOn,null,{timeout:25000}); ok(await p.evaluate(()=>/Streak over/.test($('#sheet').textContent)&&G.g.moves.length>=1),'a failed streak shows the answer, then the results');
    // a drill won, and the analysis of a finished game
    await p.evaluate(()=>{ closeSheet(); G=null; S.run=null; P.motion=S.motion=false; S.prefs.delay=false; startLevel(levelById('m4')); }); const dr=await p.evaluate(async()=>{ for(let i=0;i<3000&&!G.over;i++){ if(canMoveNow()){ SR.slice=1e15; humanMove(byId(G.pos,computerMove(clonePos(G.pos),8,rngFor('d'+i),{time:60}).move.id)); } await new Promise(z=>setTimeout(z,8)); } await new Promise(z=>setTimeout(z,900)); return [G.over,myMoveCount(),levelById('m4').par,campStars(S,'m4')]; }); ok(dr[0]&&dr[3]===3,'King Hunt is won within par: '+dr.join(' '));
    await p.evaluate(()=>{ closeSheet(); G=null; S.run=null; S.setup={level:1,colour:'dark',clock:'none',start:'open',goal:'clear'}; startClassic(); }); await p.evaluate(async()=>{ for(let i=0;i<4000&&!G.over;i++){ if(canMoveNow()){ SR.slice=1e15; humanMove(byId(G.pos,computerMove(clonePos(G.pos),5,rngFor('e'+i)).move.id)); } await new Promise(z=>setTimeout(z,6)); } }); await p.waitForFunction(()=>S.anq.length&&S.anq[S.anq.length-1].done,null,{timeout:60000});
    ok(await p.evaluate(()=>{ const e=S.anq[S.anq.length-1]; return e.acc>0&&e.sum.moves.slice(0,3).every(m=>m.cls==='open'||m.cls==='forced')&&S.rec.by[recKey(1,DARK)].w===1; }),'a won game is recorded and analysed; the drawn opening isn\'t judged'); await p.waitForTimeout(300); await p.evaluate(()=>$('#rAn').click()); await p.waitForTimeout(200); await noSide(p,'analysis of a full game'); await p.evaluate(()=>goPly(8)); ok(await p.evaluate(()=>!!$('#graph')&&$$('#boardWrap .mark').length===1),'the review shows the graph and labels each move');
    // pass-and-play turns the board; codes carry a game between two phones
    await p.evaluate(()=>{ leaveGame(); tpSetup('local'); $('#tGo').click(); }); ok(await p.evaluate(()=>flip),'pass-and-play starts from Dark\'s side'); await p.evaluate(()=>humanMove(legalMoves(G.pos)[0])); ok(await p.evaluate(()=>!flip&&G.pos.side===LIGHT),'and turns to face Light');
    const code=await p.evaluate(()=>{ leaveGame(); tpSetup('code'); $('#n1').value='Kai'; $$('#sheet [data-seg=start] button')[1].dispatchEvent(new Event('pointerdown')); $$('#sheet [data-seg=start] button')[1].click(); $$('#sheet [data-seg=colour] button')[1].click(); $('#tGo').click(); humanMove(legalMoves(G.pos)[0]); return $('#tpCode').value; });
    const q=await page(360,'en'); await q.evaluate(c=>{ P.motion=S.motion=false; openTp(); tpImport(c); },code); await q.evaluate(()=>{ $('#n2').value='Mia'; $('#jGo').click(); }); ok(await q.evaluate(()=>G.g.moves.length===4&&G.base===3&&G.me===DARK&&canMoveNow()),'a code with a three-move opening opens on the other phone, ready to move');
    const back=await q.evaluate(()=>{ humanMove(legalMoves(G.pos)[0]); return $('#tpCode').value; }); await p.evaluate(c=>{ closeSheet(); tpImport(c); },back); ok(await p.evaluate(()=>G.g.moves.length===5&&canMoveNow()&&tpFind(S,G.gid).names[1]==='Mia'),'the reply comes back'); ok(!q.errs.length,'second phone: no errors '+q.errs.join('; ')); await q.context().close();
    ok(!p.errs.length,'flows: no page errors '+p.errs.join('; ')); await p.context().close(); }

  // ---- the Arcade build: avatars, shared settings, keys, summary, #game-settings ----
  if(want('arcade')){ const ctx=await b.newContext({viewport:{width:360,height:740},hasTouch:true}); const reqs=[];
    await ctx.addInitScript(()=>{ localStorage.setItem('arcade.v1',JSON.stringify({v:1,set:{appearance:'dark',sfx:false,music:false,cb:true,lang:'en',motion:false},name:'Zoe',avatar:'mine'})); });
    const p=await ctx.newPage(); p.errs=[]; p.on('pageerror',e=>p.errs.push(e.message)); p.on('console',m=>{ if(/Content Security/.test(m.text())) p.errs.push(m.text()); }); p.on('request',r=>{ if(!r.url().startsWith(BASE)&&!/^(data|blob):/.test(r.url())) reqs.push(r.url()); });
    await p.goto(BASE+'/checkers/index.html#game-settings'); await p.waitForTimeout(400);
    ok(await p.evaluate(()=>cur==='set'&&location.hash===''),'#game-settings opens settings and clears the hash'); ok(await p.evaluate(()=>!!$('#arcSet')),'Arcade settings row'); ok(await p.evaluate(()=>!$('#langBtn')),'shared settings hidden inside the Arcade');
    ok(await p.evaluate(()=>P.appearance==='dark'&&P.cb===true&&P.name==='Zoe'&&contrastOn()),'shared settings from arcade.v1 (colourblind turns on high contrast)');
    ok(await p.evaluate(()=>!!window.ArcadeAvatars&&avOn()&&myAv()===3),'ArcadeAvatars loaded; my avatar 3');
    await p.evaluate(()=>{ goHome(); }); ok(await p.evaluate(()=>!$('#arcadeBtn').hidden),'‹ Arcade button shown'); ok(await p.evaluate(()=>{ openTp(); return !$('#tNear'); }),'no Nearby without ArcadeNet');
    const code=await p.evaluate(()=>encodeGame({id:[9,9,9,9,9,9],open:-1,give:false,p0light:false,names:['Kai',''],avs:[5,0],moves:['11-15'],end:0,offer:false}));
    await p.evaluate(c=>{ openTp(); tpImport(c); },code); await p.waitForTimeout(150); ok(await p.evaluate(()=>$$('#sheet .av').length>=1),'"Join Kai\'s game" sheet shows Kai\'s avatar');
    await p.evaluate(()=>{ $('#n2').value='Zoe'; $('#jGo').click(); }); await p.waitForTimeout(300); ok(await p.evaluate(()=>$$('#pbTop .av, #pbBot .av').length===2),'both player bars show avatars');
    await p.evaluate(()=>humanMove(legalMoves(G.pos)[0])); await p.waitForTimeout(300); const reply=await p.evaluate(()=>$('#tpCode').value); ok(await p.evaluate(c=>JSON.stringify(decodeGame(c).avs)==='[5,3]',reply),'the reply carries both avatars (5, 3)');
    await p.evaluate(()=>{ closeSheet(); G=null; openTp(); }); ok(await p.evaluate(()=>$$('#tpBody .av').length>=1),'games list shows the opponent\'s avatar');
    await p.evaluate(()=>{ tpSetup('local'); }); ok(await p.evaluate(()=>$$('#sheet .avpick button').length>1),'pass-and-play: Player 2\'s avatar picker');
    await p.evaluate(()=>{ $$('#sheet [data-av2]')[2].click(); $('#tGo').click(); humanMove(legalMoves(G.pos)[0]); saveGame(); leaveGame(); openTpGame(S.tp.games.find(g=>g.mode==='local')); }); await p.waitForTimeout(300); ok(await p.evaluate(()=>coverOn()&&$$('#cover .av').length===1),'"Pass to…" cover shows the avatar');
    // Nearby, against a stand-in for ArcadeNet: two pages would need a camera, so the other phone is played by the test
    const near=await p.evaluate(async()=>{ $('#cover').classList.remove('on'); leaveGame(); const sent=[], on={}; const conn={state:'open',peer:{name:'Kai',av:5,code:'KAI1',friend:true},on:(k,f)=>{ on[k]=f; },send:o=>{ sent.push(JSON.parse(JSON.stringify(o))); return true; },close:()=>{ conn.state='closed'; },addFriend(){}};
      window.ArcadeNet={settings:()=>({nearby:true}),host:async()=>conn,join:async()=>conn,record(){},friend:()=>true,ui:{T:t=>t,lost:async()=>'later'}}; const out={ok:NETOK()}; openTp(); out.btn=!!$('#tNear');
      const st={id:'070707070707',idb:[7,7,7,7,7,7],open:4,give:false,p0light:true,clock:null}; await nearHost(st,null,null); on.msg({k:'accept'}); out.live=G&&G.base===3&&G.me===LIGHT; const g=tpFind(S,st.id); if(G.pos.side===G.me) humanMove(legalMoves(G.pos)[0]); const n=ownMoves().length, L=legalMoves(G.pos), q=clonePos(G.pos); makeMove(q,L[0]);
      on.msg({k:'mv',i:0,ply:n+1,h:12345,left:null,offer:false}); out.badHash=ownMoves().length===n&&sent[sent.length-1].k==='need'; on.msg({k:'mv',i:99,ply:n+1,h:posHash(q),left:null,offer:false}); out.badIndex=ownMoves().length===n; on.msg({k:'mv',i:0,ply:n+1,h:posHash(q),left:null,offer:false}); await new Promise(z=>setTimeout(z,50)); out.move=ownMoves().length===n+1&&canMoveNow();
      on.msg({k:'mv',i:0,ply:n+2,h:1,left:null,offer:false}); out.notMine=ownMoves().length===n+1; const mine=ownMoves(); on.msg({k:'sync',moves:['x'],end:0}); on.msg({k:'sync',moves:mine.concat(legalMoves(G.pos)[0].id),end:0}); out.noForge=ownMoves().length===n+1; on.msg({k:'end',end:2}); out.noFakeResign=!G.over; on.msg({k:'end',end:1}); out.resign=G.over&&G.result==='0-1'&&S.tp.nearWins===1; await new Promise(z=>setTimeout(z,900)); $('#rHome').click(); return out; });
    for(const k in near) ok(near[k],'Nearby: '+k);
    await p.evaluate(()=>{ persist(); writeSummary(); }); const keys=await p.evaluate(()=>Object.keys(localStorage)); ok(keys.every(k=>k.startsWith('checkers.')||k==='arcade.v1'||k==='arcade.summary.checkers'),`only checkers.* keys written (${keys.join(', ')})`);
    const sm=await p.evaluate(()=>JSON.parse(localStorage.getItem('arcade.summary.checkers'))); ok(sm&&sm.game==='checkers'&&sm.maxLevel===10&&sm.hi.length===3,'summary written');
    ok(await p.evaluate(()=>localStorage.getItem('arcade.v1').includes('"Zoe"')&&!localStorage.getItem('arcade.v1').includes('checkers')),'arcade.v1 never written'); ok(!reqs.length,`no outside requests ${reqs.join(', ')}`); ok(!p.errs.length,`Arcade page: no errors ${p.errs.join('; ')}`); await ctx.close();
    const q=await page(360,'en'); await q.evaluate(c=>{ openTp(); tpImport(c); },code); await q.waitForTimeout(150); ok(await q.evaluate(()=>!$$('#sheet .av').length),'standalone: no avatars'); ok(!q.errs.length,'standalone avatars: no errors'); await q.context().close(); }
  console.log(`\n${PARTS.join(' ')||'all'}: ${pass} passed, ${fail} failed (${((Date.now()-t0)/1000).toFixed(1)} s)`); await b.close(); srv.close(); process.exit(fail?1:0); })().catch(e=>{ console.log('CRASH',e.message.slice(0,900)); process.exit(1); });
