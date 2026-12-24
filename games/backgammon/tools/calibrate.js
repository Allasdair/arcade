// Matches between neighbouring strengths: node tools/calibrate.js [games per pairing=2000] [pairings, e.g. 1-2,4-5]
// Single games without the cube, each opening played by both sides in turn. Runs one process per part.
// SET=5:deep:0,4:noise:.1 tries other settings; 5:deep:0 is a quicker, slightly weaker Titan.
const {load}=require('../tests/lib.js'), {fork}=require('child_process');
if(process.argv[2]==='run'){ const B=load(); (process.env.SET||'').split(',').filter(Boolean).forEach(x=>{ const [l,k,v]=x.split(':'); B.STRENGTHS[l][k]=+v; }); const [,,,a,b,n,from]=process.argv.map(Number), T0=Date.now(); let w=0, pts=0, turns=0; for(let i=0;i<n;i++){ const g={len:0,cube:false,ev:[]}, r=playGame(B,g,`CAL${a}-${b}-${from+(i>>1)}`,i%2?[b,a]:[a,b]); const hi=i%2?0:1; if(r.winner===hi) w++; pts+=(r.winner===hi?1:-1)*r.last.mult; turns+=r.turns.length; }
  process.send({w,pts,n,turns,t:Date.now()-T0}); process.exit(0); }
// plays g to the end with strengths lv[0] (Light) and lv[1] (Dark); stop(st) ends it early
function playGame(B,g,seed,lv,stop){ const st=B.stateOf(g); for(let k=0;k<4000&&!st.over;k++){ if(stop&&stop(st)) break; let e; if(st.phase==='open'||st.phase==='end'){ const d=B.openingAt(seed,st.rolls); e='o'+d[0]+d[1]; }
    else if(st.phase==='roll'){ if(B.canDouble(st)&&B.runGen(B.chooseCube(st.pos,st.side,B.ctxOf(st,st.side),lv[st.side],false))) e='D'; else { const d=B.rollAt(seed,st.rolls); e='r'+d[0]+d[1]; } }
    else if(st.phase==='dbl') e=B.runGen(B.chooseCube(st.pos,st.side,B.ctxOf(st,st.side),lv[1-st.side],true))?'T':'P'; else e='m'+B.posId(B.runGen(B.choosePlay(st.pos,st.side,st.dice,B.ctxOf(st,st.side),lv[st.side])).p);
    g.ev.push(e); B.applyEv(st,e); } return st; }
module.exports={playGame};
if(require.main===module&&process.argv[2]!=='run'){ const n=+process.argv[2]||2000, pairs=(process.argv[3]||'1-2,2-3,3-4,4-5').split(',').map(x=>x.split('-').map(Number)), parts=4, jobs=[]; const res={};
  for(const [a,b] of pairs) for(let k=0;k<parts;k++) jobs.push([a,b,Math.ceil(n/parts/2)*2,k*n]); const next=()=>{ const j=jobs.shift(); if(!j) return; const c=fork(__filename,['run',...j]); c.on('message',m=>{ const k=j[0]+'-'+j[1], r=res[k]||(res[k]={w:0,n:0,pts:0,parts:0}); r.w+=m.w; r.n+=m.n; r.pts+=m.pts; if(++r.parts===parts) console.log(`${j[1]} against ${j[0]}: wins ${(100*r.w/r.n).toFixed(1)}% of ${r.n} (± ${(100/Math.sqrt(r.n)).toFixed(1)}), ${(r.pts/r.n).toFixed(3)} points a game`); }); c.on('exit',next); }; for(let i=0;i<4;i++) next(); }
