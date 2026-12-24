// ===================== Four in a Row: rules =====================
// The three grids, positions, drops, wins and move notation. Pure (no DOM). Everything here is written for this game.
//
// A position keeps the discs three ways: `cells` (what the page draws; 0 empty, 1 the player who moved first, 2 the
// other), `hgt` (discs in each column) and bitboards (what the solver reads).
// Bitboards: one bit per space, a column at a time from the bottom, with one spare bit on top of each column, in two
// 32-bit halves: columns 1–4 in the low half, the rest in the high half. `me` holds the discs of the side to move,
// `ma` every disc.
const GRIDS={small:{id:'small',name:'Small',w:6,h:5},standard:{id:'standard',name:'Standard',w:7,h:6},wide:{id:'wide',name:'Wide',w:8,h:7}};
const GRID_IDS=['small','standard','wide'];
const LOC=4; // columns in the low half
function seedHash(str){ let h1=1779033703,h2=3144134277,h3=1013904242,h4=2773480762; for(let i=0;i<str.length;i++){ const k=str.charCodeAt(i); h1=h2^Math.imul(h1^k,597399067); h2=h3^Math.imul(h2^k,2869860233); h3=h4^Math.imul(h3^k,951274213); h4=h1^Math.imul(h4^k,2716044179); }
  h1=Math.imul(h3^(h1>>>18),597399067); h2=Math.imul(h4^(h2>>>22),2869860233); h3=Math.imul(h1^(h3>>>17),951274213); h4=Math.imul(h2^(h4>>>19),2716044179); return [(h1^h2^h3^h4)>>>0,(h2^h1)>>>0,(h3^h1)>>>0,(h4^h1)>>>0]; }
function rngFor(str){ let [a,b,c,d]=seedHash(str); return ()=>{ a|=0;b|=0;c|=0;d|=0; const t=(a+b|0)+d|0; d=d+1|0; a=b^b>>>9; b=c+(c<<3)|0; c=c<<21|c>>>11; c=c+t|0; return (t>>>0)/4294967296; }; }
const shuffled=(a,rnd)=>{ a=a.slice(); for(let i=a.length-1;i>0;i--){ const j=Math.floor(rnd()*(i+1)); [a[i],a[j]]=[a[j],a[i]]; } return a; };

function newPos(grid){ const g=GRIDS[grid]; return {grid,w:g.w,h:g.h,n:0,cells:new Int8Array(g.w*g.h),hgt:new Int8Array(g.w),last:-1,meL:0,meH:0,maL:0,maH:0}; }
const clonePos=p=>Object.assign({},p,{cells:p.cells.slice(),hgt:p.hgt.slice()});
const sideOf=p=>p.n&1;                        // 0: the player who made the first move of the game, 1: the other
const canDrop=(p,c)=>c>=0&&c<p.w&&p.hgt[c]<p.h;
const cellAt=(p,c,r)=>c<0||c>=p.w||r<0||r>=p.h?-1:p.cells[r*p.w+c]; // row 0 is the bottom
const openCols=p=>{ const o=[]; for(let c=0;c<p.w;c++) if(p.hgt[c]<p.h) o.push(c); return o; };
// drops a disc for the side to move; the bitboards then belong to the other side
function drop(p,c){ const r=p.hgt[c], b=(c%LOC)*(p.h+1)+r; p.cells[r*p.w+c]=1+(p.n&1); p.hgt[c]++;
  p.meL^=p.maL; p.meH^=p.maH; if(c<LOC) p.maL|=1<<b; else p.maH|=1<<b; p.n++; p.last=r*p.w+c; return r; }
function lift(p,c){ const r=--p.hgt[c], b=(c%LOC)*(p.h+1)+r; p.cells[r*p.w+c]=0; p.n--; if(c<LOC) p.maL&=~(1<<b); else p.maH&=~(1<<b); p.meL^=p.maL; p.meH^=p.maH; p.last=-1; }
const DIRS=[[1,0],[0,1],[1,1],[1,-1]]; // across, up, the two diagonals
// the lines of four or more through a disc: [{dir, cells:[index…]}]
function linesAt(p,c,r,who){ const v=who||cellAt(p,c,r), out=[]; if(!v||v<0) return out;
  DIRS.forEach(([dc,dr],dir)=>{ const L=[[c,r]]; for(let k=1;cellAt(p,c+dc*k,r+dr*k)===v;k++) L.push([c+dc*k,r+dr*k]); for(let k=1;cellAt(p,c-dc*k,r-dr*k)===v;k++) L.unshift([c-dc*k,r-dr*k]);
    if(L.length>=4) out.push({dir,cells:L.map(([x,y])=>y*p.w+x)}); }); return out; }
