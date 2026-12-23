// ===================== Why a move is good or bad, in plain words =====================
// Pure (no DOM). Every sentence is a fact checked on the actual position by the rules or the exact solver; anything about
// the final result is only said once it has been worked out exactly. A fact is {k: kind, a: [parts]}; the page turns
// kinds into whole sentences in each language (EXPLAIN_TEXT).
const EXPLAIN_TEXT={
 corner:'It takes the corner at {0}. A corner can never be flipped back.',
 pass:'They have no move, so they pass and you go again.',
 few0:'It leaves them only one move: {0}.',
 few:'It leaves them only {0} moves.',
 stops:'It stops them taking the corner at {0}.',
 nextCorner:'Whatever they play, you can take a corner next.',
 nextPass:'Whatever they play, you can then leave them with no move.',
 soonCorner:'Whatever they play, you can take a corner within {0} more moves.',
 edge:'It makes {0} more edge discs that can never be flipped.',
 odd:'There were {0} empty squares together here, an odd number. That usually suits the side that moves there first.',
 last:'It fills the last square in this area, and nobody can answer it there.',
 only:'It is the only move that works.',
 onlySafe:'It is the only move that doesn\'t lose.',
 win:'With the best play from both sides you win by {0}.',
 draw:'With the best play from both sides it is a draw.',
 lose:'With the best play from both sides you lose by {0}.',
 flips:'It flips {0} discs at once.',
 calm:'It is the engine\'s first choice: it keeps more moves for you than for them.',
 calm2:'It is the engine\'s first choice here.',
 // what a wrong move allowed
 gives:'This gives them the corner at {0}.',
 thenLose:'After this, the best you can get is to lose by {0}.',
 thenDraw:'After this, the best you can get is a draw.',
 noForce:'After this they can keep you away from the corners.',
 noPass:'After this they can always find a move.',
 stillMoves:'They still have {0} moves.',
 stillMove:'They still have a move: {0}.',
 fewFlips:'That flips only {0}.',
 // the last line of an explanation
 sumEnd:'You finish {0} to {1}.',
 sumCorner:'The corner is yours for the rest of the game.',
 sumPass:'They are stuck, and it is your turn again.'};
const stepText=(facts,tf)=>facts.map(f=>tf(EXPLAIN_TEXT[f.k],...f.a)).join(' ');
// empty squares joined (sideways, up, down or diagonally) to s, s included
function areaOf(p,s){ const seen=new Set([s]), st=[s]; while(st.length){ const x=st.pop(); for(let dr=-1;dr<=1;dr++) for(let dc=-1;dc<=1;dc++){ const r=(x>>3)+dr, c=(x&7)+dc, t=r*8+c; if(r<0||r>7||c<0||c>7||seen.has(t)||!onBoard(p.n,t)||at(p,t)>=0) continue; seen.add(t); st.push(t); } } return seen.size; }
// edge discs of colour c that are anchored: joined along the edge to one of its corners, or on a full edge
function safeEdge(p,c){ const o=p.n===6?1:0, e=p.n-1, sq=(r,q)=>(r+o)*8+q+o, lines=[[],[],[],[]]; for(let i=0;i<=e;i++){ lines[0].push(sq(0,i)); lines[1].push(sq(e,i)); lines[2].push(sq(i,0)); lines[3].push(sq(i,e)); }
  const out=new Set(); for(const l of lines){ if(l.every(s=>at(p,s)>=0)) l.forEach(s=>{ if(at(p,s)===c) out.add(s); }); for(let i=0;i<=e&&at(p,l[i])===c;i++) out.add(l[i]); for(let i=e;i>=0&&at(p,l[i])===c;i--) out.add(l[i]); } return out; }
