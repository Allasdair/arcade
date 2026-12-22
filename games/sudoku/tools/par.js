// node tools/par.js  →  re-stamps the par time of all 45 campaign levels in src/levels.js, keeping the same puzzles.
// Bank, Daily and Classic pars are worked out as they are needed; only the levels store theirs. Tune PAR in src/solver.js, then
// run this (tools/build_levels.js would also re-pick the puzzles, because it sorts them partly by par).
const fs=require('fs'), path=require('path');
const X=require('../tests/lib.js').load(); const FILE=path.join(__dirname,'..','src','levels.js');
const tight=par=>Math.max(60,Math.ceil(par*0.8/30)*30); // the same as in tools/build_levels.js
function levelPar(L){ const g=X.geom(L.variant,L.regions), cand=L.notes?{cand:L.notes}:{};
  const par=X.parSeconds(L.variant,X.logicSolve(g,X.toVals(L.givens),3,cand).counts); return L.twist==='tight'?tight(par):par; }
module.exports={levelPar};
if(require.main===module){ let src=fs.readFileSync(FILE,'utf8'); const f=s=>`${Math.floor(s/60)}:${String(s%60).padStart(2,'0')}`;
  for(const L of X.LEVELS){ const par=levelPar(L), re=new RegExp(`(\\{"id":"${L.id}",.*?"par":)\\d+`); if(!re.test(src)) throw new Error(L.id);
    console.log(`${L.id.padEnd(4)}${L.name.padEnd(20)}${L.variant.padEnd(8)} ${L.grade.padEnd(7)} ${f(L.par)} → ${f(par)}`); src=src.replace(re,(m,a)=>a+par); }
  fs.writeFileSync(FILE,src); }
