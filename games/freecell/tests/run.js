// node tests/run.js   (QUICK=1 for a short run; tests/warning.js is the long check of the solver's "can't be won")
// Engine, solver and bank, modes, core and the Arcade contract. Node only.
const fs=require('fs'), path=require('path'), zlib=require('zlib');
const {load,ok,eq,res}=require('./lib.js');
const X=load(), QUICK=!!process.env.QUICK, t0=Date.now();
const ROOT=path.join(__dirname,'..'), SRC=path.join(ROOT,'src');
const PIN=['749|4|medium|48','1691|4|hard|64']; // Daily fingerprints: deal, cells, difficulty, par
const sec=n=>console.log(`· ${n}`);
const C=(r,s)=>s*13+r; // r: 0 = A; s: 0 ♠ 1 ♥ 2 ♦ 3 ♣
const all52=st=>[...st.cols.flat(),...st.cells.filter(c=>c>=0),...[0,1,2,3].flatMap(s=>Array.from({length:st.f[s]},(_,r)=>C(r,s)))];
const blank=cells=>{ const st=X.newGame(1,{cells:cells||4}); st.cols=[[],[],[],[],[],[],[],[]]; return st; };
const T=(i,j)=>({k:'t',i,j});

sec('deals');
{ const row=(n,r)=>X.dealCols(n).map(c=>c[r]!=null?X.cardName(c[r]):'').join(' ').trim();
  eq(row(1,0),'J♦ 2♦ 9♥ J♣ 5♦ 7♥ 7♣ 5♥','deal 1, first row'); eq(row(1,1),'K♦ K♣ 9♠ 5♠ A♦ Q♣ K♥ 3♥','deal 1, second row'); eq(row(1,6),'6♠ 9♣ 2♥ 6♥','deal 1, last row');
  eq(row(11982,0),'A♥ A♠ 4♥ A♣ 2♦ 6♠ 10♠ J♠','deal 11982, first row');
  for(let i=0;i<1000;i++){ const n=1+i*997, st=X.newGame(n); ok(new Set(all52(st)).size===52&&st.cols.map(c=>c.length).join()==='7,7,7,7,6,6,6,6',`deal ${n}: 52 different cards, 7 or 6 a column`); } }

sec('rules');
{ let st=blank(); st.cols[0]=[C(6,0)]; st.cols[1]=[C(5,1)]; st.cols[2]=[C(5,0)];
  ok(X.legal(st,T(1,0),T(0)),'red 6 on black 7'); ok(!X.legal(st,T(2,0),T(0)),'black 6 not on black 7'); ok(!X.legal(st,T(0,0),T(1)),'not upwards');
  ok(X.legal(st,T(1,0),T(5)),'any card may go to an empty column'); ok(X.legal(st,T(1,0),{k:'c',i:2}),'a card to a free cell');
  X.move(st,T(1,0),{k:'c',i:2}); eq(st.cells,[-1,-1,C(5,1),-1],'the cell holds it'); ok(!X.legal(st,T(2,0),{k:'c',i:2}),'a cell holds one card'); ok(!X.legal(st,{k:'c',i:2},{k:'c',i:0}),'cell to cell is no move'); ok(X.legal(st,{k:'c',i:2},T(0)),'and back out');
  st=blank(); st.cols[0]=[C(0,1)]; st.cols[1]=[C(1,1)]; st.cols[2]=[C(1,2)]; ok(!X.legal(st,T(1,0),{k:'f',i:1}),'2 not before the Ace'); X.move(st,T(0,0),{k:'f',i:1}); ok(X.legal(st,T(1,0),{k:'f',i:1}),'2 on the Ace'); ok(!X.legal(st,T(2,0),{k:'f',i:1}),'not another suit');
  ok(!X.cardsOf(st,{k:'f',i:1}).length,'cards on a foundation stay there');
  st=blank(); st.f=[13,13,13,12]; st.cols[0]=[C(12,3)]; X.move(st,T(0,0),{k:'f',i:3}); ok(st.won,'win detected'); }

