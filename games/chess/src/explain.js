// ===================== Why a puzzle move is best, and what a puzzle asks for =====================
// Pure (no DOM). Every sentence is a fact checked on the actual position with the rules engine: who attacks what, which
// captures are legal, what the solution does next. Nothing is taken from the puzzle's theme tags, and a pattern that
// the line doesn't use isn't mentioned. A fact is {k: kind, a: [parts], ar: [[from, to] arrows]}; the page turns kinds
// into text (EXPLAIN_TEXT), so each language gets whole sentences.
// Parts: {o:[piece, square]} "the rook on d8" (object), {s:[piece, square]} "The rook on d8" (subject), or a string
// (a move in SAN, a square, a number).

const EV=[0,1,3,3,5,9,100];
const pcObj=(p,s)=>({o:[p.b[s]&7,sqName(s)]}), pcSub=(p,s)=>({s:[p.b[s]&7,sqName(s)]});
// squares the piece on s attacks (its own side's pieces included, so this also answers "does it guard t?")
function attacksOf(p,s){ const b=p.b, pc=b[s], t=pc&7, out=[]; if(!pc) return out;
  if(t===PAWN){ for(const d of pc>>3?[-15,-17]:[15,17]) if(!((s+d)&0x88)) out.push(s+d); return out; }
  if(t===KNIGHT||t===KING){ for(const d of t===KNIGHT?ND:KD) if(!((s+d)&0x88)) out.push(s+d); return out; }
  for(const d of t===BISHOP?BD:t===ROOK?RD:KD){ let x=s+d; while(!(x&0x88)){ out.push(x); if(b[x]) break; x+=d; } }
  return out; }
const guards=(p,s,t)=>attacksOf(p,s).includes(t);
const attackersOf=(p,t,c)=>{ const o=[]; for(let s=0;s<120;s++){ if(s&0x88){ s+=7; continue; } if(p.b[s]&&(p.b[s]>>3)===c&&s!==t&&guards(p,s,t)) o.push(s); } return o; };
const capSq=(p,m)=>mFlags(m)&F_EP?mTo(m)+(p.side?16:-16):mTo(m);
const isCap=m=>!!(mFlags(m)&F_CAP);
// where a move's piece lands (castling: the king's square)
const landSq=m=>mFlags(m)&F_CASTLE?(mFrom(m)&0x70)+(castleSide(m)?2:6):mTo(m);
function withMove(p,m,fn){ makeMove(p,m); const r=fn(p); unmakeMove(p); return r; }
// legal captures onto a square for the side to move
const capsOn=(p,sq)=>legalMoves(p,true).filter(m=>isCap(m)&&capSq(p,m)===sq);
const isMate=p=>inCheck(p)&&!legalMoves(p).length;
const matesIn1=p=>legalMoves(p).filter(m=>withMove(p,m,isMate));
// the same position with the other side to move (only asked when it isn't leaving a king to be taken)
function passed(p,fn){ makeNull(p); const r=fn(p); unmakeNull(p); return r; }
// Material for the side to move once every worthwhile capture is played out (in points: 1, 3, 3, 5, 9).
function settled(p,a,b,d){ a=a==null?-999:a; b=b==null?999:b; d=d||0; const c=p.side, chk=inCheck(p);
  const stand=material(p,c)-material(p,c^1); if(d>=10) return stand;
  if(!chk||d>=4){ if(stand>=b) return stand; if(stand>a) a=stand; }
  const all=chk&&d<4, ms=legalMoves(p,!all); if(all&&!ms.length) return -500;
  ms.sort((x,y)=>(EV[p.b[mTo(y)]&7]*10-EV[p.b[mFrom(y)]&7]+mPromo(y)*50)-(EV[p.b[mTo(x)]&7]*10-EV[p.b[mFrom(x)]&7]+mPromo(x)*50));
  let best=all?-500:a;
  for(const m of ms){ makeMove(p,m); const s=-settled(p,-b,-a,d+1); unmakeMove(p); if(s>best) best=s; if(s>a) a=s; if(a>=b) break; }
  return best; }
// can the piece on s take something worth taking on t? (worth more than itself, or nothing takes back)
function worthTaking(p,s,t){ const v=p.b[t]; if(!v||(v>>3)===p.side) return false; if((v&7)===KING) return true;
  const m=legalMoves(p,true).find(x=>mFrom(x)===s&&isCap(x)&&mTo(x)===t); if(!m) return false;
  return EV[v&7]>EV[p.b[s]&7]||withMove(p,m,q=>!capsOn(q,t).length); }
