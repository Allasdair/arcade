// node tests/run.js   (QUICK=1 for a short run, REPORT=1 to print pool sizes and par results)
// Patterns, presses, solver, grading, modes, core, the Arcade contract and the translations. Node only.
const fs=require('fs'), path=require('path'), vm=require('vm');
const {load,ok,eq,res}=require('./lib.js');
const X=load(), QUICK=!!process.env.QUICK, t0=Date.now();
const ROOT=path.join(__dirname,'..'), SRC=path.join(ROOT,'src');
const sec=n=>console.log(`· ${n}`);
// two Dailies pinned by fingerprint: if these change, the same date no longer gives everyone the same board
const PIN={'2026-12-22':'5x5|x|normal|5|1dgqrdd','2027-06-06':'5x5|plus|c|expert|19|pm8oe9'};
const ALL_BOARDS=[...X.CLASSIC_BOARDS,...X.CLASSIC_SHAPES], nums=s=>[...s].map(Number), sum=a=>a.reduce((x,y)=>x+y,0);
const COMBOS=ALL_BOARDS.flatMap(board=>X.patsFor(board).flatMap(pat=>[0,1].map(col=>({board,pat,col}))));

sec('patterns');
{ // worked out again here from geometry, not from the engine's offset tables
  const near=(pat,W,H,a,b)=>{ const ax=a%W, ay=(a/W)|0, bx=b%W, by=(b/W)|0, dx=Math.abs(ax-bx), dy=Math.abs(ay-by);
    if(pat==='plus') return dx+dy===1; if(pat==='x') return dx===1&&dy===1; if(pat==='knight') return dx*dy===2;
    if(pat==='hex') return Math.abs(Math.hypot(ax+(ay%2)/2-bx-(by%2)/2,(ay-by)*Math.sqrt(3)/2)-1)<1e-6;
    return Math.min(dx,W-dx)+Math.min(dy,H-dy)===1; };
  const wrong=[]; let sets=0;
  for(const board of [...new Set([...ALL_BOARDS,...X.LEVELS.map(L=>L.board)])]) for(const pat of X.patsFor(board)){ const {W,H,cells}=X.boardOf(board), t=X.togglesOf(board,pat), inb=new Set(cells);
    for(let i=0;i<W*H;i++){ const want=inb.has(i)?cells.filter(j=>j===i||near(pat,W,H,i,j)):[], got=[...(t[i]||[])].sort((a,b)=>a-b); sets++; if(JSON.stringify(got)!==JSON.stringify(want)) wrong.push(`${board} ${pat} ${i}`); } }
  eq(wrong.slice(0,5),[],`${sets} toggle sets are right, edges, seams and gaps included`); }

