// ===================== Reversi rules =====================
// Bitboards: each side's discs are two 32-bit halves (lo = rows 1–4, hi = rows 5–8). Square s = row*8 + column, a1 top
// left. The 6×6 board is the middle of the 8×8 one (b2–g7 inside, shown to players as a1–f6), so one set of rules
// serves both. Passes are never stored: a side with no move is skipped, so a game is just its list of squares.
const DARK=0, LIGHT=1;
const RL=new Int32Array(512), RH=new Int32Array(512); // rays: E S SE SW (rising squares), W N NW NE (falling)
(()=>{ const D=[[0,1],[1,0],[1,1],[1,-1],[0,-1],[-1,0],[-1,-1],[-1,1]];
  for(let s=0;s<64;s++) D.forEach(([dr,dc],d)=>{ let r=(s>>3)+dr, c=(s&7)+dc; while(r>=0&&r<8&&c>=0&&c<8){ const t=r*8+c; if(t<32) RL[s*8+d]|=1<<t; else RH[s*8+d]|=1<<(t-32); r+=dr; c+=dc; } }); })();
const VALID={8:[-1,-1],6:[0x7e7e7e00|0,0x007e7e7e]}; // squares on the board
const CORNERS={8:[0,7,56,63],6:[9,14,49,54]};
const bitLo=s=>s<32?1<<s:0, bitHi=s=>s<32?0:1<<(s-32);
function pop(x){ x=x-((x>>>1)&0x55555555); x=(x&0x33333333)+((x>>>2)&0x33333333); return Math.imul((x+(x>>>4))&0x0f0f0f0f,0x01010101)>>>24; }

// The discs that a disc on s would flip, left in FL, FH. Returns 0 if none (not a legal move).
let FL=0, FH=0;
function flips(pl,ph,ol,oh,s){ let fl=0, fh=0, k=s<<3; const e=k+4, z=k+8, nl=~ol, nh=~oh;
  for(;k<e;k++){ const rl=RL[k], rh=RH[k], x=rl&nl;
    if(x){ const b=x&-x; if(b&pl) fl|=rl&(b-1); } else { const y=rh&nh; if(y){ const b=y&-y; if(b&ph){ fl|=rl; fh|=rh&(b-1); } } } }
  for(;k<z;k++){ const rl=RL[k], rh=RH[k], x=rh&nh;
    if(x){ const b=1<<(31-Math.clz32(x)); if(b&ph) fh|=rh&~((b<<1)-1); } else { const y=rl&nl; if(y){ const b=1<<(31-Math.clz32(y)); if(b&pl){ fh|=rh; fl|=rl&~((b<<1)-1); } } } }
  FL=fl; FH=fh; return fl|fh; }

// Every legal square for the side p against o, among the empty squares e: left in ML, MH.
let ML=0, MH=0;
function mobility(pl,ph,ol,oh,el,eh){ const il=ol&0x7e7e7e7e, ih=oh&0x7e7e7e7e; let ml=0, mh=0, a, b, c, d, t;
  // along the rows
  a=il&(pl<<1); a|=il&(a<<1); c=il&(il<<1); a|=c&(a<<2); a|=c&(a<<2); ml|=a<<1;
  b=ih&(ph<<1); b|=ih&(b<<1); d=ih&(ih<<1); b|=d&(b<<2); b|=d&(b<<2); mh|=b<<1;
  a=il&(pl>>>1); a|=il&(a>>>1); c=il&(il>>>1); a|=c&(a>>>2); a|=c&(a>>>2); ml|=a>>>1;
  b=ih&(ph>>>1); b|=ih&(b>>>1); d=ih&(ih>>>1); b|=d&(b>>>2); b|=d&(b>>>2); mh|=b>>>1;
  // down and up the columns
  a=ol&(pl<<8); b=oh&((ph<<8)|(pl>>>24)); for(let i=0;i<5;i++){ t=a; a|=ol&(a<<8); b|=oh&((b<<8)|(t>>>24)); } ml|=a<<8; mh|=(b<<8)|(a>>>24);
  a=ol&((pl>>>8)|(ph<<24)); b=oh&(ph>>>8); for(let i=0;i<5;i++){ t=b; b|=oh&(b>>>8); a|=ol&((a>>>8)|(t<<24)); } ml|=(a>>>8)|(b<<24); mh|=b>>>8;
  // the diagonals
  a=il&(pl<<9); b=ih&((ph<<9)|(pl>>>23)); for(let i=0;i<5;i++){ t=a; a|=il&(a<<9); b|=ih&((b<<9)|(t>>>23)); } ml|=a<<9; mh|=(b<<9)|(a>>>23);
  a=il&((pl>>>9)|(ph<<23)); b=ih&(ph>>>9); for(let i=0;i<5;i++){ t=b; b|=ih&(b>>>9); a|=il&((a>>>9)|(t<<23)); } ml|=(a>>>9)|(b<<23); mh|=b>>>9;
  a=il&(pl<<7); b=ih&((ph<<7)|(pl>>>25)); for(let i=0;i<5;i++){ t=a; a|=il&(a<<7); b|=ih&((b<<7)|(t>>>25)); } ml|=a<<7; mh|=(b<<7)|(a>>>25);
  a=il&((pl>>>7)|(ph<<25)); b=ih&(ph>>>7); for(let i=0;i<5;i++){ t=b; b|=ih&(b>>>7); a|=il&((a>>>7)|(t<<25)); } ml|=(a>>>7)|(b<<25); mh|=b>>>7;
  ML=ml&el; MH=mh&eh; return ML|MH; }

