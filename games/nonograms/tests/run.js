// node tests/run.js   (QUICK=1 for a short run)
// Rules, line solver, pictures, patterns, grades, par times, hints, modes, core and the Arcade contract. Node only.
const fs=require('fs'), path=require('path');
const {load,ok,eq,res}=require('./lib.js');
const X=load(), QUICK=!!process.env.QUICK, t0=Date.now();
const ROOT=path.join(__dirname,'..'), SRC=path.join(ROOT,'src');
const sec=n=>console.log(`· ${n}`);
// the Daily for two dates, pinned by fingerprint; they change only if the picture reserve is rebuilt
const PIN={'2026-12-22':'10x10|normal|cactus-10x10','2027-06-06':'20x20|expert|beach-with-umbrella-20x20'};
const {EMPTY,FILL,CROSS,WRONG,AUTO}=X;
const mk=rows=>({id:'t',C:rows[0].length,R:rows.length,sol:rows.join('').replace(/#/g,'1').replace(/\./g,'0')});
const mask=s=>[...s].reduce((m,ch,i)=>ch==='#'?m|1<<i:m,0), crosses=s=>[...s].reduce((m,ch,i)=>ch==='x'?m|1<<i:m,0);
const show=(d,n)=>d&&Array.from({length:n},(_,i)=>d.F>>i&1?'#':d.X>>i&1?'x':'.').join('');

// ===================== rules =====================
sec('clues, strokes, auto-cross, undo, mistakes');
{ const P=mk(['##.##','.....','#.#.#','#####','.#...']);
  const cl=X.cluesOf(P.sol,5,5); eq(cl.rows,[[2,2],[0],[1,1,1],[5],[1]],'row clues, with 0 for an empty line'); eq(cl.cols,[[1,2],[1,2],[2],[1,1],[1,2]],'column clues');
  const st=X.newGame(P); ok([5,6,7,8,9].every(c=>st.cells[c]===AUTO),'an empty line starts crossed'); 
  const raw=X.newGame(P,{autoX:false}); ok(raw.cells.every(v=>v===EMPTY),'auto-cross off: nothing is crossed for you');
  eq(X.strokeCells(st,15,18,'row'),[15,16,17,18],'a drag covers the row'); eq(X.strokeCells(st,18,15,'row'),[18,17,16,15],'backwards too'); eq(X.strokeCells(st,15,3,'col'),[15,10,5,0],'locked to its column'); eq(X.strokeCells(st,15,8,'row'),[15,16,17,18],'leaving the row stays on the row');
  eq(X.planStroke(st,0,'fill',false),{op:'fill'},'tap an empty cell: fill'); eq(X.planStroke(st,0,'cross',false),{op:'cross'},'Cross tool: cross');
  let r=X.stroke(st,[0,1],'fill'); ok(r.cells.length===2&&st.cells[0]===FILL&&st.mistakes===0,'fill two cells'); ok(!X.lineDone(st,0)&&st.cells[2]!==AUTO,'an unfinished line gets no crosses');
  r=X.stroke(st,[3,4],'fill'); ok(r.lines.includes(0)&&st.cells[2]===AUTO,'finishing a line crosses the rest of it'); eq(X.cluesDone(st,0),[true,true],'its clue numbers are finished');
  eq(X.planStroke(st,0,'fill',true),{op:'clear'},'drag from a filled cell: clear'); eq(X.planStroke(st,2,'fill',false),null,'an auto-cross is not a tap target');
  X.stroke(st,[4],'clear'); ok(st.cells[4]===EMPTY&&st.cells[2]!==AUTO,'clearing a cell takes the auto-crosses back');
  X.stroke(st,[2],'cross'); eq(st.cells[2],CROSS,'cross'); eq(X.planStroke(st,2,'fill',false),{op:'uncross'},'tap a cross: clear it'); X.stroke(st,[0,1,2,3,4],'fill'); eq(st.cells[2],CROSS,'a fill never erases a cross');
  // a grey clue number only when its run is closed off
  const g=X.newGame(P,{autoX:false}); X.stroke(g,[0,1],'fill'); eq(X.cluesDone(g,0),[false,false],'a run with an open end is not greyed'); X.stroke(g,[2],'cross'); eq(X.cluesDone(g,0),[true,false],'closed off by a cross: greyed');
  // mistakes
  const m=X.newGame(P); r=X.stroke(m,[10,11,12],'fill'); ok(r.wrong===11&&m.cells[11]===WRONG&&m.mistakes===1&&m.cells[12]===EMPTY,'a drag stops at its first wrong cell: one mistake'); eq(X.planStroke(m,11,'fill',false),null,'a marked mistake is locked');
  X.undo(m); ok(m.mistakes===1&&m.cells[11]===WRONG&&m.cells[10]===EMPTY,'undo is free; the mistake stays counted and marked');
  const off=X.newGame(P,{check:false}); r=X.stroke(off,[11],'fill'); ok(r.wrong<0&&off.mistakes===0&&off.cells[11]===FILL,'mistake check off: nothing is shown or counted'); eq(X.turnCheckOn(off),1,'switching it on marks the wrong fill'); ok(off.mistakes===1&&off.cells[11]===WRONG,'and counts it');
  const lim=X.newGame(P,{limit:3,autoX:false}); for(const [k,c] of [5,6,7,8].entries()){ X.stroke(lim,[c],'fill'); eq(lim.lost,k===3,`limit 3: after mistake ${k+1}`); }
  const w=X.newGame(P); for(let c=0;c<25;c++) if(P.sol[c]==='1') X.stroke(w,[c],'fill'); ok(w.won,'every filled cell in place wins, crosses or not');
  // undo restores exactly, and auto-crosses/greyed clues only ever act on finished lines, over random play
  const rng=X.rngFor('undo'); let same=true, onlyDone=true; const pics=X.PICS.filter(p=>p.C*p.R<=150);
  for(let k=0;k<(QUICK?20:80);k++){ const p=pics[k*3%pics.length], s=X.newGame(p,{check:k%2===0}), snaps=[JSON.stringify(s.cells)]; let clean=true;
    for(let q=0;q<50;q++){ const a=Math.floor(rng()*p.C*p.R), b=Math.floor(rng()*p.C*p.R), axis=rng()<.5?'row':'col', op=['fill','fill','cross','clear','uncross'][Math.floor(rng()*5)];
      const u=X.stroke(s,X.strokeCells(s,a,b,axis),op); if(s.won||s.lost) break; if(u&&u.wrong>=0) clean=false; if(u&&s.hist.length===snaps.length) snaps.push(JSON.stringify(s.cells));
      for(let c=0;c<s.cells.length;c++) if(s.cells[c]===AUTO&&!X.lineDone(s,(c/p.C)|0)&&!X.lineDone(s,p.R+c%p.C)) onlyDone=false; }
    if(!clean||s.won) continue; for(let i=snaps.length-2;i>=0;i--){ X.undo(s); if(JSON.stringify(s.cells)!==snaps[i]) same=false; } }
  ok(same,'undo restores every earlier state exactly'); ok(onlyDone,'auto-crosses appear only on finished lines'); }

// ===================== solver =====================
sec('line deductions');
{ const at=(lv,clue,s)=>show(X.LINE[lv](clue,s.length,mask(s),crosses(s)),s.length);
  eq(at(1,[7],'..........'),'...####...','7 in 10: the middle 4'); eq(at(1,[0],'.....'),'xxxxx','0: all empty'); eq(at(1,[2,2],'.....'),'##x##','2 2 in 5: complete'); eq(at(1,[2],'.##..'),'x..xx','every run placed: the rest is empty');
  eq(at(1,[3],'xx.....'),'....#..','crosses at the end shrink the room'); eq(at(1,[1],'.....'),'.....','1 in 5: nothing yet'); eq(at(2,[4],'.#........'),'..##.xxxxx','edge forcing');
  eq(at(3,[1,2],'..#.......')[1],'x','comparing: clue 1 2 with one filled cell, the cell before it is empty'); eq(at(2,[1,2],'..#.......')[1],'.','and edges alone cannot see that');
  eq(X.LINE[3]([3],3,0,2),null,'an impossible line is reported');
  // every deduction against brute force
  const rng=X.rngFor('lines'); let bad=0, weak=0; const N=QUICK?1000:6000;
  for(let k=0;k<N;k++){ const n=3+Math.floor(rng()*9), sol=Math.floor(rng()*(1<<n)), clue=X.clueOf(sol,n), know=Math.floor(rng()*(1<<n))&Math.floor(rng()*(1<<n)), F=sol&know, E=~sol&know; let a=(1<<n)-1, o=0;
    for(let m=0;m<1<<n;m++) if((m&F)===F&&!(m&E)&&X.sameClue(X.clueOf(m,n),clue)){ a&=m; o|=m; } const tf=a&~F, tx=((1<<n)-1)&~o&~E;
    for(let lv=1;lv<=3;lv++){ const d=X.LINE[lv](clue,n,F,E); if(!d||(d.F&~tf)||(d.X&~tx)) bad++; if(lv===3&&d&&(d.F!==tf||d.X!==tx)) weak++; } }
  eq(bad,0,`${N} random lines: no deduction is ever wrong`); eq(weak,0,'comparing finds everything a line can give'); }

// ===================== pictures =====================
sec('pictures: solvable line by line, graded, unique');
{ let unsolved=[], grade=[], par=[], colour=[]; const grids=new Map(), ids=new Set(), dup=[], sizes={}, pars={};
  for(const p of X.PICS){ const cl=X.cluesOf(p.sol,p.R,p.C), s=X.solveLines(cl,p.R,p.C); if(p.sol.length!==p.C*p.R||!s.solved) unsolved.push(p.id); else for(let c=0;c<p.sol.length;c++) if((s.F[(c/p.C)|0]>>(c%p.C)&1)!==+p.sol[c]) { unsolved.push(p.id+' other'); break; }
    if(X.gradeOf(s.n,p.R,p.C)!==p.grade) grade.push(p.id); if(X.parSeconds(s.steps,cl,p.R,p.C)!==p.par) par.push(p.id);
    if([...p.sol].some((v,i)=>v==='1'&&p.cols[i]==='0')||[...p.cols].some(v=>+v>p.pal.length)) colour.push(p.id);
    if(ids.has(p.id)||grids.has(p.sol)) dup.push(p.id); ids.add(p.id); grids.set(p.sol,p.id); const k=X.sizeKey(p.C,p.R); sizes[k]=(sizes[k]||0)+1; (pars[k+' '+p.grade]=pars[k+' '+p.grade]||[]).push(p.par); }
  eq(unsolved,[],`all ${X.PICS.length} pictures are solved by lines alone, so each has one solution`); eq(grade,[],'grades repeat exactly'); eq(par,[],'par times repeat exactly'); eq(colour,[],'every filled cell has a colour from its palette'); eq(dup,[],'no two pictures are the same');
  ok(X.PICS.length>=200,`${X.PICS.length} pictures`); ok(X.PICS.every(p=>p.src&&/Fluent|Arcade|Sweep/i.test(p.src)),'every picture records its source'); console.log('  sizes: '+Object.entries(sizes).map(e=>e.join(' ')).join(', '));
  const med=a=>a.slice().sort((x,y)=>x-y)[a.length>>1]; console.log('  par medians (min): '+Object.keys(pars).sort().map(k=>`${k} ${med(pars[k])/60}`).join(', '));
  ok(X.PICS.every(p=>p.par>=30&&p.par%X.PAR.round===0),'par times are whole half-minutes'); for(const k of Object.keys(sizes).filter(k=>k!=='5x5')){ const v=X.GRADES.filter(g=>(pars[k+' '+g]||[]).length>=4).map(g=>med(pars[k+' '+g])); ok(v.every((x,i)=>!i||x>v[i-1]),`${k}: par rises with difficulty (${v.map(x=>x/60).join(', ')} min)`); }
  // published ranges for people: 10×10 5–15 min, 15×15 15–45, 20×20 30–60; the median for each size must not fall under a quarter of the slow end
  for(const [k,g,lo,hi] of [['10x10','hard',5,15],['15x15','hard',15,45],['20x20','expert',30,60]]){ const v=med(pars[k+' '+g])/60; ok(v>=lo&&v<=hi,`${k} ${g}: median par ${v} min is inside the range people report (${lo}–${hi})`); }
  // nobody needs machine speed: at least 2.5 s for every step the solver takes
  let fast=0; for(const p of X.PICS){ const s=X.solveLines(X.cluesOf(p.sol,p.R,p.C),p.R,p.C); if(p.par<2.5*s.steps.length) fast++; } eq(fast,0,'every par leaves time to think about each step');
  // the picture fixer stays within its limit
  const {fixPicture}=require('../tools/lib.js'); const rows=['#.#.#.#.#.','.#.#.#.#.#','##########','#........#','#.######.#','#.#....#.#','#.######.#','#........#','##########','..........']; const sol=rows.join('').replace(/#/g,'1').replace(/\./g,'0'), f=fixPicture(sol,10,10);
  if(f){ const s=typeof f==='string'?f:Array.isArray(f.sol)?f.sol.join(''):f.sol; ok(X.solveLines(X.cluesOf(s,10,10),10,10).solved,'the picture fixer returns a solvable grid'); ok([...s].filter((v,i)=>v!==sol[i]).length<=4,'and changes at most 4% of the cells'); } }

// ===================== patterns =====================
sec('generated patterns');
{ let bad=0, sym=0, n=0, worst=0; const miss=[];
  for(const [C,R] of X.SIZES) for(const g of X.gradesFor(X.sizeKey(C,R))) for(let k=0;k<(QUICK?2:6);k++){ const a=Date.now(), m=X.genMotif('T'+k,C,R,g,4000); worst=Math.max(worst,Date.now()-a); if(!m){ miss.push(`${C}x${R} ${g}`); continue; } n++;
    const s=X.solveLines(X.cluesOf(m.sol,R,C),R,C); if(!s.solved||X.gradeOf(s.n,R,C)!==g) bad++; const at=(r,c)=>m.sol[r*C+c]; let y=true; for(let r=0;r<R;r++) for(let c=0;c<C;c++) if(at(r,c)!==(m.kind==='emblem'||m.kind==='tile'?at(r,C-1-c):at(c,R-1-r))) y=false; if(!y) sym++;
    eq(X.patternOf(m.id).sol,m.sol,`${m.id} redraws from its recipe`); }
  eq(miss,[],'every size × difficulty can make patterns'); eq(bad,0,`${n} patterns solve by lines at the asked grade`); eq(sym,0,'every pattern is symmetric'); ok(worst<1500,`slowest pattern ${worst} ms`); }

// ===================== hints =====================
sec('hints');
{ let wrong=0, stuck=0, n=0; const kinds={}; const L=X.PICS.filter((p,i)=>i%(QUICK?20:4)===0);
  for(const [j,p] of L.entries()){ const st=X.newGame(p,{autoX:j%2===0}); let k=0; for(;k<900&&!st.won;k++){ const h=X.hintStep(st); if(!h){ stuck++; break; } n++; kinds[h.t]=(kinds[h.t]||0)+1; if(h.fill.some(c=>p.sol[c]!=='1')||h.cross.some(c=>p.sol[c]!=='0')||!(h.fill.length+h.cross.length)) wrong++; X.applyHint(st,h); } if(!st.won) stuck++; }
  eq(wrong,0,`${n} hints, every hinted cell is right`); eq(stuck,0,`hints alone solve ${L.length} pictures`); ok(['zero','done','fit','run','runs','edge','gaps','compare'].every(t=>kinds[t]>0),'every kind of hint occurs '+JSON.stringify(kinds));
  const p=L[5], st=X.newGame(p,{check:false}), c=[...p.sol].findIndex((v,i)=>v==='0'&&st.cells[i]===EMPTY); X.stroke(st,[c],'fill'); const h=X.hintStep(st); ok(h.t==='wrong'&&h.cells[0]===c,'a mistake is pointed out first'); X.applyHint(st,h); ok(st.cells[c]!==FILL,'and cleared');
  const m=JSON.stringify(X.hintStep(st)); eq(m,JSON.stringify(X.hintStep(st)),'the same grid gives the same hint'); }

// ===================== modes =====================
sec('Daily');
{ const d0=X.dayNum('2026-12-21'), day=k=>new Date((d0+k)*864e5).toISOString().slice(0,10); let same=true, table=true, solv=true; const seen={};
  const Y=load(); for(let k=0;k<(QUICK?30:120);k++){ const d=day(k), a=X.dailyPuzzle(d), b=Y.dailyPuzzle(d), w=X.DAILY_TABLE[X.weekdayOf(d)]; if(a.sol!==b.sol) same=false; if(X.sizeKey(a.C,a.R)!==w.size||a.grade!==w.grade) table=false; if(!X.solveLines(X.cluesOf(a.sol,a.R,a.C),a.R,a.C).solved) solv=false; if(k<28){ if(seen[a.id]) same=false; seen[a.id]=1; } }
  ok(same,'the same date gives the same puzzle, and the first four weeks have no repeats'); ok(table,'size and difficulty follow the weekday table'); ok(solv,'every Daily is solvable');
  eq(X.dailyFingerprint('2026-12-22'),PIN['2026-12-22'],'pinned Daily, 22 December 2026'); eq(X.dailyFingerprint('2027-06-06'),PIN['2027-06-06'],'pinned Daily, 6 June 2027'); eq([1,2,3,4,5,6,0].map(i=>X.DAILY_TABLE[i].size),['10x10','10x10','10x15','15x15','15x15','15x20','20x20'],'Monday small to Sunday 20×20');
  const S=X.defSave(), cl=X.SIZES.flatMap(([C,R])=>X.gradesFor(X.sizeKey(C,R)).flatMap(g=>X.classicPool(X.sizeKey(C,R),g))); ok(cl.every(p=>p.role==='l'),'Classic never uses the Daily reserve or the campaign pictures');
  const D='2026-12-22'; const r=X.dailyResult(S,D,true,1000,0,false,D); eq([r.xp,S.daily.stars,S.dstreak.cur],[40,3,1],'a win on its own day: 40 XP and 3 stars'); eq(X.dailyResult(S,D,true,1,0,false,D),null,'only one scored attempt'); const r2=X.dailyResult(S,'2026-12-23',true,9e9,1,true,'2026-12-24'); eq([r2.xp,S.daily.stars,S.dstreak.cur],[20,1,2],'finished the day after: 20 XP');
  const line=X.shareLine(D,372000,[1,1,1],false,true); eq(line,'Nonograms Daily · Tue 22 Dec · 10×10 · 6:12 · ★★★','share line'); ok(!line.toLowerCase().includes(X.dailyPuzzle(D).name.toLowerCase()),'which never names the picture'); eq(X.streakNow(S,'2026-12-26'),0,'a missed day ends the streak'); }
sec('campaign');
{ eq(X.LEVELS.length,45,'45 levels'); eq([0,1,2].map(c=>X.LEVELS.filter(L=>L.camp===c).length),[15,15,15],'three campaigns of 15'); eq(X.CAMPS.map(c=>c.name),['Sketch','Canvas','Mural'],'Sketch, Canvas, Mural');
  ok(X.LEVELS.every(L=>L.pic&&L.par>0),'every level has its picture and a par'); eq(new Set(X.LEVELS.map(L=>L.key)).size,45,'no picture is used twice'); const stops=[], noload=[];
  for(const L of X.LEVELS){ const p=X.levelPuzzle(L), st=X.newGame(p,X.levelCfg(L)), start=L.start?[...L.start].map(Number):null; const s=X.solveLines(X.cluesOf(p.sol,p.R,p.C),p.R,p.C,start); if(!s.solved||st.won) noload.push(L.id);
    if(start&&start.some((v,i)=>v&&(v===1)!==(p.sol[i]==='1'))) noload.push(L.id+' start');
    if(L.type==='tech'){ const need={overlap:1,edge:2,compare:3}[L.tech], lower=X.solveLines(X.cluesOf(p.sol,p.R,p.C),p.R,p.C,start,need-1||1); if(need>1&&(lower.solved||lower.steps.length)) stops.push(L.id); if(s.steps[0][0]!==need) stops.push(L.id+' first'); } }
  eq(noload,[],'every level loads and can be solved'); eq(stops,[],'each technique puzzle starts exactly where its technique is needed'); eq(X.LEVELS.filter(L=>L.type==='tech').length,3,'three technique puzzles');
  const tw=t=>X.newGame(X.levelPuzzle(X.LEVELS.find(L=>L.twist===t)),X.levelCfg(X.LEVELS.find(L=>L.twist===t))).cfg; ok(tw('noauto').autoX===false&&tw('nogrey').grey===false&&tw('limit').limit===3&&tw('nocheck').check===false,'twists apply');
  const S=X.defSave(), at=(c,n)=>X.LEVELS.find(L=>L.camp===c&&L.n===n), A=at(0,1); ok(X.unlocked(S,A)&&!X.unlocked(S,at(0,2)),'only level 1 is open at first'); let r=X.campaignResult(S,A,false,1,false); eq([r.stars,r.xp],[0,0],'no clear, no stars'); r=X.campaignResult(S,A,true,9e9,true); eq(r.stars,1,'clear: 1 star'); ok(X.unlocked(S,at(0,2)),'which opens level 2'); r=X.campaignResult(S,A,true,1,true); eq([r.stars,r.fresh],[2,[1]],'par star on a later try'); r=X.campaignResult(S,A,true,9e9,false); eq(r.stars,3,'stars build up across attempts'); eq(X.campaignResult(S,A,true,1,false).xp,0,'a replay earns no more XP');
  ok(!X.campOpen(S,1),'Canvas is locked'); for(let n=2;n<=15;n++){ const q=X.campaignResult(S,at(0,n),true,1,false); if(n===15) ok(q.finished,'level 15 finishes the campaign'); } ok(X.campOpen(S,1),'and opens Canvas'); const a=X.checkAch(S,{mode:'campaign'}); ok(a.includes('camp1')&&a.includes('perf1'),'campaign achievements'); }
sec('Classic and the gallery');
{ const S=X.defSave(), rnd=X.rngFor('c'), pool=X.classicPool('10x10','easy').length, got=new Set(); for(let k=0;k<pool;k++){ const p=X.pickClassic(S,'10x10','easy',rnd,'s'+k); ok(!p.motif&&!got.has(p.id),`Classic picture ${k+1} is new`); got.add(p.id); X.countClear(S,p,1000,p.par); } const q=X.pickClassic(S,'10x10','easy',rnd,'zz'); ok(q.motif,'then patterns take over'); ok(X.countClear(S,q,5000,q.par),'a solved pattern joins the gallery'); eq(X.galCount(S),pool,'the gallery counts pictures'); eq(S.rec.clears,pool+1,'every solve counts');
  const sz=X.SIZES.map(([C,R])=>X.sizeKey(C,R)); console.log('  Classic pools: '+sz.map(k=>`${k} ${X.gradesFor(k).map(g=>X.classicPool(k,g).length).join('/')}`).join(', ')); }

// ===================== core =====================
sec('saves, XP, records, hints, achievements, cosmetics, backup');
{ const S=X.loadSave(JSON.stringify({v:1,xp:120,ach:{g_easy:1},look:{theme:'slate'},rec:{by:{'10x10|easy':{wins:3}}}})); eq([S.xp,S.look.theme,S.look.font,S.rec.by['10x10|easy'].bt,S.prefs.autoX],[120,'slate','inter',0,true],'an old save keeps its values and gets the new fields'); eq(X.loadSave('not json').xp,0,'a broken save starts fresh');
  const p=X.PICS.find(q=>q.C===15), st=X.newGame(p); for(let k=0;k<6;k++) X.applyHint(st,X.hintStep(st)); const S1=X.defSave(); S1.run={mode:'classic',p,st}; const back=X.loadSave(JSON.stringify(S1)).run.st; eq(back,JSON.parse(JSON.stringify(st)),'a game mid-move restores exactly'); X.undo(back); X.undo(st); eq(back.cells,Array.from(st.cells),'undo works after a restore');
  eq(X.LVXP,[0,50,150,300,525,825,1225,1725,2375,3175],"Sweep's first 10 steps"); const S2=X.defSave(); S2.hints=2; const x=X.addXP(S2,160); eq([x.before,x.after,x.hints,S2.hints],[1,3,2,4],'level-ups give +1 hint each'); eq(X.levelOf(1e6),10,'max level 10'); for(let l=2;l<=10;l++) ok(X.rewardsAt(l).length>0,`level ${l} has a reward`);
  eq([...X.GRADES.map(g=>X.classicXP(g,false)),X.classicXP('expert',true)],[10,15,22,30,15],'Classic XP 10/15/22/30, assisted half'); eq([X.winStars(true,1000,60,false),X.winStars(true,61000,60,true),X.winStars(false,1,60,false)],[[1,1,1],[1,0,0],[0,0,0]],'stars'); ok(X.assistedOf(1,0)&&X.assistedOf(0,1)&&!X.assistedOf(0,0),'a hint or a red mistake is an assist');
  const S3=X.defSave(); S3.hints=1; X.refreshHints(S3,'a'); eq(S3.hints,5,'hints refill to 5'); S3.hints=12; X.refreshHints(S3,'b'); eq(S3.hints,12,'extras are kept'); S3.hints=99; X.addXP(S3,5000); eq(S3.hints,99,'99 at most'); S3.hints=0; ok(!X.useHint(S3),'none left');
  const S4=X.defSave(), q={C:15,R:15,grade:'hard'}; X.recordClassic(S4,q,true,300000,true); X.recordClassic(S4,q,true,200000,false); X.recordClassic(S4,q,false,1,true); const r=S4.rec.by['15x15|hard']; eq([r.games,r.wins,r.cur,r.best,r.bt],[3,2,0,2,200000],'records per size × difficulty');
  const S5=X.defSave(); S5.rec.clears=10; const got=X.checkAch(S5,{mode:'classic',won:true,p:q,time:1000,par:2000,assisted:false,mistakes:0,aids:false}); for(const id of ['g_hard','p_hard','a_hard','s_15x15','c10','steady','free']) ok(got.includes(id),`achievement ${id}`); ok(X.owned(S5,X.findCos('theme','terminal')),'and its reward unlocks'); ok(!X.checkAch(X.defSave(),{practice:true,won:true,p:q}).length,'practice earns nothing');
  const all=X.COS_KINDS.flatMap(([k])=>X.COS[k]); eq([X.ACH.length,all.length],[42,39],'42 achievements, 39 cosmetics'); ok(X.COS_KINDS.every(([k])=>X.owned(X.defSave(),X.COS[k][0])),'every category has a free default'); ok(all.every(it=>it.lvl||it.req||it.stars||X.COS_KINDS.some(([k])=>X.COS[k][0]===it)),'every item says how it unlocks'); ok(all.filter(it=>it.req).every(it=>X.ACH.some(a=>a.id===it.req)),'achievement rewards are real'); eq(X.starUnlocks().map(u=>u.stars),[30,75,135],'star unlocks');
  const S6=X.defSave(); S6.xp=777; const code=X.backupPlain(S6); ok(code.startsWith('NONOGRAMS1.'),'backup prefix'); eq(X.parseBackup('my code: '+code+' end').xp,777,'backup round trip'); eq(X.parseBackup('SUDOKU1.abc'),null,"another game's backup is refused"); }

// ===================== Arcade contract =====================
sec('Arcade contract');
{ const store={m:{},get(k){ return this.m[k]??null; }}; store.m['arcade.v1']=JSON.stringify({v:1,name:'Tester',set:{appearance:'dark',motion:false,sfx:false,music:false,haptics:false,fullscreen:true,cb:true,lefty:true,lang:'de'}});
  const S=X.defSave(), P=X.applyShared(S,X.readArcade(store)); eq(X.SHARED.map(k=>P[k]),['dark',false,false,false,false,true,true,true,'de'],'shared settings come from arcade.v1'); eq([P.name,S.appearance],['Tester','system'],'so does the name; the save itself is untouched');
  const sm=X.summary(S); eq(Object.keys(sm),['v','game','ver','level','maxLevel','xp','xpLevel','xpNext','ach','hi','last'],'summary has every field'); eq([sm.game,sm.maxLevel,sm.ach.length],['nonograms',10,42],'summary values');
  const app=fs.readFileSync(path.join(SRC,'app.html'),'utf8'), keys=[...app.matchAll(/store\.set\(([^,]+),/g)].map(m=>m[1].trim()); ok(keys.length&&keys.every(k=>k==='KEY'||k==='SUMKEY'),'the page writes only its save and its summary'); eq([X.KEY,X.SUMKEY],['nonograms.v1','arcade.summary.nonograms'],'storage keys'); ok(!/localStorage\.setItem\(['"]arcade/.test(app),'arcade.v1 is never written');
  ok(/ARCADE_HOME='\.\.\/index\.html', ARCADE_PREFS='\.\.\/index\.html#prefs'/.test(app),'Arcade links'); ok(/function leaveTo\(url\)\{[^}]*location\.replace\(url\)/.test(app)&&!/location\.href\s*=|location\.assign\(/.test(app),'navigation uses location.replace'); ok(/location\.hash==='#game-settings'/.test(app)&&/history\.replaceState/.test(app),'#game-settings'); ok(/id="arcadeBtn"/.test(app)&&/id="settingsBtn"/.test(app),'#arcadeBtn and #settingsBtn'); ok(!/serviceWorker/.test(app)&&!/https?:\/\/(?!www\.w3\.org)/.test(app),'no service worker, no outside URLs'); ok(!/sudoku/i.test(app),'nothing left over from Sudoku'); ok(!/picross|griddler/i.test(app+fs.readFileSync(path.join(SRC,'core.js'),'utf8')),'no other product names');
  const a=path.join(ROOT,'dist','nonograms','index.html'); if(fs.existsSync(a)){ const h=fs.readFileSync(a,'utf8'); ok(/window\.__ARCADE__=1/.test(h)&&/href="\.\.\/fonts\.css"/.test(h),'Arcade build: __ARCADE__ and the shared fonts'); ok(/Content-Security-Policy/.test(h),'and a content policy'); console.log(`  Arcade build: ${(h.length/1024).toFixed(0)} KB`); }
  // every translation row has five columns and keeps its placeholders
  const vm=require('vm'); let code=fs.readdirSync(SRC).filter(f=>/^i18n.*js$/.test(f)).sort().map(f=>fs.readFileSync(path.join(SRC,f),'utf8')).join('\n'); const rows=vm.runInNewContext(code+';I18N_ROWS',{}); eq(rows.filter(r=>r.length!==5||r.some(t=>!t)).map(r=>r[0]),[],`${rows.length} translation rows are complete`); const ph=t=>(t.match(/\{\d\}/g)||[]).sort().join(); eq(rows.filter(r=>r.some(t=>ph(t)!==ph(r[0]))).map(r=>r[0]),[],'and keep their placeholders');
  const have=new Set(rows.map(r=>r[0])); eq([...new Set(X.PICS.map(p=>p.name))].filter(n=>!have.has(n)),[],'every picture name is translated'); }

const r=res(); console.log(`\n${r.fail?'FAILED':'ok'}: ${r.pass} passed, ${r.fail} failed · ${((Date.now()-t0)/1000).toFixed(1)} s`); process.exit(r.fail?1:0);
