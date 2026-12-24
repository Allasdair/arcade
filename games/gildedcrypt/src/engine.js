// ===================== Gilded Crypt: the rules =====================
// step(st, inputs) advances the run by one tick (60 a second). No DOM, no timers; the state is plain JSON.
// Whole numbers only: a cell is 1,024 units and speeds are units per tick, so a run is the same on every device.
// The engine knows monster roles, never skins: heroes and monster packs live in the drawing code.
const HZ=60, U=1024, HERO_V=102;            // 6 cells a second
const BUF=30, CUT=300;                      // a turn is remembered for 0.5 s; just past a junction it still counts
const TRAIL_T=480, TRAIL_MAX=60;            // footprints fade after 8 s
const PASS_T=16, PASS_CD=300;               // a passage takes about a quarter second, then rests 5 s
const CROWN_T=540, BOOTS_T=360, READY_T=150, CAUGHT_T=66, CLEAR_T=80;
const WAKE_R=4, WAKE_T=30, SPRINT_T=180, SLEEP_MIN=240;
const BELL_T=240, BELL_CD=480, BELL_SEE=9, STAMP_T=60, DAZE_T=120, MINO_CD=150, CRACK_T=120;
const PTS={coin:10,crown:500,gem:100,floor:500,life:250};
const ROLES=['tracker','flanker','guardian','sleeper'];
const ROLE_NAMES={tracker:'Tracker',flanker:'Flanker',guardian:'Guardian',sleeper:'Sleeper',jailer:'Jailer',mino:'Minotaur'};
// spd: monster speed as % of the hero's; hunt/rest and stone in seconds
const DIFFS={
 easy:{name:'Easy',roles:['tracker','sleeper'],spd:75,hunt:12,rest:8,relics:4,stone:8,mult:1,xp:10},
 normal:{name:'Normal',roles:['tracker','sleeper','flanker'],spd:85,hunt:16,rest:6,relics:3,stone:7,mult:1.5,xp:15},
 hard:{name:'Hard',roles:['tracker','sleeper','flanker','guardian'],spd:89,hunt:20,rest:5,relics:3,stone:5,mult:2,xp:22},
 expert:{name:'Expert',roles:['tracker','sleeper','flanker','guardian'],jailer:1,spd:94,hunt:24,rest:4,relics:2,stone:4,mult:2.5,xp:30}};
const DIFF_IDS=['easy','normal','hard','expert'];
const defMods=()=>({torch:false,passages:true,relics:true,lives:3});
const isPlain=m=>!m.torch&&m.passages&&m.relics&&m.lives===3;
const modMult=m=>(m.torch?1.25:1)*(m.passages?1:1.1)*(m.relics?1:1.3)*(m.lives===1?1.5:1);

// cfg: everything that shapes a run (plain data). x overrides anything.
function makeCfg(diff,mods,x){ const D=DIFFS[diff], m=Object.assign(defMods(),mods||{});
  return Object.assign({seed:'x',size:'m',shape:'',diff,roles:D.roles.slice(),spd:D.spd,hunt:D.hunt,rest:D.rest,relics:m.relics?D.relics:0,stone:D.stone,passes:m.passages?2:0,boots:1,
    jailer:D.jailer||0,mino:0,torch:m.torch?1:0,lives:m.lives,crown:1,delve:0,silent:0,limit:0,mult:D.mult*modMult(m),mods:m},x||{}); }
// Delve: a little faster every 2 floors and one more kind of monster every 3, up to Expert
function floorCfg(cfg,floor){ if(!cfg.delve) return cfg; const E=DIFFS.expert, k=Math.floor((floor-1)/2), roles=cfg.roles.slice(), more=Math.floor((floor-1)/3);
  for(let i=0,n=more;i<4&&n>0;i++) if(!roles.includes(ROLES[i])){ roles.push(ROLES[i]); n--; }
  return Object.assign({},cfg,{spd:Math.max(cfg.spd,Math.min(E.spd,cfg.spd+4*k)),hunt:Math.max(cfg.hunt,Math.min(E.hunt,cfg.hunt+2*k)),rest:Math.min(cfg.rest,Math.max(E.rest,cfg.rest-k)),stone:Math.min(cfg.stone,Math.max(E.stone,cfg.stone-k)),relics:Math.min(cfg.relics,Math.max(E.relics,cfg.relics-Math.floor(k/2))),roles,jailer:cfg.jailer||(floor>=10?1:0)}); }
