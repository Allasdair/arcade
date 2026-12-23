// Builds the puzzle bank from our own engine's games. No outside puzzle source.
//   node tools/build_puzzles.js mine <seed> <seconds> <out.json>   self-play, keeps positions with a proven goal (run a few in parallel)
//   node tools/build_puzzles.js small <seed> <seconds> <out.json>  endings: random small positions, for traps, wins and saves
//   node tools/build_puzzles.js pack <a.json> <b.json> …           grades, removes near-duplicates → src/puzzles.js
// A position is kept when the goal is forced against every reply, exactly one first move works, at least one natural
// move fails, and a deeper search of the final position still likes the solver's side.
const fs=require('fs'), path=require('path'), {load}=require('../tests/lib.js'); const X=load(['engine.js','endgame.js','search.js','solve.js']); X.egEnsure();
const {DARK}=X, pop=X.pop, MODE=process.argv[2];
const rev=x=>X.rev32(x);
// the same puzzle seen from the other side (turned round, colours swapped)
const canon=p=>{ const me=p.b[p.side], op=p.b[p.side^1]; return p.side===DARK?[me>>>0,op>>>0,p.k>>>0]:[rev(me)>>>0,rev(op)>>>0,rev(p.k)>>>0]; };
function facts(p0,line){ const p=X.clonePos(p0), s=p.side; let given=0,taken=0,quiet=0,tempt=0,kings=pop(p.k&p.b[s]),moves=0,choice=0;
  for(const id of line){ const ms=X.legalMoves(p), m=X.byId(p,id,ms); if(p.side===s){ moves++; taken+=m.n; if(!m.c) quiet++; if(ms.length>1) choice++; } else given+=m.n; X.makeMove(p,m); }
  return {given,taken,quiet,moves,choice,kings,end:p}; }
