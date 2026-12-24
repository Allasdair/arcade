// ===================== FreeCell solver =====================
// One exact search does everything: it proves deals, sets par, gives hints and drives the "can't be won from here" warning.
// Best-first over positions, with a table of positions already seen. A position is stored in full (never as a hash), with
// the columns sorted and the cells sorted, because neither order matters. Nothing that could hide a win is ever skipped:
//   - safe foundation moves are made at once (the engine's isSafe rule: nothing left in play could need the card);
//   - empty columns are interchangeable, empty cells too, and moving a whole column to an empty one changes nothing.
// So when the search runs out of positions, the game really can't be won. When it hits its limit, the answer is "unknown".
// One search step is one player move, whole runs included, so a line's length is what a player would see.
//
// Cards are characters (code 65 + card); a column is a string, its last character the free card.
// f packs the four foundation counts, 4 bits each. Moves are encoded as in the engine ("card, target").
const CR=new Int8Array(128), CS=new Int8Array(128), CD=new Int8Array(128), CH=[]; // rank, suit, red?, character
for(let c=0;c<52;c++){ CR[65+c]=c%13; CS[65+c]=(c/13)|0; CD[65+c]=isRed(c)?1:0; CH[65+c]=String.fromCharCode(65+c); }
const fHas=(f,s)=>(f>>(s*4))&15;
// How many cards sit on top of a lower one: each must move out of the way at least once before the column can clear.
function buried(s){ let m=99, n=0; for(let i=0;i<s.length;i++){ const r=CR[s.charCodeAt(i)]; if(r>m) n++; else m=r; } return n; }
const codeSafe=(f,k)=>{ const r=CR[k]; if(fHas(f,CS[k])!==r) return false; if(r<=1) return true; return CD[k]?fHas(f,0)>=r&&fHas(f,3)>=r:fHas(f,1)>=r&&fHas(f,2)>=r; };

// A search node: c = non-empty columns sorted by their first card, x = cells (sorted), f = foundations, b = buried cards,
// g = moves so far, p = parent, a = the actions that led here (the move, then any safe cards).
function sortCells(x){ return x.length<2?x:x.split('').sort().join(''); }
function insCol(c,s){ let i=c.length; const k=s.charCodeAt(0); while(i>0&&c[i-1].charCodeAt(0)>k) i--; c.splice(i,0,s); }
function settle(n){ for(let again=true;again;){ again=false;
  for(let i=0;i<n.c.length;i++){ const s=n.c[i], k=s.charCodeAt(s.length-1); if(codeSafe(n.f,k)){ n.a+=CH[k]+'!'; n.f+=1<<(CS[k]*4); n.b-=buried(s);
      const r=s.slice(0,-1); if(r){ n.c[i]=r; n.b+=buried(r); } else { n.c.splice(i,1); i--; } again=true; } }
  for(let i=0;i<n.x.length;i++){ const k=n.x.charCodeAt(i); if(codeSafe(n.f,k)){ n.a+=CH[k]+'!'; n.f+=1<<(CS[k]*4); n.x=n.x.slice(0,i)+n.x.slice(i+1); i--; again=true; } } } }
function solverNode(st){ const n={c:[],x:'',f:0,b:0,g:0,p:null,a:''}; for(const col of st.cols) if(col.length){ const s=encC(col); insCol(n.c,s); n.b+=buried(s); }
  n.x=sortCells(encC(st.cells.filter(c=>c>=0))); for(let s=0;s<4;s++) n.f+=st.f[s]<<(s*4); settle(n); return n; }

// Every position one move away.
function expand(n,cells,out){ const c=n.c, L=c.length, e=8-L, free=cells-n.x.length, max=(free+1)<<e; let m=0;
  // o: the changed columns (i loses cards; j gains them, or -1), x: the new cells
  const child=(i,cut,j,add,x,f,a)=>{ const q={c:c.slice(),x,f,b:n.b,g:n.g+1,p:n,a}; let drop=-1;
    if(j>=0){ const s=c[j]+add; q.b+=buried(s)-buried(c[j]); q.c[j]=s; }
    if(i>=0){ q.b-=buried(c[i]); const s=c[i].slice(0,cut); if(s){ q.c[i]=s; q.b+=buried(s); } else drop=i; }
    if(drop>=0) q.c.splice(drop,1); if(j===-2) insCol(q.c,add);
    settle(q); out[m++]=q; };
  for(let i=0;i<L;i++){ const s=c[i], len=s.length; let k=s.charCodeAt(len-1);
    if(fHas(n.f,CS[k])===CR[k]) child(i,len-1,-1,'',n.x,n.f+(1<<(CS[k]*4)),CH[k]+'!');
    if(free>0) child(i,len-1,-1,'',sortCells(n.x+CH[k]),n.f,CH[k]+'+');
    for(let j=len-1,w=1;j>=0&&w<=max;j--,w++){ const k2=s.charCodeAt(j); if(w>1&&(CR[k2]!==CR[k]+1||CD[k2]===CD[k])) break; k=k2;
      for(let t=0;t<L;t++) if(t!==i){ const o=c[t].charCodeAt(c[t].length-1); if(CR[o]===CR[k]+1&&CD[o]!==CD[k]) child(i,j,t,s.slice(j),n.x,n.f,CH[k]+CH[o]); }
      if(e>0&&j>0&&w<=(max>>1)) child(i,j,-2,s.slice(j),n.x,n.f,CH[k]+'-'); } }
  for(let i=0;i<n.x.length;i++){ const k=n.x.charCodeAt(i), x=n.x.slice(0,i)+n.x.slice(i+1);
    if(fHas(n.f,CS[k])===CR[k]) child(-1,0,-1,'',x,n.f+(1<<(CS[k]*4)),CH[k]+'!');
    for(let t=0;t<L;t++){ const o=c[t].charCodeAt(c[t].length-1); if(CR[o]===CR[k]+1&&CD[o]!==CD[k]) child(-1,0,t,CH[k],x,n.f,CH[k]+CH[o]); }
    if(e>0) child(-1,0,-2,CH[k],x,n.f,CH[k]+'-'); }
  out.length=m; return out; }

