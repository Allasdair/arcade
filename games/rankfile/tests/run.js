// node tests/run.js   Engine, level, core and Arcade-contract tests (no browser). `node tests/run.js quick` skips the drill search and the bots.
const {load,ok,eq,res}=require('./lib.js'); const X=load(); const quick=process.argv[2]==='quick';
const fs=require('fs'), path=require('path');
const run=(rows,o)=>{ o=o||{}; const st=X.newRun(Object.assign({mode:'campaign',seed:'t',stages:[Object.assign({t:'n',heat:0,forms:[{rows}]},o.stage||{})]},o.cfg||{})); st.trainT=1e9; if(!o.wait) st.stage.wait=0; if(!o.fire) st.stage.fireT=1e9; return st; };
const tick=(st,n,f)=>{ const ev=[]; for(let i=0;i<n;i++){ X.step(st,f?f(i,st):[]); ev.push(...st.ev); if(st.phase!=='play') break; } return ev; };
const has=(ev,e)=>ev.some(x=>x.e===e), cnt=(ev,e)=>ev.filter(x=>x.e===e).length;
const kill=(st,u)=>{ st.shells.push({id:st.nid++,k:'plain',x:X.ux(st,u),y:X.uy(st,u)+X.UHH+3,b:0,hit:[],n:0}); return tick(st,1); };
const at=(st,c,r)=>st.units.find(u=>u.c===c&&u.r===r);

// ---------- the march ----------
{ const H=X.heatAt(50); let last=0, mono=true; for(let n=1;n<=40;n++){ const t=X.stepTicks(H,n,40); if(t<last) mono=false; last=t; } ok(mono,'fewer units march faster, for every number left'); ok(Math.abs(X.stepTicks(H,40,40)-H.full)<1e-9&&Math.abs(X.stepTicks(H,1,40)-H.last)<1e-9,'step time runs from full to last');
  let easier=[]; for(const k of X.HEAT_IDS){ const {dir,v}=X.HEAT_TABLE[k]; for(let i=1;i<v.length;i++) if((v[i]-v[i-1])*dir<0) easier.push(k); } eq(easier,[],'the heat table never gets easier'); }
{ const st=run(['SSSS','SSSS']); st.can.prot=1e9; let turns=0, L=1e9, R=0, bad=false, y=st.sq[0].y; for(let i=0;i<9000&&turns<4;i++){ X.step(st,[]); const E=X.extent(st,0); L=Math.min(L,E.a); R=Math.max(R,E.b); if(st.ev.some(e=>e.e==='drop')){ turns++; if(st.sq[0].y!==y+X.SHELF) bad=true; y=st.sq[0].y; } }
  ok(turns===4&&!bad,'turning at an edge comes down exactly one shelf'); ok(L-X.UHW>=X.EDGE&&R+X.UHW<=X.FW-X.EDGE,'the battalion stays inside both edges');
  const wide=run(['SSSSSSSS']), nar=run(['SSSSSSSS']); for(const c of [6,7]) at(nar,c,0).hp=0; const steps=s=>{ let n=0; for(let i=0;i<20000;i++){ X.step(s,[]); n+=cnt(s.ev,'step'); if(has(s.ev,'drop')) return n; } }; ok(steps(nar)>steps(wide),'with edge files gone it walks farther before it turns'); }
{ const a=run(['SSSSS']), b=run(['SSDSS']); ok(X.interval(b)<X.interval(a),'a Drummer quickens the march'); at(b,2,0).hp=0; b.stage.n0=5; at(a,2,0).hp=0; eq(X.interval(b),X.interval(a),'and it slows again when the Drummer falls'); }

// ---------- reaching your shelf ----------
{ const st=run(['SSS']); st.sq[0].y=X.LINE_Y-X.UHH-1; st.sq[0].x=X.FW-X.EDGE-X.UHW-2*X.DX; st.sq[0].dir=1; const ev=tick(st,400); eq(cnt(ev,'boom'),1,'reaching the shelf costs one life, never two'); eq(st.lives,2,'one life gone'); eq(ev.find(e=>e.e==='boom').why,'line','and says why'); ok(has(ev,'pushed')&&st.sq[0].y<200,'the battalion is pushed back to the top'); }