const lineStep=(a,b)=>{ const df=(b&7)-(a&7), dr=(b>>4)-(a>>4); if(!df&&!dr||df&&dr&&Math.abs(df)!==Math.abs(dr)) return 0; return Math.sign(dr)*16+Math.sign(df); };
const between=(a,b,x)=>{ const d=lineStep(a,b); if(!d) return false; for(let s=a+d;s!==b;s+=d) if(s===x) return true; return false; };

// no enemy pawn in front of it, on its own file or the ones beside it
function passedPawn(p,s){ const c=p.b[s]>>3, up=c?-16:16; for(let x=s+up;!(x&0x88);x+=up) for(let d=-1;d<=1;d++) if(!((x+d)&0x88)&&p.b[x+d]===(PAWN|(c^1)<<3)) return false; return true; }
// what a later move does, for "After Kxh7, Ng5+ …": k is '…' + mate / win / promo / check / on
function consequence(p,m,k){ const san=toSan(p,m);
  if(withMove(p,m,isMate)) return {k:k+'Mate',san};
  if(isCap(m)){ const c=capSq(p,m), v=EV[p.b[c]&7], own=EV[p.b[mFrom(m)]&7]; if(v>own||withMove(p,m,q=>!capsOn(q,mTo(m)).length)) return {k:k+'Win',san,o:pcObj(p,c)}; }
  if(mPromo(m)&&withMove(p,m,q=>!capsOn(q,mTo(m)).length)) return {k:k+'Promo',san};
  return {k:k+'On',san}; }

