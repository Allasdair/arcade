// node tools/calibrate.js [games per pairing] [rule set 8|8f|6|6f] [time scale] [first level] [last level]
// Each strength against the one below, colours alternating, on 4 processes. Strengths 7 and 8 use a share of their
// thinking time (default a quarter), which is roughly what a phone gets through in the full time.
const cp=require('child_process'), {load}=require('../tests/lib.js'); const N=+process.argv[2]||40, KEY=process.argv[3]||'8', TS=+process.argv[4]||.25, A=+process.argv[5]||1, B=+process.argv[6]||8, JOB=process.argv[7];
if(!JOB) (async()=>{ const sum={}; await Promise.all([0,1,2,3].map(i=>new Promise(r=>{ let o=''; const c=cp.spawn(process.execPath,[__filename,N,KEY,TS,A,B,String(i+1)]); c.stderr.pipe(process.stderr); c.stdout.on('data',d=>o+=d); c.on('close',()=>{ const x=JSON.parse(o); for(const k in x) sum[k]=(sum[k]||[0,0,0]).map((v,j)=>v+x[k][j]); r(); }); })));
  for(let lo=A;lo<B;lo++){ const [w,d,l]=sum[lo]; console.log(`${lo+1} v ${lo}: ${w} won, ${d} drawn, ${l} lost (${Math.round(100*(w+d/2)/(w+d+l))}%)`); } })();
else { const X=load(['engine.js','search.js','book.js']); if(process.env.STR){ const o=JSON.parse(process.env.STR); for(const k in o) Object.assign(X.STRENGTHS[k],o[k]); } const out={}, rnd=X.rngFor('cal'+JOB);
  for(let lo=A;lo<B;lo++){ const s=out[lo]=[0,0,0]; for(let g=0;g<N/4;g++){ const p=X.startPos(+KEY[0],KEY.endsWith('f')), hi=g%2; while(!X.gameStatus(p).over){ const lv=p.side===hi?lo+1:lo, T=X.STRENGTHS[lv].time; X.ttClear(); X.makeMove(p,X.computerMove(p,lv,rnd,T?{time:T*TS}:{}).move); } const w=X.gameStatus(p).winner; s[w==null?1:w===hi?0:2]++; } }
  process.stdout.write(JSON.stringify(out)); }
