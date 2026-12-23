// node tests/run.js [part]   (QUICK=1 for a short run; parts: rules, bank, honest, modes)
// Engine, solver and bank, the honesty of the warning and hints, modes, core and the Arcade contract. Node only.
const fs=require('fs'), path=require('path');
const {load,ok,eq,res}=require('./lib.js');
const X=load(), QUICK=!!process.env.QUICK, ONLY=process.argv[2], t0=Date.now();
const ROOT=path.join(__dirname,'..'), SRC=path.join(ROOT,'src');
const PIN=['381|1|full|medium|125','300|2|full|medium|142']; // Daily fingerprints: deal, suits, length, difficulty, par
const sec=n=>console.log(`· ${n}`), part=p=>!ONLY||ONLY===p;
const KINDS=X.LENS.flatMap(len=>X.SUITS_ON.map(suits=>({suits,len})));
const C=(r,s,k)=>(k||0)*52+(s||0)*13+r; // r: 0 = A … 12 = K; s: 0 ♠ 1 ♥ 2 ♦ 3 ♣; k: which copy
const down=(hi,lo,s,k)=>Array.from({length:hi-lo+1},(_,i)=>C(hi-i,s,k)); // hi … lo in one suit
const blank=(cfg)=>{ const st=X.newGame(1,cfg); st.cols=st.cols.map(()=>[]); st.down=st.down.map(()=>0); st.stock=[]; return st; };
const every=st=>[...st.cols.flat(),...st.stock,...st.done.flat()].sort((a,b)=>a-b).join();
const full=st=>JSON.stringify([st.cols,st.down,st.stock,st.done,st.won]);

