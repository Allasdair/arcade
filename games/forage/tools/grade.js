// Forage grading: the casual bot (src/bot.js) sets every campaign target, the Daily stars and the Classic clear.
//   node tools/grade.js            → src/levels.js + tools/grade_report.json + tools/grade_report.md   (QUICK=1: fewer samples)
// All constants are in K below. Targets come from a casual pace with generous slack (the Solitaire and Mahjong lesson),
// and are easy to loosen: change K and run this again.
const path=require('path'), fs=require('fs');
const {Worker,isMainThread,parentPort,workerData}=require('worker_threads');
const QUICK=!!process.env.QUICK;
const K={
  samples:QUICK?60:300,     // bot rounds per level (each on a fresh grid), per stage
  dailySamples:QUICK?60:300, clearSamples:QUICK?40:160,
  // targets = the bot's median × these factors; prog runs 0 → 1 through a campaign (level 1 → 15)
  f1:p=>.42+.08*p, f2:p=>.68+.08*p, f3:p=>.92+.10*p,
  gatheringEase:.9,         // the Gathering needs both goals at once: each part's targets × this
  prizeT3:2.5, prizeT2Q:.75, prizeT2:2.5, prizeMin:60, prizeGap:40, // Prize find: ★★★ within the median time × 2.5, ★★ within the 75th-percentile × 2.5. The
                            // bot spots one long word far faster than a person does, so it gets more slack here than elsewhere
  roundTo:10,               // prize times round up to 10 s
  full:[60,80,100],         // Full Basket stars (% of its words), fixed by the kickoff
  // Daily stars and the Classic clear as a % of the grid's common points: from the bot's percentages
  dStarQ:[.3,.75,.95], dStar3Mult:1.05, // ★ at the 30th percentile (the casual bot clears 70%), ★★ 75th, ★★★ 95th × 1.05
  clearQ:.3,                // Classic clear: the bot's 30th percentile, so a casual player clears about 70% of rounds
  clearTimes:[45,90,120,150,180,240,300,0] };
const ROOT=path.join(__dirname,'..');
const {load}=require(path.join(ROOT,'tests','lib.js'));
const {CAMPS,PLAN}=require('./plan.js');
const q=(arr,p)=>{ const a=arr.slice().sort((x,y)=>x-y); return a[Math.min(a.length-1,Math.floor(p*a.length))]; };
const median=a=>q(a,.5);
const ceilTo=(x,s)=>Math.ceil(x/s)*s;

function levelsFromPlan(){ return PLAN.map(([c,n,name,goal,grid,time,twist,tip])=>({id:c+n,camp:CAMPS.findIndex(x=>x.id===c),n,name,grid,time,twist,goal:JSON.parse(JSON.stringify(goal)),tip})); }
// the round config for a level (as core.js levelCfg builds it, minus the grid)
function cfgOf(X,Lv,seed){ return {n:Lv.grid,minLen:3,time:Lv.time,gold:Lv.twist==='gold',moss:Lv.twist==='moss',overgrowth:Lv.twist==='og',basket:Lv.goal.k==='basket',seed,goal:Lv.goal}; }
function specOf(X,Lv,withGoal){ const cfg=cfgOf(X,Lv,''); const s=X.genSpec(cfg);
  if(Lv.goal.k==='full'){ s.floor=0; s.ok=X.fullOk(Lv.grid); }
  else if(withGoal) s.ok=(sol,st)=>X.goalOk(Lv.goal,sol,st);
  return s; }
// one bot round's metric for a goal
function metric(X,st,goal){ if(goal.k==='gathering') return goal.parts.map(p=>metric(X,st,p));
  const v=X.goalValue(st,goal); if(goal.k==='prize') return v==null?Infinity:v; if(goal.k==='full') return Math.round(v/Math.max(1,st.full.length)*1000)/10; return v; }

