// ===================== Checkers search: evaluation, alpha-beta, strengths, hints, analysis =====================
// Our own engine (no code from other engines): iterative deepening, principal-variation alpha-beta, a transposition
// table, hash / killer / history ordering and late-move reductions. A position with a jump waiting is always searched
// further, so it never stops in the middle of an exchange. Nodes 4 plies or more from the leaves are generators, so the
// page runs the search in ~8 ms slices and the screen never freezes. Positions are passed as bitboards, nothing is undone.

const INF=32000, MATE=30000, MATE_IN=MATE-1000, GEN_MIN=4;
const now=()=>performance.now();
// ---------- transposition and ordering tables: one context per job ----------
// The post-game analysis has its own and starts each position fresh, so the same game always gets the same labels.
const T_EXACT=1, T_LOWER=2, T_UPPER=3;
function mkCtx(bits){ const n=1<<bits; return {mask:n-1,K:new Int32Array(n),M:new Uint8Array(n),S:new Int16Array(n),D:new Int8Array(n),F:new Int8Array(n),kill:new Int32Array(256),hist:new Int32Array(2*1024)}; }
const CX_MAIN=mkCtx(18); let CX=CX_MAIN;
function ttClear(c){ c=c||CX; c.K.fill(0); c.M.fill(0); c.D.fill(0); c.F.fill(0); c.kill.fill(0); c.hist.fill(0); }
const toTT=(s,ply)=>s>=MATE_IN?s+ply:s<=-MATE_IN?s-ply:s, fromTT=(s,ply)=>s>=MATE_IN?s-ply:s<=-MATE_IN?s+ply:s;

// search state, shared by one search at a time. PH/PHH: the hashes on the path (game history first), HF: quiet plies so far.
const SR={nodes:0,stop:false,slice:0,hard:0,qlim:99,give:false,egt:false,base:0};
const PH=new Int32Array(512), PHH=new Int32Array(512), HF=new Int16Array(512);

