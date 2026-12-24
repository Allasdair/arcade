// ===================== Gridlight solver, generator and grading =====================
// A press adds its pattern to the board, modulo 2 (modulo 3 in Colour), so a board is a set of linear equations. Elimination
// gives one answer and the null space (sets of presses that change nothing); trying the answer with every null-space
// combination gives the exact fewest presses. The null space has at most 8 dimensions on every board in the game.
const SYS={};
function systemOf(key,pat,col){ const id=key+'|'+pat+'|'+(col?1:0); if(SYS[id]) return SYS[id]; const cs=boardOf(key).cells, n=cs.length, k=col?3:2, at={}, tg=togglesOf(key,pat); cs.forEach((c,q)=>at[c]=q);
  // rows: the board's cells · columns: presses · right half: what the row operations did
  const A=Array.from({length:n},(_,r)=>{ const a=new Uint8Array(2*n); a[n+r]=1; return a; }); cs.forEach((c,q)=>{ for(const j of tg[c]) A[at[j]][q]=1; });
  const piv=[]; let r=0; for(let c=0;c<n&&r<n;c++){ let s=r; while(s<n&&!A[s][c]) s++; if(s===n) continue; [A[r],A[s]]=[A[s],A[r]]; if(A[r][c]===2) for(let q=0;q<2*n;q++) A[r][q]=A[r][q]*2%3;
    for(let o=0;o<n;o++){ const f=A[o][c]; if(o===r||!f) continue; const m=k-f, x=A[o], y=A[r]; for(let q=0;q<2*n;q++) if(y[q]) x[q]=(x[q]+m*y[q])%k; } piv.push(c); r++; }
  const isP=new Set(piv), nul=[]; for(let c=0;c<n;c++) if(!isP.has(c)){ const v=new Uint8Array(n); v[c]=1; piv.forEach((pc,q)=>{ v[pc]=(k-A[q][c])%k; }); nul.push(v); }
  return SYS[id]={cs,n,k,rank:r,piv,nul,T:A.map(a=>a.slice(n))}; }
// The fewest presses that turn every light off: {min, x (presses per cell of the board)} or null when it can't be done
function solve(cells,p){ const {cs,n,k,rank,piv,nul,T}=systemOf(p.board,p.pat,p.col), x=new Uint8Array(n);
  for(let r=0;r<n;r++){ let s=0; const t=T[r]; for(let q=0;q<n;q++) if(t[q]) s+=t[q]*(k-cells[cs[q]]); s%=k; if(r<rank) x[piv[r]]=s; else if(s) return null; }
  let best=null, min=1e9; const go=(d,v)=>{ if(d===nul.length){ let w=0; for(let q=0;q<n;q++) w+=v[q]; if(w<min){ min=w; best=v.slice(); } return; }
    const u=v.slice(), z=nul[d]; go(d+1,u); for(let f=1;f<k;f++){ for(let q=0;q<n;q++) if(z[q]) u[q]=(u[q]+z[q])%k; go(d+1,u); } };
  go(0,x); const out=new Array(boardOf(p.board).W*boardOf(p.board).H).fill(0); best.forEach((v,q)=>{ out[cs[q]]=v; }); return {min,x:out}; }
const nullDim=(key,pat,col)=>systemOf(key,pat,col).nul.length;

// ---------- difficulty ----------
// The ceiling is the fewest-presses count that 95% of a combination's random boards stay within (CEIL in levels.js, measured
// by tools/build_levels.js). A board's grade is its own count as a share of that ceiling.
const GRADES=['easy','normal','hard','expert'], GRADE_NAMES={easy:'Easy',normal:'Normal',hard:'Hard',expert:'Expert'}, BANDS=[.35,.6,.85];
const comboKey=p=>p.board+'|'+p.pat+(p.col?'|c':'');
const cuts=ceil=>BANDS.map(b=>Math.floor(ceil*b+1e-9));
function gradeFor(min,ceil){ const c=cuts(ceil); return GRADES[min<=c[0]?0:min<=c[1]?1:min<=c[2]?2:3]; }
// [lowest, highest] count of a grade. A single press is too little of a puzzle, so Easy starts at 2 wherever it can.
function bandOf(ceil,grade){ const c=cuts(ceil), g=GRADES.indexOf(grade); return [g===0?Math.min(2,Math.max(1,c[0])):c[g-1]+1,g===3?999:c[g]]; }

// ---------- par: for people, not for the solver ----------
// Finding the fewest presses is easy for the solver and very hard for a person, who uses about twice as many. Par is the
// fewest presses plus a share of the board's cells. In Colour a cell can need two presses, so the share doubles.
const PAR={easy:.25,other:.5,colour:2};
const parOf=p=>p.min+Math.round(boardOf(p.board).cells.length*(p.grade==='easy'?PAR.easy:PAR.other)*(p.col?PAR.colour:1));