// One solver move: p is the position before it, m the move, r the opponent's reply in the line and n the solver's next move.
// facts that are true but don't explain much by themselves
const WEAK=['takes','check','only','afterOn','evade','calm'];
function explainMove(p,m,rUci,nUci){ const F=[], add=(k,a,ar)=>F.push({k,a:a||[],ar:ar||[]});
  const c=p.side, them=c^1, from=mFrom(m), to=landSq(m), castle=!!(mFlags(m)&F_CASTLE), pc=p.b[from], ty=mPromo(m)||pc&7;
  const cap=isCap(m), cs=cap?capSq(p,m):-1, capV=cap?EV[p.b[cs]&7]:0, capO=cap?pcObj(p,cs):null, capGuards=cap?attacksOf(p,cs):[];
  const wasChk=inCheck(p), before=clonePos(p), stood=material(p,c)-material(p,them);
  const oppMates=wasChk?[]:passed(p,q=>matesIn1(q).map(x=>toSan(q,x)));
  makeMove(p,m);
  const replies=legalMoves(p), ek=p.k[them], checkers=attackersOf(p,ek,c), chk=checkers.length>0;
  const r=rUci?fromUci(p,rUci,replies):0; let n=0, afterR=null;
  if(r){ afterR=clonePos(p); makeMove(afterR,r); n=nUci?fromUci(afterR,nUci):0; }
  const takers=castle?[]:capsOn(p,to), taken=r&&isCap(r)&&capSq(p,r)===to;

  if(chk&&!replies.length){ // ---------- checkmate ----------
    const ch=checkers[0], own=KD.map(d=>ek+d).filter(x=>!(x&0x88)), blocked=own.filter(x=>p.b[x]&&(p.b[x]>>3)===them);
    const home=them?7:0, fwd=[-1,0,1].map(d=>ek+(them?-16:16)+d).filter(x=>!(x&0x88));
    const ar=checkers.map(s=>[s,ek]);
    if(blocked.length===own.length) add('mateSmother',[],ar);
    else if((ek>>4)===home&&fwd.every(x=>blocked.includes(x))&&checkers.some(s=>(s>>4)===home)) add('mateBack',[],ar);
    else add('mate',[],ar);
    if(checkers.length>1) add('double',[],ar);
    else if(kdist(ch,ek)===1){ const g=attackersOf(p,ch,c); if(g.length) add('guarded',[pcSub(p,g[0]),sqName(ch)],[[g[0],ch]]); }
    pinnedTaker(); if(mPromo(m)) add('promo'+mPromo(m)); unmakeMove(p); return F; }

  // ---------- what it takes ----------
  if(mPromo(m)) add('promo'+mPromo(m));
  if(cap){ if(!takers.length) add('free',[capO]); else if(capV>EV[ty]) add('worth',[capO]); else if(capV===EV[ty]) add('trade',[capO]); else add('takes',[capO]);
    if(n&&isCap(n)&&capGuards.includes(capSq(afterR,n))&&capSq(afterR,n)!==cs&&!(taken&&capSq(afterR,n)===to)) add('unguard',[sqName(capSq(afterR,n))]); }
  if(wasChk&&!chk) add(before&&legalMoves(before).length===1?'forced':'evade');
  if(ty===PAWN&&!cap&&passedPawn(p,to)) add('passed');
  // ---------- offering a piece: what the capture allows ----------
  const offers=takers.length>0&&EV[ty]>capV&&takers.some(x=>EV[ty]-capV>0&&(EV[p.b[mFrom(x)]&7]<EV[ty]||!withMove(p,x,q=>capsOn(q,to).length)));
  let gave=false;
  if(taken&&n&&EV[ty]>capV){ gave=true; const back=isCap(n)?EV[afterR.b[capSq(afterR,n)]&7]:0; // taking back enough makes it an exchange, not a sacrifice
    if(capV+back<EV[ty]) add('sac'); }
  // ---------- double attacks ----------
  const mine=passedAttack();
  function passedAttack(){ if(castle) return []; return passed(p,q=>attacksOf(q,to).filter(t=>worthTaking(q,to,t))); }
  const safe=!offers&&!(takers.length&&takers.some(x=>EV[p.b[mFrom(x)]&7]<EV[ty]));
  const nextTakes=n&&isCap(n)?capSq(afterR,n):-1, nextFrom=n?mFrom(n):-1, last=!rUci||!nUci;
  // the reply may move the attacked piece away, so a target "falls" if the next move takes the piece still standing there
  const falls=t=>nextTakes===t&&!(r&&(mTo(r)===t));
  let lead=false;
  const big=mine.filter(t=>EV[p.b[t]&7]>1); // the king and pieces: hitting a loose pawn as well isn't a fork worth the name
  if(big.length>1&&safe&&(last||nextFrom===to&&big.some(falls))){ const t=big.sort((x,y)=>(falls(y)-falls(x))||EV[p.b[y]&7]-EV[p.b[x]&7]).slice(0,2).sort((x,y)=>EV[p.b[y]&7]-EV[p.b[x]&7]);
    add('fork',[pcObj(p,t[0]),pcObj(p,t[1])],t.map(x=>[to,x])); lead=true; }
  // skewer: the front piece has to move and the one behind it falls
  if(!lead&&safe&&(ty===BISHOP||ty===ROOK||ty===QUEEN)) for(const t of mine){ const d=lineStep(to,t); let x=t+d; while(!(x&0x88)&&!p.b[x]) x+=d;
    if(x&0x88||(p.b[x]>>3)!==them||nextFrom!==to||nextTakes!==x||r&&mTo(r)===x||r&&mFrom(r)!==t) continue; add('skewer',[pcObj(p,t),pcObj(p,x)],[[to,x]]); lead=true; break; }
  // discovered attack: the move opens a line for another piece
  for(let s=0;s<120;s++){ if(s&0x88){ s+=7; continue; } const q=p.b[s]; if(!q||(q>>3)!==c||s===to||(q&7)<BISHOP||(q&7)>QUEEN) continue; let hit=false;
    for(const t of attacksOf(p,s)){ if(!p.b[t]||(p.b[t]>>3)!==them||!between(s,t,from)||guards(before,s,t)) continue;
      const king=t===ek; if(!king&&!((last||nextFrom===s&&falls(t))&&passed(p,z=>worthTaking(z,s,t)))) continue;
      add(king?'discCheck':'disc',king?[pcSub(p,s)]:[pcSub(p,s),pcObj(p,t)],[[s,t]]); lead=hit=true; break; }
    if(hit) break; }
  if(checkers.length>1) add('double',[],checkers.map(s=>[s,ek]));
  // pin against the king
  if(!castle&&(ty===BISHOP||ty===ROOK||ty===QUEEN)) for(const t of attacksOf(p,to)){ if(!p.b[t]||(p.b[t]>>3)!==them||t===ek) continue; const d=lineStep(to,t); let x=t+d; while(!(x&0x88)&&!p.b[x]) x+=d;
    if(x!==ek||!(last||falls(t))) continue; if(guards(before,from,t)&&lineStep(from,t)===d) continue; add('pin',[pcObj(p,t)],[[to,ek]]); lead=true; break; }
  pinnedTaker();
  function pinnedTaker(){ if(castle) return; for(const s of attackersOf(p,to,them)){ if((p.b[s]&7)===KING||replies.some(x=>mFrom(x)===s&&mTo(x)===to)) continue;
      const q=genMoves(p,[]).find(x=>mFrom(x)===s&&mTo(x)===to&&isCap(x)); if(!q) continue; const k0=attackersOf(p,ek,c).filter(x=>x!==to); if(k0.length) continue;
      const pin=withMove(p,q,z=>attackersOf(z,z.k[them],c)); if(pin.length){ add('cantTake',[pcSub(p,s)],[[pin[0],ek]]); return; } } }
  // ---------- where the reply leaves the defence ----------
  if(r&&n){ const rs=mFrom(r), z=landSq(n), rk=(p.b[rs]&7)===KING, nChk=withMove(afterR,n,q=>inCheck(q)), wasGuard=!(mFlags(r)&F_CASTLE)&&guards(p,rs,z)&&!guards(afterR,mTo(r),z)&&z!==mTo(r);
    if(wasGuard&&z!==to&&(chk||taken)) { add('lure',[pcObj(p,rs),sqName(z)],[[rs,z]]); lead=true; }
    else if(taken&&rk&&nChk){ add('drag',[sqName(to)]); lead=true; }
    const q=consequence(afterR,n,'after'); if(gave||!lead&&!cap||q.k==='afterMate') add(q.k,[toSan(p,r,replies),q.san].concat(q.o?[q.o]:[]),[]); }
  // ---------- why it can't simply be taken ----------
  if(!taken&&offers){ const pun=takers.map(x=>{ const san=toSan(p,x,replies); return withMove(p,x,q=>{ const mt=matesIn1(q)[0]; if(mt) return {san,c:consequence(q,mt,'if')};
        let bs=-999,bm=0; for(const y of legalMoves(q,true)){ const s=withMove(q,y,z=>-settled(z)); if(s>bs){ bs=s; bm=y; } } if(!bm||bs<stood+1) return null; const cq=consequence(q,bm,'if'); return cq.k==='ifOn'?null:{san,c:cq}; }); });
    if(pun.every(Boolean)) for(const x of pun.slice(0,1)) add(x.c.k,[x.san,x.c.san].concat(x.c.o?[x.c.o]:[])); }
  // ---------- threats and forced replies ----------
  if(oppMates.length&&!(replies.some(x=>withMove(p,x,isMate)))&&!chk) add('stops',[oppMates[0]]);
  if(replies.length===1) add('only',[toSan(p,replies[0],replies)]);
  if(!chk){ const mt=passed(p,q=>{ const x=matesIn1(q)[0]; return x?toSan(q,x):''; }); if(mt){ add('threatMate',[mt]); lead=true; }
    else { const pr=passed(p,q=>{ const x=legalMoves(q,true).find(y=>mPromo(y)===QUEEN&&mFrom(y)===to&&!withMove(q,y,z=>capsOn(z,mTo(y)).length)); return x?toSan(q,x):''; }); if(pr) add('threatPromo',[pr]); }
    if(!lead&&mine.length&&safe) add('attacks',[pcObj(p,mine[0])],[[to,mine[0]]]); }
  else if(!lead&&replies.length>1) add('check');
  // a quiet last move: whatever the reply, the captures that follow win material
  if(last&&!F.some(f=>!WEAK.includes(f.k))&&replies.length){ let lo=99; for(const x of replies){ lo=Math.min(lo,withMove(p,x,q=>settled(q))-stood); if(lo<1) break; } if(lo>=1&&lo<99) add('every',[String(lo)]); }
  unmakeMove(p); return F; }

