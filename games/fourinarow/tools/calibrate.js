// Self-play between neighbouring strengths. node tools/calibrate.js [games per pairing] [lower level] [higher level] [seed] [grid]
// Starts alternate, and results are given separately for the stronger side going first and going second.
// STR='{"4":{"noise":50}}' tries other settings without editing src/search.js.
const {load}=require('../tests/lib.js'); const X=load(['engine.js','book.js','solver.js','search.js']);
if(process.env.STR){ const o=JSON.parse(process.env.STR); for(const k in o) Object.assign(X.STRENGTHS[k],o[k]); }
const N=+(process.argv[2]||40), A=+(process.argv[3]||1), B=+(process.argv[4]||8), SEED=process.argv[5]||'cal', GRID=process.argv[6]||'standard', Z=X.mkSearcher(GRID,20);
let slow=0;
function play(a,b,seed){ const p=X.newPos(GRID), r=X.rngFor(seed); while(!X.gameStatus(p).over){ const t=performance.now(); X.drop(p,X.computerMove(Z,p,p.n&1?b:a,r)); slow=Math.max(slow,performance.now()-t); } return X.gameStatus(p).winner; }
for(let lo=A;lo<B;lo++){ const hi=lo+1, W=[[0,0,0],[0,0,0]]; const t0=Date.now(); slow=0;
  for(let g=0;g<N;g++){ const hs=g&1, w=play(hs?lo:hi,hs?hi:lo,SEED+'|'+lo+'|'+g); W[hs][w==null?1:w===hs?0:2]++; }
  const pct=a=>Math.round((a[0]+a[1]/2)/(a[0]+a[1]+a[2])*100), all=W[0].map((x,i)=>x+W[1][i]);
  console.log(`${GRID} ${hi} v ${lo}: ${pct(all)}% (first ${pct(W[0])}% ${W[0].join('-')}, second ${pct(W[1])}% ${W[1].join('-')}) slowest move ${slow|0} ms, ${((Date.now()-t0)/1000).toFixed(0)} s`); }
