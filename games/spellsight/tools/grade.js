// Spellsight grading: the bots set every campaign and Daily target, and mark the hardest 10% of each pool.
//   node tools/grade.js            → src/levels.js + tools/grade_report.json   (QUICK=1: fewer samples)
// All constants are in K below. Targets come from a casual pace with slack (the Solitaire and Mahjong lesson).
const path=require('path'), fs=require('fs');
const {Worker,isMainThread,parentPort,workerData}=require('worker_threads');
const QUICK=!!process.env.QUICK;
const K={
  hardShare:.10,          // the hardest share of a pool that early campaign levels and the Daily skip
  hardCasualRuns:3,       // casual runs per answer for the difficulty measure (careful tries + casual average)
  samples:QUICK?80:300,   // answers sampled per level for the targets
  veilSamples:QUICK?40:140, twinSamples:QUICK?60:220, omenSamples:QUICK?60:200,
  triesQ:.75,             // ★★ Sure-handed: the careful bot's 75th-percentile tries, but never fewer than
  humanSpare:2,           // … the tries minus 2 (the bots know every word: on 7 and 8 letters they solve in 3, people don't),
  triesSlack:n=>n<=4?1:0, // … plus one try of slack on levels 1–4; always at least one try short of the limit
  guessBase:14, perLetter:3, // casual think time per guess, in seconds: 14 s + 3 s per letter, over the casual
                          // bot's median tries (at least the tries minus 2, as above)
  timeMult:n=>1.6-(n-1)*0.02, // ★★★ Quickened: the casual bot's median time × 1.6 at level 1 … × 1.32 at level 15
  twinGuess:1.5,          // a Twin spell guess takes 1.5× as long (two tablets to read)
  prophecyGuesses:3,      // the Prophecy: deducing from the given rows counts as three guesses' thinking
  dailyMult:1.5, roundTo:10 };
const ROOT=path.join(__dirname,'..');
const {load}=require(path.join(ROOT,'tests','lib.js'));
// ---------- the level plan ----------
// type: word | omen | veil | prophecy | binding | twin. guard: skip the hardest 10% of the tier.
const CAMP_PLAN=[
 {id:'a',name:'Apprentice',tier:1,len:n=>n<=4?4:5,veilOr:'omen',names:['First Light','Ember Script','Chalk Circle','Quill and Ink','Open Tome','Candlewick','The Omen','Moth Wing','Lantern Path','Small Prophecy','Silver Thread','Hearthstone','Wandering Star','First Binding','Twin Flame']},
 {id:'d',name:'Adept',tier:2,len:n=>n<=4?5:6,veilOr:'veil',names:['Moonrise','Hollow Oak','Salt Ring','Mirror Pool','Owl Feather','Witchlight','Veiled Rune','Thornwood','Crystal Ball','The Prophecy','Ravenmark','Storm Glass','Starchart','The Binding','Twin Moons']},
 {id:'m',name:'Archmage',tier:3,len:n=>n<=4?6:n>=11&&n<=14?8:7,veilOr:'veil',names:['Iron Sigil','Ashen Gate','Deep Archive','Dragon Script','Obsidian Eye','Sky Lattice','Deep Veil','Worldroot','Void Lantern','Grand Prophecy','Elder Tongue','Starforge','Grand Codex','Iron Binding','Twin Suns']}];
const TIPS={word:'Find the hidden word.',word4:'A short word to start: four runes.',omen:'The first guess is made for you: a random word. Read its marks and go on from there.',
  veil:'One rune never shows its mark until you solve the word. Deduce it from the others.',prophecy:'Some guesses are already written, with their marks. Exactly one word fits them all. You have only two tries.',
  binding:'Binding: every guess must use all the runes revealed so far. Lit runes stay in place; Glimmer runes must appear.',twin:'Twin spell: two hidden words at once. Each guess is marked against both. One extra try.'};
function plan(){ const out=[];
  CAMP_PLAN.forEach((c,ci)=>{ for(let n=1;n<=15;n++){ const L=n===15&&ci===2?7:c.len(n);
    const type=n===7?c.veilOr:n===10?'prophecy':n===14?'binding':n===15?'twin':'word';
    const tries=TRIES_[L]+(type==='twin'?1:0);
    out.push({id:c.id+n,camp:ci,n,name:c.names[n-1],L,tier:c.tier,type,tries:type==='prophecy'?2:tries,guard:n<=6,tip:TIPS[type==='word'&&L===4?'word4':type]}); } });
  return out; }
const TRIES_={4:6,5:6,6:7,7:7,8:8};
const q=(arr,p)=>{ const a=arr.slice().sort((x,y)=>x-y); return a[Math.min(a.length-1,Math.floor(p*a.length))]; };
const median=a=>q(a,.5);
const perGuess=L=>K.guessBase+K.perLetter*L;
const roundT=s=>Math.ceil(s/K.roundTo)*K.roundTo;