// ---------- evaluation (side to move's view; a man is 100) ----------
const MASK=f=>{ let m=0; for(let i=0;i<32;i++) if(f(i,sqRow(i),sqCol(i))) m|=1<<i; return m; };
const M_CENTRE=MASK((i,r,c)=>r>=2&&r<=5&&c>=2&&c<=5), M_EDGE=MASK((i,r,c)=>c===0||c===7), M_ROWS=[0,1,2,3,4,5,6,7].map(k=>MASK((i,r)=>r===k));
const M_KMID=MASK((i,r,c)=>r>=1&&r<=6&&c>=1&&c<=6), M_DCD=(1<<0)|(1<<4), M_DCL=(1<<27)|(1<<31); // the two double corners: 1 & 5, 28 & 32
const M_SYS=MASK((i,r)=>(r&1)===1); // the columns that decide who has "the move"
// the squares a man could still cross on its way to be crowned, and nobody is there: it can't be stopped
const CONE_D=new Int32Array(32), CONE_L=new Int32Array(32);
for(let i=0;i<32;i++) for(let j=0;j<32;j++){ const dr=sqRow(j)-sqRow(i), dc=Math.abs(sqCol(j)-sqCol(i)); if(dr>0&&dc<=dr+1) CONE_D[i]|=1<<j; if(dr<0&&dc<=1-dr) CONE_L[i]|=1<<j; }
function evalDark(d,l,k){ const dm=d&~k, lm=l&~k, dk=d&k, lk=l&k, nd=pop(d), nl=pop(l), ndk=pop(dk), nlk=pop(lk), tot=nd+nl, open=tot>=18?1:tot>=10?(tot-10)/8:0; // 1 early … 0 in the ending
  let s=(nd-ndk-nl+nlk)*100+(ndk-nlk)*138;
  // ahead in pieces: swaps help the side that's ahead
  if(nd!==nl) s+=(nd>nl?1:-1)*(24-tot)*3+Math.round((nd-nl)*60/tot);
  // the back row keeps kings out; 1 and 3 (30 and 32) together do most of the work
  if(!nlk||open>0){ s+=pop(dm&0xF)*(nlk?2:7)+((dm&5)===5?10:0); } if(!ndk||open>0){ s-=pop(lm&ROW_BOT)*(ndk?2:7)+((lm&(0xA0000000|0))===(0xA0000000|0)?10:0); }
  s+=(pop(dm&M_CENTRE)-pop(lm&M_CENTRE))*4; s-=(pop(dm&M_EDGE)-pop(lm&M_EDGE))*2;
  // advancement matters more as the board empties
  let ad=0; for(let r=1;r<7;r++){ ad+=pop(dm&M_ROWS[r])*r; ad-=pop(lm&M_ROWS[r])*(7-r); } s+=Math.round(ad*(open>0?1.5:3.5));
  // runaway men
  for(let x=dm&~0xFFF;x;x&=x-1){ const i=lsb(x); if(!(CONE_D[i]&l)&&!(CONE_D[i]&d)) s+=34-5*(7-sqRow(i)); }
  for(let x=lm&0xFFFFF;x;x&=x-1){ const i=lsb(x); if(!(CONE_L[i]&d)&&!(CONE_L[i]&l)) s-=34-5*sqRow(i); }
  // kings: active in the middle; a king with nowhere to go is worth much less
  if(dk){ s+=pop(dk&M_KMID)*6; const e=~(d|l); for(let x=dk;x;x&=x-1){ const b=x&-x; if(!((downTo(e)|upTo(e))&b)) s-=20; } }
  if(lk){ s-=pop(lk&M_KMID)*6; const e=~(d|l); for(let x=lk;x;x&=x-1){ const b=x&-x; if(!((downTo(e)|upTo(e))&b)) s+=20; } }
  // few pieces: the side ahead closes in on the last kings; the side behind wants a double corner
  if(tot<=8&&nd!==nl){ const up=nd>nl?1:-1, A=nd>nl?dk:lk, B=nd>nl?l:d; let c=0,n=0; for(let x=A;x;x&=x-1){ const i=lsb(x); for(let y=B;y;y&=y-1){ const j=lsb(y); c+=Math.max(Math.abs(sqRow(i)-sqRow(j)),Math.abs(sqCol(i)-sqCol(j))); n++; } }
    if(n) s-=up*Math.round(c/n*5); if(B&k&(M_DCD|M_DCL)) s-=up*8; }
  return s; }
function evaluate(me,op,k,side){ if(SR.give) return evalGive(me,op,k,side);
  let s=side===DARK?evalDark(me,op,k):-evalDark(op,me,k); const tot=pop(me|op);
  // "the move": with few pieces, an odd number in your own columns with you to play means they run out of moves first
  if(tot<=10&&pop(me)===pop(op)) s+=(pop((me|op)&(side===DARK?M_SYS:~M_SYS))&1)?7:-7;
  return s+3; }
// Giveaway: fewer pieces is better, and pieces the other side can be made to take are better still
function evalGive(me,op,k,side){ const a=pop(me), b=pop(op), ka=pop(me&k), kb=pop(op&k); let s=(b-a)*60+(ka-kb)*25;
  s-=pop(steppers(me,op,k,side))*3-pop(steppers(op,me,k,side^1))*3; if(a===1&&b>1) s-=40; if(b===1&&a>1) s+=40;
  return s+(pop(me&M_CENTRE)-pop(op&M_CENTRE))*2; }

// ---------- draws inside the search ----------
function drawish(hl,hh,at){ const h=HF[at]; if(h>=DRAW_PLIES) return true; for(let i=at-4,z=Math.max(0,at-h);i>=z;i-=2) if(PH[i]===hl&&PHH[i]===hh) return true; return false; }
// what the position after a move is worth before searching: a finished game, or a table hit. NONE if it isn't known
const NONE=99999;
function known3(me,op,k,side,ply){ if(!SR.egt) return NONE; const v=egProbe(me,op,k,side); return v<0?NONE:v===0?0:(v&1)?-MATE+ply+v-1:MATE-ply-v+1; }