sec('run size');
{ // The real limit, found by trying every sequence of single-card moves of a run of n cards with e empty columns and c cells
  const canSingly=(n,e,c,toEmpty)=>{ const start=JSON.stringify([[99,...Array.from({length:n},(_,i)=>n-i)],toEmpty?[]:[n+1],[],...Array.from({length:e},()=>[])]);
    const goal=s=>{ const t=s[1], k=toEmpty?0:1; return t.length===n+k&&t[k]===n; }, seen=new Set([start]), q=[start];
    const key=s=>JSON.stringify([s[0],s[1],s[2].slice().sort(),...s.slice(3).sort((a,b)=>(b[0]||0)-(a[0]||0))]);
    while(q.length){ const s=JSON.parse(q.pop()); if(goal(s)) return true; const cols=[0,1,...s.slice(3).map((_,i)=>i+3)];
      const go=(card,take)=>{ for(const t of cols){ const col=s[t]; if(col.length&&col[col.length-1]!==card+1) continue; const z=JSON.parse(JSON.stringify(s)); take(z); z[t].push(card); const k=key(z); if(!seen.has(k)){ seen.add(k); q.push(k); } }
        };
      for(const f of cols) if(s[f].length){ const card=s[f][s[f].length-1]; if(card>n) continue; go(card,z=>z[f].pop()); if(s[2].length<c){ const z=JSON.parse(JSON.stringify(s)); z[f].pop(); z[2].push(card); const k=key(z); if(!seen.has(k)){ seen.add(k); q.push(k); } } }
      s[2].forEach((card,i)=>go(card,z=>z[2].splice(i,1))); }
    return false; };
  for(let e=0;e<=2;e++) for(let c=0;c<=4;c++){ // e = empty columns apart from the target
    const st=blank(4); let k=0; const filler=[C(12,0),C(12,1),C(12,2),C(12,3),C(11,0),C(11,1),C(11,2),C(11,3)]; for(let i=0;i<4-c;i++) st.cells[i]=C(i,3);
    for(let i=e;i<8;i++) st.cols[i]=[filler[k++]]; const m=X.maxRun(st,false); eq(m,(c+1)*2**e,`${c} cells, ${e} empty columns: ${m} cards`);
    if(m<=8){ ok(canSingly(m,e,c,false),`${m} cards really can move one at a time (${c} cells, ${e} empty)`); ok(!canSingly(m+1,e,c,false),`${m+1} really can't`); }
    if(e){ const w=X.maxRun(st,true); eq(w,m/2,'half as many into an empty column'); if(w<=8){ ok(canSingly(w,e-1,c,true),`${w} into an empty column, one at a time`); ok(!canSingly(w+1,e-1,c,true),`${w+1} can't`); } } }
  const st=blank(4); st.cols=[[C(8,0),C(7,1),C(6,0)],[C(9,1)],...Array(6).fill([C(0,0)])]; st.cells=[1,2,3,-1]; eq(X.dropCheck(st,T(0,0),T(1)),'long','a run that is too long says so'); eq(X.dropCheck(st,T(0,0),T(3)),'no','a wrong place is just wrong'); st.cells[0]=-1; eq(X.dropCheck(st,T(0,0),T(1)),'ok','room for three');
  const lone=blank(2); eq(lone.cells.length,2,'2-cell games have two cells'); }