sec('presses, undo, twists');
{ const rnd=X.rngFor('presses'); let order=true, undo=true, mod=true, count=true;
  for(const c of COMBOS){ const p=X.genBoard('T',c,'normal'), {cells}=X.boardOf(p.board), k=X.statesOf(p), base=nums(p.start), seq=Array.from({length:8},()=>cells[Math.floor(rnd()*cells.length)]);
    const run=s=>{ const a=base.slice(); for(const i of s) X.presses0(a,p,i,1); return a.join(''); }; if(run(seq)!==run(seq.slice().reverse())) order=false; if(run(Array(k).fill(seq[0]))!==p.start) mod=false;
    const st=X.newGame(p), snaps=[]; for(const i of seq){ snaps.push(st.cells.join('')); if(!X.press(st,p,i)) break; if(st.won) break; } if(st.won) continue;
    while(X.canUndo(st)){ X.undo(st,p); if(st.cells.join('')!==snaps.pop()) undo=false; if(st.won) break; } if(!st.won&&(st.presses!==16||st.undos!==8)) count=false; }
  ok(order,'the order of presses never matters'); ok(mod,'two presses on a cell cancel out, three in Colour'); ok(undo,'undo restores every earlier board'); ok(count,'every undo counts as a press');
  const one={board:'3x3',pat:'plus',col:0,grade:'easy',start:'010111010',min:1,par:2}, st=X.newGame(one); X.press(st,one,4); ok(st.won&&st.presses===1,'the last light off wins'); ok(!X.press(st,one,0)&&!X.canUndo(st),'nothing more after a win');
  const lim=X.newGame(one,{limit:1}); X.press(lim,one,0); ok(lim.lost&&!lim.won,'out of presses loses'); const exact=X.newGame(one,{limit:1}); X.press(exact,one,4); ok(exact.won&&!exact.lost,'a win on the last press is a win');
  const nu=X.newGame(one,{noundo:true}); X.press(nu,one,0); ok(!X.canUndo(nu)&&X.undo(nu,one)===null,'no undo'); const h=X.boardOf('heart9'), hole=h.W*h.H>h.cells.length?[...Array(h.W*h.H).keys()].find(i=>!h.cells.includes(i)):-1; ok(X.press(X.newGame(X.genBoard('h',{board:'heart9',pat:'plus',col:0},'easy')),{board:'heart9',pat:'plus',col:0},hole)===null,'a gap in a shape cannot be pressed'); }

sec('solver');
{ // brute force: every set of presses, fewest for each reachable board
  const brute=(board,pat)=>{ const {W,H}=X.boardOf(board), n=W*H, t=X.togglesOf(board,pat).map(a=>a.reduce((m,i)=>m|1<<i,0)), best=new Uint8Array(1<<n).fill(255), v=new Int32Array(1<<n), pc=new Uint8Array(1<<n); best[0]=0;
    for(let m=1;m<1<<n;m++){ const low=31-Math.clz32(m&-m); v[m]=v[m&(m-1)]^t[low]; pc[m]=pc[m&(m-1)]+1; if(pc[m]<best[v[m]]) best[v[m]]=pc[m]; } return best; };
  let bad=0, n=0, unsolv=0; for(const board of ['3x3','4x4']) for(const pat of X.patsFor(board)){ const best=brute(board,pat), N=X.boardOf(board).cells.length, step=board==='4x4'&&QUICK?37:1;
    for(let b=0;b<1<<N;b+=step){ const s=X.solve(Array.from({length:N},(_,i)=>b>>i&1),{board,pat,col:0}); n++; if(!s) unsolv++; if((s?s.min:255)!==best[b]) bad++; } }
  eq(bad,0,`${n} boards up to 4×4 (${unsolv} of them can't be cleared): the fewest presses match brute force`);
  // 5×5 against every one of the 2^25 press sets, for a few boards at once
  { const pats=QUICK?['plus']:['plus','x','hex','knight'], miss=[]; for(const pat of pats){ const t=X.togglesOf('5x5',pat).map(a=>a.reduce((m,i)=>m|1<<i,0)), rnd=X.rngFor('b5'+pat), want=new Map(); while(want.size<40){ let v=0; for(let i=0;i<25;i++) if(rnd()<.5) v^=t[i]; want.set(v,99); }
      const flag=new Uint8Array(1<<16); for(const v of want.keys()) flag[v&65535]=1; let v=0, w=0, g=0; for(let m=1;m<1<<25;m++){ const b=31-Math.clz32(m&-m), bit=1<<b; g^=bit; v^=t[b]; w+=g&bit?1:-1; if(flag[v&65535]&&want.has(v)&&w<want.get(v)) want.set(v,w); }
      for(const [b,min] of want) if(X.solve(Array.from({length:25},(_,i)=>b>>i&1),{board:'5x5',pat,col:0}).min!==min) miss.push(pat); } eq(miss,[],`random 5×5 boards (${pats.join(', ')}) match brute force`); }
  // Colour 3×3: all 3^9 press counts
  { let off=0; for(const pat of X.patsFor('3x3')){ const p={board:'3x3',pat,col:1}, best=new Map(); for(let m=0;m<19683;m++){ const c=Array(9).fill(0); let q=m, w=0; for(let i=0;i<9;i++){ const d=q%3; q=(q-d)/3; if(d){ w+=d; X.presses0(c,p,i,3-d); } } const k=c.join(''); if(!best.has(k)||best.get(k)>w) best.set(k,w); }
      for(const [k,w] of best) if(X.solve(nums(k),p).min!==w) off++; } eq(off,0,'every Colour 3×3 board matches brute force'); }
  eq(['4x4','5x5','6x6','7x7','9x9'].map(b=>X.nullDim(b,'plus',0)),[4,2,0,0,8],'known null spaces of Plus');
  let clears=0, tot=0, hint=0; for(const c of COMBOS) for(const g of X.GRADES) for(let s=0;s<(QUICK?1:3);s++){ const p=X.genBoard('S'+s,c,g); if(!p){ ok(false,`${X.comboKey(c)} ${g} makes a board`); continue; } tot++;
    const a=nums(p.start); X.solve(a,p).x.forEach((v,i)=>{ if(v) X.presses0(a,p,i,v); }); if(a.every(v=>!v)&&p.par>p.min&&X.gradeFor(p.min,X.CEIL[X.comboKey(p)])===g) clears++;
    const st=X.newGame(p); let k=0; while(!st.won&&k<200){ X.press(st,p,X.hintCell(st,p).cell); k++; } if(k===p.min) hint++; }
  eq(clears,tot,`${tot} generated boards: solvable, right grade, par above the minimum`); eq(hint,tot,'following hints clears each in exactly the fewest presses'); }