// ---------- move ordering ----------
function orderMoves(o,n,ttm,ply,side){ const k1=CX.kill[(ply&127)*2], k2=CX.kill[(ply&127)*2+1];
  for(let i=o,z=o+n;i<z;i++){ if(i-o===ttm){ L_S[i]=1e8; continue; } const id=L_F[i]|(L_T[i]<<5); L_S[i]=L_C[i]?1e6+pop(L_C[i])*1000:id===k1?9e5:id===k2?8e5:CX.hist[side*1024+id]+((side===DARK?L_T[i]>27:L_T[i]<4)?5e3:0); } }
// brings the next best move to the front; keeps its original number (the table stores moves by number)
const L_N=new Uint8Array(128*LM);
function pickMove(i,z){ let b=i; for(let j=i+1;j<z;j++) if(L_S[j]>L_S[b]) b=j; if(b!==i){ let t=L_F[i]; L_F[i]=L_F[b]; L_F[b]=t; t=L_T[i]; L_T[i]=L_T[b]; L_T[b]=t; t=L_C[i]; L_C[i]=L_C[b]; L_C[b]=t; t=L_S[i]; L_S[i]=L_S[b]; L_S[b]=t; t=L_N[i]; L_N[i]=L_N[b]; L_N[b]=t; } }
const kingsAfter=(k,f,t,c,side)=>{ const fb=1<<f, tb=1<<t, x=k&~c; return k&fb?(x&~fb)|tb:(side===DARK?t>27:t<4)?x|tb:x; };
function killer(i,ply,d,side){ const id=L_F[i]|(L_T[i]<<5), q=(ply&127)*2; if(CX.kill[q]!==id){ CX.kill[q+1]=CX.kill[q]; CX.kill[q]=id; } const h=side*1024+id; CX.hist[h]=Math.min(4e5,CX.hist[h]+d*d); }
function ttStore(hl,hh,d,f,s,m,ply){ const c=CX, i=hl&c.mask; if(c.K[i]===hh&&c.D[i]>d&&f!==T_EXACT) return; c.K[i]=hh; c.M[i]=m; c.S[i]=toTT(s,ply); c.D[i]=d; c.F[i]=f; }

// ---------- near the leaves (plain functions) ----------
// d ≤ 0: quiet positions are evaluated; a waiting jump is always played out
function qs(me,op,k,side,a,b,ply,qd){ SR.nodes++; const kn=known3(me,op,k,side,ply); if(kn!==NONE) return kn;
  if(!me) return SR.give?MATE-ply:-MATE+ply;
  const j=jumpers(me,op,k,side); if(!j){ if(!steppers(me,op,k,side)) return SR.give?MATE-ply:-MATE+ply; return evaluate(me,op,k,side); }
  if(qd>=SR.qlim||ply>=120) return evaluate(me,op,k,side);
  const n=genList(me,op,k,side,ply), o=ply*LM; let best=-INF;
  for(let i=o,z=o+n;i<z;i++){ const f=L_F[i], t=L_T[i], c=L_C[i], s=-qs(op&~c,(me&~(1<<f))|(1<<t),kingsAfter(k,f,t,c,side),side^1,-b,-a,ply+1,qd+1); if(s>best){ best=s; if(s>a){ a=s; if(s>=b) return s; } } }
  return best; }