// Facts about move m from p. ctx: {values: [{m, s}] every move's exact margin (when solved), pz, left (moves allowed, this one included)}
function explainMove(p,m,ctx){ ctx=ctx||{}; const F=[], add=(k,...a)=>F.push({k,a}), me=p.side, nm=s=>sqName(s,p.n), q=clonePos(p), ev=makeMove(q,m), pz=ctx.pz, few=p.few, theirs0=movesFor(p,me^1), theirs=movesFor(q,me^1);
  if(isCorner(p,m)&&!few) add('corner',nm(m));
  if(ev==='pass') add('pass');
  else if(ev!=='end'&&theirs.length===1) add('few0',nm(theirs[0])); else if(ev!=='end'&&theirs.length<=3) add('few',theirs.length);
  if(!few){ const st=CORNERS[p.n].find(s=>s!==m&&theirs0.includes(s)&&!theirs.includes(s)); if(st!=null) add('stops',nm(st)); }
  if(pz&&ctx.left>1&&ev!=='end'){ if(pz.k==='cor'&&!isCorner(p,m)){ const n=forceIn('cor',q,me,ctx.left-1); if(n===1) add('nextCorner'); else if(n) add('soonCorner',n); } if(pz.k==='pas'&&ev!=='pass'&&forceIn('pas',q,me,ctx.left-1)===1) add('nextPass'); }
  if(!few&&F.length<3){ const gain=safeEdge(q,me).size-safeEdge(p,me).size; if(gain>=2) add('edge',gain); }
  const e=empties(p); if(!few&&e<=14&&F.length<3&&ev!=='end'){ const a=areaOf(p,m); if(a===1&&e>1) add('last'); else if(a%2===1&&a<=7&&e-a>=2&&(e-a)%2===1) add('odd',a); }
  const V=ctx.values; if(V&&V.length){ const v=V.find(x=>x.m===m); if(v){ const ok=V.filter(x=>pz&&pz.k==='res'?x.s>=0:x.s>0); if(ok.length===1&&ok[0].m===m&&V.length>1) add(pz&&pz.k==='res'?'onlySafe':'only'); if(ev!=='end') add(v.s>0?'win':v.s<0?'lose':'draw',...(v.s?[Math.abs(v.s)]:[])); } }
  else if(pz&&pz.k!=='end'&&legalMoves(p).filter(x=>judge(pz,p,x,ctx.left).ok).length===1) add('only');
  if(pz&&pz.k==='flip') add('flips',flipsAt(p,m).length);
  if(!F.length) add(movesFor(q,me).length>theirs.length?'calm':'calm2'); return F; }
// Why a puzzle move was wrong: always something that was checked. v: the exact value after it, for the player (endings)
function whyWrong(pz,p,m,v){ const F=[], me=p.side, nm=s=>sqName(s,p.n), q=clonePos(p), ev=makeMove(q,m), g=gaveCorner(p,m); if(g) F.push({k:'gives',a:[nm(g-1)]});
  if(pz.k==='end'||pz.k==='res'){ if(v!=null) F.push(v<0?{k:'thenLose',a:[-v]}:{k:'thenDraw',a:[]}); }
  else if(pz.k==='cor'){ if(!g) F.push({k:'noForce',a:[]}); }
  else if(pz.k==='pas'||pz.k==='dbl'){ const t=ev==='pass'?[]:movesFor(q,me^1); if(pz.k==='pas'&&pz.n>1) F.push({k:'noPass',a:[]}); else if(t.length) F.push(t.length===1?{k:'stillMove',a:[nm(t[0])]}:{k:'stillMoves',a:[t.length]}); else F.push({k:'noPass',a:[]}); }
  else if(pz.k==='quiet'){ const t=movesFor(q,me^1).length; F.push({k:'stillMoves',a:[t]}); }
  else if(pz.k==='flip') F.push({k:'fewFlips',a:[flipsAt(p,m).length]});
  return F; }
// ---------- what a puzzle asks for ----------
function goalOf(pz){ const p=unpackPos(pz.pos), e=empties(p), n=pz.n; if(pz.k==='end') return e===1?['Win from here. {0} square left, and you need the most discs.',e]:['Win from here. {0} squares left, and you need the most discs.',e];
  if(pz.k==='res') return ['Find the one move that doesn\'t lose.']; if(pz.k==='cor') return n===1?['Take a corner now.']:['Take a corner within {0} of your moves.',n];
  if(pz.k==='pas') return n===1?['Leave them with no move.']:['Leave them with no move within {0} of your moves.',n]; if(pz.k==='dbl') return ['Make them pass twice in a row.'];
  if(pz.k==='safe') return ['Find a move that doesn\'t give them a corner.']; if(pz.k==='quiet') return n===1?['Leave them only one move.']:['Leave them {0} moves or fewer.',n]; return ['Flip {0} or more discs with one move.',n]; }
const GOAL_HOW={end:'Every move that still wins counts. The computer defends as well as it can.',res:'Every other move has been worked out to the end, and it loses.',cor:'Every move that keeps the corner certain counts.',pas:'A side with no move has to pass, and you go again.',dbl:'After the first pass, find a second move that leaves them stuck again.',safe:'Look at what each move opens next to the corners.',quiet:'Fewer choices for them means they soon have to play a bad one.',flip:'Look along every line: across, down and diagonally.'};
const goalText=(pz,tf)=>{ const g=goalOf(pz); return tf(g[0],...g.slice(1)); };
