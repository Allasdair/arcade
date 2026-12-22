// ===================== Nonograms line solver =====================
// Pure: no DOM. A line is n cells (n ≤ 20) with a clue (its run lengths). What is known about it is two bit masks:
// F (known filled) and X (known empty), bit i = cell i. Three deductions, easiest first:
//   1 counting   the clue alone says so: finished lines, and runs too long for the room they have
//   2 edges      slide every run as far left and right as the known cells allow, and compare the two
//   3 comparing  compare every placement that still fits (nothing about the line is left to find after this)
// A puzzle is accepted only if these solve it completely, one line at a time. That proves there's exactly one solution
// and that no guess is ever needed.
const bits=(a,b)=>b<=a?0:(((1<<(b-a))-1)<<a); // cells a … b−1
const cntBits=m=>{ let n=0; while(m){ m&=m-1; n++; } return n; };
const sumClue=c=>c.reduce((a,b)=>a+b,0);
// the runs of filled cells in a mask
function runsOf(F,n){ const o=[]; let k=0; for(let i=0;i<n;i++){ if(F>>i&1) k++; else if(k){ o.push(k); k=0; } } if(k) o.push(k); return o; }
const sameClue=(a,b)=>a.length===b.length&&a.every((v,i)=>v===b[i]);

// leftmost (dir 1) start of every run that fits F and X; null if none fits
function packLeft(clue,n,F,X){ const k=clue.length, memo=new Int8Array((n+3)*(k+1)), st=new Array(k);
  // go(i,j): runs j… fit in cells i…
  const go=(i,j)=>{ if(j===k) return (F>>>Math.min(i,31))===0||i>=n; const key=i*(k+1)+j; if(i<n&&memo[key]) return false;
    const L=clue[j]; for(let s=i;s+L<=n;s++){ if(s>i&&(F>>(s-1)&1)) break;
      if(!(X&bits(s,s+L))&&!(s+L<n&&(F>>(s+L)&1))){ st[j]=s; if(go(s+L+1,j+1)){ st[j]=s; return true; } } }
    if(i<n) memo[key]=1; return false; };
  return go(0,0)?st:null; }
const flip=(m,n)=>{ let o=0; for(let i=0;i<n;i++) if(m>>i&1) o|=1<<(n-1-i); return o; };
function packRight(clue,n,F,X){ const r=packLeft(clue.slice().reverse(),n,flip(F,n),flip(X,n)); if(!r) return null; const k=clue.length; return clue.map((L,j)=>n-r[k-1-j]-L); }

// level 1: {F,X} newly known, or null if the clue is impossible here
function lineCount(clue,n,F,X){ const all=bits(0,n), tot=sumClue(clue);
  if(!tot) return {F:0,X:all&~X}; const open=all&~X;
  if(cntBits(F)===tot&&sameClue(runsOf(F,n),clue)) return {F:0,X:all&~F&~X};
  if(cntBits(open)===tot) return {F:open&~F,X:0};
  // the room left between the crosses at both ends
  let a=0, b=n; while(X>>a&1) a++; while(b>0&&(X>>(b-1)&1)) b--;
  const slack=b-a-(tot+clue.length-1); if(slack<0) return null; let f=0, x=0, p=a;
  for(const L of clue){ if(L>slack) f|=bits(p+slack,p+L); if(slack===0&&p+L<b) x|=1<<(p+L); p+=L+1; }
  return {F:f&~F,X:x&~X}; }
// level 2: leftmost against rightmost
function lineEdges(clue,n,F,X){ const all=bits(0,n); if(!sumClue(clue)) return {F:0,X:all&~X};
  const l=packLeft(clue,n,F,X); if(!l) return null; const r=packRight(clue,n,F,X); let f=0, reach=0;
  clue.forEach((L,j)=>{ if(r[j]<l[j]+L) f|=bits(r[j],l[j]+L); reach|=bits(l[j],r[j]+L); });
  return {F:f&~F,X:all&~reach&~X}; }
// level 3: every placement (prefix/suffix dynamic programming)
function lineAll(clue,n,F,X){ const all=bits(0,n), k=clue.length; if(!sumClue(clue)) return F?null:{F:0,X:all&~X};
  // pre[i]: bit j set if the first j runs fit in cells 0 … i−1 with cell i−1 free or the end of run j; suf[i] mirrors it
  const pre=new Int32Array(n+1), suf=new Int32Array(n+1); pre[0]=1; suf[n]=1<<k;
  const fit=(s,L)=>s>=0&&s+L<=n&&!(X&bits(s,s+L));
  for(let i=1;i<=n;i++){ let m=(F>>(i-1)&1)?0:pre[i-1];
    for(let j=1;j<=k;j++){ const L=clue[j-1], s=i-L; if(!fit(s,L)) continue; if(s===0?j===1:(!(F>>(s-1)&1)&&(pre[s-1]>>(j-1)&1))) m|=1<<j; } pre[i]=m; }
  for(let i=n-1;i>=0;i--){ let m=(F>>i&1)?0:suf[i+1];
    for(let j=0;j<k;j++){ const L=clue[j], e=i+L; if(!fit(i,L)) continue; if(e===n?j===k-1:(!(F>>e&1)&&(suf[e+1]>>(j+1)&1))) m|=1<<j; } suf[i]=m; }
  if(!(pre[n]>>k&1)) return null;
  let can1=0, can0=0;
  for(let i=0;i<n;i++) if(!(F>>i&1)&&(pre[i]&suf[i+1])) can0|=1<<i;
  for(let j=0;j<k;j++){ const L=clue[j]; for(let s=0;s+L<=n;s++){ if(!fit(s,L)) continue; const e=s+L;
      const before=s===0?j===0:(!(F>>(s-1)&1)&&(pre[s-1]>>j&1)), after=e===n?j===k-1:(!(F>>e&1)&&(suf[e+1]>>(j+1)&1));
      if(before&&after) can1|=bits(s,e); } }
  return {F:can1&~can0&~F,X:can0&~can1&~X}; }
