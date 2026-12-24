// ===================== Bosses: moving fortifications with a health bar =====================
// A boss is a set of ordinary bricks that move together, around a core. Breaking the core wins; the rest is in the way.
// The Daily's Sunday boss is built from the same three plans with its own name, speed and materials (def.v: a small variation).
const BOSS_DEFS={
 gatehouse:{name:'The Gatehouse',core:9,phases:2,pips:[0.5]},
 rose:{name:'The Rose Window',core:14,phases:3,pips:[1/3,2/3]},
 keep:{name:'The Keep',core:8,phases:4,pips:[0.29,0.53,0.76]}};
const BOSS_IDS=Object.keys(BOSS_DEFS);
const GATE_GRID=['cc.c.c','cccc.i','c*ccii','cccs..','ccss..','cccs..'];
const KEEP_GRID=['cccccc','c.....','m.ssss','c.s...','c.s.nn','c.s.n.','c.s.n.','m.s.nn','c.ssss','c.....','cccccc'];
const KEEP_KEYS=[[10,'^'],[2,'^'],[7,'^']]; // the outer wall's keystone is in its foot, the middle one's in its head, the inner one's in its foot
function bossGrid(id,v){ if(id==='gatehouse'){ let g=GATE_GRID; if(v&&v.mat) g=g.map(r=>r.replace(/s/g,v.mat)); return fullGrid(g); }
  if(id==='keep'){ const g=KEEP_GRID.map(r=>r); for(const [r,ch] of KEEP_KEYS) g[r]=g[r].slice(0,5)+ch; return fullGrid(g); } return ['............']; }
function bossBuild(st,def){ const D=BOSS_DEFS[def.id], v=def.v||{}, B=st.boss={id:def.id,name:def.name||D.name,phase:0,t:0,ox:0,oy:0,sp:v.sp||1,dead:0,open:0,cy:0,pips:D.pips,hp:0,max:0};
  const core=mkBrick(st,'core',0,0); core.hp=core.max=Math.round(D.core*(v.hp||1)); st.bricks.push(core); B.core=core.id;
  if(def.id==='gatehouse'){ core.bx=GX+5*BW; core.by=GY+3.4*BH; core.w=2*BW; core.h=2*BH; for(const s of [0,1]){ const g=mkBrick(st,'gate',4+s*2,6,2*BW); g.side=s; g.bx=GX+(4+2*s)*BW; g.by=GY+6*BH; st.bricks.push(g); } }
  if(def.id==='rose'){ core.o=30; core.w=core.h=60; core.bx=FW/2-30; core.by=GY+126; roseRings(st,0); }
  if(def.id==='keep'){ core.bx=GX+5*BW; core.by=GY+5*BH; core.w=2*BW; core.h=2*BH; }
  B.max=B.hp=bossHp(st); bossPlace(st); }
const coreOf=st=>st.bricks.find(b=>b.id===st.boss.core);
function bossHp(st){ const c=coreOf(st); let h=c.hp; if(st.boss.id==='keep') for(const b of st.bricks) if(b.k==='key') h+=b.hp; return h; }
// the Rose Window's rings are roundels that circle the core
function roseRings(st,ph){ st.bricks=st.bricks.filter(b=>!b.ring); const add=(ring,n,R,o,kinds)=>{ for(let i=0;i<n;i++){ const b=mkBrick(st,kinds[i%kinds.length],0,0); b.ring=ring; b.a=i*256/n; b.R=R; b.o=o; b.w=b.h=o*2; st.bricks.push(b); } };
  if(ph===0) add(1,14,128,19,['glass','glass','stone']); else if(ph===1){ add(1,14,132,19,['glass','stone']); add(2,8,76,17,['glass']); } else { add(1,14,134,19,['stone','glass','glass','iron','glass','glass','stone']); add(2,8,78,17,['stone','glass']); } }
function bossPlace(st){ const B=st.boss; for(const b of st.bricks){ if(b.ring){ const a=b.a+B.spin*(b.ring===1?1:-1.4), cx=FW/2+B.ox, cy=GY+156+B.oy; b.x=cx+b.R*sinI(a+25600)-b.o; b.y=cy-b.R*cosI(a+25600)-b.o; continue; }
    b.x=b.bx+B.ox; b.y=b.by+B.oy; if(b.k==='gate'){ const w=2*BW*(1-B.open); b.w=w; if(b.side) b.x=b.bx+B.ox+2*BW-w; } } }