function ab(me,op,k,side,d,a,b,ply){ if(d<=0||ply>=110) return qs(me,op,k,side,a,b,ply,0); SR.nodes++;
  if(!me) return SR.give?MATE-ply:-MATE+ply;
  const kn=known3(me,op,k,side,ply); if(kn!==NONE) return kn;
  const dk=side?op:me, lt=side?me:op, hl=hash1(dk,lt,k,side), hh=hash2(dk,lt,k,side), at=SR.base+ply; if(drawish(hl,hh,at)) return 0; PH[at]=hl; PHH[at]=hh;
  const x=hl&CX.mask; let ttm=255; if(CX.K[x]===hh){ ttm=CX.M[x]; if(CX.D[x]>=d){ const s=fromTT(CX.S[x],ply), f=CX.F[x]; if(f===T_EXACT||(f===T_LOWER&&s>=b)||(f===T_UPPER&&s<=a)) return s; } }
  const n=genList(me,op,k,side,ply), o=ply*LM, z=o+n; if(!n) return SR.give?MATE-ply:-MATE+ply;
  for(let i=o;i<z;i++) L_N[i]=i-o; orderMoves(o,n,ttm,ply,side); const a0=a, ext=n===1&&L_C[o]?1:0; let best=-INF, bm=0;
  for(let i=o;i<z;i++){ pickMove(i,z); const f=L_F[i], t=L_T[i], c=L_C[i], fb=1<<f, k2=kingsAfter(k,f,t,c,side), nd=d-1+ext; HF[at+1]=c||!(k&fb)?0:HF[at]+1; let s;
    const m2=op&~c, o2=(me&~fb)|(1<<t), r=d>=3&&i-o>=3&&!c&&k2===k?1:0;
    if(i===o) s=-ab(m2,o2,k2,side^1,nd,-b,-a,ply+1); else { s=-ab(m2,o2,k2,side^1,nd-r,-a-1,-a,ply+1); if(s>a&&(r||s<b)) s=-ab(m2,o2,k2,side^1,nd,-b,-a,ply+1); }
    if(s>best){ best=s; bm=L_N[i]; if(s>a){ a=s; if(s>=b){ if(!c) killer(i,ply,d,side); break; } } } }
  ttStore(hl,hh,d,best>=b?T_LOWER:best>a0?T_EXACT:T_UPPER,best,bm,ply); return best; }

// ---------- further from the leaves (generator: yields when the slice is used up) ----------
function* gab(me,op,k,side,d,a,b,ply,pv){ if(ply>=110) return qs(me,op,k,side,a,b,ply,0); SR.nodes++;
  if(!me) return SR.give?MATE-ply:-MATE+ply;
  const kn=known3(me,op,k,side,ply); if(kn!==NONE) return kn;
  const dk=side?op:me, lt=side?me:op, hl=hash1(dk,lt,k,side), hh=hash2(dk,lt,k,side), at=SR.base+ply; if(drawish(hl,hh,at)) return 0; PH[at]=hl; PHH[at]=hh;
  const x=hl&CX.mask; let ttm=255; if(CX.K[x]===hh){ ttm=CX.M[x]; if(!pv&&CX.D[x]>=d){ const s=fromTT(CX.S[x],ply), f=CX.F[x]; if(f===T_EXACT||(f===T_LOWER&&s>=b)||(f===T_UPPER&&s<=a)) return s; } }
  const n=genList(me,op,k,side,ply), o=ply*LM, z=o+n; if(!n) return SR.give?MATE-ply:-MATE+ply;
  for(let i=o;i<z;i++) L_N[i]=i-o; orderMoves(o,n,ttm,ply,side); const a0=a, ext=n===1&&L_C[o]?1:0; let best=-INF, bm=0;
  for(let i=o;i<z;i++){ pickMove(i,z); const f=L_F[i], t=L_T[i], c=L_C[i], fb=1<<f, k2=kingsAfter(k,f,t,c,side), nd=d-1+ext; HF[at+1]=c||!(k&fb)?0:HF[at]+1; let s;
    const m2=op&~c, o2=(me&~fb)|(1<<t), r=i-o>=3&&!c&&k2===k?(i-o>=7&&d>6?2:1):0, rd=nd-r;
    if(i===o) s=nd>=GEN_MIN?-(yield* gab(m2,o2,k2,side^1,nd,-b,-a,ply+1,pv)):-ab(m2,o2,k2,side^1,nd,-b,-a,ply+1);
    else { s=rd>=GEN_MIN?-(yield* gab(m2,o2,k2,side^1,rd,-a-1,-a,ply+1,false)):-ab(m2,o2,k2,side^1,rd,-a-1,-a,ply+1);
      if(!SR.stop&&s>a&&(r||s<b)) s=nd>=GEN_MIN?-(yield* gab(m2,o2,k2,side^1,nd,-b,-a,ply+1,pv)):-ab(m2,o2,k2,side^1,nd,-b,-a,ply+1); }
    if(SR.stop) return 0;
    if(s>best){ best=s; bm=L_N[i]; if(s>a){ a=s; if(s>=b){ if(!c) killer(i,ply,d,side); break; } } }
    if(now()>=SR.slice){ yield 0; if(now()>=SR.hard) SR.stop=true; } }
  ttStore(hl,hh,d,best>=b?T_LOWER:best>a0?T_EXACT:T_UPPER,best,bm,ply); return best; }