const specOf=(cfg,floor)=>({seed:cfg.seed+(cfg.delve?'|F'+floor:''),size:cfg.size,shape:cfg.shape,relics:cfg.relics,passes:cfg.passes,boots:cfg.boots,roles:cfg.roles,jailer:cfg.jailer,mino:cfg.mino,coins:cfg.coins||0});
const fcOf=st=>floorCfg(st.cfg,st.floor);
const dungeonOf=st=>dungeonFor(specOf(fcOf(st),st.floor));
const dd=(D,a,b)=>D.dist[D.ix[a]*D.N+D.ix[b]];
const unitsFor=pct=>Math.round(HERO_V*pct/100);

function newRun(cfg){ const st={v:1,cfg,rng:rngFrom(cfg.seed+'|run'),tick:0,time:0,floor:1,lives:cfg.lives,score:0,phase:'ready',pt:READY_T,ev:[],h:null,m:[],
    stats:{coins:0,caught:0,relics:0,gems:0,allGems:0,lost:0,trapdoor:0,wakes:0,bells:0,crowns:0,floors:0,passes:0,steps:0,cold:0,unseen:0,letlie:0,bare:0,clean:0}};
  startFloor(st); return st; }
function startFloor(st){ const D=dungeonOf(st), c=fcOf(st); st.gold=D.gold.slice(); st.goldN=D.gold.length; st.relics=D.relics.slice(); st.bootsAt=D.boots; st.boots=0; st.crown=null; st.crowns=c.crown&&!c.silent?2:0;
  st.pcd=D.pass.map(()=>0); st.stone=0; st.gems=0; st.open=0; st.fl={relics:0,caught:0,lost:0,wakes:0,bells:0,steps:0}; st.ftime=0; placeActors(st); st.phase='ready'; st.pt=READY_T; }
// c: the cell just left (or stood on) · d: heading · p: how far towards the next cell, 0..U · mv: moving
function placeActors(st){ const D=dungeonOf(st), c=fcOf(st); st.h={c:D.stairs,d:firstDir(D,D.stairs),p:0,mv:0,want:-1,wt:0,safe:0,pass:0}; st.trail=[]; st.tk=0; st.hunt=0; st.ht=c.rest*HZ/2|0; st.bell=0; st.stone=0;
  st.m=c.roles.map((r,i)=>({r,i,c:D.starts[i],d:firstDir(D,D.starts[i]),p:0,s:r==='sleeper'?'sleep':'go',t:0,k:-1,tg:-1,gem:0}));
  if(c.jailer) st.m.push({r:'jailer',i:st.m.length,c:D.route[0],d:firstDir(D,D.route[0]),p:0,s:'go',t:0,k:0,tg:-1,gem:0,cd:0});
  if(c.mino) st.m.push({r:'mino',i:st.m.length,c:D.mino,d:firstDir(D,D.mino),p:0,s:'go',t:0,k:-1,tg:-1,gem:0,cd:MINO_CD}); }
const firstDir=(D,c)=>{ for(const d of [0,1,3,2]) if(D.ex[c]>>d&1) return d; return 0; };
const isOpen=(D,c,d)=>!!(D.ex[c]>>d&1);
const nextOf=(D,a)=>a.p>0?a.c+D.step[a.d]:a.c;
const posX=(D,a)=>(a.c%D.W)*U+DX[a.d]*a.p, posY=(D,a)=>((a.c/D.W)|0)*U+DY[a.d]*a.p;
const nearCell=(D,a)=>a.p>U/2?a.c+D.step[a.d]:a.c;
const ev=(st,...e)=>st.ev.push(e);
const scoreOf=st=>Math.round((st.score+(st.phase==='done'?st.lives*PTS.life:0))*st.cfg.mult/5)*5;
const passFrom=(D,c,d)=>{ for(let k=0;k<D.pass.length;k++) for(let s=0;s<2;s++){ const e=D.pass[k][s]; if(e.c===c&&e.d===d) return [k,s]; } return null; };

