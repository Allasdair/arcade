// ===================== HOME =====================
const ICONS={classic:'<svg class="i" viewBox="0 0 24 24"><path d="M9 20h6M12 20v-4M8 16h8l-1-6H9zM10 10V4h4v6"/></svg>',
 camp:'<svg class="i" viewBox="0 0 24 24"><path d="M3 20h18M4 20V9l4 3 4-7 4 7 4-3v11"/></svg>',
 daily:'<svg class="i" viewBox="0 0 24 24"><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/></svg>',
 rec:'<svg class="i" viewBox="0 0 24 24"><path d="M8 21h8M12 17v4M7 4h10v5a5 5 0 01-10 0zM17 5h3v2a3 3 0 01-3 3M7 5H4v2a3 3 0 003 3"/></svg>',
 ach:'<svg class="i" viewBox="0 0 24 24"><circle cx="12" cy="9" r="6"/><path d="M8.5 14L7 22l5-3 5 3-1.5-8"/></svg>',
 help:'<svg class="i" viewBox="0 0 24 24"><circle cx="12" cy="12" r="10"/><path d="M9.1 9a3 3 0 015.8 1c0 2-3 3-3 3M12 17h.01"/></svg>',
 play:'<svg class="i" viewBox="0 0 24 24"><path d="M7 4l13 8-13 8z"/></svg>'};
