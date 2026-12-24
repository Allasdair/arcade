// ===================== Spider engine =====================
// Pure: no DOM, no timers. The game state is plain JSON, so saves resume exactly.
// A card is a number: rank = c%13 (0 = Ace … 12 = King), suit = (c/13|0)%4 (0 ♠, 1 ♥, 2 ♦, 3 ♣), and c/52|0 tells copies of
// the same card apart. Hearts and diamonds are red.
// State: cols (10 arrays, the last card is the free one), down (how many of each column's first cards are face down),
// stock (cards still to deal, the next one last), done (completed runs, in the order they were cleared, as arrays of 13 cards).
const SUITS=['♠','♥','♦','♣'], RANKS=['A','2','3','4','5','6','7','8','9','10','J','Q','K'];
const suitOf=c=>((c/13)|0)%4, rankOf=c=>c%13, isRed=c=>{ const s=suitOf(c); return s===1||s===2; };
const cardName=c=>RANKS[c%13]+SUITS[suitOf(c)];
const NCOL=10;

// ---------- seeded RNG (as in Sweep): cyrb128 → sfc32 ----------
function cyrb128(str){ let h1=1779033703,h2=3144134277,h3=1013904242,h4=2773480762;
  for(let i=0,k;i<str.length;i++){ k=str.charCodeAt(i); h1=h2^Math.imul(h1^k,597399067); h2=h3^Math.imul(h2^k,2869860233); h3=h4^Math.imul(h3^k,951274213); h4=h1^Math.imul(h4^k,2716044179); }
  h1=Math.imul(h3^(h1>>>18),597399067); h2=Math.imul(h4^(h2>>>22),2869860233); h3=Math.imul(h1^(h3>>>17),951274213); h4=Math.imul(h2^(h4>>>19),2716044179);
  return [(h1^h2^h3^h4)>>>0,(h2^h1)>>>0,(h3^h1)>>>0,(h4^h1)>>>0]; }
function sfc32(a,b,c,d){ return function(){ a>>>=0;b>>>=0;c>>>=0;d>>>=0; let t=(a+b)|0; a=b^(b>>>9); b=(c+(c<<3))|0; c=(c<<21)|(c>>>11); d=(d+1)|0; t=(t+d)|0; c=(c+t)|0; return (t>>>0)/4294967296; }; }
const rngFor=str=>{ const s=cyrb128(String(str)); return sfc32(s[0],s[1],s[2],s[3]); };

// ---------- deals ----------
// The suit of each run in the deck. Full: 8 runs, 104 cards. Short (our own): 6 runs, 78 cards.
const DECKS={full:{1:[0,0,0,0,0,0,0,0],2:[0,1,0,1,0,1,0,1],4:[0,1,2,3,0,1,2,3]},short:{1:[0,0,0,0,0,0],2:[0,1,0,1,0,1],4:[0,1,2,3,0,1]}};
// How many cards each column starts with: 54 of 104, or 48 of 78. The rest is the stock, 10 cards a round.
const DEALT={full:[6,6,6,6,5,5,5,5,5,5],short:[5,5,5,5,5,5,5,5,4,4]};
const runsOf=len=>DECKS[len][1].length;
function deckOf(suits,len){ const seen=[0,0,0,0], out=[]; for(const s of DECKS[len][suits]){ const copy=seen[s]++; for(let r=0;r<13;r++) out.push(copy*52+s*13+r); } return out; }
// The same number, suits and length always give the same cards (cyrb128 → sfc32 → Fisher–Yates).
function dealCards(n,suits,len){ const d=deckOf(suits,len), r=rngFor('SPIDER1|'+suits+'|'+len+'|'+n); for(let i=d.length-1;i>0;i--){ const j=Math.floor(r()*(i+1)); [d[i],d[j]]=[d[j],d[i]]; } return d; }

// ---------- config and new games ----------
// open: every tableau card is face up. undo: null = unlimited, otherwise the number allowed. moveLimit: null or a number.
const defCfg=o=>Object.assign({suits:1,len:'full',open:false,undo:null,moveLimit:null},o||{});
function newGame(n,cfg){ const c=defCfg(cfg), d=dealCards(n,c.suits,c.len), cols=DEALT[c.len].map(k=>d.splice(0,k));
  return {v:1,deal:n,cfg:c,cols,down:cols.map(a=>c.open?0:a.length-1),stock:d.reverse(),done:[],moves:0,undos:0,hist:[],won:false,time:0,early:false,late:false}; }
