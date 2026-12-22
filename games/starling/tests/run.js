// node tests/run.js   (Node only; QUICK=1 for short sims)
const {load,ok,eq,res}=require('./lib.js'); const X=load(); const fs=require('fs'), path=require('path');
const QUICK=!!process.env.QUICK; const t0=Date.now();
const sec=n=>console.log('— '+n);
const run=(cfg,ticks,pol)=>{ const st=X.newRun(cfg); for(let t=0;t<ticks&&st.phase!=='over'&&st.phase!=='done';t++) X.step(st,pol?pol(st,t):[]); return st; };
const stageOnly=(types,heat,o)=>Object.assign({mode:'campaign',stages:[Object.assign({t:'n',heat:heat||20,types:types||['krill']},o||{})],lives:3,pups:true,pupKinds:X.PUP_KINDS.slice(),roll:true,speed:1,mult:1,seed:'T|'+(types||['krill']).join(),fire:'hold'});
const empty=c=>{ const st=X.newRun(c); st.enemies=[]; st.stage.lastSpawn=1e9; st.stage.tick=0; return st; };

sec('movement and the flight zone');
{ const st=empty(stageOnly()); st.stage.lastSpawn=1e9; for(let i=0;i<200;i++) X.step(st,i?[]:[['p','up']]);
  ok(Math.abs(st.ship.y-(st.zoneTop+X.SHIP_R))<0.01,`the ship stops at the flight-zone ceiling (${st.ship.y.toFixed(1)} vs ${st.zoneTop+X.SHIP_R})`); ok(st.ship.ceil===1,'the ceiling is flagged while pressed against it');
  eq(st.zoneTop,X.FH*(1-X.ZONE_FRAC),'the flight zone is the bottom 40% (one constant)');
  X.step(st,[['r','up'],['p','left']]); for(let i=0;i<300;i++) X.step(st,[]); ok(st.ship.x>=X.SHIP_R&&st.ship.x<X.SHIP_R+10,'the ship stops at the left edge');
  X.step(st,[['r','left'],['p','down']]); for(let i=0;i<300;i++) X.step(st,[]); ok(st.ship.y<=X.FH-X.SHIP_R&&st.ship.y>X.FH-X.SHIP_R-10,'and at the bottom');
  X.step(st,[['r','down'],['p','right'],['p','up']]); const x0=st.ship.x, y0=st.ship.y; for(let i=0;i<20;i++) X.step(st,[]); ok(st.ship.x>x0+50&&st.ship.y<y0-50,'diagonals move both ways');
  const s2=empty(stageOnly()); s2.stage.lastSpawn=1e9; const x1=s2.ship.x; X.step(s2,[['mv',120,0]]); for(let i=0;i<60;i++) X.step(s2,[]); ok(Math.abs(s2.ship.x-x1-120)<3,`thumbstick: the ship follows a relative drag (${(s2.ship.x-x1).toFixed(1)})`); }
sec('roll');
{ const st=empty(stageOnly()); st.stage.lastSpawn=1e9; const x0=st.ship.x; X.step(st,[['p','roll']]); const inv=st.ship.inv; let n=0; while(st.ship.inv>0){ X.step(st,[]); n++; }
  for(let i=0;i<30;i++) X.step(st,[]); const d=st.ship.x-x0; ok(d>85&&d<120,`a roll sidesteps about 100 units (${d.toFixed(0)})`); eq(inv,X.ROLL_INV,'0.3 s of invincibility'); ok(X.ROLL_INV===18&&X.ROLL_CD===150,'0.3 s invincible, 2.5 s cooldown');
  const rc=st.ship.rollCd; X.step(st,[['p','roll']]); ok(st.stats.rolls===1,'no second roll during the cooldown'); for(let i=0;i<rc;i++) X.step(st,[]); X.step(st,[['p','roll']]); eq(st.stats.rolls,2,'a roll again after the cooldown');
  const s2=empty(Object.assign(stageOnly(),{roll:false})); s2.stage.lastSpawn=1e9; X.step(s2,[['p','roll']]); eq(s2.stats.rolls,0,'Roll Off: no roll'); }
sec('fire rate and the bullet cap');
{ const st=empty(stageOnly()); st.stage.lastSpawn=1e9; X.step(st,[['p','fire']]); let t=0; while(st.stats.volleys<2&&t<100){ X.step(st,[]); t++; } eq(t,X.FIRE_CD,'one volley every FIRE_CD ticks while A is held');
  for(let i=0;i<20;i++) X.step(st,[]); ok(new Set(st.bullets.map(b=>b.vid)).size<=X.BUL_CAP,'at most BUL_CAP volleys on screen');
  st.power.rapid=600; for(let i=0;i<40;i++) X.step(st,[]); ok(new Set(st.bullets.map(b=>b.vid)).size<=X.BUL_CAP*2&&new Set(st.bullets.map(b=>b.vid)).size>X.BUL_CAP,'Rapid doubles the cap');
  st.power.rapid=0; st.power.spread=600; st.bullets=[]; X.step(st,[]); for(let i=0;i<10&&!st.bullets.length;i++) X.step(st,[]); eq(st.bullets.length,3,'Spread fires three bullets in one volley'); }
sec('aimed auto-fire');
{ const st=empty(Object.assign(stageOnly(),{fire:'on'})), sh=st.ship, put=(k,o)=>{ st.enemies=[X.mkEnemy(st,k,Object.assign({mode:'form',x:sh.x,y:400},o))]; return st.enemies[0]; };
  put('krill'); ok(X.enemyAbove(st),'fires at an enemy straight above');
  put('krill',{x:sh.x+X.ETYPES.krill.r+X.BUL_R}); ok(!X.enemyAbove(st),'holds fire at an enemy a radius to the side');
  put('krill',{x:sh.x-4*(sh.y-X.SHIP_R-400)/X.BUL_V,vx:4}); ok(X.enemyAbove(st),'leads a moving enemy (fires where it will be)');
  put('krill',{vx:4}); ok(!X.enemyAbove(st),'… and not where a fast-moving enemy is now');
  const k=put('krill'); st.bullets=[{x:sh.x,y:sh.y-60,vx:0,vy:-X.BUL_V,vid:1,hit:[]}]; ok(!X.enemyAbove(st),'no second volley at an enemy the first will finish');
  put('jelly'); ok(X.enemyAbove(st),'a second volley at an enemy that takes two hits'); st.bullets=[];
  put('shellback'); ok(!X.enemyAbove(st),"no shots into a Shellback's shell"); st.power.lance=60; ok(X.enemyAbove(st),'… unless Lance is on'); st.power.lance=0;
  put('shellback',{a:64}); ok(X.enemyAbove(st),'fires at a Shellback turned side-on'); }
