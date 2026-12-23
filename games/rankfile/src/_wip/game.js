// ===================== GAME =====================
// G: {mode:'classic'|'campaign'|'daily'|'practice', lid, date, st (engine state), state:'count'|'play'|'pause'|'end', fx}
let G=null; const PEND=[];
const ctlCfg=()=>({fire:S.ctl.layout==='donly'?'on':'hold'});
const cfgFor=o=>o.mode==='classic'?classicCfg(S.setup.diff,S.setup.mods,ctlCfg()):o.mode==='campaign'?levelCfg(LEVEL_BY[o.lid],ctlCfg()):dailyCfg(o.date,ctlCfg());
function startGame(o){ const st=newRun(o.cfg||cfgFor(o)); st.app={ms:0}; const first=st.ev; G={mode:o.mode,lid:o.lid,date:o.date,st,state:'count',fx:newFx()}; if(o.mode==='daily'||o.mode==='practice') dailyFor(S,o.date); enterGame(); handleEvents(first); }
function resumeRun(run){ const st=run.st; Object.assign(st.cfg,ctlCfg()); st.ev=[]; Object.assign(st.in,{left:0,right:0,fire:0,mx:0,fireP:0,repP:0,loadP:0}); if(!st.app) st.app={ms:0};
  G={mode:run.mode,lid:run.lid,date:run.date,st,state:'count',fx:newFx()}; enterGame(); }
function saveRun(){ if(!G||G.state==='end') return; const o={mode:G.mode,lid:G.lid,date:G.date,st:snapshot(G.st)};
  if(G.mode==='daily') dailyFor(S,G.date).run=o; else if(G.mode==='practice') dailyFor(S,G.date).practice=o; else S.run=o; persist(); }
function clearSaved(){ if(!G) return; if(G.mode==='daily') dailyFor(S,G.date).run=null; else if(G.mode==='practice') dailyFor(S,G.date).practice=null; else S.run=null; }
function enterGame(){ sheetClose=null; closeSheet(); applyLook(); show('game'); resize(); releaseAll(); countdown(); if(P.music) Music.start(); }
function countdown(){ G.state='count'; let n=3; const el=$('#cd'); el.textContent='3'; sfx('tick'); clearInterval(G.cdI);
  const g=G, id=setInterval(()=>{ if(G!==g||g.state!=='count'){ clearInterval(id); return; } n--; if(n>0){ el.textContent=n; sfx('tick'); } else { clearInterval(id); el.textContent=''; sfx('go'); g.state='play'; g.last=performance.now(); g.acc=0; } },600); G.cdI=id; }
function releaseAll(){ $$('#zone .down').forEach(b=>b.classList.remove('down')); PTR.clear(); DP.clear(); SLD.id=null; FIRE.clear(); knob(null); PEND.length=0;
  if(G&&G.st) for(const k of ['left','right','fire']) PEND.push(['r',k]); }
function modeLabel(){ const st=G.st; if(G.mode==='campaign') return levelName(LEVEL_BY[G.lid]);
  if(G.mode==='classic') return parts(setupParts(st.cfg.diff,st.cfg.mods||defMods())); return parts([G.mode==='daily'?'Daily Muster':'Daily practice',musterLabel(st.cfg.muster)]); }