// would a disc of player v (1 or 2) landing on column c, row r complete four?
function wouldWin(p,c,r,v){ const {w,h,cells}=p; if(!v||v<0) return false;
  for(let d=0;d<4;d++){ const dc=d===1?0:1, dr=d===0?0:d===3?-1:1; let n=1; for(let x=c+dc,y=r+dr;x<w&&y>=0&&y<h&&cells[y*w+x]===v;x+=dc,y+=dr) n++; for(let x=c-dc,y=r-dr;x>=0&&y>=0&&y<h&&cells[y*w+x]===v;x-=dc,y-=dr) n++; if(n>=4) return true; } return false; }
const winsNow=(p,c,side)=>canDrop(p,c)&&wouldWin(p,c,p.hgt[c],1+(side==null?sideOf(p):side));
// {over, winner: side | null, lines}
function gameStatus(p){ if(p.last>=0){ const c=p.last%p.w, r=(p.last-c)/p.w, L=linesAt(p,c,r); if(L.length) return {over:true,winner:p.cells[p.last]-1,lines:L,reason:'four'}; }
  if(p.n===p.w*p.h) return {over:true,winner:null,lines:[],reason:'full'}; return {over:false,winner:null,lines:[]}; }

// ---------- a game: {grid, start: position text or '', moves: [columns]} ----------
const gameNew=o=>({grid:(o&&o.grid)||'standard',start:(o&&o.start)||'',moves:[]});
function posAt(g,ply){ const p=g.start?unpackPos(g.start):newPos(g.grid), n=ply==null?g.moves.length:ply; for(let i=0;i<n;i++) drop(p,g.moves[i]); return p; }
function validMoves(g){ const p=g.start?unpackPos(g.start):newPos(g.grid); for(const c of g.moves){ if(!Number.isInteger(c)||!canDrop(p,c)||gameStatus(p).over) return false; drop(p,c); } return true; }

// ---------- a Standard position as 9 characters ----------
// Per column: (own discs as bits) + (all discs as bits), 7 bits; own = the side to move. Any two positions differ.
const P64='ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';
const colCode=(p,c)=>{ let me=0; const own=1+(p.n&1), h=p.hgt[c]; for(let r=0;r<h;r++) if(p.cells[r*7+c]===own) me|=1<<r; return me+(1<<h)-1; };
function packPos(p){ let s='', buf=0, bits=0; for(let c=0;c<7;c++){ buf=buf*128+colCode(p,c); bits+=7; while(bits>=6){ const d=2**(bits-6), v=Math.floor(buf/d); s+=P64[v]; buf-=v*d; bits-=6; } } return s+P64[buf<<(6-bits)]; }
function unpackPos(s){ let buf=0, bits=0, i=0; const p=newPos('standard'), own=[], cols=[];
  for(let c=0;c<7;c++){ while(bits<7){ const v=P64.indexOf(s[i++]); if(v<0) throw new Error('position'); buf=buf*64+v; bits+=6; } const d=2**(bits-7), v=Math.floor(buf/d); buf-=v*d; bits-=7;
    const h=31-Math.clz32(v+1); cols.push(h); own.push(v-(1<<h)+1); p.n+=h; }
  const me=1+(p.n&1); for(let c=0;c<7;c++){ if(cols[c]>6) throw new Error('position'); p.hgt[c]=cols[c]; for(let r=0;r<cols[c];r++) p.cells[r*7+c]=own[c]>>r&1?me:3-me; }
  bitsFromCells(p); return p; }
function bitsFromCells(p){ p.meL=p.meH=p.maL=p.maH=0; const own=1+(p.n&1); for(let c=0;c<p.w;c++) for(let r=0;r<p.hgt[c];r++){ const b=1<<((c%LOC)*(p.h+1)+r), m=p.cells[r*p.w+c]===own; if(c<LOC){ p.maL|=b; if(m) p.meL|=b; } else { p.maH|=b; if(m) p.meH|=b; } } return p; }
function mirrorPos(p){ const q=clonePos(p); for(let c=0;c<p.w;c++){ q.hgt[c]=p.hgt[p.w-1-c]; for(let r=0;r<p.h;r++) q.cells[r*p.w+c]=p.cells[r*p.w+p.w-1-c]; } q.last=p.last<0?-1:p.last-p.last%p.w+p.w-1-p.last%p.w; return bitsFromCells(q); }
const canonPos=p=>{ const a=packPos(p), b=packPos(mirrorPos(p)); return a<b?a:b; }; // the same text for a position and its mirror image

// ---------- notation: column numbers from 1 ----------
const colName=c=>String(c+1);

// distinct unfinished positions after n drops from an empty grid (the counting test)
function countPositions(grid,depth){ let L=new Map([['',newPos(grid)]]); const out=[]; for(let d=0;d<depth;d++){ const N=new Map(); for(const p of L.values()) for(const c of openCols(p)){ if(winsNow(p,c)) continue; const q=clonePos(p); drop(q,c); const k=q.meL+','+q.meH+','+q.maL+','+q.maH; if(!N.has(k)) N.set(k,q); } L=N; out.push(L.size); } return out; }
