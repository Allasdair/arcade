// node tools/missing.js [lang]: visit every screen, sheet and in-game message in a language; list English text with no translation
const {chromium}=require('playwright'), serve=require('./serve.js'), fs=require('fs'), path=require('path');
(async()=>{ const lang=process.argv[2]||'de', srv=await serve(), b=await chromium.launch(), p=await b.newPage({viewport:{width:390,height:844},hasTouch:true,isMobile:true}); p.on('pageerror',e=>console.log('ERR',e.message));
  await p.addInitScript(o=>{ window.__i18nMiss=new Set(); if(!localStorage.getItem('rankfile.v1')) localStorage.setItem('rankfile.v1',JSON.stringify(o)); },{lang,seenVer:'0.1.0',howto:true,xp:900});
  await p.goto(srv.url+'standalone.html'); await p.waitForTimeout(300);
  await p.evaluate(()=>{ // text drawn on the canvas goes through T/TF: record what they can't find
    const src=new Set(), t0=T; window.__T=src; const m=s=>{ if(typeof s==='string'&&/[A-Za-z]{2}/.test(s)&&tr(s)==null) __i18nMiss.add(s); };
    for(const k in SHELL_NAMES) m(SHELL_NAMES[k]); for(const k in BOSS_DEFS) m(BOSS_DEFS[k].name); for(const L of LEVELS){ m(L.tip); [0,1,2].forEach(i=>m(starParts(L,i)[0])); levelLabel(L).split(' · ').forEach(m); }
    for(const k in DAILY_MODS) m(DAILY_MODS[k]); for(let i=0;i<400;i++){ musterLabel(dailyMuster(dayDate(20444+i))).split(' · ').forEach(m); } WDN.forEach(m); WD.forEach(m); });
  // literal strings given to T() and TF() in the source
  const lits=[...fs.readFileSync(path.join(__dirname,'..','src','app.html'),'utf8').matchAll(/\bTF?\(((?:[^()]|\([^()]*\))*)\)/g)].flatMap(m=>[...m[1].matchAll(/'((?:[^'\\]|\\.)*)'/g)].map(x=>x[1].replace(/\\'/g,"'"))).filter(s=>/[A-Z][a-z]/.test(s)||/ [a-z]{3}/.test(s));
  await p.evaluate(a=>a.forEach(s=>{ if(tr(s)==null) __i18nMiss.add(s); }),lits);
  const steps=['renderHome()','openSetup()','closeSheet();openCamp(0)','openCamp(1)','openCamp(2)','S.xp=0;renderHome();S.xp=9000;renderHome();S.xp=900','openLevel(LEVEL_BY.nu5)','closeSheet();for(const L of LEVELS){openLevel(L);closeSheet()}','goHome();openDaily()','closeSheet();openRecords()','openProgress("levels")','openProgress("ach")',
    ...['cannon','army','wall','room','trail','fx','track'].map(k=>`styleTab="${k}";openStyle()`),'openSettings()','S.ctl.layout="donly";renderSettings()','S.ctl.layout="slider";renderSettings()','S.ctl.layout="dpad";renderSettings()','openHowto()','closeSheet();openNews()','closeSheet();openBackup()','closeSheet();openLang()'];
  for(const s of steps){ await p.evaluate(s); await p.waitForTimeout(80); }
  const run=async(o,okk)=>{ await p.evaluate(`closeSheet();goHome();S.run=null;startGame(${o})`); await p.waitForTimeout(150); await p.evaluate('pauseGame()'); await p.waitForTimeout(80); await p.evaluate(`sheetClose=null;closeSheet();G.state="play";finish(G.st,${okk});G.state="end";finishGame()`); await p.waitForTimeout(80); };
  await run('{mode:"campaign",lid:"nu1"}',true); await run('{mode:"campaign",lid:"nu1"}',false); await run('{mode:"campaign",lid:"nu15"}',true); await run('{mode:"daily",date:todayStr()}',true); await p.evaluate('goHome();renderHome();openDaily()'); await p.waitForTimeout(80); await run('{mode:"practice",date:todayStr()}',false); await run('{mode:"classic"}',false); await run('{mode:"classic"}',false);
  await p.evaluate('goHome();startGame({mode:"classic"});G.st.stage.n=9;pauseGame();$("#pQuit").click();renderHome();openSetup();$("#goClassic").click()'); await p.waitForTimeout(100);
  const miss=await p.evaluate(()=>[...__i18nMiss].filter(t=>/[A-Za-z]{2}/.test(t)&&!/^(SELECT|START|\+?\d+ XP|\d+ \/ \d+ XP)$/.test(t)));
  console.log(miss.length+' missing in '+lang); console.log(miss.join('\n')); await b.close(); srv.close(); })();
