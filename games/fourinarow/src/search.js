// ===================== Four in a Row: strengths, hints, analysis =====================
// The computer's moves for the 8 strengths, the hint, and the review of a finished game. All are generators that yield
// every few milliseconds, so the page stays smooth.
const STRENGTHS=[null,
 {name:'Pebble',win:.8,block:.35,feed:.8,mid:.5},
 {name:'Twig',win:1,block:.75,feed:.5,mid:1},
 {name:'Lantern',win:1,block:1,feed:.12,mid:1.5,threes:1},
 {name:'Brook',depth:4,noise:46,slip:.1},
 {name:'Falcon',depth:6,noise:20,slip:.025},
 {name:'Tower',depth:8,noise:11,slip:.01,parity:true},
 {name:'Sage',depth:12,noise:2,slip:.005,parity:true,late:22},
 {name:'Titan'}];
const gauss=r=>{ let u=0; for(let i=0;i<4;i++) u+=r(); return (u-2)*1.7; };
const pickW=(a,w,rnd)=>{ let t=0; for(const x of w) t+=x; let r=rnd()*t; for(let i=0;i<a.length;i++){ r-=w[i]; if(r<=0) return a[i]; } return a[a.length-1]; };
const winCols=(p,side)=>openCols(p).filter(c=>winsNow(p,c,side));
// does dropping in column c let the other side complete four on top of it?
const feeds=(p,c)=>p.hgt[c]+1<p.h&&wouldWin(p,c,p.hgt[c]+1,2-sideOf(p));
const midW=(p,c)=>1+Math.max(0,3-Math.abs(c-(p.w-1)/2));

// strengths 1–3: no search, only what a beginner looks at
function simpleMove(p,L,rnd){ const me=sideOf(p), oc=openCols(p), w=winCols(p,me); if(w.length&&rnd()<L.win) return w[0];
  const b=winCols(p,1-me); if(b.length&&rnd()<L.block) return b[Math.floor(rnd()*b.length)];
  let c=oc.filter(x=>!feeds(p,x)); if(!c.length||rnd()<L.feed) c=oc;
  const wt=c.map(x=>{ let v=Math.pow(midW(p,x),L.mid); if(L.threes){ drop(p,x); v*=1+2*winCols(p,me).length; lift(p,x); } return v; }); return pickW(c,wt,rnd); }
// every open column with a depth-limited value for the side to move. With `margin`, a column further than that below the
// best so far gets only a rough value, which saves a lot of time.
function* rootValues(Z,p,depth,o,margin){ const out=[]; let best=-INF; for(const c of Z.ORD){ if(!canDrop(p,c)) continue; drop(p,c); const v=yield* valueGen(Z,p,-INF,margin&&best>-INF?margin-best:INF,depth-1,o); lift(p,c); if(v==null) return out.length?out:null; out.push({c,v:-v}); if(-v>best) best=-v; } return out; }
// far-off wins and losses blur into the judgement, near ones never do
const soften=v=>v>WINV?700+(v-WINV)*4:v<-WINV?-700+(v+WINV)*4:v;
function* limitedMove(Z,p,L,rnd){ const w=winCols(p); if(w.length) return w[0]; const left=Z.CELLS-p.n;
  if(L.late&&left<=L.late&&rnd()>=L.slip){ const c=yield* perfectMove(Z,p,rnd,500); if(c!=null) return c; }
  const R=yield* rootValues(Z,p,L.depth,{wise:false,parity:!!L.parity},L.depth>8?L.noise*8+10:0); if(!R) return Z.ORD.find(c=>canDrop(p,c));
  if(rnd()<L.slip){ const o=R.filter(x=>x.v>-WINV&&!feeds(p,x.c)); if(o.length) return o[Math.floor(rnd()*o.length)].c; }
  let bc=R[0].c, bs=-Infinity; for(const x of R){ const s=soften(x.v)+gauss(rnd)*L.noise; if(s>bs){ bs=s; bc=x.c; } } return bc; }