sec('counting and undo');
{ const st=blank(); st.cols[0]=[C(8,0),C(7,1),C(6,0)]; st.cols[1]=[C(9,1)]; X.move(st,T(0,0),T(1)); eq([st.moves,st.cols[1].length],[1,4],'a run counts 1');
  const s=blank(); s.cols[0]=[C(0,0)]; s.cols[1]=[C(2,0)]; s.cols[2]=[C(1,0)]; X.move(s,T(0,0),{k:'f',i:0}); X.move(s,T(2,0),{k:'f',i:0}); eq(s.moves,0,'safe cards count 0 by hand');
  const m=blank(); m.cols[0]=[C(0,0)]; m.cols[1]=[C(1,0)]; m.cols[2]=[C(5,1)]; eq(X.safeAll(m),[C(0,0),C(1,0)],'and go up by themselves'); eq(m.moves,0,'counting 0');
  const u=blank(); u.f=[2,0,0,0]; u.cols[0]=[C(2,0)]; X.move(u,T(0,0),{k:'f',i:0}); eq(u.moves,1,'an unsafe foundation move counts 1');
  let same=true, counts=true; for(let n=1;n<=(QUICK?20:80);n++){ const g=X.newGame(n), r=X.rngFor('u'+n), snaps=[]; for(let k=0;k<40;k++){ const lm=X.legalMoves(g); if(!lm.length) break; snaps.push(X.snap(g)); const a=lm[Math.floor(r()*lm.length)]; X.move(g,a.from,a.to); X.safeAll(g); if(all52(g).length!==52) same=false; if(g.won){ break; } }
    while(!g.won&&snaps.length){ const b=g.moves; X.undo(g); if(g.moves!==b+1) counts=false; if(X.snap(g)!==snaps.pop()) same=false; } }
  ok(same,'undo restores every position exactly'); ok(counts,'each undo counts 1');
  const l=X.newGame(5,{undo:2}); for(let i=0;i<3;i++) X.move(l,X.topSrc(l,i),{k:'c',i}); ok(X.undo(l)&&X.undo(l)&&!X.undo(l),'undo limit'); const z=X.newGame(5,{undo:0}); X.move(z,X.topSrc(z,0),{k:'c',i:0}); ok(!X.undo(z),'undo off'); }

sec('tap order and auto-complete');
{ const st=blank(); st.f=[5,0,0,0]; st.cols=[[C(3,1),C(5,0)],[C(6,1)],[],[C(6,2)],[C(12,0)],[C(12,1)],[C(12,2)],[C(12,3)]];
  eq(X.tapTargets(st,T(0,1)),[{k:'f',i:0},T(1),T(3),T(2),{k:'c',i:0}].map(t=>t.k==='t'?{k:'t',i:t.i}:t),'foundation, columns, empty column, free cell'); ok(!X.tapTargets(st,T(4,0)).some(t=>t.k==='t'),'a whole column doesn\'t hop to an empty one');
  let n=0, bad=0; for(let d=1;d<=(QUICK?40:200);d++){ const r=X.winCheck(X.newGame(d),30000); if(r.result!=='yes') continue; const g=X.newGame(d); let seen=false; for(const a of r.solution){ if(X.canAutoComplete(g)&&!seen){ seen=true; const h=X.cloneSt(g), mv=h.moves; while(X.autoStep(h)); if(!h.won||h.moves!==mv) bad++; n++; } X.playActions(g,[a]); }
    if(!g.won&&!seen){ if(!X.canAutoComplete(g)) bad++; const mv=g.moves; while(X.autoStep(g)); if(!g.won||g.moves!==mv) bad++; n++; } }
  ok(n>30,'auto-complete reached ('+n+')'); eq(bad,0,'whenever it appears it finishes the game, for 0 moves'); ok(!X.canAutoComplete(X.newGame(1)),'not at the start'); }