// inputs: directions 0..3 (a turn asked for in this tick). Holding a key simply asks again every tick.
function step(st,inputs){ st.ev=[]; st.tick++; if(st.phase==='done'||st.phase==='over') return st; for(const d of inputs||[]) if(d>=0&&d<4){ st.h.want=d; st.h.wt=BUF; }
  if(st.phase==='ready'){ if(st.h.want>=0) st.h.wt=BUF; if(--st.pt<=0){ st.phase='play'; ev(st,'go'); } return st; }
  if(st.phase==='caught'){ if(--st.pt<=0){ if(st.lives<=0&&!st.cfg.silent){ st.phase='over'; ev(st,'over'); } else { if(st.cfg.silent){ startFloor2(st); st.pt=30; } else placeActors(st); st.phase='ready'; st.pt=st.cfg.silent?30:READY_T; } } return st; }
  if(st.phase==='clear'){ if(--st.pt<=0){ if(st.cfg.delve){ st.floor++; if((st.floor-1)%3===0&&st.lives<5){ st.lives++; ev(st,'life'); } startFloor(st); ev(st,'floor',st.floor); } else st.phase='done'; } return st; }
  st.time++; st.ftime++; if(st.cfg.limit&&st.time>=st.cfg.limit*HZ){ st.phase='over'; st.why='time'; ev(st,'over'); return st; }
  if(st.cfg.silent) return stepSilent(st);
  const D=dungeonOf(st), c=fcOf(st), h=st.h;
  // timers
  if(st.stone>0){ st.stone--; if(st.stone===CRACK_T) ev(st,'crack'); if(st.stone===0) ev(st,'unstone'); }
  else if(--st.ht<=0){ st.hunt=st.hunt?0:1; st.ht=(st.hunt?c.hunt:c.rest)*HZ; for(const m of st.m) if(m.s==='go'&&m.r!=='jailer'&&m.r!=='mino'){ turnRound(D,m); m.k=-1; m.tg=-1; } ev(st,st.hunt?'hunt':'rest'); }
  if(st.bell>0) st.bell--; if(st.boots>0&&--st.boots===0) ev(st,'bootsOff'); for(let k=0;k<st.pcd.length;k++) if(st.pcd[k]>0&&--st.pcd[k]===0) ev(st,'passOpen',k);
  while(st.trail.length&&(st.tick-st.trail[0].t>TRAIL_T||st.trail.length>TRAIL_MAX)) st.trail.shift();
  if(st.crown){ if(--st.crown.t<=0) st.crown=null; } else if(st.crowns>0&&st.gold.length<=st.goldN*(st.crowns===2?.66:.33)){ st.crowns--; const o=D.nodes.filter(x=>dd(D,x,nearCell(D,h))>=8&&x!==D.stairs&&!st.relics.includes(x)); st.crown={c:o[rint(st.rng,o.length)],t:CROWN_T}; ev(st,'crownIn'); }
  // the hero
  const px=posX(D,h), py=posY(D,h); moveHero(st,D); if(st.phase!=='play') return st;
  // the monsters
  for(const m of st.m){ const mx=posX(D,m), my=posY(D,m); if(!(st.stone>0&&m.r!=='mino')) moveMonster(st,D,c,m); if(h.pass||h.safe>0) continue;
    // contact: within 0.6 of a cell now, or having swapped sides within this tick
    const hx=posX(D,h), hy=posY(D,h), x=posX(D,m), y=posY(D,m), near=Math.abs(hx-x)+Math.abs(hy-y)<U*.6, swap=(hx===x&&px===mx&&(hy-y)*(py-my)<0)||(hy===y&&py===my&&(hx-x)*(px-mx)<0);
    if(near||swap) touch(st,m); if(st.phase!=='play') return st; }
  if(h.safe>0) h.safe--; return st; }
function touch(st,m){ if(m.r==='jailer') return; if(m.r==='mino'){ if(m.s!=='daze') caught(st,m); return; }
  if(st.stone>0){ if(m.gem){ m.gem=0; st.gems++; st.stats.gems++; st.score+=PTS.gem*st.gems; ev(st,'gem',PTS.gem*st.gems,m.i); if(st.gems===st.m.filter(x=>x.r!=='jailer'&&x.r!=='mino').length&&st.gems>1) st.stats.allGems++; } return; }
  if(m.s==='sleep'||m.s==='wake') return; caught(st,m); }
function caught(st,m){ st.stats.caught++; st.fl.caught++; if(!st.cfg.silent) st.lives--; st.phase='caught'; st.pt=CAUGHT_T; ev(st,'caught',m?m.r:''); }
function turnRound(D,a){ if(a.p>0){ a.c+=D.step[a.d]; a.p=U-a.p; a.d=opp(a.d); } else if(isOpen(D,a.c,opp(a.d))) a.d=opp(a.d); }

