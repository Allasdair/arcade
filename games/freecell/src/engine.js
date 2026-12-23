// ===================== FreeCell engine =====================
// Pure: no DOM, no timers. The game state is plain JSON, so saves resume exactly.
// Cards are 0..51: suit = c/13|0 (0 ♠, 1 ♥, 2 ♦, 3 ♣), rank = c%13 (0 = Ace … 12 = King). Hearts and diamonds are red.
// State: cols (8 arrays, the last card is the free one), cells (one entry per free cell, -1 = empty), f (cards on each foundation).
const SUITS=['♠','♥','♦','♣'], RANKS=['A','2','3','4','5','6','7','8','9','10','J','Q','K'];
const suitOf=c=>(c/13)|0, rankOf=c=>c%13, isRed=c=>{ const s=(c/13)|0; return s===1||s===2; };
const cardName=c=>RANKS[c%13]+SUITS[(c/13)|0];

// ---------- seeded RNG (as in Sweep): cyrb128 → sfc32 ----------
function cyrb128(str){ let h1=1779033703,h2=3144134277,h3=1013904242,h4=2773480762;
  for(let i=0,k;i<str.length;i++){ k=str.charCodeAt(i); h1=h2^Math.imul(h1^k,597399067); h2=h3^Math.imul(h2^k,2869860233); h3=h4^Math.imul(h3^k,951274213); h4=h1^Math.imul(h4^k,2716044179); }
  h1=Math.imul(h3^(h1>>>18),597399067); h2=Math.imul(h4^(h2>>>22),2869860233); h3=Math.imul(h1^(h3>>>17),951274213); h4=Math.imul(h2^(h4>>>19),2716044179);
  return [(h1^h2^h3^h4)>>>0,(h2^h1)>>>0,(h3^h1)>>>0,(h4^h1)>>>0]; }
function sfc32(a,b,c,d){ return function(){ a>>>=0;b>>>=0;c>>>=0;d>>>=0; let t=(a+b)|0; a=b^(b>>>9); b=(c+(c<<3))|0; c=(c<<21)|(c>>>11); d=(d+1)|0; t=(t+d)|0; c=(c+t)|0; return (t>>>0)/4294967296; }; }
const rngFor=str=>{ const s=cyrb128(String(str)); return sfc32(s[0],s[1],s[2],s[3]); };

// ---------- numbered deals ----------
// The public dealing method that numbered FreeCell games share, so a deal number means the same cards everywhere:
// a linear congruential generator picks from a deck ordered A♣ A♦ A♥ A♠ 2♣ …, dealt row by row across the 8 columns.
const DEAL_MAX=1000000, DEAL_SUIT=[3,2,1,0]; // ♣ ♦ ♥ ♠ in this engine's numbering
function dealCols(n){ let s=n%2147483648; const deck=[], cols=[[],[],[],[],[],[],[],[]]; for(let i=0;i<52;i++) deck.push(i);
  for(let i=0;i<52;i++){ s=(s*214013+2531011)%2147483648; const j=Math.floor(s/65536)%(52-i), k=deck[j]; deck[j]=deck[51-i]; cols[i%8].push(DEAL_SUIT[k%4]*13+((k/4)|0)); }
  return cols; }

// ---------- config and new games ----------
// cells: free cells, 1 to 4. undo: null = unlimited, otherwise the number of undos allowed (0 = off). moveLimit: null or a number.
const defCfg=o=>Object.assign({cells:4,undo:null,moveLimit:null},o||{});
function newGame(n,cfg){ const c=defCfg(cfg);
  return {v:1,deal:n,cfg:c,cols:dealCols(n),cells:Array(c.cells).fill(-1),f:[0,0,0,0],moves:0,undos:0,hist:[],won:false,time:0,full:false}; }
const cloneSt=st=>JSON.parse(JSON.stringify(st));

// ---------- snapshots (undo) ----------
const encC=a=>a.map(c=>String.fromCharCode(65+c)).join(''), decC=s=>[...s].map(ch=>ch.charCodeAt(0)-65);
const snap=st=>st.f.join(',')+';'+st.cells.map(c=>String.fromCharCode(65+c)).join('')+';'+st.cols.map(encC).join(',');
function restore(st,s){ const p=s.split(';'); st.f=p[0].split(',').map(Number); st.cells=decC(p[1]); st.cols=p[2].split(',').map(decC); st.won=st.f.every(n=>n===13); }
const UNDO_KEEP=2000;
function push(st){ st.hist.push(snap(st)); if(st.hist.length>UNDO_KEEP) st.hist.shift(); }