// ---------- positions ----------
// p: {dl, dh, ll, lh (dark and light discs), side, n (8 or 6), few (fewest discs wins)}
function startPos(n,few){ const p={dl:0,dh:0,ll:0,lh:0,side:DARK,n:n||8,few:!!few}; p.ll=1<<27; p.dl=1<<28; p.dh=1<<3; p.lh=1<<4; return p; } // light d4 e5, dark e4 d5
const clonePos=p=>({dl:p.dl,dh:p.dh,ll:p.ll,lh:p.lh,side:p.side,n:p.n,few:p.few});
const emptyLo=p=>~(p.dl|p.ll)&VALID[p.n][0], emptyHi=p=>~(p.dh|p.lh)&VALID[p.n][1];
const empties=p=>pop(emptyLo(p))+pop(emptyHi(p));
const discs=(p,c)=>c===DARK?pop(p.dl)+pop(p.dh):pop(p.ll)+pop(p.lh);
const at=(p,s)=>(s<32?p.dl&(1<<s):p.dh&(1<<(s-32)))?DARK:(s<32?p.ll&(1<<s):p.lh&(1<<(s-32)))?LIGHT:-1; // -1: empty (or off a 6×6 board)
const onBoard=(n,s)=>n===8||((s>>3)>0&&(s>>3)<7&&(s&7)>0&&(s&7)<7);
const bitsToList=(l,h)=>{ const o=[]; while(l){ const b=l&-l; o.push(31-Math.clz32(b)); l^=b; } while(h){ const b=h&-h; o.push(63-Math.clz32(b)); h^=b; } return o; };
function movesFor(p,c){ if(c===DARK) mobility(p.dl,p.dh,p.ll,p.lh,emptyLo(p),emptyHi(p)); else mobility(p.ll,p.lh,p.dl,p.dh,emptyLo(p),emptyHi(p)); return bitsToList(ML,MH); }
const legalMoves=p=>movesFor(p,p.side);
const canMove=(p,c)=>(c===DARK?mobility(p.dl,p.dh,p.ll,p.lh,emptyLo(p),emptyHi(p)):mobility(p.ll,p.lh,p.dl,p.dh,emptyLo(p),emptyHi(p)))!==0;
function flipsAt(p,s,c){ if(at(p,s)>=0||!onBoard(p.n,s)) return []; if(c==null) c=p.side; if(c===DARK) flips(p.dl,p.dh,p.ll,p.lh,s); else flips(p.ll,p.lh,p.dl,p.dh,s); return bitsToList(FL,FH); }
const isLegal=(p,s)=>Number.isInteger(s)&&s>=0&&s<64&&flipsAt(p,s).length>0;
// a disc on s without any pass handling: the other side is to move next, whether it can or not
function placeDisc(p,s){ const d=p.side===DARK; if(d) flips(p.dl,p.dh,p.ll,p.lh,s); else flips(p.ll,p.lh,p.dl,p.dh,s); const fl=FL, fh=FH, bl=bitLo(s), bh=bitHi(s);
  if(d){ p.dl|=fl|bl; p.dh|=fh|bh; p.ll&=~fl; p.lh&=~fh; } else { p.ll|=fl|bl; p.lh|=fh|bh; p.dl&=~fl; p.dh&=~fh; } p.side^=1; return p; }
// a full move: after it, a side with no move is passed over. Returns 'pass' when the other side had to pass.
function makeMove(p,s){ const mover=p.side; placeDisc(p,s); if(canMove(p,p.side)) return ''; if(canMove(p,mover)){ p.side=mover; return 'pass'; } return 'end'; }
const afterMove=(p,s)=>{ const q=clonePos(p); q.ev=makeMove(q,s); return q; };
// the result: {over, d, l (discs), winner (a side, or null for a draw), margin (for the winner, as it stands)}
function gameStatus(p){ const d=discs(p,DARK), l=discs(p,LIGHT), over=!canMove(p,DARK)&&!canMove(p,LIGHT); let w=null; if(over&&d!==l) w=(d>l)!==p.few?DARK:LIGHT; return {over,d,l,winner:w,margin:Math.abs(d-l),wiped:!d||!l}; }