sec('bank');
const SOLS=JSON.parse(zlib.gunzipSync(fs.readFileSync(path.join(__dirname,'bank_solutions.json.gz')))), BL=X.bankList();
{ eq([1,2,3,4].map(k=>BL.filter(e=>e.need===k).length),[500,500,500,250],'500 deals each needing 1, 2 and 3 cells, 250 needing 4'); eq(new Set(BL.map(e=>e.n)).size,BL.length,'no repeats');
  for(const e of BL) for(let c=e.need;c<=4;c++){ const st=X.newGame(e.n,{cells:c}); let good=true; try{ X.playActions(st,SOLS[e.n+'|'+c]); }catch(x){ good=false; } ok(good&&(st.won||X.canAutoComplete(st))&&e.par[c]===X.parFrom(st.moves),`deal ${e.n} with ${c} cells: the stored line wins, and par matches it`); }
  for(const need of [2,3,4]){ const L=BL.filter(e=>e.need===need), step=Math.floor(L.length/(QUICK?3:15)); for(let i=0;i<L.length;i+=step) eq(X.winCheck(X.newGame(L[i].n,{cells:need-1}),400000).result,'no',`deal ${L[i].n}: impossible with ${need-1}`); }
  const kb=fs.statSync(path.join(SRC,'bank.js')).size/1024; ok(kb<40,`bank.js ${kb.toFixed(1)} KB`);
  eq(X.winCheck(X.newGame(11982),1e6).result,'no','deal 11982 can\'t be won');
  eq([[4,1],[4,2],[4,3],[4,4],[3,1],[3,3],[1,1]].map(([c,n])=>X.gradeFor(c,n)),['easy','medium','hard','expert','medium','expert','expert'],'difficulty = cells to spare');
  eq([4,3,2,1].map(c=>X.gradesWith(c).length),[4,3,2,1],'difficulties on offer'); for(const c of [4,3,2,1]) for(const g of X.gradesWith(c)) ok(X.classicPool({cells:c,grade:g}).length>=250,`${c} cells ${g}: a pool to play`); }

sec('hints, warning and slices');
{ let bad=0, n=0, worst=[]; for(let d=1;d<=(QUICK?10:40);d++){ const e=BL[(d*41)%BL.length], c=e.need, st=X.newGame(e.n,{cells:c}); for(let k=0;k<8;k++){ const J=X.makeWinCheck(st,200000); while(!J.result){ const t=performance.now(); J.step(15); worst.push(performance.now()-t); } if(J.result!=='yes'||X.canAutoComplete(st)) break; n++; X.playActions(st,[J.solution[0]]); if(X.winCheck(st,200000).result==='no') bad++; } }
  ok(n>30,'hints found ('+n+')'); eq(bad,0,'a hinted move never loses the game'); worst.sort((a,b)=>a-b); ok(worst[Math.floor(worst.length*.99)]<8,`slices under 8 ms (99% under ${worst[Math.floor(worst.length*.99)].toFixed(1)} ms)`);
  const q=X.makeWinCheck(X.newGame(11982),50); while(!q.result) q.step(1e5); eq(q.result,'unknown','a search that runs out stays quiet'); }

sec('typed deals');
{ eq(['1','1,000,000','1000001','0','abc','','#617',' 42 ','1.5'].map(X.parseDeal),[1,1000000,null,null,null,null,617,42,null],'range and format');
  const run=(n,c)=>{ const J=X.makeDealJob(n,c); while(!J.result) J.step(1e5); return J.result; };
  eq(run(11982,4),{status:'no',deal:null},'11982 is refused'); const e=BL.find(e=>e.need===2), r=run(e.n,4); eq([r.status,r.deal.grade,r.deal.par],['yes','medium',e.par[4]],'a bank deal uses the bank');
  const out=[987654,777777,500001].map(n=>run(n,4)); ok(out.every(o=>o.status==='yes'&&o.deal.par>20&&o.deal.parTime>0),'deals outside the bank get a par ('+out.map(o=>o.deal&&o.deal.grade+' '+o.deal.par).join(', ')+')');
  const S=X.defSave(false), d=Object.assign({},r.deal,{casual:true}); eq(X.recordClassic(S,d,true,10,1000,false),[],'no records'); eq([S.rec.total,S.rec.wins,S.rec.games,Object.keys(S.rec.tops).length],[1,0,0,0],'only the win total'); eq(X.classicXP(Object.assign({},d,{grade:'expert'}),false),10,'Easy XP');
  const un=X.defSave(false); X.recordClassic(un,{unscored:true,casual:true},true,1,1,false); eq(un.rec.total,0,'an unscored deal counts for nothing'); eq(X.checkAch(un,{mode:'classic',won:true,deal:{unscored:true}}),[],'and earns nothing'); }