// ---------- worker: runs a batch of bot rounds ----------
if(!isMainThread){ const X=load(['words.js','dict.js','engine.js','grid.js','bot.js']); X.dawg(); X.tiers();
  parentPort.on('message',job=>{ const out=[];
    if(job.type==='level'){ const Lv=job.lv;
      for(let i=job.from;i<job.to;i++){ const r=X.rngFor(`grade|${Lv.id}|${job.stage}|${i}`), spec=specOf(X,Lv,job.stage==='B'), it=X.gridSteps(r,spec); let res; for(;;){ const s=it.next(); if(s.done){ res=s.value; break; } }
        const cfg=cfgOf(X,Lv,'g'+i); if(Lv.goal.k==='full') cfg.full=X.fullWords(res.sol);
        const st=X.botPlay(cfg,res,r); const m=metric(X,st,Lv.goal);
        out.push({m,tries:res.tries,stars:job.stage==='B'?X.goalStars(st,Lv.goal):null,words:st.found.length,score:st.score}); } }
    if(job.type==='daily'){ for(let i=job.from;i<job.to;i++){ const D=X.DAILY_WD[job.wd], spec=X.genSpec({n:D.n,minLen:D.minLen||3,gold:!!D.gold}), r=X.rngFor(`FRD1|grade|${job.wd}|${i}`), g=X.makeGrid(r,spec);
        const st=X.botPlay({n:D.n,minLen:D.minLen||3,time:D.time,gold:!!D.gold,seed:'d'+i},g,r); out.push({pct:X.roundStats(st).pct,tries:g.tries,score:st.score,words:st.found.length}); } }
    if(job.type==='clear'){ for(let i=job.from;i<job.to;i++){ const spec=X.genSpec({n:job.n,minLen:job.ml}), r=X.rngFor(`clear|${job.n}|${job.ml}|${job.time}|${i}`), g=X.makeGrid(r,spec);
        const st=X.botPlay({n:job.n,minLen:job.ml,time:job.time,seed:'c'+i},g,r); out.push({pct:X.roundStats(st).pct,tries:g.tries}); } }
    parentPort.postMessage(out); }); }

// ---------- main ----------
async function main(){ const t0=Date.now(), NW=Math.max(1,Math.min(4,require('os').cpus().length));
  const workers=Array.from({length:NW},()=>new Worker(__filename)), idle=[...workers], queue=[];
  const run=job=>new Promise(res=>{ queue.push({job,res}); pump(); });
  function pump(){ while(idle.length&&queue.length){ const w=idle.pop(), {job,res}=queue.shift(); w.once('message',m=>{ idle.push(w); res(m); pump(); }); w.postMessage(job); } }
  const batch=async(job,n)=>{ const step=Math.ceil(n/NW/2), ps=[]; for(let a=0;a<n;a+=step) ps.push(run(Object.assign({},job,{from:a,to:Math.min(n,a+step)}))); return (await Promise.all(ps)).flat(); };
  const LV=levelsFromPlan();
  // stage A: grids with floors only → the bot's results → targets
  const A=await Promise.all(LV.map(Lv=>batch({type:'level',lv:Lv,stage:'A'},K.samples)));
  LV.forEach((Lv,i)=>{ const prog=(Lv.n-1)/14, res=A[i].map(x=>x.m); setTargets(Lv,res,prog); });
  // stage B: grids that must also support the goal (2.5× the third target) → clear rates
  const B=await Promise.all(LV.map(Lv=>batch({type:'level',lv:Lv,stage:'B'},K.samples)));
  const daily=await Promise.all([0,1,2,3,4,5,6].map(wd=>batch({type:'daily',wd},K.dailySamples)));
  const clearJobs=[]; for(const n of [4,5,6]) for(const ml of [3,4]) for(const time of K.clearTimes) clearJobs.push({n,ml,time});
  const clears=await Promise.all(clearJobs.map(j=>batch(Object.assign({type:'clear'},j),K.clearSamples)));
  workers.forEach(w=>w.terminate());

  // ---------- results ----------
  const rep={K:Object.fromEntries(Object.entries(K).map(([k,v])=>[k,typeof v==='function'?String(v):v])),levels:[],daily:[],clear:{}};
  LV.forEach((Lv,i)=>{ const b=B[i], a=A[i], st=[0,1,2].map(k=>Math.round(b.filter(x=>x.stars[k]).length/b.length*100));
    const tries=b.map(x=>x.tries), rej=1-b.length/tries.reduce((s,x)=>s+x,0), triesA=a.map(x=>x.tries), rejA=1-a.length/triesA.reduce((s,x)=>s+x,0);
    rep.levels.push({id:Lv.id,name:Lv.name,grid:Lv.grid,time:Lv.time,goal:Lv.goal,twist:Lv.twist,botMedianA:medOf(Lv.goal,a.map(x=>x.m)),botMedianB:medOf(Lv.goal,b.map(x=>x.m)),stars:st,reject:Math.round(rej*1000)/10,rejectFloor:Math.round(rejA*1000)/10,medWords:median(b.map(x=>x.words)),medScore:median(b.map(x=>x.score))}); });
  const DP=[]; daily.forEach((d,wd)=>{ const p=d.map(x=>x.pct), s=[q(p,K.dStarQ[0]),q(p,K.dStarQ[1]),q(p,K.dStarQ[2])*K.dStar3Mult].map(x=>Math.max(1,Math.round(x)));
    if(s[1]<=s[0]) s[1]=s[0]+2; if(s[2]<=s[1]) s[2]=s[1]+2; DP[wd]=s;
    const rates=s.map(t=>Math.round(p.filter(x=>x>=t).length/p.length*100)), tr=d.map(x=>x.tries);
    rep.daily.push({wd,spec:dailyName(wd),stars:s,botRates:rates,botPct:{p10:q(p,.1),med:median(p),p90:q(p,.9)},medScore:median(d.map(x=>x.score)),medWords:median(d.map(x=>x.words)),reject:Math.round((1-d.length/tr.reduce((a,b)=>a+b,0))*1000)/10,old:[25,40,55].map(t=>Math.round(p.filter(x=>x>=t).length/p.length*100))}); });
  const CL={}; clearJobs.forEach((j,i)=>{ const p=clears[i].map(x=>x.pct), v=Math.max(1,Math.floor(q(p,K.clearQ))); CL[`${j.n}|${j.ml}|${j.time}`]=v;
    rep.clear[`${j.n}|${j.ml}|${j.time}`]={clear:v,botMed:median(p),bot25:Math.round(p.filter(x=>x>=25).length/p.length*100),rate:Math.round(p.filter(x=>x>=v).length/p.length*100),reject:Math.round((1-clears[i].length/clears[i].reduce((a,b)=>a+b.tries,0))*1000)/10}; });
  writeLevels(LV,DP,CL);
  fs.writeFileSync(path.join(__dirname,'grade_report.json'),JSON.stringify(rep,null,1));
  fs.writeFileSync(path.join(__dirname,'grade_report.md'),reportMd(rep));
  console.log(reportMd(rep)); console.log(`graded in ${((Date.now()-t0)/1000).toFixed(0)} s on ${NW} workers${QUICK?' (QUICK)':''}`); }