sec('formation: entry paths, slots, sway, dives');
{ for(const k of X.ENTRY_PATHS.concat(X.GAUNT_PATHS)){ const A=X.BAKED[k], B=X.BAKED[k+'~']; ok(A.pts.every((p,i)=>Math.abs(p[0]+B.pts[i][0]-X.FW)<0.05&&Math.abs(p[1]-B.pts[i][1])<0.05),`${k}: the mirrored path is a mirror image`);
    if(X.ENTRY_PATHS.includes(k)) ok(A.pts.every(p=>p[1]<X.FH*(1-X.ZONE_FRAC)),`${k}: entry path stays above the flight zone`); }
  const st=X.newRun(stageOnly(['krill','dart','nautilus'],30)); st.ship.prot=1e9; let formed=0;
  for(let i=0;i<1400;i++){ X.step(st,[]); st.ship.prot=1e9; }
  const inForm=st.enemies.filter(e=>e.mode==='form'||e.mode==='dive'||e.mode==='home');
  formed=st.enemies.filter(e=>e.mode==='form').every(e=>{ const p=X.slotPos(st,e.slot); return Math.abs(p.x-e.x)<0.01&&Math.abs(p.y-e.y)<0.01; });
  ok(st.stage.full,'the formation fills'); ok(formed&&inForm.length===st.enemies.length,'every entry path ends with the enemy in its own slot');
  const slots=new Set(st.enemies.map(e=>e.slot.c+','+e.slot.r)); eq(slots.size,st.enemies.length,'each enemy has its own slot');
  const s0=X.slotPos(st,{c:4,r:3}).x; st.form.t+=120; const s1=X.slotPos(st,{c:4,r:3}).x; st.form.t-=120; ok(Math.abs(s1-s0)>5,'the formation sways');
  let dives=0, home=0, wraps=0; const seen={};
  for(let i=0;i<2400;i++){ X.step(st,[]); st.ship.prot=1e9; for(const e of st.ev) if(e.e==='dive') dives++; for(const e of st.enemies){ if(e.mode==='dive') seen[e.id]=1; else if(seen[e.id]&&e.mode==='form'){ home++; seen[e.id]=0; } if(e.mode==='home'&&e.y<0) wraps++; } }
  ok(dives>5,`enemies peel off to dive (${dives})`); ok(home>3,`divers return to their slots (${home})`); ok(wraps>0,'divers that leave by the bottom come back in from the top');
  // the soft timer: dives come more often
  const s2=X.newRun(stageOnly(['krill'],30)); s2.ship.prot=1e9; let before=0, after=0;
  for(let i=0;i<X.SOFT_T+1400;i++){ X.step(s2,[]); s2.ship.prot=1e9; s2.ship.x=X.FW/2; for(const e of s2.ev) if(e.e==='dive'){ if(s2.stage.soft) after++; else if(s2.stage.full) before++; } }
  ok(s2.stage.soft,'the soft timer runs out'); const rb=before/((X.SOFT_T)/60), ra=after/((s2.stage.tick-s2.stage.fullT-X.SOFT_T)/60); ok(ra>rb*1.3,`after it the rest dive more often (${rb.toFixed(2)}/s → ${ra.toFixed(2)}/s)`); }
sec('enemy types');
{ // Jelly splits into two small, fast Krill
  const st=empty(stageOnly(['jelly'])); const j=X.mkEnemy(st,'jelly',{x:400,y:300,mode:'form',slot:{c:4,r:1}}); st.enemies.push(j); X.hitEnemy(st,j,1,null,'t'); eq(st.enemies.length,1,'a Jelly takes 2 hits'); X.hitEnemy(st,j,1,null,'t');
  eq(st.enemies.filter(e=>e.k==='mini').length,2,'a destroyed Jelly splits into two small Krill'); ok(st.enemies.every(e=>e.mode==='dive'),'and they dive at once');
  // Spout: ice bombs burst into a spread
  const s2=empty(stageOnly(['spout'])); s2.ebul.push({k:'ibomb',x:400,y:300,vx:0,vy:2.4,r:7,t:0}); for(let i=0;i<X.IBOMB_T;i++) X.step(s2,[]); s2.ship.prot=1e9;
  eq(s2.ebul.filter(b=>b.k==='shard').length,5,'a Spout ice bomb bursts into five shards'); ok(s2.ebul.every(b=>b.vy>0),'all heading down');
  // Shellback: the shell blocks shots on its front; the side works
  const s3=empty(stageOnly(['shellback'])); const sb=X.mkEnemy(s3,'shellback',{x:400,y:300,mode:'perch',a:128}); sb.mode='x'; s3.enemies.push(sb);
  s3.bullets.push({x:400,y:330,vx:0,vy:-20,vid:1,hit:[]}); X.collide(s3); eq(sb.hp,2,'a shot from straight below clanks off the Shellback\'s shell');
  s3.bullets=[{x:400+sb.r*0.9,y:300+8,vx:0,vy:-20,vid:2,hit:[]}]; X.collide(s3); eq(sb.hp,1,'a shot on its side gets through');
  sb.a=0; s3.bullets=[{x:400,y:320,vx:0,vy:-20,vid:3,hit:[]}]; X.collide(s3); ok(st.enemies.indexOf(sb)<0&&s3.enemies.indexOf(sb)<0||sb.hp<=0,'turned away (mid-dive), its back is open');
  s3.enemies=[]; const sb2=X.mkEnemy(s3,'shellback',{x:400,y:300,mode:'x',a:128}); s3.enemies.push(sb2); s3.bullets=[{x:400,y:320,vx:0,vy:-20,vid:4,hit:[],lance:true}]; X.collide(s3); eq(sb2.hp,1,'Lance pierces the shell');
  // Siren: steals the Wingman, fires with it, and frees it when destroyed
  const s4=X.newRun(Object.assign(stageOnly(['siren'],70),{wingStart:true})); s4.ship.prot=1e9; let cap=null, fired=0;
  for(let i=0;i<9000&&!cap;i++){ X.step(s4,[]); s4.ship.prot=1e9; s4.ship.x=s4.ship.x; if(s4.wing&&s4.wing.state==='captive') cap=s4.enemies.find(e=>e.id===s4.wing.sid); }
  ok(!!cap,'a Siren tethers and steals the Wingman');
  if(cap){ for(let i=0;i<600&&cap.mode!=='form';i++){ X.step(s4,[]); s4.ship.prot=1e9; for(const e of s4.ev) if(e.e==='eshot'&&e.k==='wshot') fired++; }
    ok(cap.mode==='form'&&cap.carry===1,'and carries it back up to the formation');
    for(let i=0;i<600;i++){ X.step(s4,[]); s4.ship.prot=1e9; for(const e of s4.ev) if(e.e==='eshot'&&e.k==='wshot') fired++; } ok(fired>0,'the captured Wingman fires at you');
    const sc=s4.score; X.hitEnemy(s4,cap,9,null,'t'); ok(s4.wing.state==='free','destroying the Siren frees the Wingman'); for(let i=0;i<400&&s4.wing.state==='free';i++){ X.step(s4,[]); s4.ship.prot=1e9; }
    ok(s4.wing&&s4.wing.state==='on'&&s4.stats.rescues===1,'it flies back to rejoin you'); ok(s4.score>=sc+X.RESCUE_BONUS,'with a bonus'); }
  const s5=X.newRun(stageOnly(['siren'],70)); s5.ship.prot=1e9; let tethers=0; for(let i=0;i<3000;i++){ X.step(s5,[]); s5.ship.prot=1e9; for(const e of s5.ev) if(e.e==='tether'||e.e==='sirenDive') tethers++; } eq(tethers,0,'a Siren with no Wingman to take dives like a normal enemy');
  // escorts and scoring
  const s6=empty(stageOnly(['nautilus','krill'],30)); const n=X.mkEnemy(s6,'nautilus',{x:400,y:200,mode:'form',slot:{c:4,r:0}}), e1=X.mkEnemy(s6,'krill',{x:380,y:250,mode:'form',slot:{c:4,r:1}}), e2=X.mkEnemy(s6,'krill',{x:420,y:250,mode:'form',slot:{c:5,r:1}}); s6.enemies.push(n,e1,e2);
  let tries=0; while(n.mode!=='dive'&&tries++<50) X.launchDive(s6,[n,e1,e2].filter(o=>o.mode==='form'),s6.stage.H);
  ok(n.mode==='dive'&&e1.lead===n.id&&e2.lead===n.id,'a Nautilus dives with 2 Krill as escort');
  X.step(s6,[]); X.hitEnemy(s6,e1,9,null,'t'); X.hitEnemy(s6,e2,9,null,'t'); s6.combo.t=0; s6.combo.n=0; const sc=s6.score; X.hitEnemy(s6,n,9,null,'t'); eq(s6.score-sc,1200,'escorts shot first triple the Nautilus (400 → 1,200 with both)');
  const s7=empty(stageOnly()); const k1=X.mkEnemy(s7,'krill',{x:400,y:200,mode:'form',slot:{c:1,r:3}}); s7.enemies.push(k1); const a0=s7.score; X.hitEnemy(s7,k1,1,null,'t'); const f1=s7.score-a0; s7.combo.t=0; s7.combo.n=0;
  const k2=X.mkEnemy(s7,'krill',{x:400,y:200,mode:'dive'}); s7.enemies.push(k2); const b0=s7.score; X.hitEnemy(s7,k2,1,null,'t'); eq(s7.score-b0,f1*2,'an enemy hit mid-dive is worth double'); }