const LINE=[null,lineCount,lineEdges,lineAll];

// ---------- clues ----------
// a picture is a string of rows·cols characters, '1' filled
function cluesOf(sol,R,C){ const rows=[], cols=[];
  for(let r=0;r<R;r++){ let m=0; for(let c=0;c<C;c++) if(sol[r*C+c]==='1') m|=1<<c; rows.push(clueOf(m,C)); }
  for(let c=0;c<C;c++){ let m=0; for(let r=0;r<R;r++) if(sol[r*C+c]==='1') m|=1<<r; cols.push(clueOf(m,R)); }
  return {rows,cols}; }
const clueOf=(m,n)=>{ const r=runsOf(m,n); return r.length?r:[0]; };

// ---------- the solver ----------
// Works like a careful person: takes any line that counting can move on, and only looks harder when that runs out.
// start: optional cells already known (0 unknown, 1 filled, 2 empty). Returns {solved, steps, n:[,n1,n2,n3], F, X}
// steps: [level, line (rows first, then columns), filled mask, empty mask]
function solveLines(cl,R,C,start,maxLevel){ const F=new Int32Array(R+C), X=new Int32Array(R+C), clue=[...cl.rows,...cl.cols], len=i=>i<R?C:R;
  const put=(r,c,v)=>{ if(v===1){ F[r]|=1<<c; F[R+c]|=1<<r; } else { X[r]|=1<<c; X[R+c]|=1<<r; } };
  if(start) for(let i=0;i<R*C;i++) if(start[i]) put((i/C)|0,i%C,start[i]);
  const steps=[], n=[0,0,0,0], tried=[null,1,2,3].map(()=>new Uint8Array(R+C)), done=()=>{ for(let r=0;r<R;r++) if((F[r]|X[r])!==bits(0,C)) return false; return true; };
  let bad=false; const top=maxLevel||3;
  for(;;){ let hit=false;
    for(let lv=1;lv<=top&&!hit&&!bad;lv++) for(let i=0;i<R+C;i++){ if(tried[lv][i]) continue; tried[lv][i]=1; if((F[i]|X[i])===bits(0,len(i))) continue;
        const d=LINE[lv](clue[i],len(i),F[i],X[i]); if(!d){ bad=true; break; } if(!d.F&&!d.X) continue;
        for(let k=0;k<len(i);k++){ const v=d.F>>k&1?1:d.X>>k&1?2:0; if(!v) continue; if(i<R) put(i,k,v); else put(k,i-R,v); const o=i<R?R+k:k; for(let q=1;q<=3;q++) tried[q][o]=0; }
        for(let q=1;q<=3;q++) tried[q][i]=0;
        n[lv]++; steps.push([lv,i,d.F,d.X]); hit=true; if(lv>1) break; }
    if(!hit||bad) break; }
  return {solved:!bad&&done(),bad,steps,n,F,X}; }

// ---------- grading: which logic steps a puzzle needs ----------
// effort = the steps it takes, weighted by how hard each is to see, per line of the grid
const GRADES=['easy','normal','hard','expert'], GRADE_NAMES={easy:'Easy',normal:'Normal',hard:'Hard',expert:'Expert'};
const STEP_W=[0,1,2,4], GRADE_AT=[1.3,2,3];
const effortOf=(n,R,C)=>(n[1]*STEP_W[1]+n[2]*STEP_W[2]+n[3]*STEP_W[3])/(R+C);
// (a 5×5 is never graded above Normal: there isn't room for more)
function gradeOf(n,R,C){ const e=effortOf(n,R,C), g=GRADE_AT.filter(t=>e>=t).length; return GRADES[R*C<=25?Math.min(g,1):g]; }

// ---------- par time: a person, not the solver ----------
// Each step is timed as a relaxed player would take it: look over some lines, read the clue, work it out, paint it.
// Seconds. scan: per line of the grid, for each step (finding where to look next; harder steps mean looking longer).
const PAR={think:[0,2.5,6,12],scan:[0,.06,.16,.28],clue:.5,stroke:1.4,slack:2,round:30};
function parSeconds(steps,cl,R,C){ const clue=[...cl.rows,...cl.cols]; let t=0;
  for(const [lv,i,f,x] of steps){ const n=i<R?C:R; t+=PAR.think[lv]+PAR.scan[lv]*(R+C)+PAR.clue*clue[i].length+PAR.stroke*(f?runsOf(f,n).length:0)+PAR.stroke*.5*(x?runsOf(x,n).length:0); }
  return Math.max(PAR.round,Math.ceil(t*PAR.slack/PAR.round)*PAR.round); }