// ---------- root ----------
// one iteration: every root move, best first. With `all`, each move gets a usable score (window best−300 … ∞)
function* groot(p,d,root,all){ const side=p.side, me=p.b[side], op=p.b[side^1], k=p.k, at=SR.base; let a=-INF, best=-INF, bm=root[0].m;
  for(let i=0;i<root.length;i++){ const R=root[i], m=R.m, fb=1<<m.f, m2=op&~m.c, o2=(me&~fb)|(1<<m.t), k2=kingsAfter(k,m.f,m.t,m.c,side), nd=d-1; HF[at+1]=m.c||!(k&fb)?0:HF[at]+1; let s;
    const lo=all?Math.max(-INF,(best>-INF?best:-INF)-300):a, go=function*(x,y,pv){ return nd>=GEN_MIN?-(yield* gab(m2,o2,k2,side^1,nd,x,y,1,pv)):-ab(m2,o2,k2,side^1,nd,x,y,1); };
    if(i===0||all) s=yield* go(-INF,-lo,true); else { s=yield* go(-a-1,-a,false); if(!SR.stop&&s>a) s=yield* go(-INF,-a,true); }
    if(SR.stop) return i>0?{best,bm,partial:true}:null;
    R.s=s; R.d=d; if(s>best){ best=s; bm=m; } if(s>a) a=s;
    if(now()>=SR.slice){ yield 0; if(now()>=SR.hard) SR.stop=true; } }
  return {best,bm}; }
// the game's own past, so the search sees repetitions and the 40-move rule coming
function loadHistory(p){ const h=p.hist, n=Math.min(h.length/2,p.half+1,300), o=h.length/2-n; for(let i=0;i<n;i++){ PH[i]=h[(o+i)*2]; PHH[i]=h[(o+i)*2+1]; } SR.base=n-1; HF[n-1]=p.half; }
// Iterative deepening. o: {depth, time (ms, soft), hard (ms), all, qlim, egt, fresh}. Returns {move, score, depth, nodes, root, pv}.
function* thinkGen(p,o){ o=o||{}; const t0=now(), maxD=o.depth||60, soft=o.time||0, hard=o.hard||(soft?soft*2:o.depth?20000:4000);
  SR.stop=false; SR.nodes=0; SR.qlim=o.qlim!=null?o.qlim:99; SR.hard=t0+hard; SR.give=p.give; SR.egt=!p.give&&EG.ready&&o.egt!==false; loadHistory(p); CX.kill.fill(0); if(o.fresh) ttClear(); else for(let i=0;i<CX.hist.length;i++) CX.hist[i]>>=2;
  if(p.give!==CX.give){ ttClear(); CX.give=p.give; }
  const lm=legalMoves(p); if(!lm.length) return {move:null,score:p.give?MATE:-MATE,depth:0,nodes:0,root:[],pv:[]};
  const root=lm.map(m=>({m,s:-INF,d:0}));
  if(lm.length===1&&!o.all) return {move:lm[0],score:0,depth:0,nodes:0,root,forced:true,pv:[lm[0]]};
  let res={move:root[0].m,score:0,depth:0};
  for(let d=1;d<=maxD;d++){ const r=yield* groot(p,d,root,!!o.all);
    if(!r) break; if(r.partial){ res={move:r.bm,score:r.best,depth:d-1}; break; }
    res={move:r.bm,score:r.best,depth:d}; root.sort((x,y)=>(y.d-x.d)||(y.s-x.s));
    if(SR.stop) break; if(Math.abs(r.best)>=MATE_IN&&MATE-Math.abs(r.best)<=d+1&&!o.all) break; if(EG.ready&&SR.egt&&Math.abs(r.best)>=MATE_IN&&d>=12&&!o.all) break;
    if(soft&&now()-t0>soft*0.5) break; }
  res.nodes=SR.nodes; res.root=root; res.ms=now()-t0; res.pv=pvLine(p,res.move,10); return res; }