// how many wrong first moves look natural: a quick 3-ply look likes them about as much as the right one
function tempting(p,right){ X.ttClear(); const r=X.think(p,{depth:3,all:true,qlim:1}); const good=r.root.find(x=>x.m.id===right); return r.root.filter(x=>x.m.id!==right&&x.s>=good.s-25).length; }
if(MODE==='mine'||MODE==='small'){ const SM=MODE==='small'; const seed=process.argv[3], until=Date.now()+1000*+process.argv[4], out=[], seen=new Set(), r=X.rngFor('mine|'+seed), cnt={}; let games=0;
  const W={shot:[2,3,4,5,6],crown:[2,3,4,5],trap:[2,3,4],end:[2,3,4,5]};
  const add=(p,goal,n,line,extra)=>{ const key=goal.k+canon(p).join(); if(seen.has(key)) return; seen.add(key); const f=facts(p,line); out.push(Object.assign({fen:X.toFEN(p),k:goal.k,g:goal.g||0,n,line,given:f.given,taken:f.taken,quiet:f.quiet,choice:f.choice,kings:f.kings,pieces:pop(p.b[0]|p.b[1]),tempt:tempting(p,line[0]),legal:X.legalMoves(p).length},extra||{})); const c=goal.k+n; cnt[c]=(cnt[c]||0)+1; };
  const tryPos=p=>{ const ms=X.legalMoves(p); if(ms.length<2) return; const tot=pop(p.b[0]|p.b[1]), me=p.b[p.side], op=p.b[p.side^1]; if(!op) return;
    // the only moves that hold a draw (from the exact table, one capture above it)
    if(tot<=3){ const e=X.egLook(p); if(e&&e.win===null&&pop(me)<=pop(op)){ const ok=ms.filter(m=>{ const q=X.clonePos(p); X.makeMove(q,m); return X.egLook(q)?X.egLook(q).win===null:false; }); if(ok.length===1&&ms.length>=2) saveLine(p); } }
    if(tot>=4&&!SM){ let best=null; // material shots: the biggest gain that has a single right first move
      for(const g of [1,2,3]){ const s=X.solve(p,{k:'shot',g},tot<=10?6:5); if(!s.n) break; if(s.n>=2) best={g,s}; else best=null; }
      if(best){ const goal={k:'shot',g:best.g}, n=best.s.n, w=X.workingMoves(p,goal,n); if(w.length===1){ const line=X.solutionLine(p,goal,n); if(line){ const f=facts(p,line); if(f.given>=1){ X.ttClear(); const v=X.think(f.end,{depth:9}), sc=f.end.side===p.side?v.score:-v.score; if(sc>=60) add(p,goal,n,line); } } } } }
    if(!SM){ const goal={k:'crown'}, close=p.side===DARK?(me&~p.k&0xFFF000&-1)|(me&~p.k&0xF000000):(me&~p.k&0xFFF0); if(close&&X.solve(p,{k:'shot',g:1},2).n===0){ const s=X.solve(p,goal,4); if(s.n>=2){ const w=X.workingMoves(p,goal,s.n); if(w.length===1){ const line=X.solutionLine(p,goal,s.n); if(line){ const f=facts(p,line); X.ttClear(); const v=X.think(f.end,{depth:9}), sc=f.end.side===p.side?v.score:-v.score; if(sc>=20&&(f.given>=1||s.n>=3)) add(p,goal,s.n,line); } } } } }
    if(tot<=9){ const s=X.solve(p,{k:'trap'},tot<=5?5:4); if(s.n>=2){ const w=X.workingMoves(p,{k:'trap'},s.n); if(w.length===1){ const line=X.solutionLine(p,{k:'trap'},s.n); if(line){ const f=facts(p,line); if(f.end.b[f.end.side]) add(p,{k:'trap'},s.n,line); else if(tot<=6) add(p,{k:'end'},s.n,line); } } } } };
  // a run of only-moves: at every turn exactly one move holds the draw
  const saveLine=p0=>{ const p=X.clonePos(p0), line=[]; let own=0; for(let k=0;k<9;k++){ const ms=X.legalMoves(p); if(p.side===p0.side){ const ok=ms.filter(m=>{ const q=X.clonePos(p); X.makeMove(q,m); const e=X.egLook(q); return e&&e.win===null; }); if(ok.length!==1||(ms.length<2&&own>0&&ms.length!==1)) break; line.push(ok[0].id); X.makeMove(p,ok[0]); own+=ms.length>1?1:0; if(own>=3) break; }
        else { let best=null,bv=-1; for(const m of ms){ const q=X.clonePos(p); X.makeMove(q,m); const e=X.egLook(q); if(!e||e.win!==null) continue; const n=X.legalMoves(q), ok=n.filter(z=>{ const u=X.clonePos(q); X.makeMove(u,z); const y=X.egLook(u); return y&&y.win===null; }).length, v=(ok===1?50:0)+n.length; if(v>bv){ bv=v; best=m; } } if(!best) break; line.push(best.id); X.makeMove(p,best); } }
    while(line.length&&line.length%2===0) line.pop(); if(own>=1) add(p0,{k:'save'},(line.length+1)/2,line); };
  // extra endings: random small positions, so the last themes aren't short
  const small=()=>{ const u=r(), n=u<.35?3:4+Math.floor(r()*6), mk=n<=3?.6:r()*.6; let d=0,l=0,k=0; for(let i=0;i<n;i++){ let s; do s=Math.floor(r()*32); while((d|l)&(1<<s)); const dark=i===0?true:i===1?false:r()<.55; if(dark) d|=1<<s; else l|=1<<s; if(r()<mk||(dark?s>27:s<4)) k|=1<<s; } return X.mkPos(d,l,k,r()<.5?0:1); };
  if(SM) while(Date.now()<until) tryPos(small());
  else while(Date.now()<until){ games++; const p=X.fromFEN(X.START_FEN); X.ttClear(); const a=2+Math.floor(r()*3), b=2+Math.floor(r()*3);
    for(let i=0;i<130&&Date.now()<until;i++){ if(X.gameStatus(p).over) break; if(i>5) tryPos(p); X.makeMove(p,X.computerMove(p,p.side?a:b,r).move); } }
  fs.writeFileSync(process.argv[5],JSON.stringify(out)); console.log(seed,'games',games,'kept',out.length,JSON.stringify(cnt)); }