const cloneSt=st=>JSON.parse(JSON.stringify(st));
// A short text that is the same for two positions only if they are the same (it doesn't include the undo history).
const encC=a=>a.map(c=>String.fromCharCode(65+c)).join('');
const snap=st=>st.stock.length+';'+st.done.length+';'+st.cols.map((c,i)=>st.down[i]+'.'+encC(c)).join(',');

// ---------- reading the table ----------
const roundsLeft=st=>st.stock.length/NCOL;
const emptyCols=st=>st.cols.filter(c=>!c.length).length;
const onTable=st=>st.cols.reduce((n,c)=>n+c.length,0);
const joins=(card,onto)=>rankOf(onto)===rankOf(card)+1;             // may be placed on it (any suit)
const links=(card,onto)=>joins(card,onto)&&suitOf(card)===suitOf(onto); // and then moves together with it
// where the movable run at the end of a column starts
function runStart(st,i){ const a=st.cols[i]; let j=a.length-1; while(j>st.down[i]&&links(a[j],a[j-1])) j--; return j; }
// where the face-up sequence at the end of a column starts, counting joins between different suits (for the "mixed run" message)
function seqStart(st,i){ const a=st.cols[i]; let j=a.length-1; while(j>st.down[i]&&joins(a[j],a[j-1])) j--; return j; }
const canLift=(st,i,j)=>j>=0&&j<st.cols[i].length&&j>=runStart(st,i);
// Would this drop be allowed? Cards j… of column i onto column to.
function legal(st,i,j,to){ if(st.won||i===to||!canLift(st,i,j)) return false; const t=st.cols[to]; return !t.length||joins(st.cols[i][j],t[t.length-1]); }
// Dealing needs a card in every column. The one exception: with fewer than 10 cards left on the table that can't be done.
// Returns 'ok', 'empty' (columns to fill first) or 'none' (nothing left to deal).
function dealCheck(st){ if(st.won||!st.stock.length) return 'none'; return emptyCols(st)&&onTable(st)>=NCOL?'empty':'ok'; }

// Where a tap can send a run, best first: the longest run that can go anywhere, on a card of its own suit, then on another
// suit, then to an empty column; after that, shorter pieces of the run in the same order.
function tapTargets(st,i){ const a=st.cols[i], out=[]; if(!a.length||st.won) return out; const empty=st.cols.findIndex(c=>!c.length);
  for(let j=runStart(st,i);j<a.length;j++){ const same=[], other=[]; for(let t=0;t<NCOL;t++) if(t!==i&&st.cols[t].length){ const o=st.cols[t][st.cols[t].length-1]; if(links(a[j],o)) same.push(t); else if(joins(a[j],o)) other.push(t); }
    for(const t of same) out.push({i,j,to:t}); for(const t of other) out.push({i,j,to:t}); if(empty>=0&&j>0) out.push({i,j,to:empty}); }
  return out; }
// Every move worth making, in a fixed order. The stored winning lines are positions in this list, so THE ORDER IS PART OF
// THE DATA FORMAT and must never change (a test pins it). Column by column; the longest run first; targets left to right,
// then the first empty column (never for a whole column, which would change nothing); dealing comes last.
function legalMoves(st){ const out=[]; if(st.won) return out; let empty=-1; const tops=st.cols.map((c,t)=>{ if(!c.length){ if(empty<0) empty=t; return -1; } return rankOf(c[c.length-1]); });
  for(let i=0;i<NCOL;i++){ const a=st.cols[i]; if(!a.length) continue;
    for(let j=runStart(st,i);j<a.length;j++){ const r=rankOf(a[j])+1; for(let t=0;t<NCOL;t++) if(t!==i&&tops[t]===r) out.push({i,j,to:t}); if(empty>=0&&j>0) out.push({i,j,to:empty}); } }
  if(dealCheck(st)==='ok') out.push({deal:true}); return out; }