function pauseGame(){ if(!G||G.state==='end'||G.state==='pause') return; clearInterval(G.cdI); $('#cd').textContent=''; G.state='pause'; releaseAll(); saveRun(); const st=G.st, m=G.mode;
  openSheet(`<h2>Paused</h2><div class="sub">${modeLabel()}</div>
   ${kv([[fmtNum(st.score),'Score'],[st.lives,'Lives'],[m==='classic'?st.stage.n:`${st.stage.n}/${stageCount(st)}`,'Battalion']])}
   <button class="primary" id="pRes">Resume</button>
   <div class="btns">${m==='daily'?'<button class="ghost" id="pEnd">End attempt</button>':'<button class="ghost" id="pRe">Restart</button>'}<button class="ghost" id="pCtl">Controls</button><button class="ghost" id="pQuit">Save &amp; quit</button></div>`,()=>{ if(G&&G.state==='pause') resumeGame(true); });
  $('#pRes').onclick=()=>resumeGame(); $('#pQuit').onclick=()=>{ saveRun(); G.state='end'; G=null; sheetClose=null; goHome(); };
  $('#pCtl').onclick=()=>{ sheetClose=null; closeSheet(); openSettings(); };
  if($('#pEnd')) $('#pEnd').onclick=()=>{ $('#pEnd').textContent=T('Tap again to end'); $('#pEnd').onclick=()=>{ sheetClose=null; closeSheet(); finish(G.st,false); G.state='end'; finishGame(); }; };
  if($('#pRe')) $('#pRe').onclick=()=>{ const o={mode:G.mode,lid:G.lid,date:G.date}; if(m==='classic'){ o.cfg=Object.assign({},st.cfg,{seed:randSeed()}); }
    const go=()=>{ G.state='end'; clearSaved(); persist(); sheetClose=null; closeSheet(); startGame(o); };
    if(m==='classic'&&st.stage.n>5){ $('#pRe').textContent=T('Tap again to confirm'); $('#pRe').onclick=go; } else go(); }; }
function resumeGame(fromClose){ if(!G||G.state!=='pause') return; G.state='count'; if(!fromClose){ sheetClose=null; closeSheet(); } if(cur!=='game'){ Object.assign(G.st.cfg,ctlCfg()); show('game'); applyLook(); resize(); } countdown(); }
document.addEventListener('visibilitychange',()=>{ if(document.hidden){ if(G&&(G.state==='play'||G.state==='count')) pauseGame(); else if(G&&G.state!=='end') saveRun(); persist(); writeSummary();
  if(AU.ctx) AU.ctx.suspend().catch(()=>{}); } else if(AU.ctx) AU.ctx.resume().catch(()=>{}); });
addEventListener('pagehide',()=>{ if(G&&G.state!=='end') saveRun(); persist(); writeSummary(); });
addEventListener('pageshow',()=>{ refreshShared(); applyLook(); if(cur==='home') renderHome(); });

// ---------- input: the control zone (multi-touch: each pointer tracks its own control) ----------
function send(...e){ if(G&&(G.state==='play'||G.state==='count')) PEND.push(e); }
function btnPress(b){ buzz(8); if(b==='A') send('p','fire'); else if(b==='B') send('p','repair'); else if(b==='select') send('p','load');
  else if(b==='start'){ if(G&&(G.state==='play'||G.state==='count')) pauseGame(); else if(G&&G.state==='pause') resumeGame(); } }
const PTR=new Map(), DP=new Map(); const zone=$('#zone');
const btnAt=(x,y)=>{ const el=document.elementFromPoint(x,y); const b=el&&el.closest&&el.closest('#zone [data-b]'); return b&&b.offsetParent!==null&&getComputedStyle(b).visibility!=='hidden'?b:null; };
// the D-pad only needs left and right, so each half of it counts; in D-pad only, the bottom arm repairs
function dpadDir(x,y){ const r=$('#dpad').getBoundingClientRect(), dx=(x-r.left-r.width/2)/(r.width/2), dy=(y-r.top-r.height/2)/(r.height/2);
  if(S.ctl.layout==='donly'&&dy>.3&&dy>Math.abs(dx)) return 'repair'; return Math.abs(dx)<.1?null:dx<0?'left':'right'; }
function setDir(id,d){ const was=DP.get(id)||null; if(was!==d){ if(was&&was!=='repair') send('r',was); if(d){ send('p',d); buzz(6); } } DP.set(id,d); const all=new Set(DP.values()); $$('#dpad [data-d]').forEach(e=>e.classList.toggle('down',all.has(e.dataset.d))); }
const inDpad=(x,y)=>{ const r=$('#dpad').getBoundingClientRect(), m=22; return x>=r.left-m&&x<=r.right+m&&y>=r.top-m&&y<=r.bottom+m&&$('#dpad').offsetParent!==null; };
const capture=e=>{ try{ zone.setPointerCapture(e.pointerId); }catch(_){} };
zone.addEventListener('pointerdown',e=>{ e.preventDefault();
  if(S.ctl.layout==='slider'&&!e.target.closest('.pills')){ slideDown(e); return; }
  if(inDpad(e.clientX,e.clientY)){ setDir(e.pointerId,dpadDir(e.clientX,e.clientY)); capture(e); return; }
  const b=btnAt(e.clientX,e.clientY); if(!b) return; PTR.set(e.pointerId,b); b.classList.add('down'); btnPress(b.dataset.b); capture(e); });