sec('grading and par');
{ const N=QUICK?40:200, small=[], pools={}; for(const c of COMBOS) for(const g of X.GRADES){ const s=new Set(); for(let k=0;k<Math.min(N,60);k++){ const p=X.genBoard('P'+k,c,g); if(p) s.add(p.start); } pools[X.comboKey(c)+' '+g]=s.size; if(s.size<5) small.push(`${X.comboKey(c)} ${g} ${s.size}`); }
  eq(small,[],`every board × pattern × Colour × grade (${Object.keys(pools).length}) has a pool of boards`); const low=Object.entries(pools).filter(e=>e[1]<25); console.log('  fewest different boards in '+Math.min(N,60)+' tries: '+(low.map(e=>e.join(': ')).join(', ')||'all 25 or more'));
  const rate={}; for(const b of X.CLASSIC_BOARDS) for(const g of X.GRADES){ let hit=0, nul=0; for(let k=0;k<N*2;k++){ const p=X.genBoard('C'+k,{board:b,pat:'plus',col:0},g), a=X.chaseBot(p); if(!a) nul++; else if(a.length<=p.par) hit++; } rate[b+' '+g]=Math.round(hit/N/2*100); if(nul) ok(false,`${b} ${g}: the chasing table failed ${nul} times`); }
  const all=X.GRADES.map(g=>Math.round(sum(X.CLASSIC_BOARDS.map(b=>rate[b+' '+g]))/6)); ok(all.every(v=>v>=40),`a chasing player makes par on at least 40% of Plus boards in every grade (${all.join(', ')}%)`);
  ok(Object.values(rate).every(v=>v>=33),'and on at least a third at every single size'); console.log('  par by size: '+X.CLASSIC_BOARDS.map(b=>`${b} ${X.GRADES.map(g=>rate[b+' '+g]).join('/')}`).join(', ')); }

