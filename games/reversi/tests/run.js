// node tests/run.js   (QUICK=1 for short runs)
// Rules against a plain second implementation, the exact endgame solver, the computer player, every bank puzzle proven
// again, explanations, analysis, Daily, campaign, 2-Player codes, core (saves, XP, stars, records, backup) and the
// Arcade contract.
const fs=require('fs'), path=require('path');
const {load,ok,eq,res}=require('./lib.js');
const X=load(), QUICK=!!process.env.QUICK, t0=Date.now(), SLICE_MS=6.5;
let tSec=0, secName=''; const sec=n=>{ if(secName) console.log(`- ${secName} (${((Date.now()-tSec)/1000).toFixed(1)} s)`); secName=n; tSec=Date.now(); };
const DIR=path.join(__dirname,'..','src'), SRC=fs.readFileSync(path.join(DIR,'app.html'),'utf8'), ALLSRC=SRC+fs.readdirSync(DIR).filter(f=>f.endsWith('.js')).map(f=>fs.readFileSync(path.join(DIR,f),'utf8')).join('\n');

// ---------------- a second, plain implementation of the rules, to check the fast one against ----------------
const REF={ of:p=>{ const n=p.n, o=n===6?1:0, b=[]; for(let r=0;r<n;r++) for(let c=0;c<n;c++) b.push(X.at(p,(r+o)*8+c+o)); return {n,b,side:p.side,few:p.few}; },
  flips(q,i,c){ const n=q.n, out=[]; if(q.b[i]>=0) return out; const r0=Math.floor(i/n), c0=i%n; for(let dr=-1;dr<=1;dr++) for(let dc=-1;dc<=1;dc++){ if(!dr&&!dc) continue; const line=[]; let r=r0+dr, k=c0+dc; while(r>=0&&r<n&&k>=0&&k<n&&q.b[r*n+k]===1-c){ line.push(r*n+k); r+=dr; k+=dc; } if(line.length&&r>=0&&r<n&&k>=0&&k<n&&q.b[r*n+k]===c) out.push(...line); } return out; },
  moves:(q,c)=>q.b.map((_,i)=>i).filter(i=>REF.flips(q,i,c).length),
  play(q,i){ const f=REF.flips(q,i,q.side), b=q.b.slice(), s=q.side; b[i]=s; f.forEach(x=>b[x]=s); const t={n:q.n,b,side:1-s,few:q.few,ev:''}; if(!REF.moves(t,1-s).length){ if(REF.moves(t,s).length){ t.side=s; t.ev='pass'; } else t.ev='end'; } return t; },
  sq:(q,i)=>{ const o=q.n===6?1:0; return (Math.floor(i/q.n)+o)*8+i%q.n+o; },
  value(q,over){ const mine=q.b.filter(v=>v===q.side).length-q.b.filter(v=>v===1-q.side).length; if(over) return q.few?-mine:mine; let best=-99; for(const i of REF.moves(q,q.side)){ const t=REF.play(q,i), v=t.ev==='end'?-REF.value(t,true):t.side===q.side?REF.value(t):-REF.value(t); if(v>best) best=v; } return best; },
  corner:(q,i)=>[0,q.n-1,q.n*(q.n-1),q.n*q.n-1].includes(i),
  // can `me` force it (a corner, or a pass) within k of their own moves?
  force(q,me,k,kind){ const ms=REF.moves(q,q.side); if(!ms.length) return false; if(q.side===me){ const next=[]; for(const i of ms){ const t=REF.play(q,i); if(kind==='cor'?REF.corner(q,i):t.ev==='pass') return true; if(t.ev!=='end') next.push(t); } return k>1&&next.some(t=>REF.force(t,me,k-1,kind)); }
    return ms.every(i=>{ const t=REF.play(q,i); return t.ev!=='end'&&REF.force(t,me,k,kind); }); } };
const randomPos=(seed,n,few,left)=>{ for(let k=0;;k++){ const r=X.rngFor(seed+'|'+k), p=X.startPos(n,few); while(X.empties(p)>left&&!X.gameStatus(p).over){ const m=X.legalMoves(p); X.makeMove(p,m[Math.floor(r()*m.length)]); } if(!X.gameStatus(p).over) return p; } };

