// node tests/warning.js [seed]   Is "can't be won from here" ever wrong? About a minute; different seeds try different games.
// A second search, written separately and as simply as possible: one card at a time, no safe-card rule, no run moves, no
// ordering, just every position that can be reached. Positions come from games played carelessly until they're won or lost.
// 'no' answers must match it; 'yes' answers must come with a line that replays to a win. Positions too big for the simple
// search are counted, not hidden.
const X=require('./lib.js').load(['engine.js','solver.js']), seed=process.argv[2]||'1', CAP=150000, SECONDS=50;
function simple(st){ const nc=st.cfg.cells, key=(cols,cells)=>cols.map(c=>c.join('.')).sort().join('/')+'|'+cells.slice().sort((a,b)=>a-b).join('.'), seen=new Set();
  const Q=[[st.cols.map(c=>c.slice()),st.cells.filter(c=>c>=0)]]; seen.add(key(...Q[0]));
  const red=c=>c>=13&&c<39;
  while(Q.length){ const [cols,cells]=Q.pop(), left=[...cols.flat(),...cells]; if(!left.length) return 'yes'; if(seen.size>CAP) return 'big';
    const put=(a,b)=>{ const k=key(a,b); if(!seen.has(k)){ seen.add(k); Q.push([a,b]); } };
    const send=(c,cs,xs,from)=>{ if(!left.some(o=>o<c&&Math.floor(o/13)===Math.floor(c/13))) put(cs,xs); let empty=false;
      for(let i=0;i<8;i++){ if(i===from) continue; const t=cs[i][cs[i].length-1]; if(t===undefined){ if(empty) continue; empty=true; } else if(t%13!==c%13+1||red(t)===red(c)) continue; put(cs.map((x,j)=>j===i?x.concat(c):x),xs); } };
    for(let i=0;i<8;i++) if(cols[i].length){ const c=cols[i][cols[i].length-1], cs=cols.map((x,j)=>j===i?x.slice(0,-1):x); send(c,cs,cells,i); if(cells.length<nc) put(cs,cells.concat(c)); }
    cells.forEach((c,i)=>send(c,cols,cells.filter((_,j)=>j!==i),-1)); }
  return 'no'; }
const t0=Date.now(), rnd=X.rngFor('warning'+seed), n={yes:0,no:0,big:0,quiet:0,wrong:0}; let games=0;
while(Date.now()-t0<SECONDS*1000){ const st=X.newGame(1+Math.floor(rnd()*X.DEAL_MAX),{cells:1+games%4}); games++; let no=0;
  for(let k=0;k<70&&no<3;k++){ const lm=X.legalMoves(st); if(!lm.length||X.canAutoComplete(st)) break; let best=null, top=-1; for(const m of lm){ const v=rnd()*4+(m.to.k==='f'?5:m.to.k==='c'?0:st.cols[m.to.i].length?3:1.5); if(v>top){ top=v; best=m; } }
    X.move(st,best.from,best.to); X.safeAll(st); if(st.won) break; if(k<8) continue; const r=X.winCheck(st,100000);
    if(r.result==='unknown') n.quiet++; else if(r.result==='yes'){ const g=X.cloneSt(st); X.playActions(g,r.solution); while(X.autoStep(g)); if(g.won) n.yes++; else n.wrong++; }
    else { no++; const s=simple(st); if(s==='no') n.no++; else if(s==='big') n.big++; else { n.wrong++; console.log('  WRONG',X.snap(st),st.cfg.cells); } } } }
console.log(`${n.wrong?'FAILED':'ok'}: seed ${seed}, ${games} games · ${n.yes} "can be won" replayed to a win, ${n.no} "can't" confirmed, ${n.big} too big to double-check, ${n.quiet} left unanswered, ${n.wrong} wrong`); process.exit(n.wrong?1:0);
