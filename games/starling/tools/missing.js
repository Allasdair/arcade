// node tools/missing.js [lang]: visit every screen and sheet in a language and list the English text with no translation
const {chromium}=require('playwright'); const path=require('path');
(async()=>{ const lang=process.argv[2]||'de', b=await chromium.launch(), p=await b.newPage({viewport:{width:390,height:844},hasTouch:true,isMobile:true});
  await p.addInitScript(o=>{ window.__i18nMiss=new Set(); if(window.name==='seeded') return; window.name='seeded'; localStorage.setItem('starling.v1',JSON.stringify(o)); },{lang,seenVer:'0.1.0',howto:true,xp:900});
  await p.goto('file://'+path.join(__dirname,'..','dist','standalone.html')); await p.waitForTimeout(300);
  const steps=['renderHome()','openSetup()','closeSheet();openCamp(0)','openLevel(LEVEL_BY.ne5)','closeSheet();openLevel(LEVEL_BY.ne7)','closeSheet();openLevel(LEVEL_BY.pl4)','closeSheet();openCamp(1)','closeSheet();openCamp(-1)','closeSheet();goHome();openDaily()',
    'closeSheet();openRecords()','openProgress("levels")','openProgress("ach")','openStyle()','styleTab="enemy";renderStyle()','styleTab="theme";renderStyle()','styleTab="trail";renderStyle()','styleTab="bullet";renderStyle()','styleTab="sound";renderStyle()','styleTab="fx";renderStyle()',
    'openSettings()','S.ctl.layout="donly";renderSettings()','S.ctl.layout="stick";renderSettings()','S.ctl.layout="dpad";S.ctl.autofire="hold";renderSettings()','S.ctl.autofire="tap";renderSettings()','openHowto()','closeSheet();openNews()','closeSheet();openBackup()','closeSheet();openLang()',
    'closeSheet();goHome();startGame({mode:"campaign",lid:"pl1"})'];
  for(const s of steps){ await p.evaluate(s); await p.waitForTimeout(120); }
  await p.waitForTimeout(2200); await p.evaluate('pauseGame()'); await p.waitForTimeout(150);
  await p.evaluate('closeSheet();G.state="play";finish(G.st,true);G.state="end";finishGame()'); await p.waitForTimeout(300);
  await p.evaluate('closeSheet();goHome();startGame({mode:"daily",date:todayStr()})'); await p.waitForTimeout(2200); await p.evaluate('pauseGame()'); await p.waitForTimeout(150);
  await p.evaluate('closeSheet();G.state="play";finish(G.st,false);G.state="end";finishGame()'); await p.waitForTimeout(300);
  await p.evaluate('closeSheet();goHome();startGame({mode:"classic"})'); await p.waitForTimeout(2200); await p.evaluate('closeSheet();G.state="play";finish(G.st,false);G.state="end";finishGame()'); await p.waitForTimeout(300);
  const miss=await p.evaluate(()=>[...window.__i18nMiss].filter(t=>!/^[\d\s.,:/×·—★☆+%-]+$/.test(t)));
  console.log(JSON.stringify(miss,null,0)); await b.close(); })();