sec('daily');
{ for(let i=0;i<120;i++){ const d=new Date(Date.UTC(2026,11,21)+i*864e5).toISOString().slice(0,10), a=X.dailyDeal(d), w=X.DAILY_TABLE[X.weekdayOf(d)]; eq(a.n,X.dailyDeal(d).n,`${d}: same deal`); ok(a.cells===w.cells&&w.grades.includes(a.grade),`${d}: weekday table`); }
  const fp=d=>{ const x=X.dailyDeal(d); return [x.n,x.cells,x.grade,x.par].join('|'); }; console.log('    fingerprints:',fp('2026-12-23'),fp('2027-01-01')); eq(fp('2026-12-23'),PIN[0],'pinned 2026-12-23'); eq(fp('2027-01-01'),PIN[1],'pinned 2027-01-01');
  const S=X.defSave(false), today='2026-12-23', dd=X.dailyDeal(today), r=X.dailyResult(S,today,true,dd.par,dd.parTime*1000,false,today); eq([r.stars,r.xp],[[1,1,1],40],'stars, and double XP on the day'); ok(X.dailyResult(S,today,true,1,1,false,today)===null,'one scored attempt');
  eq(X.dailyResult(X.defSave(false),'2026-12-22',true,999,1e7,false,today).xp,20,'20 XP afterwards'); const line=X.shareLine(today,61,468000,[1,1,1],false,true); eq(line,'FreeCell Daily · Wed 23 Dec · 61 moves · 7:48 · ★★★','share line'); ok(!line.includes(String(dd.n)),'no deal number'); ok(/hinted$/.test(X.shareLine(today,61,1,[1,0,0],true,true)),'a hinted Daily is marked');
  const W=X.defSave(false); for(let i=0;i<7;i++){ const d=new Date(Date.UTC(2026,11,21+i)).toISOString().slice(0,10); X.dailyResult(W,d,true,1,1000,false,d); } eq(W.dstreak.cur,7,'streak'); const got=X.checkAch(W,{mode:'daily'}); ok(['dweek','dstreak','dstar'].every(a=>got.includes(a)),'Daily achievements'); }