const DN=['Sun','Mon','Tue','Wed','Thu','Fri','Sat'];
function dailyName(wd){ const D=[{n:6,time:240,minLen:4},{n:4,time:180},{n:4,time:120},{n:5,time:180},{n:5,time:180,gold:1},{n:5,time:120},{n:6,time:240}][wd];
  return `${DN[wd]} ${D.n}×${D.n} ${Math.floor(D.time/60)}:${String(D.time%60).padStart(2,'0')}${D.gold?' + Golden stones':''}${D.minLen===4?', Long roots':''}`; }
function medOf(goal,ms){ if(goal.k==='gathering') return goal.parts.map((p,i)=>medOf(p,ms.map(m=>m[i]))); const m=median(ms); return goal.k==='prize'?(isFinite(m)?Math.round(m/1000):'none'):m; }
function setTargets(Lv,res,prog){ const g=Lv.goal;
  if(g.k==='gathering'){ g.parts.forEach((p,i)=>tgt(p,res.map(r=>r[i]),1,K.gatheringEase,Lv.time)); return; }
  tgt(g,res,prog,1,Lv.time); }
function tgt(g,res,prog,ease,time){
  if(g.k==='full'){ g.T=K.full.slice(); return; }
  if(g.k==='prize'){ const t3=Math.min(time-60,Math.max(K.prizeMin,ceilTo(median(res)*K.prizeT3/1000,K.roundTo))), t2=Math.min(time-30,Math.max(t3+K.prizeGap,ceilTo(Math.min(time*1000,q(res,K.prizeT2Q))*K.prizeT2/1000,K.roundTo)));
    g.T=[0,t2,t3]; return; }
  const m=median(res), rnd=x=>g.k==='harvest'&&x>=20?Math.round(x/5)*5:Math.round(x);
  const T=[rnd(m*K.f1(prog)*ease),rnd(m*K.f2(prog)*ease),rnd(m*K.f3(prog)*ease)].map(x=>Math.max(1,x));
  const step=g.k==='harvest'&&T[0]>=20?5:1; if(T[1]<=T[0]) T[1]=T[0]+step; if(T[2]<=T[1]) T[2]=T[1]+step; g.T=T; }
