// ===================== Nonograms engine =====================
// Pure: no DOM, no timers. The game state is plain JSON, so saves resume exactly.
// A picture is C columns by R rows, numbered row by row. Lines are numbered rows first (0 … R−1), then columns (R … R+C−1).

// ---------- seeded RNG (as in Sweep): cyrb128 → sfc32 ----------
function cyrb128(str){ let h1=1779033703,h2=3144134277,h3=1013904242,h4=2773480762;
  for(let i=0,k;i<str.length;i++){ k=str.charCodeAt(i); h1=h2^Math.imul(h1^k,597399067); h2=h3^Math.imul(h2^k,2869860233); h3=h4^Math.imul(h3^k,951274213); h4=h1^Math.imul(h4^k,2716044179); }
  h1=Math.imul(h3^(h1>>>18),597399067); h2=Math.imul(h4^(h2>>>22),2869860233); h3=Math.imul(h1^(h3>>>17),951274213); h4=Math.imul(h2^(h4>>>19),2716044179);
  return [(h1^h2^h3^h4)>>>0,(h2^h1)>>>0,(h3^h1)>>>0,(h4^h1)>>>0]; }
function sfc32(a,b,c,d){ return function(){ a>>>=0;b>>>=0;c>>>=0;d>>>=0; let t=(a+b)|0; a=b^(b>>>9); b=(c+(c<<3))|0; c=(c<<21)|(c>>>11); d=(d+1)|0; t=(t+d)|0; c=(c+t)|0; return (t>>>0)/4294967296; }; }
const rngFor=str=>{ const s=cyrb128(String(str)); return sfc32(s[0],s[1],s[2],s[3]); };

// ---------- cells ----------
// 4 is a cross the game drew (auto-cross): it comes and goes with its finished line. 3 is a mistake: known empty, shown in red.
const EMPTY=0, FILL=1, CROSS=2, WRONG=3, AUTO=4;
const SIZES=[[5,5],[10,10],[15,15],[20,20],[10,15],[15,20]]; // columns × rows
const sizeKey=(C,R)=>C+'x'+R, sizeName=k=>k.replace('x','×');
// cfg: check (mistake check), autoX (auto-cross), grey (fade finished clues), limit (mistakes allowed; the next one fails)
const defCfg=o=>Object.assign({check:true,autoX:true,grey:true,limit:0},o||{});
const CLUES={};
const cluesFor=st=>CLUES[st.sol+st.C]||(CLUES[st.sol+st.C]=cluesOf(st.sol,st.R,st.C));
// p: {id, C, R, sol, start (optional: a part-solved grid, '0' '1' '2' per cell)}
function newGame(p,cfg){ const st={v:1,id:p.id,C:p.C,R:p.R,sol:p.sol,start:p.start||null,cfg:defCfg(cfg),
    cells:p.start?[...p.start].map(Number):new Array(p.C*p.R).fill(0),hist:[],moves:0,mistakes:0,hints:0,time:0,won:false,lost:false,undos:0};
  if(st.cfg.autoX) refreshAuto(st,[]); return st; }
const lineCount2=st=>st.R+st.C;
const lineCells=(st,i)=>i<st.R?Array.from({length:st.C},(_,k)=>i*st.C+k):Array.from({length:st.R},(_,k)=>k*st.C+i-st.R);
const clueAt=(st,i)=>{ const c=cluesFor(st); return i<st.R?c.rows[i]:c.cols[i-st.R]; };
function lineMasks(st,i){ let F=0, X=0; lineCells(st,i).forEach((c,k)=>{ const v=st.cells[c]; if(v===FILL) F|=1<<k; else if(v) X|=1<<k; }); return {F,X}; }
// a line is finished when its filled runs match its clue (the rules, never the solution)
const lineDone=(st,i)=>{ const n=i<st.R?st.C:st.R; return sameClue(clueOf(lineMasks(st,i).F,n),clueAt(st,i)); };
// Which clue numbers are finished: every number of a finished line, otherwise the runs already closed off, counted in from
// each end until the first cell nobody has decided yet.
function cluesDone(st,i){ const clue=clueAt(st,i), n=i<st.R?st.C:st.R, out=clue.map(()=>false); if(lineDone(st,i)) return clue.map(()=>true);
  const {F,X}=lineMasks(st,i), scan=(at,num)=>{ let j=0, k=0; while(k<n&&j<clue.length){ if(X>>at(k)&1){ k++; continue; } if(!(F>>at(k)&1)) return; let L=0; while(k<n&&(F>>at(k)&1)){ L++; k++; } if((k<n&&!(X>>at(k)&1))||L!==clue[num(j)]) return; out[num(j)]=true; j++; } };
  scan(k=>k,j=>j); scan(k=>n-1-k,j=>clue.length-1-j); return out; }