// ---------- Titan's ready replies ----------
// Some positions 8 to 11 discs into a game take many seconds to solve, so Titan's own replies up to there are stored
// (src/replies.js, made by tools/build_replies.c and tools/pack_replies.js). No position is stored: this walks through
// every game Titan can get into, in a fixed order, fewest discs first, and reads one reply for each. The three texts hold the sets of equally
// good columns while there are up to 3 discs, one column for each position with 4 to 10, and with 11 only the slow ones.
// Forced discs (completing or blocking four) aren't stored.
const posNum=k=>k[1]*268435456+k[0];
const posKey=p=>posNum([p.meL+p.maL|0,p.meH+p.maH|0]);
// calls ask(position, key) for each position where a reply is needed, and gets the set of columns back (0 = none stored)
function* replyWalk(ask){ let k=0; const L=[[newPos('standard')],[newPos('standard')]]; for(let n=0;n<=11;n++){ for(let seat=0;seat<2;seat++){ const N=[], seen=new Set(), titan=(n&1)===seat;
    for(const p of L[seat]){ if(!(++k%50)&&now()>=SR.slice) yield 0; let set=127; if(titan){ if(winCols(p).length) continue; const b=winCols(p,1-sideOf(p)); set=b.length?1<<b[0]:ask(p,posNum(bookKey(p))); }
      if(n===11) continue; for(const c of openCols(p)){ if(!(set>>c&1)||winsNow(p,c)) continue; drop(p,c); const key=posNum(bookKey(p)); if(!seen.has(key)){ seen.add(key); N.push(posKey(p)===key?clonePos(p):mirrorPos(p)); } lift(p,c); } }
    L[seat]=N; } yield n+1; } }
// read as far as the game needs: REPLIES.upto = every position with fewer discs is in
let REPLIES=null;
function* openReplies(n){ if(typeof REPLY_BOOK==='undefined') return; if(!REPLIES){ const [A,B,C]=REPLY_BOOK, M=new Map(), at=ch=>P64.indexOf(ch); let a=0, b=0, c=0, gap=-1, col=0;
    const next=()=>{ gap=0; for(;;){ if(c>=C.length){ gap=Infinity; return; } const v=at(C[c])*64+at(C[c+1]); c+=2; if(v===4095){ gap+=585; continue; } gap+=Math.floor(v/7); col=v%7; return; } };
    M.upto=0; M.walk=replyWalk((p,key)=>{ let s=0; if(p.n<4){ s=at(A[a])*64+at(A[a+1]); a+=2; } else if(p.n<11){ const v=at(B[b>>1]); s=1<<(b&1?v&7:v>>3); b++; } else { if(gap<0) next(); if(gap===0){ s=1<<col; next(); } else gap--; } if(s) M.set(key,s); return s; }); REPLIES=M; }
  while(REPLIES.upto<=n){ const r=REPLIES.walk.next(); if(r.done) REPLIES.upto=99; else if(r.value) REPLIES.upto=r.value; else yield 0; } }
function readyReply(p,rnd){ if(!REPLIES||REPLIES.upto<=p.n||p.grid!=='standard'||p.n>11) return null; const key=posNum(bookKey(p)), s=REPLIES.get(key); if(!s) return null; const o=[0,1,2,3,4,5,6].filter(c=>s>>c&1), c=o[Math.floor((rnd?rnd():0)*o.length)]; return posKey(p)===key?c:6-c; }

// ---------- Titan ----------
// Keeps the true result on Small and Standard, always. Among columns with the same result it wins as fast as it can; when
// losing it holds out as long as it can; when level it sets the most traps. Proving how fast a win is takes time early in
// a game, so there it settles for its ordinary search after `soft` ms.
function* perfectMove(Z,p,rnd,soft){ const w=winCols(p); if(w.length) return w[0]; const oc=Z.ORD.filter(c=>canDrop(p,c)); if(oc.length===1) return oc[0];
  const b=winCols(p,1-sideOf(p)); if(b.length) return b[0]; const ready=readyReply(p,rnd); if(ready!=null) return ready;
  const hard=SR.hard, best=yield* wdlGen(Z,p); if(best==null) return null; const same=[], bc=Z.bestCol(p); if(oc.includes(bc)){ oc.splice(oc.indexOf(bc),1); oc.unshift(bc); }
  /* the result comes first, with no time limit of its own until one column is proven; the others only while time allows */
  const t0=now(); for(const c of oc){ if(best===-1){ same.push(c); continue; } if(same.length) SR.hard=Math.min(hard,t0+soft); drop(p,c); const v=yield* valueGenResult(Z,p); lift(p,c); if(v==null){ SR.stop=false; SR.hard=hard; if(now()>=hard) return same.length?same[0]:null; break; } if(-v===best) same.push(c); }
  SR.hard=hard; if(same.length===1) return same[0]; let pool=same;
  const t1=now(); SR.hard=Math.min(hard,t1+soft);
  if(best!==0){ const F=yield* racing(Z,p,same,best); if(F) pool=F; }
  else { const T=yield* trapping(Z,p,same); if(T) pool=T; }
  SR.stop=false; SR.hard=hard; if(pool.length===1) return pool[0];
  const R=[]; for(const c of pool){ drop(p,c); const v=yield* valueGen(Z,p,-INF,INF,7); lift(p,c); if(v==null) break; R.push([c,-v]); }
  if(!R.length) return pool[0]; const m=Math.max(...R.map(x=>x[1])), top=R.filter(x=>x[1]>=m-6); return top[Math.floor((rnd?rnd():0)*top.length)][0]; }
