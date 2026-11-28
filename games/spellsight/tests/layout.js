// Spellsight layout and browser tests: python3 build.py && node tests/layout.js
// Needs Playwright and Chrome (PW_CHROME=/path/to/chrome to choose a browser). MISS=1 prints untranslated text.
const path=require('path'), fs=require('fs');
let chromium; try{ ({chromium}=require('playwright')); }catch(e){ ({chromium}=require(path.join(process.env.NODE_PATH||'/opt/npm-tools/node_modules','playwright'))); }
const ROOT=path.join(__dirname,'..'), DIST=path.join(ROOT,'dist');
let pass=0, fail=0; const ok=(c,m)=>{ if(c) pass++; else { fail++; console.log('  FAIL: '+m); } };
const exe=process.env.PW_CHROME||(fs.existsSync('/usr/bin/google-chrome')?'/usr/bin/google-chrome':undefined);
const SHOTS=path.join(__dirname,'shots'); fs.mkdirSync(SHOTS,{recursive:true});
(async()=>{ const t0=Date.now(), b=await chromium.launch({executablePath:exe}); const miss=new Set();
  async function page(opts){ const o=opts||{}; const ctx=await b.newContext({viewport:{width:o.w||360,height:o.h||740},hasTouch:!!o.touch});
    const p=await ctx.newPage(); p.errs=[]; p.reqs=[]; p.on('pageerror',e=>p.errs.push(e.message)); p.on('console',m=>{ if(m.type()==='error') p.errs.push(m.text()); });
    await ctx.route('**/*',r=>{ const u=r.request().url(); if(!u.startsWith('file:')&&!u.startsWith('data:')&&!u.startsWith('blob:')){ p.reqs.push(u); return r.abort(); } return r.continue(); });
    await p.addInitScript(s=>{ if(s.save) localStorage.setItem('spellsight.v1',s.save); if(s.arcade) localStorage.setItem('arcade.v1',s.arcade); if(s.miss) window.__i18nMiss=new Set(); },{save:o.save||null,arcade:o.arcade||null,miss:!!o.miss});
    await p.goto('file://'+path.join(DIST,o.file||'standalone.html')+(o.hash||'')); await p.waitForTimeout(250); return p; }
  const noScroll=async(p,tag)=>{ const r=await p.evaluate(()=>{ const el=document.querySelector('.screen.on .scroll')||document.querySelector('.screen.on'); const sh=document.querySelector('#ov.on #sheet');
      return {doc:document.documentElement.scrollWidth<=innerWidth+1,el:!el||el.scrollWidth<=el.clientWidth+1,sh:!sh||sh.scrollWidth<=sh.clientWidth+1}; });
    ok(r.doc&&r.el&&r.sh,`no sideways scroll: ${tag} ${JSON.stringify(r)}`); };
  const grabMiss=async p=>{ const m=await p.evaluate(()=>window.__i18nMiss?[...window.__i18nMiss]:[]); m.forEach(x=>miss.add(x)); };
  const typeWord=async(p,w)=>{ for(const c of w) await p.keyboard.press(c); await p.keyboard.press('Enter'); await p.waitForTimeout(150); await p.waitForFunction(()=>G&&!G.busy,null,{timeout:8000}).catch(()=>{}); await p.waitForTimeout(80); };
  // ---------- every screen and sheet, in English and German, at 360 and 390 px ----------
  for(const lang of ['en','de']) for(const w of [360,390]){ const save=JSON.stringify({v:1,xp:900,lang,seenVer:'0.1.0'});
    const p=await page({w,save,miss:lang==='de'}); const tag=s=>`${lang} ${w} ${s}`;
    await noScroll(p,tag('home'));
    const sheets=[['classic',()=>openSetup()],['daily',()=>openDaily()],['howto',()=>openHowto()],['news',()=>openNews()],['about',()=>openAbout()],['lang',()=>openLang()],['backup',()=>openBackup()],['level',()=>openLevel(levelById('m15'))]];
    for(const [n,f] of sheets){ await p.evaluate(`(${f})()`); await p.waitForTimeout(150); await noScroll(p,tag(n)); await p.evaluate(()=>closeSheet()); }
    for(const t of [0,1,2]){ await p.evaluate(t=>openCamp(t),t); await p.waitForTimeout(80); await noScroll(p,tag('campaign '+t)); }
    for(const t of ['levels','ach','rec']){ await p.evaluate(t=>openProgress(t),t); await p.waitForTimeout(80); await noScroll(p,tag('progress '+t)); }
    for(const t of ['tablet','stones','marks','keys','fx','sound']){ await p.evaluate(t=>{ styleTab=t; openStyle(); },t); await p.waitForTimeout(80); await noScroll(p,tag('style '+t)); }
    await p.evaluate(()=>openSettings()); await noScroll(p,tag('settings'));
    // games
    await p.evaluate(()=>{ S.setup.L=8; S.setup.twin=false; startClassic(); }); await p.waitForTimeout(300);
    await typeWord(p,'CANISTER'); await typeWord(p,'DOORBELL'); await noScroll(p,tag('game 8'));
    await p.evaluate(()=>openHints()); await p.waitForTimeout(100); await noScroll(p,tag('hints')); await p.evaluate(()=>closeSheet());
    await p.evaluate(()=>openPause()); await p.waitForTimeout(100); await noScroll(p,tag('pause')); await p.evaluate(()=>confirmRestart()); await p.waitForTimeout(100); await noScroll(p,tag('restart')); await p.evaluate(()=>{ closeSheet(); resume(); });
    for(const id of ['m15','a10','d7','a7','a14']){ await p.evaluate(id=>startLevel(levelById(id)),id); await p.waitForTimeout(250); await noScroll(p,tag('level '+id)); }
    await p.evaluate(()=>{ const a=answers(G.st)[0]; G.cur=''; }); const ans=await p.evaluate(()=>answers(G.st)[0]); await typeWord(p,ans); await p.waitForTimeout(2200); await noScroll(p,tag('results'));
    await p.evaluate(()=>{ G=null; closeSheet(); startGame({mode:'daily',date:todayStr(),st:newRound(dailyCfg(todayStr()))}); }); await p.waitForTimeout(250);
    await p.evaluate(()=>{ G.st.over=true; G.st.won=false; G.st.ended='gave'; endGame(); }); await p.waitForTimeout(900); await noScroll(p,tag('daily ended'));
    if(lang==='de') await grabMiss(p); ok(!p.errs.length,tag('no page errors: '+p.errs.join(' | '))); await p.close(); }
  if(process.env.MISS||miss.size){ const list=[...miss].sort(); console.log(`untranslated in German (${list.length}):`); for(const m of list) console.log('  '+JSON.stringify(m)); }
  ok(miss.size===0,'German shows no untranslated text');

  // ---------- the 8 × 8 board fits a 360 × 740 phone with the keyboard; desktop too ----------
  for(const [w,h] of [[360,740],[1280,800],[412,915]]){ const p=await page({w,h});
    await p.evaluate(()=>{ S.setup.L=8; startClassic(); }); await p.waitForTimeout(300);
    const r=await p.evaluate(()=>{ const t=document.querySelector('.tablet').getBoundingClientRect(), k=document.querySelector('#kb').getBoundingClientRect(), s=document.querySelector('.rs').getBoundingClientRect(); return {tb:t.bottom,tr:t.right,tl:t.left,kt:k.top,kb:k.bottom,ts:s.width}; });
    ok(r.tb<=r.kt+1&&r.kb<=h+1&&r.tl>=0&&r.tr<=w+1,`8×8 fits ${w}×${h} ${JSON.stringify(r)}`); ok(r.ts>=(w<500?32:44),`tiles big enough at ${w}: ${r.ts}`);
    await p.screenshot({path:path.join(SHOTS,`game8-${w}.png`)}); await p.close(); }
  { const p=await page({w:360,h:740}); await p.evaluate(()=>{ S.setup.L=7; S.setup.twin=true; startClassic(); }); await p.waitForTimeout(300);
    const r=await p.evaluate(()=>{ const t=[...document.querySelectorAll('.tablet')].map(x=>x.getBoundingClientRect()); return {n:t.length,right:Math.max(...t.map(x=>x.right)),left:Math.min(...t.map(x=>x.left)),ts:document.querySelector('.rs').getBoundingClientRect().width}; });
    ok(r.n===2&&r.left>=0&&r.right<=361&&r.ts>=18,`Twin spell at 7 letters fits 360: ${JSON.stringify(r)}`); await p.screenshot({path:path.join(SHOTS,'twin7-360.png')}); await p.close(); }
  // ---------- left-handed, large tiles, high contrast ----------
  { const p=await page({save:JSON.stringify({v:1,lefty:true,seenVer:'0.1.0'})}); await p.evaluate(()=>startClassic()); await p.waitForTimeout(200);
    const order=await p.evaluate(()=>[...document.querySelectorAll('#kb .kr:last-child .k')].map(k=>k.dataset.k)); ok(order[0]==='enter'&&order[order.length-1]==='back','left-handed: Cast on the left');
    await p.evaluate(()=>{ S.lefty=false; refreshShared(); buildKeys(); }); const o2=await p.evaluate(()=>[...document.querySelectorAll('#kb .kr:last-child .k')].map(k=>k.dataset.k)); ok(o2[0]==='back'&&o2[o2.length-1]==='enter','right-handed: Cast on the right');
    await p.evaluate(()=>{ S.prefs.enter='left'; buildKeys(); }); const o3=await p.evaluate(()=>document.querySelector('#kb .kr:last-child .k').dataset.k); ok(o3==='enter','Cast key setting: left');
    const small=await p.evaluate(()=>{ S.setup.L=5; startClassic(); return 0; }); await p.waitForTimeout(200); const a=await p.evaluate(()=>getComputedStyle(document.querySelector('.rs')).fontSize);
    await p.evaluate(()=>{ S.prefs.large=true; layoutGame(); renderTablets(); }); const bsz=await p.evaluate(()=>getComputedStyle(document.querySelector('.rs')).fontSize); ok(parseFloat(bsz)>parseFloat(a),`large tiles: bigger letters ${a} → ${bsz}`);
    await typeWord(p,'CRANE'); await p.evaluate(()=>{ S.prefs.contrast=true; applyLook(); }); await p.waitForTimeout(100);
    const hc=await p.evaluate(()=>{ const t=document.querySelector('.rs.L,.rs.G,.rs.D'); return getComputedStyle(document.documentElement).getPropertyValue('--lit').trim(); }); ok(hc==='#000','high contrast marks');
    // marks are readable without colour: each has its own shape (sigil, ring, flat)
    const shapes=await p.evaluate(()=>{ const f=c=>{ const el=document.createElement('div'); el.className='rs '+c; el.style.setProperty('--ts','40px'); document.body.appendChild(el); const b=getComputedStyle(el,'::before'); const o={clip:b.clipPath,radius:b.borderRadius,content:b.content,bw:getComputedStyle(el).borderTopWidth,sh:getComputedStyle(el).boxShadow}; el.remove(); return o; };
      return {L:f('L'),G:f('G'),D:f('D')}; });
    ok(shapes.L.clip.startsWith('polygon')&&shapes.G.radius==='50%'&&shapes.D.clip==='none'&&shapes.D.radius!=='50%'&&shapes.D.sh==='none'&&shapes.D.bw!==shapes.G.bw,'marks differ by shape: '+JSON.stringify(shapes));
    await p.screenshot({path:path.join(SHOTS,'contrast.png')}); await p.close(); }
  // ---------- play, save after every guess, reload and resume exactly ----------
  { const p=await page(); await p.evaluate(()=>{ S.setup={L:6,diff:'normal',binding:false,hourglass:0,tight:false,blind:false,twin:false,generous:false}; startClassic(); }); await p.waitForTimeout(200);
    await typeWord(p,'SALTER'); await p.keyboard.press('P'); await p.waitForTimeout(500); const before=await p.evaluate(()=>({a:answers(G.st),rows:G.st.rows.length,cur:G.cur,t:G.t}));
    await p.reload(); await p.waitForTimeout(300); await p.click('#hCont'); await p.waitForTimeout(250);
    const after=await p.evaluate(()=>({a:answers(G.st),rows:G.st.rows.length,cur:G.cur,t:G.t}));
    ok(JSON.stringify(after.a)===JSON.stringify(before.a)&&after.rows===1&&after.cur==='P'&&Math.abs(after.t-before.t)<1500,`reload resumes the same word, rows and typing ${JSON.stringify([before,after])}`);
    // invalid guess shakes and uses no try; Restart deals a new word and is a loss
    await p.keyboard.press('Backspace'); await typeWord(p,'QZXQZX'); ok(await p.evaluate(()=>G.st.rows.length===1),'invalid guess uses no try');
    const streak0=await p.evaluate(()=>S.rec.cl['6|normal']?S.rec.cl['6|normal'].played:0);
    await p.evaluate(()=>{ openPause(); confirmRestart(); }); await p.waitForTimeout(100); await p.click('#rsGo'); await p.waitForTimeout(250);
    const r=await p.evaluate(()=>({a:answers(G.st),rows:G.st.rows.length,played:S.rec.cl['6|normal'].played,cur:S.rec.cur}));
    ok(r.rows===0&&JSON.stringify(r.a)!==JSON.stringify(after.a)&&r.played===streak0+1&&r.cur===0,'Restart: a new word, counted as a loss');
    // the Android back button opens the pause menu first
    await p.evaluate(()=>history.back()); await p.waitForTimeout(250); ok(await p.evaluate(()=>coverOn()),'back opens the pause menu');
    ok(!p.reqs.length,'no outside requests: '+p.reqs.join(' ')); await p.close(); }
  // ---------- the Daily: same word on every load, one scored attempt, no hints ----------
  { const p=await page(); const w1=await p.evaluate(()=>dailyWord(todayStr())); await p.evaluate(()=>{ openDaily(); }); await p.click('#dGo'); await p.waitForTimeout(200);
    ok(await p.evaluate(()=>answers(G.st)[0]===dailyWord(todayStr())),'the Daily plays the day\'s word'); ok(await p.evaluate(()=>document.querySelector('#bHint').disabled),'no hints in the scored Daily');
    await typeWord(p,w1); await p.waitForTimeout(2200); ok(await p.evaluate(()=>S.daily.scored&&S.daily.cleared),'Daily cleared and scored');
    const line=await p.evaluate(()=>{ const d=S.daily, s=dailySpec(d.date); return shareLine(d.date,d.rows,d.cleared,s.tries,d.ms,d.stars,s.binding); }); ok(!line.includes(w1)&&/●+/.test(line),'share line has no letters');
    await p.evaluate(()=>{ G=null; closeSheet(); openDaily(); }); ok(await p.evaluate(()=>!!document.querySelector('#dPrac')&&!document.querySelector('#dGo')),'after the scored attempt: practice only'); await p.close(); }
  // ---------- the Arcade build ----------
  { const arcade=JSON.stringify({v:1,set:{appearance:'dark',sfx:false,music:false,cb:true,lefty:true,lang:'en'},name:'Ali'});
    const p=await page({file:'spellsight/index.html',arcade,hash:'#game-settings'});
    ok(await p.evaluate(()=>cur==='set'&&location.hash===''),'#game-settings opens settings and clears the hash');
    ok(await p.evaluate(()=>!!document.querySelector('#arcSet')&&!document.querySelector('#langBtn')&&!document.querySelector('[data-sw="sfx"]')),'Arcade settings row; shared settings hidden');
    ok(await p.evaluate(()=>contrastOn()&&getComputedStyle(document.documentElement).getPropertyValue('--lit').trim()==='#000'),'colourblind turns on high contrast');
    ok(await p.evaluate(()=>enterLeft()),'shared left-handed setting moves Cast');
    await p.evaluate(()=>goHome()); ok(await p.evaluate(()=>!document.querySelector('#arcadeBtn').hidden&&!!document.querySelector('#settingsBtn')),'‹ Arcade button shown');
    await p.evaluate(()=>{ startClassic(); }); await p.waitForTimeout(200); await typeWord(p,'CRANE'); await p.waitForTimeout(600);
    const keys=await p.evaluate(()=>Object.keys(localStorage)); ok(keys.every(k=>k.startsWith('spellsight.')||k==='arcade.v1'||k==='arcade.summary.spellsight'),'only spellsight.* keys (plus the summary): '+keys.join(','));
    const sm=await p.evaluate(()=>JSON.parse(localStorage.getItem('arcade.summary.spellsight')||'null')); ok(sm&&sm.game==='spellsight'&&sm.maxLevel===10&&sm.ach.length===34&&sm.hi.length===3,'summary written');
    ok(await p.evaluate(()=>JSON.parse(localStorage.getItem('arcade.v1')).name==='Ali'),'arcade.v1 untouched');
    ok(await p.evaluate(()=>!navigator.serviceWorker||!navigator.serviceWorker.controller),'no service worker');
    ok(!p.reqs.filter(u=>!u.endsWith('/fonts.css')).length,'no outside requests (Arcade): '+p.reqs.join(' '));
    ok(!p.errs.filter(e=>!/fonts\.css|ERR_/.test(e)).length,'no page errors (Arcade): '+p.errs.join(' | ')); await p.close(); }
  // ---------- the standalone CSP ----------
  { const t=fs.readFileSync(path.join(DIST,'standalone.html'),'utf8'); ok(/Content-Security-Policy" content="default-src 'self'/.test(t),'standalone CSP'); ok(!/Content-Security-Policy/.test(fs.readFileSync(path.join(DIST,'demo.html'),'utf8')),'demo has no CSP meta'); }
  await b.close(); console.log(`\n${pass} passed, ${fail} failed  (${((Date.now()-t0)/1000).toFixed(0)} s)`); if(fail) process.exit(1); })();