// ---------- your cannon ----------
{ const st=run(['S.........S']); st.can.x=300; let ev=tick(st,60,()=>[['p','fire']]); ok(Math.max(...[1])&&st.shells.length<=1,'one shell in the air'); let most=0; const s2=run(['S.........S']); s2.can.x=300; for(let i=0;i<200;i++){ X.step(s2,[['p','fire']]); most=Math.max(most,s2.shells.length); } eq(most,1,'never more than one shell');
  const s3=run(['SSS']); s3.can.x=X.ux(s3,at(s3,1,0)); X.step(s3,[['p','fire'],['r','fire']]); s3.stop=1e9; const e3=tick(s3,60); ok(has(e3,'kill')&&s3.cd===0&&X.loaded(s3),'a hit reloads at once');
  const s4=run(['S.........S']); s4.can.x=300; X.step(s4,[['p','fire'],['r','fire']]); let t=0; while(!has(s4.ev,'miss')&&t++<200) X.step(s4,[]); ok(!X.loaded(s4),'a miss makes you wait'); t=0; while(!X.loaded(s4)) { X.step(s4,[]); t++; } eq(t,X.MISS_CD,'for the reload time');
  const s5=run(['S.........S']); s5.can.x=300; s5.shots.push({id:9e5,k:'cork',x:300,y:400,x0:300,vx:0,v:3,t:0}); X.step(s5,[['p','fire'],['r','fire']]); const e5=tick(s5,30); ok(has(e5,'shotDown')&&X.loaded(s5),'shooting down a shot counts as a hit');
  const s6=run(['S.........S']); s6.can.x=300; s6.quick=500; let m6=0; for(let i=0;i<60;i++){ X.step(s6,[['p','fire']]); m6=Math.max(m6,s6.shells.length); } eq(m6,2,'Quick hands: two shells at once'); }

// ---------- files, ranks, scrap ----------
{ const st=run(['SSSS','SSSS','SSSS']); for(const r of [2,1]) kill(st,at(st,0,r)); eq(st.stats.files,0,'two of three is not a file'); const sc=st.scrap, ev=kill(st,at(st,0,0)); ok(has(ev,'line')&&st.stats.files===1&&st.quick>0,'a whole file gives Quick hands'); eq(st.scrap,sc+1,'and one scrap');
  const s2=run(['SSSS','SSSS','SSSS']); for(const c of [0,1,2,3]) kill(s2,at(s2,c,2)); ok(s2.stats.ranks===1&&s2.stop>0&&s2.slow>s2.stop,'a whole rank gives Broken step'); const x=s2.sq[0].x; tick(s2,60); eq(s2.sq[0].x,x,'they stand still during it');
  const s3=run(['KSSS','SSSS','SSSS','SSSS']); for(const [c,r] of [[0,3],[0,2],[3,0],[2,0]]) kill(s3,at(s3,c,r)); kill(s3,at(s3,0,0)); ok(s3.stats.files===1&&s3.stats.ranks===1,'a chain reaction finishes a file and a rank');
  const s4=run(['SSS','SSS','SSS']); s4.shells.push({id:1e6,k:'lance',x:X.ux(s4,at(s4,1,0)),y:400,b:0,hit:[],n:0}); tick(s4,40); eq(s4.stats.files,1,'a Lance clears a whole file');
  const s5=run(['WSS','SSS','SSS']); for(const r of [2,1,0]) kill(s5,at(s5,2,r)); eq(s5.stats.files,1,'file paid'); at(s5,2,1).hp=1; at(s5,2,1).cl=1; kill(s5,at(s5,2,1)); eq(s5.stats.files,1,'a toy wound back up doesn\'t pay its file twice'); }
{ const st=run(['WS']); const s=at(st,1,0); s.hp=0; st.stop=0; const ev=tick(st,700); ok(has(ev,'wound')&&s.hp===1,'a Winder winds a fallen neighbour back up'); }