sec('Daily');
{ const d0=X.dayNum('2026-12-21'), day=k=>new Date((d0+k)*864e5).toISOString().slice(0,10), Y=load(), days=QUICK?30:120; let same=true, table=true; const seen=new Set();
  for(let k=0;k<days;k++){ const d=day(k), a=X.dailyBoard(d), b=Y.dailyBoard(d), w=X.DAILY_TABLE[X.weekdayOf(d)]; if(JSON.stringify(a)!==JSON.stringify(b)) same=false; if(a.pat!==w.pat||a.col!==w.col||a.grade!==w.grade||(w.board?a.board!==w.board:!X.CLASSIC_SHAPES.includes(a.board))||!X.solve(nums(a.start),a)) table=false; seen.add(X.comboKey(a)+a.start); }
  ok(same,`${days} days: the same date gives the same board`); ok(table,'the weekday table holds and every board can be cleared'); ok(seen.size>=days-1,`${seen.size} different boards in ${days} days`); eq(new Set([4,11,18,25,32].map(k=>X.dailyRecipe(day(k)).board)).size,5,'five Fridays, five shapes');
  for(const d of Object.keys(PIN)) eq(X.dailyFingerprint(d),PIN[d],'pinned Daily '+d);
  const D='2026-12-22', p=X.dailyBoard(D), S=X.defSave(), r=X.dailyResult(S,D,true,60000,p.par,false,D); eq([r.xp,S.daily.stars,S.dstreak.cur],[40,3,1],'on its own day: 40 XP and 3 stars'); eq(X.dailyResult(S,D,true,1,1,false,D),null,'only one scored attempt');
  eq(X.dailyResult(S,'2026-12-23',true,1,99,true,'2026-12-25').xp,20,'later: 20 XP'); eq([S.dstreak.cur,X.streakNow(S,'2026-12-24'),X.streakNow(S,'2026-12-26')],[2,2,0],'streak'); const L=X.defSave(), l=X.dailyResult(L,D,false,1,3,false,D); eq([l.xp,L.daily.scored,L.dclears||0],[0,true,0],'giving up uses the attempt');
  eq(X.shareLine(D,9,[1,1,0],true,true),`Gridlight Daily · Tue 22 Dec · X 5×5 · 9 presses (min ${p.min}) · ★★☆ · assisted`,'share line'); }

sec('campaign');
{ eq([X.LEVELS.length,X.CAMPS.map(c=>c.name)],[45,['Spark','Glow','Blaze']],'45 levels in three campaigns'); const bad=[]; for(const L of X.LEVELS){ const p=X.slimP(L), s=X.solve(nums(L.start),p); if(!s||s.min!==L.min||L.par<L.min){ bad.push(L.id); continue; }
    const st=X.newGame(p,X.levelCfg(L)); let k=0; while(!st.won&&!st.lost&&k++<200) X.press(st,p,X.hintCell(st,p).cell); if(!st.won||st.presses!==L.min) bad.push(L.id+' play'); } eq(bad,[],'every level can be cleared within its own rules'); eq(new Set(X.LEVELS.map(L=>L.board+L.pat+L.start)).size,45,'no board is used twice');
  const cfg=t=>X.levelCfg(X.LEVELS.find(L=>L.twist===t)||{}); ok(cfg('exact').limit>0&&cfg('noundo').noundo&&cfg('dark').dark,'exact, no undo and dark levels all exist');
  const S=X.defSave(), at=(c,n)=>X.LEVELS.find(L=>L.camp===c&&L.n===n), A=at(0,1); ok(X.unlocked(S,A)&&!X.unlocked(S,at(0,2)),'only level 1 is open at first'); let r=X.campaignResult(S,A,true,A.par+5,false); eq([r.stars,r.fresh],[2,[0,2]],'over par: two stars'); r=X.campaignResult(S,A,true,A.par,true); eq([r.stars,r.fresh],[3,[1]],'stars build up across attempts'); eq(X.campaignResult(S,at(0,2),false,1,false).stars,0,'no clear, no stars');
  for(let n=2;n<=15;n++) r=X.campaignResult(S,at(0,n),true,1,false); ok(r.finished&&X.campOpen(S,1)&&!X.campOpen(S,2),'level 15 opens the next campaign'); }