sec('the worlds\' unique units');
{ const st=empty(stageOnly()), put=(k,o)=>{ const e=X.mkEnemy(st,k,Object.assign({mode:'form',slot:{r:2,c:4},x:400,y:300},o)); st.enemies.push(e); return e; };
  const t=put('tumbler'); const xs=[]; for(let i=0;i<240;i++){ X.step(st,[]); xs.push(t.x); } ok(Math.max(...xs)-Math.min(...xs)>X.SLOT_DX*0.7,'the Tumbler rolls from side to side in formation');
  st.enemies=[]; const h=put('hooper',{x:400,y:300}); eq(h.hoops,2,'a Hooper starts with two rings'); X.step(st,[]); const [hx,hy]=X.hoopPos(h,0);
  st.bullets=[{x:hx,y:hy+8,vx:0,vy:-X.BUL_V,vid:900,hit:[]}]; const hp=h.hp; X.step(st,[]); ok(h.hoops===1&&h.hp===hp,'a ring stops a shot, and the Hooper is unhurt');
  for(let i=0;i<X.HOOP_REGROW+2;i++){ X.step(st,[]); } ok(h.hoops===2,'the ring grows back');
  st.enemies=[]; const c=put('stormcell',{x:500,y:300}); st.bullets=[{x:400,y:420,vx:0,vy:-X.BUL_V,vid:901,hit:[]}]; X.step(st,[]); X.step(st,[]); ok(st.bullets[0]&&st.bullets[0].vx>0,'a Stormcell bends shots toward itself');
  st.bullets=[{x:400,y:420,vx:0,vy:-X.BUL_V,vid:902,hit:[],lance:1}]; X.step(st,[]); ok(st.bullets[0]&&st.bullets[0].vx===0,'but not a Lance shot'); }
{ const st=empty(stageOnly()), sh=st.ship, put=(k,o)=>{ const e=X.mkEnemy(st,k,Object.assign({mode:'form',slot:{r:2,c:4},x:400,y:300},o)); st.enemies.push(e); return e; };
  const sp=put('sapper',{mode:'dive',x:300,y:st.zoneTop+60}); X.step(st,[]); eq(st.mines.length,1,'a Sapper lays a mine when its dive reaches the flight zone'); X.step(st,[]); eq(st.mines.length,1,'only one a dive');
  st.enemies=[]; const m=st.mines[0]; st.bullets=[{x:m.x,y:m.y+10,vx:0,vy:-X.BUL_V,vid:910,hit:[]}]; X.step(st,[]); eq(st.mines.length,0,'a shot clears a mine');
  st.mines=[{id:1,x:sh.x,y:sh.y,t:100}]; sh.inv=0; sh.prot=0; const lives=st.lives; X.step(st,[]); ok(st.lives<lives||sh.dead,'a mine hits the ship');
  const st2=empty(stageOnly()); st2.mines=[{id:1,x:100,y:600,t:3}]; for(let i=0;i<5;i++) X.step(st2,[]); eq(st2.mines.length,0,'mines clear themselves');
  const st3=empty(stageOnly()), ec=X.mkEnemy(st3,'eclipser',{mode:'form',slot:{r:2,c:4},x:st3.ship.x,y:400}); st3.enemies.push(ec); X.step(st3,[]);
  ok(!(ec.lit>0)&&!X.enemyAbove(st3),'an unseen Eclipser: auto-fire ignores it'); st3.bullets=[{x:ec.x+40,y:ec.y+60,vx:0,vy:-X.BUL_V,vid:911,hit:[]}]; X.step(st3,[]); ok(ec.lit>0,'a shot passing close lights it');
  const st4=empty(stageOnly()), sm=X.mkEnemy(st4,'smogger',{mode:'form',slot:{r:2,c:4},x:400,y:300}); st4.enemies.push(sm); for(let i=0;i<X.SMOG_EVERY;i++) X.step(st4,[]);
  ok(st4.clouds.length>=1,'a Smogger leaves an acid cloud'); const cy=st4.clouds[0].y; X.step(st4,[]); ok(st4.clouds[0].y>cy,'clouds drift down');
  const fp=X.fingerprint(st4); const re=X.snapshot(st4); ok(re.clouds.length===st4.clouds.length&&re.mines.length===st4.mines.length,'mines and clouds are saved with the run'); }
{ const st=empty(stageOnly()), b=X.mkEnemy(st,'blinker',{mode:'form',slot:{r:2,c:4},x:400,y:300}); st.enemies.push(b); const xs=new Set(); for(let i=0;i<X.BLINK_EVERY*4;i++){ X.step(st,[]); xs.add(Math.round(b.bx||0)); }
  ok(xs.size>=3,'a Blinker hops to new spots'); const st2=empty(stageOnly()), f=X.mkEnemy(st2,'flare',{mode:'form',slot:{r:2,c:4},x:400,y:300}); st2.enemies.push(f); X.step(st2,[]); const n0=st2.ebul.length;
  X.killEnemy(st2,f,'shot'); eq(st2.ebul.length-n0,X.FLARE_N,'a Flare bursts into a ring of shots when destroyed'); }
{ const st=X.newRun(X.classicCfg('normal',{},{seed:'tour'})); const ws=[1,10,11,21,91,101].map(n=>X.stageSpec(st,n).world);
  eq(ws,['pluto','pluto','neptune','uranus','sun','pluto'],'Classic tours the worlds, ten stages each, then starts again');
  ok(X.stageSpec(st,23).types.includes('tumbler')&&!X.stageSpec(st,23).types.includes('siren'),'a world\'s own unique unit flies its Classic stages');
  ok(/^(Puck|Cordelia|Ophelia|Bianca|Cressida|Portia|Rosalind|Belinda)-\d$/.test(X.stageSpec(st,25).boss.name),'its seeded flagships take the world\'s names');
  const ds=['2026-12-24','2026-12-25','2026-12-26'].map(d=>X.dailyMission(d).world); ok(new Set(ds).size===3&&ds.every(w=>X.CAMP_BY[w]),'each day flies a different world in turn');
  eq(['2026-11-28','2026-12-04','2026-12-23'].map(d=>X.dailyMission(d).world).join(),'neptune,neptune,neptune','days before the tour stay over Neptune, so played missions don\'t change');
  const wk=[...Array(10)].map((_,i)=>X.dailyMission(X.dayDate(X.dayNum('2026-12-24')+i)).world); eq(new Set(wk).size,10,'ten days in a row fly all ten worlds'); }
