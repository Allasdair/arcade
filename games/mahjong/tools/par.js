// node tools/par.js  →  re-stamps every par time in src/levels.js (45 campaign levels, 360 Daily boards)
// The boards themselves don't change. Par comes from the player model in src/solver.js: tune PARM there, then run this.
const fs=require('fs'), path=require('path');
const {load}=require('../tests/lib.js'); const X=load(['layouts.js','engine.js','solver.js','levels.js','core.js']);
const FILE=path.join(__dirname,'..','src','levels.js');
function levelPar(Lv){ const L=X.layoutById(Lv.lid), g=X.generate(L,Lv.diff,Lv.seed,Lv.trap), cfg=X.levelCfg(Lv);
  return X.estimatePar(L,g.faces,cfg.gone||new Array(L.n).fill(0),Lv.seed,{fog:!!Lv.fog,shuffles:Lv.shuffles!==0,puzzle:Lv.type==='puzzle'}); }
function dailyPar(key,e){ const diff=key.split('|')[0], L=X.LAYOUTS[e[0]], seed=`MJD|${key}|${e[1]}`, g=X.generate(L,diff,seed,e[2]/100);
  return X.estimatePar(L,g.faces,new Array(L.n).fill(0),seed,{}); }
module.exports={levelPar,dailyPar};
if(require.main===module){ const fmt=s=>`${Math.floor(s/60)}:${String(s%60).padStart(2,'0')}`;
  const levels=X.LEVELS.map(Lv=>{ const par=levelPar(Lv); console.log(`${Lv.id.padEnd(4)}${Lv.name.padEnd(20)} ${fmt(Lv.par)} → ${fmt(par)}`); return Object.assign({},Lv,{par}); });
  const daily={}; for(const key in X.DAILY_LISTS){ daily[key]=X.DAILY_LISTS[key].map(e=>[e[0],e[1],e[2],dailyPar(key,e)]);
    const p=daily[key].map(e=>e[3]).sort((a,b)=>a-b); console.log(`daily ${key}: ${fmt(p[0])} to ${fmt(p[p.length-1])}, median ${fmt(p[p.length>>1])}`); }
  let src=fs.readFileSync(FILE,'utf8');
  src=src.replace(/const LEVELS=\[[\s\S]*?\];\n/,()=>`const LEVELS=${JSON.stringify(levels).replace(/\},\{/g,'},\n{')};\n`)
    .replace(/const DAILY_LISTS=\{.*\};\n/,()=>`const DAILY_LISTS=${JSON.stringify(daily)};\n`)
    .replace('[layout index, seed number, trap×100]','[layout index, seed number, trap×100, par seconds]');
  fs.writeFileSync(FILE,src); }
