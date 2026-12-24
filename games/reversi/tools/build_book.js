// node tools/build_book.js   → src/book.js: our own opening book, from our engine's search of the first 8 moves.
// Positions are stored once for all 8 mirror images; each keeps the moves within 0.8 discs of the best one.
const fs=require('fs'), path=require('path'), cp=require('child_process'), {load}=require('../tests/lib.js'); const X=load(['engine.js','search.js','book.js']);
const DEPTH=8, PLIES=8, CAP=420, SH=process.argv[2];
if(SH!=null){ const keys=JSON.parse(fs.readFileSync(0,'utf8')); process.stdout.write(JSON.stringify(keys.map(k=>{ const r=X.think(X.unpackPos(k),{depth:DEPTH,all:true,fresh:true}); return r.root.map(x=>[x.m,x.s]); }))); }
else (async()=>{ let layer=[X.canon(X.startPos()).key]; const out={};
  for(let ply=0;ply<PLIES&&layer.length;ply++){ const parts=[[],[],[],[]]; layer.forEach((k,i)=>parts[i%4].push(k));
    const res=await Promise.all(parts.map((ks,i)=>new Promise(r=>{ let o=''; const c=cp.spawn(process.execPath,[__filename,i]); c.stderr.pipe(process.stderr); c.stdout.on('data',d=>o+=d); c.on('close',()=>r(JSON.parse(o))); c.stdin.end(JSON.stringify(ks)); })));
    const next=new Map(); parts.forEach((ks,i)=>ks.forEach((k,j)=>{ const ms=res[i][j].sort((a,b)=>b[1]-a[1]), best=ms[0][1]; out[k]=ms.filter(m=>m[1]>=best-80).slice(0,3).map(m=>m[0]);
      for(const [m,s] of ms) if(s>=best-350){ const q=X.unpackPos(k); if(X.makeMove(q,m)) continue; const c=X.canon(q).key; if(!next.has(c)||next.get(c)<s-best) next.set(c,s-best); } }));
    layer=[...next.entries()].filter(([k])=>!out[k]).sort((a,b)=>b[1]-a[1]).slice(0,CAP/PLIES*1.6).map(x=>x[0]); console.log('ply',ply+1,'positions',Object.keys(out).length); }
  const s=Object.entries(out).map(([k,ms])=>k+ms.map(m=>X.PK[m]).join('')).join(',').replace(/'/g,''); const f=path.join(__dirname,'..','src','book.js'), src=fs.readFileSync(f,'utf8');
  fs.writeFileSync(f,src.replace(/const BOOK='.*';/,()=>`const BOOK='${s}';`)); console.log('book',Object.keys(out).length,'positions',s.length,'bytes'); })();