// ---------- generator ----------
// Pressing cells on a dark board always gives a board that can be cleared. Keep the first whose exact minimum fits.
function genFrom(seed,combo,lo,hi,tries){ const rnd=rngFor(seed), {cs,n,k}=systemOf(combo.board,combo.pat,combo.col), size=boardOf(combo.board).W*boardOf(combo.board).H, top=Math.min(hi,n);
  for(let t=0;t<(tries||4000);t++){ const want=lo+Math.floor(rnd()*(top-lo+1)), c=new Array(size).fill(0), pick=cs.slice(); let left=want+(t%3?Math.floor(rnd()*Math.max(0,n*.6-want)*(lo/n)*1.6):0);
    for(let q=0;q<n&&left>0;q++){ const j=q+Math.floor(rnd()*(n-q)); [pick[q],pick[j]]=[pick[j],pick[q]]; const m=k===3&&left>1&&rnd()<.5?2:1; presses0(c,combo,pick[q],m); left-=m; }
    const s=solve(c,combo); if(s.min>=lo&&s.min<=hi) return Object.assign({},combo,{start:c.join(''),min:s.min,seed}); }
  return null; }
function genBoard(seed,combo,grade){ const ceil=CEIL[comboKey(combo)], [lo,hi]=bandOf(ceil,grade), b=genFrom(seed,combo,lo,hi); if(!b) return null; b.grade=grade; b.par=parOf(b); return b; }

// ---------- hints ----------
// need: presses still wanted per cell, from a fewest-presses answer. Following it keeps it; anything else works it out again.
const needOf=(st,p)=>solve(st.cells,p).x;
function stepNeed(need,st,p,i){ if(need&&need[i]){ const o=need.slice(); o[i]--; return o; } return needOf(st,p); }
// the first cell of the answer, reading from the top left
function hintCell(st,p){ const x=needOf(st,p), i=x.findIndex(v=>v>0); return i<0?null:{cell:i,times:x[i]}; }

// ---------- light chasing (Plus boards): the method people use ----------
// Go down row by row, pressing under every lit cell. What's left on the bottom row says which top cells to press before
// chasing once more. chaseDown changes `cells` and returns the presses it made.
function chaseDown(cells,p){ const {W,H}=boardOf(p.board), k=statesOf(p), out=[]; for(let y=1;y<H;y++) for(let x=0;x<W;x++){ const up=(y-1)*W+x; while(cells[up]){ presses0(cells,p,y*W+x,1); out.push(y*W+x); } } return out; }
const CHASE={};
// what each left-over bottom row asks for on the top row: [{bottom, top}] (Plus, two colours, plain boards)
function chaseTable(key){ if(CHASE[key]) return CHASE[key]; const {W,H}=boardOf(key), p={board:key,pat:'plus',col:0}, by={};
  for(let t=1;t<1<<W;t++){ const c=new Array(W*H).fill(0), top=[]; for(let x=0;x<W;x++) if(t>>x&1){ presses0(c,p,x,1); top.push(x); } chaseDown(c,p); const b=c.slice((H-1)*W).join(''); if(b.includes('1')&&(!by[b]||by[b].length>top.length)) by[b]=top; }
  const all=Object.keys(by).map(b=>({bottom:[...b].map(Number),top:by[b]})), sum=r=>r.bottom.reduce((a,v)=>a+v,0); // every board with single lights only: those are enough, since they add up
  const one=all.filter(r=>sum(r)===1); const list=(one.length===W?one:all).sort((a,b)=>b.bottom.join('')<a.bottom.join('')?-1:1); list.single=one.length===W; return CHASE[key]=list; }
// a person who chases: down, the top row, down again. Returns the presses, or null if the bottom row isn't in the table.
function chaseBot(p){ const c=[...p.start].map(Number), {W,H}=boardOf(p.board), a=chaseDown(c,p); if(c.every(v=>!v)) return a;
  const need=solve(c,p); if(!need) return null; const list=chaseTable(p.board), rest=c.slice((H-1)*W), top=new Array(W).fill(0);
  if(list.single) rest.forEach((v,x)=>{ if(v) list.find(r=>r.bottom[x]).top.forEach(t=>{ top[t]^=1; }); }); else { const e=list.find(r=>r.bottom.join('')===rest.join('')); if(!e) return null; e.top.forEach(t=>{ top[t]=1; }); }
  top.forEach((v,x)=>{ if(v){ presses0(c,p,x,1); a.push(x); } }); a.push(...chaseDown(c,p)); return c.every(v=>!v)?a:null; }