sec('rules');
[4,12,56,244,1396,8200,55092,390216,3005288].slice(0,QUICK?7:9).forEach((n,i)=>eq(X.perft(X.startPos(8),i+1),n,`perft 8×8 depth ${i+1}`));
{ let bad=0, plies=0, passes=0; for(let g=0;g<(QUICK?60:400);g++){ const n=g%2?6:8, r=X.rngFor('rules'+g), p=X.startPos(n,g%3===0); let q=REF.of(p);
    for(;;){ const a=X.legalMoves(p), b=REF.moves(q,q.side).map(i=>REF.sq(q,i)); if(a.slice().sort((x,y)=>x-y).join()!==b.join()){ bad++; break; } const i=REF.moves(q,q.side)[Math.floor(r()*b.length)], s=REF.sq(q,i);
      if(X.flipsAt(p,s).slice().sort((x,y)=>x-y).join()!==REF.flips(q,i,q.side).map(x=>REF.sq(q,x)).sort((x,y)=>x-y).join()) bad++; const ev=X.makeMove(p,s); q=REF.play(q,i); plies++; if(ev==='pass') passes++; if(ev!==q.ev||p.side!==(ev==='end'?p.side:q.side)||REF.of(p).b.join()!==q.b.join()){ bad++; break; } if(ev==='end') break; } }
  eq(bad,0,`random games agree with the plain rules (${plies} moves, ${passes} passes, both boards)`);
  let rt=0; for(let g=0;g<200;g++){ const p=randomPos('pack'+g,g%2?6:8,g%3===0,5+g%25); if(X.packPos(X.unpackPos(X.packPos(p),p.few))!==X.packPos(p)||REF.of(X.unpackPos(X.packPos(p),p.few)).b.join()!==REF.of(p).b.join()) rt++; } eq(rt,0,'packed positions round trip');
  eq([X.sqName(0,8),X.sqName(63,8),X.sqName(9,6),X.sqName(54,6)],['a1','h8','a1','f6'],'square names on both boards'); eq([X.parseSq('d3',8),X.parseSq('f6',6),X.parseSq('g1',6),X.parseSq('z9',8)],[19,54,-1,-1],'typed squares');
  const w=X.unpackPos(X.packPos(X.startPos(8))); w.ll=0; w.lh=0; const st=X.resultOf(w); ok(st.over&&st.reason==='wiped'&&st.winner===X.DARK,'no discs left: the other side wins'); w.few=true; eq(X.resultOf(w).winner,X.LIGHT,'Fewest discs turns the result around'); }

sec('exact endings');
{ let bad=0, n=0; for(let g=0;g<(QUICK?40:240);g++){ const p=randomPos('end'+g,g%3===0?6:8,g%4===0,3+g%5); const v=REF.value(REF.of(p)); if(X.runGen(X.solveGen(p))!==v) bad++; if(Math.sign(X.runGen(X.solveGen(p,{win:true})))!==Math.sign(v)) bad++; const r=X.think(p,{depth:4,exact:12}); if(!r.forced&&r.score!==v*100) bad++; n++; }
  eq(bad,0,`the solver, the win/draw/loss solver and the search all match a full count on ${n} endings`);
  const ts=[]; for(let g=0;g<(QUICK?6:20);g++){ const p=randomPos('t'+g,8,false,14), a=performance.now(); X.runGen(X.solveGen(p)); ts.push(performance.now()-a); } ts.sort((a,b)=>a-b); ok(ts[ts.length>>1]<600,`14 empty squares solved in ${ts[ts.length>>1].toFixed(0)} ms (median)`); }