sec('saves, XP, records, hints, achievements, cosmetics, backup');
{ const S=X.loadSave(JSON.stringify({v:1,xp:120,ach:{g_easy:1},rec:{by:{'5x5|plus':{wins:3}}}})); eq([S.xp,S.rec.by['5x5|plus'].wins,S.hints,X.levelOf(S.xp)],[120,3,5,2],'an old save gains the new fields'); ok(S.look.theme&&S.prefs&&S.daily&&S.dstreak,'and every section'); ok(X.loadSave('{broken').xp===0,'a broken save starts fresh');
  const p=X.genBoard('run',{board:'6x6',pat:'knight',col:1},'hard'), st=X.newGame(p); X.press(st,p,3); X.press(st,p,8); X.undo(st,p); const S1=X.defSave(); S1.run={mode:'classic',p,st}; eq(X.loadSave(JSON.stringify(S1)).run,JSON.parse(JSON.stringify(S1.run)),'a game in progress comes back exactly');
  eq(X.LVXP,[0,50,150,300,525,825,1225,1725,2375,3175],"Sweep's first 10 steps"); const S2=X.defSave(); S2.hints=2; const u=X.addXP(S2,160); eq([u.before,u.after,u.hints,S2.hints],[1,3,2,4],'a hint for each level-up'); eq([2,3,4,5,6,7,8,9,10].filter(l=>!X.rewardsAt(l).length),[],'a reward at every level 2–10');
  eq([...X.GRADES.map(g=>X.classicXP(g,false)),X.classicXP('normal',true)],[10,15,22,30,8],'Classic XP, half when assisted'); eq([X.winStars(true,9,9,false),X.winStars(true,10,9,true),X.winStars(false,1,9,false)],[[1,1,1],[1,0,0],[0,0,0]],'stars');
  const S3=X.defSave(); S3.hints=1; X.refreshHints(S3,'a'); eq(S3.hints,5,'hints refill to 5'); ok(X.useHint(S3,3)&&!X.useHint(S3,3)&&S3.hints===2,'the solution needs 3 hints'); S3.hints=12; X.refreshHints(S3,'b'); eq(S3.hints,12,'extras are kept');
  const S4=X.defSave(), q={board:'5x5',pat:'plus',col:0,grade:'hard',start:'',min:9,par:21}; X.recordClassic(S4,q,true,300,true,true); X.recordClassic(S4,q,true,200,false,true); X.recordClassic(S4,q,false,1,false,false); const r=S4.rec.by['5x5|plus']; eq([r.wins,r.bt,r.perf,S4.rec.cur,S4.rec.best],[2,200,1,0,2],'records count unassisted times and Perfects only');
  const S5=X.defSave(); X.countClear(S5,q,true,false); const got=X.checkAch(S5,{mode:'classic',won:true,p:q,time:1000,presses:9,perfect:true,assisted:false}); ok(['g_hard','p_hard','a_hard','quick'].every(i=>got.includes(i)),'achievements: '+got.join(' ')); eq(X.checkAch(X.defSave(),{practice:true,won:true,p:q}),[],'practice earns none');
  const all=X.COS_KINDS.flatMap(([k])=>X.COS[k]); eq([X.ACH.length,new Set(X.ACH.map(a=>a.id)).size,all.length],[42,42,31],'42 achievements, 31 cosmetics'); ok(all.filter(i=>i.req).every(i=>X.ACH.some(a=>a.id===i.req)),'every unlock points at a real achievement'); ok(X.COS_KINDS.every(([k])=>X.owned(X.defSave(),X.COS[k][0])),'every category has a free one');
  const S6=X.defSave(); S6.xp=777; S6.name='Zoë'; const code=X.backupPlain(S6); ok(code.startsWith('GRIDLIGHT1.'),'backup prefix'); eq(X.parseBackup('my code: '+code+' end'),JSON.parse(JSON.stringify(S6)),'backup round trip'); ok(X.parseBackup('NONOGRAMS1.e30=')===null&&X.parseBackup('GRIDLIGHT1.e30=')===null,'other codes are refused'); }

