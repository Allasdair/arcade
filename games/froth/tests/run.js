// node tests/run.js   (QUICK=1 for a short run)
// Flight and landing, matches, drops, every special, the deal, the ceiling, all stored solutions, trick shots, Classic,
// the Daily, stars, XP, achievements, saves, the Arcade contract and the translations.
const {load,ok,eq,res}=require('./lib.js'), fs=require('fs'), path=require('path'); const X=load(), Q=!!process.env.QUICK, t0=Date.now();
const {BUB,ICE,FIZZ,CREAM,SYRUP,FRUIT,CORK,COAT,bub,swirl,cap,land,newGame,shoot,flight,counts,cloneSt,LEVELS,levelCfg,AIMS}=X;
const sec=n=>console.log('· '+n), slot=(r,c,W=10)=>r*W+c;
// a hand-made board: rows of cells; cur is the bubble in the tap
function board(rows,cur,o={}){ const g=[]; for(const r of rows) for(let c=0;c<10;c++) g.push(r[c]||0); const st=newGame(Object.assign({W:10,seed:'t',g,flavs:[1,2,3],goals:['clear']},o)); st.cur=cur; return st; }

sec('directions and flight');
ok(Math.abs(X.DIRX[800])<1e-15&&X.DIRY[800]===-1,'aim 800 points straight up');
{ let bad=0; for(let a=0;a<AIMS;a++){ const t=(10+a/10)*Math.PI/180; if(Math.abs(X.DIRX[a]-Math.cos(t))>1e-12||Math.abs(X.DIRY[a]+Math.sin(t))>1e-12) bad++; } eq(bad,0,'the direction table matches the angles'); }
{ let bad=0, lost=0, n=0, over=0; const R=[{fl:4,rows:7,goals:['clear']},{fl:5,rows:9,shape:'cheese',goals:['clear']},{fl:5,rows:8,ice:6,fruit:3,goals:['rescue']},{fl:4,rows:14,tall:true,goals:['clear']}];
  for(let k=0;k<(Q?40:200);k++){ const st=newGame(levelCfg(R[k%4],'fl'+k)); for(let j=0;j<k%5;j++) shoot(st,(k*131+j*377)%AIMS,0); if(st.over) continue;
    for(let a=k%7;a<AIMS;a+=7){ const f=flight(st,a,null,true); n++; if(f.slot<0){ lost++; continue; } if(st.g[f.slot]||!X.validSlot(st,f.slot)) bad++; const c=cloneSt(st), r=shoot(c,a,0); if(r.slot!==f.slot) over++;
      for(const [x] of f.pts) if(x<1-1e-9||x>19+1e-9) bad++; } }
  ok(n>5000,'many aims tried ('+n+')'); eq([bad,lost,over],[0,0,0],'every aim lands in a free slot, inside the walls, exactly where the guide says'); }
{ const st=board([[bub(1)]],bub(2)); const f=flight(st,0,null,true); ok(f.bounces>=2,'a flat shot bounces'); for(let i=1;i<f.pts.length-1;i++) ok(f.pts[i][0]===1||f.pts[i][0]===19,'bounces happen at the walls'); }
{ // the squeeze: a gap one bubble wide between two bubbles is passable, two touching bubbles are not
  const row=[bub(1),bub(1),bub(1),bub(1),0,0,bub(1),bub(1),bub(1)], st=board([[],row].map(r=>r),bub(2)); st.g=st.g.map((c,i)=>i<10?0:c); st.off=1; const g=flight(st,800); ok(g.slot<10,'squeezes through a gap (slot '+g.slot+')'); }