zone.addEventListener('pointermove',e=>{ if(SLD.id===e.pointerId||FIRE.has(e.pointerId)){ slideMove(e); return; } if(DP.has(e.pointerId)) setDir(e.pointerId,dpadDir(e.clientX,e.clientY)); });
const ptrUp=e=>{ if(SLD.id===e.pointerId||FIRE.has(e.pointerId)){ slideUp(e); return; } if(DP.has(e.pointerId)){ setDir(e.pointerId,null); DP.delete(e.pointerId); return; }
  const b=PTR.get(e.pointerId); if(!b) return; PTR.delete(e.pointerId); b.classList.remove('down'); if(b.dataset.b==='A') send('r','fire'); };
zone.addEventListener('pointerup',ptrUp); zone.addEventListener('pointercancel',ptrUp); zone.addEventListener('lostpointercapture',ptrUp);
['contextmenu','dblclick','gesturestart'].forEach(ev=>document.getElementById('game').addEventListener(ev,e=>e.preventDefault()));
// ---------- slider: one side moves the cannon with your thumb, the other fires (flick down repairs) ----------
const SLD={id:null,x:0}, FIRE=new Map(), SLIDE_GAIN=1.7;
function knob(x){ const k=$('#knob'); if(x==null){ k.style.display='none'; return; } const r=$('#steerPad').getBoundingClientRect(); k.style.display='block'; k.style.left=clamp(x-r.left,22,r.width-22)+'px'; k.style.top='50%'; }
function slideDown(e){ const r=$('#stickpad').getBoundingClientRect(), left=e.clientX<r.left+r.width/2, fire=e.target.closest('#firePad')||(!e.target.closest('#steerPad')&&left===!!P.lefty); capture(e);
  if(fire){ FIRE.set(e.pointerId,e.clientY); $('#firePad').classList.add('down'); send('p','fire'); buzz(6); return; }
  if(SLD.id!==null) return; SLD.id=e.pointerId; SLD.x=e.clientX; knob(e.clientX); }
function slideMove(e){ if(FIRE.has(e.pointerId)){ const y=FIRE.get(e.pointerId); if(y!==null&&e.clientY-y>34){ FIRE.set(e.pointerId,null); send('p','repair'); buzz(12); } return; }
  const dx=e.clientX-SLD.x; SLD.x=e.clientX; knob(e.clientX); if(dx) send('mv',Math.round(dx*SLIDE_GAIN/(LY&&LY.s?LY.s:.55)*10)/10); }
function slideUp(e){ if(FIRE.has(e.pointerId)){ FIRE.delete(e.pointerId); if(!FIRE.size){ $('#firePad').classList.remove('down'); send('r','fire'); } return; } SLD.id=null; knob(null); }
// ---------- keyboard ----------
const KEYS={ArrowLeft:'left',ArrowRight:'right',a:'left',A:'left',d:'right',D:'right',' ':'fire',Shift:'repair',x:'repair',X:'repair',c:'load',C:'load'};
addEventListener('keydown',e=>{ if(cur!=='game'||!G){ if(e.key==='Escape'&&(sheetOn||cur!=='home')){ e.preventDefault(); back(); } return; }
  if(e.key==='p'||e.key==='P'||e.key==='Escape'){ e.preventDefault(); if(G.state==='pause') resumeGame(); else pauseGame(); return; }
  const k=KEYS[e.key]; if(!k||G.state==='pause') return; e.preventDefault(); if(!e.repeat) send('p',k); });
addEventListener('keyup',e=>{ const k=KEYS[e.key]; if(k&&G&&(k==='left'||k==='right'||k==='fire')) send('r',k); });

