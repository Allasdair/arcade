// Finds and proves the puzzles.   node tools/build_puzzles.js gen <seconds> [workers]   → tools/pool/*.jsonl (kept out of the repo)
//                                 node tools/build_puzzles.js pack                       → src/puzzles.js, tools/pool/spare.json
// Positions come from games between mixed strengths, so they look like real games. Every position is solved exactly.
// Kinds: win (force four with at most n discs), block (one column doesn't lose), rescue (one column saves the draw, once
// or twice in a row). Kept only if a natural-looking column fails and a win isn't just a row of forced blocks.
const fs=require('fs'), path=require('path'), {load}=require('../tests/lib.js'), POOL=path.join(__dirname,'pool');
const X=load(['engine.js','book.js','solver.js','search.js']); // the early table isn't needed: puzzles start at 8 discs
const Z=X.mkSearcher('standard',21), run=g=>X.runGen(g);
// fewest discs the side to move needs to force four (0 = not within max), and how long the side to move can hold out
const wdl=p=>run(X.wdlGen(Z,p)), within=(p,k)=>run(X.winsWithinGen(Z,p,k));
const winsAt=(p,max)=>{ for(let k=1;k<=max;k++) if(within(p,k)) return k; return 0; };
const after=(p,c,f)=>{ X.drop(p,c); const v=X.gameStatus(p).over?null:f(p); X.lift(p,c); return v; };
// the side to move loses to at most k more discs of the other side, whatever it drops
const losesIn=(p,k)=>k>0&&X.openCols(p).every(c=>!X.winsNow(p,c)&&after(p,c,q=>within(q,k)));
const threatsNow=(p,s)=>X.winCols(p,s);
function winPuzzle(p,n){ const me=p.n&1, oc=X.openCols(p); if(threatsNow(p,1-me).length&&n>1) return null;
  const good=n===1?threatsNow(p,me):oc.filter(c=>after(p,c,q=>losesIn(q,n-1))), wrong=oc.filter(c=>!good.includes(c));
  if(n===1) return wrong.length>=3?{kind:'win',n,pts:0,good,tags:tagWin(p,p,good[0],[])}:null;
  const natural=wrong.filter(c=>!X.feeds(p,c)); if(!natural.length||good.length>2) return null;
  // the main line: your best disc, their longest defence
  const q=X.clonePos(p), line=[]; let quiet=0, forced=0, twice=false, noSafe=false, final=null, before=null;
  for(let k=n;k>0;k--){ const w=threatsNow(q,me); if(w.length){ final=w[0]; before=X.clonePos(q); break; }
    const oth=threatsNow(q,1-me), mv=k===n?good[0]:Z.ORD.find(c=>X.canDrop(q,c)&&after(q,c,r=>losesIn(r,k-1))); if(mv==null) return null; if(oth.length) forced++;
    X.drop(q,mv); line.push(mv); const th=threatsNow(q,me); if(!th.length) quiet++; if(th.length>1) twice=true;
    const rs=Z.ORD.filter(c=>X.canDrop(q,c)), hold=rs.map(c=>after(q,c,r=>winsAt(r,k-1))), best=Math.max(...hold); if(!th.length&&best===1) noSafe=true; const rep=th.length===1?th[0]:rs[hold.indexOf(best)]; X.drop(q,rep); line.push(rep); }
  if(final==null||forced>=n-1) return null;
  const pts=(n-1)+1.1*quiet+.3*Math.min(natural.length,5); // steps, the ones that aren't plain threats, and the tempting wrong columns
  return {kind:'win',n,pts:+pts.toFixed(2),good,tags:Object.assign(tagWin(before,p,final,threatsNow(before,me)),{quiet,forced,twice,noSafe,feed:wrong.some(c=>X.feeds(p,c)),line}),nat:natural.length}; }
