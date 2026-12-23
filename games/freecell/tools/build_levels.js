// node tools/build_levels.js  →  src/levels.js (+ tests/level_solutions.json, the winning lines the tests replay)
// Needs src/bank.js and tests/bank_solutions.json.gz (tools/build_bank.js). Each level has a fixed deal from the bank, so it
// can be learned. Par moves come from the bank; puzzles get their own, from the position they start at.
const path=require('path'), fs=require('fs'), zlib=require('zlib');
const ROOT=path.join(__dirname,'..'), X=require(path.join(ROOT,'tests','lib.js')).load(['engine.js','solver.js','bank.js','core.js']);
const SOLS=JSON.parse(zlib.gunzipSync(fs.readFileSync(path.join(ROOT,'tests','bank_solutions.json.gz'))));
const CAMPS=[{name:'Open Cells',xp:6,bonus:75},{name:'Tight Cells',xp:10,bonus:150},{name:'Last Cell',xp:15,bonus:225}];
// [name, cells, difficulty, extra]. extra: undo, moveLimit (× par), puzzle, final, pick: 'short' (lowest par) or 'long' (highest)
const R=[[
 ['First Deal',4,'easy',{pick:'short'}],['Empty Column',4,'easy',{pick:'short'}],['Running Order',4,'easy'],['Three Will Do',3,'medium',{pick:'short'}],['Easy Does It',4,'easy'],
 ['Middle Ground',4,'medium',{pick:'short'}],['Three Takebacks',4,'easy',{undo:3}],['One Short',3,'medium'],['Long Way Round',4,'medium'],['Turning Point',4,'medium',{puzzle:3}],
 ['Buried Aces',4,'medium'],['Less Is More',3,'medium'],['Steady Hands',4,'medium',{pick:'long'}],['Count Your Moves',4,'medium',{moveLimit:1.25}],['Closing Time',4,'hard',{final:1}]],[
 ['Elbow Room',4,'medium'],['Second Look',4,'medium',{pick:'long'}],['Close Quarters',4,'hard',{pick:'short'}],['Missing Cell',3,'hard',{pick:'short'}],['Squeeze',4,'hard'],
 ['Breathing Space',3,'medium',{pick:'long'}],['Three Lifelines',4,'medium',{undo:3}],['Tight Corner',3,'hard'],['Deep Stack',4,'hard'],['Fork in the Road',4,'hard',{puzzle:3}],
 ['Narrow Passage',3,'hard'],['Pair of Cells',2,'hard',{pick:'short'}],['Slow Burn',4,'hard',{pick:'long'}],['On a Budget',4,'medium',{moveLimit:1.25}],['The Vice',3,'expert',{final:1}]],[
 ['High Wire',4,'hard'],['Cold Start',4,'hard',{pick:'long'}],['Thin Margins',3,'hard'],['Two to Go',2,'hard'],['Every Last Cell',4,'expert',{pick:'short'}],
 ['Pressure Drop',3,'hard',{pick:'long'}],['No Going Back',4,'hard',{undo:0,pick:'short'}],['Bare Minimum',2,'expert',{pick:'short'}],['Knife Edge',3,'expert'],['The Only Way',4,'expert',{puzzle:2}],
 ['Iron Nerve',4,'expert'],['Solitary Cell',1,'expert',{pick:'short'}],['Hanging by a Thread',3,'expert',{pick:'long'}],['Exact Change',4,'hard',{moveLimit:1.15}],['Last Cell Standing',2,'expert',{final:1}]]];