if(part('rules')){
sec('deals');
for(const k of KINDS) for(let n=1;n<=60;n++){ const st=X.newGame(n,k), L=st.cols.map(c=>c.length).join(''), all=[...st.cols.flat(),...st.stock]; let suits=[0,0,0,0]; all.forEach(c=>suits[X.suitOf(c)]++);
  const want=k.len==='full'?{1:[104,0,0,0],2:[52,52,0,0],4:[26,26,26,26]}[k.suits]:{1:[78,0,0,0],2:[39,39,0,0],4:[26,26,13,13]}[k.suits];
  ok(L===(k.len==='full'?'6666555555':'5555555544')&&all.length===want.reduce((a,b)=>a+b)&&new Set(all).size===all.length&&suits.join()===want.join()&&st.down.every((d,i)=>d===st.cols[i].length-1),`${k.suits} ${k.len} deal ${n}: right cards, right layout`); }
{ const names=X.newGame(1,{suits:4,len:'full'}).cols.map(c=>X.cardName(c[c.length-1])).join(' '); eq(names,'J♦ 9♥ K♥ 9♠ 10♠ Q♦ 4♣ 9♠ 9♦ 10♥','deal 1 with 4 suits is pinned'); const o=X.newGame(1,{suits:4,open:true}); ok(o.down.every(d=>d===0),'Open deck: nothing face down'); }

sec('moves');
{ let st=blank(); st.cols[0]=[C(6,0)]; st.cols[1]=[C(5,1)]; st.cols[2]=[C(5,0)]; st.cols[3]=[C(7,0),C(6,1)]; ok(X.legal(st,1,0,0)&&X.legal(st,2,0,0),'a card goes on one higher, any suit'); ok(!X.legal(st,0,0,1),'not upwards'); ok(X.legal(st,1,0,7),'any card into an empty column'); ok(!X.legal(st,3,0,7)&&X.legal(st,3,1,7),'a mixed run doesn\'t move together');
  st=blank(); st.cols[0]=down(8,5); st.cols[1]=[C(9,1)]; ok(X.legal(st,0,0,1)&&X.move(st,0,0,1),'a one-suit run does'); eq([st.moves,st.cols[1].length],[1,5],'counting 1'); ok(!X.legal(st,1,0,3),'but not with another suit on top of it');
  st=blank(); st.cols[0]=[C(3,0),C(9,0),C(8,0)]; st.down[0]=2; st.cols[1]=[C(9,1)]; const ev=X.move(st,0,2,1); ok(ev.flip&&st.down[0]===1,'the hidden card turns over'); ok(!X.canLift(st,0,0),'a hidden card can\'t be moved'); eq(X.runStart(st,0),1,'runs stop at hidden cards');
  st=blank(); st.cols[0]=[C(4,0)]; st.cols[1]=[C(5,1)]; st.cols[2]=[C(5,0)]; st.cols[3]=[C(9,0),...down(4,3,0,1)]; eq(X.tapTargets(st,3).map(m=>[m.j,m.to]),[[1,2],[1,1],[1,4],[2,0],[2,4]],'tap order: longest run first; own suit, other suit, empty column'); eq(X.tapTargets(st,0).map(m=>m.to),[2,1],'a whole column doesn\'t hop to an empty one'); }

sec('finished runs');
{ let st=blank(); st.cols[0]=[C(4,1),...down(12,1)]; st.down[0]=1; st.cols[1]=[C(1,1),C(0,0)]; let ev=X.move(st,1,1,0); eq([ev.runs.length,ev.runs[0].flip,st.done.length,st.cols[0].length,st.down[0],st.moves],[1,true,1,1,0,1],'a run leaves by itself, for nothing, and the card under it turns over');
  X.takeBack(st); eq([st.cols[0].length,st.down[0],st.cols[1].length,st.done.length],[13,1,2,0],'and comes back with undo');
  st=blank({suits:2}); st.cols=st.cols.map((_,i)=>[C(i,1)]); st.cols[2]=down(12,1); st.cols[7]=[C(5,1),...down(12,1,0,1)]; st.down[7]=1; st.stock=Array.from({length:10},(_,i)=>C(i%5+5,1,1)); st.stock[10-1-2]=C(0,0); st.stock[10-1-7]=C(0,0,1); const before=full(st), d=X.deal(st); eq([d.runs.map(r=>r.col),st.done.length,st.cols[2].length,st.cols[7].length,st.down[7]],[[2,7],2,0,1,0],'a deal can finish two at once'); X.takeBack(st); eq(full(st),before,'and undo puts both back');
  st=blank(); st.cols[0]=down(12,7).concat(down(6,1,1)); st.cols[1]=[C(0,1)]; X.move(st,1,0,0); eq(st.done.length,0,'a mixed sequence is not a run');
  st=blank({len:'short'}); st.done=Array(5).fill(down(12,0)); st.cols[0]=down(12,1); st.cols[1]=[C(0,0)]; X.move(st,1,0,0); ok(st.won,'six runs win a Short game'); st=blank(); st.done=Array(6).fill(down(12,0)); st.cols[0]=down(12,1); st.cols[1]=[C(0,0)]; X.move(st,1,0,0); ok(!st.won,'but not a Full one'); }

sec('dealing');
{ let st=X.newGame(3,{suits:2}); eq(X.dealCheck(st),'ok','a deal at the start'); const ev=X.deal(st); eq([ev.cards.length,st.stock.length,st.moves],[10,40,1],'one card to each column, counting 1'); eq(ev.cards.join(),st.cols.map(c=>c[c.length-1]).join(),'left to right');
  st.cols[4].splice(0); st.down[4]=0; eq(X.dealCheck(st),'empty','an empty column blocks it'); ok(X.deal(st)===null,'and nothing is dealt'); ok(!X.legalMoves(st).some(m=>m.deal),'nor listed');
  st=blank(); st.stock=Array.from({length:10},(_,i)=>C(i)); st.cols[0]=down(8,0); eq([X.onTable(st),X.dealCheck(st)],[9,'ok'],'allowed with 9 cards left'); st.cols[1]=[C(4)]; eq(X.dealCheck(st),'empty','not with 10'); st.stock=[]; eq(X.dealCheck(st),'none','nothing left'); }

sec('undo and the move list');
{ let same=true, counts=true, sets=true, lists=true, most=0; const old=st=>{ const out=[]; for(let i=0;i<10;i++) for(let j=0;j<st.cols[i].length;j++) for(let t=0;t<10;t++) if(X.legal(st,i,j,t)) out.push(i+','+j+','+t); return out; };
  for(const k of KINDS) for(let n=1;n<=(QUICK?4:14);n++){ const g=X.newGame(n,Object.assign({open:n%4===0},k)), r=X.rngFor('u'+n+k.suits), all=every(g), past=[], start=full(g); for(let q=0;q<150&&!g.won;q++){ const lm=X.legalMoves(g); most=Math.max(most,lm.length); if(!lm.length) break;
        // the list has every legal move, except to a second empty column or of a whole column to an empty one
        const e=g.cols.findIndex(c=>!c.length), want=old(g).filter(s=>{ const [i,j,t]=s.split(',').map(Number); return g.cols[t].length||(t===e&&j>0); }).sort().join('|'); if(want!==lm.filter(m=>!m.deal).map(m=>m.i+','+m.j+','+m.to).sort().join('|')) lists=false;
        past.push(full(g)); X.play(g,lm[Math.floor(r()*lm.length)]); if(every(g)!==all) sets=false; }
    if(g.won) continue; while(past.length){ const b=g.moves; if(!X.undo(g)) same=false; if(g.moves!==b+1) counts=false; if(full(g)!==past.pop()) same=false; } if(full(g)!==start) same=false; }
  ok(same,'undo restores every position exactly, back through deals and runs'); ok(counts,'each undo counts 1'); ok(sets,'no card is ever lost or doubled'); ok(lists,'the move list is complete'); ok(most<X.LINE_CH.length,`the longest move list (${most}) fits one character`); eq([X.LINE_CH.length,new Set(X.LINE_CH).size],[90,90],'90 different characters');
  const g=X.newGame(7,{suits:2}); for(let q=0;q<12;q++){ const l=X.legalMoves(g); X.play(g,l[(q*5)%l.length]); } eq(X.legalMoves(g).map(m=>m.deal?'D':`${m.i}.${m.j}.${m.to}`).join(' '),'3.9.1 3.9.4 3.9.8 6.6.2 9.6.7 D','the order of the move list is pinned');
  const l=X.newGame(5,{undo:2}); for(let i=0;i<3;i++) X.play(l,X.legalMoves(l)[0]); ok(X.undo(l)&&X.undo(l)&&!X.undo(l),'undo limit'); }
}

