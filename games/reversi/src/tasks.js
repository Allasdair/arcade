// ===================== Puzzles: the tasks and how a move is judged =====================
// Nothing is stored but the position and the task. Every move is judged on the board by the rules and the exact solver,
// so any move that keeps the goal within reach counts, and a "wrong" move is always proven wrong.
// Kinds: end (win from here, played to the end) · cor (take a corner by force) · pas (leave them with no move)
//        res (the only move that doesn't lose) · safe (don't give a corner) · quiet (leave them few moves)
//        flip (flip at least n discs) · dbl (make them pass twice in a row)
const KINDS={e:'end',c:'cor',p:'pas',r:'res',s:'safe',q:'quiet',f:'flip',d:'dbl'};
// a puzzle's code: kind letter, n, packed position
function puzzleFrom(code,id,extra){ return Object.assign({id:id||code,k:KINDS[code[0]],n:parseInt(code[1],36),pos:code.slice(2)},extra||{}); }
const isCorner=(p,s)=>CORNERS[p.n].includes(s);
// can `me` be sure of a corner within n of their own moves, whatever the other side does?
function forceCorner(p,me,n){ const ms=legalMoves(p); if(!ms.length) return false;
  if(p.side===me){ if(ms.some(m=>isCorner(p,m))) return true; if(n<=1) return false; for(const m of ms){ const q=clonePos(p); if(makeMove(q,m)!=='end'&&forceCorner(q,me,n-1)) return true; } return false; }
  for(const m of ms){ const q=clonePos(p); if(makeMove(q,m)==='end'||!forceCorner(q,me,n)) return false; } return true; }
// can `me` be sure of leaving them with no move (while still having one) within n of their own moves?
function forcePass(p,me,n){ const ms=legalMoves(p); if(!ms.length||n<1) return false;
  if(p.side===me){ let deep=[]; for(const m of ms){ const q=clonePos(p), ev=makeMove(q,m); if(ev==='pass') return true; if(!ev) deep.push(q); } if(n<=1) return false; return deep.some(q=>forcePass(q,me,n-1)); }
  for(const m of ms){ const q=clonePos(p); if(makeMove(q,m)==='end'||!forcePass(q,me,n)) return false; } return true; }
const force=(k,p,me,n)=>k==='cor'?forceCorner(p,me,n):forcePass(p,me,n);
// the fewest of my moves that force it, up to n (0: can't)
const forceIn=(k,p,me,n)=>{ for(let i=1;i<=n;i++) if(force(k,p,me,i)) return i; return 0; };
const wins=v=>v>0;
// the true result for `me` after the move already on the board (win / draw / loss, or the margin)
function* valueGen(q,me,win){ const st=gameStatus(q); let v; if(st.over){ v=(st.d-st.l)*(q.few?-1:1)*(me===DARK?1:-1); return win?Math.sign(v):v; } v=yield* solveGen(q,{win}); return q.side===me?v:-v; }
// Judge the player's move m from position p with `left` of their moves remaining (corner and pass tasks). → {ok, done}
function* judgeGen(pz,p,m,left){ const me=p.side, q=clonePos(p), ev=makeMove(q,m), k=pz.k;
  if(k==='end'){ const v=yield* valueGen(q,me,true); return {ok:v>0,done:v>0&&ev==='end',v}; }
  if(k==='res'){ const v=yield* valueGen(q,me,true); return {ok:v>=0,done:v>=0,v}; }
  if(k==='cor'){ if(isCorner(p,m)) return {ok:true,done:true}; const ok=left>1&&ev!=='end'&&forceCorner(q,me,left-1); return {ok,done:false}; }
  if(k==='pas'){ if(ev==='pass') return {ok:true,done:true}; const ok=left>1&&ev!=='end'&&forcePass(q,me,left-1); return {ok,done:false}; }
  if(k==='dbl'){ if(ev!=='pass') return {ok:false}; if(left<=1) return {ok:true,done:true}; return {ok:legalMoves(q).some(x=>afterMove(q,x).ev==='pass'),done:false}; }
  if(k==='safe'){ const ok=!CORNERS[p.n].some(s=>movesFor(q,me^1).includes(s)); return {ok,done:ok}; }
  if(k==='quiet'){ const ok=movesFor(q,me^1).length<=pz.n; return {ok,done:ok}; }
  const ok=flipsAt(p,m).length>=pz.n; return {ok,done:ok}; }
const judge=(pz,p,m,left)=>runGen(judgeGen(pz,p,m,left));
// how many of the player's moves the task takes (0: until the game ends)
const taskMoves=pz=>pz.k==='end'?0:pz.k==='cor'||pz.k==='pas'?pz.n:pz.k==='dbl'?2:1;
// the computer's reply: the best defence. Endings: the best result for it. Corner and pass tasks: hold out longest.
function* replyGen(pz,p,left){ const me=p.side^1; if(pz.k==='end'){ const r=yield* solveMovesGen(p); return r[0].m; }
  let bm=-1, bn=-1; for(const m of legalMoves(p)){ const q=clonePos(p); makeMove(q,m); const n=forceIn(pz.k,q,me,left)*100-movesFor(q,me).length; if(n>bn){ bn=n; bm=m; } } return bm; }
// a best move for the player: endings by margin, the others the quickest way there
function* bestTaskMoveGen(pz,p,left){ const ms=legalMoves(p), me=p.side; if(pz.k==='end'||pz.k==='res'){ const r=yield* solveMovesGen(p); return r[0].m; }
  if(pz.k==='cor'||pz.k==='pas'){ let bm=-1, bn=99; for(const m of ms){ const q=clonePos(p), ev=makeMove(q,m); let n=99; if(pz.k==='cor'?isCorner(p,m):ev==='pass') n=0; else if(ev!=='end'){ const f=forceIn(pz.k,q,me,left-1); if(f) n=f; } if(n<bn){ bn=n; bm=m; } } return bm; }
  let bm=-1, bv=1e9; for(const m of ms){ const r=yield* judgeGen(pz,p,m,left); if(!r.ok) continue; const v=pz.k==='flip'?-flipsAt(p,m).length:movesFor(afterMove(p,m),me^1).length; if(v<bv){ bv=v; bm=m; } } return bm; }
const bestTaskMove=(pz,p,left)=>runGen(bestTaskMoveGen(pz,p,left));