function writeLevels(LV,DP,CL){ const js=`// ===================== Forage levels (generated by tools/grade.js from tools/plan.js; do not edit) =====================
// 3 campaigns × 15 levels. goal.T = the three targets (★ clears the level). Prize find: T = times in seconds (0 = any).
// Full Basket: T = % of its words. The Gathering: two goals at once. Targets come from the casual bot (src/bot.js).
const CAMPS=${JSON.stringify(CAMPS.map(c=>({id:c.id,name:c.name,n:c.n})))};
const LEVELS=[
${LV.map(L=>' '+JSON.stringify(L)).join(',\n')}];
// The Daily's stars as % of the grid's common points, by weekday (0 = Sunday): from the casual bot (tools/grade.js)
const DAILY_PCT=${JSON.stringify(DP)};
// The Classic clear (for XP) as % of the grid's common points, by "grid|minimum length|seconds" (0 = untimed)
const CLEAR_PCT=${JSON.stringify(CL)};
`; fs.writeFileSync(path.join(ROOT,'src','levels.js'),js); }
function fmtT(s){ return s?`${Math.floor(s/60)}:${String(s%60).padStart(2,'0')}`:'untimed'; }
function goalTxt(g){ if(g.k==='gathering') return g.parts.map(goalTxt).join(' + ');
  const nm={gather:'Gather',harvest:'Harvest',rush:'Rush',long:`Long stems ${g.L}+`,prize:`Prize find ${g.L}+`,basket:'Basket',full:'Full Basket'}[g.k];
  if(g.k==='prize') return `${nm}: any / ${fmtT(g.T[1])} / ${fmtT(g.T[2])}`; if(g.k==='full') return `${nm}: ${g.T.join(' / ')}%`; return `${nm}: ${g.T.join(' / ')}`; }
function reportMd(rep){ let s='| Level | Name | Grid | Time | Goal and targets | Twist | Bot median (floors only → with goal check) | Bot ★ / ★★ / ★★★ | Grid rejections (floor → floor + goal) |\n|---|---|---|---|---|---|---|---|---|\n';
  for(const L of rep.levels){ const md=x=>Array.isArray(x)?x.join(' + '):x; s+=`| ${L.id} | ${L.name} | ${L.grid}×${L.grid} | ${fmtT(L.time)} | ${goalTxt(L.goal)} | ${{gold:'Golden stones',og:'Overgrowth',moss:'Mossy tiles'}[L.twist]||'—'} | ${md(L.botMedianA)}${L.goal.k==='prize'?' s':''} → ${md(L.botMedianB)}${L.goal.k==='prize'?' s':''} | ${L.stars.join(' / ')}% | ${L.rejectFloor}% → ${L.reject}% |\n`; }
  s+='\n| Daily | Stars (% of common points) | Bot ★ / ★★ / ★★★ | Bot % p10 / median / p90 | Bot median score / words | Bot ★ at the kickoff\'s 25 / 40 / 55% | Grid rejections |\n|---|---|---|---|---|---|---|\n';
  for(const d of rep.daily) s+=`| ${d.spec} | ${d.stars.join(' / ')}% | ${d.botRates.join(' / ')}% | ${d.botPct.p10} / ${d.botPct.med} / ${d.botPct.p90} | ${d.medScore} / ${d.medWords} | ${d.old.join(' / ')}% | ${d.reject}% |\n`;
  s+='\n| Classic clear (% of common points) | 0:45 | 1:30 | 2:00 | 2:30 | 3:00 | 4:00 | 5:00 | untimed |\n|---|---|---|---|---|---|---|---|---|\n';
  for(const n of [4,5,6]) for(const ml of [3,4]) s+=`| ${n}×${n}${ml===4?', Long roots':''} | ${[45,90,120,150,180,240,300,0].map(t=>{ const c=rep.clear[`${n}|${ml}|${t}`]; return `${c.clear}% (bot ${c.rate}%; at 25%: ${c.bot25}%)`; }).join(' | ')} |\n`;
  return s; }
if(isMainThread) main();
