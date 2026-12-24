// node tests/run.js [engine|worlds|levels|save]   (no browser needed)
const {load,ok,eq,res}=require('./lib.js'); const fs=require('fs'), path=require('path'); const X=load(), ONLY=process.argv[2]||'', t0=Date.now();
const {U,COLS,FIELD}=X, SRC=path.join(__dirname,'..','src');
// a small hand-made world, so each rule can be checked on its own
let nT=0; function toy(lanes,cfg){ const c=Object.assign({mode:'classic',seed:'toy'+(++nT),rows:lanes.length-1,d:0,lives:3,mult:1,country:'mixed',littles:0,pickups:false,diff:'easy'},cfg||{}), W=X.worldFor(c); W.lane=r=>r<0?null:r<lanes.length?lanes[r]:null; W.littles=[]; W.top=lanes.length-1; W.littlesAt=()=>[]; W.pickupsAt=()=>[]; return {c,W,st:X.newRun(c)}; }
const G=()=>({t:'grass',block:[]}), run=(st,n,at)=>{ for(let i=0;i<n;i++) X.step(st,at&&at[i]?[at[i]]:[]); return st; };
const parts={
engine(){
  { const {st}=toy([G(),G(),G()]); X.step(st,['u']); ok(!!st.hop,'a hop starts at once'); run(st,X.HOP); eq([st.row,X.xCol(st.x),st.hop],[1,4,null],'a hop lasts 8 ticks and lands one row up'); X.step(st,['l']); run(st,X.HOP); eq(X.xCol(st.x),3,'left hops one cell left'); X.step(st,['r']); run(st,X.HOP); X.step(st,['d']); run(st,X.HOP); eq([st.row,X.xCol(st.x)],[0,4],'right and back undo it'); eq([st.stats.hops,st.stats.back],[4,1],'hops and backward hops are counted'); }
  { const {st}=toy([G(),{t:'grass',block:[4]},G()]); X.step(st,['u']); run(st,20); eq(st.row,0,'a bush stops you'); for(let i=0;i<12;i++){ X.step(st,['l']); run(st,12); } ok(st.x>=0&&X.xCol(st.x)===0,'you can\'t leave the side on grass'); }
  { const road={t:'road',dir:1,sp:16,loop:20*U,items:[{o:0,w:2*U}]}, {st}=toy([G(),road,G()]); X.step(st,['u']); run(st,1200); ok(st.stats.lost>=1&&st.lives===3-st.stats.lost,'standing in the road costs a life'); eq(st.row,0,'and puts you back on the last grass'); }
  { const river={t:'river',dir:1,sp:16,loop:40*U,items:[{o:3*U,w:3*U}]}, {st}=toy([G(),river,G()]); X.step(st,['u']); run(st,X.HOP); const x=st.x; run(st,60); ok(st.row===1&&st.x>x,'a raft carries you'); run(st,1200); eq([st.stats.lost,st.row],[1,0],'drifting off the side costs a life'); }
  { const river={t:'river',dir:1,sp:0,loop:40*U,items:[{o:20*U,w:2*U}]}, {st}=toy([G(),river,G()]); X.step(st,['u']); run(st,X.HOP+X.TUMBLE_T+5); eq([st.stats.lost,st.row],[1,0],'open water is a splash'); }
  { const L={t:'rail',dir:1,per:600,off:0}, C=[0,1,2].map(s=>{ let n=0; for(let t=0;t<600;t++) if(X.railState(L,t)===s) n++; return n; }); eq(C[1],X.WARN,'the lights flash for a second and a half'); let hit=0, early=0; for(let t=0;t<600;t++) if(X.laneHits(L,X.colX(4),t)){ hit++; if(X.railState(L,t)!==2) early++; } ok(hit>0&&early===0,'a train never hits before its lights have flashed'); }
  { const farm={t:'farm',dir:1,sp:20,walk:60,stop:60,loop:14*U,items:[{o:0,w:U},{o:5*U,w:U}]}, {st}=toy([G(),farm,G()]); X.step(st,['u']); run(st,2000); eq(st.stats.lost,0,'sheep never hurt you'); }
  { const pads={t:'pads',pads:[...Array(COLS).keys()]}, {st}=toy([G(),pads,G()]); X.step(st,['u']); run(st,X.HOP+X.PAD_SINK-10); eq([st.row,st.stats.lost],[1,0],'a lily pad holds for a moment'); run(st,20); eq(st.stats.lost,1,'then it sinks'); }
  eq(X.fmtTime(75),'1:15','times read as m:ss'); eq(X.fmtNum(1234567),'1,234,567','numbers get separators');
  { const c=X.levelCfg(X.LEVEL_BY.r3), ins=[]; const R=X.rngFrom('replay'); for(let i=0;i<1500;i++) ins.push(R()<.05?[['u','u','u','l','r','d'][X.rint(R,6)]]:[]); const a=X.newRun(c), b0=X.newRun(c); ins.forEach(i=>X.step(a,i)); ins.slice(0,700).forEach(i=>X.step(b0,i)); const b=X.snapshot(b0); ins.slice(700).forEach(i=>X.step(b,i)); eq(X.snapshot(a),X.snapshot(b),'a run saved half way and resumed ends exactly the same'); }
  { const c=X.classicCfg('normal','endless',{}); c.seed='dawn'; const st=X.newRun(c); X.step(st,['u']); let n=0; while(st.phase==='play'&&n++<60*400) X.step(st,[]); ok(st.phase==='over'&&n>60*10,`The Long Way Home: standing still ends the run, but not before 10 seconds (${(n/60).toFixed(0)} s, ${st.how})`); }
},
worlds(){ // every crossing has a safe way home, and following it really works
  for(const id of X.DIFF_IDS) for(const country of ['mixed','roads','rivers','rails']){ let bad=[], pocket=0, ms=0; const N=14; for(let s=0;s<N;s++){ const d=X.DIFFS[id].d, cfg={seed:'q'+s,rows:35,d,country,littles:X.TUNE.littles[d][0],lives:3,pickups:false}, a=Date.now(), W=X.worldFor(cfg); ms=Math.max(ms,Date.now()-a);
      const st=X.newRun(cfg); let i=0; while(st.phase==='play'&&st.tick<W.perfect+200&&!st.stats.lost){ const ins=[]; while(i<W.path.length&&W.path[i][0]===st.tick) ins.push(W.path[i++][1]); X.step(st,ins); } if(st.phase!=='done'||st.stats.lost) bad.push(s);
      for(const L of W.lanes) if(L.t==='grass'&&L.block&&L.block.length>5) pocket++; }
    ok(!bad.length,`${id} ${country}: the checked route gets everyone home unhurt (bad: ${bad})`); ok(!pocket,`${id} ${country}: grass stays open`); ok(ms<1500,`${id} ${country}: made in ${ms} ms at most`); }
  { const c={seed:'same',rows:35,d:1,country:'mixed',littles:3,lives:3}, a=JSON.stringify(X.makeWorld(c).lanes), b=JSON.stringify(X.makeWorld(c).lanes); ok(a===b,'the same seed makes the same crossing'); }
},
levels(){
  eq(X.LEVELS.length,45,'45 levels'); for(const L of X.LEVELS){ const D=X.LEVEL_DATA[L.id]; ok(D&&D.par>0,`${L.id} has a par`); if(!D) continue; const c=X.levelCfg(L), W=X.worldFor(c); ok(L.quiet||D.par*60>=W.perfect*2,`${L.id}: par ${D.par} s is at least twice the fastest checked route (${(W.perfect/60).toFixed(0)} s)`); if(!L.quiet&&D.median) ok(D.par>=D.median,`${L.id}: par ${D.par} s is no shorter than a casual player's median ${D.median} s`); eq(W.littles.length,L.littles,`${L.id}: little ones`); }
  for(const id of ['v10','r10','c10']){ const L=X.LEVEL_BY[id], D=X.LEVEL_DATA[id], st=X.newRun(X.levelCfg(L)); for(const d of D.ans){ X.step(st,[d]); run(st,16); } eq([st.phase,st.stats.lost],['done',0],`${id}: the stored answer works`); ok(D.par>D.ans.length,`${id}: par ${D.par} hops leaves room over the best ${D.ans.length}`); }
  { const st=X.newRun(X.levelCfg(X.LEVEL_BY.v10)), a=st.tt; run(st,300); eq(st.tt,a,'Quiet Road: nothing moves while you wait'); }
  for(let i=0;i<7;i++){ const date=X.dayDate(X.dayNum('2026-12-28')+i), c=X.dailyCfg(date); ok(X.parOf(c)>0&&X.parOf(c)<=180,`Daily ${X.WD[X.weekdayOf(date)]}: par ${X.parOf(c)} s`); }
  { // Dailies already played must never change: pinned worlds
    const f=path.join(__dirname,'daily_pins.json'), hash=s=>{ let h=5381; for(let i=0;i<s.length;i++) h=(h*33^s.charCodeAt(i))>>>0; return h; }, now={}; for(let i=0;i<7;i++){ const date=X.dayDate(X.dayNum('2026-12-28')+i), W=X.worldFor(X.dailyCfg(date)); now[date]=hash(JSON.stringify([W.lanes,W.littles])); } if(process.argv.includes('--pin')||!fs.existsSync(f)) fs.writeFileSync(f,JSON.stringify(now,null,1)); eq(now,JSON.parse(fs.readFileSync(f,'utf8')),'Daily crossings match tests/daily_pins.json'); }
},
save(){
  const S=X.loadSave(null,false), R=(o)=>Object.assign({ok:true,ticks:600,lost:0,back:0,hops:30,rows:20,rivers:2,rafts:2,runMax:2,flash:0,beetles:1,allBeetles:1,littles:1,total:1,score:1000,how:''},o);
  eq([X.levelOf(0),X.levelOf(50),X.levelOf(99999)],[1,2,10],'levels'); ok(X.unlocked(S,'v1')&&!X.unlocked(S,'v2')&&!X.unlocked(S,'r1'),'only the first level is open'); const i=X.campaignResult(S,X.LEVEL_BY.v1,R()); ok(X.unlocked(S,'v2')&&X.campStars(S,'v1')===3&&i.xp===18,`${i.xp} XP: three stars pay 6 XP each in Village, once`); eq(X.campaignResult(S,X.LEVEL_BY.v1,R()).xp,0,'and not again');
  { const c=X.classicCfg('normal','medium',{}); const a=X.classicResult(S,c,R()); eq([a.xp,a.newBest],[15,true],'Classic XP and best'); ok(X.checkAch(S,{mode:'classic',cfg:c,res:R()}).includes('h_normal'),'achievements'); const m=X.classicCfg('normal','medium',{night:'on'}); X.classicResult(S,m,R({score:9999})); eq(X.recOf(S,'normal','medium').score,1000,'modified runs don\'t touch the plain best'); }
  { const d='2026-12-28', a=X.dailyResult(S,d,R(),d); ok(a&&a.xp===40,'a Daily pays double on its day'); eq(X.dailyResult(S,d,R(),d),null,'only one scored attempt'); X.dailyResult(S,'2026-12-29',R(),'2026-12-29'); eq(X.streakNow(S,'2026-12-29'),2,'streak'); ok(/^Safe Across Daily · Tue 29 Dec · /.test(X.shareLine('2026-12-29',X.dailyFor(S,'2026-12-29'))),'share line'); }
  { const o=X.parseBackup(X.backupPlain(S)); eq(o.xp,S.xp,'a backup restores'); eq(X.parseBackup('nonsense'),null,'other text is refused'); eq(X.loadSave('{broken',false).xp,0,'a broken save starts fresh'); }
  { const T=X.loadSave(null,false); ok(!X.allCos(T).some(c=>c.id==='frog'),'the secret friend is hidden'); T.stats.rivers=100; ok(X.allCos(T).some(c=>c.id==='frog'),'and joins after 100 rivers'); ok(!/frog/i.test(JSON.stringify([X.ACH,X.summary(X.loadSave(null,false))])),'nothing hints at its name'); }
  eq([X.ACH.length,new Set(X.ACH.map(a=>a.id)).size],[30,30],'30 achievements'); for(const a of X.ACH) if(a.reward) ok(X.COS_KINDS.some(([k])=>X.COS[k].some(c=>c.name===a.reward&&c.req===a.id)),`${a.name} really unlocks ${a.reward}`);
  { // every translation is complete and keeps its {0} slots
    const vm=require('vm'), c={}; vm.createContext(c); vm.runInContext(['i18n_0_ui.js','i18n_1_game.js'].map(f=>fs.readFileSync(path.join(SRC,f),'utf8')).join('\n')+';this.R=I18N_ROWS',c); const seen=new Set(), slots=s=>(s.match(/\{\d\}/g)||[]).sort().join(); for(const r of c.R){ ok(r.length===5&&r.every(x=>x),`translated: ${r[0]}`); ok(r.every(x=>slots(x)===slots(r[0])),`slots: ${r[0]}`); ok(!seen.has(r[0]),`one row only: ${r[0]}`); seen.add(r[0]); }
    const has=t=>seen.has(t); for(const L of X.LEVELS) ok(has(L.tip),`${L.id}: its tip is translated`); }
  { // originality: no other game is named anywhere
    const all=fs.readdirSync(SRC).map(f=>fs.readFileSync(path.join(SRC,f),'utf8')).join('\n'); for(const w of ['frogger','crossy','konami','chicken']) ok(!all.toLowerCase().includes(w),`"${w}" appears nowhere`); }
} };
for(const k of Object.keys(parts)) if(!ONLY||ONLY===k) parts[k]();
const r=res(); console.log(`\n${r.pass} passed, ${r.fail} failed (${((Date.now()-t0)/1000).toFixed(0)} s)`); process.exit(r.fail?1:0);