// ---------- worker jobs ----------
function runJob(job){ const X=load(['words.js','dict.js','engine.js','bot.js']); const R=X.rngFor('grade|'+job.key);
  const P=X.poolWords(job.L,job.tier), Q=X.poolWords(job.L,1);
  if(job.kind==='hard'){ const S=X.makeSolver(P,Q), d=new Float64Array(P.length);
    for(let i=0;i<P.length;i++){ let c=0; for(let r=0;r<K.hardCasualRuns;r++) c+=S.casual(i,R); d[i]=S.careful(i)+c/K.hardCasualRuns; }
    const order=[...d.keys()].sort((a,b)=>d[b]-d[a]||a-b), cut=Math.round(P.length*K.hardShare), hard=order.slice(0,cut);
    const bytes=new Uint8Array(Math.ceil(P.length/8)); for(const i of hard) bytes[i>>3]|=1<<(i&7);
    let s=''; for(const b of bytes) s+=String.fromCharCode(b);
    const all=[...d].sort((a,b)=>a-b);
    return {key:job.key,bits:Buffer.from(s,'binary').toString('base64'),n:P.length,cut,easy:all[0],med:median(all),hardFrom:d[hard[hard.length-1]]}; }
  // a level or Daily: sample answers (skipping the hard set if guarded)
  const hardSet=new Set(job.hardIdx||[]); const ids=[]; for(let i=0;i<P.length;i++) if(!hardSet.has(i)) ids.push(i);
  const pick=()=>ids[Math.floor(R()*ids.length)];
  const careful=[], casual=[];
  if(job.type==='veil'){ const sol=[]; for(let s=0;s<K.veilSamples;s++){ const v=Math.floor(R()*job.L), a=pick(); const S=sol[v]||(sol[v]=X.makeSolver(P,Q,{veil:v}));
      careful.push(S.careful(a)); casual.push(S.casual(a,R)); } }
  else if(job.type==='twin'){ const S=X.makeSolver(P,Q); for(let s=0;s<K.twinSamples;s++){ const a=pick(); let b=pick(); while(b===a) b=pick(); careful.push(X.twinCareful(S,a,b)); casual.push(X.twinCasual(S,a,b,R)); } }
  else if(job.type==='prophecy'){ return {key:job.key,careful:[1],casual:[1]}; }
  else { const S=X.makeSolver(P,Q); const n=job.type==='omen'?K.omenSamples:K.samples;
    for(let s=0;s<n;s++){ const a=pick(); const first=job.type==='omen'?Q[Math.floor(R()*Q.length)]:null;
      careful.push(S.careful(a,{first,binding:job.type==='binding'})); casual.push(S.casual(a,R,{first})); } }
  return {key:job.key,careful,casual}; }

if(!isMainThread){ parentPort.on('message',job=>parentPort.postMessage(runJob(job))); return; }

async function pool(jobs,n){ const out=new Map(); let next=0; const ws=[];
  await new Promise(res=>{ let live=0; const feed=w=>{ if(next>=jobs.length){ w.terminate(); if(--live===0) res(); return; } const j=jobs[next++]; w.postMessage(j); };
    for(let i=0;i<n;i++){ const w=new Worker(__filename); live++; ws.push(w); w.on('message',r=>{ out.set(r.key,r); process.stdout.write('.'); feed(w); }); w.on('error',e=>{ console.error(e); process.exit(1); }); feed(w); } });
  process.stdout.write('\n'); return out; }