const HIST_MAX=2000;
const setCell=(st,ch,c,v)=>{ if(st.cells[c]!==v){ ch.push([c,st.cells[c]]); st.cells[c]=v; } };
// auto-cross: crosses the empty cells of finished lines, and takes its own crosses back if the line is changed again
function refreshAuto(st,ch){ const n=lineCount2(st), done=[]; for(let i=0;i<n;i++) done.push(lineDone(st,i));
  for(let c=0;c<st.cells.length;c++){ const d=done[(c/st.C)|0]||done[st.R+c%st.C]; if(st.cells[c]===AUTO&&!(d&&st.cfg.autoX)) setCell(st,ch,c,EMPTY); else if(st.cells[c]===EMPTY&&d&&st.cfg.autoX) setCell(st,ch,c,AUTO); }
  return done; }
const checkWon=st=>{ let ok=true; for(let c=0;c<st.cells.length&&ok;c++) if((st.cells[c]===FILL)!==(st.sol[c]==='1')) ok=false; return st.won=ok; };
const filledCount=st=>st.cells.reduce((a,v)=>a+(v===FILL?1:0),0);
const solCount=st=>{ let n=0; for(const ch of st.sol) if(ch==='1') n++; return n; };

// ---------- strokes ----------
// What a tap or a drag does depends on the tool and the cell it starts on. Returns {op, from} or null (locked cell).
//   Fill: an empty cell → fill; a filled cell → clear along the line; a cross → clear crosses along the line
//   Cross: an empty cell → cross; a cross → clear crosses; a filled cell → a tap clears it, a drag crosses what's beyond it
function planStroke(st,c,tool,dragging){ const v=st.cells[c]; if(v===WRONG||v===AUTO) return dragging?{op:tool}:null;
  if(v===EMPTY) return {op:tool}; if(v===CROSS) return {op:'uncross'}; return tool==='fill'||!dragging?{op:'clear'}:{op:'cross'}; }
const OP_FROM={fill:EMPTY,cross:EMPTY,clear:FILL,uncross:CROSS};
// the cells from a to b along the row or column the drag is locked to
function strokeCells(st,a,b,axis){ const C=st.C, ar=(a/C)|0, ac=a%C, br=(b/C)|0, bc=b%C, o=[]; if(axis==='row'){ const s=bc>=ac?1:-1; for(let c=ac;;c+=s){ o.push(ar*C+c); if(c===bc) break; } } else { const s=br>=ar?1:-1; for(let r=ar;;r+=s){ o.push(r*C+ac); if(r===br) break; } } return o; }
// Paint a whole stroke as one move. Only cells in the state the stroke works on change, so fills never erase crosses.
// With mistake check on, a stroke stops at its first wrong cell: one slip costs one mistake, however long the drag was.
function stroke(st,cells,op){ if(st.won||st.lost) return null; const from=OP_FROM[op], ch=[], hit=[], before=[]; for(let i=0;i<lineCount2(st);i++) before.push(lineDone(st,i)); let wrong=-1;
  for(const c of cells){ if(st.cells[c]!==from) continue;
    if(op==='fill'&&st.cfg.check&&st.sol[c]!=='1'){ st.cells[c]=WRONG; st.mistakes++; wrong=c; break; }
    setCell(st,ch,c,op==='fill'?FILL:op==='cross'?CROSS:EMPTY); hit.push(c); }
  if(!ch.length&&wrong<0) return null;
  return endMove(st,ch,hit,wrong,before,op); }
function endMove(st,ch,hit,wrong,before,op){ const done=refreshAuto(st,ch); if(ch.length){ st.hist.push(ch); if(st.hist.length>HIST_MAX) st.hist.shift(); } st.moves++; checkWon(st);
  if(wrong>=0&&st.cfg.limit&&st.mistakes>st.cfg.limit) st.lost=true;
  const lines=[]; done.forEach((d,i)=>{ if(d&&!before[i]&&sumClue(clueAt(st,i))) lines.push(i); });
  return {op,cells:hit,wrong,lines,won:st.won,lost:st.lost,full:!st.won&&filledCount(st)===solCount(st)}; }