// ---------- reading the table ----------
const fits=(card,onto)=>rankOf(onto)===rankOf(card)+1&&isRed(onto)!==isRed(card);
const toFound=(st,card)=>st.f[suitOf(card)]===rankOf(card);
const freeCells=st=>st.cells.filter(c=>c<0).length;
const emptyCols=st=>st.cols.filter(c=>!c.length).length;
// a valid run: alternating colours, ranks going down by one
function isRun(a,j){ for(let i=j+1;i<a.length;i++) if(!fits(a[i],a[i-1])) return false; return true; }
// How many cards can move as one run: (empty cells + 1), doubled for each empty column (the target itself doesn't count).
const maxRun=(st,toEmpty)=>(freeCells(st)+1)*Math.pow(2,emptyCols(st)-(toEmpty?1:0));
// the cards a source would move. from: {k:'t',i,j} | {k:'c',i}. Cards on a foundation stay there.
function cardsOf(st,from){ if(from.k==='c'){ const c=st.cells[from.i]; return c>=0?[c]:[]; } if(from.k!=='t') return [];
  const col=st.cols[from.i]; if(from.j==null||from.j<0||from.j>=col.length||!isRun(col,from.j)) return []; return col.slice(from.j); }
// Would this drop be allowed? 'ok', 'long' (right place, but too many cards for the room there is) or 'no'.
function dropCheck(st,from,to){ if(st.won) return 'no'; const cards=cardsOf(st,from), n=cards.length; if(!n) return 'no'; const c=cards[0];
  if(to.k==='f') return n===1&&to.i===suitOf(c)&&toFound(st,c)?'ok':'no';
  if(to.k==='c') return n===1&&from.k==='t'&&st.cells[to.i]===-1?'ok':'no';
  if(from.k==='t'&&from.i===to.i) return 'no'; const col=st.cols[to.i];
  if(col.length&&!fits(c,col[col.length-1])) return 'no';
  return n<=maxRun(st,!col.length)?'ok':'long'; }
const legal=(st,from,to)=>dropCheck(st,from,to)==='ok';
const topSrc=(st,i)=>({k:'t',i,j:st.cols[i].length-1});

// Tap order: foundation → a column it builds on (left to right) → an empty column → a free cell.
function tapTargets(st,from){ const cards=cardsOf(st,from), out=[]; if(!cards.length) return out;
  const f={k:'f',i:suitOf(cards[0])}; if(legal(st,from,f)) out.push(f);
  let empty=null; for(let i=0;i<8;i++){ const t={k:'t',i}; if(st.cols[i].length){ if(legal(st,from,t)) out.push(t); }
    // a whole column gains nothing by moving to an empty one
    else if(!empty&&!(from.k==='t'&&from.j===0)&&legal(st,from,t)) empty=t; }
  if(empty) out.push(empty);
  if(from.k==='t'){ const i=st.cells.indexOf(-1); if(i>=0&&cards.length===1) out.push({k:'c',i}); }
  return out; }
// Every move that changes the position (empty columns and empty cells are interchangeable, so each counts once).
function legalMoves(st){ const out=[]; if(st.won) return out;
  for(let i=0;i<8;i++) for(let j=st.cols[i].length-1;j>=0&&isRun(st.cols[i],j);j--) for(const to of tapTargets(st,{k:'t',i,j})) out.push({from:{k:'t',i,j},to});
  st.cells.forEach((c,i)=>{ if(c>=0) for(const to of tapTargets(st,{k:'c',i})) out.push({from:{k:'c',i},to}); });
  return out; }

// ---------- automatic moves ----------
// Safe: no card left in play could still need this one. Only the two cards of the other colour one rank lower can ever sit
// on it, so once both are on their foundations it can go up. Aces and 2s always can (an Ace never needs to wait on a 2).
function isSafe(st,c){ const r=rankOf(c); if(!toFound(st,c)) return false; if(r<=1) return true;
  return isRed(c)?st.f[0]>=r&&st.f[3]>=r:st.f[1]>=r&&st.f[2]>=r; }
// The next safe card to send up (columns, then cells), or null.
function nextSafe(st){ let best=null; const see=(c,from)=>{ if(isSafe(st,c)&&(!best||rankOf(c)<rankOf(best.c))) best={c,from,to:{k:'f',i:suitOf(c)}}; };
  for(let i=0;i<8;i++){ const col=st.cols[i]; if(col.length) see(col[col.length-1],topSrc(st,i)); }
  st.cells.forEach((c,i)=>{ if(c>=0) see(c,{k:'c',i}); }); return best; }