// ---------- the hero ----------
function moveHero(st,D){ const h=st.h; if(h.pass>0){ if(--h.pass===0){ const e=D.pass[h.pk][1-h.ps]; h.c=e.c; h.p=0; h.d=opp(e.d); h.mv=1; if(!isOpen(D,h.c,h.d)){ const w=[1,3,2,0].find(d=>isOpen(D,h.c,d)); h.d=w; h.mv=0; } if(h.want>=0&&h.wt>0&&isOpen(D,h.c,h.want)){ h.d=h.want; h.mv=1; h.want=-1; } h.safe=20; arrive(st,D); ev(st,'passOut',e.a); } return; }
  if(h.want>=0&&h.wt>0) h.wt--; else h.want=-1;
  if(h.want>=0&&h.p>0){ // between cells: turning round is instant, and a turn just missed still counts
    if(h.want===opp(h.d)){ turnRound(D,h); h.mv=1; h.want=-1; }
    else if(h.p<=CUT&&h.want!==h.d&&isOpen(D,h.c,h.want)){ ev(st,'cut',DX[h.d]*h.p,DY[h.d]*h.p); h.p=0; h.d=h.want; h.want=-1; } }
  if(h.p===0) heroAt(st,D); if(h.pass||!h.mv) return;
  h.p+=HERO_V; if(h.p>=U){ const over=h.p-U; h.c+=D.step[h.d]; h.p=0; arrive(st,D); if(st.phase!=='play') return; heroAt(st,D); if(h.mv&&!h.pass) h.p=over; } }
// at the middle of a cell: take the turn asked for, else keep going, else stop
function heroAt(st,D){ const h=st.h; if(h.want>=0){ if(isOpen(D,h.c,h.want)){ h.d=h.want; h.mv=1; h.want=-1; return; }
    const pf=passFrom(D,h.c,h.want); if(pf&&!st.pcd[pf[0]]){ h.d=h.want; h.want=-1; h.pk=pf[0]; h.ps=pf[1]; h.pass=PASS_T; h.mv=0; st.pcd[pf[0]]=PASS_CD+PASS_T; st.stats.passes++;
      if(st.stone===0&&st.m.some(m=>m.r!=='jailer'&&m.s!=='sleep'&&dd(D,nearCell(D,m),h.c)<=2)) st.stats.trapdoor++; ev(st,'passIn',D.pass[pf[0]][pf[1]].a); return; } }
  h.mv=isOpen(D,h.c,h.d)?1:0; }
function arrive(st,D){ const h=st.h, c=h.c; if(!st.boots) st.trail.push({c,t:st.tick,k:st.tk++}); else st.tk+=2;
  const g=st.gold.indexOf(c); if(g>=0){ st.gold.splice(g,1); st.score+=PTS.coin; st.stats.coins++; ev(st,'coin',c); if(!st.gold.length){ st.open=1; ev(st,'open'); } }
  const r=st.relics.indexOf(c); if(r>=0){ st.relics.splice(r,1); st.stone=fcOf(st).stone*HZ; st.gems=0; st.stats.relics++; st.fl.relics++; for(const m of st.m) m.gem=m.r==='jailer'||m.r==='mino'?0:1; ev(st,'relic',c); }
  if(st.bootsAt===c){ st.bootsAt=-1; st.boots=BOOTS_T; ev(st,'boots',c); }
  if(st.crown&&st.crown.c===c){ st.crown=null; st.score+=PTS.crown; st.stats.crowns++; ev(st,'crown',c); }
  if(st.open&&c===D.stairs) floorClear(st); }
function floorClear(st){ st.phase='clear'; st.pt=CLEAR_T; st.score+=PTS.floor; st.stats.floors++; const f=st.fl, c=fcOf(st); if(!f.relics&&!c.silent) st.stats.bare++; if(!f.caught) st.stats.clean++; if(c.roles.includes('sleeper')&&!f.wakes) st.stats.letlie++; if(c.jailer&&!f.bells) st.stats.unseen++; st.stats.cold=Math.max(st.stats.cold,f.lost); ev(st,'clear'); }