sec('matches and drops');
{ let st=board([[bub(1),bub(1),bub(2)]],bub(1)); let r=land(st,slot(1,0),0); eq(r.pops.length,3,'three of a flavour pop'); eq(st.g.filter(Boolean).length,1,'the other flavour stays'); eq(r.score,30,'10 a pop');
  st=board([[bub(1),bub(2)]],bub(1)); r=land(st,slot(1,0),0); eq(r.pops.length,0,'two don\'t pop'); eq(st.streak,0,'a miss resets the streak');
  st=board([[bub(1),bub(1)],[0,bub(2)],[0,bub(2),bub(3)]],bub(1)); r=land(st,slot(1,0),0); eq([r.pops.length,r.drops.length],[3,3],'what hangs from nothing falls'); eq(r.score,90,'20 for each of the first drops'); ok(st.won,'an empty board is a win');
  eq([1,5,6,10,11,20].map(X.dropScore),[20,100,140,300,380,1100],'drop tiers');
  st=board([[bub(1),bub(1),0,0,bub(2)]],bub(1)); eq(land(st,slot(1,0),1).score,38,'a bank shot adds 25%');
  st=board([[bub(1),bub(1),0,0,bub(2)]],bub(1)); st.streak=3; eq(land(st,slot(1,0),0).score,39,'the fourth pop in a row is worth 30% more'); st=board([[bub(1),bub(1),0,0,bub(2)]],bub(1)); st.streak=40; eq(land(st,slot(1,0),0).score,60,'streaks stop at double'); }
sec('special bubbles');
{ let st=board([[bub(1),bub(1),0,bub(2),bub(2)]],CREAM), r=land(st,slot(0,2),0); eq(r.pops.length,5,'a cream shot completes two groups at once');
  st=board([[bub(1),CREAM,bub(2)]],bub(1)); r=land(st,slot(1,0),0); eq(r.pops.length,3,'cream on the board counts as any flavour');
  st=board([[bub(1),swirl(1,2),bub(3)]],bub(1)); eq(land(st,slot(1,0),0).pops.length,3,'a swirl matches its first flavour'); st=board([[bub(2),swirl(1,2),bub(3)]],bub(2)); eq(land(st,slot(1,0),0).pops.length,3,'and its second'); st=board([[bub(3),swirl(1,2),bub(3)]],bub(3)); eq(land(st,slot(1,0),0).pops.length,0,'and nothing else');
  st=board([[bub(1),bub(1),ICE,bub(2)],[0,0,ICE]],bub(1)); r=land(st,slot(1,0),0); eq([r.pops.length,r.drops.length],[3,0],'ice neither matches nor pops');
  st=board([[bub(1),bub(1),FIZZ,bub(2),bub(3)],[0,0,bub(3)]],bub(1)); r=land(st,slot(1,0),0); eq(r.pops.length,6,'Fizz pops with a match beside it and takes its ring'); eq(st.g.filter(Boolean).length,1,'and only its ring');
  st=board([[bub(1),bub(1),FIZZ,FIZZ,FIZZ,bub(2)]],bub(1)); r=land(st,slot(1,0),0); eq(r.fizz,3,'Fizz chains');
  st=board([[bub(1),bub(1),cap(2),bub(3)]],bub(1)); r=land(st,slot(1,0),0); eq([r.opens.length,st.g[2]],[1,bub(2)],'a pop beside a cap opens it'); st=board([[cap(1),cap(1),bub(3)]],bub(1)); eq(land(st,slot(1,0),0).pops.length,0,'a closed cap matches nothing');
  st=board([[bub(1)|COAT,bub(1),bub(3)]],bub(1)); r=land(st,slot(1,0),0); eq([r.pops.length,r.uncoat.length,st.g[0]],[2,1,bub(1)],'a coated bubble loses its coat first');
  st=board([[bub(1),SYRUP,bub(2),bub(3)]],bub(3),{limit:0}); let coats=0; for(let k=0;k<4;k++){ st.cur=bub(4+k%2); coats+=land(st,slot(1,4+k),0).coats.length; } ok(coats===0||coats===1,'syrup acts once in four shots'); 
  { const s=board([[bub(1),SYRUP,bub(2),bub(3)]],ICE); let n=[]; for(let k=0;k<8;k++){ s.cur=ICE; n.push(land(s,slot(0,4)+k%6===0?0:slot(0,4+k%6)+(k>5?10:0),0).coats.length); if(s.over) break; } eq(n.slice(0,4),[0,0,0,1],'syrup coats a neighbour on every fourth shot'); }
  st=board([[bub(1),bub(1),SYRUP,bub(3)]],bub(1)); r=land(st,slot(1,0),0); ok(!st.g[2],'a match beside syrup washes it away');
  st=board([[bub(3),bub(2),bub(3)],[bub(1),bub(1)],[FRUIT,0]],bub(1),{goals:['rescue']}); r=land(st,slot(2,1),0); eq([r.fruit,st.won],[1,true],'fruit drops into the glass and wins a Rescue');
  st=board([[bub(1),bub(1),CORK,bub(2)]],bub(1),{goals:['uncork']}); r=land(st,slot(1,0),0); eq([r.corks,st.won],[1,true],'a pop beside a cork frees it'); }