(async()=>{ const t0=Date.now(), threads=Math.max(1,require('os').cpus().length);
  // 1. the hardest 10% of every pool an early level or the Daily draws from
  const HARD_KEYS=['4|1','5|1','6|1','7|1','8|1','5|2','6|2','6|3','7|3'];
  const hard=await pool(HARD_KEYS.map(k=>({kind:'hard',key:k,L:+k[0],tier:+k[2]})),threads);
  const X=load(['words.js','dict.js','engine.js']);
  const idxOf=k=>{ const r=hard.get(k); const b=Buffer.from(r.bits,'base64'), o=[]; for(let i=0;i<r.n;i++) if((b[i>>3]>>(i&7))&1) o.push(i); return o; };
  // 2. levels and the Daily
  const LV=plan(), jobs=[];
  for(const L of LV) jobs.push({kind:'level',key:L.id,L:L.L,tier:L.tier,type:L.type,hardIdx:L.guard?idxOf(L.L+'|'+L.tier):null});
  const DW=[{L:8},{L:5},{L:5},{L:6},{L:6},{L:7},{L:7,binding:true}];
  DW.forEach((d,wd)=>jobs.push({kind:'level',key:'daily'+wd,L:d.L,tier:1,type:d.binding?'binding':'word',hardIdx:idxOf(d.L+'|1')}));
  const res=await pool(jobs,threads);
  const levels=LV.map(L=>{ const r=res.get(L.id), m=K.timeMult(L.n);
    let par, time;
    if(L.type==='prophecy'){ par=1; time=roundT(K.prophecyGuesses*perGuess(L.L)*m); }
    else { par=Math.min(L.tries-1,Math.max(q(r.careful,K.triesQ),L.tries-K.humanSpare)+K.triesSlack(L.n)); time=roundT(Math.max(median(r.casual),L.tries-K.humanSpare)*perGuess(L.L)*(L.type==='twin'?K.twinGuess:1)*m); }
    return Object.assign({},L,{par,time,stat:{careful:L.type==='prophecy'?null:[+(r.careful.reduce((a,b)=>a+b,0)/r.careful.length).toFixed(2),q(r.careful,.75)],casual:L.type==='prophecy'?null:[+(r.casual.reduce((a,b)=>a+b,0)/r.casual.length).toFixed(2),median(r.casual)]}}); });
  const daily=DW.map((d,wd)=>{ const r=res.get('daily'+wd); return {wd,L:d.L,binding:!!d.binding,tries:TRIES_[d.L],par:Math.min(TRIES_[d.L]-1,Math.max(q(r.careful,K.triesQ),TRIES_[d.L]-K.humanSpare)),time:roundT(Math.max(median(r.casual),TRIES_[d.L]-K.humanSpare)*perGuess(d.L)*K.dailyMult),
    stat:{careful:[+(r.careful.reduce((a,b)=>a+b,0)/r.careful.length).toFixed(2),q(r.careful,.75)],casual:[+(r.casual.reduce((a,b)=>a+b,0)/r.casual.length).toFixed(2),median(r.casual)]}}; });
  const H={}; for(const k of HARD_KEYS) H[k]=hard.get(k).bits;
  const lvRows=levels.map(L=>`{id:'${L.id}',camp:${L.camp},n:${L.n},name:${JSON.stringify(L.name)},L:${L.L},tier:${L.tier},type:'${L.type}',tries:${L.tries},par:${L.par},time:${L.time},guard:${L.guard},tip:${JSON.stringify(L.tip)}}`);
  const js=`// ===================== Spellsight levels (generated by tools/grade.js; do not edit) =====================
// The 45 campaign levels, the Daily targets per weekday, and the hardest 10% of each pool (bitsets over the pool's
// indexes, base64) that early levels and the Daily skip. par = ★★ Sure-handed (solve in par tries or fewer);
// time = ★★★ Quickened (seconds). Targets from the bots in src/bot.js; constants in tools/grade.js (K).
const CAMPS=${JSON.stringify(CAMP_PLAN.map(c=>({id:c.id,name:c.name,tier:c.tier})))};
const LEVELS=[
 ${lvRows.join(',\n ')}];
const DAILY_TARGETS=${JSON.stringify(daily.map(d=>({wd:d.wd,L:d.L,binding:d.binding,tries:d.tries,par:d.par,time:d.time})))};
const HARD=(()=>{ const o={}, B=${JSON.stringify(H)}; for(const k in B){ o[k]=typeof atob==='function'?atob(B[k]):Buffer.from(B[k],'base64').toString('binary'); } return o; })();
`;
  fs.writeFileSync(path.join(ROOT,'src','levels.js'),js);
  const report={K:Object.fromEntries(Object.entries(K).map(([k,v])=>[k,typeof v==='function'?String(v):v])),hard:HARD_KEYS.map(k=>{ const r=hard.get(k); return {pool:k,n:r.n,cut:r.cut,easiest:r.easy,median:r.med,hardFrom:r.hardFrom}; }),
    levels:levels.map(L=>({id:L.id,name:L.name,L:L.L,tier:L.tier,type:L.type,tries:L.tries,par:L.par,time:L.time,stat:L.stat})),daily,seconds:Math.round((Date.now()-t0)/1000)};
  fs.writeFileSync(path.join(__dirname,'grade_report.json'),JSON.stringify(report,null,1));
  for(const L of levels) console.log(`${L.id.padEnd(4)} ${L.name.padEnd(15)} ${L.L} t${L.tier} ${L.type.padEnd(8)} tries ${L.tries} par ${L.par} time ${L.time}s  careful ${JSON.stringify(L.stat.careful)} casual ${JSON.stringify(L.stat.casual)}`);
  for(const d of daily) console.log(`daily wd${d.wd} ${d.L}${d.binding?'+B':''} par ${d.par} time ${d.time}s careful ${JSON.stringify(d.stat.careful)} casual ${JSON.stringify(d.stat.casual)}`);
  console.log(`graded in ${report.seconds} s on ${threads} cores`); })();