// ---------- walls ----------
{ const cells=st=>st.walls.reduce((a,w)=>a+X.wallCells(w),0), all=X.WALL_CELLS*4, lost={}; for(const k of ['cork','pellet','spring','nut']){ const st=run(['S.........S']); st.can.x=560; st.shots.push({id:1e6,k,x:69,y:570,x0:69,vx:0,v:4,t:0}); const ev=tick(st,30); ok(has(ev,'wall'),k+' hits a wall'); lost[k]=all-cells(st); } ok(lost.nut>lost.spring&&lost.spring>lost.pellet&&lost.pellet>0&&lost.cork>0,'bigger shots knock out more blocks '+JSON.stringify(lost));
  const st=run(['S.........S']); st.can.x=69; X.step(st,[['p','fire'],['r','fire']]); const e=tick(st,20); ok(has(e,'wall')&&cells(st)<all,'your own shell damages your wall'); const b=cells(st); st.scrap=1; const e2=tick(st,80,i=>i?[]:[['p','repair']]); ok(has(e2,'repaired')&&cells(st)>b&&st.scrap===0,'one scrap repairs the nearest wall'); eq(cells(st),all,'exactly the missing blocks');
  const e3=tick(st,2,i=>i?[]:[['p','repair']]); ok(e3.some(x=>x.e==='no'&&x.why==='full'),'a whole wall isn\'t repaired'); for(let r=0;r<8;r++) st.walls[0].r[r]=0; const e4=tick(st,2,i=>i?[]:[['p','repair']]); ok(e4.some(x=>x.e==='no'&&x.why==='scrap'),'no scrap, no repair');
  const f=run(['SSS']); X.flatten(f,75,X.WALL_Y+10,X.UHW,X.UHH); ok(X.wallCells(f.walls[0])<X.WALL_CELLS,'toys flatten the walls they walk into'); }

// ---------- every unit, shell and the enemy's fire ----------
{ const n=run(['N']); const u=at(n,0,0); n.sq[0].m='hold'; kill(n,u); kill(n,u); eq(u.hp,1,'a Nesting Doll takes three hits'); ok(X.uhw(u)<X.UHW,'and gets narrower'); kill(n,u); eq(u.hp,0,'the third one counts');
  const h=run(['HS']); let ev=kill(h,at(h,0,0)); ok(has(ev,'shield')&&at(h,0,0).hp===1,'a shield stops one shell'); kill(h,at(h,0,0)); eq(at(h,0,0).hp,0,'the next one lands');
  const j=run(['JS']); const ju=at(j,0,0); while(X.jackOpen(j,ju)) j.sq[0].n++; ev=kill(j,ju); ok(has(ev,'clank')&&ju.hp===1,'a shut Jack-in-the-Box can\'t be hit'); while(!X.jackOpen(j,ju)) j.sq[0].n++; kill(j,ju); eq(ju.hp,0,'an open one can');
  const k=run(['SSSS','SKSS','SSSS']); kill(k,at(k,1,1)); eq(k.units.filter(u=>u.hp>0).length,3,'a Powder Keg takes its eight neighbours');
  for(const w of ['W','O']){ const s=run([w+'S']); kill(s,at(s,0,0)); eq(at(s,0,0).hp,1,X.TYPES[w].name+' takes two hits'); }
  const sh=(k2,rows,c,r)=>{ const s=run(rows); s.stop=0; s.shells.push({id:1e6,k:k2,x:X.ux(s,at(s,c,r)),y:X.uy(s,at(s,c,r))+30,b:0,hit:[],n:0}); tick(s,4); return s; };
  eq(sh('sweep',['SSSSSSS','SSSSSSS'],3,1).units.filter(u=>u.hp<=0&&u.r===1).length,5,'Sweep bursts along the rank'); ok(sh('damper',['SSS'],1,0).stop>150,'Damper stops the battalion'); ok(sh('mortar',['HHH','HHH'],1,1).units.filter(u=>u.hp<=0).length>=3,'Mortar ignores shields');
  const tw=run(['SSS']); tw.held='twin'; X.step(tw,[['p','load']]); eq(tw.load,'twin','Select loads the special shell'); X.step(tw,[['p','fire']]); eq(tw.shells.length,2,'Twin fires two');
  const mo=run(['S.........S']); mo.can.x=69; mo.load='mortar'; X.step(mo,[['p','fire']]); const em=tick(mo,30); ok(!has(em,'wall'),'Mortar flies over your walls'); }
{ let most=0, notLow=0, n=0; for(const heat of [20,60,100]){ const st=run(['SSNSHSSOS','SSSSSSSSS','SHSJSSSSS'],{cfg:{cap:8},stage:{heat},fire:1}); const cap=st.stage.H.shotCap; let m=0; for(let i=0;i<5000;i++){ st.can.prot=9; for(const w of st.walls) w.r.fill(0); if(i%500===499){ const v=st.units.filter(u=>u.hp>0); v[i%v.length].hp=0; } st.sq[0].y=Math.min(st.sq[0].y,300); X.step(st,[]); m=Math.max(m,st.shots.length);
      for(const e of st.ev) if(e.e==='eshot'){ n++; const low=X.lowest(st); if(!low.some(u=>Math.abs(X.ux(st,u)-e.x)<1&&Math.abs(X.uy(st,u)+X.UHH-e.y)<1)) notLow++; } } ok(m<=cap,`at heat ${heat}: ${m} shots in the air, cap ${cap}`); most=Math.max(most,m); } ok(n>100&&!notLow,`only the lowest toy in a file fires (${n} shots)`); }