sec('the deal, the swap and the ceiling');
{ let four=0, off=0; for(let k=0;k<(Q?20:60);k++){ const st=newGame(levelCfg({fl:3+k%4,rows:6,goals:['clear']},'d'+k)); let last=0, n=0; for(let j=0;j<40&&!st.over;j++){ const c=st.next>>4&15; const on=X.flavoursOn(st); if(st.run[1]>3&&on.length>1) four++; for(const z of [st.cur,st.next]) if(!on.includes(X.flavOf(z))) off++; shoot(st,(j*211+k*97)%AIMS,0); } } eq([four,off],[0,0],'never four of a flavour dealt in a row while others are on the board, and only flavours still on the board'); }
{ const st=newGame(levelCfg({fl:4,rows:6,goals:['clear']},'s')), a=st.cur, b=st.next; X.swapBubbles(st); eq([st.cur,st.next,st.shots],[b,a,0],'the swap is free'); const n=newGame(levelCfg({fl:4,rows:6,goals:['clear'],swap:false},'s')); eq(X.swapBubbles(n),false,'unless the level has none'); }
{ const st=board([[bub(1),bub(2),bub(3)]],ICE,{lights:3}); for(let k=0;k<3;k++){ st.cur=ICE; land(st,slot(0,4+k),0); } eq([st.ceil,st.lit],[1,0],'three misses with three lamps sink the ceiling'); 
  const rows=[]; for(let r=0;r<12;r++) rows.push([r%2?bub(1):bub(2)]); const e=board(rows,bub(3)); e.cur=bub(3); land(e,slot(12,0),0); eq([e.over,e.ended],[true,'over'],'a bubble below the line ends the game');
  const l=board([[bub(1),bub(2)]],bub(3),{limit:1}); l.cur=bub(3); land(l,slot(1,0),0); eq(l.ended,'shots','running out of shots ends the level'); const w=board([[bub(1),bub(1)]],bub(1),{limit:1}); w.cur=bub(1); land(w,slot(1,0),0); ok(w.won,'winning with the last shot counts'); }