const BL=X.bankList();
if(part('bank')){
sec('bank');
{ const WANT={full1:450,full2:600,full4:450,short1:300,short2:300,short4:450}; for(const k of KINDS){ const key=X.groupKey(k.suits,k.len), g=BL.filter(e=>e.suits===k.suits&&e.len===k.len); eq(g.length,WANT[key],`${key}: ${WANT[key]} deals`); eq(X.GRADES.map(d=>g.filter(e=>e.grade===d).length),[1,1,1].map(()=>WANT[key]/3),`${key}: equal thirds`); eq(new Set(g.map(e=>e.n)).size,g.length,`${key}: no repeats`); }
  for(const e of BL){ const st=X.dealGame(e), o=X.dealGame(Object.assign({open:true},e)); let good=true; try{ for(const m of X.readLine(e.n,e,e.line)){ if(!X.play(st,m)||!X.play(o,m)) good=false; } }catch(x){ good=false; } ok(good&&st.won&&o.won&&st.moves===e.best&&e.par>=st.moves,`${e.suits} ${e.len} deal ${e.n}: the stored line wins, face down or open, within par`); }
  const kb=fs.statSync(path.join(SRC,'bank.js')).size/1024; ok(kb<400,`bank.js ${kb.toFixed(0)} KB`); eq([X.parFrom(100),X.parFrom(101),X.parTimeOf(1,149),X.parTimeOf(2,166),X.parTimeOf(4,233)],[130,132,745,1165,2100],'par moves and par times'); }
}