const used=new Set(), LEVELS=[], LSOL={};
// How many different moves there are, and which of them still win. Null if any can't be settled, or as soon as
// more than `most` of them win.
function choices(st,most){ const all=X.legalMoves(st); let win=0; for(const m of all){ const g=X.cloneSt(st); X.move(g,m.from,m.to); const r=X.winCheck(g,30000).result; if(r==='unknown'||(r==='yes'&&++win>most)) return null; } return {n:all.length,win}; }
// A turning point: play the deal the way a careless person might, but with a safety net: a move that would lose the game
// isn't made, and the next idea is tried instead. Those are the moments worth a look. One qualifies with at least 8 moves
// to choose from, only a few of them still winning (`most`: 3, or 2 in the last campaign), and a fair way still to go.
function turningPoint(e,cells,rnd,most){ const st=X.newGame(e.n,{cells}); let setup='';
  for(let k=0;k<45;k++){ for(let m;(m=X.nextSafe(st));){ setup+=X.encMove(st,m); X.move(st,m.from,m.to); }
    if(st.won||X.canAutoComplete(st)) return null;
    const ideas=X.legalMoves(st).map(m=>({m,v:rnd()*4+(m.to.k==='f'?5:m.to.k==='c'?0:st.cols[m.to.i].length?3:1.5)})).sort((a,b)=>b.v-a.v); let next=null, trap=0;
    for(const {m} of ideas){ const g=X.cloneSt(st); X.move(g,m.from,m.to); const r=X.winCheck(g,30000); if(r.result==='yes'){ next=m; if(r.cost<14) return null; break; } if(r.result==='unknown') return null; trap++; }
    if(!next) return null; if(trap&&setup.length>=20&&ideas.length>=8){ const at=choices(st,most); if(at) return {at,setup}; }
    setup+=X.encMove(st,next); X.move(st,next.from,next.to); }
  return null; }
R.forEach((rows,camp)=>rows.forEach(([name,cells,grade,ex],i)=>{ ex=ex||{}; const id=`c${camp+1}-${String(i+1).padStart(2,'0')}`;
  const pool=X.classicPool({cells,grade}).filter(e=>!used.has(e.n)).sort((a,b)=>a.par[cells]-b.par[cells]||a.n-b.n), q=pool.length;
  const span=ex.final?[q-1,q]:ex.pick==='short'?[0,q*.15]:ex.pick==='long'?[q*.75,q*.95]:[q*.25,q*.7]; // finales take the longest solution there is
  const rnd=X.rngFor('FCL1|'+id); let e, pz=null; do e=pool[Math.floor(span[0]+rnd()*(span[1]-span[0]))]; while(ex.puzzle&&!(pz=turningPoint(e,cells,rnd,ex.puzzle)));
  used.add(e.n); let par=e.par[cells], line=SOLS[e.n+'|'+cells];
  if(pz){ const st=X.newGame(e.n,{cells}); X.playActions(st,pz.setup); const p=X.findPar(st); par=p.par; line=p.line.join(''); }
  const L={id,camp,n:i+1,name,type:pz?'puzzle':ex.final?'final':ex.undo!=null||ex.moveLimit?'twist':'std',cells,need:e.need,grade,deal:e.n,par,parTime:X.parTimeOf(grade,cells,par),
    undo:ex.undo==null?null:ex.undo,moveLimit:ex.moveLimit?Math.ceil(par*ex.moveLimit):null}; if(pz) L.puzzle=pz.setup;
  LEVELS.push(L); LSOL[id]=line;
  console.log(id,name.padEnd(20),L.type.padEnd(6),cells+' cells',grade.padEnd(6),'deal',e.n,'par',par,X.fmtTime(L.parTime*1000)+(L.moveLimit?' limit '+L.moveLimit:'')+(L.undo!=null?' undo '+L.undo:'')+(pz?` ${pz.at.win} of ${pz.at.n} moves win`:'')); }));
fs.writeFileSync(path.join(ROOT,'src','levels.js'),`// Generated by tools/build_levels.js — do not edit by hand (change the recipes there and rerun).
// Three campaigns of 15 levels (Sweep's design), each with a fixed deal from the bank.
// type: std | twist (an undo or move limit) | puzzle (a game in progress: \`puzzle\` lists the moves already played) | final.
const CAMPS=${JSON.stringify(CAMPS)};
const LEVELS=[
${LEVELS.map(L=>' '+JSON.stringify(L)).join(',\n')}];
// the game's starting state for a level (a puzzle starts part-way through, with its move count at 0)
function levelGame(L){ const st=newGame(L.deal,{cells:L.cells,undo:L.undo,moveLimit:L.moveLimit});
  if(L.puzzle){ playActions(st,L.puzzle); st.moves=0; st.hist=[]; st.full=false; } return st; }
`);
fs.writeFileSync(path.join(ROOT,'tests','level_solutions.json'),JSON.stringify(LSOL)); console.log('levels.js written',LEVELS.length);
