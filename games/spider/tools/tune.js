// node tools/tune.js [seconds]  →  prints better solver weights; copy them into WEIGHTS in src/solver.js.
// Hill climbing on 4-suit and 2-suit deals the bank doesn't use: change a few weights at a time and keep the change if a narrow
// search wins more often (ties: shorter lines).
const path=require('path'), os=require('os'), {Worker,isMainThread,parentPort}=require('worker_threads');
const X=require(path.join(__dirname,'..','tests','lib.js')).load(['engine.js','solver.js']);
const SETS=[[4,'full',30],[4,'short',15],[2,'full',15]];
function trial(w,base,n,suits,len,width){ let win=0, moves=0; for(let k=0;k<n;k++){ const S=X.runAll(X.makeBeam(X.newGame(base+k,{suits,len}),{width,w})); if(S.status==='win'){ win++; moves+=S.line.length; } } return [win,moves]; }
if(!isMainThread) parentPort.on('message',m=>parentPort.postMessage({id:m.id,r:trial(...m.a)}));
else (async()=>{ const secs=+process.argv[2]||600, N=os.cpus().length, ws=Array.from({length:N},()=>new Worker(__filename)), cb=new Map(); let id=0, q=[], idle=ws.slice();
  const pump=()=>{ while(idle.length&&q.length){ const w=idle.pop(), j=q.shift(); w.job=j; w.postMessage({id:j.id,a:j.a}); } };
  ws.forEach(w=>w.on('message',m=>{ w.job.res(m.r); idle.push(w); pump(); }));
  const run=a=>new Promise(res=>{ q.push({id:id++,a,res}); pump(); });
  const score=async(w,base,width)=>{ const js=[]; for(const [s,l,n] of SETS) for(let k=0;k<n;k+=5) js.push(run([w,base+k,5,s,l,width])); const r=await Promise.all(js); const win=r.reduce((a,x)=>a+x[0],0), mv=r.reduce((a,x)=>a+x[1],0); return win-(win?mv/win/400:0); };
  const t0=Date.now(); let best=Object.assign({},X.WEIGHTS), base=9000000, round=0, width=20, cur=await score(best,base,width); console.log('start',cur.toFixed(2));
  while(Date.now()-t0<secs*1000){ if(++round%25===0){ base+=1000; cur=await score(best,base,width); console.log(((Date.now()-t0)/1000|0)+'s','new deals:',cur.toFixed(2),JSON.stringify(best)); }
    const w=Object.assign({},best), ks=Object.keys(w); for(let k=0;k<2+Math.floor(Math.random()*2);k++){ const f=ks[Math.floor(Math.random()*ks.length)]; w[f]=f==='share'?Math.min(1,Math.max(.3,w[f]+(Math.random()-.5)*.3)):+(w[f]*(1+(Math.random()-.5)*.9)+(Math.random()-.5)*.6).toFixed(3); }
    const s=await score(w,base,width); if(s>cur){ const s2=await score(w,base+500,width), b2=await score(best,base+500,width); if(s2>=b2){ best=w; cur=s; } } }
  const c0=await score(X.WEIGHTS,9900000,width), c1=await score(best,9900000,width); console.log('fresh deals: before',c0.toFixed(2),'after',c1.toFixed(2)); console.log(JSON.stringify(best)); ws.forEach(w=>w.terminate()); })();