sec('the computer player');
{ let bad=0; for(let g=0;g<(QUICK?8:32);g++){ const p=X.startPos(g%2?6:8,g%3===0), r=X.rngFor('legal'+g); while(!X.gameStatus(p).over){ const m=X.runGen(X.computerMoveGen(X.clonePos(p),1+(g+X.empties(p))%6,r,{time:40})).move; if(!X.isLegal(p,m)){ bad++; break; } X.makeMove(p,m); } } eq(bad,0,'never an illegal move (both boards, both goals)');
  const times=[]; for(const [e,time] of [[52,900],[34,900],[18,900]]){ const gen=X.computerMoveGen(randomPos('slice'+e,8,false,e),8,X.rngFor('s'),{time}); let r; do{ const a=performance.now(); X.SR.slice=a+SLICE_MS; r=gen.next(); times.push(performance.now()-a); }while(!r.done); }
  times.sort((a,b)=>a-b); const p99=times[Math.floor(times.length*.99)]; ok(p99<11,`the search gives way to the page: 99% of slices under 11 ms (${p99.toFixed(1)} ms, worst ${times[times.length-1].toFixed(1)})`);
  let ill=0, n=0; for(const e of X.BOOK.split(',')){ const p=X.unpackPos(e.slice(0,17)); for(const c of e.slice(17)){ n++; if(!X.isLegal(p,X.PK.indexOf(c))) ill++; } } eq(ill,0,`opening book: all ${n} moves legal`);
  for(const [lo,hi] of QUICK?[[1,3]]:[[1,2],[2,3],[3,4],[4,5]]){ const N=QUICK?10:24; let sc=0; for(let g=0;g<N;g++){ const o=X.shuffledOpening('ord'+(g>>1),8,false), p=X.posAt({n:8,few:false,start:'',moves:o}), r=X.rngFor('ord'+lo+hi+g); while(!X.gameStatus(p).over) X.makeMove(p,X.runGen(X.computerMoveGen(X.clonePos(p),(p.side===0)===(g%2===0)?hi:lo,r,{})).move); const w=X.gameStatus(p).winner; sc+=w==null?.5:(w===0)===(g%2===0)?1:0; } ok(sc/N>.5,`strength ${hi} beats strength ${lo} (${sc}/${N})`); }
  let far=0; for(let g=0;g<20;g++){ const o=X.shuffledOpening('sh'+g,g%2?6:8,g%3===0); if(o.length!==8) far++; } eq(far,0,'shuffled openings: 8 legal moves'); eq(X.shuffledOpening('x',8,false),X.shuffledOpening('x',8,false),'a shuffled opening comes from its seed'); }