// ---------- the monsters ----------
// They choose only at the middle of a cell, and turn round only when a hunt starts or stops.
function moveMonster(st,D,c,m){ const h=st.h; if(m.t>0) m.t--; if(m.cd>0) m.cd--;
  let v=unitsFor(c.spd);
  if(m.r==='sleeper'){ const near=dd(D,nearCell(D,m),nearCell(D,h));
    if(m.s==='sleep'){ if(m.t===0&&((near<=WAKE_R&&!st.boots&&!h.pass)||st.bell===BELL_T-1)){ m.s='wake'; m.t=WAKE_T; st.stats.wakes++; st.fl.wakes++; ev(st,'wake',m.i); } return; }
    if(m.s==='wake'){ if(m.t===0){ m.s='go'; m.t=SPRINT_T; } return; }
    if(m.t===0&&m.p===0){ m.s='sleep'; m.t=SLEEP_MIN; ev(st,'doze',m.i); return; }
    v=unitsFor(Math.min(104,c.spd+14)); }
  else if(m.r==='jailer'){ v=unitsFor(55); if(m.cd===0&&!h.pass&&sees(D,m,h,BELL_SEE,m.d)){ m.cd=BELL_CD; st.bell=BELL_T; st.stats.bells++; st.fl.bells++; ev(st,'bell',m.i); } if(m.cd>BELL_CD-40) return; }
  else if(m.r==='mino'){ if(m.s==='stamp'){ if(m.t===0){ m.s='charge'; ev(st,'charge',m.i); } return; } if(m.s==='daze'){ if(m.t===0){ m.s='go'; m.cd=MINO_CD; } return; }
    if(m.s==='go'&&m.cd===0&&m.p===0&&!h.pass){ for(let d=0;d<4;d++) if(sees(D,m,h,10,d)){ m.d=d; m.s='stamp'; m.t=STAMP_T; ev(st,'stamp',m.i); return; } }
    v=unitsFor(m.s==='charge'?210:Math.min(72,c.spd-12)); if(st.stone>0) v>>=1; }
  if(m.p===0) choose(st,D,c,m); if(m.s==='daze') return;
  m.p+=v; if(m.p>=U){ const over=m.p-U; m.c+=D.step[m.d]; m.p=0; if(m.r==='sleeper'&&m.t===0) return; if(m.r==='mino'&&m.s==='go') return; choose(st,D,c,m); if(m.s!=='daze') m.p=over; } }
// a clear view of the hero along a straight corridor, in direction d
function sees(D,m,h,r,d){ let c=nearCell(D,m); const t=nearCell(D,h); if(c===t) return true; for(let k=0;k<r;k++){ if(!isOpen(D,c,d)) return false; c+=D.step[d]; if(c===t) return true; } return false; }
function toward(st,D,m,target){ let b=-1, bv=1e9; for(let d=0;d<4;d++){ if(!isOpen(D,m.c,d)||(d===opp(m.d)&&D.exits[m.c]>1)) continue; const v=dd(D,m.c+D.step[d],target); if(v<bv){ bv=v; b=d; } } if(b>=0) m.d=b; }
function wander(st,D,m){ if(m.tg<0||m.c===m.tg||rnd(st.rng)<.02) m.tg=D.nodes[rint(st.rng,D.nodes.length)]; toward(st,D,m,m.tg); }
function choose(st,D,c,m){ const h=st.h, hc=nearCell(D,h);
  if(m.r==='jailer'){ if(m.c===D.route[m.k]) m.k=(m.k+1)%D.route.length; toward(st,D,m,D.route[m.k]); return; }
  if(m.r==='mino'){ if(m.s==='charge'){ if(!isOpen(D,m.c,m.d)){ m.s='daze'; m.t=DAZE_T; m.p=0; ev(st,'crash',m.i); } return; } if(D.exits[m.c]>2||!isOpen(D,m.c,m.d)) toward(st,D,m,hc); return; }
  if(m.r==='sleeper'){ toward(st,D,m,hc); return; }
  if(st.bell>0&&!h.pass){ m.k=-1; toward(st,D,m,hc); return; }
  if(!st.hunt){ m.k=-1; wander(st,D,m); return; }
  if(m.r==='tracker') track(st,D,m); else if(m.r==='flanker') toward(st,D,m,dd(D,m.c,hc)<=2?hc:ahead(D,h,hc)); else guard(st,D,m,hc); }