// while the other side thinks: solve what each of their replies would lead to, so the answer is mostly ready
function* ponderGen(Z,p){ if(p.grid==='standard'&&p.n<12) yield* openReplies(11); for(const c of Z.ORD){ if(!canDrop(p,c)) continue; drop(p,c); if(!gameStatus(p).over){ const b=readyReply(p)!=null?null:yield* wdlGen(Z,p); if(b!=null&&b>=0&&!winCols(p).length) for(const x of Z.ORD){ if(!canDrop(p,x)) continue; drop(p,x); const v=yield* wdlGen(Z,p); lift(p,x); if(v==null||-v===b) break; } } lift(p,c); } }
const valueGenResult=(Z,p)=>wdlGen(Z,p);
// the columns that win soonest, or lose latest; null if that couldn't be proved in time
function* racing(Z,p,cols,best){ if(best>0){ for(let end=p.n+3;end<=Z.CELLS;end+=2){ const hit=[]; for(const c of cols){ drop(p,c); const v=yield* valueGen(Z,p,end-WIN,end-WIN+1); lift(p,c); if(v==null) return null; if(v<=end-WIN) hit.push(c); } if(hit.length) return hit; } return null; }
  let left=cols.slice(); for(let end=p.n+2;end<=Z.CELLS;end+=2){ const keep=[]; for(const c of left){ drop(p,c); const v=yield* valueGen(Z,p,WIN-end-1,WIN-end); lift(p,c); if(v==null) return left.length<cols.length?left:null; if(v<WIN-end) keep.push(c); } if(!keep.length) return left; left=keep; } return left; }
// level: the columns after which the most replies lose for the other side
function* trapping(Z,p,cols){ let top=[], bs=-1; for(const c of cols){ drop(p,c); const r=yield* columnsGen(Z,p); lift(p,c); if(!r) return top.length?top:null; const v=Object.values(r), s=v.filter(x=>x<0).length/v.length; if(s>bs+1e-9){ bs=s; top=[c]; } else if(s>bs-1e-9) top.push(c); } return top; }
// Wide: as deep as the time allows; exact only near the end
function* deepMove(Z,p,rnd,time){ const w=winCols(p); if(w.length) return w[0]; let R=null; const t0=now(); SR.hard=Math.min(SR.hard,t0+time);
  for(let d=6;d<=Z.CELLS-p.n+1;d+=2){ const r=yield* rootValues(Z,p,d,null,30); if(!r||SR.stop){ break; } r.sort((a,b)=>b.v-a.v); R=r; if(r[0].v>WINV||r[0].v<-WINV||now()-t0>time*.45) break; }
  SR.stop=false; if(!R) return Z.ORD.find(c=>canDrop(p,c)); const top=R.filter(x=>x.v>=R[0].v-4&&(R[0].v<WINV||x.v===R[0].v)); return top[Math.floor((rnd?rnd():0)*top.length)].c; }
function* computerMoveGen(Z,p,level,rnd,o){ const L=STRENGTHS[level]; o=o||{}; if(level===8&&p.grid==='standard'&&p.n<12) yield* openReplies(p.n); freshSR(o.hard||12000);
  if(level<=3) return simpleMove(p,L,rnd);
  if(level<8) return yield* limitedMove(Z,p,L,rnd);
  if(exactGrid(p.grid)){ const c=yield* perfectMove(Z,p,rnd,o.soft||500); if(c!=null) return c; SR.stop=false; SR.hard=Infinity; }
  return yield* deepMove(Z,p,rnd,o.time||2000); }