// At most three sentences a move: the strongest facts, kept in reading order.
const FACT_RANK=['mate','mateBack','mateSmother','fork','skewer','sac','afterMate','ifMate','afterWin','ifWin','afterPromo','ifPromo','promo5','promo4','promo3','promo2','planMate','planWin','planPromo','free','worth','threatMate','stops','discCheck','disc','double','pin','cantTake','guarded','lure','drag','forced','every','only','threatPromo','passed','trade','unguard','attacks','takes','evade','check','calm','afterOn'];
const pickFacts=F=>{ const top=F.slice().sort((x,y)=>FACT_RANK.indexOf(x.k)-FACT_RANK.indexOf(y.k)).slice(0,3); return F.filter(f=>top.includes(f)&&(f.k!=='afterOn'||top.length<2)); };

// The whole line, from the solver's side. Returns {steps:[{ply, san, uci, from, to, facts}], mate, promo, gain}: gain is the material
// won over the line in points (captures still hanging at the end are played out).
function explainLine(start,moves){ const p=fromFEN(start), me=p.side, bal=q=>material(q,me)-material(q,me^1), b0=bal(p), steps=[];
  let promo=false, quiet=true;
  for(let i=0;i<moves.length;i++){ const m=fromUci(p,moves[i]); if(!m) break;
    if(p.side===me){ if(mPromo(m)) promo=true; const san=toSan(p,m); steps.push({ply:i,san,uci:toUci(p,m),from:mFrom(m),to:landSq(m),facts:explainMove(p,m,moves[i+1],moves[i+2])}); }
    makeMove(p,m); }
  // a move with no point of its own yet: name the later move it is played for
  steps.forEach((st,i)=>{ if(st.facts.some(f=>!WEAK.includes(f.k))) return; st.facts=st.facts.filter(f=>f.k!=='afterOn');
    for(const t of steps.slice(i+1)){ const c=consequence(posAt({start,moves},t.ply),fromUci(posAt({start,moves},t.ply),t.uci),'plan'); if(c.k!=='planOn'){ st.facts.push({k:c.k,a:[c.san].concat(c.o?[c.o]:[]),ar:[]}); break; } } });
  steps.forEach(st=>{ st.facts=pickFacts(st.facts); if(!st.facts.length) st.facts.push({k:'calm',a:[],ar:[]}); });
  const mate=isMate(p), s=p.side===me?settled(p):-settled(p);
  return {steps,mate,promo,gain:mate?0:Math.min(s,bal(p))-b0}; }