sec('power-ups');
{ const st=empty(stageOnly()); let k=0, n=0; for(let i=0;i<10000;i++){ const e=X.mkEnemy(st,'krill',{x:400,y:200,mode:'form'}); st.enemies.push(e); const before=st.pups.length; X.killEnemy(st,e,'t'); if(st.pups.length>before) k++; st.pups=[]; }
  ok(k>220&&k<380,`about 3% of ordinary enemies drop a power-up (${(k/100).toFixed(1)}% of 10,000)`);
  for(let i=0;i<200;i++){ const e=X.mkEnemy(st,'nautilus',{x:400,y:200,mode:'form'}); st.enemies.push(e); X.killEnemy(st,e,'t'); n+=st.pups.length; st.pups=[]; } eq(n,200,'a Nautilus always drops one');
  const kinds={}; for(let i=0;i<600;i++){ const e=X.mkEnemy(st,'nautilus',{x:400,y:200,mode:'form'}); st.enemies.push(e); X.killEnemy(st,e,'t'); for(const p of st.pups) kinds[p.k]=1; st.pups=[]; } eq(Object.keys(kinds).sort(),X.PUP_KINDS.slice().sort(),'all six kinds drop');
  const off=empty(Object.assign(stageOnly(),{pups:false})); for(let i=0;i<50;i++){ const e=X.mkEnemy(off,'nautilus',{x:400,y:200,mode:'form'}); off.enemies.push(e); X.killEnemy(off,e,'t'); } eq(off.pups.length,0,'Power-ups Off: nothing drops');
  const s=empty(stageOnly()); s.stage.lastSpawn=1e9; const get=k=>X.pickup(s,{k,x:s.ship.x,y:s.ship.y});
  get('spread'); eq(s.power.spread,720,'Spread lasts 12 s'); get('rapid'); eq(s.power.rapid,720,'Rapid lasts 12 s'); get('lance'); eq(s.power.lance,600,'Lance lasts 10 s');
  get('shield'); ok(s.ship.shield,'Shield is on'); for(let i=0;i<5000;i++){ X.step(s,[]); } ok(s.ship.shield,'Shield has no time limit'); s.ship.prot=0; s.ship.inv=0; X.shipHit(s,'t'); ok(!s.ship.shield&&s.lives===3,'Shield absorbs one hit');
  get('bomb'); get('bomb'); get('bomb'); eq(s.bombs,2,'bombs held in the Select slot, up to 2');
  for(let i=0;i<8;i++) s.ebul.push({k:'drop',x:400,y:300+i*5,vx:0,vy:1,r:5,t:0}); s.ebul.push({k:'beam'}); const e=X.mkEnemy(s,'krill',{x:200,y:200,mode:'form',slot:{c:2,r:3}}), f=X.mkEnemy(s,'jelly',{x:300,y:200,mode:'form',slot:{c:3,r:1}}); s.enemies.push(e,f);
  X.step(s,[['p','bomb']]); eq(s.ebul.filter(b=>b.k!=='beam').length,0,'a bomb clears ordinary enemy shots'); ok(s.enemies.indexOf(e)<0&&f.hp===1,'and damages everything on screen'); eq(s.bombs,1,'one bomb used');
  get('wing'); ok(s.wing&&s.wing.state==='on','the Wingman flies beside you'); const v0=s.stats.shots; s.bullets=[]; s.power.spread=0; X.step(s,[['p','fire']]); for(let i=0;i<10&&s.stats.shots===v0;i++) X.step(s,[]); eq(s.stats.shots-v0,2,'and fires with you (two bullets, one volley)');
  s.ship.prot=1e9; s.ebul.push({k:'drop',x:s.wing.x,y:s.wing.y,vx:0,vy:0,r:5,t:0}); X.collide(s); ok(!s.wing,'the Wingman is lost on one hit'); }
sec('lives');
{ const st=empty(stageOnly()); st.stage.lastSpawn=1e9; st.ship.prot=0; for(let i=0;i<6;i++) st.ebul.push({k:'drop',x:100+i*90,y:300,vx:0,vy:1,r:5,t:0});
  const e=X.mkEnemy(st,'krill',{x:300,y:700,mode:'dive',slot:{c:3,r:3},dv:{segs:[X.seg(300,700,300,800,300,900,300,1060)],i:0,t:0,after:'wrap',sp:3}}); st.enemies.push(e);
  X.shipHit(st,'t'); eq(st.lives,2,'a hit costs a life'); eq(st.ebul.length,0,'enemy bullets clear'); eq(e.mode,'home','divers head back to the formation');
  for(let i=0;i<X.DIE_T;i++) X.step(st,[]); ok(!st.ship.dead&&st.ship.prot===X.PROT_T&&Math.abs(st.ship.x-X.FW/2)<1,'the ship respawns at the bottom centre with 2 s of protection'); ok(X.PROT_T===120,'2 s');
  st.ebul.push({k:'drop',x:st.ship.x,y:st.ship.y,vx:0,vy:0,r:5,t:0}); X.collide(st); eq(st.lives,2,'protection blocks hits');
  const s2=empty(stageOnly()); for(let i=0;i<10;i++){ s2.score+=30000; X.checkLife(s2); } eq(s2.lives,5,'an extra life every 30,000 points, up to 5');
  const g=empty(Object.assign(stageOnly(),{glass:true})); g.ship.prot=0; g.ship.shield=true; X.shipHit(g,'t'); eq(g.phase,'dying','Glass cannon: any hit ends the run, shield or not'); }
sec('Gauntlet');
{ const cfg=Object.assign(stageOnly(),{stages:[{t:'g',heat:80,types:['krill','dart']}]}); const st=X.newRun(cfg); st.ship.prot=0; let shots=0, dives=0, lost=0;
  eq(st.enemies.length,40,'a Gauntlet is 40 enemies in groups'); eq(Object.keys(st.stage.groups).length,5,'in 5 groups of 8');
  for(let i=0;i<3000&&st.phase==='play';i++){ X.step(st,[]); st.ship.x=X.FW/2; st.ship.y=st.zoneTop+30; for(const e of st.ev){ if(e.e==='eshot') shots++; if(e.e==='dive') dives++; } }
  eq(shots,0,'no enemy fire'); eq(dives,0,'no dives'); eq(st.lives,3,'no life lost, even flying into them');
  const s2=X.newRun(cfg); for(let i=0;i<2000&&s2.phase==='play';i++){ X.step(s2,[]); for(const e of s2.enemies.slice()) if(e.mode==='path'&&e.y>0&&e.gid<=2) X.hitEnemy(s2,e,1,null,'t'); }
  ok(s2.stage.groups[1].k===8&&s2.stage.groups[2].k===8,'groups fully destroyed'); const sx=X.newRun(cfg); let bonus=0; for(let i=0;i<3000&&sx.phase==='play';i++){ X.step(sx,[]); for(const e of sx.enemies.slice()) if(e.mode==='path'&&e.y>0) X.hitEnemy(sx,e,1,null,'t'); for(const e of sx.ev){ if(e.e==='group') bonus++; if(e.e==='stageClear') ok(e.gPerfect,'all 40: Perfect'); } }
  eq(bonus,5,'a bonus for each group fully destroyed'); eq(sx.stats.gPerfect,1,'Perfect counted'); }