// ---------- square names: columns a–h left to right, rows 1–8 top to bottom (6×6: a–f, 1–6) ----------
const sqName=(s,n)=>{ const o=n===6?1:0; return 'abcdefgh'[(s&7)-o]+((s>>3)+1-o); };
const parseSq=(t,n)=>{ const m=/^([a-h])([1-8])$/.exec(String(t).toLowerCase()); if(!m) return -1; const o=n===6?1:0, s=((+m[2])-1+o)*8+m[1].charCodeAt(0)-97+o; return s>=0&&s<64&&onBoard(n||8,s)&&!(n===6&&(+m[2]>6||m[1]>'f'))?s:-1; };

// ---------- games: {n, few, start (packed position, or ''), pre (opening moves already played), moves: [squares]} ----------
const gameNew=o=>({n:(o&&o.n)||8,few:!!(o&&o.few),start:(o&&o.start)||'',pre:(o&&o.pre)||0,moves:((o&&o.moves)||[]).slice()});
function gameStart(g){ return g.start?unpackPos(g.start,g.few):startPos(g.n,g.few); }
function posAt(g,ply){ const p=gameStart(g), k=ply==null?g.moves.length:ply; for(let i=0;i<k;i++) makeMove(p,g.moves[i]); return p; }
// every step of a game: [{s, side, pass (the other side then had to pass), end}]
function gameSteps(g){ const p=gameStart(g), out=[]; for(const s of g.moves){ const side=p.side, ev=makeMove(p,s); out.push({s,side,pass:ev==='pass',end:ev==='end'}); } return out; }

// ---------- packed positions ----------
// First character: the side to move and the board (0 dark, 1 light; 2, 3 the same on 6×6). Then 4 squares to a character, base 3.
const PK='0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz!#$%&()*+-./:;=?@[]';
function packPos(p){ let s=String(p.side+(p.n===6?2:0)), n=0, k=0; for(let i=0;i<64;i++){ if(!onBoard(p.n,i)) continue; n=n*3+at(p,i)+1; if(++k===4){ s+=PK[n]; n=0; k=0; } } return s; }
function unpackPos(t,few){ const h=+t[0], p={dl:0,dh:0,ll:0,lh:0,side:h&1,n:h&2?6:8,few:!!few}; let i=0; const sq=[]; for(let s=0;s<64;s++) if(onBoard(p.n,s)) sq.push(s);
  for(let c=1;c<t.length;c++){ const v=PK.indexOf(t[c]); if(v<0) throw new Error('pos'); for(let d=27,x=v;d>=1;d/=3){ const q=Math.floor(x/d); x-=q*d; const s=sq[i++]; if(s==null) throw new Error('pos'); if(q===1){ p.dl|=bitLo(s); p.dh|=bitHi(s); } else if(q===2){ p.ll|=bitLo(s); p.lh|=bitHi(s); } } }
  return p; }

// ---------- perft: positions after d moves, a pass counting as a move ----------
function perft(p,d){ if(!d) return 1; const ms=legalMoves(p); if(!ms.length){ if(!canMove(p,p.side^1)) return 1; const q=clonePos(p); q.side^=1; return perft(q,d-1); }
  let n=0; for(const m of ms) n+=perft(placeDisc(clonePos(p),m),d-1); return n; }

// ---------- seeded randomness (Sweep's cyrb128 → sfc32) ----------
function cyrb128(str){ let h1=1779033703,h2=3144134277,h3=1013904242,h4=2773480762;
  for(let i=0,k;i<str.length;i++){ k=str.charCodeAt(i); h1=h2^Math.imul(h1^k,597399067); h2=h3^Math.imul(h2^k,2869860233); h3=h4^Math.imul(h3^k,951274213); h4=h1^Math.imul(h4^k,2716044179); }
  h1=Math.imul(h3^(h1>>>18),597399067); h2=Math.imul(h4^(h2>>>22),2869860233); h3=Math.imul(h1^(h3>>>17),951274213); h4=Math.imul(h2^(h4>>>19),2716044179);
  return [(h1^h2^h3^h4)>>>0,(h2^h1)>>>0,(h3^h1)>>>0,(h4^h1)>>>0]; }
function sfc32(a,b,c,d){ return function(){ a>>>=0;b>>>=0;c>>>=0;d>>>=0; let t=(a+b)|0; a=b^(b>>>9); b=(c+(c<<3))|0; c=(c<<21)|(c>>>11); d=(d+1)|0; t=(t+d)|0; c=(c+t)|0; return (t>>>0)/4294967296; }; }
const rngFor=str=>{ const s=cyrb128(String(str)); return sfc32(s[0],s[1],s[2],s[3]); };
const shuffled=(a,r)=>{ const o=a.slice(); for(let i=o.length-1;i>0;i--){ const j=Math.floor(r()*(i+1)); [o[i],o[j]]=[o[j],o[i]]; } return o; };
