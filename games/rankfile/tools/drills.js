// node tools/drills.js [count]   makes drill puzzles, proves the fewest shells by full search, and writes them into src/levels.js.
// Kept: puzzles where shooting greedily (nearest keg first, or file by file) wastes shells, so the order matters.
const {load}=require('../tests/lib.js'), X=load(), fs=require('fs'), path=require('path');
const N=+process.argv[2]||29, R=X.rngFrom('RF drills 1'), out=[];
const count=g=>g.join('').replace(/\./g,'').length;
function greedy(rows,pick){ let g=rows,n=0; while(count(g)&&n<60){ let b=null; for(let c=0;c<g[0].length;c++){ const h=X.drillShot(g,c); if(!h) continue; const v=pick(g,h,c); if(!b||v>b[0]) b=[v,h]; } g=b[1]; n++; } return n; }
const size=[[6,3,2],[7,4,3],[7,4,4]];
while(out.length<N){ const i=out.length, [C,Q,K]=i<3?size[i]:size[1+(i%2)]; const g=Array.from({length:Q},()=>Array.from({length:C},()=>X.rnd(R)<.8?'S':'.'));
  for(let j=0;j<K;j++) g[X.rint(R,Q)][X.rint(R,C)]='K'; for(let j=0;j<(i?2:1);j++) g[X.rint(R,Q)][X.rint(R,C)]=X.rnd(R)<.5?'H':'N';
  const rows=g.map(r=>r.join('')); if((rows.join('').match(/K/g)||[]).length<K||count(rows)<10) continue; const s=X.solveDrill(rows,60000); if(!s) continue;
  const most=greedy(rows,(a,b)=>count(a)-count(b)), left=greedy(rows,(a,b,c)=>-c), need=i<3?1:2;
  if(s.n<5||s.n>11||most-s.n<need||left-s.n<2) continue; out.push([rows,s.n]); console.log(i,rows.join(' '),'best',s.n,'biggest-bang',most,'left-to-right',left,'positions',s.seen); }
const f=path.join(__dirname,'..','src','levels.js'); let t=fs.readFileSync(f,'utf8'); t=t.replace(/\/\*DRILLS\*\/[\s\S]*?\/\*END\*\//,()=>'/*DRILLS*/\nconst DRILLS=[\n'+out.map(d=>' '+JSON.stringify(d)).join(',\n')+'];\n/*END*/'); fs.writeFileSync(f,t);