const computerMove=(Z,p,level,rnd,o)=>runGen(computerMoveGen(Z,p,level,rnd,o));
// the hint: the best column, with nothing random about it. proven = its result is certain, not just what a search saw
function* hintGen(Z,p){ if(p.grid==='standard'&&p.n<12) yield* openReplies(p.n); freshSR(8000); if(exactGrid(p.grid)){ const c=yield* perfectMove(Z,p,null,700); if(c!=null) return {c,proven:true}; SR.stop=false; SR.hard=Infinity; } return {c:yield* deepMove(Z,p,null,1200),proven:false}; }

// ---------- puzzles: the computer's replies ----------
// after your disc: do you still win with at most k more discs? and the reply that holds out longest
function* stillWins(Z,p,k){ const st=gameStatus(p); if(st.over) return st.winner!=null; if(k<=0) return false; freshSR(0); const end=p.n+2*k, v=yield* valueGen(Z,p,end-WIN,end-WIN+1); return v<=end-WIN; }
function* defendGen(Z,p){ freshSR(0); const oc=Z.ORD.filter(c=>canDrop(p,c)), b=winCols(p,1-sideOf(p)), w=winCols(p); if(w.length) return w[0]; if(b.length) return b[0]; const r=yield* racing(Z,p,oc,-1); return (r||oc)[0]; }
// a column that solves the puzzle from here (step = discs dropped since its start)
function* solveCol(Z,p,pz,step){ if(pz.sol) return pz.sol[step]; const left=pz.n-(step>>1)-1; for(const c of Z.ORD){ if(!canDrop(p,c)) continue; drop(p,c); const ok=yield* stillWins(Z,p,left); lift(p,c); if(ok) return c; } return null; }

// ---------- the review of a finished game ----------
// Each position is judged by its true result, column by column (on Wide, by what a search 9 discs deep can see). A choice
// is real when the columns don't all give the same result. Accuracy = the share of your real choices that kept your best
// possible result; with no real choices it is 100%.
const AN_WIDE=9;
function* analyseGen(Z,g,state){ state.ev=state.ev||[]; const wide=g.grid==='wide';
  while(state.ev.length<g.moves.length){ const i=state.ev.length, p=posAt(g,i); let s=''; freshSR(0); if(wide) Z.clear();
    const r={}; for(const c of Z.ORD){ if(!canDrop(p,c)) continue; drop(p,c); let v; if(wide){ v=yield* valueGen(Z,p,-INF,INF,AN_WIDE); v=v>WINV?1:v<-WINV?-1:0; } else v=yield* wdlGen(Z,p); lift(p,c); r[c]=-v; }
    for(let c=0;c<p.w;c++) s+=r[c]==null?'.':'LDW'[r[c]+1]; const got=r[g.moves[i]], best=Math.max(...Object.values(r)); let far=0;
    if(got<best&&best>0){ freshSR(700); const v=yield* fastestGen(Z,p,1); if(v) far=winIn(v,p.n); SR.stop=false; }
    state.ev.push(far?s+far:s); yield {i:i+1,n:g.moves.length}; }
  return analysisSummary(g,state); }
const LDW={L:-1,D:0,W:1};
function analysisSummary(g,state){ const p0=posAt(g,0), w=p0.w, moves=[], n=[0,0], k=[0,0];
  g.moves.forEach((c,i)=>{ const s=state.ev[i], side=(p0.n+i)&1, vals=[...s.slice(0,w)].map(x=>x==='.'?null:LDW[x]), all=vals.filter(x=>x!=null), best=Math.max(...all), got=vals[c], real=Math.min(...all)<best, kept=got===best;
    if(real){ n[side]++; if(kept) k[side]++; } moves.push({side,best,got,real,kept,cols:vals.map((v,x)=>v===best?x:-1).filter(x=>x>=0),far:+s.slice(w)||0}); });
  /* the disc that decided it: the last one that gave up a result the player never got back */
  let key=-1; for(let i=moves.length-1;i>=0;i--) if(!moves[i].kept){ key=i; break; }
  return {moves,acc:[0,1].map(s=>n[s]?Math.round(k[s]/n[s]*100):100),real:n,key,wide:g.grid==='wide'}; }
const moveClass=m=>m.kept?(m.real?'kept':'free'):m.best>0?(m.got>0?'kept':m.got===0?'winDraw':'winLoss'):'drawLoss';