sec('bosses: the kit');
{ const H=X.heatAt(40), mk=def=>{ const st=X.newRun(Object.assign(stageOnly(),{stages:[{t:'b',heat:40,boss:def}],seed:'BK'})); st.ship.prot=1e9; for(let i=0;i<200;i++){ X.step(st,[]); st.ship.prot=1e9; } return st; };
  const kit={id:'kit',name:'Kit',R:70,y:200,w:200,par:60,phases:[{move:'sweep',spd:1,parts:[{k:'turret',ox:-40,oy:40,r:16,hp:4,atk:'aim',cd:60},{k:'hangar',ox:40,oy:40,r:18,hp:4,unit:'krill',n:3,cd:40},{k:'armor',ox:0,oy:70,r:18,hp:3}]},
    {move:'hover',spd:1,cover:'shield',parts:[{k:'core',ox:0,oy:10,r:24,hp:6},{k:'shield',ox:-50,oy:30,r:16,hp:3},{k:'turret',ox:50,oy:30,r:16,hp:4,atk:'beam',cd:30,vital:0}]}]};
  let st=mk(kit), b=st.boss, shots=0, launched=0, maxUnits=0;
  for(let i=0;i<900;i++){ X.step(st,[]); st.ship.prot=1e9; for(const e of st.ev){ if(e.e==='eshot') shots++; if(e.e==='launch') launched++; } maxUnits=Math.max(maxUnits,st.enemies.filter(e=>e.unit).length); }
  ok(shots>3,'turrets fire'); ok(launched>2,'hangars deploy units'); ok(maxUnits<=b.cap&&maxUnits>0,`hangars respect their unit cap (${maxUnits} ≤ ${b.cap})`);
  const core=()=>b.parts.find(p=>p.k==='core'); ok(!core(),'the core only arrives in its phase');
  const arm=b.parts.find(p=>p.k==='armor'), tur=b.parts.find(p=>p.k==='turret'); ok(arm.y>tur.y,'armour sits in front');
  const shoot=(p)=>{ st.bullets.push({x:p.x,y:p.y+p.r+2,vx:0,vy:-20,vid:++st.vid,hit:[]}); X.collide(st); };
  const hp0=arm.hp; shoot(arm); eq(arm.hp,hp0-1,'armour soaks a hit'); let g3=0; while(arm.alive&&g3++<99) shoot(arm); ok(!arm.alive,'and breaks');
  const pct=X.bossHp(b)/b.hpMax; ok(pct>b.pips[0],'non-vital armour doesn\'t drain the bar');
  for(const p of b.parts.filter(p=>p.vit)){ let g=0; while(p.alive&&g++<99) X.damagePart(st,b,p,1,null); }
  X.step(st,[]); eq(b.phase,1,'the phase changes when its vital parts fall'); ok(Math.abs(X.bossHp(b)/b.hpMax-b.pips[0])<1e-9,'right at its pip on the bar');
  for(let i=0;i<70;i++){ X.step(st,[]); st.ship.prot=1e9; } const c=core(); ok(c&&c.covered,'a standing shield generator makes the core immune');
  const chp=c.hp; shoot(c); eq(c.hp,chp,'shots clank off the covered core');
  const sh=b.parts.find(p=>p.k==='shield'); let g1=0; while(sh.alive&&g1++<99) X.damagePart(st,b,sh,1,null); X.step(st,[]); ok(!c.covered,'once the generator falls the core is exposed'); shoot(c); eq(c.hp,chp-1,'and takes hits');
  // beams: telegraph for 1 s before firing
  const bt=b.parts.find(p=>p.atk==='beam'); let tele=null, fireAt=null, idle=false;
  for(let i=0;i<900&&fireAt===null;i++){ X.step(st,[]); st.ship.prot=1e9; if(!bt.bm) idle=true; if(idle&&bt.bm&&bt.bm.st==='tele'&&tele===null) tele=st.tick; if(bt.bm&&bt.bm.st==='fire'&&tele!==null) fireAt=st.tick; }
  ok(tele!==null&&fireAt-tele===X.BEAM_TELE,`a beam glows for 1 s (${fireAt-tele} ticks) before it fires`);
  let g2=0; while(c.alive&&g2++<99) X.damagePart(st,b,c,1,null); X.step(st,[]); ok(!st.boss&&st.stats.bossKills.length===1,'the core falling in the last phase defeats the boss');
  for(let i=0;i<400&&st.phase==='play';i++) X.step(st,[]); eq(st.phase,'done','and clears the stage');
  // every campaign boss's phase thresholds and parts
  for(const id of X.BOSS_IDS){ const def=X.BOSS_DEFS[id], n=def.phases.length; ok(n>=2&&n<=(id==='sol'?5:4),`${def.name}: ${n} phases`); ok(def.phases.every((ph,i)=>ph.parts.some(p=>p.vital!==0&&X.PART_VITAL[p.k]||p.vital===1)),`${def.name}: every phase has something to destroy`); ok(def.phases[n-1].parts.some(p=>p.k==='core'),`${def.name}: a core in its last phase`); }
  ok(X.BOSS_DEFS.neso.phases.length===4,'Neso has 4 phases'); ok(X.BOSS_DEFS.despina.phases[2].cover==='shield','Despina: a shield generator must fall before the core');
  ok(!X.BOSS_DEFS.halimede&&!X.BOSS_DEFS.naiad&&!X.BOSS_DEFS.galatea&&!X.BOSS_DEFS.nereid,'Naiad, Galatea, Nereid and Halimede are retired'); ok(X.BOSS_DEFS.charon,'Charon guards Pluto'); ok(X.BOSS_DEFS.triton.phases.every(p=>p.fx&&p.fx.geyser),'Triton\'s geysers erupt in every phase'); ok(X.BOSS_DEFS.neso.phases[3].fx.storm,'Neso\'s storm in its last phase');
  ok(X.BOSS_IDS.every(id=>X.BOSS_DEFS[id].phases.every(p=>!(p.fx&&p.fx.shatter))),'no campaign boss splits into fragments (Halimede\'s shatter is retired)');
  // every campaign boss stays on the field (a move missing a field once gave NaN)
  for(const id of X.BOSS_IDS){ const bs=mk(X.BOSS_DEFS[id]); let fine=true; for(let i=0;i<900;i++){ X.step(bs,[]); bs.ship.prot=1e9; const b=bs.boss; if(!b) break; if(!Number.isFinite(b.x)||!Number.isFinite(b.y)||b.parts.some(p=>p.alive&&!(Number.isFinite(p.x)&&Number.isFinite(p.y)))){ fine=false; break; } } ok(fine,`${X.BOSS_DEFS[id].name}: stays on the field`); }
  // Thalassa: break one half and the other enrages
  const ts=mk(X.BOSS_DEFS.thalassa), tb=ts.boss; for(const p of tb.parts.filter(p=>p.half===0)){ let g=0; while(p.alive&&g++<99) X.damagePart(ts,tb,p,1,null); } X.step(ts,[]); eq(tb.enr,1,'Thalassa: breaking one half enrages the other');
  // seeded bosses stay within their heat's limits
  for(let h=0;h<=100;h+=10){ const d=X.assembleBoss('SEED|'+h,h); ok(d.phases.length===(h<45?2:3)&&d.phases.every(p=>p.parts.length>=1),`seeded boss at heat ${h}: ${d.phases.length} phases`); ok(X.SEEDED_NAMES.includes(d.name.split('-')[0]),`named after a small moon (${d.name})`); } }