// ---------- making moves ----------
// Each action leaves one short text in st.hist that is enough to take it back exactly:
//   a move:  from, how many cards, to (one base-36 character each), then * if it turned a card over
//   a deal:  D
//   and for every run completed by it: / column, then * if that turned a card over
const B36=n=>n.toString(36);
const turn=(st,i)=>{ const n=st.cols[i].length; if(n&&st.down[i]===n){ st.down[i]--; return '*'; } return ''; };
// Take away a finished run (King to Ace, one suit, face up) at the end of a column; returns its history text or ''.
function collect(st,i,ev){ const a=st.cols[i], n=a.length; if(n-st.down[i]<13||rankOf(a[n-1])!==0) return ''; const j=n-13; if(rankOf(a[j])!==12||runStart(st,i)>j) return '';
  const cards=a.splice(j); st.done.push(cards); const f=turn(st,i); ev.runs.push({col:i,cards,flip:!!f}); return '/'+i+f; }
function act(st,h,ev){ st.hist.push(h); st.moves++; st.won=st.done.length===runsOf(st.cfg.len);
  if(ev.runs.length&&st.stock.length===(st.cfg.len==='full'?50:30)) st.early=true; return ev; }
// A move counts 1, however many cards move; turning cards over and clearing runs count 0.
// Returns {cards, flip, runs:[{col, cards, flip}]} or null if it isn't allowed.
function move(st,i,j,to){ if(!legal(st,i,j,to)) return null; const cards=st.cols[i].splice(j); st.cols[to].push(...cards); const f=turn(st,i), ev={cards,flip:!!f,runs:[]};
  return act(st,B36(i)+B36(cards.length)+B36(to)+f+collect(st,to,ev),ev); }
// Deal one card to every column, left to right. Counts 1.
function deal(st){ if(dealCheck(st)!=='ok') return null; const ev={cards:[],flip:false,runs:[],deal:true}; let h='D';
  for(let i=0;i<NCOL;i++){ const c=st.stock.pop(); st.cols[i].push(c); ev.cards.push(c); }
  if(!st.stock.length&&!st.done.length) st.late=true;
  for(let i=0;i<NCOL;i++) h+=collect(st,i,ev); return act(st,h,ev); }
const play=(st,m)=>m.deal?deal(st):move(st,m.i,m.j,m.to);

// ---------- undo ----------
// Take back the last action, whatever it was, without counting anything.
function takeBack(st){ const h=st.hist.pop(); if(!h) return false; const p=h.split('/');
  for(let k=p.length-1;k>0;k--){ const i=+p[k][0]; if(p[k][1]==='*') st.down[i]++; st.cols[i].push(...st.done.pop()); }
  if(!st.done.length) st.early=false;
  if(p[0]==='D'){ for(let i=NCOL-1;i>=0;i--) st.stock.push(st.cols[i].pop()); st.late=false; }
  else { const i=+p[0][0], n=parseInt(p[0][1],36), to=+p[0][2]; if(p[0][3]) st.down[i]++; st.cols[i].push(...st.cols[to].splice(st.cols[to].length-n)); }
  st.won=false; return true; }
const undoLeft=st=>st.cfg.undo==null?Infinity:Math.max(0,st.cfg.undo-st.undos);
const canUndo=st=>st.hist.length>0&&undoLeft(st)>0&&!st.won;
// Undo restores the exact position before the last action, and counts as a move.
function undo(st){ if(!canUndo(st)) return false; takeBack(st); st.undos++; st.moves++; return true; }

// ---------- winning lines ----------
// A stored line is one character per action: its place in legalMoves. They are recorded on the normal deal; in an Open deck
// game the same moves are legal but the list is longer, so a line is always read off a normal copy of the deal.
const LINE_CH=(()=>{ let s=''; for(let k=35;k<127;k++) if(k!==60&&k!==92) s+=String.fromCharCode(k); return s; })();
function readFrom(st,text){ const out=[]; for(const ch of text){ const m=legalMoves(st)[LINE_CH.indexOf(ch)]; if(!m) throw new Error('bad line'); out.push(m); play(st,m); } return out; }
const readLine=(n,cfg,text)=>readFrom(newGame(n,{suits:cfg.suits,len:cfg.len}),text);
function writeFrom(st,moves){ let s=''; for(const m of moves){ const k=legalMoves(st).findIndex(x=>sameMove(x,m)); if(k<0||k>=LINE_CH.length) return null; s+=LINE_CH[k]; play(st,m); } return st.won?s:null; }
const writeLine=(n,cfg,moves)=>writeFrom(newGame(n,{suits:cfg.suits,len:cfg.len}),moves);
const sameMove=(a,b)=>a.deal?!!b.deal:!b.deal&&a.i===b.i&&a.j===b.j&&a.to===b.to;
