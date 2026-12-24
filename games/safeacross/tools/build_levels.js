// node tools/build_levels.js [village|riverside|city]   picks each level's seed, checks it with the bots, solves the Quiet Road
// puzzles and measures par. Each campaign is written to tools/out-<campaign>.json; `join` writes src/level_data.js.
const fs=require('fs'), path=require('path'); const {load}=require('../tests/lib.js'); const X=load();
const arg=process.argv[2], OUT=c=>path.join(__dirname,`out-${c}.json`);
if(arg==='join'){ const all={}; for(const C of X.CAMPAIGNS) Object.assign(all,JSON.parse(fs.readFileSync(OUT(C.id),'utf8')));
  fs.writeFileSync(path.join(__dirname,'..','src','level_data.js'),'// Made by tools/build_levels.js. seed: the crossing; par: seconds (hops on a Quiet Road); perfect: the checker\'s route, seconds;\n// casual: how often the casual test player got home, %, and its median time; ans: a shortest answer to the puzzle.\nconst LEVEL_DATA={\n'+Object.entries(all).map(([k,v])=>` ${k}:${JSON.stringify(v)}`).join(',\n')+'};\n'); process.exit(0); }
const BAND=[[80,100],[60,95],[35,85]], med=a=>a.sort((x,y)=>x-y)[a.length>>1]; const out={};
for(const L of X.LEVELS.filter(L=>X.CAMPAIGNS[L.ci].id===arg)){ let best=null; const [lo,hi]=BAND[L.ci];
  for(let k=0;k<(L.quiet?400:14);k++){ const seed=`${L.id}-${k}`, cfg=X.levelCfg(L,seed);
    if(L.quiet){ let W; W=X.worldFor(cfg); if(W.littles.length<L.littles) continue; const ans=X.solveQuiet(cfg,60); if(!ans||ans.length<L.x.min||ans.length>L.x.max) continue; const turns=ans.replace(/u/g,'').length; if(turns<L.rows*.35) continue; best={seed,par:Math.ceil(ans.length*1.25),ans}; break; }
    const W=X.worldFor(cfg), kinds=new Set(W.lanes.map(l=>l.t)); if(X.levelLanes(L).some(n=>![...kinds].some(t=>X.LANE_NAMES[t]===n))) continue;
    let win=0; const N=24, t=[]; for(let i=0;i<N;i++){ const {st}=X.botPlay(cfg,'casual',60*400,i); if(st.phase==='done'){ win++; t.push(st.clock/60); } }
    let strong=0; for(let i=0;i<5&&!strong;i++) if(X.botPlay(cfg,'strong',60*400,i).st.phase==='done') strong=1; if(!strong) continue;
    const pc=Math.round(win/N*100), par=X.parOf(cfg), m=t.length?med(t):0, c={seed,par:Math.max(par,Math.ceil(m*1.25/5)*5),perfect:+(W.perfect/60).toFixed(1),casual:pc,median:+m.toFixed(1)}; const off=pc<lo?lo-pc:pc>hi?(pc-hi)/2:0;
    if(!best||off<best.off) best=Object.assign(c,{off}); if(!off) break; }
  if(!best){ console.log('NONE',L.id); continue; } if(best.off) console.log('  outside its band:',L.id,best.casual+'%'); delete best.off; out[L.id]=best; console.log(L.id,L.name,JSON.stringify(best)); }
fs.writeFileSync(OUT(arg),JSON.stringify(out));
