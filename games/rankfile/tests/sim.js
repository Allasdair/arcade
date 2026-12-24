// Long bot runs for tuning. Work is shared across CPU cores.
// node tests/sim.js levels [N] [ids]   clear rate, lives lost and third stars per level (person bot, plus the strong bot)
// node tests/sim.js classic [N]        battalion reached per difficulty
// node tests/sim.js daily [days] [from]  every Daily: can the person bot clear it? Writes re-rolls to /tmp/rf_reroll.json
// node tests/sim.js plan [N]           is it worth going for ranks and files? (strong bot with and without a plan)
const {Worker,isMainThread,parentPort,workerData}=require('worker_threads'), os=require('os'), fs=require('fs');
const {load}=require('./lib.js'); const X=load();
const JOBS={
 level:j=>{ const L=X.LEVEL_BY[j.id], r=X.botPlay(X.levelCfg(L),j.bot,null,j.i).result; return Object.assign(r,{third:X.thirdMet(X.thirdStar(L),r)}); },
 classic:j=>X.botPlay(Object.assign(X.classicCfg(j.d,{}),{seed:`SIM|${j.d}|${j.i}`}),'person',60*60*15,j.i).result,
 plan:j=>{ const H=X.heatAt(j.heat), rows=X.genFormation(X.rngFrom('plan|'+j.i),H), st=X.botPlay({mode:'campaign',stages:[{t:'n',heat:j.heat,forms:[{rows}],low:H.low}],lives:3,cap:8,seed:'plan|'+j.i},'strong',null,j.i,{plan:j.plan,noise:j.plan==='none'?45:0}); return st.result; },
 daily:j=>{ let k=0, ok=0, r; for(;k<6;k++){ if(X.dailyMuster(j.date,k).t==='drill') return {k,ok:1}; ok=0; for(let s=0;s<3;s++){ r=X.botPlay(X.dailyCfg(j.date,{},k),'person',null,s).result; if(r.ok) ok++; } if(ok) break; } return {k,ok,walls:r.walls}; }};
if(!isMainThread){ parentPort.on('message',j=>parentPort.postMessage([j.n,JOBS[j.t](j)])); }
else { const pool=jobs=>new Promise(res=>{ const out=[]; let next=0, done=0; const go=w=>{ if(next<jobs.length) w.postMessage(Object.assign({n:next},jobs[next++])); else w.terminate(); };
    for(let i=0;i<Math.min(jobs.length,os.cpus().length);i++){ const w=new Worker(__filename); w.on('message',([n,r])=>{ out[n]=r; if(++done===jobs.length) res(out); go(w); }); go(w); } });
  const med=a=>[...a].sort((x,y)=>x-y)[a.length>>1]||0, pct=x=>(Math.round(x*100)+'%').padStart(5), avg=a=>a.reduce((x,y)=>x+y,0)/(a.length||1);
  const [,,what='levels',a1,a2]=process.argv;
  (async()=>{
    if(what==='levels'){ const N=+a1||12, ids=(a2?a2.split(','):X.LEVELS.map(L=>L.id)).filter(id=>X.LEVEL_BY[id].drill==null), SN=Math.max(2,N>>2); const jobs=[]; for(const id of ids){ for(let i=0;i<N;i++) jobs.push({t:'level',id,bot:'person',i}); for(let i=0;i<SN;i++) jobs.push({t:'level',id,bot:'strong',i}); }
      const r=await pool(jobs); console.log('level                      clear  no-loss 3rd|clear walls  time   strong: clear 3-star'); ids.forEach((id,n)=>{ const a=r.slice(n*(N+SN),n*(N+SN)+N), s=r.slice(n*(N+SN)+N,(n+1)*(N+SN)), w=a.filter(x=>x.ok), L=X.LEVEL_BY[id];
        console.log(`${id.padEnd(5)}${L.name.padEnd(21)}${pct(w.length/N)}  ${pct(w.filter(x=>!x.livesLost).length/N)}   ${pct(w.filter(x=>x.third).length/(w.length||1))}   ${pct(med(w.map(x=>x.walls)))} ${X.fmtTime(med(a.map(x=>x.ticks))/60).padStart(6)}        ${pct(s.filter(x=>x.ok).length/SN)} ${pct(s.filter(x=>x.ok&&!x.livesLost&&x.third).length/SN)}`); }); }
    if(what==='classic'){ const N=+a1||16; for(const d of X.DIFF_IDS){ const r=await pool(Array.from({length:N},(_,i)=>({t:'classic',d,i}))); console.log(d.padEnd(7),'battalion median',med(r.map(x=>x.stage)),'range',Math.min(...r.map(x=>x.stage))+'-'+Math.max(...r.map(x=>x.stage)),'minutes',(med(r.map(x=>x.ticks))/3600).toFixed(1),'score',X.fmtNum(med(r.map(x=>x.score)))); } }
    if(what==='plan'){ const N=+a1||60; for(const heat of [30,60,90]){ const jobs=[]; for(const plan of ['lines','none']) for(let i=0;i<N;i++) jobs.push({t:'plan',heat,i,plan}); const r=await pool(jobs); ['lines','none'].forEach((p,k)=>{ const a=r.slice(k*N,(k+1)*N); console.log('heat',heat,p.padEnd(6),'clear',pct(avg(a.map(x=>x.ok?1:0))),'lost',avg(a.map(x=>x.livesLost)).toFixed(2),'score',Math.round(avg(a.map(x=>x.score))),'lines',avg(a.map(x=>x.files+x.ranks)).toFixed(1),'time',(avg(a.map(x=>x.ticks))/60).toFixed(1),'walls',pct(avg(a.map(x=>x.walls)))); }); } }
    if(what==='daily'){ const D=+a1||120, d0=X.dayNum(a2||'2026-12-22'), dates=Array.from({length:D},(_,i)=>X.dayDate(d0+i)), r=await pool(dates.map(date=>({t:'daily',date}))), out={}; let bad=0; r.forEach((x,i)=>{ if(!x.ok){ bad++; console.log('never cleared',dates[i],X.WD[X.weekdayOf(dates[i])]); } else if(x.k) out[dates[i]]=x.k; }); console.log(D,'days; re-rolled',JSON.stringify(out),'never cleared',bad); fs.writeFileSync('/tmp/rf_reroll.json',JSON.stringify(out)); }
  })(); }