sec('campaign');
{ const LS=JSON.parse(fs.readFileSync(path.join(__dirname,'level_solutions.json'))); eq(X.LEVELS.length,45,'45 levels'); eq(new Set(X.LEVELS.map(L=>L.deal)).size,45,'45 different deals');
  for(const L of X.LEVELS){ const st=X.levelGame(L); eq([st.moves,st.hist.length,st.cells.length],[0,0,L.cells],`${L.id}: starts fresh`); let good=true; try{ X.playActions(st,LS[L.id]); }catch(e){ good=false; }
    ok(good&&(st.won||X.canAutoComplete(st))&&st.moves<=L.par&&(!L.moveLimit||st.moves<L.moveLimit),`${L.id}: won within par and its own rules`); eq(L.grade,X.gradeFor(L.cells,L.need),`${L.id}: difficulty`); eq(L.parTime,X.parTimeOf(L.grade,L.cells,L.par),`${L.id}: par time`); ok(L.parTime>=6*L.par,`${L.id}: time for a person`); }
  const G='easy medium hard expert'.split(' '), plan=['4e4e4e3m4e4m4e3m4m4m4m3m4m4m4h','4m4m4h3h4h3m4m3h4h4h3h2h4h4m3x','4h4h3h2h4x3h4h2x3x4x4x1x3x4h2x']; // e m h x
  plan.forEach((p,c)=>eq(X.LEVELS.filter(L=>L.camp===c).map(L=>L.cells+{easy:'e',medium:'m',hard:'h',expert:'x'}[L.grade]).join(''),p,`campaign ${c+1} follows the level plan`));
  for(const L of X.LEVELS.filter(L=>L.type==='puzzle')){ const st=X.levelGame(L), lm=X.legalMoves(st); let w=0; for(const m of lm){ const g=X.cloneSt(st); X.move(g,m.from,m.to); if(X.winCheck(g,200000).result!=='no') w++; } ok(lm.length>=8&&w>=1&&w<=(L.camp===2?2:3),`${L.id}: ${w} of ${lm.length} moves win`); }
  eq(X.LEVELS.filter(L=>L.type==='puzzle').map(L=>L.n),[10,10,10],'puzzles at 10'); eq(X.LEVELS.filter(L=>L.type==='twist').map(L=>L.n),[7,14,7,14,7,14],'twists at 7 and 14');
  const S=X.defSave(false), A=X.LEVELS[0]; ok(X.unlocked(S,A)&&!X.unlocked(S,X.LEVELS[1]),'only level 1 open'); let r=X.campaignResult(S,A,true,999,1,1); eq([r.earned,r.xp],[[0,1,0],6],'time star only'); r=X.campaignResult(S,A,true,1,1e9,0); eq([X.campStars(S,A.id),r.fresh],[3,[0,2]],'stars build up'); ok(X.unlocked(S,X.LEVELS[1]),'the next level opens'); eq(X.campaignResult(S,A,false,1,1,0).earned,[0,0,0],'a loss earns none');
  for(const L of X.LEVELS.filter(L=>L.camp===0)) X.campaignResult(S,L,true,1,1,0); ok(X.campOpen(S,1)&&!X.campOpen(S,2),'level 15 opens the next campaign'); ok(X.checkAch(S,{mode:'campaign'}).includes('perf1'),'campaign achievements'); }

sec('core');
{ const S=X.loadSave(JSON.stringify({v:1,xp:120,rec:{total:4}}),false); eq([S.xp,S.rec.total,S.rec.best,S.prefs.auto],[120,4,0,true],'an old save is filled in');
  const g=X.newGame(7); X.move(g,X.topSrc(g,0),{k:'c',i:1}); S.run={mode:'classic',st:g}; eq(X.loadSave(JSON.stringify(S),false).run.st,g,'a game in progress restores exactly');
  for(let l=2;l<=10;l++) ok(X.rewardsAt(l).length>0,`level ${l} has a reward`); const a=X.defSave(false); eq([X.addXP(a,160).after,a.hints],[3,7],'levels, +1 hint each'); a.hints=1; X.refreshHints(a,'x'); eq(a.hints,5,'refill to 5'); a.hints=99; X.addXP(a,5000); eq(a.hints,99,'capped at 99');
  eq([X.classicXP({grade:'hard',cells:4}),X.classicXP({grade:'expert',cells:1}),X.classicXP({grade:'easy',cells:4},true)],[22,45,5],'Classic XP'); eq([X.parTimeOf('easy',4,63),X.parTimeOf('expert',1,72)],[445,1045],'par times');
  const R=X.defSave(false), d={n:1,cells:4,grade:'medium',par:60}; for(let i=0;i<10;i++){ X.recordClassic(R,d,true,50,170000,false); X.checkAch(R,{mode:'classic',won:true,deal:d,moves:50,time:170000,hints:0,undos:0,full:false}); } ok(['c1','c10','s3','s5','s10','par','quick','light','noundo','spare'].every(k=>R.ach[k])&&!R.ach.cells3&&!R.ach.expert,'clears and skill achievements');
  X.recordClassic(R,d,false,1,1,false); eq([R.rec.cur,R.rec.best,R.rec.games],[0,10,11],'a loss ends the streak'); X.recordClassic(R,d,true,1,1,true); eq(R.rec.tops['4|medium'],{t:170000,m:50},'assisted wins set no records');
  const one=X.defSave(false); X.recordClassic(one,d,true,1,1,false); eq(X.checkAch(one,{mode:'classic',won:true,deal:{cells:1,grade:'expert',par:1},moves:9,time:9e5,hints:0,undos:0,full:true}).filter(k=>/cells|expert|clean|spare/.test(k)),['expert','cells3','cells2','cells1','clean'],'cell achievements');
  for(const k in X.COS){ ok(X.owned(X.defSave(false),X.COS[k][0]),`${k}: default owned`); ok(X.COS_KINDS.some(x=>x[0]===k)&&X.defSave().look[k]===X.COS[k][0].id,`${k}: listed`); for(const it of X.COS[k]) if(it.req) ok(X.ACH.some(a=>a.id===it.req&&a.reward),`${it.name}: a real achievement`); } eq(X.starUnlocks().map(u=>u.stars),[30,75,135],'star unlocks');
  const code=X.backupPlain(S); ok(code.startsWith('FREECELL1.')); eq(X.parseBackup('hi '+code).xp,120,'backup round trip'); ok(X.parseBackup('nope')===null,'bad code refused');
  const P=X.defSave(false), setup={cells:4,grade:'expert'}, pool=X.classicPool(setup), seen=new Set(), rnd=X.rngFor('t'); for(let i=0;i<pool.length;i++) seen.add(X.pickClassic(P,setup,rnd).n); eq(seen.size,pool.length,'no repeats until the pool is used up'); ok(X.pickClassic(P,setup,rnd),'then it refills'); }