// unlimited and free. A mistake stays marked: it's already known to be empty.
function undo(st){ if(st.won||st.lost||!st.hist.length) return null; const e=st.hist.pop(), cells=[];
  for(let k=e.length-1;k>=0;k--){ const [c,v]=e[k]; if(st.cells[c]!==WRONG){ st.cells[c]=v; cells.push(c); } }
  refreshAuto(st,[]); st.undos++; st.moves++; return {cells}; }
const canUndo=st=>!st.won&&!st.lost&&st.hist.length>0;
// cells that disagree with the solution (a cross on a filled cell; a fill on an empty one when mistake check is off)
const wrongCells=st=>st.cells.map((v,c)=>c).filter(c=>(st.cells[c]===FILL&&st.sol[c]!=='1')||(st.cells[c]===CROSS&&st.sol[c]==='1'));
// mistake check switched on in the middle of a puzzle: wrong fills turn red, and each counts
function turnCheckOn(st){ st.cfg.check=true; let n=0; for(let c=0;c<st.cells.length;c++) if(st.cells[c]===FILL&&st.sol[c]!=='1'){ st.cells[c]=WRONG; st.mistakes++; n++; } refreshAuto(st,[]); checkWon(st); return n; }

// ---------- hints ----------
// The easiest line where something can be proven from what is on the grid. t: wrong | zero | done | fit | run | runs | gaps | edge | compare
function hintStep(st){ if(st.won||st.lost) return null; const w=wrongCells(st);
  if(w.length) return {t:'wrong',cells:[w[0]],fill:st.cells[w[0]]===FILL};
  for(let lv=1;lv<=3;lv++){ let best=null;
    for(let i=0;i<lineCount2(st);i++){ const n=i<st.R?st.C:st.R, {F,X}=lineMasks(st,i); if((F|X)===bits(0,n)) continue; const clue=clueAt(st,i), d=LINE[lv](clue,n,F,X); if(!d||(!d.F&&!d.X)) continue;
      const size=cntBits(d.F|d.X)+(d.F?100:0); if(!best||size>best.size) best={i,n,d,clue,size,F,X}; }
    if(best) return hintFrom(st,lv,best); }
  return null; }
function hintFrom(st,lv,b){ const {i,n,d,clue,F,X}=b, ids=lineCells(st,i), h={lv,line:i,fill:[],cross:[],clue:clue.slice()};
  for(let k=0;k<n;k++){ if(d.F>>k&1) h.fill.push(ids[k]); if(d.X>>k&1) h.cross.push(ids[k]); }
  if(lv===3) h.t='compare';
  else if(!sumClue(clue)) h.t='zero';
  else if(!d.F&&cntBits(F)===sumClue(clue)) h.t='done';
  else if(lv===1){ const open=bits(0,n)&~X; if(cntBits(open)===sumClue(clue)||(d.F&&(F|X|d.F|d.X)===bits(0,n))) h.t='fit';
    else { const l=packLeft(clue,n,0,X&endCrosses(X,n)); const owners=new Set(); if(l) clue.forEach((L,j)=>{ if(bits(l[j],l[j]+L)&d.F) owners.add(j); }); if(owners.size===1){ h.t='run'; h.run=clue[[...owners][0]]; } else h.t='runs'; } }
  else h.t=d.F?'edge':'gaps';
  return h; }
// only the crosses at the two ends of a line
function endCrosses(X,n){ let m=0; for(let a=0;a<n&&(X>>a&1);a++) m|=1<<a; for(let b=n-1;b>=0&&(X>>b&1);b--) m|=1<<b; return m; }
// put a hint's proven cells on the grid (or clear the mistake it points at)
function applyHint(st,h){ const ch=[], hit=[], before=[]; for(let i=0;i<lineCount2(st);i++) before.push(lineDone(st,i));
  if(h.t==='wrong'){ setCell(st,ch,h.cells[0],EMPTY); return endMove(st,ch,h.cells.slice(),-1,before,'clear'); }
  for(const c of h.fill) if(st.cells[c]!==FILL){ setCell(st,ch,c,FILL); hit.push(c); } for(const c of h.cross) if(!st.cells[c]){ setCell(st,ch,c,CROSS); hit.push(c); }
  return endMove(st,ch,hit,-1,before,'hint'); }

