// Shared by grade.js and daily.js: grading one level with the person bot, solving it, and running jobs on every core.
const {fork}=require('child_process'), os=require('os');
const X=require('../tests/lib.js').load(['engine.js','solver.js']);
const {check}=require('./trick.js');
const quant=(a,q)=>a[Math.min(a.length-1,Math.max(0,Math.ceil(q*a.length)-1))];
// The only place shot limits and targets are set. rate: the share of the person bot's attempts that must fit the limit.
// par (the second star): the bot's median winning shots plus SLACK. Loosen SLACK if real players miss the star.
const SLACK=1.10;
// shots the person bot needs, sorted; a loss counts as Infinity
function plays(cfg,n){ const o=[]; for(let k=0;k<n;k++){ const p=X.personPlay(cfg,k); o.push(p.won?p.shots:Infinity); } return o.sort((a,b)=>a-b); }
function limits(sorted,rate,extra){ const med0=quant(sorted.filter(x=>x<Infinity),.5)||30; let lim=quant(sorted,rate); if(!isFinite(lim)) lim=quant(sorted.filter(x=>x<Infinity),.95); lim=Math.max(Math.round(lim*(extra||1)),med0+2);
  const wins=sorted.filter(x=>x<=lim), med=quant(wins,.5), par=Math.min(lim-2,Math.ceil(med*SLACK)); return {limit:lim,par,med,rate:Math.round(wins.length/sorted.length*100)/100}; }
function proof(R,seed,limit){ for(const width of [25,120,400]){ const st=X.newGame(X.levelCfg(R,seed,limit)), r=X.solve(st,{width,step:4,exactStep:true}); if(r.win&&X.replay(X.newGame(X.levelCfg(R,seed,limit)),r.path).won) return r.path; } return null; }
// run jobs (JSON-able) in worker processes of the same script; order of results matches the jobs
function pool(file,jobs,onDone){ return new Promise(res=>{ const out=new Array(jobs.length); let i=0, left=jobs.length; if(!left) return res(out); const n=Math.min(jobs.length,os.cpus().length);
  for(let k=0;k<n;k++){ const w=fork(file,['--worker']); const give=()=>{ if(i<jobs.length){ w.send({i,job:jobs[i++]}); } else w.kill(); }; w.on('message',m=>{ if(m.err) throw new Error(m.err); out[m.i]=m.r; if(onDone) onDone(m.r,m.i); left--; give(); if(!left) res(out); }); give(); } }); }
function worker(fn){ process.on('message',m=>{ let r, err; try{ r=fn(m.job); }catch(e){ err=e.stack; } process.send({i:m.i,r,err}); }); }
module.exports={X,check,quant,plays,limits,proof,pool,worker,SLACK};