// Tracker: walks the footprints one by one, in the order they were made
function track(st,D,m){ const T=st.trail; if(m.k>=0){ // the next print must be next to this one; if it lies behind, the first later print it can reach will do
    for(const f of T){ if(f.k<=m.k) continue; for(let d=0;d<4;d++) if(isOpen(D,m.c,d)&&d!==opp(m.d)&&m.c+D.step[d]===f.c&&f.k<=m.k+3){ m.d=d; m.k=f.k; return; } if(f.k>m.k+3) break; }
    // no print to step on: it has caught up with the hero, or the trail breaks here
    const last=T.length?T[T.length-1].k:-1; if(!st.boots&&!st.h.pass&&last-m.k<=2&&dd(D,m.c,nearCell(D,st.h))<=3){ toward(st,D,m,nearCell(D,st.h)); const f=[...T].reverse().find(f=>f.c===m.c+D.step[m.d]); if(f) m.k=f.k; return; }
    m.k=-1; m.lostT=st.tick; st.stats.lost++; st.fl.lost++; ev(st,'lost',m.i); }
  // sniffing: stand on a print, or head for the nearest within 10 cells
  let b=null, bv=11; for(const f of T){ const v=dd(D,m.c,f.c); if(v<bv||(v===bv&&b&&f.k>b.k)){ bv=v; b=f; } }
  if(b&&!(m.lostT&&st.tick-m.lostT<150)){ if(bv===0){ m.k=b.k; const n=T.find(f=>f.k===m.k+1); if(n){ for(let d=0;d<4;d++) if(isOpen(D,m.c,d)&&d!==opp(m.d)&&m.c+D.step[d]===n.c){ m.d=d; m.k=n.k; ev(st,'scent',m.i); return; } } toward(st,D,m,nearCell(D,st.h)); m.k=-1; return; } toward(st,D,m,b.c); return; }
  wander(st,D,m); }
// Flanker: the second junction ahead of the hero
function ahead(D,h,hc){ let c=hc, d=h.d, n=0; for(let k=0;k<12;k++){ if(!isOpen(D,c,d)){ const o=[0,1,2,3].filter(x=>x!==opp(d)&&isOpen(D,c,x)); if(!o.length) break; d=o[0]; } c+=D.step[d]; if(D.exits[c]>2&&++n===2) break; } return c; }
// Guardian: walks the part of the dungeon (a ninth of it) that has the most gold left, and chases anyone who comes close
function goldZone(st,D){ const n=new Array(9).fill(0); for(const g of st.gold) n[Math.min(2,(g%D.W)*3/D.W|0)+3*Math.min(2,((g/D.W)|0)*3/D.H|0)]++; let b=0; for(let i=1;i<9;i++) if(n[i]>n[b]) b=i; return b; }
const zoneOf=(D,c)=>Math.min(2,(c%D.W)*3/D.W|0)+3*Math.min(2,((c/D.W)|0)*3/D.H|0);
function guard(st,D,m,hc){ const v=dd(D,m.c,hc); if(v<=(m.k===1?9:6)){ m.k=1; toward(st,D,m,hc); return; } m.k=0; if(!st.gold.length){ toward(st,D,m,D.stairs); return; }
  const z=goldZone(st,D); if(m.tg<0||m.c===m.tg||!st.gold.includes(m.tg)||zoneOf(D,m.tg)!==z){ const o=st.gold.filter(g=>zoneOf(D,g)===z); m.tg=o[rint(st.rng,o.length)]; } toward(st,D,m,m.tg); }

// ---------- Silent Step: a turn-based puzzle ----------
// One move is one node (two cells). When the hero moves, every monster moves too.
// walker: goes straight on and turns only at a wall (right first) · stalker: takes the shortest way to the hero, but never turns round
const SIL_T=11;
const nodeStep=(D,n,d)=>isOpen(D,n,d)?n+2*D.step[d]:-1;
function silentDir(D,m,hero){ if(m.r==='walker'){ for(const d of [m.d,(m.d+1)&3,(m.d+3)&3,opp(m.d)]) if(isOpen(D,m.c,d)) return d; return m.d; }
  let b=-1,bv=1e9; for(let d=0;d<4;d++){ if(!isOpen(D,m.c,d)||d===opp(m.d)) continue; const v=dd(D,m.c+2*D.step[d],hero); if(v<bv){ bv=v; b=d; } } return b<0?opp(m.d):b; }