// ---------- bosses ----------
for(const id of X.BOSS_IDS){ const st=X.newRun(X.levelCfg(X.LEVELS.find(L=>L.boss===id))); const n=st.boss.phs.length; let ph=0, down=0, inv=0; for(let i=0;i<60000&&st.phase==='play';i++){ st.can.prot=9; st.boss.y=Math.min(st.boss.y,250); if(st.stage.wait<=0&&st.boss.hp>0&&i%5===0){ const h=st.boss.hp; X.hurtBoss(st,st.boss,1); if(st.boss.inv>0&&st.boss.hp===h) inv++; } X.step(st,[]); ph+=cnt(st.ev,'phase'); }
  ok(st.phase==='done'&&st.result.ok,`${X.BOSS_DEFS[id].name} can be beaten`); ok(st.boss.ph===n-1,`and goes through all ${n} phases`); ok(inv>0,'it can\'t be hurt while it changes'); }

// ---------- the same seed and inputs give the same run; a save resumes exactly ----------
for(const lid of ['ts6','nu15','ts15','ct15','ct8']){ const cfg=()=>X.levelCfg(X.LEVEL_BY[lid]), inp=i=>{ const o=[]; if(i%50===0) o.push(['r','left'],['r','right'],['p',(i/50)%3?'left':'right']); if(i%23===0) o.push(['p','fire'],['r','fire']); if(i%400===7) o.push(['p','repair']); if(i%300===9) o.push(['p','load']); return o; };
  const a=X.newRun(cfg()), b=X.newRun(cfg()); let c=null; for(let i=0;i<4000;i++){ X.step(a,inp(i)); X.step(b,inp(i)); if(i===1500) c=JSON.parse(JSON.stringify(X.snapshot(a))); else if(c) X.step(c,inp(i)); } const f=s=>JSON.stringify(X.snapshot(s)); ok(f(a)===f(b),lid+': same seed and inputs, same run'); ok(f(a)===f(c),lid+': a save in the middle resumes exactly'); }