// run a generator search to the end (Node tests, calibration)
function runGen(gen){ let r; SR.slice=Infinity; do{ r=gen.next(); }while(!r.done); return r.value; }
const think=(p,o)=>runGen(thinkGen(p,o));
function pvLine(p,first,n){ const out=[], q=clonePos(p); let m=first;
  while(m&&out.length<n){ out.push(m); makeMove(q,m); const i=q.hl&CX.mask; if(CX.K[i]!==q.hh||!CX.F[i]) break; const c=genList(q.b[q.side],q.b[q.side^1],q.k,q.side,126), j=CX.M[i]; if(j>=c) break; const o=126*LM+j; m=legalMoves(q).find(x=>x.f===L_F[o]&&x.t===L_T[o]&&x.c===L_C[o]); }
  return out; }

// Searches share the move lists and the path arrays. When the page switches from an unfinished search to another one, it
// keeps a copy of the first one's, and puts it back before that search goes on.
const saveScratch=()=>[L_F,L_T,L_C,L_S,PH,PHH,HF].map(a=>a.slice());
const loadScratch=s=>{ [L_F,L_T,L_C,L_S,PH,PHH,HF].forEach((a,i)=>a.set(s[i])); };

// ---------- the 8 strengths ----------
// Weaker levels use depth caps, evaluation noise and a set chance to play any legal move (tools/calibrate.js). No rating
// numbers: there is nothing honest to anchor them to.
const STRENGTHS=[null,
 {name:'Pebble',depth:1,qlim:0,noise:48,blunder:.18},
 {name:'Twig',depth:2,qlim:0,noise:85,blunder:.32},
 {name:'Lantern',depth:3,qlim:2,noise:75,blunder:.20},
 {name:'Brook',depth:5,qlim:99,noise:56,blunder:.12},
 {name:'Falcon',depth:7,qlim:99,noise:46,blunder:.07},
 {name:'Tower',depth:9,qlim:99,noise:30,blunder:.03,egt:1},
 {name:'Sage',time:1000,qlim:99,noise:5,blunder:0,egt:1},
 {name:'Titan',time:2000,qlim:99,noise:0,blunder:0,egt:1}];
const gauss=r=>{ let u=0; for(let i=0;i<4;i++) u+=r(); return (u-2)*1.7; };
// The computer's move. Weak levels pick among root scores with noise; every level varies its first moves among near-equal ones.
function* computerMoveGen(p,level,rnd,o){ const L=STRENGTHS[level]; o=o||{}; const ply=p.ply+(o.ply0||0), early=ply<6&&!p.give, all=L.noise>0||L.blunder>0||early, tm=o.time!=null?o.time:L.time||0;
  if(rnd()<L.blunder){ const ms=legalMoves(p); if(ms.length>1) return {move:ms[Math.floor(rnd()*ms.length)],score:0,blunder:true}; }
  const res=yield* thinkGen(p,{depth:L.time?60:early&&L.depth>7?7:L.depth,time:early&&tm?tm/2:tm,hard:L.time?tm*2:(o.hard||4000),all,qlim:L.qlim,egt:!!L.egt});
  if(!all||res.forced||!res.move) return res;
  const root=res.root.filter(r=>r.d===res.depth||res.depth===0), nz=early?Math.max(L.noise,6):L.noise; let bi=root[0]||res.root[0], bs=-Infinity;
  for(const r of root){ const v=Math.abs(r.s)>=MATE_IN?r.s:r.s+gauss(rnd)*nz; if(v>bs){ bs=v; bi=r; } }
  return {move:bi.m,score:bi.s,depth:res.depth}; }
const computerMove=(p,level,rnd,o)=>runGen(computerMoveGen(p,level,rnd,o));
// Offer a draw: accepted when the position is level and at least 20 moves each have been played.
const acceptsDraw=(plies,score)=>plies>=40&&Math.abs(score)<=40;

// ---------- hints ----------
function* hintGen(p){ return yield* thinkGen(p,{depth:15,time:700,hard:1500}); }

