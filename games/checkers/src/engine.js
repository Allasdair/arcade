// ===================== Checkers engine: board, rules, notation =====================
// American Checkers (English draughts). Pure (no DOM): Node tests and the page share it. The 32 dark squares fit one
// 32-bit number per side plus one for the kings. Square i (0–31) is number i+1 in standard notation: 1–4 is Dark's back
// row, 29–32 is Light's. Dark moves first, down the numbers' order. Games are saved as {start, moves (full paths)} and
// rebuilt by replaying, so a resumed game is exact.

// ---------- seeded randomness (Sweep's cyrb128 → sfc32) ----------
function cyrb128(str){ let h1=1779033703,h2=3144134277,h3=1013904242,h4=2773480762;
  for(let i=0,k;i<str.length;i++){ k=str.charCodeAt(i); h1=h2^Math.imul(h1^k,597399067); h2=h3^Math.imul(h2^k,2869860233); h3=h4^Math.imul(h3^k,951274213); h4=h1^Math.imul(h4^k,2716044179); }
  h1=Math.imul(h3^(h1>>>18),597399067); h2=Math.imul(h4^(h2>>>22),2869860233); h3=Math.imul(h1^(h3>>>17),951274213); h4=Math.imul(h2^(h4>>>19),2716044179);
  return [(h1^h2^h3^h4)>>>0,(h2^h1)>>>0,(h3^h1)>>>0,(h4^h1)>>>0]; }
function sfc32(a,b,c,d){ return function(){ a>>>=0;b>>>=0;c>>>=0;d>>>=0; let t=(a+b)|0; a=b^(b>>>9); b=(c+(c<<3))|0; c=(c<<21)|(c>>>11); d=(d+1)|0; t=(t+d)|0; c=(c+t)|0; return (t>>>0)/4294967296; }; }
const rngFor=str=>{ const s=cyrb128(String(str)); return sfc32(s[0],s[1],s[2],s[3]); };

// ---------- geometry ----------
// Everything that depends on the board's shape or on how kings move is in this block and the move generator below; the
// search only calls them (International draughts would replace these two parts).
const DARK=0, LIGHT=1, NSQ=32;
const sqRow=i=>i>>2, sqCol=i=>((i>>2)&1)?2*(i&3):2*(i&3)+1; // row 0 = squares 1–4; as printed in books, Dark on top
const sqOf=(r,c)=>r<0||r>7||c<0||c>7||((r+c)&1)===0?-1:r*4+(c>>1);
// directions: 0 up-left, 1 up-right, 2 down-left, 3 down-right. Dark men go down (2, 3), Light men up (0, 1).
const NB=new Int8Array(128), JP=new Int8Array(128); // the neighbour and the landing square behind it, or −1
for(let i=0;i<32;i++) for(let d=0;d<4;d++){ const dr=d<2?-1:1, dc=d&1?1:-1, r=sqRow(i), c=sqCol(i); NB[i*4+d]=sqOf(r+dr,c+dc); JP[i*4+d]=sqOf(r+2*dr,c+2*dc); }
const ROW_TOP=0xF, ROW_BOT=0xF0000000|0; // squares 1–4 (Light crowns here), 29–32 (Dark crowns here)
// squares from which moving down by 3, 4, 5 numbers is a real step (4 always is, except from the last row)
let DN3=0, DN5=0; for(let i=0;i<28;i++){ if((i>>2)&1){ if(i&3) DN3|=1<<i; } else if((i&3)!==3) DN5|=1<<i; }
const UP3=DN3<<3, UP5=DN5<<5; // the squares those steps land on
const pop=x=>{ x=x-((x>>>1)&0x55555555); x=(x&0x33333333)+((x>>>2)&0x33333333); return Math.imul((x+(x>>>4))&0x0F0F0F0F,0x01010101)>>>24; };
const lsb=x=>31-Math.clz32(x&-x);
// pieces that can step to an empty square, or jump: whole-board bit tricks
const downTo=e=>(e>>>4)|((e&UP3)>>>3)|((e&UP5)>>>5);  // squares one step above any square of e
const upTo=e=>(e<<4)|((e&DN3)<<3)|((e&DN5)<<5);       // squares one step below any square of e
function downJumpers(me,op,e){ const a=(e>>>4)&op, b=(((e&UP3)>>>3)|((e&UP5)>>>5))&op; return ((((a&UP3)>>>3)|((a&UP5)>>>5))|(b>>>4))&me; }
function upJumpers(me,op,e){ const a=(e<<4)&op, b=(((e&DN3)<<3)|((e&DN5)<<5))&op; return ((((a&DN3)<<3)|((a&DN5)<<5))|(b<<4))&me; }
function jumpers(me,op,k,side){ const e=~(me|op); return side===DARK?downJumpers(me,op,e)|upJumpers(me&k,op,e):upJumpers(me,op,e)|downJumpers(me&k,op,e); }
function steppers(me,op,k,side){ const e=~(me|op); return side===DARK?(downTo(e)&me)|(upTo(e)&me&k):(upTo(e)&me)|(downTo(e)&me&k); }

