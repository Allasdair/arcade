// ===================== Rank & File bosses =====================
// Bosses keep the march: they move on the tick, turn at the edges and come down a shelf at a time.
// Each has one weak point that opens and closes, so the fight is about timing.
const BOSS_DEFS={
 nutcracker:{name:'The Nutcracker',hw:66,hh:78,phases:[7,8],ivA:30,ivB:15},
 carousel:{name:'The Carousel',hw:124,hh:62,phases:[5,6,7],ivA:32,ivB:18},
 clock:{name:'The Grand Clock',hw:86,hh:92,phases:[5,5,6,6],ivA:34,ivB:18}};
const BOSS_IDS=Object.keys(BOSS_DEFS);
const BOSS_STEP=14, BOSS_Y=178;
// The Nutcracker: his jaw opens for 3 of every NUT_CYCLE steps, and he spits as it opens
const NUT_CYCLE=[8,7], NUT_OPEN=3, JAW_HW=26;
// The Carousel: riders turn round the pole on a flat ring; those in front shield it
const RIDERS=[7,8,9], RING_X=104, RING_Y=30, RING_SPIN=[.55,-.75,.95], POLE_HW=13;
// The Grand Clock: break the pendulum to stop the tick and open the case
const PEND_HP=[2,2,3,3], PEND_R=17, OPEN_T=330, CASE_HW=32, HAND_WARN=66, NUMERAL_T=[520,440,380,330], NUMERAL_MAX=4;
function spawnBoss(st,id,tough){ const d=BOSS_DEFS[id], k=st.stage.H.bossHp*(1+.25*(tough||0)), ph=d.phases.map(n=>Math.max(2,Math.round(n*k))), max=ph.reduce((a,b)=>a+b,0);
  const b={id,x:FW/2,y:BOSS_Y,y0:BOSS_Y,hw:d.hw,hh:d.hh,dir:1,t:0,n:0,iv:d.ivA,ph:0,phs:ph,hp:max,max,inv:0,fl:0,fireT:90,tough:tough||0};
  if(id==='carousel'){ b.rot=0; b.riders=[]; } if(id==='clock'){ b.pend=0; b.php=0; b.open=0; b.numT=300; b.hand=null; b.quarter=0; }
  st.boss=b; bossPhase(st,b,true); }
// hit points left when phase p ends
const phaseFloor=(b,p)=>b.phs.slice(p+1).reduce((a,n)=>a+n,0);
function bossPhase(st,b,first){ if(b.id==='carousel') b.riders=Array.from({length:RIDERS[b.ph]},(_,i)=>({a:i*256/RIDERS[b.ph],on:1})); if(b.id==='clock') b.php=PEND_HP[b.ph];
  if(!first){ b.inv=50; st.shots=[]; st.ev.push({e:'phase',n:b.ph,x:b.x,y:b.y}); } }
const jawOpen=b=>b.id==='nutcracker'&&(b.n%NUT_CYCLE[b.ph])<NUT_OPEN;
const riderAt=(b,r)=>({x:b.x+RING_X*cosA(r.a+b.rot),y:b.y+14+RING_Y*sinA(r.a+b.rot),front:sinA(r.a+b.rot)>-.25});
const pendAt=b=>({x:b.x+64*sinA(b.pend),y:b.y+118-10*Math.abs(sinA(b.pend))});
function bossStep(st){ const b=st.boss, d=BOSS_DEFS[b.id]; if(b.inv>0) b.inv--; if(b.fl>0) b.fl--; if(b.hp<=0) return;
  b.iv=Math.max(6,Math.round((d.ivB+(d.ivA-d.ivB)*b.hp/b.max)*(st.slow>0?SLOW_MULT:1)*st.cfg.march));
  const stopped=st.stop>0||st.stage.wait>0||(b.id==='clock'&&b.open>0);
  if(!stopped&&++b.t>=b.iv){ b.t=0; b.n++; if(b.dir>0?b.x+BOSS_STEP+b.hw>FW-EDGE:b.x-BOSS_STEP-b.hw<EDGE){ b.dir=-b.dir; b.y+=SHELF; } else b.x+=b.dir*BOSS_STEP;
    st.ev.push({e:'step',boss:1,iv:b.iv}); flatten(st,b.x,b.y,b.hw,b.hh);
    if(b.id==='nutcracker'&&b.n%NUT_CYCLE[b.ph]===0){ st.ev.push({e:'jaw',x:b.x,y:b.y+40}); const n=b.ph?2:1; for(let i=0;i<n;i++) shoot(st,'nut',b.x+(n>1?(i?14:-14):0),b.y+58,clamp(Math.round((st.can.x-b.x)/110*16)/16,-1.5,1.5)+(n>1?(i?.75:-.75):0)); } }
  if(st.stage.wait>0) return;
  if(b.id==='carousel'){ if(st.stop<=0) b.rot=(b.rot+RING_SPIN[b.ph]+256)%256;
    if(st.stop<=0&&--b.fireT<=0){ b.fireT=Math.round(st.stage.H.fireEvery*(.6+.5*rnd(st.rng))); const c=b.riders.filter(r=>r.on&&riderAt(b,r).front); if(st.shots.length<st.stage.H.shotCap){ if(c.length>2){ const p=riderAt(b,c[rint(st.rng,c.length)]); shoot(st,'cork',p.x,p.y+14); } else shoot(st,'spring',b.x,b.y+40); } } }
  if(b.id==='clock'){ if(b.open>0){ if(--b.open===0){ b.php=PEND_HP[b.ph]; st.ev.push({e:'rewound',x:b.x,y:b.y}); } return; } if(st.stop>0) return;
    b.pend=(b.pend+1.35+.2*b.ph)%256;
    if(b.hand){ if(--b.hand.t<=0){ const h=b.hand; if(h.t%12===0) shoot(st,'cork',h.x,b.y+70); if(h.t<=-24) b.hand=null; } }
    else if(--b.fireT<=0){ b.fireT=Math.round(st.stage.H.fireEvery*.9); b.hand={x:clamp(Math.round(st.can.x+(rnd(st.rng)-.5)*110),24,FW-24),t:HAND_WARN}; st.ev.push({e:'aim',x:b.hand.x}); }
    if(--b.numT<=0){ b.numT=NUMERAL_T[b.ph]; b.quarter=(b.quarter+1)%12; st.ev.push({e:'strike',x:b.x,y:b.y});
      if(st.units.filter(u=>u.hp>0).length<NUMERAL_MAX){ const s=addSquad(st,['C'],{x:b.x,y:b.y+40,m:'fall',dir:rnd(st.rng)<.5?1:-1}); st.units[st.units.length-1].num=b.quarter||12; st.sq[s].y0=BOSS_Y+40; } } } }