// ---------- post-game analysis ----------
// Every position is searched to one fixed depth. Win chance from the mover's view: W(cp) = 100/(1+e^(−cp/WIN_K)). A move's
// loss L = W(best) − W(after). Move accuracy = 100·e^(−L/ACC_K); a player's accuracy is the mean over their moves, leaving
// out forced moves (only one legal), a drawn opening, and moves made when the game was already decided (a win chance above
// 95% or below 5%), which would lift every winner's score. ACC_K is set so that an ordinary player who has just beaten a level gets 75%
// about half the time (tools/accuracy.js).
const AN_DEPTH=9, WIN_K=110, ACC_K=3.5, DECIDED=95, CX_AN=mkCtx(16);
const winPct=cp=>cp>=MATE_IN?100:cp<=-MATE_IN?0:100/(1+Math.exp(-cp/WIN_K));
const moveAcc=L=>100*Math.exp(-Math.max(0,L)/ACC_K);
const classify=(L,isBest)=>isBest||L<=1.5?'best':L<=6?'good':L<=14?'inaccuracy':L<=28?'mistake':'blunder';
// one position at a time, resumable: state = {evals:[{s, m (id), f (forced)}]}
function* analyseGen(g,state,o){ o=o||{}; state.evals=state.evals||[]; const p=posAt(g,state.evals.length);
  while(state.evals.length<=g.moves.length){ const i=state.evals.length, st=gameStatus(p); let e;
    if(st.over) e={s:st.winner==null?0:st.winner===p.side?MATE:-MATE,m:'',over:1};
    else { const keep=CX; CX=CX_AN; const r=yield* thinkGen(p,{depth:o.depth||AN_DEPTH,hard:60000,fresh:true,all:false}); CX=keep; e={s:r.forced?null:r.score,m:r.move.id,f:r.forced?1:0};
      // a shot that was there: proved with the puzzle solver, only where the move played looks wrong (labelled below)
      if(!e.f&&typeof solveGen==='function'&&!g.give&&i<g.moves.length&&g.moves[i]!==e.m&&r.score>=70){ const sv=runGen(solveGen(p,{k:'shot',g:1},3)); if(sv.n) e.shot=sv.n; } }
    state.evals.push(e); if(i<g.moves.length) makeMove(p,byId(p,g.moves[i])); yield {i,n:g.moves.length+1}; }
  return analysisSummary(g,state); }
function analysisSummary(g,state){ const raw=state.evals, first=fromFEN(g.start).side, ev=raw.map(e=>Object.assign({},e)), out=[], acc=[[],[]], every=[[],[]];
  for(let i=ev.length-1;i>=0;i--) if(ev[i].s==null) ev[i].s=i+1<ev.length?-ev[i+1].s:0; // a forced move is worth what it leads to
  const q=fromFEN(g.start,g.give);
  for(let i=0;i<g.moves.length;i++){ const side=(first+i)&1, before=ev[i].s, after=-ev[i+1].s, best=ev[i].m===g.moves[i]||after>=before-4, L=best?0:Math.max(0,winPct(before)-winPct(after));
    let cls=ev[i].f?'forced':g.open>=0&&i<3?'open':classify(L,best); if(cls!=='open'&&ev[i].shot&&L>6){ const m=byId(q,g.moves[i]), sv=runGen(solveGen(q,{k:'shot',g:1},3,m)); if(!sv.n) cls='missed'; }
    makeMove(q,byId(q,g.moves[i])); out.push({cls,loss:Math.round(L*10)/10,best:ev[i].m,before,after,side}); if(!ev[i].f&&cls!=='open'){ const w=winPct(before); every[side].push(moveAcc(L)); if(w<=DECIDED&&w>=100-DECIDED) acc[side].push(moveAcc(L)); } }
  const mean=a=>a.length?Math.round(a.reduce((x,y)=>x+y,0)/a.length*10)/10:null;
  const graph=ev.map((e,i)=>{ const w=((first+i)&1)?-e.s:e.s; return Math.max(-500,Math.min(500,w)); }); // from Dark's view
  return {moves:out,acc:[0,1].map(c=>mean(acc[c].length?acc[c]:every[c])),graph}; }