// ---------- move generation for the search: flat arrays, 64 moves a ply ----------
const LM=64, L_F=new Int8Array(128*LM), L_T=new Int8Array(128*LM), L_C=new Int32Array(128*LM), L_S=new Int32Array(128*LM);
let GN=0, GB=0, GC=0; // write position, first position of this list, and a cap
function addMove(f,t,c){ for(let i=GB;i<GN;i++) if(L_F[i]===f&&L_T[i]===t&&L_C[i]===c) return; if(GN<GC){ L_F[GN]=f; L_T[GN]=t; L_C[GN]=c; GN++; } }
function jumpFrom(f,s,op,e,king,side,caps){ let more=false;
  for(let d=king?0:side===DARK?2:0,z=king?4:side===DARK?4:2;d<z;d++){ const t=JP[s*4+d]; if(t<0) continue; const v=1<<NB[s*4+d];
    if((op&v)&&!(caps&v)&&(e&(1<<t))){ more=true; const cr=!king&&(side===DARK?t>27:t<4); if(cr) addMove(f,t,caps|v); else jumpFrom(f,t,op,e,king,side,caps|v); } }
  if(!more&&caps) addMove(f,s,caps); }
// all legal moves into the ply's list; returns how many. Jumps are compulsory and always finished; crowning ends the turn.
function genList(me,op,k,side,ply){ GB=GN=ply*LM; GC=GB+LM; let j=jumpers(me,op,k,side);
  if(j){ while(j){ const f=lsb(j); j&=j-1; jumpFrom(f,f,op,~(me|op)|(1<<f),!!(k&(1<<f)),side,0); } return GN-GB; }
  const e=~(me|op); let s=steppers(me,op,k,side);
  while(s){ const f=lsb(s); s&=s-1; const king=k&(1<<f); for(let d=king?0:side===DARK?2:0,z=king?4:side===DARK?4:2;d<z;d++){ const t=NB[f*4+d]; if(t>=0&&(e&(1<<t))&&GN<GC){ L_F[GN]=f; L_T[GN]=t; L_C[GN]=0; GN++; } } }
  return GN-GB; }

// ---------- positions ----------
// {b:[dark, light], k: kings, side, half: plies since a jump or a man's move, hl/hh: hash, hist, undo, give: Giveaway}
const START_FEN='B:W21,22,23,24,25,26,27,28,29,30,31,32:B1,2,3,4,5,6,7,8,9,10,11,12';
function hash1(d,l,k,side){ let a=Math.imul(d^0x9E3779B9,0x85EBCA6B); a^=a>>>15; a=Math.imul(a^l,0xC2B2AE35); a^=a>>>13; a=Math.imul(a^k,0x27D4EB2F); a^=a>>>16; a=Math.imul(a,0x165667B1); return (a^(a>>>15))^(side?0x5BD1E995:0); }
function hash2(d,l,k,side){ let a=Math.imul(k^0x7F4A7C15,0xCC9E2D51|0); a^=a>>>16; a=Math.imul(a^d,0x1B873593); a^=a>>>14; a=Math.imul(a^l,0xE6546B64|0); a^=a>>>15; a=Math.imul(a,0x2C1B3C6D); return (a^(a>>>12))^(side?0x3C6EF372:0); }
function mkPos(d,l,k,side,give){ const p={b:[d|0,l|0],k:k|0,side,half:0,ply:0,hl:0,hh:0,hist:[],undo:[],give:!!give}; rehash(p); p.hist.push(p.hl,p.hh); return p; }
function rehash(p){ p.hl=hash1(p.b[0],p.b[1],p.k,p.side); p.hh=hash2(p.b[0],p.b[1],p.k,p.side); }
function clonePos(p){ return {b:p.b.slice(),k:p.k,side:p.side,half:p.half,ply:p.ply,hl:p.hl,hh:p.hh,hist:p.hist.slice(),undo:[],give:p.give}; }
// standard text form: side to move (B = Dark, W = Light), then each side's squares; K marks a king
function fromFEN(t,give){ const m=/^([BW]):W([K\d,]*):B([K\d,]*)$/.exec(String(t).trim()); if(!m) throw new Error('bad position'); const b=[0,0]; let k=0;
  [[m[3],0],[m[2],1]].forEach(([s,c])=>s.split(',').filter(Boolean).forEach(x=>{ const kg=x[0]==='K', n=+(kg?x.slice(1):x)-1; if(!(n>=0&&n<32)||((b[0]|b[1])&(1<<n))) throw new Error('bad square'); b[c]|=1<<n; if(kg) k|=1<<n; else if(c===DARK?n>27:n<4) throw new Error('man on the crown row'); }));
  return mkPos(b[0],b[1],k,m[1]==='B'?DARK:LIGHT,give); }