// ---------- generated patterns ----------
// Symmetric patterns: seeded noise in one part of the grid, mirrored or turned, then smoothed so it looks like a tile rather
// than static. Kinds: emblem (left-right mirror), tile (both mirrors), pinwheel (quarter turns, square grids only),
// snowflake (mirrors and diagonals, square grids only).
const MOTIFS=['emblem','tile','pinwheel','snowflake'], MOTIF_NAMES={emblem:'Emblem',tile:'Tile',pinwheel:'Pinwheel',snowflake:'Snowflake'};
const MOTIF_PAL=[['1f6f8b','99c9d9','f2b134'],['8c2f39','f0c0a8','e8871e'],['3d5a40','bcd8b4','e0a82e'],['4a3f8f','c5bdf0','f28fad'],['0f4c5c','a7d8d0','e36414'],['7a2e6b','ecc3e0','f7b538'],['27476e','b5cfee','ef6f6c'],['6b4226','ead2ac','4f9d69']];
function motifOrbit(kind,r,c,R,C){ const o=[[r,c]]; const add=(a,b)=>o.push([a,b]);
  if(kind==='emblem') add(r,C-1-c); else if(kind==='tile'){ add(r,C-1-c); add(R-1-r,c); add(R-1-r,C-1-c); }
  else { add(c,R-1-r); add(R-1-r,C-1-c); add(C-1-c,r); if(kind==='snowflake') for(const [a,b] of o.slice()) add(b,a); }
  return o; }
function motifGrid(seed,C,R){ const rnd=rngFor(seed), kinds=C===R?MOTIFS:MOTIFS.slice(0,2), kind=kinds[Math.floor(rnd()*kinds.length)], dens=.5+rnd()*.14, N=R*C; let g=new Uint8Array(N); const seen=new Uint8Array(N);
  const orbits=[]; for(let r=0;r<R;r++) for(let c=0;c<C;c++){ if(seen[r*C+c]) continue; const o=[...new Set(motifOrbit(kind,r,c,R,C).map(([a,b])=>a*C+b))]; o.forEach(i=>seen[i]=1); orbits.push(o); }
  for(const o of orbits){ const v=rnd()<dens?1:0; o.forEach(i=>g[i]=v); }
  const passes=C*R>=300?2:1; for(let p=0;p<passes;p++){ const h=new Uint8Array(N); for(let r=0;r<R;r++) for(let c=0;c<C;c++){ let k=0, m=0; for(let a=-1;a<=1;a++) for(let b=-1;b<=1;b++){ if(!a&&!b) continue; const y=r+a, x=c+b; if(y<0||x<0||y>=R||x>=C) continue; m++; k+=g[y*C+x]; } const s=k/m; h[r*C+c]=s>.58?1:s<.4?0:g[r*C+c]; } g=h; }
  return {kind,sol:[...g].join(''),pal:MOTIF_PAL[Math.floor(rnd()*MOTIF_PAL.length)]}; }
// the first pattern of this seed that is line-solvable with the wanted grade; null after `tries`
function genMotif(seed,C,R,grade,tries){ for(let k=0;k<(tries||400);k++){ const m=motifGrid(seed+'#'+k,C,R), n=[...m.sol].filter(x=>x==='1').length/(C*R); if(n<.35||n>.8) continue;
    const cl=cluesOf(m.sol,R,C), s=solveLines(cl,R,C); if(!s.solved||gradeOf(s.n,R,C)!==grade) continue;
    const no=100+Math.floor(rngFor(seed+'#n')()*900);
    return {id:`m|${C}x${R}|${grade}|${seed}|${k}`,motif:1,kind:m.kind,no,C,R,sol:m.sol,grade,par:parSeconds(s.steps,cl,R,C),pal:m.pal,k}; }
  return null; }
// colours of a pattern's finished picture: filled cells shade from the middle outwards, empty ones stay pale
function motifColours(m){ const {C,R}=m; return [...m.sol].map((ch,i)=>{ const r=(i/C)|0, c=i%C, d=Math.max(Math.abs(r-(R-1)/2)/(R/2),Math.abs(c-(C-1)/2)/(C/2)); return ch==='1'?(d<.38?3:1):2; }); }