// ---------- loop: fixed 60 Hz logic ticks, at most 4 catch-up ticks per frame ----------
const TICK=1000/60;
function frame(now){ requestAnimationFrame(frame); if(cur!=='game'||!G) return;
  if(G.state==='play'){ G.acc+=Math.min(250,now-(G.last||now)); G.last=now; let n=0;
    while(G.acc>=TICK&&n<4){ step(G.st,PEND.splice(0)); handleEvents(G.st.ev); G.acc-=TICK; n++;
      if(G.st.phase!=='play'){ G.state='end'; setTimeout(finishGame,G.st.phase==='over'?700:300); break; } }
    if(n===4) G.acc=0; }
  else if(G.state==='count'&&PEND.length) applyInputs(G.st,PEND.splice(0)); // keep held keys without advancing
  draw(now); }
requestAnimationFrame(frame);

// ---------- events → sound, haptics, effects ----------
const pop=(x,y,t,col,life)=>G.fx.pops.push({x,y,t,col,life:life||1});
const banner=(t,sub,life,warn)=>{ G.fx.banner={t,sub,life:life||1.6,warn}; };
function handleEvents(ev){ const st=G.st, fx=G.fx, mo=P.motion, th=TH();
  for(const e of ev){ switch(e.e){
    case 'fire': sfx('fire',e.k); fx.recoil=1; if(mo) puffs(e.x,CAN_Y-22,4,'#d8d4e4'); break;
    case 'miss': sfx('miss'); break;
    case 'streakEnd': pop(st.can.x,CAN_Y-34,T('Streak lost'),th.sub,.7); break;
    case 'step': fx.beat++; sfx('step',e.iv); Music.pace(e.iv); break;
    case 'drop': fx.drop=1; break;
    case 'hit': sfx('hit'); springs(e.x,e.y,4); break;
    case 'shield': sfx('clank'); sparks(e.x,e.y+12,8,'#cfe0ff',3); break;
    case 'clank': sfx('clank'); sparks(e.x,e.y,4,'#e8e4d0',2.2); break;
    case 'kill': sfx('kill',e.k); toyBits(e.x,e.y,e.k); if(e.pts) pop(e.x,e.y,'+'+fmtNum(e.pts*st.cfg.mult),st.streak>10?'#ffd66b':th.hud,.7); buzz(5); break;
    case 'bang': sfx('bang'); fx.rings.push({x:e.x,y:e.y,r:8,max:78,life:1,col:'#ffb45a'}); sparks(e.x,e.y,22,'#ff9a3d',5); if(mo) fx.shake=Math.max(fx.shake,.5); buzz(25); break;
    case 'burst': sfx('bang'); fx.rings.push({x:e.x,y:e.y,r:8,max:MORTAR_R,life:1,col:'#ffe0a0'}); sparks(e.x,e.y,18,'#ffd66b',4); break;
    case 'sweep': fx.sweeps.push({x:e.x,y:e.y,life:1}); break;
    case 'damp': sfx('damp'); fx.rings.push({x:e.x,y:e.y,r:10,max:240,life:1,col:'#8fd8ff'}); break;
    case 'line': { sfx(e.t,e.m); buzz([12,20,18]); const file=e.t==='file', b=!!st.boss||st.stage.t==='p', q=st.sq[e.s]; if(q&&!b) fx.lines.push({t:e.t,x:q.x+e.i*DX,y:q.y+e.i*DY,s:e.s,life:1}); pop(clamp(e.x,90,FW-90),e.y-22,`${T(b?'Whole line':file?'File cleared':'Rank cleared')} +${fmtNum(e.pts)}${e.m>1?' ×'+e.m:''}`,'#ffd66b',1.5); if(!b) fx.bonus={t:T(file?'Quick hands':'Broken step'),life:1.4}; break; }
    case 'gift': sfx('gift'); fx.slot=1; pop(clamp(e.x,70,FW-70),e.y+22,T(SHELL_NAMES[e.k]),'#9df0c0',1.2); break;
    case 'load': sfx('load'); break;
    case 'no': sfx('no'); pop(st.can.x,CAN_Y-34,T(e.why==='full'?'That wall is whole':'No scrap'),th.sub,.9); break;
    case 'repair': sfx('repair'); break; case 'repaired': sfx('repaired'); break;
    case 'wall': sfx('wall'); wallBits(e.x,e.y,5); break;
    case 'crush': sfx('wall'); wallBits(e.x,e.y+8,9); break;
    case 'eshot': sfx('eshot'); break;
    case 'shotDown': sfx('shotDown'); sparks(e.x,e.y,7,'#ffe7b0',2.6); break;
    case 'wound': sfx('wound'); fx.links.push({x:e.x,y:e.y,x2:e.x2,y2:e.y2,life:1}); break;
    case 'trainIn': sfx('train'); break;
    case 'train': sfx('trainHit'); sparks(e.x,e.y,18,'#ffd66b',4); pop(clamp(e.x,110,FW-110),e.y+34,`${T(e.eng?'Engine':'Supply Train')} +${fmtNum(e.pts)}`,'#ffd66b',1.3); buzz(20); break;
    case 'life': sfx('life'); banner(T('Extra life!'),'',1.4); break;
    case 'boom': sfx('boom'); Music.duck(); buzz([40,60,80]); sparks(e.x,e.y,34,'#ffb45a',5); toyBits(e.x,e.y,'S'); if(mo) fx.shake=1; fx.rings.push({x:e.x,y:e.y,r:10,max:120,life:1,col:'#ffd0a0'});
      if(e.why==='line') banner(T('They reached your shelf!'),T(st.lives>0?'Pushed back to the top':''),1.6,1); else if(e.why==='ammo') banner(T('Out of shells'),T(st.lives>0?'Try another order':''),1.6,1);
      { const c=$('#console'); c.classList.add('pulse'); setTimeout(()=>c.classList.remove('pulse'),450); } break;
    case 'pushed': fx.sq={}; break;
    case 'stage': fx.sq={}; fx.parts=[]; Music.pace(null); if(e.t==='b'){ sfx('bossIn'); banner(T(BOSS_DEFS[e.boss].name),'',2.4,1); }
      else { sfx('stage'); banner(e.t==='p'?T('Parade'):e.t==='d'?T('Drill puzzle'):TF('Battalion {0}',e.n),e.t==='p'?T('They don\'t fire. Clear whole lines!'):e.t==='d'?TF('{0} shells, no enemy fire',st.ammo):'',1.9); } break;
    case 'clear': { sfx(e.perfect?'perfect':'clear'); let sub=e.t==='n'?`${T('Files')} ${e.files} · ${T('Ranks')} ${e.ranks}${e.bonus?`  +${fmtNum(e.bonus)}`:''}`:e.perfect?'+'+fmtNum(e.bonus):'';
      if(st.cfg.mode==='classic'){ const ms=milestoneAt(e.n); if(ms){ const got=Math.min(ms,200-(st.app.ms||0)); if(got>0){ st.app.ms=(st.app.ms||0)+got; const up=addXP(S,got); persist(); sub+=`${sub?' · ':''}+${got} XP`; if(up.after>up.before){ sfx('life'); toast(TF('Level {0}!',up.after)); } } } }
      banner(e.perfect?T('Perfect Parade!'):e.t==='p'?T('Parade over'):e.t==='b'?T('Boss defeated!'):T('Battalion cleared'),sub,2); break; }
    case 'jaw': sfx('jaw'); break;
    case 'aim': sfx('aim'); break;
    case 'strike': sfx('strike'); break;
    case 'pend': sfx('hit'); sparks(e.x,e.y,8,'#ffd66b',3); break;
    case 'opened': sfx('damp'); banner(T('The clock has stopped!'),T('Hit the spring inside'),1.3); break;
    case 'rewound': sfx('wound'); break;
    case 'bossHit': sfx('bossHit'); sparks(e.x,e.y+20,16,'#ffd66b',4); if(mo) fx.shake=Math.max(fx.shake,.35); buzz(15); break;
    case 'phase': sfx('phase'); if(mo) fx.shake=Math.max(fx.shake,.8); fx.rings.push({x:e.x,y:e.y,r:30,max:300,life:1,col:'#fff'}); banner(TF('Phase {0}',e.n+1),'',1.2); break;
    case 'bossDown': sfx('bossDown'); Music.duck(); for(let i=0;i<10;i++) toyBits(e.x+(Math.random()-.5)*150,e.y+(Math.random()-.5)*120,'SDNHJKWO'[i%8]); sparks(e.x,e.y,60,'#ffd66b',6); fx.rings.push({x:e.x,y:e.y,r:20,max:420,life:1,col:'#fff'}); if(mo) fx.shake=1.2; buzz([40,60,80,100]); break;
    case 'over': sfx('over'); break; } } }