function toFEN(p){ const l=c=>{ const o=[]; for(let i=0;i<32;i++) if(p.b[c]&(1<<i)) o.push((p.k&(1<<i)?'K':'')+(i+1)); return o.join(','); }; return `${p.side?'W':'B'}:W${l(1)}:B${l(0)}`; }
const pieceAt=(p,i)=>{ const v=1<<i; return p.b[0]&v?(p.k&v?2:1):p.b[1]&v?(p.k&v?4:3):0; }; // 1 dark man, 2 dark king, 3 light man, 4 light king
const count=(p,c)=>pop(p.b[c]), kings=(p,c)=>pop(p.b[c]&p.k);

// ---------- legal moves for the page: whole paths ----------
// A move: {f, t, c: captured squares (bits), n: how many, path: [f, …, t], crown, id: '11-15' or '22x15x8'}. Two paths with
// the same start, end and captured pieces are one move; `alts` keeps the other ways to tap it.
function legalMoves(p){ const me=p.b[p.side], op=p.b[p.side^1], side=p.side, out=[], by=new Map();
  const add=(path,c)=>{ const f=path[0], t=path[path.length-1], key=f+','+t+','+(c>>>0), had=by.get(key);
    if(had){ had.alts.push(path); return; }
    const m={f,t,c,n:pop(c),path,crown:!(p.k&(1<<f))&&(side===DARK?t>27:t<4),id:path.map(x=>x+1).join(c?'x':'-'),alts:[path]}; by.set(key,m); out.push(m); };
  const js=jumpers(me,op,p.k,side);
  if(js){ for(let f=0;f<32;f++) if(js&(1<<f)){ const king=!!(p.k&(1<<f)), e=~(me|op)|(1<<f);
      const go=(s,path,caps)=>{ let more=false; for(let d=0;d<4;d++){ if(!king&&(side===DARK?d<2:d>1)) continue; const t=JP[s*4+d]; if(t<0) continue; const v=1<<NB[s*4+d];
          if((op&v)&&!(caps&v)&&(e&(1<<t))){ more=true; if(!king&&(side===DARK?t>27:t<4)) add(path.concat(t),caps|v); else go(t,path.concat(t),caps|v); } }
        if(!more&&caps) add(path,caps); }; go(f,[f],0); } }
  else for(let f=0;f<32;f++) if(me&(1<<f)) for(let d=0;d<4;d++){ if(!(p.k&(1<<f))&&(side===DARK?d<2:d>1)) continue; const t=NB[f*4+d]; if(t>=0&&!((me|op)&(1<<t))) add([f,t],0); }
  // the same order on every device: by start, end, then captured squares (the share codes count on it)
  return out.sort((a,b)=>a.f-b.f||a.t-b.t||(a.c>>>0)-(b.c>>>0)); }
const mustJump=p=>jumpers(p.b[p.side],p.b[p.side^1],p.k,p.side)!==0;
const canMove=p=>(jumpers(p.b[p.side],p.b[p.side^1],p.k,p.side)|steppers(p.b[p.side],p.b[p.side^1],p.k,p.side))!==0;
function makeMove(p,m){ const s=p.side, fb=1<<m.f, tb=1<<m.t; p.undo.push([p.b[0],p.b[1],p.k,p.half,p.hl,p.hh]);
  const king=p.k&fb; p.b[s]=(p.b[s]&~fb)|tb; p.b[s^1]&=~m.c; p.k&=~m.c; if(king) p.k=(p.k&~fb)|tb; else if(s===DARK?m.t>27:m.t<4) p.k|=tb;
  p.half=m.c||!king?0:p.half+1; p.side^=1; p.ply++; rehash(p); p.hist.push(p.hl,p.hh); }