function bossStep(st){ const B=st.boss, c=coreOf(st); if(!st.started){ B.spin=B.spin||0; bossPlace(st); return; } B.t++; B.spin=B.spin||0; const s=B.sp;
  if(B.id==='gatehouse'){ // the gate opens and closes; in phase 2 the whole gatehouse sways and the gate is quicker
    const T=B.phase?230:300, up=B.phase?0.42:0.5, k=(B.t*s%T)/T, e=0.09; B.open=k<up?Math.min(1,k/e):Math.max(0,1-(k-up)/e); if(B.gs!==(k<up?1:0)){ B.gs=k<up?1:0; st.ev.push({e:'gate',open:B.gs}); }
    B.sw=(B.sw||0)+(B.phase?0.9:0)*s; B.ox=10*sinI(B.sw); B.oy=B.phase?14-14*cosI(B.sw*0.7):0; }
  else if(B.id==='rose'){ B.spin+=(B.phase===0?0.28:B.phase===1?0.38:0.5)*s; B.ox=(B.phase?60:30)*sinI(B.t*0.35*s); B.oy=B.phase===2?20*sinI(B.t*0.5*s):0;
    const every=Math.round([260,210,160][B.phase]/s); if(B.t%every===every-1){ const x=clamp(FW/2+B.ox+(rnd(st.rng)*2-1)*190,20,FW-20); st.shards.push({x,y:GY+290+B.oy,v:2.5}); st.ev.push({e:'shardFall',x}); } }
  else if(B.id==='keep'){ if(B.phase===3){ B.oy+=0.16*s; B.ox=130*sinI(B.t*0.4*s-B.t0); if(c.by+B.oy+c.h>SINK_LINE){ B.oy=0; st.ev.push({e:'reached'}); bossPlace(st); loseBall(st); return; } } else B.ox=8*sinI(B.t*0.6); }
  bossPlace(st); }
// a hit on any part: update the bar, change phase
function bossHit(st,q){ const B=st.boss, c=coreOf(st); if(!c) return; B.hp=bossHp(st); if(q.k==='core'&&q.hp<=0){ B.dead=1; st.ev.push({e:'bossDown',x:q.x+q.w/2,y:q.y+q.h/2,name:B.name}); for(const b of st.bricks) if(b.hp>0&&b!==q){ b.ct=0; b.g=0; } return; }
  let ph=B.phase; if(B.id==='gatehouse') ph=c.hp<=c.max/2?1:0; else if(B.id==='rose') ph=c.hp<=c.max/3?2:c.hp<=c.max*2/3?1:0;
  else { const keys=st.bricks.filter(b=>b.k==='key'); ph=Math.max(B.phase,keys.filter(b=>b.hp<=0).length); if(c.hp<=c.max/2) ph=3; if(ph===3&&B.phase!==3){ for(const b of st.bricks) if(b.hp>0&&b!==c&&!b.ct) b.ct=10+(b.id%30); B.t0=B.t*0.4*B.sp; } }
  if(ph>B.phase){ B.phase=ph; st.ev.push({e:'phase',n:ph,x:c.x+c.w/2,y:c.y+c.h/2}); if(B.id==='rose'){ roseRings(st,ph); bossPlace(st); } } }
// keystones of the Gatehouse's towers hurt it as they come down
function bossBroken(st,q){ const B=st.boss; if(B.id==='gatehouse'&&q.k==='key'&&!B.dead){ const c=coreOf(st); if(c.hp>2){ c.hp-=2; c.fl=st.tick; bossHit(st,c); } } }
function dailyBoss(R){ const id=BOSS_IDS[rint(R,3)], adj=['Old','Iron','Drowned','High','Crooked','Silent','Broken','Winter'][rint(R,8)], noun={gatehouse:'Gatehouse',rose:'Rose Window',keep:'Keep'}[id];
  return {id,name:`The ${adj} ${noun}`,v:{sp:0.9+0.1*rint(R,4),hp:id==='keep'?1:0.9+0.1*rint(R,4),mat:['s','c','n'][rint(R,3)]}}; }