function tagWin(b,p,c,th){ const me=b.n&1, r=b.hgt[c], L=X.linesAt(b,c,r,me+1), all=new Set(); th.forEach(x=>X.linesAt(b,x,b.hgt[x],me+1).forEach(l=>all.add(l.dir))); return {row:r+1,dirs:[...new Set(L.map(l=>l.dir))],dset:[...all],side:me,n0:p.n}; }
// the only column that doesn't lose (null if there's none, or more than one), with its result
function onlyMove(p){ const oc=X.openCols(p); let hold=null, r=0; for(const c of oc){ const v=after(p,c,wdl); const x=v==null?0:-v; if(x>=0){ if(hold!=null) return null; hold=c; r=x; } } return hold==null?null:{c:hold,r}; }
function savePuzzle(p){ const me=p.n&1, oc=X.openCols(p); if(oc.length<4) return null; const now=threatsNow(p,1-me); if(now.length>1) return null; const o=onlyMove(p); if(!o) return null;
  const nat=oc.filter(c=>c!==o.c&&!X.feeds(p,c)); if(!nat.length) return null;
  if(now.length) return {kind:'block',n:1,pts:0,sol:[o.c],best:o.r,now:1};
  const deep=Math.max(...nat.map(c=>after(p,c,q=>winsAt(q,7)||8))); // how long the most stubborn wrong column takes to lose
  if(o.r>0||p.n%3===0) return {kind:'block',n:1,pts:+(deep*1.05+.2*nat.length).toFixed(2),sol:[o.c],best:o.r,now:0,deep};
  let sol=[o.c], pts=deep*1.05+.2*nat.length; const q=X.clonePos(p); X.drop(q,o.c);
  for(const rep of Z.ORD){ if(!X.canDrop(q,rep)||X.winsNow(q,rep)) continue; X.drop(q,rep); if(X.openCols(q).length>2&&!threatsNow(q,me).length&&wdl(q)===0){ const e=onlyMove(q); if(e){ sol=[o.c,rep,e.c]; pts+=threatsNow(q,1-me).length?.4:1.6; X.lift(q,rep); break; } } X.lift(q,rep); }
  return {kind:'rescue',n:(sol.length+1)/2,pts:+pts.toFixed(2),sol,best:0,now:0,deep}; }
function gen(seed,secs){ const rnd=X.rngFor('FWP1|'+seed), t0=Date.now(), out=fs.openSync(path.join(POOL,seed+'.jsonl'),'w'), cnt={}; let games=0; X.SR.slice=Infinity;
  while(Date.now()-t0<secs*1000){ games++; const lv=[2,3,3,4,4,5], a=lv[Math.floor(rnd()*6)], b=lv[Math.floor(rnd()*6)], p=X.newPos('standard'), snaps=[]; X.SR.hard=Infinity; X.SR.stop=false;
    while(!X.gameStatus(p).over){ const L=Object.assign({},X.STRENGTHS[(p.n&1)?a:b]); if(L.depth){ L.noise*=1.6; L.depth=4; } const c=L.depth?run(X.limitedMove(Z,p,L,rnd)):X.simpleMove(p,L,rnd); X.drop(p,c); if(p.n>=9&&p.n<=37&&!X.gameStatus(p).over) snaps.push(X.clonePos(p)); }
    const used=new Set(); for(const q of snaps.reverse()){ q.last=-1; const n=winsAt(q,8); let z=null;
      if(n){ if(used.has('win'+n)||(n===1&&(cnt.win1||0)>60)||(n===2&&(cnt.win2||0)>260)) continue; z=winPuzzle(q,n); }
      else { if(q.n<14||used.has('save')) continue; const t=threatsNow(q,1-(q.n&1)).length; if(t&&(cnt.bnow||0)>20) continue; z=savePuzzle(q); }
      if(!z) continue; used.add(z.kind==='win'?'win'+n:'save'); const key=z.kind+z.n; cnt[key]=(cnt[key]||0)+1; if(z.now) cnt.bnow=(cnt.bnow||0)+1;
      fs.writeSync(out,JSON.stringify(Object.assign({pos:X.packPos(q),can:X.canonPos(q),discs:q.n},z))+'\n'); } }
  console.log(seed,games,'games',JSON.stringify(cnt)); }
