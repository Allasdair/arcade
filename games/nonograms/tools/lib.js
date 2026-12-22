// Shared by the tools: loads the engine sources, reads and writes the picture files, and makes pictures solvable.
const fs=require('fs'), path=require('path'), T=require('../tests/lib.js');
const ROOT=path.join(__dirname,'..'), PICS=path.join(ROOT,'pictures');
const X=T.load(['engine.js','solver.js']);
X.shuffleIn=(a,r)=>{ for(let i=a.length-1;i>0;i--){ const j=Math.floor(r()*(i+1)); [a[i],a[j]]=[a[j],a[i]]; } return a; };
// ---------- picture files ----------
// "# key | Name | WxH | source | palette (hex, comma separated)" then one row per line:
//   .    empty, no colour        A…H  filled, palette colour 1…8        a…h  empty in the puzzle, coloured in the finished picture
function readPics(file){ const out=[]; let p=null;
  for(const line of fs.readFileSync(file,'utf8').split('\n')){ if(line.startsWith('# ')){ const [key,name,size,src,pal]=line.slice(2).split('|').map(s=>s.trim()), [C,R]=size.split('x').map(Number); p={key,name,C,R,src,pal:pal.split(','),rows:[],file:path.basename(file)}; out.push(p); }
    else if(p&&line.trim()) p.rows.push(line.trim()); }
  for(const q of out){ q.cells=q.rows.join(''); q.sol=[...q.cells].map(ch=>ch>='A'&&ch<='Z'?'1':'0').join(''); } return out; }
const picText=p=>`# ${p.key} | ${p.name} | ${p.C}x${p.R} | ${p.src} | ${p.pal.join(',')}\n${p.rows.join('\n')}\n`;
const allPics=()=>fs.readdirSync(PICS).filter(f=>f.endsWith('.txt')&&f!=='fluent.txt').sort().flatMap(f=>readPics(path.join(PICS,f)));

// ---------- fewest flips that make a picture line-solvable ----------
// sol: '0'/'1' string. sure (optional): 0 … 1 per cell, how much a flip there would hurt the picture. Returns {sol, flips:[cells]} or null.
function fixPicture(sol,R,C,sure,limit){ const N=R*C; limit=limit||Math.max(1,Math.floor(N*.04)); let s=[...sol], flips=[];
  const run=a=>{ const str=a.join(''), r=X.solveLines(X.cluesOf(str,R,C),R,C); let u=[]; if(!r.solved) for(let i=0;i<N;i++) if(!((r.F[(i/C)|0]|r.X[(i/C)|0])>>(i%C)&1)) u.push(i); return u; };
  let u=run(s);
  while(u.length&&flips.length<limit){ const cand=new Set(u); for(const i of u){ const r=(i/C)|0, c=i%C; if(r) cand.add(i-C); if(r<R-1) cand.add(i+C); if(c) cand.add(i-1); if(c<C-1) cand.add(i+1); }
    let best=null; for(const i of cand){ if(flips.includes(i)) continue; s[i]=s[i]==='1'?'0':'1'; const v=run(s), sc=v.length+(sure?sure[i]*4:1); s[i]=s[i]==='1'?'0':'1'; if(!best||sc<best.sc) best={i,v,sc}; }
    if(!best) return null; s[best.i]=s[best.i]==='1'?'0':'1'; flips.push(best.i); u=best.v; }
  return u.length?null:{sol:s.join(''),flips}; }
const analyse=(sol,R,C,start)=>{ const cl=X.cluesOf(sol,R,C), r=X.solveLines(cl,R,C,start); return {solved:r.solved,n:r.n,effort:X.effortOf(r.n,R,C),grade:X.gradeOf(r.n,R,C),par:X.parSeconds(r.steps,cl,R,C),steps:r.steps,cl}; };
module.exports={ROOT,PICS,X,readPics,picText,allPics,fixPicture,analyse};
