// ===================== Checkers puzzle solver: what a puzzle asks for, proved against every reply =====================
// A goal is {k, g}: 'shot' (take at least g more than you give up), 'crown' (a new king, giving up no more than you
// take), 'trap' and 'end' (win), 'save' (the only moves that hold the draw: proved when the bank was built, so those
// carry their line). The solver answers one question exactly: can the side to move reach the goal within n of its own
// moves, whatever the other side does? It is used to build the bank, to check a player's move (any move that still
// reaches the goal in time is right), to choose the toughest reply, and to find missed shots in the analysis.
const SV={k:'',g:0,s:0,d0:0,k0:0,mask:(1<<16)-1,K:new Int32Array(1<<16),H:new Int32Array(1<<16),V:new Uint8Array(1<<16),gen:0,nodes:0};
const SVB=7; // the solver's move lists start here, well away from ply 0
function svSetup(goal,me,op,k,side){ SV.k=goal.k; SV.g=goal.g||1; SV.s=side; SV.d0=pop(me)-pop(op); SV.k0=pop(me&k); SV.V.fill(0); SV.nodes=0; }
// has the goal been met? me = the solver
const svMet=(me,op,k)=>{ const net=pop(me)-pop(op)-SV.d0; return SV.k==='shot'?net>=SV.g:SV.k==='crown'?net>=0&&pop(me&k)>SV.k0:false; };
function svKey(me,op,k,n,turn){ const a=hash1(me,op,k,turn), b=hash2(me,op,k,turn)^Math.imul(n+1,0x9E3779B1|0); return [(a^Math.imul(n+1,0x61C88647))&SV.mask,a,b]; }
// before searching: 1 yes, 0 no, −1 not known yet
function svOrQuick(me,op,k,n){ if(svMet(me,op,k)) return 1; if(n<=0) return 0;
  if((SV.k==='trap'||SV.k==='end')&&EG.ready){ const v=egProbe(me,op,k,SV.s); if(v>=0) return v>0&&!(v&1)&&(v>>1)<=n?1:0; } return -1; }
function svAndQuick(me,op,k,n){ if(!op||!canGo(op,me,k,SV.s^1)) return 1; const j=jumpers(op,me,k,SV.s^1); if(!j&&svMet(me,op,k)) return 1; if(n<=0&&!j) return 0;
  if((SV.k==='trap'||SV.k==='end')&&EG.ready){ const v=egProbe(op,me,k,SV.s^1); if(v>=0) return (v&1)&&((v-1)>>1)<=n?1:0; } return -1; }
const canGo=(me,op,k,side)=>(jumpers(me,op,k,side)|steppers(me,op,k,side))!==0;
// me = the solver in both; or: the solver to move, and: the other side to move
function svOr(me,op,k,n,ply){ const q=svOrQuick(me,op,k,n); if(q>=0) return q===1; SV.nodes++; const [x,a,b]=svKey(me,op,k,n,0); if(SV.V[x]&&SV.K[x]===a&&SV.H[x]===b) return SV.V[x]===2;
  const c=genList(me,op,k,SV.s,ply), o=ply*LM, z=o+c; let r=false; if(!c) return false;
  for(let pass=0;pass<2&&!r;pass++) for(let i=o;i<z;i++){ const f=L_F[i], t=L_T[i], cp=L_C[i], m2=(me&~(1<<f))|(1<<t), o2=op&~cp, k2=kingsAfter(k,f,t,cp,SV.s), forced=jumpers(o2,m2,k2,SV.s^1)!==0; if(forced!==(pass===0)) continue;
      if(svAnd(m2,o2,k2,n-1,ply+1)){ r=true; break; } }
  SV.K[x]=a; SV.H[x]=b; SV.V[x]=r?2:1; return r; }
function svAnd(me,op,k,n,ply){ const q=svAndQuick(me,op,k,n); if(q>=0) return q===1; SV.nodes++;
  const c=genList(op,me,k,SV.s^1,ply), o=ply*LM, z=o+c;
  for(let i=o;i<z;i++){ const f=L_F[i], t=L_T[i], cp=L_C[i]; if(!svOr(me&~cp,(op&~(1<<f))|(1<<t),kingsAfter(k,f,t,cp,SV.s^1),n,ply+1)) return false; }
  return true; }
