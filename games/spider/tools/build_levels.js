// node tools/build_levels.js  →  src/levels.js
// Needs src/bank.js (tools/build_bank.js). Each level has a fixed deal from the bank, so it can be learned. Par comes from the
// bank; puzzles get their own, from the position they start at.
const path=require('path'), fs=require('fs');
const ROOT=path.join(__dirname,'..'), X=require(path.join(ROOT,'tests','lib.js')).load(['engine.js','solver.js','bank.js','core.js']);
const CAMPS=[{name:'One Suit',suits:1,xp:6,bonus:75},{name:'Two Suits',suits:2,xp:10,bonus:150},{name:'Four Suits',suits:4,xp:15,bonus:225}];
// [name, length, difficulty, extra]. extra: open, undo, moveLimit (× par), puzzle, final (the hardest deal of its group)
const R=[[
 ['First Thread','short','easy'],['Loose Ends','short','easy'],['Clear a Path','short','medium'],['Lights On','short','easy',{open:1}],['The Long Loom','full','easy'],
 ['Steady Spinning','full','easy'],['Three Knots','short','easy',{undo:3}],['Glass Table','full','medium',{open:1}],['Woven Tight','full','medium'],['Last Strands','full','medium',{puzzle:1}],
 ['Tangle','full','medium'],['See-Through','full','hard',{open:1}],['Snag','full','hard'],['Short Spool','short','easy',{moveLimit:1.25}],['Single Strand','full','hard',{final:1}]],[
 ['Red and Black','short','easy'],['Crossed Threads','short','medium'],['Two by Two','full','easy'],['Plain Sight','short','medium',{open:1}],['Double Weave','full','easy'],
 ['Undertow','full','medium'],['Three Stitches','short','easy',{undo:3}],['Open Loom','full','medium',{open:1}],['Mixed Company','full','medium'],['The Needle\'s Eye','full','medium',{puzzle:1}],
 ['Knotted','full','hard'],['Nothing Hidden','full','hard',{open:1}],['Frayed','full','hard'],['Measured Thread','short','easy',{moveLimit:1.25}],['Duet','full','hard',{final:1}]],[
 ['Four Corners','short','easy'],['Patchwork','short','easy'],['Many Colours','short','medium'],['Lantern Light','short','easy',{open:1}],['Cross-Stitch','short','medium'],
 ['The Great Web','full','easy'],['Three Second Thoughts','short','medium',{undo:3}],['Clear Glass','short','hard',{open:1}],['Slow Weaving','full','easy'],['One Way Out','full','medium',{puzzle:1}],
 ['Gordian','short','hard'],['Moonlit','full','medium',{open:1}],['Silk and Iron','full','medium'],['Tight Budget','short','medium',{moveLimit:1.25}],['The Weaver','full','hard',{final:1}]]];
const NEED=5; // a puzzle has at least this many moves to choose from
// A turning point: follow the stored line past the last deal and look for a position with exactly one empty column where most
// moves lose. The proof has to settle every choice, so what the level says about it is certain.
function puzzleIn(e){ const st=X.dealGame(e), line=X.readLine(e.n,e,e.line); let best=null;
  for(let k=0;k<line.length-9;k++){ if(k) X.play(st,line[k-1]); if(st.stock.length||X.emptyCols(st)!==1||line.length-k>45) continue; const all=X.legalMoves(st); if(all.length<NEED) continue;
    let win=0, sure=true; const most=all.length*.4; for(const m of all){ const g=X.cloneSt(st); X.play(g,m); const r=X.checkAll(g,[20],5000).result; if(r==='yes'){ if(++win>most) break; } else if(r!=='no'){ sure=false; break; } }
    if(!sure||!win||win>most) continue; const left=line.length-k, v=win/all.length-Math.min(left,30)/100; if(!best||v<best.v) best={v,k,win,n:all.length}; }
  return best; }
const used=new Set(), LEVELS=[], keyOf=e=>e.suits+e.len+e.n;
R.forEach((rows,camp)=>rows.forEach(([name,len,grade,ex],i)=>{ ex=ex||{}; const id=`c${camp+1}-${String(i+1).padStart(2,'0')}`, suits=CAMPS[camp].suits, rnd=X.rngFor('SPL1|'+id);
  // the first levels of a campaign take the easier half of their group
  const pool=X.classicPool({suits,len,grade}).filter(e=>!used.has(keyOf(e))), q=pool.length, span=i<3&&!ex.final?q*.5:q; let e, pz=null;
  if(ex.final) e=pool[q-1]; else if(ex.puzzle){ let top=null; for(let k=0,found=0;k<120&&found<4;k++){ const c=pool[Math.floor(rnd()*q)], z=puzzleIn(c); if(z){ found++; if(!top||z.v<top.z.v) top={c,z}; } } if(!top) throw new Error('no puzzle found for '+id); e=top.c; pz=top.z; } else e=pool[Math.floor(rnd()*span)];
  used.add(keyOf(e)); let par=e.par; const L={id,camp,n:i+1,name,type:pz?'puzzle':ex.final?'final':ex.undo!=null||ex.moveLimit?'twist':'std',suits,len,grade,open:!!ex.open,deal:e.n};
  if(pz){ const st=X.dealGame(e); X.readLine(e.n,e,e.line).slice(0,pz.k).forEach(m=>X.play(st,m)); let line=null; for(const w of [20,60,160]){ const B=X.runAll(X.makeBeam(st,{width:w})); if(B.line&&(!line||B.line.length<line.length)) line=B.line; }
    if(!line) line=X.readLine(e.n,e,e.line).slice(pz.k); st.hist=[]; par=X.parFrom(line.length); L.skip=pz.k; L.win=X.writeFrom(st,line); }
  Object.assign(L,{par,parTime:X.parTimeOf(suits,par),undo:ex.undo==null?null:ex.undo,moveLimit:ex.moveLimit?Math.ceil(par*ex.moveLimit):null}); LEVELS.push(L);
  console.log(id,name.padEnd(22),L.type.padEnd(6),suits,len.padEnd(5),grade.padEnd(6),'deal',e.n,'par',par,X.fmtTime(L.parTime*1000)+(L.moveLimit?' limit '+L.moveLimit:'')+(pz?` ${pz.win} of ${pz.n} moves win`:'')); }));
fs.writeFileSync(path.join(ROOT,'src','levels.js'),`// Generated by tools/build_levels.js — do not edit by hand (change the recipes there and rerun).
// Three campaigns of 15 levels (Sweep's design), each with a fixed deal from the bank.
// type: std | twist (an undo or move limit) | puzzle (a game in progress: the first \`skip\` moves of the deal's stored line have
// been played, and \`win\` is a way to finish it, in the same format) | final.
const CAMPS=${JSON.stringify(CAMPS)};
const LEVELS=[
${LEVELS.map(L=>' '+JSON.stringify(L)).join(',\n')}];
// the game's starting state for a level (a puzzle starts part-way through, with its move count at 0)
function levelGame(L){ const st=newGame(L.deal,{suits:L.suits,len:L.len,open:L.open,undo:L.undo,moveLimit:L.moveLimit});
  if(L.skip){ const e=bankFind(L.deal,L.suits,L.len); readLine(e.n,e,e.line).slice(0,L.skip).forEach(m=>play(st,m)); st.moves=0; st.hist=[]; st.early=st.late=false; } return st; }
`); console.log('levels.js written',LEVELS.length);