// ---------- levels, drills, Dailies ----------
{ eq(X.LEVELS.length,45,'45 levels'); let wide=[]; for(const L of X.LEVELS) for(const g of X.levelStages(L)) for(const f of g.forms||[]){ if(Math.max(...f.rows.map(r=>r.length))>11||f.rows.length>6) wide.push(L.id); } eq(wide,[],'every battalion fits the shelves');
  for(let ci=0;ci<3;ci++){ const h=X.LEVELS.filter(L=>L.ci===ci&&!L.twist&&L.drill==null).map(L=>L.heat); ok(h.every((x,i)=>!i||x>=h[i-1]),X.CAMPAIGNS[ci].name+' gets steadily harder'); }
  if(!quick){ let bad=[], n=0; const t0=Date.now(); X.DRILLS.forEach(([rows,best],i)=>{ if(i<3||i%5===0){ n++; const r=X.solveDrill(rows); if(!r||r.n!==best) bad.push(i); } }); eq(bad,[],`${n} drills solved again by search (all 29 were proven when made)`); }
  let bad=[]; for(let i=0;i<400;i++){ const d=X.dayDate(X.dayNum('2026-12-23')+i), m=X.dailyMuster(d); if(JSON.stringify(m)!==JSON.stringify(X.dailyMuster(d))||!m.stages.length) bad.push(d); } eq(bad,[],'400 Dailies are made the same way every time');
  const fp=d=>{ let h=0; for(const c of JSON.stringify(X.dailyMuster(d).stages)) h=(h*31+c.charCodeAt(0))>>>0; return h; }, pinF=path.join(__dirname,'daily_pins.json'); if(!fs.existsSync(pinF)) fs.writeFileSync(pinF,JSON.stringify({'2026-12-25':fp('2026-12-25'),'2026-12-26':fp('2026-12-26')})); const pins=JSON.parse(fs.readFileSync(pinF)); for(const d in pins) eq(fp(d),pins[d],'the Muster of '+d+' is pinned');
  if(!quick){ const un=[]; let n=0; for(let i=0;i<14;i++){ const d=X.dayDate(X.dayNum('2026-12-23')+i), cfg=X.dailyCfg(d); if(cfg.stages[0].t==='d') continue; n++; let done=false; for(const s of [1,2,3]) if(X.botPlay(X.dailyCfg(d),'strong',60*900,s).result.ok){ done=true; break; } if(!done) un.push(d); } eq(un,[],`the next ${n} Musters with a march are cleared by a bot`); } }