if(part('honest')){
sec('"can\'t be won from here" is never wrong');
{ // a second, plainer search: the engine's own rules, depth first, every position written out in full
  const slow=(st,limit)=>{ const seen=new Set(), q=[X.cloneSt(st)]; let n=0; q[0].hist=[]; while(q.length){ const s=q.pop(); if(s.won) return 'yes'; const key=s.done.length+'#'+s.cols.map((c,i)=>s.down[i]+':'+c.map(x=>x%52).join()).sort().join('/'); if(seen.has(key)) continue; seen.add(key); if(++n>limit) return 'unknown'; for(const m of X.legalMoves(s)){ const g={cfg:s.cfg,cols:s.cols.map(c=>c.slice()),down:s.down.slice(),stock:s.stock,done:s.done.slice(),hist:[],moves:0,won:false}; X.play(g,m); q.push(g); } } return 'no'; };
  let no=0, yes=0, unk=0, wrong=0, agreed=0, asked=0, badLine=0; const goal=QUICK?60:500, stop=Date.now()+(QUICK?15000:80000);
  for(let q=0;asked<goal&&Date.now()<stop;q++){ const e=BL[(q*733)%BL.length], st=X.dealGame(e), line=X.readLine(e.n,e,e.line), r=X.rngFor('h'+q); let from=line.length-6-Math.floor(r()*26);
    // half follow the stored line past the last deal and then wander off it; half leave it before the last deal, where games go wrong
    if(q%2){ from=line.map(m=>!!m.deal).lastIndexOf(true)-Math.floor(r()*12); for(let k=0;k<from;k++) X.play(st,line[k]); for(let k=0;k<60&&st.stock.length;k++){ const l=X.legalMoves(st), d=l.find(m=>m.deal), m=d&&r()<.25?d:l[Math.floor(r()*l.length)]; X.play(st,m); } }
    else for(let k=0;k<line.length&&(k<from||st.stock.length);k++) X.play(st,line[k]); if(st.won) continue; for(let k=0;k<3+r()*10&&!st.won;k++){ const l=X.legalMoves(st); if(!l.length) break; X.play(st,l[Math.floor(r()*l.length)]); } if(st.won||st.stock.length) continue;
    asked++; const J=X.checkAll(st,X.CHECK_WIDTHS,4000); if(J.result==='unknown'){ unk++; continue; } if(J.result==='yes'){ yes++; const g=X.cloneSt(st); for(const m of J.line) if(!X.play(g,m)) badLine++; if(!g.won) badLine++; continue; }
    no++; const s=slow(st,60000); if(s==='yes') wrong++; if(s==='no') agreed++; }
  console.log(`    ${asked} late positions: ${yes} can be won, ${no} proven lost (${agreed} confirmed by the second search), ${unk} couldn't tell`); ok(asked>=goal*.9,'enough positions'); ok(no>=goal/25&&yes>=goal/25,'both answers came up'); eq(wrong,0,'nothing called lost that the second search can win'); eq(badLine,0,'every "can be won" comes with a line that wins');
  let early=0; for(let q=0;q<60;q++){ const st=X.dealGame(BL[q*7]); if(X.makeProof(st,1e5).result!=='unknown') early++; } eq(early,0,'it never judges while there are cards to deal'); }

sec('hints');
{ let found=0, bad=0, slices=[]; const n=QUICK?6:24; for(let q=0;q<n;q++){ const e=BL[(q*911+5)%BL.length], st=X.dealGame(e), r=X.rngFor('x'+q); for(let k=0;k<25;k++){ const l=X.legalMoves(st).filter(m=>!m.deal||r()<.1); if(!l.length) break; X.play(st,l[Math.floor(r()*l.length)]); }
    const J=X.makeCheck(st,X.HINT_WIDTHS,X.PROOF_LIMIT); while(!J.result){ const t=performance.now(); J.step(2); slices.push(performance.now()-t); } if(J.result==='yes'){ found++; const g=X.cloneSt(st); for(const m of J.line) if(!X.play(g,m)) bad++; if(!g.won) bad++; } }
  slices.sort((a,b)=>a-b); ok(found>=n/4,`off the line, new wins are found (${found} of ${n})`); eq(bad,0,'every hint is the start of a line that wins'); const p=slices[Math.floor(slices.length*.995)]; ok(p<8,`steps stay short (99.5% under ${p.toFixed(1)} ms)`); }
}