sec('heat');
{ for(const k of X.HEAT_IDS){ const T=X.HEAT_TABLE[k]; let mono=true, prev=null; for(let h=0;h<=100;h++){ const v=X.heatAt(h)[k]; if(prev!==null&&(T.dir>0?v<prev-1e-9:v>prev+1e-9)) mono=false; prev=v; } ok(mono,`heat table: ${k} never gets easier as heat rises`); }
  eq(X.heatAt(150).espd,X.heatAt(100).espd,'heat is capped at 100'); eq(X.heatAt(-5).espd,X.heatAt(0).espd,'and floored at 0'); }
sec('determinism and saves');
{ const pol=(st,t)=>t%40===0?[['p','fire'],['p',t%80?'left':'right'],['r',t%80?'right':'left']]:t%40===20?[['r','fire']]:[];
  const cfg=X.levelCfg(X.LEVEL_BY.ne4,{fire:'hold'}), a=run(cfg,3000,pol), b=run(cfg,3000,pol); eq(X.fingerprint(a),X.fingerprint(b),'the same seed and inputs give the same run');
  const c=X.levelCfg(X.LEVEL_BY.ne10,{fire:'hold'}), s1=X.newRun(c); for(let i=0;i<900;i++) X.step(s1,pol(s1,i)); ok(!!s1.boss,'mid-boss');
  const s2=JSON.parse(JSON.stringify(X.snapshot(s1))); for(let i=900;i<2400;i++){ X.step(s1,pol(s1,i)); X.step(s2,pol(s2,i)); } eq(X.fingerprint(s2),X.fingerprint(s1),'a save mid-boss resumes exactly'); }
sec('Classic');
{ const c=X.classicCfg('normal',{}); const st=X.newRun(c); const types=[]; for(let n=1;n<=20;n++) types.push(X.stageSpec(st,n).t);
  ok(types.every((t,i)=>(i+1)%5===0?t==='b':(i+1)%4===0?t==='g':t==='n'),`a Gauntlet every 4th stage and a boss every 5th (${types.join('')})`);
  ok(X.stageSpec(st,5).heat<X.stageSpec(st,9).heat,'heat rises each stage'); ok(X.DIFFS.easy.heat0<X.DIFFS.normal.heat0&&X.DIFFS.normal.heat0<X.DIFFS.hard.heat0,'difficulty sets the starting heat');
  eq([1,2,3,4,5].map(X.milestoneXP),[25,30,35,40,45],'milestones every 5 stages pay 25 XP rising by 5'); eq(X.milestoneXP(9),50,'max 50 each'); eq(X.classicXP(100),200,'and 200 a run'); eq(X.milestoneAt(10),30,'paid as a stage multiple of 5 is cleared'); eq(X.milestoneAt(7),0,'');
  const m=X.defMods(); m.glass='on'; eq(X.modMult(m),2,'Glass cannon doubles the score'); m.wing='on'; ok(X.modMult(m)<2,'Wingman start lowers the multiplier');
  const S=X.defSave(); X.classicResult(S,c,{score:5000,stage:7}); X.classicResult(S,c,{score:3000,stage:9}); const r=X.recOf(S,'normal'); ok(r.best===5000&&r.stage===9,'records: best score and best stage per difficulty');
  const cm=X.classicCfg('normal',{swarm:'on'}); X.classicResult(S,cm,{score:9000,stage:12}); ok(r.bestMod===9000&&r.best===5000,'modified runs keep their own best');
  const sur=X.newRun(Object.assign(X.classicCfg('hard',{}),{seed:'SUR'})); ok(X.stageSpec(sur,14).surge>0&&!X.stageSpec(sur,3).surge,'past heat 100 Classic keeps getting harder (surge)'); }
const ROLE_OK=C=>[...X.ROLES,'mini',C.unique].every(k=>C.units[k]);
sec('campaign');
{ eq(X.CAMPAIGNS.length,10,'ten campaigns'); eq(X.CAMPAIGNS.map(C=>C.id),['pluto','neptune','uranus','saturn','jupiter','mars','moon','venus','mercury','sun'],'Pluto to the Sun, in order');
  eq(X.LEVELS.length,233,'all ten campaigns are built: Pluto (8) and nine worlds of 25'); for(const L of X.LEVELS){ const cfg=X.levelCfg(L); ok(cfg.stages.length>=1&&cfg.seed===`STC2|${L.id}`&&cfg.world===L.camp,`${L.id} loads with its fixed seed and world`); }
  const pl=X.LEVELS.filter(L=>L.ci===0), ne=X.LEVELS.filter(L=>L.ci===1);
  eq(pl.length,8,'Pluto: 8 levels'); eq(pl.filter(L=>L.boss).map(L=>L.n+':'+L.boss),['8:charon'],'Pluto: a small boss at 8'); ok(!pl[0].pupKinds.length&&pl[3].pupKinds.length,'Pluto: power-ups arrive at level 4');
  eq(pl.map(L=>L.intro).filter(Boolean),['dart','nautilus','jelly','spout','shellback'],'Pluto: the roles arrive one by one');
  eq(ne.length,25,'Neptune: 25 levels'); eq(ne.filter(L=>L.boss).map(L=>L.n+':'+L.boss),['5:thalassa','10:despina','15:proteus','20:triton','25:neso'],'Neptune: a boss every 5 levels');
  eq([1,10,11,20,21,25].map(n=>ne[n-1].ch),[0,0,1,1,2,2],'Neptune: chapters of 10, 10 and 5'); eq(ne[2].intro,'siren','the Siren arrives at level 3');
  ok([4,9,13,18,23].every(n=>ne[n-1].stages.some(s=>s.t==='g')),'Gauntlets at 4, 9, 13, 18 and 23'); ok([7,14,22].every(n=>ne[n-1].twist),'twists at 7, 14 and 22');
  ok(ne[0].heat<ne[23].heat&&ne[0].heat>=X.CAMPAIGNS[1].heat[0]&&ne[24].heat<=X.CAMPAIGNS[1].heat[1],'heat climbs Neptune\'s own curve'); ok(pl[7].heat<=15,'Pluto stays gentle');
  ok(X.CAMPAIGNS.every(C=>C.playable),'every world is playable');
  for(const [ci,u,b] of [[2,'tumbler',['miranda','ariel','umbriel','titania','oberon']],[3,'hooper',['mimas','enceladus','tethys','rhea','titan']],[4,'stormcell',['amalthea','io','europa','callisto','ganymede']],[5,'sapper',['deimos','phobos','valles','tharsis','olympus']],[6,'eclipser',['nubium','crisium','imbrium','serenity','tranquility']],[7,'smogger',['lada','alpha','aphrodite','ishtar','vesper']],[8,'blinker',['borealis','hollows','perihelion','caloris','quicksilver']],[9,'flare',['prominence','chromos','corona','helios','sol']]]){
    const ls=X.LEVELS.filter(L=>L.ci===ci), C=X.CAMPAIGNS[ci]; eq(ls.filter(L=>L.boss).map(L=>L.boss),b,`${C.name}: its five bosses`); eq(ls[2].intro,u,`${C.name}: its unique unit at level 3`);
    ok(ls.every(L=>X.levelCfg(L).world===C.id)&&ls[0].heat>=C.heat[0]&&ls[24].heat<=C.heat[1],`${C.name}: its own world and curve`); ok(C.names.length===25&&ROLE_OK(C),`${C.name}: 25 names and a name for every role`); }
  ok(X.CAMPAIGNS.slice(1).every((C,i,a)=>!i||C.heat[1]>a[i-1].heat[1]),'each world peaks a little higher, up to the Sun');
  eq(X.BOSS_DEFS.sol.phases.length,5,'Sol has five phases'); ok(['tumbler','hooper','stormcell','sapper','eclipser','smogger','blinker','flare'].every(u=>X.BOSS_DEFS.sol.phases.some(p=>p.parts.some(q=>q.unit===u))),'Sol launches a unique unit from every world');
  const tw={noroll:c=>!c.roll,onelife:c=>c.lives===1,nopups:c=>!c.pups,storm:c=>c.storm,dark:c=>c.dark};
  for(const L of X.LEVELS.filter(L=>L.twist)) ok(tw[L.twist](X.levelCfg(L)),`${L.id} applies its twist (${L.twist})`);
  // stars build up across attempts
  const S=X.defSave(), L=X.LEVEL_BY.pl1; let r=X.campaignResult(S,L,{ok:true,livesLost:1,acc:0.9,score:100}); eq(r.fresh,[0,2],'first clear: clear and accuracy');
  r=X.campaignResult(S,L,{ok:true,livesLost:0,acc:0.2,score:50}); eq(r.fresh,[1],'a later clear adds the missing star'); eq(X.campStars(S,'pl1'),3,'stars build up across attempts');
  r=X.campaignResult(S,L,{ok:false,livesLost:0,acc:1,score:1}); eq(r.fresh,[],'no stars without clearing');
  const S2=X.defSave(); eq(X.campaignResult(S2,L,{ok:true,livesLost:0,acc:1,score:1,assist:true}).fresh,[0,2],'an assisted run can\'t earn "no lives lost"');
  ok(X.unlocked(S,'pl2')&&!X.unlocked(S,'pl3'),'clearing a level unlocks the next'); ok(!X.campUnlocked(S,1),'Neptune opens after Pluto\'s last level'); ok(!X.campUnlocked(S,2),'a world not yet built stays shut');
  for(const L2 of X.LEVELS.filter(l=>l.ci===0)) X.campaignResult(S,L2,{ok:true,livesLost:0,acc:1,score:1}); ok(X.campUnlocked(S,1),'clearing Charon opens Neptune'); ok(!X.unlocked(S,'ne2'),'and Neptune starts at its level 1');
  // the strong bot clears every level (QUICK: one per kind)
  const ids=QUICK?['pl1','pl7','pl8','ne3','ne7','ne10','ne22','ne25']:X.LEVELS.map(L=>L.id);
  for(const id of ids){ const L2=X.LEVEL_BY[id]; let won=false; for(let s=0;s<3&&!won;s++) won=X.botPlay(X.levelCfg(L2),'strong',60*60*15,null,s).result.ok; ok(won,`the strong bot clears ${id} ${L2.name}`); } }