sec('the 45 levels');
eq(LEVELS.length,45,'45 levels'); eq(new Set(LEVELS.map(l=>l.name)).size,45,'every level has its own name');
for(const L of LEVELS){ const cfg=X.campCfg(L), a=newGame(cfg), sol=L.sol.map(v=>[v>>1,v&1]), e=X.replay(a,sol); ok(e&&e.won&&e.shots<=L.limit,`${L.id}: the stored solution wins`); ok(L.par<=L.limit&&L.par>=1,`${L.id}: target within the limit`); eq(X.fingerprint(newGame(X.campCfg(L))),X.fingerprint(a),`${L.id}: the same every attempt`); ok(L.tip&&a.goals.every(g=>g.n>0),`${L.id}: goals are on the board`);
  if(L.R.fruit&&!L.R.trick) eq(counts(a).fruit,L.R.fruit,`${L.id}: all its fruit`); if(L.R.cork) eq(counts(a).cork,L.R.cork,`${L.id}: all its corks`);
  if(L.R.trick){ const all=X.trickSolutions(a,{step:1,max:9}), dir=X.trickSolutions(a,{step:1,direct:true,max:0}); ok(all.n>=1&&all.n<=2,`${L.id}: one or two solutions (${all.n})`); eq(dir.n,0,`${L.id}: none without a bounce`); } }
{ // the person bot, fresh noise: win rates hold (these are the grading numbers, re-measured)
  const rep=JSON.parse(fs.readFileSync(path.join(__dirname,'..','tools','grade_report.json'),'utf8')); for(const id of ['c1','c5','c13','p5','p12','w3','w12']){ const L=X.levelById(id), o=rep.find(r=>r.id===id); let w=0; const N=Q?30:100; for(let k=0;k<N;k++){ const p=X.personPlay(X.campCfg(L),'re'+k); if(p.won&&p.shots<=L.limit) w++; } ok(Math.abs(w/N-o.rep.rate)<(Q?.25:.14),`${id}: person bot wins ${(w/N*100).toFixed(0)}% (graded ${o.rep.rate*100|0}%)`); } }
sec('the solver');
{ const L=X.levelById('c1'), st=newGame(X.campCfg(L)), r=X.solve(cloneSt(st),{width:36,step:4,exactStep:true}); ok(r.win&&X.replay(st,r.path).won,'finds a real win'); 
  // near the end of won games the hint must never claim a level is lost
  let wrong=0, n=0; for(const L of LEVELS.filter(l=>!l.R.trick&&l.R.rows<9).slice(0,Q?6:16)){ const s=newGame(X.campCfg(L)), sol=L.sol.map(v=>[v>>1,v&1]); s.limit=sol.length; for(const [a,w] of sol.slice(0,-2)) shoot(s,a,w); if(s.over) continue; n++; const r=X.solve(s,{width:1e6,step:1}); if(!r.win) wrong++; } ok(n>4,'positions two shots from a win: '+n); eq(wrong,0,'a hint never says a winnable position is lost');
  const lost=board([[bub(1),bub(2),bub(3),bub(1)]],bub(1),{limit:1}); lost.cur=bub(1); const q=X.solve(lost,{width:1e6,step:1}); eq([q.win,q.proven],[false,true],'and says so when it has tried everything'); }

sec('Classic');
{ const s={diff:'normal',guide:'full',swap:'on',spec:'on',board:'std',ceil:'normal',relaxed:'off'}; eq(X.classicMul(s),1,'plain is ×1'); eq(X.classicMul(Object.assign({},s,{guide:'short',ceil:'fast'})),1.563,'modifiers multiply');
  const run=(seed,n,x)=>{ const st=newGame(X.classicCfg(Object.assign({},s,x),seed)); for(let k=0;k<n&&!st.over;k++) shoot(st,(k*457+13)%AIMS,k%3===0); return st; }; const a=run('q',60), b=run('q',60); eq(X.fingerprint(a),X.fingerprint(b),'same seed and shots, same game'); ok(a.over&&a.ended==='over','wild shooting overflows');
  const nar=newGame(X.classicCfg(Object.assign({},s,{board:'narrow'}),'n')); eq(nar.W,8,'narrow is 8 across'); const rx=run('r',60,{relaxed:'on'}); ok(!rx.lights,'relaxed has no lamps');
  let ok2=true; const st=newGame(X.classicCfg(s,'bot')), rnd=X.rngFor('z'); for(let k=0;k<120&&!st.over;k++){ const m=X.personMove(st,rnd); const f=shoot(st,m.aim,m.swap); if(counts(st).low<4) ok2=false; } ok(ok2,'the board is always topped up'); ok(X.roundOf(st)>=3,'rounds go by ('+X.roundOf(st)+')');
  const j=JSON.parse(JSON.stringify(st)); if(!st.over){ shoot(j,700,0); shoot(st,700,0); eq(X.fingerprint(j),X.fingerprint(st),'a saved game resumes exactly'); }
  eq([X.milestoneXP(1,2),X.milestoneXP(1,3),X.milestoneXP(3,6),X.milestoneXP(1,60)],[0,25,30,200],'round XP: 25, then 30, at most 200 a run'); }