function startFloor2(st){ const s=st.stats; startFloor(st); setupSilent(st); st.moves=0; }
function setupSilent(st){ const P=st.cfg.silent; st.m=P.mon.map((m,i)=>({r:m.r,i,c:m.c,d:m.d,p:0,s:'go',t:0,k:-1,tg:-1,gem:0})); st.gold=P.gold.slice(); st.goldN=P.gold.length; st.relics=[]; st.bootsAt=-1; st.moves=0; }
function newSilent(cfg){ const st=newRun(cfg); setupSilent(st); st.phase='ready'; st.pt=30; return st; }
function stepSilent(st){ const D=dungeonOf(st), h=st.h; if(st.anim>0){ st.anim--; const k=SIL_T-st.anim; h.p=Math.round(2*U*k/SIL_T); for(const m of st.m) m.p=Math.round(2*U*k/SIL_T);
    // meeting halfway, or on the same node
    for(const m of st.m) if(Math.abs(posX(D,h)-posX(D,m))+Math.abs(posY(D,h)-posY(D,m))<U*.6){ st.anim=0; caught(st,m); return st; }
    if(k===6) takeSilent(st,h.c+D.step[h.d]);
    if(st.anim===0){ h.c+=2*D.step[h.d]; h.p=0; h.mv=0; for(const m of st.m){ m.c+=2*D.step[m.d]; m.p=0; } takeSilent(st,h.c); if(st.open&&h.c===D.stairs){ floorClear(st); return st; } if(st.moves>=st.cfg.silent.max){ ev(st,'steps'); st.stats.caught++; st.fl.caught++; st.phase='caught'; st.why='steps'; st.pt=CAUGHT_T; } }
    return st; }
  if(h.want>=0){ if(isOpen(D,h.c,h.want)){ h.d=h.want; h.mv=1; st.moves++; st.stats.steps++; const to=h.c+2*D.step[h.d]; for(const m of st.m) m.d=silentDir(D,m,to); st.anim=SIL_T; ev(st,'step'); } else h.d=h.want; h.want=-1; }
  return st; }
function takeSilent(st,c){ const g=st.gold.indexOf(c); if(g>=0){ st.gold.splice(g,1); st.score+=PTS.coin; st.stats.coins++; ev(st,'coin',c); if(!st.gold.length){ st.open=1; ev(st,'open'); } } }
// the shortest answer, by breadth-first search (tools and tests only): a list of directions, or null
function solveSilent(D,P,cap){ const gi=new Map(P.gold.map((g,i)=>[g,i])), full=(1<<P.gold.length)-1, key=(h,ms,g)=>{ let k=D.ix[h]; for(const m of ms) k=k*D.N*4+D.ix[m.c]*4+m.d; return k*(full+1)+g; };
  let q=[{h:D.stairs,ms:P.mon,g:0,b:null,d:-1}]; const seen=new Set([key(D.stairs,P.mon,0)]); let n=0;
  while(q.length){ const nx=[]; for(const s of q) for(let d=0;d<4;d++){ if(!isOpen(D,s.h,d)) continue; const to=s.h+2*D.step[d], ms=s.ms.map(m=>{ const e=silentDir(D,m,to); return {r:m.r,c:m.c+2*D.step[e],d:e,f:m.c}; });
      if(ms.some(m=>m.c===to||(m.c===s.h&&m.f===to))) continue; let g=s.g; if(gi.has(to)) g|=1<<gi.get(to); const v={h:to,ms,g,b:s,d}; if(g===full&&to===D.stairs){ const o=[]; for(let x=v;x.b;x=x.b) o.push(x.d); return o.reverse(); }
      const k=key(to,ms,g); if(seen.has(k)) continue; seen.add(k); if(++n>(cap||400000)) return null; nx.push(v); } q=nx; }
  return null; }

// ---------- saving ----------
const snapshot=st=>JSON.parse(JSON.stringify(Object.assign({},st,{ev:[]})));
const isSilent=cfg=>!!cfg.silent;
const beginRun=cfg=>cfg.silent?newSilent(cfg):newRun(cfg);
// time not counted: the 3-2-1, being caught and the climb out
const fmtTime=s=>{ s=Math.max(0,Math.floor(s)); return Math.floor(s/60)+':'+String(s%60).padStart(2,'0'); };
const timeOf=st=>Math.floor(st.time/HZ);