if(process.argv[2]==='gen'){ fs.mkdirSync(POOL,{recursive:true}); const secs=+process.argv[3]||60, w=+process.argv[4]||4, cp=require('child_process'), tag=process.argv[5]||'a'; for(let i=0;i<w;i++) cp.fork(__filename,['one',tag+i,secs]); }
else if(process.argv[2]==='one') gen(process.argv[3],+process.argv[4]);
else if(process.argv[2]==='pack'){ const all=new Map(); for(const f of fs.readdirSync(POOL).sort()) if(f.endsWith('.jsonl')) for(const l of fs.readFileSync(path.join(POOL,f),'utf8').split('\n')){ if(!l) continue; let z; try{ z=JSON.parse(l); }catch(e){ continue; } if(!all.has(z.can)) all.set(z.can,z); }
  // the grade comes from the steps a puzzle needs, not from how often a bot solves it
  const grade=z=>z.pts<3.2?0:z.pts<6.2?1:z.pts<10.2?2:3, list=X.shuffled([...all.values()],X.rngFor('FWP1|pack')), used=new Set();
  const take=(n,ok)=>{ const o=[]; for(const z of list){ if(o.length>=n) break; if(!used.has(z.can)&&ok(z)){ used.add(z.can); o.push(z); } } if(o.length<n) console.log('  short:',o.length,'of',n); return o; };
  const win=(...n)=>z=>z.kind==='win'&&n.includes(z.n), enc=z=>z.pos+grade(z)+(z.sol?z.sol.join(''):''), D=156;
  const mix=(n,oks)=>X.shuffled(oks.flatMap(ok=>take(n/oks.length,ok)),X.rngFor('FWP1|mix'));
  const daily=[mix(D,[win(7),win(8)]),take(D,win(2)),take(D,z=>z.kind==='block'&&z.deep>=2&&z.deep<=6),take(D,win(3)),take(D,win(4)),take(D,z=>z.kind==='rescue'&&z.deep<=8),mix(D,[win(5),win(6)])];
  const C={w1:take(80,win(1)),w2:take(190,win(2)),w3:take(200,win(3)),w4:take(200,win(4)),w5:take(170,win(5)),w6:take(150,win(6)),w7:take(120,win(7)),w8:take(90,win(8)),b:[...take(30,z=>z.kind==='block'&&z.now),...take(130,z=>z.kind==='block'&&!z.now)],r:take(90,z=>z.kind==='rescue')};
  const key=z=>z.kind==='win'?'w'+z.n:z.kind[0], n=[0,0,0,0]; Object.values(C).flat().forEach(z=>n[grade(z)]++);
  fs.writeFileSync(path.join(__dirname,'..','src','puzzles.js'),`// Generated by tools/build_puzzles.js: ${Object.values(C).flat().length} Classic and ${daily.flat().length} Daily puzzles, each proved by the solver. Format: core.js, decodePuzzle.\nconst PUZ_C={${Object.entries(C).map(([k,a])=>`${k}:'${a.map(enc).join(',')}'`).join(',\n ')}};\nconst PUZ_D=[${daily.map(a=>`'${a.map(z=>key(z)+':'+enc(z)).join(',')}'`).join(',\n ')}];\n`);
  fs.writeFileSync(path.join(POOL,'spare.json'),JSON.stringify(list.filter(z=>!used.has(z.can)).map(z=>Object.assign(z,{id:key(z)+':'+enc(z),grade:grade(z)}))));
  console.log('Classic by grade',n.join('/'),'by theme',Object.entries(C).map(([k,a])=>k+' '+a.length).join(', '),'· Daily',daily.map(a=>a.length).join('/'),'· spare',list.length-used.size); }