sec('campaign density');
{ const L=X.LEVEL_BY.ne6, c=X.levelCfg(L), st=X.newRun(c), plain=X.newRun(Object.assign({},c,{dens:null}));
  ok(L.dens&&L.dens[0]>1,'Neptune sets a density'); ok(!X.LEVEL_BY.pl4.dens,'Pluto has none');
  ok(st.stage.H.formSize>plain.stage.H.formSize,`a Neptune formation is bigger (${st.stage.H.formSize} vs ${plain.stage.H.formSize})`);
  ok(st.stage.H.maxDivers===plain.stage.H.maxDivers+L.dens[1],'and more dive groups fly at once');
  const b=X.newRun(X.levelCfg(X.LEVEL_BY.ne5)), bp=X.newRun(Object.assign({},X.levelCfg(X.LEVEL_BY.ne5),{dens:null}));
  ok(b.stage.H.maxDivers===bp.stage.H.maxDivers,'boss stages are left alone');
  const neso=X.BOSS_DEFS.neso.phases[0].parts; ok(neso.filter(p=>p.k==='armor').length===8&&neso.filter(p=>p.k==='hangar').every(p=>p.n===1),'Neso phase 1: 8 shields, hangars launch one Dart'); }
sec('Daily Mission');
{ const d='2026-11-27', a=X.dailyMission(d), b=X.dailyMission(d); eq(a,b,'the same date gives the same mission'); eq(a.wd,5,'27 Nov 2026 is a Friday'); eq(a.type,'boss','Friday: Boss');
  const exp={0:'boss',1:'eliminate',2:'survive',3:'eliminate',4:'survive',5:'boss'};
  const allCombos=new Set(Object.values(X.DAILY_COMBOS).flat().map(c=>c.join('+'))); let curated=true, typesOk=true, modsOk=true;
  for(let i=0;i<120;i++){ const date=X.dayDate(X.dayNum('2026-11-28')+i), m=X.dailyMission(date), D=X.DAILY_DAYS[m.wd];
    if(m.mods.length&&!allCombos.has(m.mods.join('+'))) curated=false; if(exp[m.wd]&&m.type!==exp[m.wd]) typesOk=false; if(m.wd===6&&!['eliminate','survive'].includes(m.type)) typesOk=false;
    if(m.mods.length<D.mods[0]||m.mods.length>D.mods[1]) modsOk=false; if(m.type==='boss') ok(!!m.bossName&&m.par>0,''); }
  ok(curated,'only curated modifier combinations'); ok(typesOk,'mission type by weekday'); ok(modsOk,'1-3 modifiers by weekday');
  const pins=JSON.parse(fs.readFileSync(path.join(__dirname,'daily_pins.json'),'utf8')); for(const [date,fp] of Object.entries(pins)){ const st=X.newRun(X.dailyCfg(date,{fire:'hold'})); for(let i=0;i<600;i++) X.step(st,[]); eq(X.fingerprint(st),fp,`${date} is pinned by fingerprint`); }
  const S=X.defSave(), today='2026-11-28', yest='2026-11-27'; let r=X.dailyResult(S,today,{ok:true,livesLost:0,acc:0.99,score:1000,ticks:9000},today); eq(r.xp,40,'Daily XP 20, doubled on its release day'); eq(r.stars,[1,1,1],'3 stars');
  eq(X.dailyResult(S,today,{ok:true,livesLost:0,acc:1,score:5,ticks:1},today),null,'one scored attempt'); const line=X.shareLine(today,X.dailyMission(today),S.daily);
  eq(X.dailyResult(S,yest,{ok:true,livesLost:2,acc:0.1,score:5,ticks:60},today).xp,20,'a past day pays 20'); ok(/^Starling Daily · Sat 28 Nov · (Survive|Eliminate) .+ · \d+:\d\d · 99% · ★★★$/.test(line),`share line (${line})`);
  const fri=X.dailyMission('2026-11-27'); ok(new RegExp(`^Starling Daily · Fri 27 Nov · Boss "${fri.bossName}" · 2:41 · 78% · ★★☆$`).test(X.shareLine('2026-11-27',fri,{stars:2,cleared:true,ticks:161*60,acc:0.78})),'the kickoff\'s share line');
  eq(S.dstreak.cur,1,'streak'); const S9=X.defSave(); X.dailyResult(S9,yest,{ok:true,livesLost:0,acc:1,score:1,ticks:1},yest); X.dailyResult(S9,today,{ok:true,livesLost:0,acc:1,score:1,ticks:1},today); eq(S9.dstreak.cur,2,'two days in a row'); const sur=X.dailyCfg('2026-12-01'); ok(sur.mission.type==='survive'&&sur.mission.secs>=120&&sur.mission.secs<=240,'Survive lasts 2-4 minutes');
  // missions end on their own condition
  const st=X.newRun(Object.assign(X.dailyCfg('2026-12-01'),{fire:'hold'})); st.cfg.mission.secs=2; for(let i=0;i<200&&st.phase==='play';i++){ X.step(st,[]); st.ship.prot=1e9; } eq(st.phase,'done','Survive: alive at the time completes it');
  const el=X.newRun(X.dailyCfg('2026-11-30')); el.cfg.mission.n=3; for(let i=0;i<3;i++){ const e=X.mkEnemy(el,'krill',{x:400,y:200,mode:'form'}); el.enemies.push(e); X.killEnemy(el,e,'t'); } X.step(el,[]); eq(el.phase,'done','Eliminate: N kills completes it');
  // the strong bot beats the seeded Daily bosses (QUICK: a few)
  const days=QUICK?[0,5,12]:Array.from({length:120},(_,i)=>i).filter(i=>X.dailyMission(X.dayDate(X.dayNum('2026-11-28')+i)).type==='boss');
  for(const i of days){ const date=X.dayDate(X.dayNum('2026-11-28')+i), cfg=X.dailyCfg(date); if(cfg.mission.type!=='boss') continue; let won=false; for(let s=0;s<3&&!won;s++) won=X.botPlay(cfg,'strong',60*60*12,null,s).result.ok; ok(won,`the strong bot beats ${date}'s boss ${cfg.mission.bossName}`); } }