// makeSolver(engineState, {limit, wg, wh}) → {step(nodes), status, solution, cost, nodes}
//   status: 'run' | 'win' (solution found) | 'fail' (tried everything: no win) | 'limit' (gave up)
// Positions are taken in order of wg × moves so far + wh × estimated work left, newest first among equals.
// solution lists every action, safe cards included; cost counts only the moves a player pays for.
function makeSolver(st,o){ o=Object.assign({limit:200000,wg:1,wh:4},o||{}); const cells=st.cfg.cells;
  const S={status:'run',solution:null,cost:0,nodes:0,done:false}, seen=new Set(), Q=[], kids=[]; let lo=0;
  const est=n=>{ const f=n.f; return n.b*2+n.x.length+((52-(f&15)-((f>>4)&15)-((f>>8)&15)-((f>>12)&15))>>1); };
  const end=(status,n)=>{ S.status=status; S.done=true; if(n){ const a=[]; S.cost=n.g; for(;n;n=n.p) a.push(n.a); S.solution=actList(a.reverse().join('')); } Q.length=0; seen.clear(); return status; };
  const add=n=>{ const key=n.c.join(' ')+'|'+n.x; if(seen.has(key)) return; seen.add(key); const p=o.wg*n.g+o.wh*est(n); (Q[p]||(Q[p]=[])).push(n); if(p<lo) lo=p; };
  const root=solverNode(st); if(!root.b) end('win',root); else add(root);
  S.step=k=>{ while(k-->0&&!S.done){ while(lo<Q.length&&!(Q[lo]&&Q[lo].length)) lo++;
      if(lo>=Q.length) return end('fail'); if(S.nodes>=o.limit) return end('limit');
      const n=Q[lo].pop(); S.nodes++; expand(n,cells,kids);
      // no buried cards left: every column runs downwards, so auto-complete finishes the game
      for(const q of kids) if(!q.b) return end('win',q);
      for(const q of kids) add(q); }
    return S.status; };
  return S; }
// Run a solver to the end (tools and tests).
function solveAll(st,o){ const S=makeSolver(st,o); while(!S.done) S.step(1e6); return S; }

// ---------- can this position still be won? ----------
// A sliced job: call .step(positions) until .result is 'yes', 'no' or 'unknown'. On 'yes', .solution is a winning line, so
// the warning and Hint always agree. Four searches in turn, each exact, differing only in what they look at first: a
// position that traps one order is usually quick in another. Any of them can prove 'no' by running out of positions.
const CHECK_ORDER=[[1,2,5000],[1,8,10000],[0,1,10000]];
function makeWinCheck(st,limit){ limit=limit||100000; const runs=CHECK_ORDER.concat([[1,4,limit]]), J={result:null,solution:null,cost:0,nodes:0}; let i=0, S=null;
  J.step=n=>{ if(J.result) return J.result; if(!S) S=makeSolver(st,{wg:runs[i][0],wh:runs[i][1],limit:Math.min(limit,runs[i][2])});
    const b=S.nodes, r=S.step(n); J.nodes+=S.nodes-b;
    if(r==='win'){ J.result='yes'; J.solution=S.solution; J.cost=S.cost; } else if(r==='fail') J.result='no';
    else if(r==='limit'){ S=null; if(++i>=runs.length) J.result='unknown'; }
    return J.result; };
  return J; }
function winCheck(st,limit){ const J=makeWinCheck(st,limit); while(!J.result) J.step(1e6); return J; }

// ---------- par ----------
// Par moves = the shorter of two straightforward searches + 25%, rounded up. (A slower search finds lines about a fifth
// shorter still; par is meant for people, so it isn't used.)
const PAR_RUNS=[[1,1,20000],[1,2,20000]], PAR_SLACK=1.25, parFrom=cost=>Math.ceil(cost*PAR_SLACK);
// known: a winning line already in hand, used if neither search finishes. Returns {par, line, cost} through .result.
function makeParJob(st,known){ const J={result:null}; let i=0, S=null, best=known||null;
  J.step=n=>{ if(J.result) return J.result; if(!S) S=makeSolver(st,{wg:PAR_RUNS[i][0],wh:PAR_RUNS[i][1],limit:PAR_RUNS[i][2]});
    S.step(n); if(!S.done) return null; if(S.status==='win'&&(!best||S.cost<best.cost)) best={line:S.solution,cost:S.cost}; S=null;
    if(++i>=PAR_RUNS.length) J.result=best?{par:parFrom(best.cost),line:best.line,cost:best.cost}:{par:0,line:null,cost:0}; return J.result; };
  return J; }
function findPar(st,known){ const J=makeParJob(st,known); while(!J.result) J.step(1e6); return J.result; }

// ---------- difficulty ----------
// A deal's difficulty is the number of free cells to spare: the cells you're given minus the fewest it can be won with.
const GRADES=['easy','medium','hard','expert'], GRADE_NAMES={easy:'Easy',medium:'Medium',hard:'Hard',expert:'Expert'};
const gradeFor=(cells,need)=>{ const spare=cells-need; return spare>=3?'easy':spare===2?'medium':spare===1?'hard':'expert'; };
// The difficulties that exist with this many cells: 4 cells has all four, 1 cell only Expert.
const gradesWith=cells=>GRADES.filter((g,i)=>3-i<=cells-1);