// What a puzzle asks for: {kind:'mate'|'material'|'winning', n: the solver's moves}. It never names the pattern.
function puzzleGoal(pz){ const e=explainLine(pz.fen,pz.sol), n=Math.ceil(pz.sol.length/2);
  return {kind:e.mate?'mate':e.gain>0&&!e.promo?'material':'winning',n,side:fromFEN(pz.fen).side}; }

// For a move whose point no single fact shows (often a quiet king or pawn move): what the engine makes of the best other
// move. Resolves to a fact only when the engine clearly agrees with the puzzle; otherwise null, and nothing is claimed.
const needsCompare=st=>st.facts.every(f=>WEAK.includes(f.k));
function* compareGen(p,uci){ const m=fromUci(p,uci); if(legalMoves(p).length<2) return null;
  const r=yield* thinkGen(p,{depth:9,time:1500,hard:2500,all:true}), root=r.root.filter(x=>x.d===r.depth).sort((x,y)=>y.s-x.s);
  if(r.depth<5||root.length<2||root[0].m!==m||root[0].s<100||root[0].s-root[1].s<100) return null;
  // the search stops scoring a move once it is 300 worse, so past that only "at least that much worse" is known
  if(root[0].s-root[1].s>=300||root[0].s>=MATE_IN) return root[0].s-root[1].s>=300?{k:'cmpAll',a:[],ar:[]}:null;
  const pts=v=>(v>0?'+':v<0?'−':'')+(Math.abs(v)/100).toFixed(1);
  return {k:'cmp',a:[pts(root[0].s),toSan(p,root[1].m),pts(root[1].s)],ar:[]}; }