sec('Arcade contract and translations');
{ const store={m:{},get(k){ return this.m[k]??null; }}; store.m['arcade.v1']=JSON.stringify({v:1,name:'Tester',set:{appearance:'dark',motion:false,sfx:false,music:false,haptics:false,fullscreen:true,cb:true,lefty:true,lang:'de'}});
  const S=X.defSave(), P=X.applyShared(S,X.readArcade(store)); eq(X.SHARED.map(k=>P[k]),['dark',false,false,false,false,true,true,true,'de'],'shared settings come from arcade.v1'); eq([P.name,S.appearance],['Tester','system'],'so does the name; the save itself is untouched');
  const sm=X.summary(S); eq(Object.keys(sm),['v','game','ver','level','maxLevel','xp','xpLevel','xpNext','ach','hi','last'],'summary has every field'); eq([sm.game,sm.maxLevel,sm.ach.length],['gridlight',10,42],'summary values');
  const app=fs.readFileSync(path.join(SRC,'app.html'),'utf8'), keys=[...app.matchAll(/store\.set\(([^,]+),/g)].map(m=>m[1].trim()); ok(keys.length&&keys.every(k=>k==='KEY'||k==='SUMKEY'),'the page writes only its save and its summary'); eq([X.KEY,X.SUMKEY],['gridlight.v1','arcade.summary.gridlight'],'storage keys');
  ok(/ARCADE_HOME='\.\.\/index\.html', ARCADE_PREFS='\.\.\/index\.html#prefs'/.test(app),'Arcade links'); ok(/function leaveTo\(url\)\{[^}]*location\.replace\(url\)/.test(app)&&!/location\.href\s*=|location\.assign\(/.test(app),'navigation uses location.replace'); ok(/location\.hash==='#game-settings'/.test(app),'#game-settings'); ok(/id="arcadeBtn"/.test(app)&&/id="settingsBtn"/.test(app),'#arcadeBtn and #settingsBtn'); ok(!/serviceWorker/.test(app)&&!/https?:\/\/(?!www\.w3\.org)/.test(app),'no service worker, no outside URLs'); ok(!/nonogram|sudoku/i.test(app),'nothing left over from another game');
  const a=path.join(ROOT,'dist','gridlight','index.html'); if(fs.existsSync(a)){ const h=fs.readFileSync(a,'utf8'); ok(/window\.__ARCADE__=1/.test(h)&&/href="\.\.\/fonts\.css"/.test(h)&&/Content-Security-Policy/.test(h)&&!/__DEMO__=1/.test(h),'Arcade build: flag, shared fonts, content policy'); console.log(`  Arcade build: ${(Buffer.byteLength(h)/1024).toFixed(0)} KB`); }
  const code=fs.readdirSync(SRC).filter(f=>/^i18n.*js$/.test(f)).sort().map(f=>fs.readFileSync(path.join(SRC,f),'utf8')).join('\n'), rows=vm.runInNewContext(code+';I18N_ROWS',{}), ph=t=>(t.match(/\{\d\}/g)||[]).sort().join();
  eq(rows.filter(r=>r.length!==5||r.some(t=>!t)).map(r=>r[0]),[],`${rows.length} translation rows are complete`); eq(rows.filter(r=>r.some(t=>ph(t)!==ph(r[0]))).map(r=>r[0]),[],'and keep their placeholders'); const n={}; rows.forEach(r=>n[r[0]]=(n[r[0]]||0)+1); eq(Object.keys(n).filter(k=>n[k]>1),[],'no row appears twice'); }

const r=res(); console.log(`\n${r.fail?'FAILED':'ok'}: ${r.pass} passed, ${r.fail} failed · ${((Date.now()-t0)/1000).toFixed(1)} s`); process.exit(r.fail?1:0);