sec('every puzzle proven again');
{ const all=[]; for(const k of ['end','cor','pas','res']) for(let g=0;g<4;g++){ ok(X.bankCount(k,g)===88,`${k} grade ${g}: ${X.bankCount(k,g)} puzzles`); for(const id of X.themeIds(k,g)) all.push(X.puzById(id)); }
  for(let w=0;w<7;w++) for(let i=0;i<X.PUZ_D[w][1].length/X.PUZ_LEN;i++) all.push(X.puzById(`d${w}-${i}`));
  eq(all.length,2500,'2,500 puzzles'); eq(new Set(all.map(z=>z.pos)).size,all.length,'no position twice, in Classic or the Daily'); const bad=[], step=QUICK?11:1; let nRef=0, why=0;
  for(let i=0;i<all.length;i+=step){ const z=all[i], p=X.unpackPos(z.pos), ms=X.legalMoves(p), n=X.taskMoves(z); const good=ms.filter(m=>X.judge(z,p,m,n).ok);
    if(!good.length||good.length===ms.length) bad.push(z.id+' '+z.k+' '+good.length+'/'+ms.length); if(z.k==='res'&&good.length!==1) bad.push(z.id+' not the only move');
    if(!good.includes(X.bestTaskMove(z,p,n))) bad.push(z.id+' hint'); 
    if((z.k==='cor'||z.k==='pas')&&(z.n<=2||i%5===0)){ nRef++; const q=REF.of(p), g2=REF.moves(q,q.side).filter(j=>{ const t=REF.play(q,j); return (z.k==='cor'?REF.corner(q,j):t.ev==='pass')||(z.n>1&&t.ev!=='end'&&REF.force(t,p.side,z.n-1,z.k)); }).map(j=>REF.sq(q,j)); if(g2.join()!==good.slice().sort((a,b)=>a-b).join()) bad.push(z.id+' plain rules disagree'); if(z.n>1&&REF.force(q,p.side,z.n-1,z.k)) bad.push(z.id+' can be done faster'); }
    // the texts: the objective, why the best move works, and what a wrong move allows
    const tf=(t,...a)=>t.replace(/\{(\d)\}/g,(_,n)=>a[n]), wrong=ms.find(m=>!good.includes(m)), texts=[X.goalText(z,tf),X.stepText(X.explainMove(p,X.bestTaskMove(z,p,n),{pz:z,left:Math.max(1,n)}),tf),wrong==null?'x':X.stepText(X.whyWrong(z,p,wrong,X.judge(z,p,wrong,n).v),tf)]; if(texts.some(t=>!t||/undefined|NaN|\{/.test(t))) bad.push(z.id+' text: '+texts.join(' | ')); why++; }
  eq(bad.slice(0,12),[],`each has a right and a wrong move, and the hint is right; ${nRef} corner and pass tasks checked with the plain rules; ${why} explanations`);
  // played through against the best defence
  let lost=0, k=0; for(let i=3;i<all.length;i+=QUICK?120:9){ const z=all[i], p=X.unpackPos(z.pos), me=p.side, tot=X.taskMoves(z); let made=0, done=false; for(let s=0;s<40&&!done;s++){ const left=tot?tot-made:0; if(p.side===me){ const m=X.bestTaskMove(z,p,left), j=X.judge(z,p,m,left); if(!j.ok) break; X.makeMove(p,m); made++; done=j.done; } else { const ev=X.makeMove(p,X.runGen(X.replyGen(z,p,left))); if(ev==='end') done=z.k==='end'&&X.judge!=null&&(()=>{ const st=X.gameStatus(p); return st.winner===me; })(); if(ev==='end') break; } } k++; if(!done) lost++; } eq(lost,0,`${k} puzzles played through to the end`);
  const S=X.defSave(), seen=new Set(); for(let i=0;i<88;i++) seen.add(X.pickPuzzle(S,{theme:'end',grade:0},X.rngFor('pk'+i)).id); eq(seen.size,88,'no repeats until a group is used up');
  const S2=X.defSave(); let xp=0; for(let i=0;i<20;i++) xp+=X.recordPuzzle(S2,all[0],true,0,0,'2026-12-23').xp; eq(xp,30,'puzzle XP capped at 30 a day'); X.recordPuzzle(S2,all[0],true,1,0,'2026-12-23'); eq([S2.rec.puzStreak,S2.rec.puzBest],[0,20],'a wrong move ends the streak; the best is kept'); eq([0,3,4,8,12,40].map(X.streakGrade),[0,0,1,2,3,3],'Puzzle Streak gets harder'); }

sec('explanations');
{ const tf=(t,...a)=>t.replace(/\{(\d)\}/g,(_,n)=>a[n]); let bad=0, n=0; for(let g=0;g<(QUICK?20:120);g++){ const p=randomPos('why'+g,g%2?6:8,false,g%3?20:8), q=REF.of(p); for(const m of X.legalMoves(p)){ const facts=X.explainMove(p,m,{}), i=q.b.findIndex((_,j)=>REF.sq(q,j)===m), t=REF.play(q,i), theirs=REF.moves(t,1-q.side), txt=X.stepText(facts,tf); n++;
      if(!txt||/undefined|\{/.test(txt)) bad++; if(/^It takes the corner/.test(txt)!==REF.corner(q,i)) bad++; if(/They have no move/.test(txt)&&t.ev!=='pass') bad++; const one=/leaves them only one move: (\w\d)/.exec(txt); if(one&&(theirs.length!==1||X.sqName(REF.sq(q,theirs[0]),p.n)!==one[1])) bad++; const few=/leaves them only (\d+) moves/.exec(txt); if(few&&theirs.length!==+few[1]) bad++; } } eq(bad,0,`${n} explanations hold on the board`); 
  const rows=new Set(); for(const m of ALLSRC.matchAll(/^\["((?:[^"\\]|\\.)*)",/gm)) rows.add(JSON.parse('"'+m[1]+'"')); ok(Object.values(X.EXPLAIN_TEXT).flat().concat(Object.values(X.GOAL_HOW)).every(t=>rows.has(t)),'every sentence has a translation row'); }

sec('analysis');
{ const r=X.rngFor('an'), g=X.gameNew({n:8}), p=X.startPos(8); while(!X.gameStatus(p).over){ const m=X.runGen(X.computerMoveGen(X.clonePos(p),p.side===0?5:1,r,{})).move; g.moves.push(m); X.makeMove(p,m); }
  const A=X.runGen(X.analyseGen(g,{})); eq(A.moves.length,g.moves.length,'every move is classed'); eq(A.graph.length,g.moves.length+1,'the graph covers every position'); ok(A.acc[0]>A.acc[1],`accuracy: strength 5 ${A.acc[0]}%, strength 1 ${A.acc[1]}%`); const st=X.gameStatus(p); eq(A.graph[A.graph.length-1],st.d-st.l,'the graph ends on the real margin'); ok(A.moves.length-A.proven>=11,`the last ${A.moves.length-A.proven} moves are proven`);
  const part={}, it=X.analyseGen(g,part); X.SR.slice=performance.now(); for(let k=0;k<30;k++){ X.SR.slice=performance.now()+3; if(it.next().done) break; } const saved=JSON.parse(JSON.stringify(part)); eq(JSON.stringify(X.runGen(X.analyseGen(g,saved))),JSON.stringify(A),`stopping after ${part.evals.length} positions and going on gives the same result`); }

sec('Daily');
{ const day=i=>new Date(Date.UTC(2026,11,23+i)).toISOString().slice(0,10), N=QUICK?30:120, X2=load(), ids=[]; for(let i=0;i<N;i++){ const d=day(i), z=X.dailyPuzzle(d); ids.push(z.id); if(z.id!==X2.dailyPuzzle(d).id||+z.id[1]!==X.weekdayOf(d)) ok(false,`${d}: ${z.id}`); } eq(new Set(ids).size,N,`${N} days: a different puzzle each day, the same on every device, from the weekday's group`);
  const f=path.join(__dirname,'daily_pins.json'); if(!fs.existsSync(f)) fs.writeFileSync(f,JSON.stringify(Object.fromEntries(Array.from({length:14},(_,i)=>[day(i),X.dailyPuzzle(day(i)).pos])),null,1)+'\n'); for(const [d,pos] of Object.entries(JSON.parse(fs.readFileSync(f,'utf8')))) eq(X.dailyPuzzle(d).pos,pos,`pinned Daily ${d}`);
  const S=X.defSave(), r=X.dailyResult(S,'2026-12-23',true,0,0,48000,'2026-12-23'); eq([r.xp,r.stars],[40,[1,1,1]],'Daily: 40 XP on the day, three stars'); eq(X.dailyResult(S,'2026-12-23',true,0,0,1,'2026-12-23'),null,'one scored attempt'); eq(X.shareLine('2026-12-23',true,3,true,48000),'Reversi Daily · Wed 23 Dec · ★★★ · first try · 0:48','share line');
  const T=X.defSave(); for(let i=0;i<7;i++) X.dailyResult(T,day(i),true,0,0,1000,'x'); eq(T.dstreak.cur,7,'Daily streak'); ok(T.dweek.every(Boolean)&&X.checkAch(T,{mode:'daily'}).includes('dweek'),'Full Week'); }

sec('campaign');
{ eq(X.LEVELS.length,45,'45 levels'); for(const L of X.LEVELS){ if(L.puzzles) ok(L.puzzles.length>=3&&L.puzzles.every(id=>{ const z=X.puzById(id); if(!z) return false; const p=X.unpackPos(z.pos), n=X.taskMoves(z), ms=X.legalMoves(p), g=ms.filter(m=>X.judge(z,p,m,n).ok).length; return g>0&&g<ms.length&&X.judge(z,p,X.bestTaskMove(z,p,n),n).ok; }),`${L.id} ${L.name}: puzzles proven`);
    else { ok(L.strength>=1&&L.strength<=8,`${L.id}: strength`); if(L.start) ok(X.legalMoves(X.unpackPos(L.start)).length>0,`${L.id}: start position`); if(L.type==='drill') ok(L.wipe||L.margin>0&&L.margin<=L.engine,`${L.id}: the margin for the third star was reached by the engine (${L.margin} of ${L.engine})`); } }
  const S=X.defSave(); ok(X.unlocked(S,X.LEVELS[0])&&!X.unlocked(S,X.LEVELS[1]),'levels open one by one'); let xp=0; for(const L of X.LEVELS){ ok(X.unlocked(S,L),`${L.id} opens`); const r=X.campaignResult(S,L,{cleared:true,s2:true,s3:true}); xp+=r.xp; } ok(X.totalStars(S)>=90&&xp>0,`all levels cleared: ${X.totalStars(S)} stars, ${xp} XP`); eq(X.campaignResult(S,X.LEVELS[0],{cleared:true,s2:true,s3:true}).xp,0,'stars pay once'); }

sec('share codes');
{ let bad=0; for(let g=0;g<(QUICK?20:120);g++){ const n=g%2?6:8, few=g%3===0, r=X.rngFor('code'+g), moves=g%4===0?X.shuffledOpening('c'+g,n,few):[], pre=moves.length, p=X.posAt({n,few,start:'',moves}); const stop=Math.floor(r()*60); while(moves.length<stop&&!X.gameStatus(p).over){ const ms=X.legalMoves(p), m=ms[Math.floor(r()*ms.length)]; moves.push(m); X.makeMove(p,m); }
    const o={id:[1,2,3,4,5,g],n,few,pre,p0light:g%5===0,names:['Zoé','Kai 7'],avs:[3,5],moves,end:0,offer:false}, d=X.decodeGame('hello '+X.encodeGame(o)+' bye'); if(JSON.stringify([d.n,d.few,d.pre,d.p0light,d.names,d.avs,d.moves])!==JSON.stringify([n,few,pre,o.p0light,o.names,o.avs,moves])) bad++; } eq(bad,0,'games round trip through a code (both boards, both goals, shuffled openings)');
  const c=X.encodeGame({id:[9,9,9,9,9,9],n:8,few:false,pre:0,p0light:false,names:['Kai',''],avs:[0,0],moves:[19],end:0,offer:false}), why=(t,l)=>X.importCheck(t,Object.assign({games:[],deleted:[]},l)).why; eq(why('hi'),'nocode','no code'); eq(why(c.slice(0,12)+(c[12]==='A'?'B':'A')+c.slice(13)),'bad','a changed letter is caught'); ok(X.importCheck(c,{games:[],deleted:[]}).ok,'a good code opens'); eq(why(c,{deleted:['090909090909']}),'deleted','a deleted game stays deleted'); ok(c.length<80,`a first move is ${c.length} characters`); }

sec('saves, XP and stars');
{ const S=X.loadSave(JSON.stringify({v:1,xp:120,rec:{wins:3}})); eq([S.xp,S.rec.wins,S.rec.puzSolved],[120,3,0],'an old save keeps its values and gets new fields'); ok(X.loadSave('{bad').xp===0,'a damaged save starts fresh');
  const T=X.defSave(), x=X.addXP(T,3175); eq([x.after,x.hints],[10,9],'level 10 at 3,175 XP, +1 hint a level'); for(let l=2;l<=10;l++) ok(X.rewardsAt(l).length>0,`level ${l}: ${X.rewardsAt(l).join(', ')}`);
  eq([X.classicXP(1,'win',false,8),X.classicXP(8,'win',false,8),X.classicXP(4,'draw',false,8),X.classicXP(4,'win',true,8),X.classicXP(4,'win',false,6),X.classicXP(4,'loss',false,8)],[10,45,13,13,13,0],'Classic XP'); eq([X.gameStars(true,false,80),X.gameStars(true,true,70)],[[1,1,1],[1,0,0]],'game stars');
  const G=X.defSave(); X.recordGame(G,{level:3,colour:0,result:'win',v:'8',margin:10}); X.recordGame(G,{level:3,colour:1,result:'win',v:'6f',margin:4}); X.recordGame(G,{level:3,colour:0,result:'loss',v:'8',margin:10}); eq([G.rec.by[X.recKey(3,0,'8')],G.rec.by[X.recKey(3,1,'6f')],G.rec.bestStreak,G.rec.streak],[{w:1,d:0,l:1},{w:1,d:0,l:0},2,0],'records apart for each way to play');
  const full=X.gameNew({n:8}), p=X.startPos(8), r=X.rngFor('ach'); while(!X.gameStatus(p).over){ const m=X.runGen(X.computerMoveGen(X.clonePos(p),p.side===0?5:1,r,{})).move; full.moves.push(m); X.makeMove(p,m); } const st=X.gameStatus(p), got=X.checkAch(X.defSave(),{mode:'classic',won:true,level:1,colour:0,g:full}); ok(st.winner===0&&got.includes('beat1')&&got.includes('landslide')===(st.margin>=40)&&got.includes('corners4')===(X.CORNERS[8].every(s=>X.at(p,s)===0)),`achievements from a game (won by ${st.margin}): ${got.join(', ')}`);
  eq(new Set(X.ACH.map(a=>a.id)).size,X.ACH.length,`${X.ACH.length} achievements`); eq(X.COS_KINDS.map(([k])=>X.owned(X.defSave(),X.COS[k][0])).every(Boolean),true,'every default is owned');
  const all=X.COS_KINDS.flatMap(([k])=>X.COS[k]); ok(all.every(c=>!c.req||X.ACH.some(a=>a.id===c.req)),'every achievement reward exists'); const B=X.defSave(); B.xp=999; eq(X.parseBackup('my backup: '+X.backupPlain(B)).xp,999,'backup round trip'); eq(X.parseBackup('nope'),null,'not a backup'); }

sec('Arcade contract');
{ const store=new Map([['arcade.v1',JSON.stringify({set:{appearance:'dark',sfx:false,lang:'de',cb:true},name:'Zoe'})]]), P=X.applyShared(X.defSave(),X.readArcade({get:k=>store.get(k)})); eq([P.appearance,P.sfx,P.lang,P.name,P.cb],['dark',false,'de','Zoe',true],'shared settings come from arcade.v1');
  const sm=X.summary(X.defSave()); for(const k of ['v','game','ver','level','maxLevel','xp','xpLevel','xpNext','ach','hi','last']) ok(k in sm,`summary has ${k}`); eq([sm.game,sm.maxLevel,sm.hi.length],['reversi',10,3],'summary');
  const keys=[...ALLSRC.matchAll(/store\.(?:get|set)\(\s*'([^']+)'/g)].map(m=>m[1]).concat([X.KEY,X.SUMKEY]); ok(keys.every(k=>k.startsWith('reversi.')||k==='arcade.summary.reversi'||k==='arcade.v1'),`only reversi.* keys (${[...new Set(keys)].join(', ')})`); ok(!/store\.set\(\s*ARCADE_KEY/.test(ALLSRC),'arcade.v1 is never written');
  ok(/ARCADE_HOME='\.\.\/index\.html'/.test(SRC)&&/ARCADE_PREFS='\.\.\/index\.html#prefs'/.test(SRC),'ARCADE_HOME and ARCADE_PREFS'); ok(/function leaveTo\(url\)\{[^}]*location\.replace\(url\)/.test(SRC)&&!/location\.href\s*=|location\.assign\(/.test(SRC),'leaves with location.replace');
  ok(/location\.hash==='#game-settings'/.test(SRC)&&/id="arcadeBtn"/.test(SRC)&&/id="settingsBtn"/.test(SRC),'#game-settings, #arcadeBtn, #settingsBtn'); ok(!/serviceWorker/.test(ALLSRC)&&!/https?:\/\/(?!www\.w3\.org)/.test(ALLSRC),'no service worker, no outside addresses'); ok(!/othello/i.test(ALLSRC),'the trademarked name appears nowhere');
  const swallowed=ALLSRC.split('\n').map((l,i)=>[l.replace(/'(?:[^'\\]|\\.)*'|"(?:[^"\\]|\\.)*"|`(?:[^`\\]|\\.)*`/g,"''"),i]).filter(([l])=>{ const k=l.search(/(^|[^:])\/\/ /); return k>=0&&/[;{}]\s*(let|const|try|if|for|return|function)\b/.test(l.slice(k)); }); eq(swallowed.map(x=>x[1]),[],'no code hidden after a // comment'); }

sec(''); const {pass,fail}=res(); console.log(`\n${pass} passed, ${fail} failed (${((Date.now()-t0)/1000).toFixed(1)} s)`); if(fail) process.exit(1);
