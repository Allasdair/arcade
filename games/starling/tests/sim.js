// node tests/sim.js levels [N] [ids]   casual-bot runs per level (plus 2 strong), clear rate and accuracy
// node tests/sim.js classic [N]          stage reached by each bot per difficulty
// node tests/sim.js daily [days] [from]  every Daily for the next days: can the casual bot complete it?
// node tests/sim.js bosses [N]           boss clear times (casual and strong), for the time targets
const {load}=require('./lib.js'); const X=load(); const fs=require('fs');
const [,, what='levels', a1, a2]=process.argv;
const med=a=>{ const s=[...a].sort((x,y)=>x-y); return s.length?s[s.length>>1]:0; };
const pct=x=>Math.round(x*100)+'%';
if(what==='levels'){ const N=+a1||6, ids=a2?a2.split(','):X.LEVELS.map(L=>L.id), out={};
  console.log('level                       casual clears lost acc(med)  acc≥target  nohit  3★     strong   time(med)');
  for(const id of ids){ const L=X.LEVEL_BY[id], cfg=X.levelCfg(L); const cs=[], ss=[];
    for(let i=0;i<N;i++) cs.push(X.botPlay(Object.assign({},cfg,{fire:'on'}),'casual',60*60*15,null,i).result); // touch default: aimed auto-fire
    for(let i=0;i<2;i++) ss.push(X.botPlay(cfg,'strong',60*60*15,null,i).result);
    const won=cs.filter(r=>r.ok), accOk=won.filter(r=>r.acc>=L.acc).length;
    out[id]={clear:won.length/N,lost:med(cs.map(r=>r.livesLost)),acc:med(cs.map(r=>r.acc)),accOk:won.length?accOk/won.length:0,strong:ss.filter(r=>r.ok).length/2,time:med(won.map(r=>r.ticks/60)),strongAcc:med(ss.map(r=>r.acc)),nohit:cs.filter(r=>r.ok&&!r.livesLost).length/N,three:cs.filter(r=>r.ok&&!r.livesLost&&r.acc>=L.acc).length/N};
    const o=out[id]; console.log(`${id.padEnd(4)} ${L.name.padEnd(22)} ${String(won.length+'/'+N).padStart(6)}  ${String(o.lost).padStart(3)}  ${pct(o.acc).padStart(4)}      ${pct(o.accOk).padStart(4)}       ${pct(o.nohit).padStart(4)}  ${pct(o.three).padStart(4)}   ${String(ss.filter(r=>r.ok).length+'/2').padStart(3)} ${pct(o.strongAcc).padStart(5)}  ${X.fmtTime(o.time)}`); }
  fs.writeFileSync('/tmp/sim_levels_'+(a2?a2.replace(/,/g,'_').slice(0,40):'all')+'.json',JSON.stringify(out)); }
if(what==='classic'){ const N=+a1||4;
  for(const d of X.DIFF_IDS){ const r={casual:[],strong:[]};
    for(const k of ['casual','strong']) for(let i=0;i<N;i++){ const cfg=Object.assign(X.classicCfg(d,{}),{seed:`SIM|${d}|${i}`}); r[k].push(X.botPlay(cfg,k,60*60*40,null,i).result.stage); }
    console.log(`${d.padEnd(7)} casual stage ${med(r.casual)} (${r.casual.join(',')})   strong stage ${med(r.strong)} (${r.strong.join(',')})`); } }
if(what==='daily'){ const days=+a1||120, from=a2||'2026-11-28', d0=X.dayNum(from), reroll={}; let fails=0;
  for(let i=0;i<days;i++){ const date=X.dayDate(d0+i); let k=0, ok=false, m;
    while(k<6&&!ok){ const cfg=X.dailyCfg(date,{},k); m=cfg.mission; const rs=[0,1].map(s=>X.botPlay(cfg,'casual',60*60*12,null,s).result); ok=rs.some(r=>r.ok); if(!ok) k++; }
    if(k) reroll[date]=k; if(!ok) fails++;
    console.log(date,X.WD[m.wd],X.missionLabel(m).padEnd(24),(m.mods.join('+')||'—').padEnd(22),ok?'ok':'FAIL',k?'re-rolled '+k:''); }
  console.log('re-rolled:',JSON.stringify(reroll),'failures:',fails); fs.writeFileSync('/tmp/sim_daily.json',JSON.stringify(reroll)); }
if(what==='bosses'){ const N=+a1||4;
  for(const id of X.BOSS_IDS){ const L=X.LEVELS.find(L=>L.boss===id), cfg=X.levelCfg(L), t={casual:[],strong:[]};
    for(const k of ['casual','strong']) for(let i=0;i<N;i++){ const r=X.botPlay(cfg,k,60*60*15,null,i).result; if(r.ok) t[k].push(r.ticks/60); }
    console.log(id.padEnd(9),'casual',t.casual.length+'/'+N,'med',X.fmtTime(med(t.casual)),' strong',t.strong.length+'/'+N,'med',X.fmtTime(med(t.strong)),' par now',X.fmtTime(X.BOSS_DEFS[id].par)); } }