// Auto-complete: once no column has a card on top of a lower one, the lowest card left can always go up.
const canAutoComplete=st=>!st.won&&st.cols.every(col=>{ for(let i=1;i<col.length;i++) if(rankOf(col[i])>rankOf(col[i-1])) return false; return true; });
function autoStep(st){ let best=null; const see=(c,from)=>{ if(toFound(st,c)&&(!best||rankOf(c)<rankOf(best.c))) best={c,from}; };
  for(let i=0;i<8;i++){ const col=st.cols[i]; if(col.length) see(col[col.length-1],topSrc(st,i)); }
  st.cells.forEach((c,i)=>{ if(c>=0) see(c,{k:'c',i}); });
  if(!best) return null; const to={k:'f',i:suitOf(best.c)}; move(st,best.from,to,{free:true}); return {card:best.c,from:best.from,to}; }

// ---------- making moves ----------
function rawMove(st,from,to){ let cards;
  if(from.k==='c'){ cards=[st.cells[from.i]]; st.cells[from.i]=-1; } else cards=st.cols[from.i].splice(from.j);
  if(to.k==='f') st.f[to.i]++; else if(to.k==='c') st.cells[to.i]=cards[0]; else st.cols[to.i].push(...cards);
  return cards; }
// A player's move counts 1, however many cards move. A safe card going to its foundation counts 0, whoever moves it.
// Returns {cards, count} or null if illegal. opts.free: an automatic move (counts 0, no undo step of its own).
function move(st,from,to,opts){ opts=opts||{}; if(!legal(st,from,to)) return null;
  const count=opts.free||(to.k==='f'&&isSafe(st,cardsOf(st,from)[0]))?0:1;
  if(!opts.free) push(st);
  const cards=rawMove(st,from,to); st.moves+=count; if(freeCells(st)===0) st.full=true;
  st.won=st.f.every(n=>n===13); return {cards,count}; }
// Send every safe card up; returns the cards in order.
function safeAll(st){ const out=[]; for(let m;(m=nextSafe(st));){ move(st,m.from,m.to,{free:true}); out.push(m.c); } return out; }
const undoLeft=st=>st.cfg.undo==null?Infinity:Math.max(0,st.cfg.undo-st.undos);
const canUndo=st=>st.hist.length>0&&undoLeft(st)>0&&!st.won;
// Undo restores the exact position before the last move (and before the safe cards that followed it) and counts as a move.
function undo(st){ if(!canUndo(st)) return false; restore(st,st.hist.pop()); st.undos++; st.moves++; return true; }

// ---------- encoding moves (hints, puzzle positions and the stored solutions) ----------
// Two characters: the card that moves (the lowest of a run), then where it goes: '!' its foundation, '+' a free cell,
// '-' an empty column, or the card it lands on. Cards are letters from 'A' (code 65 + card), as in the snapshots.
const encTo=(st,to)=>to.k==='f'?'!':to.k==='c'?'+':st.cols[to.i].length?String.fromCharCode(65+st.cols[to.i][st.cols[to.i].length-1]):'-';
const encMove=(st,m)=>String.fromCharCode(65+cardsOf(st,m.from)[0])+encTo(st,m.to);
function findCard(st,c){ const k=st.cells.indexOf(c); if(k>=0) return {k:'c',i:k}; for(let i=0;i<8;i++){ const j=st.cols[i].indexOf(c); if(j>=0) return {k:'t',i,j}; } return null; }
function decMove(st,a){ const c=a.charCodeAt(0)-65, from=findCard(st,c), t=a[1]; if(!from) return null; let to;
  if(t==='!') to={k:'f',i:suitOf(c)}; else if(t==='+') to={k:'c',i:st.cells.indexOf(-1)}; else if(t==='-') to={k:'t',i:st.cols.findIndex(x=>!x.length)};
  else { const o=findCard(st,t.charCodeAt(0)-65); to={k:'t',i:o?o.i:-1}; }
  return to.i<0?null:{from,to}; }
const actList=s=>s.match(/../g)||[];
// Play an encoded action list; throws on an illegal one.
function playActions(st,list){ for(const a of typeof list==='string'?actList(list):list){ const m=decMove(st,a); if(!m||!move(st,m.from,m.to)) throw new Error('bad move '+a); } return st; }