// The sentences (English; the translations are in i18n_2_why.js). {0}, {1}, {2} are the fact's parts.
const PIECE_OBJ=['','the pawn on {0}','the knight on {0}','the bishop on {0}','the rook on {0}','the queen on {0}','the king on {0}'];
const PIECE_SUB=['','The pawn on {0}','The knight on {0}','The bishop on {0}','The rook on {0}','The queen on {0}','The king on {0}'];
const EXPLAIN_TEXT={
  mate:'Checkmate: the king is attacked, has no safe square, and nothing can stop the attack.',
  mateBack:'Back-rank mate: the king is attacked along its own back rank, and its own pieces block the way out.',
  mateSmother:'Smothered mate: the king\'s own pieces fill every square around it.',
  double:'Double check: two pieces attack the king at once, so blocking or capturing one of them isn\'t enough.',
  guarded:'{0} protects {1}, so the king can\'t capture there.',
  promo5:'The pawn becomes a queen.', promo4:'The pawn becomes a rook.', promo3:'The pawn becomes a bishop.', promo2:'The pawn becomes a knight.',
  free:'It takes {0}, and nothing can take back.', worth:'It takes {0}, worth more than the piece that captures it.',
  trade:'It takes {0}: an even trade if your opponent takes back.', takes:'It takes {0}.', unguard:'The captured piece was guarding {0}.',
  evade:'It gets your king out of check.', forced:'It gets your king out of check, and it\'s the only legal move.', passed:'The pawn is passed: no enemy pawn can stop it.',
  sac:'It\'s a sacrifice: you give up more than you take, for what comes next.',
  fork:'Fork: it attacks {0} and {1} at the same time.', skewer:'Skewer: it attacks {0}. Once that moves, you take {1}.',
  discCheck:'Discovered check: the move opens a line. {0} now attacks the king.', disc:'Discovered attack: the move opens a line. {0} now attacks {1}.',
  pin:'Pin: it holds {0} in place, because the king stands behind on the same line.', cantTake:'{0} is pinned to the king, so it can\'t capture here.',
  lure:'It draws {0} away from guarding {1}.', drag:'It draws the king to {0}, where the next check hits.',
  afterMate:'After {0}, {1} is checkmate.', afterWin:'After {0}, {1} wins {2}.', afterPromo:'After {0}, {1} promotes, and nothing can take the new piece.', afterOn:'After {0}, {1} follows.',
  ifMate:'If {0}, then {1} is checkmate.', ifWin:'If {0}, then {1} wins {2}.', ifPromo:'If {0}, then {1} promotes, and nothing can take the new piece.',
  planMate:'The point comes later: {0} is checkmate.', planWin:'The point comes later: {0} wins {1}.', planPromo:'The point comes later: {0} promotes the pawn.',
  stops:'It also stops {0}, which would be checkmate against you.', only:'It leaves only one legal reply: {0}.',
  threatMate:'It threatens {0}, checkmate.', threatPromo:'It threatens {0}, a new queen.', attacks:'It attacks {0}.', check:'It\'s check, so your opponent has to answer that first.',
  every:'Whatever the reply, you win at least {0} points of material.', every1:'Whatever the reply, you win at least a pawn\'s worth of material.',
  calm:'A quiet move: no capture and no check, but it keeps your advantage.',
  cmp:'The engine rates it {0} for you. The next best move, {1}, gets only {2}.', cmpAll:'The engine checked every other move: each one is worse by three pawns or more.'};
// tr: the page's TF; san: how the page shows notation
function factText(f,tr,san){ const w=f.a.map(x=>x.o?tr(PIECE_OBJ[x.o[0]],x.o[1]):x.s?tr(PIECE_SUB[x.s[0]],x.s[1]):san(String(x)));
  return tr(EXPLAIN_TEXT[f.k==='every'&&f.a[0]==='1'?'every1':f.k],...w); }
const stepText=(st,tr,san)=>st.facts.map(f=>factText(f,tr,san)).join(' ');
function lineSummary(e,tr){ if(e.mate) return tr('The line ends in checkmate.'); if(e.gain===1) return tr('In all, you win a pawn\'s worth of material.');
  if(e.gain>1) return tr('In all, you win {0} points of material (pawn 1, knight or bishop 3, rook 5, queen 9).',e.gain); return tr('The line ends with a clearly better position for you.'); }
const GOAL_TEXT={mate:['Checkmate in 1 move','Checkmate in {0} moves'],material:['Win material in 1 move','Win material in {0} moves'],winning:['Get a winning position in 1 move','Get a winning position in {0} moves']};
const GOAL_HOW={mate:'Attack the king so that it can\'t escape. Any checkmate counts.',material:'Come out ahead: win a piece or pawns that your opponent can\'t save.',winning:'Find the moves that leave you clearly ahead.'};
const goalText=(g,tr)=>tr(GOAL_TEXT[g.kind][g.n===1?0:1],g.n);