// ---------- save, XP, stars, records, rewards ----------
{ const S=X.loadSave('{"v":1,"xp":120,"ctl":{"layout":"odd"},"camp":{"nu1":{"s":[1,0,0]}}}'); ok(S.xp===120&&S.ctl.layout==='dpad'&&S.ctl.size==='normal'&&S.look.cannon==='brass'&&S.stats.kills===0,'an old save missing new fields still loads'); ok(X.loadSave('nonsense').xp===0,'a broken save starts fresh');
  const L=X.LEVEL_BY.nu1, r=(o)=>Object.assign({ok:true,livesLost:1,walls:.2,score:10,streak:0},o); const D=X.defSave(); let a=X.campaignResult(D,L,r({})); eq([a.stars,a.xp],[1,6],'one star, 6 XP'); a=X.campaignResult(D,L,r({livesLost:0})); eq([a.stars,a.xp],[2,6],'stars build up across attempts'); a=X.campaignResult(D,L,r({livesLost:0})); eq(a.xp,0,'a star pays once'); ok(X.unlocked(D,'nu2')&&!X.unlocked(D,'nu3')&&!X.unlocked(D,'ts1'),'a clear opens the next level');
  a=X.campaignResult(D,L,r({ok:false,livesLost:0,walls:1})); eq(a.earned,[0,0,0],'no stars without a clear');
  D.camp.nu15={s:[0,0,0]}; a=X.campaignResult(D,X.LEVEL_BY.nu15,r({})); ok(a.finished&&a.xp===6+75&&X.campUnlocked(D,1),'finishing a campaign pays a bonus and opens the next');
  for(let l=2;l<=10;l++) ok(X.rewardsAt(l).length>0,'a reward at level '+l); const reqs=X.COS_KINDS.flatMap(([k])=>X.COS[k]).filter(i=>i.req); for(const i of reqs) ok(X.ACH.some(a=>a.id===i.req&&a.reward),i.name+' comes from an achievement that names it');
  const c=X.classicCfg('normal'), R={ok:false,score:900,stage:7}; let q=X.classicResult(D,c,R); ok(q.newBest&&q.newStage,'Classic record'); q=X.classicResult(D,X.classicCfg('normal',Object.assign(X.defMods(),{walls:'0'})),{score:5000,stage:3}); ok(q.newBest&&D.rec.classic.normal.best===900,'modified runs keep their own record'); eq([X.milestoneAt(5),X.milestoneAt(10),X.milestoneAt(7)],[25,30,0],'milestones every 5 battalions');
  const stats=Object.assign({},X.newRun(c).stats,{files:6,linesMax:6,chainMax:5,shotDown:10,engines:5,bosses:['clock'],clean:1,intact:1,book:1,quickLast:1,noCover:1,ranks:1}); const g=X.checkAch(D,{mode:'classic',res:{stage:50,stats}}); for(const id of ['file','rank','drillsgt','book','clean','shot','last','chain','intact','nocover','eng','b_clock','s10','s25','s50']) ok(!!D.ach[id],'achievement '+id); ok(X.checkAch(D,{mode:'classic',res:{stage:50,stats}}).length===0,'an achievement is given once'); }
{ const S=X.defSave(), d='2026-12-24', st=X.newRun(X.dailyCfg(d)); const R={ok:true,livesLost:0,walls:.9,score:1234,files:4,ranks:2,streak:3,spare:null}; let a=X.dailyResult(S,d,R,d); const full=a.xp; ok(full>0&&S.dstreak.cur===1&&S.dweek[4]===1,'a Muster on its day'); eq(X.dailyResult(S,d,R,d),null,'only one scored attempt'); a=X.dailyResult(S,'2026-12-25',R,'2026-12-26'); eq(a.xp*2,full,'XP is doubled on the day itself'); eq(S.dstreak.cur,2,'the streak grows'); eq(X.streakNow(S,'2026-12-29'),0,'and lapses after a missed day');
  const m=X.dailyMuster('2026-12-25'), line=X.shareLine('2026-12-25',m,S.daily); ok(/^Rank & File Daily · Fri 25 Dec · 4 files, 2 ranks · walls 90% · ★★★$/.test(line),'share line: '+line);
  S.xp=777; const code=X.backupPlain(S), o=X.parseBackup('x '+code+' y'); ok(o&&o.xp===777&&o.dstreak.best===2,'backup round trip'); eq(X.parseBackup('RANKFILE1.zzz'),null,'a bad code is refused');
  const sum=X.summary(S); eq(Object.keys(sum).sort(),['ach','game','hi','last','level','maxLevel','ver','v','xp','xpLevel','xpNext'].sort(),'the Arcade summary has every field'); ok(sum.ach.length===X.ACH.length&&sum.hi.length===3,'with achievements and three highlights');
  const P=X.applyShared(S,{name:'Ali',set:{sfx:false,cb:true,junk:1}}); ok(P.sfx===false&&P.cb===true&&P.name==='Ali'&&P.junk===undefined&&S.sfx===true,'shared settings are applied in memory only'); }

// ---------- the page source ----------
{ const h=fs.readFileSync(path.join(__dirname,'..','src','app.html'),'utf8')+fs.readdirSync(path.join(__dirname,'..','src')).filter(f=>f.endsWith('.js')).map(f=>fs.readFileSync(path.join(__dirname,'..','src',f),'utf8')).join('\n'); ok(!/invader|\balien/i.test(h),'no mention of the arcade original'); ok(!/>[^<]*Rank & File[^<]*</.test(h.split('<script>')[0]),'the & in the name is escaped in markup'); ok(!/data-raw>\$\{GAME_NAME/.test(h),'and in templates'); }
const r=res(); console.log(`${r.pass} passed, ${r.fail} failed`); process.exit(r.fail?1:0);