sec('arcade contract');
{ const mem={'arcade.v1':JSON.stringify({set:{appearance:'dark',motion:false,cb:true,lefty:true,lang:'de'},name:'Al'})}, store={get:k=>mem[k]==null?null:mem[k]}, S=X.defSave(false), P=X.applyShared(S,X.readArcade(store)); eq([P.appearance,P.motion,P.cb,P.lefty,P.lang,P.name,S.appearance],['dark',false,true,true,'de','Al','system'],'shared settings, in memory only');
  const sm=X.summary(S); for(const k of ['v','game','ver','level','maxLevel','xp','xpLevel','xpNext','ach','hi','last']) ok(k in sm,`summary has ${k}`); eq([sm.game,sm.maxLevel,sm.hi.map(h=>h[0])],['freecell',10,['Wins','Campaign stars','Daily streak']],'summary');
  const app=fs.readFileSync(path.join(SRC,'app.html'),'utf8'), all=app+['engine.js','solver.js','core.js','levels.js'].map(f=>fs.readFileSync(path.join(SRC,f),'utf8')).join('\n');
  ok(app.includes("ARCADE_HOME='../index.html'")&&app.includes("ARCADE_PREFS='../index.html#prefs'"),'ARCADE_HOME and ARCADE_PREFS'); ok(/function leaveTo\(url\)\{[^}]*location\.replace\(url\)/.test(app)&&!/location\.href\s*=|location\.assign/.test(app),'leaves with location.replace');
  ok(app.includes("location.hash==='#game-settings'")&&app.includes('history.replaceState'),'#game-settings'); ok(app.includes('id="arcadeBtn"')&&app.includes('id="settingsBtn"')&&app.includes('/* Text fit'),'buttons and the text fit block'); ok(!/serviceWorker/.test(all)&&!/https?:\/\/(?!www\.w3\.org)/.test(all),'no service worker, no outside requests');
  const keys=[...all.matchAll(/(?:store\.set|localStorage\.setItem)\(([^,]+),/g)].map(m=>m[1].trim()); ok(keys.every(k=>['KEY','SUMKEY','k'].includes(k)),'only freecell keys are written'); eq([X.KEY,X.SUMKEY],['freecell.v1','arcade.summary.freecell'],'storage keys'); }

const r=res(); console.log(`\n${r.fail?'FAILED':'ok'}: ${r.pass} passed, ${r.fail} failed · ${((Date.now()-t0)/1000).toFixed(1)} s`); process.exit(r.fail?1:0);
