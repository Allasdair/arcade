// Re-measure campaign par times: deals N boards per level and prints the median par (what `par:` in src/camp.js should be).
// Usage: node tools/measure_pars.js [boards per level, default 200]
const E=require('../src/engine.js'); Object.assign(globalThis,E); const C=require('../src/camp.js');
const N=+process.argv[2]||200, med=a=>{ a=[...a].sort((x,y)=>x-y); return a[a.length>>1]; }, clock=t=>`${Math.floor(t/60)}:${String(t%60).padStart(2,'0')}`;
const deal=sp=>{ const g=new E.Classic(sp.W,sp.H,sp.M,sp.mask,{accept:sp.accept}); let s; do{ s=Math.floor(Math.random()*sp.W*sp.H); }while(sp.mask&&!sp.mask[s]); g.click(s%sp.W,Math.floor(s/sp.W)); return g; };
C.CAMPS.forEach((Cp,ci)=>Cp.levels.forEach((L,li)=>{ const sp=C.levelSpec(ci,li,false), p=[];
  for(let t=0;t<(L.puzzle?Math.min(N,80):N);t++){
    if(L.puzzle){ const pz=E.makePuzzle(sp.W,sp.H,sp.M,{mask:sp.mask,accept:sp.accept}); if(!pz) continue; const g=new E.Classic(sp.W,sp.H,sp.M,sp.mask); g.setMines(pz.mines);
      let fl=0; for(const v of pz.mk) fl+=v; const full=E.bbbv(g), rem=E.bbbv(g,pz.rev);
      p.push(E.boardPar(g,pz.rev,{pair:Math.max(1,Math.round(pz.stats.pair*rem/Math.max(1,full))),count:pz.stats.count},sp.M-fl)); }
    else p.push(E.boardPar(deal(sp))); }
  const m=med(p); console.log(`${Cp.id[0].toUpperCase()}${li+1}`.padEnd(4),L.n.padEnd(15),'stored',clock(sp.par).padStart(5),' measured',clock(m).padStart(5),m===sp.par?'':'  ← differs'); }));