sec('core');
{ const old={v:1,xp:400,ach:{},camp:{r1:{s:[1,0,1]}},look:{ship:'falcon'}}; const S=X.loadSave(JSON.stringify(old)); ok(S.xp===400&&S.look.ship==='falcon'&&S.look.enemy==='mech'&&S.ctl.layout==='dpad'&&Array.isArray(S.dweek),'an old save missing new fields loads through defSave()');
  eq(X.loadSave('nonsense').xp,0,'a broken save gives a fresh one');
  eq([1,2,3,4,5,6,7,8,9,10].map(l=>X.LV[l-1]),[0,50,150,300,525,825,1225,1725,2375,3175],'Sweep\'s first 10 level steps');
  for(let l=2;l<=10;l++) ok(X.rewardsAt(l).length>0,`a reward at level ${l} (${X.rewardsAt(l).join(', ')})`);
  const H=X.defSave(); X.refreshHints(H,'2026-11-28'); eq(H.hints,5,'hints: 5 a day'); X.useHint(H); X.useHint(H); eq(H.hints,3,'using hints'); X.refreshHints(H,'2026-11-28'); eq(H.hints,3,'no refill the same day'); X.refreshHints(H,'2026-11-29'); eq(H.hints,5,'refilled to 5 the next day');
  const up=X.addXP(H,600); eq(up.after,5,'XP levels (600 XP = level 5)'); eq(H.hints,9,'+1 hint per level-up (extras stack)'); H.hints=98; X.addXP(H,5000); eq(H.hints,99,'up to 99');
  const all=X.COS_KINDS.flatMap(([k])=>X.COS[k]); eq(all.length,35,'35 cosmetics'); ok(X.COS.ship.length===7&&X.COS.enemy.length===6&&X.COS.theme.length===7&&X.COS.theme[0].id==='world'&&X.COS.trail.length===4&&X.COS.bullet.length===3&&X.COS.fx.length===3&&X.COS.sound.length===2,'per the kickoff');
  for(const it of all) if(it.req) ok(X.ACH.some(a=>a.id===it.req),`${it.name} unlocks from a real achievement`);
  eq(X.ACH.length,92,'92 achievements'); eq(new Set(X.ACH.map(a=>a.id)).size,92,'unique ids');
  // achievements from a result
  const A=X.defSave(); const stats={bossKills:['charon'],bossNoHit:['charon'],bossFast:[],perfectStages:1,gPerfect:1,rescues:1,wingMax:3,diveKillsMax:10};
  const got=X.checkAch(A,{mode:'campaign',cfg:{},res:{ok:true,acc:0.95,volleys:40,stage:1,stats}}); for(const id of ['b_charon','untouch','pstage','pgaunt','sharp','rescue','twin','divebomb']) ok(got.includes(id),`achievement: ${id}`);
  ok(X.owned(A,X.COS.trail.find(t=>t.id==='comet'))&&X.owned(A,X.COS.enemy.find(t=>t.id==='wire')),'achievements unlock cosmetics');
  const C=X.defSave(); X.checkAch(C,{mode:'classic',cfg:{lives:1},res:{ok:false,stage:10,stats:Object.assign({},stats,{bossKills:[],bossNoHit:[],perfectStages:0,gPerfect:0,rescues:0,wingMax:0,diveKillsMax:0})}}); ok(C.ach.s10&&C.ach.hardcore,'Classic: stage 10, Hardcore');
  C.stats.closeCall=50; C.stats.kills=1000; C.dclears=7; C.d3=1; C.dstreak.best=7; C.dweek=[1,1,1,1,1,1,1]; X.checkAch(C,{}); for(const id of ['close','k1','d7','ds1','dstreak','dweek']) ok(!!C.ach[id],`achievement: ${id}`);
  // backup
  { const old=JSON.stringify({v:1,xp:500,camp:{r1:{s:[1,1,1],best:5}},campTab:2,look:{theme:'neptune'},ach:{c_rings:1},run:{mode:'campaign',lid:'f3'}}), m=X.loadSave(old);
    ok(m.v===2&&!Object.keys(m.camp).length&&m.xp===500&&!m.run&&m.look.theme==='world','v1 save: campaign stars reset, XP kept, theme to World colours');
    ok(X.owned(m,X.COS.ship.find(i=>i.id==='prism')),'the Prism ship earned before stays'); }
  const B=X.defSave(); B.xp=777; B.camp.pl1={s:[1,1,0],best:9}; const code=X.backupPlain(B); ok(code.startsWith('STARLING1.'),'backup code'); const back=X.parseBackup(code); ok(back.xp===777&&back.camp.pl1.best===9,'backup round trip'); eq(X.parseBackup('DRIFT1.xyz'),null,'other games\' codes are refused');
  // Arcade contract
  const mem={}, store={get:k=>mem[k]===undefined?null:mem[k],set:(k,v)=>mem[k]=v}; mem['arcade.v1']=JSON.stringify({name:'Ali',set:{sfx:false,music:false,motion:false,cb:true,lefty:true,lang:'de',appearance:'dark',haptics:false,fullscreen:true}});
  const P=X.applyShared(X.defSave(),X.readArcade(store)); ok(P.name==='Ali'&&P.sfx===false&&P.cb===true&&P.lefty===true&&P.lang==='de'&&P.appearance==='dark','shared settings and the name come from arcade.v1');
  const sm=X.summary(A); for(const k of ['v','game','ver','level','maxLevel','xp','xpLevel','xpNext','ach','hi','last']) ok(sm[k]!==undefined,`the summary has ${k}`);
  eq(sm.game,'starling',''); eq(sm.maxLevel,10,''); eq(sm.ach.length,92,''); eq(sm.hi.map(h=>h[0]),['Best Classic stage','Campaign stars','Bosses defeated'],'summary highlights'); ok(/^\d+\/699$/.test(sm.hi[1][1])&&/^\d+\/46$/.test(sm.hi[2][1]),''); }
const r=res(); console.log(`\n${r.pass} passed, ${r.fail} failed (${((Date.now()-t0)/1000).toFixed(1)} s${QUICK?', QUICK':''})`); process.exit(r.fail?1:0);