function hurtBoss(st,b,n){ if(b.inv>0||b.hp<=0){ st.ev.push({e:'clank',x:b.x,y:b.y+b.hh-10}); return; } b.hp=Math.max(phaseFloor(b,b.ph),b.hp-n); b.fl=8; gotHit(st); addScore(st,250*streakMult(st)); st.ev.push({e:'bossHit',x:b.x,y:b.y});
  if(b.hp<=0){ addScore(st,5000); st.ev.push({e:'bossDown',x:b.x,y:b.y,id:b.id}); return; }
  if(b.hp<=phaseFloor(b,b.ph)){ b.ph++; bossPhase(st,b); } }
const shellPower=b=>b.k==='lance'||b.k==='mortar'?2:1;
// does the shell land on the boss here? (the shell stops if so)
function bossHit(st,s){ const b=st.boss; if(b.hp<=0) return false; const dx=s.x-b.x, dy=s.y-b.y, clank=()=>{ st.ev.push({e:'clank',x:s.x,y:s.y}); return true; };
  if(s.k==='damper'&&Math.abs(dx)<b.hw&&dy<b.hh){ st.stop=Math.max(st.stop,DAMP_T); st.ev.push({e:'damp',x:s.x,y:s.y}); return true; }
  if(b.id==='nutcracker'){ if(Math.abs(dx)>b.hw||dy>b.hh||dy<-b.hh) return false; if(Math.abs(dx)<JAW_HW&&jawOpen(b)){ if(dy>44) return false; hurtBoss(st,b,shellPower(s)); return true; } return clank(); }
  if(b.id==='carousel'){ if(s.k!=='mortar') for(const r of b.riders){ if(!r.on) continue; const p=riderAt(b,r); if(p.front&&Math.abs(p.x-s.x)<17&&Math.abs(p.y-s.y)<16){ r.on=0; gotHit(st); st.stats.kills++; addScore(st,150*streakMult(st)); st.ev.push({e:'kill',x:p.x,y:p.y,k:'R',pts:150}); return s.k!=='lance'; } }
    if(Math.abs(dx)<POLE_HW+2&&dy<18&&dy>-40){ hurtBoss(st,b,shellPower(s)); return true; } if(Math.abs(dx)<b.hw&&dy<-34&&dy>-b.hh) return clank(); return false; }
  const p=pendAt(b); if(!b.open&&Math.abs(p.x-s.x)<PEND_R+2&&Math.abs(p.y-s.y)<PEND_R){ if(b.inv>0) return clank(); b.php-=shellPower(s); gotHit(st); addScore(st,100); st.ev.push({e:'pend',x:p.x,y:p.y,left:b.php}); if(b.php<=0){ b.open=OPEN_T; b.hand=null; st.ev.push({e:'opened',x:b.x,y:b.y}); } return true; }
  if(Math.abs(dx)<b.hw&&dy<b.hh&&dy>-b.hh){ if(b.open&&Math.abs(dx)<CASE_HW){ if(dy>40) return false; hurtBoss(st,b,shellPower(s)); return true; } return clank(); }
  return false; }
// would a shell fired now from x do something useful?
function bossX(b,T,st){ let x=b.x, dir=b.dir, t=b.t+T, n=b.n; if(st.stop>0||b.open>0) return {x,n}; while(t>=b.iv){ t-=b.iv; n++; if(dir>0?x+BOSS_STEP+b.hw>FW-EDGE:x-BOSS_STEP-b.hw<EDGE) dir=-dir; else x+=dir*BOSS_STEP; } return {x,n}; }
function bossAim(st,x,wait){ const b=st.boss; if(b.hp<=0||b.inv>30) return false; const T=(wait||0)+(CAN_Y-MUZZLE-b.y-40)/SHELL_V, P=bossX(b,T,st);
  if(b.id==='nutcracker') return Math.abs(P.x-x)<JAW_HW-4&&(P.n%NUT_CYCLE[b.ph])<NUT_OPEN;
  if(b.id==='carousel') return b.riders.some(r=>{ if(!r.on) return false; const a=r.a+b.rot+RING_SPIN[b.ph]*T; return sinA(a)>0&&Math.abs(P.x+RING_X*cosA(a)-x)<15; })||Math.abs(P.x-x)<POLE_HW;
  if(st.units.some(u=>u.hp>0&&Math.abs(predict(st,u,wait).x-x)<UHW-2)) return true;
  if(b.open>T) return Math.abs(b.x-x)<CASE_HW-6; if(b.open) return false; const pt=(CAN_Y-MUZZLE-b.y-112)/SHELL_V+(wait||0); return Math.abs(bossX(b,pt,st).x+64*sinA(b.pend+(1.35+.2*b.ph)*pt)-x)<PEND_R-2; }
