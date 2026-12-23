// Finds trick-shot seeds: one or two solutions, all of them needing a bounce, and every bubble needed.
// check(X, n, seed) → null, or {n: solutions, path}
function check(X,n,seed){ const R={trick:n,goals:['clear']}, cfg=X.levelCfg(R,seed,n); if(cfg.queue.length!==n) return null; const st=X.newGame(cfg), c=X.counts(st); if(c.left<2*n||!X.trickHope(st)) return null;
  // cheap looks first: no win with direct shots, then count with a coarse aim, then exactly
  if(X.trickSolutions(st,{step:8,direct:true,max:0}).n) return null; const a=X.trickSolutions(st,{step:8,max:2}).n; if(a<1||a>2) return null;
  if(X.trickSolutions(st,{step:1,direct:true,max:0}).n) return null; const e=X.trickSolutions(st,{step:1,max:2}); if(e.n<1||e.n>2) return null;
  // no needle-thin aims: every shot of the stored line has at least 0.8° of room
  const s=X.cloneSt(st); for(const [aim] of e.path){ const o=X.listShots(s,{step:1}).find(x=>x.aim===aim); if(!o||o.n<8) return null; X.shoot(s,aim,0); }
  // finished early means a bubble was spare
  if(s.shots!==n) return null; return e; }
module.exports={check};
if(require.main===module){ const X=require('../tests/lib.js').load(['engine.js','solver.js']), n=+process.argv[2]||3, t=Date.now(); let k=0, f=0; for(;Date.now()-t<15000;k++){ const e=check(X,n,'t'+k); if(e){ f++; if(f<4) console.log('t'+k,e.n,JSON.stringify(e.path)); } } console.log(n,'shots:',f,'of',k,'in 15 s'); }
