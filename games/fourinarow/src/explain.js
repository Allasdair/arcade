// ===================== Why a column is best, and what a puzzle asks for =====================
// Pure (no DOM). Every sentence is a fact checked on the actual position: what the disc completes, blocks or threatens,
// and which columns would lose. A fact is {k: kind, a: [column numbers…]}; EXPLAIN_TEXT turns kinds into whole sentences.
const spacesLeft=(p,side)=>{ const o=[]; for(let c=0;c<p.w;c++) for(let r=p.hgt[c];r<p.h;r++) if(wouldWin(p,c,r,side+1)) o.push([c,r]); return o; };
function withDrop(p,c,fn){ const last=p.last; drop(p,c); const r=fn(p); lift(p,c); p.last=last; return r; }
// o.keeps: columns that keep the best result when that has been proved; o.left: discs still needed after this one
function explainMove(p,c,o){ o=o||{}; const me=sideOf(p), op=1-me, F=[], add=(k,...a)=>F.push({k,a}), oc=openCols(p), r=p.hgt[c];
  if(wouldWin(p,c,r,me+1)){ const n=linesAt(p,c,r,me+1).length; add(n>1?'fours':'four'); return F; }
  const theirs=winCols(p,op); if(theirs.includes(c)) add(theirs.length>1?'blockOne':'block');
  const before=spacesLeft(p,me);
  const q=withDrop(p,c,p=>{ const mine=winCols(p,me), left=spacesLeft(p,me), safe=openCols(p).filter(x=>!wouldWin(p,x,p.hgt[x],me+1)&&!(p.hgt[x]+1<p.h&&wouldWin(p,x,p.hgt[x]+1,me+1))), hit=openCols(p).some(x=>wouldWin(p,x,p.hgt[x],op+1));
    let stack=null; for(const [x,y] of left) if(p.hgt[x]===y&&left.some(([a,b])=>a===x&&b===y+1)) stack=x; return {mine,left,safe,hit,stack}; });
  if(q.mine.length>1) add('double',q.mine[0]+1,q.mine[1]+1);
  else if(q.stack!=null&&!q.hit) add('stacked',q.stack+1);
  else if(q.mine.length===1) add('threat',q.mine[0]+1);
  else if(!q.safe.length&&!q.hit) add('noSafe');
  if(q.mine.length<2&&q.stack==null){ const f=q.left.filter(([x,y])=>!before.some(([a,b])=>a===x&&b===y)&&y>r*(x===c)&&!q.mine.includes(x)); if(f.length) add('later',f[0][0]+1,f[0][1]+1); }
  if(!theirs.length&&q.mine.length<2){ /* what the other side would get by dropping here instead */
    const last=p.last; p.n++; const m=clonePos(p); p.n--; p.last=last; m.cells[r*p.w+c]=op+1; m.hgt[c]++; m.last=-1; const w=[]; for(let x=0;x<m.w;x++) if(m.hgt[x]<m.h&&wouldWin(m,x,m.hgt[x],op+1)) w.push(x); if(w.length>1) add('denies'); }
  const bad=theirs.length?[]:oc.filter(x=>x!==c&&feeds(p,x)); if(bad.length&&!F.some(f=>f.k==='double')) add(bad.length>1?'avoidMany':'avoid',bad.length>1?bad.map(x=>x+1).join(', '):bad[0]+1);
  if(o.keeps&&o.keeps.length===1&&oc.length>1&&!theirs.length) add(o.best>0?'onlyWin':'onlyHold');
  if(!F.length&&o.left>0) add('forces',o.left); if(!F.length) add('calm'); return F; }
// what is already known about a puzzle's column: how many discs a forced win still takes, or that every other column fails
const puzOpt=(pz,step,c)=>pz.sol?{keeps:[c],best:0}:{left:pz.n-(step>>1)-1};
// every disc the solver of a puzzle dropped, with its facts
function explainLine(g,pz){ const out=[]; for(let i=0;i<g.moves.length;i+=2) out.push({ply:i,c:g.moves[i],F:explainMove(posAt(g,i),g.moves[i],puzOpt(pz,i,g.moves[i]))}); return out; }
const EXPLAIN_TEXT={four:'It completes four in a row.',fours:'It completes two lines with one disc.',block:'It blocks their four.',blockOne:'It blocks one of their fours.',
 double:'It makes two threats at once, in columns {0} and {1}. They can only block one.',stacked:'It makes two winning spaces in column {0}, one on top of the other. Blocking the first opens the second.',
 threat:'It threatens four in column {0}, so they have to answer there.',noSafe:'Every drop they have left lets you complete four.',later:'It prepares a winning space in column {0}, row {1}, for later.',
 denies:'If they dropped here instead, they would have two threats at once.',avoid:'Column {0} would lose: they complete four on top of it.',avoidMany:'Columns {0} would lose: they complete four on top.',
 onlyWin:'It is the only column that still wins in time.',onlyHold:'It is the only column that doesn\'t lose.',forces:'It keeps a forced win: at most {0} more of your discs.',calm:'It keeps your best possible result.',guess:'It looks best as far as the search can see.'};
const factText=(f,TF)=>TF(EXPLAIN_TEXT[f.k],...f.a);
const factsText=(F,TF)=>F.slice(0,3).map(f=>factText(f,TF)).join(' ');
// ---------- what a puzzle asks for ----------
const GOALS={win1:'Complete four in a row with your next disc.',win:'Win in {0}: finish four in a row with your disc number {0}, or sooner.',block:'Only one column doesn\'t lose. Find it.',rescue:'You can still save the draw. Find the only column that does.',rescue2:'You can still save the draw. Find the only column that does, twice in a row.'};
const GOAL_HOW={win1:'Any column that completes four counts.',win:'However they defend, you can do it. Any column that still wins in time counts.',block:'They win against every other column, even if it takes a few discs.',rescue:'Every other column loses.',rescue2:'Every other column loses, both times.'};
const goalKind=z=>z.kind==='win'?(z.n===1?'win1':'win'):z.kind==='rescue'&&z.sol.length>2?'rescue2':z.kind;
const goalText=(z,TF)=>TF(GOALS[goalKind(z)],z.n);