const MOD_SHORT={lives:{1:'1 life'},walls:{2:'Two walls',0:'No walls'},repair:{off:'No repairs'},march:{double:'Double time'},special:{off:'No special shells'},dark:{on:'Lights out'},free:{on:'Free fire'}};
// labels made of parts are translated part by part; each part sits in its own span
const parts=a=>a.filter(Boolean).map(x=>`<span>${esc(x)}</span>`).join(' · ');
const setupParts=(diff,m)=>[DIFFS[diff].name,...MOD_IDS.filter(k=>m[k]!==MODS[k].def).map(k=>MOD_SHORT[k][m[k]])];
const levelName=L=>`<span>${CAMPAIGNS[L.ci].name}</span> ${L.n} · <span data-raw>${esc(L.name)}</span>`;
function runLabel(run){ return run.mode==='campaign'?levelName(LEVEL_BY[run.lid]):`${parts(setupParts(run.st.cfg.diff,run.st.cfg.mods||defMods()))} · <span>${TF('Battalion {0}',run.st.stage.n)}</span>`; }
function renderHome(){ const today=todayStr(), l=levelOf(S.xp), nx=xpNext(S), base=LV[l-1], pct=nx?Math.round((S.xp-base)/(nx-base)*100):100;
  const nl=nextLevel(S), run=S.run, r=recOf(S,S.setup.diff), m=dailyMuster(today), dd=dailyFor(S,today), best=Math.max(r.stage,r.stageMod), nxt=l<MAXL?rewardsAt(l+1).map(x=>x.replace(/ \(.*/,''))[0]:'';
  let h=`<button class="card lvl" id="hLevel"><div class="badge">${l}</div><div class="grow"><div class="t">Level ${l}</div><div class="bar"><i style="width:${pct}%"></i></div><div class="s"><span>${nx?`${S.xp} / ${nx} XP`:`${S.xp} XP · max level`}</span>${nxt?` · <span>Next:</span> <span data-raw>${esc(nxt)}</span>`:''}</div></div></button>`;
  if(run) h+=`<button class="card" id="hCont"><div class="ico">${ICONS.play}</div><div class="grow"><div class="t">Continue</div><div class="s">${runLabel(run)} · ${fmtNum(run.st.score)}</div></div></button>`;
  h+=`<div class="label">Play</div>
   <button class="card" id="hClassic"><div class="ico">${ICONS.classic}</div><div class="grow"><div class="t">Classic</div><div class="s">${parts(setupParts(S.setup.diff,S.setup.mods))}</div></div><div class="r"><b>${best||'—'}</b><span>Best battalion</span></div></button>
   <button class="card" id="hCamp"><div class="ico">${ICONS.camp}</div><div class="grow"><div class="t">Campaign</div><div class="s">${nl?`<span>Next:</span> ${levelName(nl)}`:'All levels at 3 stars'}</div></div><div class="r"><b>${totalStars(S)}/${LEVELS.length*3}</b><span>Stars</span></div></button>
   <button class="card" id="hDaily"><div class="ico">${ICONS.daily}</div><div class="grow"><div class="t">Daily Muster</div><div class="s">${parts([WDN[m.wd],musterLabel(m)])}</div></div><div class="r">${dd.scored?`${starsHtml(dd.stars)}<span>${dd.cleared?'Done':'Used'}</span>`:`<b>${streakNow(S,today)}</b><span>Streak</span>`}</div></button>
   <div class="row3"><button class="card" id="hRec"><div class="ico">${ICONS.rec}</div><div class="t">Records</div></button>
   <button class="card" id="hAch"><div class="ico">${ICONS.ach}</div><div class="t">Achievements</div><div class="s">${Object.keys(S.ach).length}/${ACH.length}</div></button>
   <button class="card" id="hHelp"><div class="ico">${ICONS.help}</div><div class="t">How to play</div></button></div>`;
  $('#homeBody').innerHTML=h; $('#arcadeBtn').hidden=!ARCADE;
  $('#hLevel').onclick=()=>openProgress('levels'); $('#hClassic').onclick=openSetup; $('#hCamp').onclick=()=>openCamp(); $('#hDaily').onclick=openDaily;
  $('#hRec').onclick=openRecords; $('#hAch').onclick=()=>openProgress('ach'); $('#hHelp').onclick=openHowto;
  if($('#hCont')) $('#hCont').onclick=()=>resumeRun(S.run); }
$('#arcadeBtn').onclick=()=>leaveTo(ARCADE_HOME);
$('#styleBtn').onclick=openStyle; $('#settingsBtn').onclick=openSettings;

// ===================== CLASSIC SETUP =====================
function segHtml(key,opts,val){ return `<div class="seg" data-seg="${key}">${opts.map(([v,n])=>`<button data-v="${v}" class="${String(v)===String(val)?'on':''}">${n}</button>`).join('')}</div>`; }
const kv=(rows,cols)=>`<div class="kv" style="grid-template-columns:repeat(${cols||rows.length},1fr)">${rows.map(([v,n])=>`<div><b>${v}</b><span>${n}</span></div>`).join('')}</div>`;
function openSetup(){ const c=S.setup;
  const draw=()=>{ const top=sheetOn?$('#sheet').scrollTop:0, m=c.mods, mult=DIFFS[c.diff].mult*modMult(m), plain=isPlain(m), r=recOf(S,c.diff);
    openSheet(`<h2>Classic</h2><div class="sub">Battalion after battalion until your lives run out. Every 5th is a Parade and every 10th a boss.</div>
    <div class="opt"><div class="h">Difficulty</div>${segHtml('diff',DIFF_IDS.map(d=>[d,DIFFS[d].name]),c.diff)}</div>
    <div class="label" style="margin-top:14px">Modifiers</div><div class="mods">${MOD_IDS.map(k=>`<div class="opt"><div class="h">${MODS[k].name}</div>${segHtml(k,MODS[k].opts.map(o=>[o[0],o[1]]),m[k])}</div>`).join('')}</div>
    ${kv([['×'+mult.toFixed(2),'Score'],[(plain?r.best:r.bestMod)?fmtNum(plain?r.best:r.bestMod):'—','Best'],[(plain?r.stage:r.stageMod)||'—','Best battalion']])}
    ${plain?'':'<div class="sub" style="font-size:12.5px;text-align:center;margin:-4px 0 4px">Modified runs keep their own records.</div>'}
    <div class="btns"><button class="ghost" id="setDef">Defaults</button><button class="ghost" data-close>Close</button><button class="primary" id="goClassic">Play</button></div>`); $('#sheet').scrollTop=top;
    $$('#sheet [data-seg]').forEach(g=>g.querySelectorAll('button').forEach(b=>b.onclick=()=>{ const k=g.dataset.seg, v=b.dataset.v; if(k==='diff') c.diff=v; else c.mods[k]=v; persist(); draw(); }));
    $('#setDef').onclick=()=>{ c.mods=defMods(); persist(); draw(); };
    $('#goClassic').onclick=()=>{ closeSheet(); confirmReplace(()=>startGame({mode:'classic'})); }; };
  draw(); }
function confirmReplace(go){ if(!S.run) return go(); const deep=S.run.mode==='classic'&&S.run.st.stage.n>5;
  openSheet(`<h2>Start a new game?</h2><div class="sub">${deep?TF('Your Classic run (battalion {0}) will be lost.',S.run.st.stage.n):'Your saved game in progress will be lost.'}</div><div class="btns"><button class="ghost" data-close>Keep it</button><button class="primary" id="rep">Start new</button></div>`);
  let armed=!deep; $('#rep').onclick=()=>{ if(!armed){ armed=true; $('#rep').textContent=T('Tap again to confirm'); return; } S.run=null; persist(); closeSheet(); go(); }; }

// ===================== CAMPAIGN =====================
const ciStars=ci=>LEVELS.filter(L=>L.ci===ci).reduce((a,L)=>a+campStars(S,L.id),0);
function openCamp(ci){ if(ci!=null) S.campTab=ci; else { const nl=nextLevel(S); S.campTab=nl?nl.ci:0; } renderCamp(); show('camp'); }
function renderCamp(){ const ci=S.campTab||0, C=CAMPAIGNS[ci], open=campUnlocked(S,ci);
  let h=`<div class="top">${backBtn}<h2>Campaign</h2><div class="stars">★ ${totalStars(S)}/${LEVELS.length*3}</div></div>
  <div class="tabs">${CAMPAIGNS.map((c,i)=>`<button data-ct="${i}" class="${i===ci?'on':''}">${c.name}</button>`).join('')}</div>
  <div class="sub" style="color:var(--sub);font-size:13.5px;margin:0 4px 12px"><span>${C.sub}</span> · <span>${open?TF('{0}/{1} stars. Clear a level to open the next.',ciStars(ci),45):TF('Finish {0} to open this campaign.',T(CAMPAIGNS[ci-1].name))}</span></div>`;
  for(const L of LEVELS.filter(l=>l.ci===ci)){ const ok=unlocked(S,L.id);
    h+=`<button class="card lvcard${L.boss?' boss':''}${ok?'':' dim'}" data-lv="${L.id}"><div class="num">${ok?L.n:'🔒'}</div><div class="grow"><div class="t" data-raw>${esc(L.name)}</div><div class="s">${parts(levelLabel(L).split(' · '))}</div></div><div class="r">${starsHtml(campStars(S,L.id))}</div></button>`; }
  $('#campBody').innerHTML=h; $$('#campBody [data-ct]').forEach(b=>b.onclick=()=>{ S.campTab=+b.dataset.ct; persist(); renderCamp(); });
  $$('#campBody [data-lv]').forEach(b=>b.onclick=()=>{ const L=LEVEL_BY[b.dataset.lv]; if(!unlocked(S,L.id)){ toast(!campUnlocked(S,L.ci)?TF('Finish {0} to open this campaign.',T(CAMPAIGNS[L.ci-1].name)):TF('Clear level {0} first',L.n-1)); return; } openLevel(L); }); }
const goalRows=(texts,got,fresh)=>texts.map((t,i)=>`<div class="goal${got&&got[i]?' got':''}${fresh&&fresh.includes(i)?' new':''}"><span class="st">★</span><span>${esc(t)}</span></div>`).join('');
const levelGoals=L=>[0,1,2].map(i=>TF(...starParts(L,i)));
const musterGoals=m=>[T('Complete the Muster'),T('No life lost'),TF(...thirdParts(dailyThird(m)))];
function openLevel(L){ const c=campOf(S,L.id), ty=levelTypes(L);
  openSheet(`<div class="sub" style="margin:0"><span>${CAMPAIGNS[L.ci].name}</span> · <span>${TF('Level {0}',L.n)}</span></div><h2 data-raw>${esc(L.name)}</h2><div class="sub">${esc(L.tip)}</div>
   <div class="sub" style="margin-top:-4px">${parts(levelLabel(L).split(' · '))}</div>
   ${ty.length?`<div class="ulist">${ty.map(k=>`<div><canvas width="96" height="84" data-u="${k}"></canvas><span>${TYPES[k].name}</span></div>`).join('')}</div>`:''}
   ${goalRows(levelGoals(L),c.s)}
   ${c.best?`<div class="sub" style="margin:6px 0 0"><span>${TF('Best: {0}',fmtNum(c.best))}</span></div>`:''}
   <div class="btns"><button class="ghost" data-close>Close</button><button class="primary" id="goLv">Play</button></div>`);
  $$('#sheet canvas[data-u]').forEach(x=>{ const g=x.getContext('2d'); g.translate(48,44); g.scale(2.1,2.1); drawUnitArt(g,x.dataset.u,look('army'),{hp:TYPES[x.dataset.u].hp,sh:1,open:1}); });
  $('#goLv').onclick=()=>{ closeSheet(); confirmReplace(()=>startGame({mode:'campaign',lid:L.id})); }; }

// ===================== DAILY MUSTER =====================
function openDaily(){ const date=todayStr(), d=dailyFor(S,date), m=dailyMuster(date), order=[1,2,3,4,5,6,0], last=Object.keys(S.dhist).sort().reverse();
  openSheet(`<h2>Daily Muster</h2><div class="sub"><b>${parts([WDN[m.wd],musterLabel(m)])}</b>${m.mods.length?`<br><span>Modifiers:</span> ${parts(m.mods.map(k=>DAILY_MODS[k]))}`:''}<br><span>${m.t==='drill'?'A set number of shells and no enemy fire: find the order that clears them all.':m.t==='boss'?'Defeat the boss.':'Clear every battalion.'}</span> <span>The same for everyone today. Easier early in the week, harder at the weekend.</span></div>
   ${goalRows(musterGoals(m),d.scored?d.sv:null)}
   ${kv([[streakNow(S,date),'Streak'],[S.dstreak.best,'Longest'],[S.dclears||0,'Completed']])}
   ${d.scored?`<div class="box" style="padding:10px 14px"><div class="srow"><div>${d.cleared?'Muster complete':'Not completed'}<div class="d">${fmtNum(d.score)}</div></div>${starsHtml(d.stars)}</div></div>`:
    `<div class="sub" style="font-size:13px">One scored attempt, saved and resumable. After it, practise as often as you like (practice doesn't score).</div>`}
   <div class="label">Full Week<span>3 stars on each weekday</span></div><div class="week">${order.map(i=>`<div class="${S.dweek[i]?'on':''}">${WD[i]}</div>`).join('')}</div>
   ${last.length?`<div class="label">Last 7 Musters</div><div class="box" style="padding:6px 12px"><table class="tbl">${last.map(k=>{ const r=S.dhist[k]; return `<tr><td>${k}</td><td>${r.ok?fmtNum(r.score):'—'}</td><td>${starsHtml(r.stars)}</td></tr>`; }).join('')}</table></div>`:''}
   <div class="btns">${d.scored?`<button class="ghost" id="dShare">Share</button><button class="primary" id="dPrac">${d.practice?'Resume practice':'Practise'}</button>`:`<button class="ghost" data-close>Close</button><button class="primary" id="dGo">${d.run?'Resume':'Play'}</button>`}</div>`);
  if($('#dGo')) $('#dGo').onclick=()=>{ closeSheet(); if(d.run) resumeRun(d.run); else startGame({mode:'daily',date}); };
  if($('#dPrac')) $('#dPrac').onclick=()=>{ closeSheet(); if(d.practice) resumeRun(d.practice); else startGame({mode:'practice',date}); };
  if($('#dShare')) $('#dShare').onclick=()=>share(shareLine(date,m,d)); }

// ===================== RECORDS =====================
let recDiff='normal';
function openRecords(){ renderRecords(); show('records'); }
function renderRecords(){ const t=S.stats, r=recOf(S,recDiff);
  $('#recBody').innerHTML=`<div class="top">${backBtn}<h2>Records</h2></div><div class="tabs">${DIFF_IDS.map(d=>`<button data-rd="${d}" class="${d===recDiff?'on':''}">${DIFFS[d].name}</button>`).join('')}</div>
  <div class="label">Classic</div><div class="box" style="padding:8px 12px"><table class="tbl"><tr><th></th><th>Best score</th><th>Best battalion</th></tr>
   <tr><td>Standard</td><td>${r.best?fmtNum(r.best):'—'}</td><td>${r.stage||'—'}</td></tr><tr><td>Modified</td><td>${r.bestMod?fmtNum(r.bestMod):'—'}</td><td>${r.stageMod||'—'}</td></tr></table></div>
  <div class="label">Campaign</div>${kv(CAMPAIGNS.map(c=>[ciStars(c.ci)+'/45',c.name]))}
  <div class="label">Daily Muster</div>${kv([[S.dstreak.cur,'Streak'],[S.dstreak.best,'Longest'],[S.dclears||0,'Completed'],[S.d3||0,'3 stars']])}
  <div class="label">Lifetime</div>${kv([[fmtNum(t.games),'Games'],[fmtNum(t.kills),'Toys'],[fmtNum(t.files),'Files'],[fmtNum(t.ranks),'Ranks'],[fmtNum(t.trains),'Trains'],[fmtNum(t.repairs),'Repairs'],[fmtNum(t.bosses),'Bosses'],[fmtTime(t.ticks/3600),'Hours']],4)}`;
  $$('#recBody [data-rd]').forEach(b=>b.onclick=()=>{ recDiff=b.dataset.rd; renderRecords(); }); }

// ===================== PROGRESS: levels and achievements =====================
let progTab='levels';
function openProgress(tab){ progTab=tab||progTab; renderProgress(); show('progress'); }
const rewardHtml=r=>{ const m=/^(.*) \((.*)\)$/.exec(r); return m?`<span data-raw>${esc(m[1])}</span> (<span>${m[2]}</span>)`:esc(r); };
function renderProgress(){ const l=levelOf(S.xp);
  let h=`<div class="top">${backBtn}<h2>Progress</h2></div><div class="tabs"><button data-pt="levels" class="${progTab==='levels'?'on':''}">Levels</button><button data-pt="ach" class="${progTab==='ach'?'on':''}">Achievements</button></div>`;
  if(progTab==='levels'){ h+='<div class="box">'; for(let i=1;i<=MAXL;i++) h+=`<div class="ach${l>=i?' done':''}"><div class="m">${i}</div><div><div class="n"><span>Level ${i}</span>${i>1?` · ${LV[i-1]} XP`:''}</div><div class="d">${i===1?`<span data-raw>${esc(STARTER)}</span>`:rewardsAt(i).map(rewardHtml).join(' · ')}</div></div></div>`; h+='</div>'; }
  else { let g=''; for(const a of ACH){ if(a.g!==g){ if(g) h+='</div>'; g=a.g; h+=`<div class="label">${g}</div><div class="box">`; } const v=achValue(S,a.id);
      h+=`<div class="ach${S.ach[a.id]?' done':''}"><div class="m">${S.ach[a.id]?'★':'☆'}</div><div><div class="n" data-raw>${esc(a.name)}</div><div class="d"><span>${esc(a.desc)}</span>${a.reward?` · <span>Unlocks</span> <span data-raw>${esc(a.reward)}</span>`:''}${!S.ach[a.id]&&a.n?` · ${fmtNum(Math.min(v||0,a.n))}/${fmtNum(a.n)}`:''}</div></div></div>`; } h+='</div>'; }
  $('#progBody').innerHTML=h; $$('#progBody [data-pt]').forEach(b=>b.onclick=()=>{ progTab=b.dataset.pt; renderProgress(); }); }

// ===================== STYLE =====================
// Sweep's layout: a tab per kind, then a grid of cards. Each card draws its item; locked ones are greyed with a lock badge.
const SI={lock:'<svg class="i" viewBox="0 0 24 24"><rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/></svg>',play:'<svg class="i" viewBox="0 0 24 24"><circle cx="12" cy="12" r="10"/><path d="M10 8l6 4-6 4z"/></svg>'};
const COS_DESC={cannon:{brass:'Polished, on spoked wheels',popgun:'A cork on a string',catapult:'A wooden arm and a bucket',kettle:'Always on the boil',crystal:'Cut glass',pixel:'Chunky squares'},
 army:{tin:'Painted tinplate',wooden:'Carved and varnished',paper:'Cut from card',porcelain:'White with blue glaze',neon:'Glowing outlines',pixel:'Chunky squares'},
 wall:{blocks:'Coloured wooden blocks',books:'Old spines in a row',sand:'Bucket and spade',dominoes:'Black with white spots'},
 room:{moonlit:'The shop after closing',nursery:'Stars and a night light',workshop:'Tools and sawdust',attic:'Beams and a round window',snow:'Snow falling outside'},
 trail:{plain:'A short streak',smoke:'Puffs of smoke',sparks:'A shower of sparks',ribbon:'A curling ribbon'},fx:{none:'Just the results',fireworks:'Bursts of colour',confetti:'Paper everywhere'},
 track:{clockwork:'A music box that marches',midnight:'Low drums and brass',daylight:'Sweep\'s bright original'}};
const STABS=[['cannon','Cannons'],['army','Army'],['wall','Walls'],['room','Rooms'],['trail','Trails'],['fx','Effects'],['track','Music']]; let styleTab='cannon';
const lockHtml=it=>{ if(it.lvl) return `<span>${TF('Reach level {0}',it.lvl)}</span>`; const a=ACH.find(a=>a.id===it.req); return `<span>Unlock:</span> <span>${esc(a.desc)}</span>`; };
const lockText=it=>it.lvl?TF('Reach level {0}',it.lvl):T('Unlock:')+' '+T(ACH.find(a=>a.id===it.req).desc);
function openStyle(){ renderStyle(); show('style'); }
function renderStyle(){ const all=COS_KINDS.flatMap(([k])=>COS[k]), k=styleTab, items=COS[k]; $('#sCount').textContent=`${all.filter(it=>owned(S,it)).length}/${all.length}`;
  $('#styleTabs').innerHTML=STABS.map(([k,n])=>`<button data-tab="${k}" class="${k===styleTab?'on':''}">${n}</button>`).join('');
  $$('#styleTabs [data-tab]').forEach(b=>b.onclick=()=>{ styleTab=b.dataset.tab; renderStyle(); });
  $('#styleBody').innerHTML=`<div class="tgrid">${items.map((it,i)=>{ const u=owned(S,it), sel=look(k)===it.id;
    return `<button class="tcard${sel?' sel':''}${u?'':' locked'}" data-i="${i}">${k==='track'?`<div class="big">${SI.play}</div>`:'<canvas></canvas>'}${u?'':`<div class="lock">${SI.lock}</div>`}
      <div class="n" data-raw>${esc(it.name)}</div><div class="q">${u?(sel?'In use':COS_DESC[k][it.id]):lockHtml(it)}</div></button>`; }).join('')}</div>`;
  if(k!=='track') requestAnimationFrame(drawStyleCards);
  $$('#styleBody .tcard').forEach(el=>el.onclick=()=>{ const it=items[+el.dataset.i];
    if(k==='fx'&&it.id!=='none'){ if(!P.motion) toast(T('Turn on Animations to see effects')); else playFx(it.id); }
    if(!owned(S,it)){ toast('🔒 '+lockText(it)); return; } if(look(k)===it.id) return;
    S.look[k]=it.id; persist(); applyLook(); if(k==='track'){ if(P.music&&Music.on) Music.restart(); else toast(T('Turn on Music in Settings to hear it')); } renderStyle(); }); }
function drawStyleCards(){ if(cur!=='style'||styleTab==='track') return; $$('#styleBody .tcard').forEach(el=>drawPreview(el.querySelector('canvas'),styleTab,COS[styleTab][+el.dataset.i].id)); }

// ===================== SETTINGS =====================
function openSettings(){ renderSettings(); show('set'); }
function rowSw(id,name,on,d){ return `<button class="srow" data-sw="${id}"><div>${name}${d?`<div class="d">${d}</div>`:''}</div>${sw(on)}</button>`; }
const LAYOUT_HELP={dpad:'◀ ▶ move · A fires (hold to fire as soon as you\'re loaded) · B repairs the nearest wall',donly:'◀ ▶ move · fires by itself when a toy is above · ▼ repairs the nearest wall',slider:'Left side: the cannon follows your thumb · right side: tap or hold to fire, flick down to repair'};
function renderSettings(){ const c=S.ctl, sub='style="color:var(--sub);font-size:12.5px;margin:0 2px 8px"';
  let h=`<div class="top">${backBtn}<h2>Settings</h2></div>
  <div class="label">Controls</div><div class="box" style="padding:10px 14px">
   <div class="opt"><div class="h">Layout</div>${segHtml('layout',[['dpad','D-pad + A/B'],['donly','D-pad only'],['slider','Slider']],c.layout)}</div>
   <div ${sub}>${parts(LAYOUT_HELP[c.layout].split(' · '))}</div><div ${sub}>Select loads your special shell, Start pauses.</div>
   <div class="opt"><div class="h">Button size</div>${segHtml('size',[['normal','Normal'],['large','Large']],c.size)}</div>
   ${ARCADE?'':rowSw('lefty','Left-handed',P.lefty,'Swaps the two sides')}</div>
  <div class="label">Display</div><div class="box" style="padding:10px 14px">
   ${rowSw('lamp','Lamp warning',S.lamp,'The lamp flickers when they\'re two shelves from yours')}
   ${rowSw('contrast','High contrast',hiContrast(),ARCADE&&P.cb?'On because the Arcade\'s colourblind setting is on':'Stronger outlines and colourblind-safe colours')}
   ${rowSw('bigShots','Larger enemy shots',S.access.bigShots,'Draws enemy fire bigger (the hit area stays the same)')}</div>`;
  if(!ARCADE) h+=`<div class="label">General</div><div class="box" style="padding:10px 14px">
   <div class="opt"><div class="h">Appearance</div>${segHtml('appearance',[['system','Auto'],['light','Light'],['dark','Dark']],P.appearance)}</div>
   ${rowSw('motion','Animations',P.motion,'Shake, rocking and particles')}${rowSw('sfx','Sound effects',P.sfx)}${rowSw('music','Music',P.music,'Keeps time with the march')}${rowSw('haptics','Vibration',P.haptics)}
   ${rowSw('cb','Colourblind-safe colours',P.cb,'Okabe-Ito colours (shapes already differ)')}${document.fullscreenEnabled?rowSw('fullscreen','Full screen',P.fullscreen):''}
   <button class="srow" id="langBtn"><div>Language</div><span style="color:var(--sub)" data-raw>${(LANGS.find(l=>l[0]===(P.lang||'auto'))||LANGS[0])[1]}</span></button></div>`;
  h+=`<div class="label">More</div><div class="box">
   <button class="srow" id="htBtn"><div>How to play</div><span>›</span></button>
   <button class="srow" id="wnBtn"><div>What's new</div><span style="color:var(--sub)">v${VERSION}</span></button>
   <button class="srow" id="bkBtn"><div>Backup &amp; restore<div class="d">This game's progress only</div></div><span>›</span></button>
   ${ARCADE?`<button class="srow" id="arcSet"><div>Arcade settings<div class="d">Sound, appearance, language and more</div></div><span>›</span></button>`:''}</div>
  <div class="sub" style="color:var(--sub);font-size:12px;text-align:center;margin:14px 0"><span data-raw>${esc(GAME_NAME)} ${VERSION}</span>. <span>No ads, no accounts. Nothing leaves your device.</span></div>`;
  $('#setBody').innerHTML=h;
  $$('#setBody [data-seg]').forEach(g=>g.querySelectorAll('button').forEach(b=>b.onclick=()=>{ const k=g.dataset.seg, v=b.dataset.v; if(k==='appearance') S.appearance=v; else S.ctl[k]=v; persist(); refreshShared(); applyLook(); renderSettings(); }));
  $$('#setBody [data-sw]').forEach(b=>b.onclick=()=>{ const k=b.dataset.sw;
    if(k==='contrast'){ if(ARCADE&&P.cb){ toast(T('The Arcade\'s colourblind setting turns this on')); return; } S.access.contrast=!S.access.contrast; }
    else if(k==='bigShots') S.access.bigShots=!S.access.bigShots; else S[k]=!S[k]; persist(); refreshShared();
    if(k==='music'){ if(S.music) Music.start(); else Music.stop(); } if(k==='fullscreen'){ if(S.fullscreen) goFull(); else if(document.fullscreenElement) document.exitFullscreen().catch(()=>{}); }
    applyLook(); renderSettings(); });
  if($('#langBtn')) $('#langBtn').onclick=openLang; $('#htBtn').onclick=openHowto; $('#wnBtn').onclick=openNews; $('#bkBtn').onclick=openBackup;
  if($('#arcSet')) $('#arcSet').onclick=()=>leaveTo(ARCADE_PREFS); }
function goFull(){ if(!document.fullscreenEnabled||document.fullscreenElement) return; const r=document.documentElement.requestFullscreen; if(r) r.call(document.documentElement,{navigationUI:'hide'}).catch(()=>{}); }
addEventListener('pointerup',()=>{ if(P.fullscreen) goFull(); },true);
function openHowto(){ const U={S:'The rank and file. Fires corks straight down.',D:'While it stands, the whole battalion marches faster.',N:'Three hits, and smaller after each one.',H:'Its shield stops one shell.',J:'Can only be hit while the lid is open. Its springs zigzag.',K:'Explodes and takes its neighbours with it.',W:'Winds a fallen neighbour back up every 10 seconds.',O:'Toys next to it take aim at you.'};
  openSheet(`<div class="howto"><h2>How to play</h2>
  <p>A clockwork army marches down the shelves in step. Clear it before it reaches yours. The fewer are left, the faster they go.</p>
  <h3>Your cannon</h3><p>You have one shell in the air at a time. A hit reloads at once and a miss makes you wait, so choose your shots. The lamp on the cannon is lit when you're loaded. You can shoot down their shots too.</p>
  <h3>Ranks and files</h3><p>Files are the columns and ranks are the rows. Clear a whole file and you get Quick hands: two shells at once for 6 seconds. Clear a whole rank and you get Broken step: they stop and hold fire for 2 seconds, then march slower.</p>
  <p>A line needs three toys or more, and each toy counts for one line only. Lines pay more while more toys are standing, and more again if you clear another within 4 seconds.</p>
  <h3>Walls and scrap</h3><p>Walls stop every shot, yours too. Each file, rank or Supply Train gives scrap. One scrap rebuilds about a third of the nearest wall.</p>
  <h3>Special shells</h3><p>The Supply Train and the toy with the ribbon carry one. Select loads it as your next shot.</p>
  <p><b>Lance</b> <span>goes through a whole file.</span><br><b>Sweep</b> <span>bursts along the rank it hits.</span><br><b>Twin</b> <span>fires two shells side by side.</span><br><b>Damper</b> <span>stops the battalion for 3 seconds.</span><br><b>Mortar</b> <span>flies over walls and shields, then bursts.</span></p>
  <h3>The army</h3>${TYPE_IDS.map(k=>`<div class="urow"><canvas width="96" height="84" data-u="${k}"></canvas><p><b>${TYPES[k].name}</b><br><span>${U[k]}</span></p></div>`).join('')}
  <h3>Controls</h3><p>Settings has three layouts. Keyboard: arrow keys or A and D move, Space fires, X or Shift repairs, C loads the special shell, P or Esc pauses.</p>
  <h3>Lives and stars</h3><p>You lose a life when a shot hits you or a toy reaches your shelf. You get an extra life every 20,000 points, up to 5. Stars: clear the level, lose no life, and keep your walls standing.</p></div>
  <div class="btns"><button class="primary" data-close>Got it</button></div>`);
  $$('#sheet canvas[data-u]').forEach(x=>{ const g=x.getContext('2d'); g.translate(48,44); g.scale(2.1,2.1); drawUnitArt(g,x.dataset.u,look('army'),{hp:TYPES[x.dataset.u].hp,sh:1,open:1}); }); S.howto=true; persist(); }