sec('the Daily');
{ const sols=JSON.parse(fs.readFileSync(path.join(__dirname,'daily_solutions.json'),'utf8')), n0=X.dayNum(X.DAILY_START); eq([sols.length,X.DAILY_LIST.length],[728,2184],'two years of dates'); eq(X.weekdayOf(X.DAILY_START),1,'the list starts on a Monday'); let bad=[], goal=0;
  for(let i=0;i<728;i+=Q?13:1){ const d=X.dateOf(n0+i), c=X.dailyCfg(d), e=X.replay(newGame(c),sols[i].map(v=>[v>>1,v&1])); if(!e||!e.won||e.shots>c.limit||c.par>c.limit) bad.push(d); if(newGame(c).goals.some(g=>!g.n)) goal++; } eq([bad,goal],[[],0],'every date has a winning solution within its limit');
  eq(X.dailyFingerprint('2029-03-07').length>0&&X.dailyCfg('2028-12-18').seed,X.dailyCfg('2026-12-21').seed,'after two years the proven levels come round again on the same weekday');
  const pins=path.join(__dirname,'daily_pins.json'), dates=['2026-12-25','2027-06-13'], now=dates.map(X.dailyFingerprint); if(!fs.existsSync(pins)) fs.writeFileSync(pins,JSON.stringify(Object.fromEntries(dates.map((d,i)=>[d,now[i]])))); const p=JSON.parse(fs.readFileSync(pins,'utf8')); dates.forEach((d,i)=>eq(now[i],p[d],'pinned '+d));
  const S=X.defSave(); let r=X.dailyResult(S,'2026-12-22',true,19,900,false,'2026-12-22'); eq(r.xp,40,'20 XP doubled on its day'); eq(X.dailyResult(S,'2026-12-22',true,10,900,false,'2026-12-22'),null,'one scored attempt'); X.dailyResult(S,'2026-12-23',true,3,900,false,'2026-12-24'); eq(S.dstreak.cur,2,'streak'); eq(X.streakNow(S,'2026-12-26'),0,'a missed day ends it');
  eq(X.shareLine('2026-12-22',3,19,22,true,false),'Froth Daily · Tue 22 Dec · 19 shots (target 22) · ★★★','share line'); }