if(part('modes')){
sec('daily');
{ for(let i=0;i<120;i++){ const d=new Date(Date.UTC(2026,11,21)+i*864e5).toISOString().slice(0,10), a=X.dailyDeal(d), w=X.DAILY_TABLE[X.weekdayOf(d)]; eq([a.n,a.suits,a.len,a.grade],[X.dailyDeal(d).n,w.suits,w.len,w.grade],`${d}: same deal, by the weekday table`); }
  const fp=d=>{ const x=X.dailyDeal(d); return [x.n,x.suits,x.len,x.grade,x.par].join('|'); }; console.log('    fingerprints:',fp('2026-12-23'),fp('2027-01-01')); eq(fp('2026-12-23'),PIN[0],'pinned 2026-12-23'); eq(fp('2027-01-01'),PIN[1],'pinned 2027-01-01');
  const S=X.defSave(false), today='2026-12-23', dd=X.dailyDeal(today), r=X.dailyResult(S,today,true,dd.par,dd.parTime*1000,false,today); eq([r.stars,r.xp],[[1,1,1],40],'stars, and double XP on the day'); ok(X.dailyResult(S,today,true,1,1,false,today)===null,'one scored attempt');
  eq(X.dailyResult(X.defSave(false),'2026-12-22',true,999,1e7,false,today).xp,20,'20 XP afterwards');
  eq(X.shareLine(today,138,680000,[1,1,1],false,true),'Spider Daily · Wed 23 Dec · 1 suit · 138 moves · 11:20 · ★★★','share line'); ok(/hinted$/.test(X.shareLine(today,61,1,[1,0,0],true,true)),'a hinted Daily is marked');
  // an attempt started before midnight: the day it belongs to keeps its run
  const M=X.defSave(false), run={mode:'daily',date:'2026-12-22'}; X.dailyFor(M,'2026-12-22').run=run; const over=X.dailyRun(M,today); eq(over&&over.date,'2026-12-22','yesterday\'s unfinished attempt is still there'); const late=X.dailyResult(M,'2026-12-22',true,999,1e8,false,today); eq([late.xp,M.dhist['2026-12-22'].won,M.dstreak.last],[20,true,'2026-12-22'],'and counts for its own day'); ok(!X.dailyRun(M,today)&&!X.dailyFor(M,today).scored,'then today\'s is open');
  const W=X.defSave(false); for(let i=0;i<7;i++){ const d=new Date(Date.UTC(2026,11,21+i)).toISOString().slice(0,10); X.dailyResult(W,d,true,1,1000,false,d); } eq(W.dstreak.cur,7,'streak'); const got=X.checkAch(W,{mode:'daily'}); ok(['dweek','dstreak','dstar'].every(a=>got.includes(a)),'Daily achievements'); }

sec('campaign');
{ eq(X.LEVELS.length,45,'45 levels'); eq(new Set(X.LEVELS.map(L=>L.suits+L.len+L.deal)).size,45,'45 different deals');
  for(const L of X.LEVELS){ const st=X.levelGame(L), e=X.bankFind(L.deal,L.suits,L.len); eq([st.moves,st.hist.length,st.cfg.open],[0,0,L.open],`${L.id}: starts fresh`); ok(e&&e.grade===L.grade,`${L.id}: difficulty`); const line=L.win?X.readFrom(X.levelGame(L),L.win):X.readLine(e.n,e,e.line); for(const m of line) X.play(st,m); ok(st.won&&st.moves<=L.par&&(!L.moveLimit||st.moves<L.moveLimit),`${L.id}: won within par and its own rules`); eq(L.parTime,X.parTimeOf(L.suits,L.par),`${L.id}: par time`); }
  const plan=['SE SE SM SEo FE FE SE FMo FM FM FM FHo FH SE FH','SE SM FE SMo FE FM SE FMo FM FM FH FHo FH SE FH','SE SE SM SEo SM FE SM SHo FE FM SH FMo FM SM FH'];
  plan.forEach((p,c)=>eq(X.LEVELS.filter(L=>L.camp===c).map(L=>L.len[0].toUpperCase()+L.grade[0].toUpperCase()+(L.open?'o':'')).join(' '),p,`campaign ${c+1} follows the level plan`)); eq([10,7,14].map(n=>X.LEVELS.filter(L=>L.n===n).every(L=>n===10?L.type==='puzzle'&&!X.levelGame(L).stock.length&&X.emptyCols(X.levelGame(L))===1:n===7?L.undo===3:L.moveLimit===Math.ceil(L.par*1.25))),[true,true,true],'puzzles, undo limits and move limits');
  const bot=require('../tools/bot.js')(X); for(const L of X.LEVELS.filter(L=>L.type==='puzzle')){ const st=X.levelGame(L); ok(X.legalMoves(st).length>=5&&bot(L.deal,L,20,st)===0,`${L.id}: tidying up alone doesn't finish the puzzle`); ok(bot(L.deal,L,20,(()=>{ const g=X.levelGame(L), w=X.readFrom(X.levelGame(L),L.win); w.slice(0,-3).forEach(m=>X.play(g,m)); return g; })())>0,`${L.id}: and does near its end`); }
  const S=X.defSave(false), A=X.LEVELS[0]; ok(X.unlocked(S,A)&&!X.unlocked(S,X.LEVELS[1]),'only level 1 open'); let r=X.campaignResult(S,A,true,999,1,1); eq([r.earned,r.xp],[[0,1,0],6],'time star only'); r=X.campaignResult(S,A,true,1,1e9,0); eq([X.campStars(S,A.id),r.fresh],[3,[0,2]],'stars build up'); ok(X.unlocked(S,X.LEVELS[1]),'the next level opens'); eq(X.campaignResult(S,A,false,1,1,0).earned,[0,0,0],'a loss earns none');
  for(const L of X.LEVELS.filter(L=>L.camp===0)) X.campaignResult(S,L,true,1,1,0); ok(X.campOpen(S,1)&&!X.campOpen(S,2),'level 15 opens the next campaign'); ok(X.checkAch(S,{mode:'campaign'}).includes('perf1'),'campaign achievements'); }

sec('core');
{ const S=X.loadSave(JSON.stringify({v:1,xp:120,rec:{total:4}}),false); eq([S.xp,S.rec.total,S.rec.best,S.prefs.links],[120,4,0,true],'an old save is filled in');
  const g=X.newGame(7,{suits:4}), rr=X.rngFor('long'); while(g.hist.length<300){ const l=X.legalMoves(g).filter(m=>!m.deal||rr()<.05); if(!l.length||g.won){ X.takeBack(g); continue; } X.play(g,l[Math.floor(rr()*l.length)]); } S.run={mode:'classic',st:g}; const raw=JSON.stringify(S); eq(X.loadSave(raw,false).run.st,g,'a game in progress restores exactly'); ok(raw.length<12000,`a save with a 300-move game is ${(raw.length/1024).toFixed(1)} KB`);
  for(let l=2;l<=10;l++) ok(X.rewardsAt(l).length>0,`level ${l} has a reward`); const a=X.defSave(false); eq([X.addXP(a,160).after,a.hints],[3,7],'levels, +1 hint each'); a.hints=1; X.refreshHints(a,'x'); eq(a.hints,5,'refill to 5'); a.hints=99; X.addXP(a,5000); eq(a.hints,99,'capped at 99');
  eq([X.classicXP({suits:4,len:'full',grade:'hard'}),X.classicXP({suits:1,len:'short',grade:'easy'}),X.classicXP({suits:2,len:'full',grade:'medium'},true),X.classicXP({suits:4,len:'full',grade:'hard',casual:true})],[50,8,13,35],'Classic XP');
  const R=X.defSave(false), d={n:1,suits:4,len:'full',grade:'hard',par:200}; for(let i=0;i<10;i++){ X.recordClassic(R,d,true,150,170000,false); X.checkAch(R,{mode:'classic',won:true,deal:d,moves:150,time:170000,hints:0,undos:0,early:true,late:false}); } ok(['c1','c10','s3','s5','web','weaver','par','noundo','clean','early'].every(k=>R.ach[k])&&!R.ach.suits2&&!R.ach.quick&&!R.ach.last&&!R.ach.open,'clears and skill achievements');
  X.recordClassic(R,d,false,1,1,false); eq([R.rec.cur,R.rec.best,R.rec.by[4]],[0,10,{games:11,wins:10,cur:0,best:10}],'a loss ends the streak'); X.recordClassic(R,d,true,1,1,true); eq(R.rec.tops['full4|hard'],{t:170000,m:150},'assisted wins set no records'); X.recordClassic(R,Object.assign({open:true},d),true,9,9,false); eq(R.rec.tops['full4|hard'].m,150,'Open deck keeps its own');
  const t=R.rec.total; X.recordClassic(R,Object.assign({casual:true},d),true,1,1,false); eq([R.rec.total,R.rec.by[4].games],[t+1,13],'a replay only adds to the total');
  for(const k in X.COS){ ok(X.owned(X.defSave(false),X.COS[k][0]),`${k}: default owned`); ok(X.COS_KINDS.some(x=>x[0]===k)&&X.defSave().look[k]===X.COS[k][0].id,`${k}: listed`); for(const it of X.COS[k]) if(it.req) ok(X.ACH.some(a=>a.id===it.req&&a.reward),`${it.name}: a real achievement`); } for(const a of X.ACH) if(a.reward) ok(X.COS_KINDS.some(([k])=>X.COS[k].some(c=>c.req===a.id&&a.reward.startsWith(c.name))),`${a.name}: unlocks what it says`); eq(X.starUnlocks().map(u=>u.stars),[30,75,135],'star unlocks');
  const code=X.backupPlain(S); ok(code.startsWith('SPIDER1.')); eq(X.parseBackup('hi '+code).xp,120,'backup round trip'); ok(X.parseBackup('nope')===null,'bad code refused');
  const P=X.defSave(false), setup={suits:2,len:'short',grade:'hard'}, pool=X.classicPool(setup), seen=new Set(), rnd=X.rngFor('t'); for(let i=0;i<pool.length;i++) seen.add(X.pickClassic(P,setup,rnd).n); eq(seen.size,pool.length,'no repeats until the pool is used up'); ok(X.pickClassic(P,setup,rnd),'then it refills'); }

sec('translations');
{ const ctx={}; new Function('o',['i18n_0_ui.js','i18n_1_game.js'].map(f=>fs.readFileSync(path.join(SRC,f),'utf8')).join('\n')+';o.r=I18N_ROWS;')(ctx); const have=new Set(ctx.r.map(r=>r[0])); ok(ctx.r.every(r=>r.length===5&&r.every(Boolean)),'five languages in every row'); ok(ctx.r.every(r=>r.every(t=>(t.match(/\{\d\}/g)||[]).sort().join()===(r[0].match(/\{\d\}/g)||[]).sort().join())),'the same placeholders'); eq(have.size,ctx.r.length,'no row twice');
  const pats=ctx.r.filter(r=>/[A-Za-z]{2}/.test(r[0].replace(/\{\d\}/g,''))&&r[0].includes('{')).map(r=>new RegExp('^'+r[0].replace(/[.*+?^$()|[\]\\]/g,'\\$&').replace(/\{\d\}/g,'.+')+'$'));
  const app=fs.readFileSync(path.join(SRC,'app.html'),'utf8'), desc=new Function(app.slice(app.indexOf('const COS_DESC={'),app.indexOf('const STABS='))+';return [...Object.values(COS_DESC),...Object.values(COS_DESC2)];')(), tips=new Function(app.slice(app.indexOf('const TIPS={'),app.indexOf('function openLevel('))+';return Object.values(TIPS);')();
  for(const s of [...X.ACH.flatMap(a=>[a.desc,a.reward].filter(Boolean)),...desc,...tips]) ok(have.has(s)||pats.some(p=>p.test(s)),`translated: ${s}`); }

sec('arcade contract');
{ const mem={'arcade.v1':JSON.stringify({set:{appearance:'dark',motion:false,cb:true,lefty:true,lang:'de'},name:'Al'})}, store={get:k=>mem[k]==null?null:mem[k]}, S=X.defSave(false), P=X.applyShared(S,X.readArcade(store)); eq([P.appearance,P.motion,P.cb,P.lefty,P.lang,P.name,S.appearance],['dark',false,true,true,'de','Al','system'],'shared settings, in memory only');
  const sm=X.summary(S); for(const k of ['v','game','ver','level','maxLevel','xp','xpLevel','xpNext','ach','hi','last']) ok(k in sm,`summary has ${k}`); eq([sm.game,sm.maxLevel,sm.hi.map(h=>h[0])],['spider',10,['Wins','Campaign stars','Daily streak']],'summary');
  const app=fs.readFileSync(path.join(SRC,'app.html'),'utf8'), all=app+['engine.js','solver.js','core.js','levels.js'].map(f=>fs.readFileSync(path.join(SRC,f),'utf8')).join('\n');
  ok(app.includes("ARCADE_HOME='../index.html'")&&app.includes("ARCADE_PREFS='../index.html#prefs'"),'ARCADE_HOME and ARCADE_PREFS'); ok(/function leaveTo\(url\)\{[^}]*location\.replace\(url\)/.test(app)&&!/location\.href\s*=|location\.assign/.test(app),'leaves with location.replace');
  ok(app.includes("location.hash==='#game-settings'")&&app.includes('history.replaceState'),'#game-settings'); ok(app.includes('id="arcadeBtn"')&&app.includes('id="settingsBtn"')&&app.includes('/* Text fit'),'buttons and the text fit block'); ok(!/serviceWorker/.test(all)&&!/https?:\/\/(?!www\.w3\.org)/.test(all),'no service worker, no outside requests');
  const keys=[...all.matchAll(/(?:store\.set|localStorage\.setItem)\(([^,]+),/g)].map(m=>m[1].trim()); ok(keys.every(k=>['KEY','SUMKEY','k'].includes(k)),'only spider keys are written'); eq([X.KEY,X.SUMKEY],['spider.v1','arcade.summary.spider'],'storage keys'); }

}

const r=res(); console.log(`\n${r.fail?'FAILED':'ok'}: ${r.pass} passed, ${r.fail} failed · ${((Date.now()-t0)/1000).toFixed(1)} s`); process.exit(r.fail?1:0);