function unmakeMove(p){ const u=p.undo.pop(); p.b[0]=u[0]; p.b[1]=u[1]; p.k=u[2]; p.half=u[3]; p.hl=u[4]; p.hh=u[5]; p.side^=1; p.ply--; p.hist.length-=2; }
function perft(p,d){ if(d===0) return 1; const ms=legalMoves(p); if(d===1) return ms.length; let n=0; for(const m of ms){ makeMove(p,m); n+=perft(p,d-1); unmakeMove(p); } return n; }
// the same count through the search's own generator (tests compare the two)
function perftFast(me,op,k,side,d,ply){ const n=genList(me,op,k,side,ply); if(d===1) return n; let s=0;
  for(let i=ply*LM,z=i+n;i<z;i++){ const fb=1<<L_F[i], tb=1<<L_T[i], c=L_C[i]; let k2=k&~c; if(k&fb) k2=(k2&~fb)|tb; else if(side===DARK?L_T[i]>27:L_T[i]<4) k2|=tb; s+=perftFast(op&~c,(me&~fb)|tb,k2,side^1,d-1,ply+1); } return s; }

// ---------- draws and results ----------
const DRAW_PLIES=80; // 40 moves each with no jump and no man moved
function repCount(p){ let n=1; const h=p.hist, L=h.length, lim=Math.max(0,L-2*p.half-2); for(let i=L-6;i>=lim;i-=4) if(h[i]===p.hl&&h[i+1]===p.hh) n++; return n; }
// {over, result '1-0' (Dark won) | '0-1' (Light won) | '1/2-1/2', reason, winner}. Giveaway turns the winner round.
function gameStatus(p){ const ms=legalMoves(p);
  if(!ms.length){ const loser=p.give?p.side^1:p.side, w=loser^1; return {over:true,result:w===DARK?'1-0':'0-1',reason:p.b[p.side]?(p.give?'gblock':'blocked'):(p.give?'gone':'captured'),winner:w}; }
  if(p.half>=DRAW_PLIES) return {over:true,result:'1/2-1/2',reason:'forty',winner:null};
  if(repCount(p)>=3) return {over:true,result:'1/2-1/2',reason:'repetition',winner:null};
  return {over:false,moves:ms}; }

// ---------- notation ----------
// Shown the standard way: 11-15 for a step, 22x17 for a jump; a jump that could go two ways spells out its middle squares.
function toNote(p,m,legal){ if(!m.c) return m.id; const ms=legal||legalMoves(p); return ms.some(x=>x!==m&&x.f===m.f&&x.t===m.t&&x.c!==m.c)?m.id:(m.f+1)+'x'+(m.t+1); }
const samePath=(a,b)=>a.length===b.length&&a.every((v,i)=>v===b[i]);
// Typed moves: 11-15, 11 15, 22x17, 22x15x8. Returns the move, null if it isn't legal, or 'which' if two jumps fit.
function fromNote(p,text,legal){ const q=String(text||'').trim().split(/[^0-9]+/).filter(Boolean).map(x=>x-1); if(q.length<2) return null; const ms=legal||legalMoves(p);
  const full=ms.find(m=>m.alts.some(a=>samePath(a,q))); if(full) return full;
  if(q.length===2){ const c=ms.filter(m=>m.f===q[0]&&m.t===q[1]); return c.length===1?c[0]:c.length?'which':null; }
  return null; }
const byId=(p,id,legal)=>{ const ms=legal||legalMoves(p); return ms.find(m=>m.id===id)||null; };

// ---------- games (pure JSON) ----------
// {start: FEN, moves: [ids], give: Giveaway, open: three-move opening index or −1 (its three moves are the first in moves)}
function gameNew(o){ o=o||{}; return {start:o.fen||START_FEN,moves:(o.moves||[]).slice(),give:!!o.give,open:o.open==null?-1:o.open}; }
function posAt(g,ply){ const p=fromFEN(g.start,g.give), n=ply==null?g.moves.length:ply;
  for(let i=0;i<n;i++){ const m=byId(p,g.moves[i]); if(!m) throw new Error('illegal move in game: '+g.moves[i]); makeMove(p,m); } return p; }
function gameNotes(g){ const p=fromFEN(g.start,g.give), out=[]; for(const id of g.moves){ const ms=legalMoves(p), m=byId(p,id,ms); out.push(toNote(p,m,ms)); makeMove(p,m); } return out; }