sec('stars, XP, achievements, cosmetics, saves');
{ const S=X.defSave(), L=LEVELS[0]; let r=X.campaignResult(S,L,true,L.limit,true); eq([r.stars,r.xp],[1,6],'goal star'); r=X.campaignResult(S,L,true,L.par,true); eq([r.stars,r.xp],[2,6],'target star added'); r=X.campaignResult(S,L,true,L.limit,false); eq(r.stars,3,'no-hint star on another attempt'); eq(X.campOf(S,L.id).best,L.par,'best shots kept'); ok(X.unlocked(S,LEVELS[1])&&!X.unlocked(S,LEVELS[2])&&!X.unlocked(S,LEVELS[15]),'levels open one by one');
  for(const l of LEVELS) X.campaignResult(S,l,true,1,false); eq(X.totalStars(S),135,'135 stars'); const got=X.checkAch(S,{}); ok(['camp1','camp2','camp3','perf1','perf2','perf3','un10','un25','un45'].every(i=>got.includes(i)),'campaign achievements'); eq(X.ACH.length,28,'28 achievements'); eq(new Set(X.ACH.map(a=>a.id)).size,28,'unique ids');
  for(let l=2;l<=10;l++) ok(X.rewardsAt(l).length>0,'level '+l+' has a reward'); eq(X.LVXP.slice(1).map((v,i)=>v-X.LVXP[i]),[50,100,150,225,300,400,500,650,800],'the shared XP steps');
  for(const k in X.COS) for(const it of X.COS[k]) if(it.req) ok(X.ACH.some(a=>a.id===it.req&&a.reward),`${it.id}: its achievement names the reward`);
  const A=X.defSave(); Object.assign(A.tot,{bank:1,bank2:1,needle:1,clean:1,ice:5,fizz:3,popped:20000,dropped:5000}); Object.assign(A.rec,{bestStreak:10,bestDrop:30,round:20}); A.dclears=100; A.dweek=[1,1,1,1,1,1,1]; const all=X.checkAch(A,{st:{won:true,queue:null,limit:5,shots:5}}); eq(X.ACH.filter(a=>!all.includes(a.id)).map(a=>a.id).filter(i=>!/^(un|camp|perf)/.test(i)),[],'every other achievement can be earned');
  A.xp=49; A.hints=5; const u=X.addXP(A,60); eq([u.after,A.hints],[2,6],'a level-up gives a hint');
  const old=X.loadSave(JSON.stringify({v:1,xp:77,prefs:{contrast:true},rec:{games:3}})); eq([old.xp,old.prefs.aim,old.prefs.contrast,old.rec.games,old.rec.round,old.look.skin],[77,'drag',true,3,0,'soda'],'an old save missing new fields loads'); eq(X.loadSave('garbage').xp,0,'a broken save starts fresh');
  eq(X.parseBackup('x '+X.backupPlain(S)+' y').xp,S.xp,'backup round trip'); eq(X.parseBackup('nope'),null,'a wrong code is refused'); }

sec('Arcade contract and translations');
{ const S=X.defSave(), s=X.summary(S); eq(Object.keys(s),['v','game','ver','level','maxLevel','xp','xpLevel','xpNext','ach','hi','last'],'summary fields'); eq(s.hi.map(h=>h[0]),['Best Classic round','Campaign stars','Biggest drop'],'highlights'); const P=X.applyShared(S,{set:{sfx:false,cb:true},name:'A'}); eq([P.sfx,P.cb,P.name,S.sfx],[false,true,'A',true],'shared settings apply in memory only');
  const src=['app.html','engine.js','solver.js','core.js','daily.js','levels_campaign.js','levels_daily.js'].map(f=>fs.readFileSync(path.join(__dirname,'..','src',f),'utf8')).join('\n');
  ok(/location\.replace\(url\)/.test(src)&&!/location\.href\s*=/.test(src),'leaves with location.replace'); ok(src.includes("'#game-settings'"),'handles #game-settings'); ok(!/serviceWorker/.test(src),'no service worker'); ok(!/https?:\/\/(?!www\.w3\.org)/.test(src),'no outside addresses'); ok(!/ARCADE_KEY\s*,\s*JSON/.test(src),'never writes arcade.v1'); ok(!/quintessence/i.test(src),'nothing left over from the template'); ok(!/puzzle bobble|bust-a-move|bubble bobble/i.test(src),'no other game\'s name');
  const rows=new Function(['i18n_0_ui.js','i18n_1_game.js'].map(f=>fs.readFileSync(path.join(__dirname,'..','src',f),'utf8')).join('\n')+';return I18N_ROWS')(); eq(rows.filter(r=>r.length!==5||r.some(c=>!c)).map(r=>r[0]),[],'every translation row is complete'); const ph=s=>(s.match(/\{\d\}/g)||[]).sort().join(); eq(rows.filter(r=>r.some(c=>ph(c)!==ph(r[0]))).map(r=>r[0]),[],'placeholders match in every language'); }
const r=res(); console.log(`\n${r.pass} passed, ${r.fail} failed in ${((Date.now()-t0)/1000).toFixed(0)} s`); process.exit(r.fail?1:0);
