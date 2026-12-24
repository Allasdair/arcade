// Self-play between neighbouring strengths. node tools/calibrate.js [games per pairing] [first level] [last level] [seed]
// Colours alternate; a draw counts as half. STR='{"3":{"noise":40}}' tries other settings without editing search.js.
const {load}=require('../tests/lib.js'); const X=load(['engine.js','endgame.js','search.js']); X.egEnsure();
if(process.env.STR){ const o=JSON.parse(process.env.STR); for(const k in o) Object.assign(X.STRENGTHS[k],o[k]); }
const N=+(process.argv[2]||20), A=+(process.argv[3]||1), B=+(process.argv[4]||8), SEED=process.argv[5]||'cal', GIVE=!!process.env.GIVE;
function play(dl,ll,seed){ const p=X.fromFEN(X.START_FEN,GIVE), r=X.rngFor(seed);
  for(let ply=0;ply<240;ply++){ const st=X.gameStatus(p); if(st.over) return st.winner===0?1:st.winner===1?0:.5; const res=X.computerMove(p,p.side?ll:dl,r); X.makeMove(p,res.move); }
  return .5; }
for(let lo=A;lo<B;lo++){ const hi=lo+1; let score=0,w=0,d=0,l=0; const t0=Date.now();
  for(let g=0;g<N;g++){ X.ttClear(); const hd=g%2===0, s=play(hd?hi:lo,hd?lo:hi,SEED+'|'+lo+'|'+g), hs=hd?s:1-s; score+=hs; if(hs===1) w++; else if(hs===.5) d++; else l++; }
  console.log(JSON.stringify({pair:`${hi} v ${lo}`,w,d,l,pct:Math.round(score/N*100),sec:Math.round((Date.now()-t0)/1000)})); }