// the same, as generators, for deeper questions on the page
function* gOr(me,op,k,n,ply){ if(n<3) return svOr(me,op,k,n,ply); const q=svOrQuick(me,op,k,n); if(q>=0) return q===1; const [x,a,b]=svKey(me,op,k,n,0); if(SV.V[x]&&SV.K[x]===a&&SV.H[x]===b) return SV.V[x]===2;
  const c=genList(me,op,k,SV.s,ply), o=ply*LM, z=o+c; let r=false;
  for(let pass=0;pass<2&&!r;pass++) for(let i=o;i<z;i++){ const f=L_F[i], t=L_T[i], cp=L_C[i], m2=(me&~(1<<f))|(1<<t), o2=op&~cp, k2=kingsAfter(k,f,t,cp,SV.s), forced=jumpers(o2,m2,k2,SV.s^1)!==0; if(forced!==(pass===0)) continue;
      if(yield* gAnd(m2,o2,k2,n-1,ply+1)){ r=true; break; } }
  SV.K[x]=a; SV.H[x]=b; SV.V[x]=r?2:1; return r; }
function* gAnd(me,op,k,n,ply){ const q=svAndQuick(me,op,k,n); if(q>=0) return q===1;
  const c=genList(op,me,k,SV.s^1,ply), o=ply*LM, z=o+c;
  for(let i=o;i<z;i++){ const f=L_F[i], t=L_T[i], cp=L_C[i]; if(!(yield* gOr(me&~cp,(op&~(1<<f))|(1<<t),kingsAfter(k,f,t,cp,SV.s^1),n,ply+1))) return false; if(now()>=SR.slice) yield 0; }
  return true; }
// The goal is judged against `base`, the position the puzzle started from (so the count of pieces carries on through it).
function svBase(goal,base){ svSetup(goal,base.b[base.side],base.b[base.side^1],base.k,base.side); }
// The fewest moves (up to maxN) that force the goal for the side to move; 0 if it can't be forced. `first` restricts the first move.
function* solveGen(p,goal,maxN,first,base){ svBase(goal,base||p); const ms=first?[first]:legalMoves(p), me=p.b[p.side], op=p.b[p.side^1];
  for(let n=1;n<=maxN;n++) for(const m of ms){ if(yield* gAnd((me&~(1<<m.f))|(1<<m.t),op&~m.c,kingsAfter(p.k,m.f,m.t,m.c,p.side),n-1,SVB)) return {n,move:m}; }
  return {n:0,move:null}; }
const solve=(p,goal,maxN,first,base)=>runGen(solveGen(p,goal,maxN,first,base));
// every first move that works in n, for grading, explanations and tests
function workingMoves(p,goal,n,base){ svBase(goal,base||p); const me=p.b[p.side], op=p.b[p.side^1]; return legalMoves(p).filter(m=>svAnd((me&~(1<<m.f))|(1<<m.t),op&~m.c,kingsAfter(p.k,m.f,m.t,m.c,p.side),n-1,SVB)); }
// The other side to move: has the goal been met already? Otherwise the reply that holds out longest (then takes the most,
// then comes first), with how many more moves the solver needs after it.
function* replyGen(p,goal,n,base){ svBase(goal,base); const s=base.side, me=p.b[s], op=p.b[s^1]; if(svAndQuick(me,op,p.k,0)===1&&!(goal.k!=='trap'&&goal.k!=='end'&&canGo(op,me,p.k,s^1)&&jumpers(op,me,p.k,s^1))) return {met:true};
  let best=null; for(const m of legalMoves(p)){ const m2=me&~m.c, o2=(op&~(1<<m.f))|(1<<m.t), k2=kingsAfter(p.k,m.f,m.t,m.c,s^1); let need=n+1; for(let q=0;q<=n;q++) if(yield* gOr(m2,o2,k2,q,SVB)){ need=q; break; }
    if(!best||need>best.need||(need===best.need&&m.n>best.m.n)) best={m,need}; if(now()>=SR.slice) yield 0; }
  return {met:false,move:best?best.m:null,need:best?best.need:0}; }
// at the solver's turn: is the goal already reached (after the other side's last forced jump)?
const goalMet=(p,goal,base)=>{ svBase(goal,base); return svMet(p.b[base.side],p.b[base.side^1],p.k); };
// the whole solution, both sides at their best: [ids]. Null if the goal can't be forced in n.
function solutionLine(p0,goal,n){ const p=clonePos(p0), out=[]; let left=n;
  for(let k=0;k<20;k++){ const r=solve(p,goal,left,null,p0); if(!r.n) return null; out.push(r.move.id); makeMove(p,r.move); left=r.n-1; if(!canMove(p)) return out;
    const a=runGen(replyGen(p,goal,left,p0)); if(a.met) return out; if(!a.move) return null; out.push(a.move.id); makeMove(p,a.move); left=a.need; if(goalMet(p,goal,p0)) return out; }
  return null; }
