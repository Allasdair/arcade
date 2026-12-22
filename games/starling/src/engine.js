// ===================== Starling engine =====================
// Pure: no DOM, no timers. step(st, inputs) advances one 60 Hz logic tick. All randomness comes from the run's seeded
// RNG (cyrb128 -> sfc32), angles use a 256-step lookup table and paths are plain Bézier arithmetic, so the same seed and
// input stream give the same run, and all state is plain JSON (saves resume exactly). The field is fixed (800 × 1000,
// always fully on screen). Angles: 0 = up, 64 = right, 128 = down, 192 = left (y grows downward).
const ST_HZ=60, FW=800, FH=1000;
// ---------- seeded RNG: cyrb128 -> sfc32 (as in Sweep, Linefall and Drift), state kept as plain numbers ----------
function rngFrom(str){
  let h1=1779033703,h2=3144134277,h3=1013904242,h4=2773480762;
  for(let i=0;i<str.length;i++){ const k=str.charCodeAt(i); h1=h2^Math.imul(h1^k,597399067); h2=h3^Math.imul(h2^k,2869860233); h3=h4^Math.imul(h3^k,951274213); h4=h1^Math.imul(h4^k,2716044813); }
  h1=Math.imul(h3^(h1>>>18),597399067); h2=Math.imul(h4^(h2>>>22),2869860233); h3=Math.imul(h1^(h3>>>17),951274213); h4=Math.imul(h2^(h4>>>19),2716044813);
  const R={a:(h1^h2^h3^h4)>>>0,b:(h2^h1)>>>0,c:(h3^h1)>>>0,d:(h4^h1)>>>0}; for(let i=0;i<15;i++) rnd(R); return R; }
function rnd(R){ let a=R.a>>>0,b=R.b>>>0,c=R.c>>>0,d=R.d>>>0; let t=(a+b)|0; a=b^(b>>>9); b=(c+(c<<3))|0; c=(c<<21)|(c>>>11); d=(d+1)|0; t=(t+d)|0; c=(c+t)|0;
  R.a=a>>>0; R.b=b>>>0; R.c=c>>>0; R.d=d>>>0; return (t>>>0)/4294967296; }
const rint=(R,n)=>Math.floor(rnd(R)*n);
const randSeed=()=>'ST'+Date.now().toString(36)+Math.floor(Math.random()*1e9).toString(36);
function fnv(arr){ let h=2166136261; for(const v of arr){ const n=v|0; for(let s=0;s<32;s+=8){ h^=(n>>>s)&255; h=Math.imul(h,16777619); } } return (h>>>0).toString(16).padStart(8,'0'); }
// ---------- angles: a 256-step table (rounded so every engine builds the same table) ----------
const ASIN=[], ACOS=[]; for(let i=0;i<256;i++){ ASIN.push(Math.round(Math.sin(i*Math.PI/128)*1e6)/1e6); ACOS.push(Math.round(Math.cos(i*Math.PI/128)*1e6)/1e6); }
const aIdx=a=>Math.round(a)&255;
const dirX=a=>ASIN[aIdx(a)], dirY=a=>-ACOS[aIdx(a)];
// smooth versions for motion (interpolated between table steps, still plain arithmetic)
const sinI=a=>{ const f=Math.floor(a), i=f&255, k=a-f; return ASIN[i]+(ASIN[(i+1)&255]-ASIN[i])*k; };
const cosI=a=>{ const f=Math.floor(a), i=f&255, k=a-f; return ACOS[i]+(ACOS[(i+1)&255]-ACOS[i])*k; };
const angDiff=(from,to)=>{ let d=((to-from)%256+256)%256; if(d>=128) d-=256; return d; };
function angOf(dx,dy){ if(!dx&&!dy) return 0; let best=0, bv=-1e9;
  for(let i=0;i<256;i+=16){ const v=dx*ASIN[i]-dy*ACOS[i]; if(v>bv){ bv=v; best=i; } }
  let b2=best; for(let j=-8;j<=8;j++){ const i=(best+j+256)&255, v=dx*ASIN[i]-dy*ACOS[i]; if(v>bv){ bv=v; b2=i; } } return b2; }
const clamp=(v,a,b)=>v<a?a:v>b?b:v;
const hyp=(x,y)=>Math.sqrt(x*x+y*y);

// ---------- the ship and its guns ----------
const ZONE_FRAC=0.40;                 // the flight zone is the bottom 40% of the field (one constant; boss levels may lower it)
const SHIP_R=20, SHIP_HR=9, SHIP_V=8.1, SHIP_Y0=FH-72;
const ROLL_V=12, ROLL_DECAY=0.9, ROLL_T=18, ROLL_INV=18, ROLL_CD=150; // 0.3 s invincible, 2.5 s cooldown
const BUL_V=20, BUL_R=3, FIRE_CD=8, RAPID_CD=4, BUL_CAP=2;          // BUL_CAP volleys on screen at once (×2 with Rapid)
const DIE_T=100, PROT_T=120, OVER_T=90;
const WING_DX=38, WING_R=10;
const PUP_V=1.5, PUP_R=18, DROP_P=0.03;
const PUP_KINDS=['spread','rapid','lance','shield','bomb','wing'];
const PUP_T={spread:720,rapid:720,lance:600};
const BOMB_MAX=2;
// ---------- enemies (our own designs; see app.html for how they're drawn) ----------
const ETYPES={
 krill:{r:18,hp:1,pts:[50,100],dive:'arc'},
 dart:{r:17,hp:1,pts:[80,160],dive:'dart'},
 nautilus:{r:26,hp:2,pts:[150,400],dive:'swoop'},
 jelly:{r:24,hp:2,pts:[100,200],dive:'swoop'},
 spout:{r:23,hp:2,pts:[120,240],dive:'swoop'},
 shellback:{r:25,hp:2,pts:[140,280],dive:'swoop'},
 siren:{r:24,hp:2,pts:[160,320],dive:'swoop'},
 tumbler:{r:22,hp:2,pts:[150,300],dive:'swoop'},hooper:{r:22,hp:2,pts:[160,320],dive:'swoop'},stormcell:{r:24,hp:3,pts:[180,360],dive:'swoop'},
 sapper:{r:22,hp:2,pts:[160,320],dive:'swoop'},eclipser:{r:22,hp:2,pts:[180,360],dive:'swoop'},smogger:{r:24,hp:3,pts:[170,340],dive:'swoop'},
 blinker:{r:20,hp:2,pts:[180,360],dive:'swoop'},flare:{r:22,hp:2,pts:[170,340],dive:'swoop'},
 mini:{r:14,hp:1,pts:[30,60],dive:'swoop'}};
const ENEMY_IDS=['krill','dart','nautilus','jelly','spout','shellback','siren'];
// the worlds' unique units (Neptune's is the Siren):
//  Tumbler (Uranus) flies on its side and rolls a half-slot left and right in formation, and weaves as it dives;
//  Hooper (Saturn) keeps two rings orbiting it that each stop one shot (a hit for accuracy), regrowing one every 6 s;
//  Stormcell (Jupiter) bends your shots toward itself inside STORM_PULL_R, so it can pull them off other targets.
const TUMBLE_PER=120, TUMBLE_ROLL=22, TUMBLE_DIVE=38, HOOPS=2, HOOP_R=11, HOOP_DIST=44, HOOP_REGROW=360, STORM_PULL_R=170, STORM_PULL=0.55;
function tumbleOff(e){ if(e.mode==='dive') return TUMBLE_DIVE*sinI(e.t*3); const c=e.t%TUMBLE_PER, h=TUMBLE_PER/2, A=SLOT_DX*0.45;
  const v=c<h-TUMBLE_ROLL?1:c<h?1-2*(c-(h-TUMBLE_ROLL))/TUMBLE_ROLL:c<TUMBLE_PER-TUMBLE_ROLL?-1:-1+2*(c-(TUMBLE_PER-TUMBLE_ROLL))/TUMBLE_ROLL; return A*v; }
function hoopPos(e,i){ const a=(e.t*2+i*128)&255; return [e.x+HOOP_DIST*cosI(a),e.y+HOOP_DIST*0.55*sinI(a)]; }
function stormPull(st){ const cells=st.enemies.filter(e=>e.k==='stormcell'&&e.mode!=='wait'&&e.y>-20); if(!cells.length) return;
  for(const b of st.bullets){ if(b.lance) continue; for(const c of cells){ const dx=c.x-b.x, dy=c.y-b.y, d=hyp(dx,dy); if(d>STORM_PULL_R||d<1||dy>0) continue;
      const f=STORM_PULL*(1-d/STORM_PULL_R); b.vx=clamp(b.vx+dx/d*f,-9,9); } } }
//  Sapper (Mars) lays a mine as each dive reaches the flight zone; mines hit the ship, a shot clears one (a hit for accuracy),
//    and they clear themselves after MINE_T;
//  Eclipser (the Moon) can't be seen in the dark: it shows for LIT_T when a shot passes close, it fires or it's hit,
//    and aimed auto-fire ignores it while it's unseen;
//  Smogger (Venus) leaves acid clouds that drift down and hide enemy shots inside them (drawn over the shots).
const MINE_R=13, MINE_T=300, MINE_CAP=6, LIT_T=70, LIT_R=110, SMOG_EVERY=210, SMOG_T=330, SMOG_R=64, SMOG_CAP=6;
function uniqueStep(st){ st.mines=st.mines||[]; st.clouds=st.clouds||[];
  for(const m of st.mines) m.t--; st.mines=st.mines.filter(m=>m.t>0);
  for(const c of st.clouds){ c.t--; c.y+=0.4; } st.clouds=st.clouds.filter(c=>c.t>0&&c.y<FH+SMOG_R);
  for(const e of st.enemies){ if(e.mode==='wait') continue;
    if(e.k==='sapper'){ if(e.mode!=='dive') e.mined=0; else if(!e.mined&&e.y>st.zoneTop+30&&e.y<FH-40){ e.mined=1; if(st.mines.length<MINE_CAP){ st.mines.push({id:st.nid++,x:e.x,y:e.y,t:MINE_T}); st.ev.push({e:'mine',x:e.x,y:e.y}); } } }
    else if(e.k==='smogger'){ if(e.t%SMOG_EVERY===SMOG_EVERY>>1&&e.y>40&&st.clouds.length<SMOG_CAP){ st.clouds.push({x:e.x,y:e.y+18,r:SMOG_R,t:SMOG_T}); st.ev.push({e:'smog',x:e.x,y:e.y}); } }
    else if(e.k==='eclipser'){ if(e.lit>0) e.lit--; if(e.flash>0) e.lit=LIT_T; for(const b of st.bullets){ if(Math.abs(b.x-e.x)<LIT_R&&Math.abs(b.y-e.y)<LIT_R){ e.lit=LIT_T; break; } } } } }
//  Blinker (Mercury) hops sideways: up to BLINK_DX every BLINK_EVERY ticks in formation, every BLINK_DIVE in a dive;
//  Flare (the Sun) bursts into a ring of FLARE_N slow shots when destroyed, so don't kill one close by.
const BLINK_EVERY=110, BLINK_DIVE=40, BLINK_DX=70, FLARE_N=8, FLARE_V=0.55;
function blinkStep(st,e){ const every=e.mode==='dive'?BLINK_DIVE:BLINK_EVERY; if(e.mode!=='form'&&e.mode!=='dive'){ e.bx=0; return; }
  if(e.t%every===every-1){ const nx=Math.round((rnd(st.rng)*2-1)*BLINK_DX); st.ev.push({e:'blink',x:e.x,y:e.y,dx:nx-(e.bx||0)}); e.bx=nx; }
  e.x=clamp(e.x+(e.bx||0),20,FW-20); }
function flareBurst(st,e){ const v=st.stage.H.shotV*FLARE_V; for(let i=0;i<FLARE_N;i++){ const a=i*256/FLARE_N+16; st.ebul.push({k:'drop',x:e.x,y:e.y,vx:dirX(a)*v,vy:Math.abs(dirY(a))*v*(dirY(a)<0?-1:1),r:5,t:0}); }
  st.ev.push({e:'flare',x:e.x,y:e.y}); }
const SHELL_ARC=30;                   // the Shellback's shell covers ±30 steps (≈ ±42°) around where it faces
const TETHER_T=80, TETHER_LEN=480, TETHER_W=34; // the tendrils reach down through the flight zone
const IBOMB_T=55, IBOMB_V=2.4;
const ESC_DX=44, ESC_DY=-32;

// ---------- new run ----------
// cfg.mode: classic | campaign | daily. Campaign lists its stages; Classic and the Daily build them from the stage number.
function newRun(cfg){ const c=Object.assign({mode:'classic',diff:'normal',heat0:14,rise:3.4,stages:null,mission:null,lives:3,pups:true,pupKinds:PUP_KINDS.slice(),
    roll:true,speed:1,storm:false,glass:false,wingStart:false,swarm:false,dark:false,mult:1,seed:'starling',fire:'hold',assist:false},cfg);
  if(c.glass) c.lives=1;
  const st={v:1,cfg:c,W:FW,H:FH,zoneTop:FH*(1-ZONE_FRAC),tick:0,runT:0,phase:'play',pt:0,rng:rngFrom(c.seed+'|run'),nid:1,
    ship:{x:FW/2,y:SHIP_Y0,vx:0,vy:0,dead:0,prot:PROT_T,inv:0,roll:0,rollV:0,rollCd:0,lastDir:1,fireCd:0,shield:!!c.assist,ceil:0,push:null},
    wing:c.wingStart?{state:'on',x:FW/2+WING_DX,y:SHIP_Y0,since:0}:null,
    in:{left:0,right:0,up:0,down:0,fire:0,firePress:0,mx:0,my:0,rollP:0,bombP:0},
    bullets:[],ebul:[],enemies:[],pups:[],hazards:[],mines:[],clouds:[],boss:null,storm:null,
    form:{t:0,sway:26,breath:0},stage:null,vh:{},vid:0,
    score:0,lives:c.lives,nextLife:LIFE_EVERY,combo:{n:0,t:0},power:{spread:0,rapid:0,lance:0},bombs:0,
    stats:{volleys:0,vhits:0,shots:0,kills:0,diveKills:0,diveKillsMax:0,livesLost:0,comboMax:0,rolls:0,closeCall:0,rescues:0,wingStages:0,wingMax:0,
      gauntlets:0,gPerfect:0,perfectStages:0,stages:0,bombs:0,pups:0,bossKills:[],bossNoHit:[],bossFast:[],bossTicks:0,hits:0},
    result:null,ev:[]};
  startStage(st,1); return st; }

// ---------- stage specs ----------
// a stage: {t:'n' normal | 'g' Gauntlet | 'b' boss, heat, seed, types, boss}
function stageCount(st){ const c=st.cfg; return c.mode==='campaign'?c.stages.length:Infinity; }
function stageSpec(st,n){ const c=st.cfg;
  if(c.mode==='campaign') return Object.assign({seed:`${c.seed}|s${n}`},c.stages[n-1]);
  const raw=c.heat0+c.rise*(n-1), heat=c.mode==='daily'?c.heat0+Math.min(12,(n-1)*1.5):Math.min(100,raw), seed=`${c.seed}|s${n}`, surge=c.mode==='classic'?Math.max(0,raw-100)*SURGE_PER:0;
  // the world tour: Classic visits Pluto to the Sun, ten stages each, then starts again; the Daily flies the day's world.
  // A world's own unique unit joins its stages from heat 20 (none on Pluto), and its seeded flagships take its names.
  const W=worldOf(c,n), types=ENEMY_IDS.filter(k=>TYPE_HEAT[k]<=heat&&(k!=='siren'||W.id==='neptune')); if(W.unique&&W.unique!=='siren'&&heat>=20) types.push(W.unique);
  if(c.mode==='daily'){ const m=c.mission; if(m.type==='boss') return {t:'b',heat,seed,world:W.id,boss:assembleBoss(c.seed+'|boss',heat,W.id)}; return {t:'n',heat,seed,types,world:W.id,survive:m.type==='survive'}; }
  if(n%5===0) return {t:'b',heat,seed,surge,world:W.id,boss:assembleBoss(seed+'|boss',heat,W.id)};
  if(n%4===0) return {t:'g',heat,seed,world:W.id,types:types.filter(k=>k!=='siren')};
  return {t:'n',heat,seed,types,surge,world:W.id}; }
const worldOf=(c,n)=>c.mode==='daily'?(CAMP_BY[c.world]||CAMPAIGNS[1]):c.mode==='classic'?CAMPAIGNS[Math.floor((n-1)/10)%CAMPAIGNS.length]:CAMP_BY[c.world]||CAMPAIGNS[1];
// the heat values in effect, after the run's modifiers
function stageHeat(st,heat,swarm){ const c=st.cfg, H=heatAt(heat);
  if(c.speed!==1){ H.espd*=c.speed; H.diveSpd*=c.speed; }
  if(c.storm){ H.fireP=Math.min(1,H.fireP*STORM_FIRE); H.bulletCap=Math.round(H.bulletCap*STORM_FIRE); H.formFireEvery/=STORM_FIRE; H.bossRate/=1.25; }
  if(c.swarm||swarm){ H.formSize=Math.min(40,H.formSize+SWARM_SIZE); H.maxDivers+=SWARM_DIVERS; }
  return H; }

function startStage(st,n){ const sp=stageSpec(st,n), H=surgeHeat(stageHeat(st,sp.heat,sp.swarm),sp.surge||0), R=rngFrom(sp.seed);
  // campaign density (cfg.dens = [formation ×, extra dive groups]): The Rings and The Deep field bigger formations than their heat alone gives
  if(st.cfg.dens&&sp.t==='n'){ H.formSize=Math.min(40,Math.round(H.formSize*st.cfg.dens[0])); H.maxDivers+=st.cfg.dens[1]; }
  st.stage={n,t:sp.t,heat:sp.heat,world:sp.world||st.cfg.world||null,H,tick:0,full:false,fullT:0,soft:false,diveT:90,formFireT:Math.round(H.formFireEvery),
    kills:0,diveKills:0,volleys:0,vhits:0,hit:false,wingAll:!!(st.wing&&st.wing.state==='on'),groups:{},lastSpawn:0,survive:!!sp.survive,
    bossT:0,par:0};
  st.zoneTop=FH*(1-ZONE_FRAC); st.form.t=0; st.form.breath=0; st.hazards=[]; st.storm=null;
  if(sp.t==='g') buildGauntlet(st,sp,R);
  else if(sp.t==='b'){ const def=typeof sp.boss==='string'?BOSS_DEFS[sp.boss]:sp.boss; spawnBoss(st,def,H); if(def.zone) st.zoneTop=FH*(1-def.zone); }
  else buildFormation(st,sp,H,R);
  st.ev.push({e:'stage',n,t:sp.t,boss:st.boss?st.boss.name:null}); }

// ---------- building a stage ----------
function mkEnemy(st,k,o){ const T=ETYPES[k]; return Object.assign({id:st.nid++,k,r:T.r,hp:T.hp,maxHp:T.hp,hoops:k==='hooper'?HOOPS:0,x:-99,y:-99,vx:0,vy:0,a:128,mode:'wait',wt:0,slot:null,
  path:null,s:0,pi:0,flash:0,dv:null,fp:null,fpi:0,efire:0,lead:0,esc:0,escDead:0,carry:0,unit:0,gid:0,t:0},o||{}); }
function pickW(R,ws){ let tot=0; for(const [,w] of ws) tot+=w; let r=rnd(R)*tot; for(const [k,w] of ws){ r-=w; if(r<0) return k; } return ws[0][0]; }
function buildFormation(st,sp,H,R){ const types=sp.types||['krill'], n=H.formSize, hasN=types.includes('nautilus');
  const leaders=hasN?Math.max(2,Math.min(4,Math.round(n/10))):0, slots=formationSlots(n,leaders);
  const midTypes=types.filter(k=>MID_W[k]), lowDart=types.includes('dart')?H.dartLow:0;
  const lowT=types.includes('krill')?'krill':types[0];
  const es=slots.map(s=>{ let k;
    if(s.r===0) k='nautilus';
    else if(s.r<=2) k=midTypes.length?pickW(R,midTypes.map(t=>[t,MID_W[t]])):lowT;
    else k=lowDart&&rnd(R)<lowDart?'dart':lowT;
    if(sp.only) k=sp.only[s.r]||k;
    return mkEnemy(st,k,{slot:s}); });
  // entry groups of up to 8: two mirrored halves flying in together, leaders and middle rows first
  const order=[...es].sort((a,b)=>a.slot.r-b.slot.r||Math.abs(a.slot.c-4.5)-Math.abs(b.slot.c-4.5)||a.slot.c-b.slot.c);
  const groups=[]; let cur=[]; for(const e of order){ cur.push(e); if(cur.length===8){ groups.push(cur); cur=[]; } } if(cur.length) groups.push(cur);
  let t=40;
  groups.forEach((g,gi)=>{ const p=ENTRY_PATHS[rint(R,ENTRY_PATHS.length)], fire=H.entryFireP;
    const L=g.filter(e=>e.slot.c<5), Rr=g.filter(e=>e.slot.c>=5);
    const lanes=L.length&&Rr.length?[[L,p],[Rr,p+'~']]:[[g,rnd(R)<0.5?p:p+'~']];
    for(const [lane,path] of lanes) lane.forEach((e,i)=>{ e.path=path; e.wt=t+i*9; if(rnd(R)<fire) e.efire=BAKED[path].len*(0.35+0.3*rnd(R)); });
    st.stage.lastSpawn=t+8*9; t+=Math.round(H.groupGap); });
  st.enemies.push(...es); }
function buildGauntlet(st,sp,R){ const types=(sp.types||['krill']).filter(k=>k!=='mini');
  for(let g=0;g<5;g++){ const p=GAUNT_PATHS[(g+rint(R,GAUNT_PATHS.length))%GAUNT_PATHS.length], k=types[rint(R,types.length)], t=40+g*150;
    st.stage.groups[g+1]={n:8,k:0,out:0};
    for(let i=0;i<8;i++){ const e=mkEnemy(st,k,{gid:g+1,gaunt:1,hp:1,maxHp:1}); e.path=i<4?p:p+'~'; e.wt=t+(i%4)*10; st.enemies.push(e); } }
  st.stage.lastSpawn=40+4*150+40; }

// ---------- input ----------
// events: ['p',key] / ['r',key] for left right up down fire; ['p','roll']; ['p','bomb']; ['mv',dx,dy] relative drag (field units)
function applyInputs(st,ins){ const I=st.in;
  for(const e of ins||[]){ const [ty,k]=e;
    if(ty==='mv'){ I.mx=clamp(I.mx+(+e[1]||0),-400,400); I.my=clamp(I.my+(+e[2]||0),-400,400); continue; }
    if(ty==='p'){ if(k==='roll') I.rollP=1; else if(k==='bomb') I.bombP=1; else if(k in I){ if(k==='fire'&&!I.fire) I.firePress++; I[k]=1; } }
    else if(ty==='r'&&k in I) I[k]=0; } }

// ---------- the tick ----------
function step(st,ins){ st.ev=[]; applyInputs(st,ins);
  if(st.phase==='over'||st.phase==='done') return st;
  st.tick++;
  if(st.phase==='dying'){ moveAll(st); if(++st.pt>=OVER_T) finish(st,false); return st; }
  if(st.phase==='break'){ st.runT++; shipStep(st); moveAll(st); collide(st); missionCheck(st); if(st.phase==='break'&&++st.pt>=(st.stage.survive?70:STAGE_BREAK)){ st.phase='play'; st.pt=0; startStage(st,st.stage.n+1); } endInputs(st); return st; }
  st.runT++; st.stage.tick++; st.form.t++;
  shipStep(st); stageStep(st); moveAll(st); if(st.boss) bossStep(st,st.boss); collide(st);
  if(st.combo.t>0&&--st.combo.t===0) st.combo.n=0;
  for(const k of ['spread','rapid','lance']) if(st.power[k]>0&&--st.power[k]===0) st.ev.push({e:'pupEnd',k});
  stageDoneCheck(st); missionCheck(st); endInputs(st); return st; }
function endInputs(st){ st.in.rollP=0; st.in.bombP=0; }
function finish(st,ok){ st.phase=ok?'done':'over'; const s=st.stats;
  st.result={ok,score:st.score,ticks:st.runT,stage:st.stage.n,stagesCleared:s.stages,livesLost:s.livesLost,volleys:s.volleys,vhits:s.vhits,acc:s.volleys?s.vhits/s.volleys:0,
    comboMax:s.comboMax,kills:s.kills,stats:JSON.parse(JSON.stringify(s)),lives:st.lives,assist:!!st.cfg.assist};
  st.ev.push({e:ok?'done':'over'}); }
// Daily missions end on their own condition
function missionCheck(st){ const m=st.cfg.mission; if(!m||st.phase==='over'||st.phase==='done'||st.phase==='dying') return;
  if(m.type==='survive'&&st.runT>=m.secs*ST_HZ){ st.ev.push({e:'mission'}); finish(st,true); }
  else if(m.type==='eliminate'&&st.stats.kills>=m.n){ st.ev.push({e:'mission'}); finish(st,true); } }

// ---------- the ship ----------
function shipStep(st){ const sh=st.ship, I=st.in, c=st.cfg;
  if(sh.dead){ if(--sh.dead===0) respawn(st); return; }
  if(sh.inv>0) sh.inv--; if(sh.rollCd>0) sh.rollCd--; if(sh.fireCd>0) sh.fireCd--; if(sh.prot>0) sh.prot--;
  let dx=(I.right?1:0)-(I.left?1:0), dy=(I.down?1:0)-(I.up?1:0), tvx, tvy;
  if(dx||dy){ const k=dx&&dy?0.7071:1; tvx=dx*SHIP_V*k; tvy=dy*SHIP_V*k; if(dx) sh.lastDir=dx; }
  else { const m=SHIP_V*1.4; tvx=clamp(I.mx,-m,m); tvy=clamp(I.my,-m,m); I.mx-=tvx; I.my-=tvy; if(Math.abs(tvx)>0.5) sh.lastDir=tvx>0?1:-1; }
  sh.vx+=(tvx-sh.vx)*0.45; sh.vy+=(tvy-sh.vy)*0.45; if(Math.abs(sh.vx)<0.02) sh.vx=0; if(Math.abs(sh.vy)<0.02) sh.vy=0;
  if(I.rollP&&c.roll&&sh.rollCd===0){ const d=dx||sh.lastDir||1; sh.roll=ROLL_T; sh.rollV=ROLL_V*d; sh.inv=Math.max(sh.inv,ROLL_INV); sh.rollCd=ROLL_CD; st.stats.rolls++; st.ev.push({e:'roll',x:sh.x,y:sh.y,d}); }
  let x=sh.x+sh.vx, y=sh.y+sh.vy;
  if(sh.roll>0){ x+=sh.rollV; sh.rollV*=ROLL_DECAY; sh.roll--; }
  if(sh.push){ x+=sh.push.vx; y+=sh.push.vy; sh.push.vx*=0.9; sh.push.vy*=0.9; if(--sh.push.t<=0) sh.push=null; }
  const wr=st.wing&&st.wing.state==='on'?WING_DX:0, top=st.zoneTop+SHIP_R;
  x=clamp(x,SHIP_R+4,FW-SHIP_R-4-wr); sh.ceil=0;
  if(y<top){ y=top; if(sh.vy<0) sh.vy=0; sh.ceil=1; } if(y>FH-SHIP_R-6){ y=FH-SHIP_R-6; if(sh.vy>0) sh.vy=0; }
  sh.x=x; sh.y=y;
  if(st.wing&&st.wing.state==='on'){ st.wing.x=sh.x+WING_DX; st.wing.y=sh.y+4; }
  if(I.bombP&&st.bombs>0) useBomb(st);
  // fire: On = aimed auto-fire (only with an enemy roughly above), Hold = while A is held, Tap = one volley per press
  let want=false; const mode=c.fire;
  if(mode==='on') want=enemyAbove(st);
  else if(mode==='hold') want=!!I.fire||I.firePress>0;
  else want=I.firePress>0;
  if(want&&sh.fireCd===0&&fire(st)) I.firePress=0;
  if(mode==='on') I.firePress=0; }
// aimed auto-fire: only when a shot fired now would meet an enemy (leading a moving one a little), so auto-fire doesn't
// ruin accuracy (the bots measured it close to firing by hand: tests/sim.js)
// It leads the target fully (velocity and a little of its acceleration), keeps a margin that grows with the flight time
// (so it doesn't fire at a far, turning diver it will probably miss), skips a target the volleys already in the air will
// finish, and doesn't fire into a Shellback's shell unless Lance is on.
const AUTO_LEAD=1; // how much aimed auto-fire leads a moving target (0 none, 1 full)
const AUTO_TOL=0.8, AUTO_FAR=0.12; // hit margin: AUTO_TOL × (radius + bullet radius), less AUTO_FAR units per tick of flight
function predX(o,t){ const ax=clamp(o.ax||0,-0.5,0.5); return o.x+((o.vx||0)*t+0.5*ax*t*t*0.5)*AUTO_LEAD; }
function flightT(o,y0){ return Math.max(0,y0-o.y)/Math.max(6,BUL_V+(o.vy||0)); }
function pendingHits(st,o){ let n=0; for(const b of st.bullets){ if(b.dead||b.y<o.y-4||b.hit.includes(o.id)) continue; const t=flightT(o,b.y), px=predX(o,t);
    if(Math.abs(b.x+(b.vx||0)*t-px)<o.r+BUL_R) n++; } return n; }
function enemyAbove(st){ const sh=st.ship, xs=[sh.x], lance=st.power.lance>0; if(st.wing&&st.wing.state==='on') xs.push(st.wing.x);
  const y0=sh.y-SHIP_R;
  const meets=(o)=>{ const t=flightT(o,y0), px=predX(o,t), rr=o.r+BUL_R, r=Math.max(o.r*0.5,rr*AUTO_TOL-t*AUTO_FAR);
    for(const x of xs){ const dx=x-px; if(Math.abs(dx)>=r) continue;
      if(o.k==='shellback'&&!lance){ const dy=Math.sqrt(Math.max(0,rr*rr-dx*dx)); if(Math.abs(angDiff(o.a,angOf(dx,dy)))<=SHELL_ARC) continue; }
      return true; } return false; };
  for(const e of st.enemies){ if(e.mode==='wait'||e.y<-10||e.y>sh.y-10||e.k==='eclipser'&&!(e.lit>0)) continue; if(meets(e)&&(lance||pendingHits(st,e)<e.hp)) return true; }
  const b=st.boss; if(b&&!b.entering) for(const p of b.parts){ if(!p.alive||p.covered||p.y>sh.y) continue; if(meets(p)&&(lance||pendingHits(st,p)<p.hp)) return true; }
  return false; }
function volleysLive(st){ const s=new Set(); for(const b of st.bullets) s.add(b.vid); return s.size; }
function fire(st){ const sh=st.ship, P=st.power, cap=BUL_CAP*(P.rapid>0?2:1);
  if(volleysLive(st)>=cap) return false;
  const vid=++st.vid, xs=[[sh.x,sh.y-SHIP_R]]; if(st.wing&&st.wing.state==='on') xs.push([st.wing.x,st.wing.y-10]);
  const angs=P.spread>0?[-10,0,10]:[0];
  for(const [x,y] of xs) for(const a of angs){ st.bullets.push({x,y,vx:dirX(a)*BUL_V,vy:dirY(a)*BUL_V,vid,lance:P.lance>0,hit:[]}); st.stats.shots++; }
  st.stats.volleys++; st.stage.volleys++; sh.fireCd=P.rapid>0?RAPID_CD:FIRE_CD; st.ev.push({e:'fire',x:sh.x,y:sh.y});
  if(vid%64===0) for(const k in st.vh) if(+k<vid-128) delete st.vh[k];
  return true; }
function volleyHit(st,vid){ if(st.vh[vid]) return; st.vh[vid]=1; st.stats.vhits++; st.stage.vhits++; }
function respawn(st){ const sh=st.ship; Object.assign(sh,{x:FW/2,y:SHIP_Y0,vx:0,vy:0,dead:0,prot:PROT_T,inv:0,roll:0,rollV:0,fireCd:0,push:null}); st.in.mx=0; st.in.my=0;
  st.ev.push({e:'respawn'}); }
function shipHit(st,by){ const sh=st.ship; if(sh.dead||sh.inv>0||sh.prot>0||st.phase!=='play'&&st.phase!=='break'||st.stage.t==='g') return false;
  if(sh.shield&&!st.cfg.glass){ sh.shield=false; sh.inv=40; st.ev.push({e:'shieldBreak',x:sh.x,y:sh.y}); return true; }
  st.lives--; st.stats.livesLost++; st.stage.hit=true; sh.dead=DIE_T; sh.shield=false; st.ev.push({e:'boom',x:sh.x,y:sh.y,by});
  st.combo.n=0; st.combo.t=0; st.power.spread=st.power.rapid=st.power.lance=0;
  if(st.wing&&st.wing.state==='on'){ st.ev.push({e:'wingLost',x:st.wing.x,y:st.wing.y}); st.wing=null; }
  // the pause: enemy fire clears and divers head home
  st.ebul=[]; for(const e of st.enemies){ if((e.mode==='dive'||e.mode==='tether')&&e.slot&&!e.carry){ e.mode='home'; e.dv=null; e.lead=0; } }
  if(st.lives<=0||st.cfg.glass){ st.lives=Math.max(0,st.lives); st.phase='dying'; st.pt=0; } return true; }
function checkLife(st){ while(st.score>=st.nextLife){ st.nextLife+=LIFE_EVERY; if(st.lives<LIVES_MAX&&!st.cfg.glass){ st.lives++; st.ev.push({e:'life'}); } } }
function useBomb(st){ st.bombs--; st.stats.bombs++; const n=st.ebul.length; st.ebul=st.ebul.filter(b=>b.k==='beam'); st.ev.push({e:'bomb',x:st.ship.x,y:st.ship.y,cleared:n});
  for(const e of st.enemies.slice()){ if(e.mode==='wait'||e.y<-20||st.enemies.indexOf(e)<0) continue; hitEnemy(st,e,1,null,'bomb'); }
  const b=st.boss; if(b&&!b.entering) for(const p of b.parts) if(p.alive&&!p.covered) damagePart(st,b,p,3,null); }

// ---------- stage logic: dives, formation fire, the soft timer ----------
function stageStep(st){ const S=st.stage, H=S.H, R=st.rng;
  if(S.t==='b'){ S.bossT++; return; }
  if(S.t==='g') return;
  const live=st.enemies.filter(e=>!e.unit&&e.k!=='mini');
  if(!S.full){ const entering=live.filter(e=>e.mode==='wait'||e.mode==='path').length;
    if(S.tick>S.lastSpawn&&(entering===0||S.tick>S.lastSpawn+240)){ S.full=true; S.fullT=S.tick; st.form.breath=1; st.ev.push({e:'formed'}); } }
  if(S.full&&!S.soft&&S.tick-S.fullT>=SOFT_T){ S.soft=true; st.ev.push({e:'soft'}); }
  if(st.ship.dead) return;
  // dives start once the formation is (mostly) full
  const formed=live.filter(e=>e.mode==='form');
  // dives start once the formation is (mostly) full, or once most of what has arrived so far has formed up
  const arrived=live.filter(e=>e.mode!=='wait');
  if(S.full||(S.tick>180&&formed.length>=6&&formed.length>=arrived.length*0.6)){
    const leaders=new Set(st.enemies.filter(e=>(e.mode==='dive'||e.mode==='tether')&&!e.lead&&!e.unit).map(e=>e.id)).size;
    const maxD=H.maxDivers+(S.soft?2:0)+(live.length<=4?1:0);
    if(--S.diveT<=0&&formed.length){ if(leaders<maxD) launchDive(st,formed,H);
      S.diveT=Math.round(H.diveEvery*(S.soft?0.5:1)*(live.length<=4?0.5:1)*(S.survive?0.8:1)*(0.8+0.4*rnd(R))); } }
  // the formation fires now and then: a shot from a front-row enemy, aimed loosely
  if(--S.formFireT<=0){ S.formFireT=Math.round(H.formFireEvery*(0.7+0.6*rnd(R)));
    const front=formed.filter(e=>!formed.some(o=>o!==e&&o.slot.c===e.slot.c&&o.slot.r>e.slot.r));
    if(front.length){ const e=front[rint(R,front.length)]; eFire(st,e.x,e.y+e.r,'drop',0.45); } } }
function launchDive(st,formed,H){ const R=st.rng, sh=st.ship;
  let e=formed[rint(R,formed.length)];
  if(e.k==='siren'&&st.wing&&st.wing.state==='on'&&!st.enemies.some(o=>o.mode==='tether'||(o.cap&&o.mode==='dive'))) return captureDive(st,e);
  startDive(st,e,H);
  if(e.k==='nautilus'){ // takes up to two escorts from the rows below
    const esc=formed.filter(o=>o!==e&&o.slot.r>=1&&o.slot.r<=2&&Math.abs(o.slot.c-e.slot.c)<=1&&o.k!=='siren').slice(0,2);
    e.esc=esc.length; e.escDead=0; esc.forEach((o,i)=>{ o.mode='dive'; o.lead=e.id; o.ox=(i?1:-1)*ESC_DX; o.oy=ESC_DY; o.dv=null; st.ev.push({e:'dive',id:o.id,k:o.k}); }); }
  else if(rnd(R)<H.heat/160){ // a wingmate from the same row sometimes follows
    const mate=formed.find(o=>o!==e&&o.slot.r===e.slot.r&&Math.abs(o.slot.c-e.slot.c)===1&&o.k!=='nautilus'&&o.k!=='siren'); if(mate) startDive(st,mate,H,18); } }
// a dive is a chain of cubic Bézier segments in field coordinates, built when it starts
function seg(x0,y0,x1,y1,x2,y2,x3,y3){ let L=0, px=x0, py=y0; for(let i=1;i<=8;i++){ const t=i/8, x=bez(x0,x1,x2,x3,t), y=bez(y0,y1,y2,y3,t); L+=hyp(x-px,y-py); px=x; py=y; }
  return {p:[x0,y0,x1,y1,x2,y2,x3,y3].map(v=>Math.round(v*100)/100),L:Math.max(1,L)}; }
function startDive(st,e,H,delay){ const sh=st.ship, R=st.rng, zt=st.zoneTop, x0=e.x, y0=e.y, s=x0<FW/2?-1:1;
  const tx=clamp(sh.x+(rnd(R)-0.5)*120,50,FW-50), d=tx>=x0?1:-1, T=ETYPES[e.k];
  let segs, after='wrap', fp=[[1,0.15],[1,0.6]];
  if(T.dive==='arc'){ const ex=clamp(tx+d*130,40,FW-40);
    segs=[seg(x0,y0,x0+s*55,y0-45,x0+s*95,y0+15,x0+s*55,y0+80),seg(x0+s*55,y0+80,x0+s*20,y0+200,tx-s*60,zt-30,tx,zt+90),seg(tx,zt+90,tx+d*60,zt+170,tx+d*150,zt+120,ex,zt-60)];
    after='home'; fp=[[1,0.3]]; }
  else if(T.dive==='dart'){ const x1=x0+s*20, y1=y0+50, py=Math.max(sh.y,y1+60), k=(FH+60-y1)/(py-y1), ex=x1+(sh.x-x1)*k;
    segs=[seg(x0,y0,x0+s*30,y0-30,x0+s*40,y0+20,x1,y1),seg(x1,y1,x1+(ex-x1)/3,y1+(FH+60-y1)/3,x1+(ex-x1)*2/3,y1+(FH+60-y1)*2/3,ex,FH+60)]; fp=[[1,0.05],[1,0.3]]; }
  else { const ex=clamp(tx+d*70,30,FW-30);
    segs=[seg(x0,y0,x0+s*55,y0-45,x0+s*95,y0+15,x0+s*55,y0+80),seg(x0+s*55,y0+80,x0+s*30,y0+220,tx-s*40,zt-60,tx,zt+40),seg(tx,zt+40,tx+d*20,zt+180,tx+d*60,FH-40,ex,FH+60)]; }
  Object.assign(e,{mode:'dive',dv:{segs,i:0,t:0,after,sp:H.diveSpd*(e.k==='dart'?1.45:e.k==='mini'?1.3:1),delay:delay||0},fp,fpi:0,lead:0,t:0});
  st.ev.push({e:'dive',id:e.id,k:e.k}); }
// a dive from where an enemy is now, straight on down and off the field (escorts that lose their leader, Jelly splits)
function exitDive(st,e,after){ const sh=st.ship, d=sh.x>=e.x?1:-1, H=st.stage.H;
  e.dv={segs:[seg(e.x,e.y,e.x,e.y+120,sh.x-d*20,Math.max(e.y+160,st.zoneTop+60),clamp(sh.x+d*60,30,FW-30),FH+60)],i:0,t:0,after:after||(e.slot?'wrap':'exit'),sp:H.diveSpd*(e.k==='mini'?1.3:1)};
  e.mode='dive'; e.lead=0; e.fp=[[0,0.25]]; e.fpi=0; }
// the Siren goes for your Wingman: it dives to above it, then lets its tendrils down
function captureDive(st,e){ const w=st.wing, x0=e.x, y0=e.y, s=x0<FW/2?-1:1, hx=clamp(w.x,40,FW-40), hy=st.zoneTop-70, H=st.stage.H;
  e.dv={segs:[seg(x0,y0,x0+s*55,y0-45,x0+s*95,y0+15,x0+s*55,y0+80),seg(x0+s*55,y0+80,x0+s*30,y0+200,hx,hy-120,hx,hy)],i:0,t:0,after:'tether',sp:H.diveSpd*0.9};
  e.mode='dive'; e.cap=1; e.fp=[]; e.fpi=0; e.lead=0; st.ev.push({e:'sirenDive',id:e.id}); }
// boss hangars launch units: they swoop down and leave
function unitDive(st,e,x,y){ const sh=st.ship, R=st.rng, zt=st.zoneTop, s=x<FW/2?-1:1, tx=clamp(sh.x+(rnd(R)-0.5)*140,50,FW-50), d=tx>=x?1:-1, H=st.stage.H;
  e.x=x; e.y=y; e.unit=1;
  if(e.k==='siren'&&st.wing&&st.wing.state==='on'&&!st.enemies.some(o=>o.mode==='tether'||o.cap)){ const hx=clamp(st.wing.x,40,FW-40), hy=zt-90;
    e.dv={segs:[seg(x,y,x+s*50,y+40,hx,hy-120,hx,hy)],i:0,t:0,after:'tether',sp:H.diveSpd*0.9}; e.mode='dive'; e.cap=1; e.fp=[]; e.fpi=0; return; }
  if(e.k==='dart'){ const py=Math.max(sh.y,y+80), k=(FH+60-y)/(py-y), ex=x+(sh.x-x)*k; e.dv={segs:[seg(x,y,x+(ex-x)/3,y+(FH+60-y)/3,x+(ex-x)*2/3,y+(FH+60-y)*2/3,ex,FH+60)],i:0,t:0,after:'exit',sp:H.diveSpd*1.4}; e.fp=[[0,0.12]]; }
  else { e.dv={segs:[seg(x,y,x+s*60,y+60,tx-s*40,zt-40,tx,zt+60),seg(tx,zt+60,tx+d*40,zt+180,tx+d*80,FH-20,clamp(tx+d*90,20,FW-20),FH+60)],i:0,t:0,after:'exit',sp:H.diveSpd}; e.fp=[[0,0.6]]; }
  e.mode='dive'; e.fpi=0; }

// ---------- moving everything ----------
function moveAll(st){ const H=st.stage.H;
  stormPull(st); uniqueStep(st); for(const b of st.bullets){ b.x+=b.vx; b.y+=b.vy; } st.bullets=st.bullets.filter(b=>b.y>-20&&b.x>-20&&b.x<FW+20&&!b.dead);
  ebulStep(st);
  for(const e of st.enemies.slice()) if(st.enemies.indexOf(e)>=0) enemyStep(st,e,H);
  for(const p of st.pups) p.y+=PUP_V; st.pups=st.pups.filter(p=>p.y<FH+30);
  wingStep(st);
  for(const h of st.hazards){ h.t--; if(h.st==='warn'&&h.t<=0){ h.st='on'; h.t=h.on; st.ev.push({e:'geyser',x:h.x}); } } st.hazards=st.hazards.filter(h=>h.st==='warn'||h.t>0); }
function ebulStep(st){ const keep=[];
  for(const b of st.ebul){ if(b.k==='beam'){ keep.push(b); continue; }
    if(st.storm){ const dx=st.storm.x-b.x; b.vx+=clamp(dx*0.0004,-0.06,0.06); }
    b.x+=b.vx; b.y+=b.vy; b.t=(b.t||0)+1;
    if(b.k==='ibomb'&&b.t>=IBOMB_T){ st.ev.push({e:'burst',x:b.x,y:b.y}); const v=st.stage.H.shotV*0.75; for(let a=104;a<=152;a+=12) keep.push({k:'shard',x:b.x,y:b.y,vx:dirX(a)*v,vy:dirY(a)*v,r:4}); continue; }
    if(b.y<FH+20&&b.y>-40&&b.x>-20&&b.x<FW+20) keep.push(b); }
  st.ebul=keep; }
// enemy shots. aim: 0 = straight down, 1 = full lead on the ship
function eFire(st,x,y,kind,aim,force){ const H=st.stage.H, cap=H.bulletCap, sh=st.ship;
  if(!force&&st.ebul.filter(b=>b.k!=='beam'&&b.k!=='shard').length>=cap) return false; if(sh.dead||y>sh.y-30||st.stage.t==='g') return false;
  const v=kind==='ibomb'?IBOMB_V:H.shotV*(kind==='wshot'?0.9:1); let vx=0, vy=v;
  if(aim>0){ const d=hyp(sh.x-x,sh.y-y)||1, t=d/v, tx=sh.x+sh.vx*t*0.6*aim+(1-aim)*(x-sh.x)*0.5, dx=tx-x, dy=sh.y-y, n=hyp(dx,dy)||1; vx=dx/n*v; vy=dy/n*v; if(vy<v*0.45){ vy=v*0.45; vx=Math.sign(vx)*Math.sqrt(v*v-vy*vy); } }
  st.ebul.push({k:kind,x,y,vx,vy,r:kind==='ibomb'?7:kind==='wshot'?5:5,t:0}); st.ev.push({e:'eshot',x,y,k:kind}); return true; }
function enemyStep(st,e,H){ if(e.flash>0) e.flash--; e.t++;
  const px=e.x, py=e.y;
  switch(e.mode){
  case 'wait': if(--e.wt<=0){ e.mode='path'; e.s=0; const p=pathAt(e.path,0,0); e.x=p.x; e.y=p.y; } return;
  case 'path': { e.s+=H.espd*(e.gaunt?1.15:1); const P=BAKED[e.path], p=pathAt(e.path,e.s,e.pi); e.pi=p.i; e.x=p.x; e.y=p.y;
    if(e.efire&&e.s>=e.efire){ e.efire=0; eFire(st,e.x,e.y,'drop',0.6); }
    if(e.s>=P.len){ if(e.gaunt){ removeEnemy(st,e); const g=st.stage.groups[e.gid]; if(g) g.out++; return; } e.mode='home'; } break; }
  case 'home': { const tgt=e.unit?perchPos(st,e):slotPos(st,e.slot), dx=tgt.x-e.x, dy=tgt.y-e.y, d=hyp(dx,dy), v=H.espd*1.35;
    if(d<=v+0.5){ e.x=tgt.x; e.y=tgt.y; e.mode=e.unit?'perch':'form'; } else { e.x+=dx/d*v; e.y+=dy/d*v; } break; }
  case 'form': { const p=slotPos(st,e.slot); e.x=p.x; e.y=p.y; break; }
  case 'perch': { const p=perchPos(st,e); e.x=p.x; e.y=p.y; if(e.t%150===75) eFire(st,e.x,e.y+e.r,'drop',0.8); break; }
  case 'tether': { e.tt--; e.tl=Math.min(TETHER_LEN,(e.tl||0)+12); const w=st.wing;
    if(w&&w.state==='on'&&Math.abs(w.x-e.x)<TETHER_W&&w.y>e.y&&w.y-e.y<=e.tl){ w.state='captive'; w.sid=e.id; w.pull=40; e.carry=1; e.tt=Math.min(e.tt,40); st.ev.push({e:'captured',x:w.x,y:w.y}); }
    if(e.tt<=0){ e.tl=0; e.cap=0; if(e.carry){ e.mode='home'; } else exitDive(st,e); } break; }
  case 'dive': { const D=e.dv;
    if(e.lead){ const L=st.enemies.find(o=>o.id===e.lead);
      if(L&&L.mode==='dive'){ e.x=L.x+e.ox; e.y=L.y+e.oy; if(L.dv&&L.dv.i>=2&&!e.efired&&rnd(st.rng)<H.fireP){ e.efired=1; eFire(st,e.x,e.y,'drop',0.7); } break; }
      e.lead=0; exitDive(st,e); return; }
    if(!D){ e.mode=e.slot?'home':'dive'; if(!e.slot){ exitDive(st,e); } return; }
    if(D.delay>0){ D.delay--; break; }
    const S=D.segs[D.i]; D.t+=D.sp/S.L;
    if(e.fp&&e.fpi<e.fp.length&&(D.i>e.fp[e.fpi][0]||(D.i===e.fp[e.fpi][0]&&D.t>=e.fp[e.fpi][1]))){ e.fpi++;
      if(rnd(st.rng)<H.fireP){ if(e.k==='spout') eFire(st,e.x,e.y+e.r*0.6,'ibomb',0.3); else { const n=Math.floor(H.burst)+(rnd(st.rng)<H.burst%1?1:0); e.burst=n-1; eFire(st,e.x,e.y+e.r*0.6,'drop',0.85); } } }
    if(e.burst>0&&e.t%7===0){ e.burst--; eFire(st,e.x,e.y+e.r*0.6,'drop',0.85); }
    if(e.k==='spout'&&e.t%70===35&&e.y>140&&e.y<st.zoneTop+40) eFire(st,e.x,e.y+e.r,'ibomb',0.2);
    if(D.t>=1){ D.i++; D.t-=1; if(D.i>=D.segs.length){ const p=S.p; e.x=p[6]; e.y=p[7];
        if(D.after==='home') e.mode='home';
        else if(D.after==='tether'){ e.mode='tether'; e.tt=TETHER_T; e.tl=0; st.ev.push({e:'tether',x:e.x,y:e.y}); }
        else if(D.after==='wrap'&&e.slot){ const sp=slotPos(st,e.slot); e.x=sp.x; e.y=-30; e.mode='home'; }
        else { removeEnemy(st,e); return; }
        e.dv=null; break; } }
    const Q=D.segs[D.i].p, t=Math.min(1,D.t); e.x=bez(Q[0],Q[2],Q[4],Q[6],t); e.y=bez(Q[1],Q[3],Q[5],Q[7],t); break; } }
  if(e.k==='tumbler'&&(e.mode==='form'||e.mode==='dive')) e.x=clamp(e.x+tumbleOff(e),20,FW-20);
  if(e.k==='blinker') blinkStep(st,e);
  if(e.k==='hooper'&&e.hoops<HOOPS&&e.t%HOOP_REGROW===0) e.hoops++;
  const ovx=e.vx, ovy=e.vy; e.vx=e.x-px; e.vy=e.y-py; e.ax=clamp(e.vx-ovx,-1,1); e.ay=clamp(e.vy-ovy,-1,1);
  // facing: follows the direction of travel (turning at a limited rate); in formation enemies face down
  const tgtA=e.mode==='form'||e.mode==='perch'||e.mode==='tether'?128:(Math.abs(e.vx)+Math.abs(e.vy)>0.3?angOf(e.vx,e.vy):e.a);
  e.a=(e.a+clamp(angDiff(e.a,tgtA),-6,6)+256)%256; }
function perchPos(st,e){ const b=st.boss, bx=b?b.x:FW/2; const x=clamp(bx+(e.id%2?1:-1)*(160+20*sinI(e.t*0.8)),40,FW-40), y=70+(e.id%3)*30+10*cosI(e.t*1.1); return {x,y}; }
function removeEnemy(st,e){ const i=st.enemies.indexOf(e); if(i>=0) st.enemies.splice(i,1);
  if(st.wing&&st.wing.state==='captive'&&st.wing.sid===e.id){ st.wing.state='free'; } }
function wingStep(st){ const w=st.wing; if(!w) return;
  if(w.state==='captive'){ const s=st.enemies.find(o=>o.id===w.sid); if(!s){ w.state='free'; return; }
    const tx=s.x, ty=s.y+s.r+12; if(w.pull>0){ w.pull--; w.x+=(tx-w.x)*0.12; w.y+=(ty-w.y)*0.12; } else { w.x=tx; w.y=ty; }
    if(s.mode!=='tether'&&st.tick%140===70) eFire(st,w.x,w.y+8,'wshot',0.9); }
  else if(w.state==='free'){ const sh=st.ship, tx=sh.x+WING_DX, ty=sh.y+4, dx=tx-w.x, dy=ty-w.y, d=hyp(dx,dy);
    if(d<8&&!sh.dead){ w.state='on'; st.stats.rescues++; const pts=Math.round(RESCUE_BONUS*st.cfg.mult); st.score+=pts; checkLife(st); st.ev.push({e:'rescue',x:w.x,y:w.y,pts}); }
    else if(d>0){ const v=Math.min(d,6); w.x+=dx/d*v; w.y+=dy/d*v; } } }

// ---------- collisions (circles; a spatial hash over enemies) ----------
const CELL=96;
function buildGrid(list){ const g=new Map(); for(const e of list){ if(e.mode==='wait') continue; const x0=Math.floor((e.x-e.r)/CELL), x1=Math.floor((e.x+e.r)/CELL), y0=Math.floor((e.y-e.r)/CELL), y1=Math.floor((e.y+e.r)/CELL);
    for(let cx=x0;cx<=x1;cx++) for(let cy=y0;cy<=y1;cy++){ const k=(cx+16)*4096+(cy+16); let a=g.get(k); if(!a){ a=[]; g.set(k,a); } a.push(e); } } return g; }
function nearIn(g,x,y,r){ const out=[]; const x0=Math.floor((x-r)/CELL), x1=Math.floor((x+r)/CELL), y0=Math.floor((y-r)/CELL), y1=Math.floor((y+r)/CELL);
  for(let cx=x0;cx<=x1;cx++) for(let cy=y0;cy<=y1;cy++){ const a=g.get((cx+16)*4096+(cy+16)); if(a) for(const e of a) if(!out.includes(e)) out.push(e); } return out.sort((a,b)=>a.id-b.id); }
function collide(st){ const sh=st.ship, G=buildGrid(st.enemies), live=new Set(st.enemies);
  const ecl=st.enemies.filter(e=>e.k==='eclipser'&&e.mode!=='wait');
  for(const b of st.ebul) if(!b.id){ b.id=st.nid++; for(const e of ecl) if(Math.abs(b.x-e.x)<e.r+12&&Math.abs(b.y-e.y)<e.r+16) e.lit=LIT_T; }
  if(st.mines&&st.mines.length){ for(const b of st.bullets){ if(b.dead) continue; for(const m of st.mines){ if(m.t>0&&(b.x-m.x)*(b.x-m.x)+(b.y-m.y)*(b.y-m.y)<=(MINE_R+BUL_R)*(MINE_R+BUL_R)){ m.t=0; if(!b.lance) b.dead=1; volleyHit(st,b.vid); st.ev.push({e:'mineGone',x:m.x,y:m.y}); break; } } }
    if(!sh.dead) for(const m of st.mines){ if(m.t>0&&(sh.x-m.x)*(sh.x-m.x)+(sh.y-m.y)*(sh.y-m.y)<=(MINE_R+SHIP_HR)*(MINE_R+SHIP_HR)&&sh.inv<=0&&sh.prot<=0){ m.t=0; st.ev.push({e:'mineGone',x:m.x,y:m.y}); shipHit(st,'mine'); break; } }
    st.mines=st.mines.filter(m=>m.t>0); }
  // player bullets vs enemies, then the boss
  const hoopers=st.enemies.filter(e=>e.k==='hooper'&&e.hoops>0&&e.mode!=='wait');
  for(const b of st.bullets){ if(b.dead) continue;
    for(const e of hoopers){ if(e.hoops<=0||b.lance) continue; for(let i=0;i<e.hoops;i++){ const [hx,hy]=hoopPos(e,i), rr=HOOP_R+BUL_R; if((b.x-hx)*(b.x-hx)+(b.y-hy)*(b.y-hy)<=rr*rr){ e.hoops--; b.dead=1; volleyHit(st,b.vid); st.ev.push({e:'hoop',x:hx,y:hy}); break; } } if(b.dead) break; }
    if(b.dead) continue;
    for(const e of nearIn(G,b.x,b.y,BUL_R+2)){ if(!live.has(e)||b.hit.includes(e.id)) continue; const rr=e.r+BUL_R; if((b.x-e.x)*(b.x-e.x)+(b.y-e.y)*(b.y-e.y)>rr*rr) continue;
      b.hit.push(e.id);
      if(e.k==='shellback'&&!b.lance&&Math.abs(angDiff(e.a,angOf(b.x-e.x,b.y-e.y)))<=SHELL_ARC){ e.flash=2; st.ev.push({e:'clank',x:b.x,y:b.y}); b.dead=1; break; }
      volleyHit(st,b.vid); if(hitEnemy(st,e,1,b,'bullet')) live.delete(e);
      if(!b.lance){ b.dead=1; break; } }
    if(!b.dead&&st.boss) bossBulletHit(st,st.boss,b); }
  st.bullets=st.bullets.filter(b=>!b.dead);
  // enemy fire vs the ship and the Wingman
  const w=st.wing&&st.wing.state==='on'?st.wing:null;
  if(!sh.dead) for(const b of st.ebul){ if(b.k==='beam') continue;
    const rr=SHIP_HR+b.r, dx=b.x-sh.x, dy=b.y-sh.y, d2=dx*dx+dy*dy;
    if(d2<rr*rr){ if(sh.inv>0||sh.prot>0){ if(sh.roll>0&&!b.cc){ b.cc=1; st.stats.closeCall++; st.ev.push({e:'close'}); } continue; } if(shipHit(st,'shot')){ b.gone=1; break; } }
    else if(sh.roll>0&&!b.cc&&d2<(rr+12)*(rr+12)){ b.cc=1; st.stats.closeCall++; st.ev.push({e:'close'}); }
    if(w&&st.wing&&!b.gone){ const r2=WING_R+b.r; if((b.x-w.x)*(b.x-w.x)+(b.y-w.y)*(b.y-w.y)<r2*r2){ b.gone=1; loseWing(st); } } }
  st.ebul=st.ebul.filter(b=>!b.gone);
  // bodies: divers ramming the ship or the Wingman; beams; geysers
  if(!sh.dead&&st.stage.t!=='g'){
    for(const e of st.enemies){ if(e.mode==='wait'||!live.has(e)) continue; const rr=SHIP_HR+e.r*0.8;
      if((e.x-sh.x)*(e.x-sh.x)+(e.y-sh.y)*(e.y-sh.y)<rr*rr&&sh.inv===0&&sh.prot===0){ const hit=shipHit(st,'ram'); if(hit) hitEnemy(st,e,99,null,'ram'); break; }
      if(st.wing&&st.wing.state==='on'){ const W=st.wing, r2=WING_R+e.r*0.8; if((e.x-W.x)*(e.x-W.x)+(e.y-W.y)*(e.y-W.y)<r2*r2){ loseWing(st); hitEnemy(st,e,99,null,'ram'); } } }
    if(st.boss&&!sh.dead) bossBodyHit(st,st.boss);
    for(const h of st.hazards){ if(h.st==='on'&&Math.abs(sh.x-h.x)<h.w/2+SHIP_HR-2&&!sh.dead) shipHit(st,'geyser'); if(h.st==='on'&&st.wing&&st.wing.state==='on'&&Math.abs(st.wing.x-h.x)<h.w/2) loseWing(st); } }
  // power-ups
  if(!sh.dead) for(const p of st.pups){ const rr=SHIP_R+PUP_R; if((p.x-sh.x)*(p.x-sh.x)+(p.y-sh.y)*(p.y-sh.y)<rr*rr){ p.got=1; pickup(st,p); } }
  st.pups=st.pups.filter(p=>!p.got); }
function loseWing(st){ if(!st.wing||st.wing.state!=='on') return; st.ev.push({e:'wingLost',x:st.wing.x,y:st.wing.y}); st.wing=null; }
function pickup(st,p){ const k=p.k; st.stats.pups++; st.ev.push({e:'pickup',k,x:p.x,y:p.y});
  if(k==='shield'){ st.ship.shield=true; return; }
  if(k==='bomb'){ if(st.bombs<BOMB_MAX) st.bombs++; else bonusPts(st,500,p); return; }
  if(k==='wing'){ if(!st.wing) st.wing={state:'on',x:st.ship.x+WING_DX,y:st.ship.y,since:st.stage.n}; else bonusPts(st,1000,p); return; }
  st.power[k]=PUP_T[k]; }
function bonusPts(st,n,at){ const pts=Math.round(n*st.cfg.mult); st.score+=pts; checkLife(st); st.ev.push({e:'bonus',x:at.x,y:at.y,pts}); }
// damage an enemy; returns true when destroyed
function hitEnemy(st,e,n,b,src){ if(st.enemies.indexOf(e)<0) return false; e.hp-=n; e.flash=6;
  if(b){ e.y-=2; } // a small knock-back
  if(e.hp>0){ st.ev.push({e:'hit',x:e.x,y:e.y,k:e.k}); return false; }
  killEnemy(st,e,src); return true; }
function killEnemy(st,e,src){ const T=ETYPES[e.k], diving=e.mode==='dive'||e.mode==='tether'||(e.mode==='home'&&e.y>FORM_TOP+SLOT_DY*5)||e.unit&&e.mode!=='perch';
  removeEnemy(st,e); st.stats.kills++; st.stage.kills++; if(e.k==='flare'&&!st.ship.dead) flareBurst(st,e);
  if(st.combo.t>0) st.combo.n++; else st.combo.n=0; st.combo.t=COMBO_T; st.stats.comboMax=Math.max(st.stats.comboMax,st.combo.n);
  let base=T.pts[diving?1:0];
  if(e.k==='nautilus'&&diving&&e.esc) base*=1+(e.escDead||0); // escorts shot before their Nautilus: 400 → 800 → 1600
  if(e.lead){ const L=st.enemies.find(o=>o.id===e.lead); if(L) L.escDead=(L.escDead||0)+1; }
  if(diving){ st.stats.diveKills++; st.stage.diveKills++; st.stats.diveKillsMax=Math.max(st.stats.diveKillsMax,st.stage.diveKills); }
  const cm=Math.min(2,1+0.1*st.combo.n), pts=Math.round(base*st.cfg.mult*cm/10)*10; st.score+=pts; checkLife(st);
  st.ev.push({e:'kill',x:e.x,y:e.y,k:e.k,pts,diving,id:e.id,src});
  if(st.combo.n>0) st.ev.push({e:'combo',n:st.combo.n,m:cm});
  // Gauntlet groups
  if(e.gaunt){ const g=st.stage.groups[e.gid]; if(g){ g.k++; if(g.k===g.n){ const gp=Math.round(GAUNTLET_GROUP*st.cfg.mult); st.score+=gp; checkLife(st); st.ev.push({e:'group',x:e.x,y:e.y,pts:gp}); } } }
  // the Jelly splits into two small, fast Krill
  if(e.k==='jelly'){ for(const sgn of [-1,1]){ const m=mkEnemy(st,'mini',{x:e.x+sgn*10,y:e.y,unit:1}); st.enemies.push(m); exitDive(st,m,'exit'); m.dv.segs[0]=seg(m.x,m.y,m.x+sgn*70,m.y+40,st.ship.x+sgn*40,Math.max(m.y+120,st.zoneTop),clamp(st.ship.x+sgn*80,20,FW-20),FH+60); } st.ev.push({e:'split',x:e.x,y:e.y}); }
  // a Siren carrying your Wingman lets it go
  if(st.wing&&st.wing.state==='free'&&st.wing.sid===e.id) st.ev.push({e:'freed',x:st.wing.x,y:st.wing.y});
  // power-up drops: a Nautilus always drops one; others about 3%
  if(st.cfg.pups&&!e.gaunt&&src!=='boss'){ const ch=e.k==='nautilus'?1:DROP_P; if(rnd(st.rng)<ch){ const ks=st.cfg.pupKinds; st.pups.push({x:e.x,y:e.y,k:ks[rint(st.rng,ks.length)]}); st.ev.push({e:'drop',x:e.x,y:e.y}); } } }

// ---------- stage end ----------
function stageDoneCheck(st){ const S=st.stage; if(st.phase!=='play') return;
  let done=false;
  if(S.t==='b') done=!st.boss&&!st.enemies.length;
  else if(S.t==='g') done=S.tick>S.lastSpawn&&!st.enemies.length;
  else done=S.tick>S.lastSpawn&&!st.enemies.length;
  if(!done) return;
  const acc=S.volleys?S.vhits/S.volleys:0, c=st.cfg; let bonus=Math.round((acc*CLEAR_ACC+(S.hit?0:CLEAR_NOHIT))*c.mult/10)*10;
  const perfect=!S.hit&&acc>=0.8&&S.volleys>=5&&S.t!=='g';
  if(S.t==='g'){ st.stats.gauntlets++; const all=Object.values(S.groups).every(g=>g.k===g.n); if(all){ const p=Math.round(GAUNTLET_PERFECT*c.mult); bonus+=p; st.stats.gPerfect++; } }
  if(perfect) st.stats.perfectStages++;
  if(st.wing&&st.wing.state==='on'&&S.wingAll){ st.stats.wingStages++; }
  st.wing&&st.wing.state==='on'?(st.wingRun=(st.wingRun||0)+1):(st.wingRun=0); st.stats.wingMax=Math.max(st.stats.wingMax,st.wingRun||0);
  st.score+=bonus; checkLife(st); st.stats.stages++;
  st.ev.push({e:'stageClear',n:S.n,t:S.t,acc,bonus,perfect,gPerfect:S.t==='g'&&Object.values(S.groups).every(g=>g.k===g.n)});
  if(S.n>=stageCount(st)){ finish(st,true); return; }
  if(st.cfg.mission&&st.cfg.mission.type==='boss'){ finish(st,true); return; }
  st.phase='break'; st.pt=0; S.wingAll=false; }

// ---------- snapshots and fingerprints ----------
function snapshot(st){ const o=JSON.parse(JSON.stringify(st)); o.ev=[]; return o; }
function fingerprint(st){ const a=[st.tick,st.score,st.lives,st.enemies.length,st.bullets.length,st.ebul.length,st.stage.n,Math.round(st.ship.x*100),Math.round(st.ship.y*100),st.stats.kills];
  for(const e of st.enemies) a.push(e.id,e.hp,Math.round(e.x*100),Math.round(e.y*100));
  for(const b of st.ebul) a.push(Math.round(b.x*100),Math.round(b.y*100));
  if(st.boss){ a.push(st.boss.phase,Math.round(st.boss.x*100)); for(const p of st.boss.parts) a.push(p.hp); } return fnv(a); }

// ---------- bots: they play through step() with real inputs ----------
// casual: slower re-planning, a shorter look-ahead, looser aim, rarely rolls (an average player)
// strong: re-plans often, looks further ahead, aims with lead, rolls when a hit is about to land
// miss: the share of enemy bullets the bot doesn't notice (people miss some); seen: how far up the field it looks;
// lag: it sees bullets where they were this many ticks ago (reaction time)
const BOT_KINDS={casual:{react:12,T:24,tol:1.15,roll:0.3,bomb:0.4,margin:6,spray:0.05,pup:0.6,miss:18,seen:300,lag:8},strong:{react:4,T:36,tol:0.6,roll:0.9,bomb:0.9,margin:12,spray:0,pup:1,miss:5,seen:420,lag:3}};
function botThreats(st,o){ const sh=st.ship, out=[], cols=[], miss=o?o.miss:0, seen=o?o.seen:460, lag=o?o.lag:0;
  for(const b of st.ebul){ if(b.k==='beam') continue; if(b.y>sh.y+30||Math.abs(b.x-sh.x)>360||b.y<sh.y-seen) continue; if(miss&&((((b.id||0)+(o.salt||0))*2654435761>>>0)>>>7)%100<miss) continue; out.push([b.x-b.vx*lag,b.y-b.vy*lag,b.vx,b.vy,b.r]); }
  for(const m of st.mines||[]) out.push([m.x,m.y,0,0,MINE_R]);
  for(const e of st.enemies){ if(e.mode==='wait'||e.mode==='form'||e.mode==='perch') continue; if(e.y<st.zoneTop-260||e.y>sh.y+60) continue; out.push([e.x,e.y,e.vx,e.vy,e.r*0.8]);
    if(e.mode==='tether') cols.push([e.x,TETHER_W,0]); }
  const B=st.boss; if(B){ for(const o of B.bodies) out.push([o.x,o.y,0,B.mv.ch&&B.mv.ch.st==='down'?7:B.mv.ch&&B.mv.ch.st==='tele'?4:0,o.r*0.85]);
    for(const p of B.parts) if(p.alive&&p.k==='frag') out.push([p.x,p.y,0,0,p.r*0.8]);
    const beams=B.parts.filter(p=>p.alive&&p.bm&&p.bm.st!=='off').map(p=>[p.x,p.y,p.bm]); if(B.em.bm) beams.push([B.x,B.y+B.R*0.45,B.em.bm]);
    // a beam's band at the ship's height, and how fast it sweeps after the ship once it fires
    for(const [x,y,bm] of beams){ const dy=Math.max(0.3,dirY(bm.a)), bx=x+dirX(bm.a)/dy*(sh.y-y), v=BEAM_SWEEP*Math.PI/128*(sh.y-y)/dy;
      cols.push([bx,(BEAM_W+SHIP_HR)/dy+10,bm.st==='tele'?Math.min(bm.t,30):0,v,bm.st==='tele'?bm.t+BEAM_FIRE:bm.t]); } }
  for(const h of st.hazards) cols.push([h.x,h.w/2+14,h.st==='warn'?h.t:0,0,h.st==='warn'?h.t+h.on:h.t]);
  return {out,cols}; }
// how close the ship comes to any threat if it heads for (cx,cy): negative means a hit
function botClear(st,o,thr,cx,cy){ const sh=st.ship, tau=Math.max(1,Math.max(Math.abs(cx-sh.x),Math.abs(cy-sh.y))/SHIP_V); let best=999;
  const bx=thr.cols.map(c=>c[0]);
  for(let t=0;t<=o.T;t+=2){ const f=Math.min(1,t/tau), px=sh.x+(cx-sh.x)*f, py=sh.y+(cy-sh.y)*f;
    for(const q of thr.out){ const qx=q[0]+q[2]*t, qy=q[1]+q[3]*t, d=Math.sqrt((px-qx)*(px-qx)+(py-qy)*(py-qy))-q[4]-SHIP_HR; if(d<best){ best=d; if(best<-20) return best; } }
    thr.cols.forEach((c,i)=>{ if(t>c[4]+3) return; if(c[3]&&t>=c[2]) bx[i]+=clamp(px-bx[i],-c[3]*3,c[3]*3); if(t>0&&t>=c[2]-2&&Math.abs(px-bx[i])<c[1]){ const d=Math.abs(px-bx[i])-c[1]; if(d<best) best=d; } }); }
  return best; }
// bullets already on their way to a target (so the bots don't waste volleys on something that's about to die)
function inFlight(st,tg){ let n=0; for(const b of st.bullets){ if(b.y<tg.y) continue; const x=tg.x+(tg.vx||0)*(b.y-tg.y)/BUL_V; if(Math.abs(b.x-x)<(tg.r||12)+3) n++; } return n; }
// where a target will be when a shot fired now reaches it (velocity and a little of its acceleration)
function leadX(tg,sh){ const t=Math.max(0,sh.y-SHIP_R-tg.y)/Math.max(6,BUL_V+(tg.vy||0)); return tg.x+(tg.vx||0)*t+0.5*(tg.ax||0)*t*t*0.8; }
function botTarget(st){ const sh=st.ship; let best=null, bv=1e9;
  for(const e of st.enemies){ if(e.mode==='wait'||e.y<0||e.y>sh.y-20) continue; const dy=sh.y-e.y; if(inFlight(st,e)>=e.hp) continue;
    let v=Math.abs(e.x-sh.x)*1.2+dy*0.25; if(e.mode==='dive'||e.unit) v-=160; if(e.k==='nautilus') v-=60; if(e.carry) v-=200; if(e.mode==='path'&&!e.gaunt) v+=120;
    if(v<bv){ bv=v; best=e; } }
  const B=st.boss; if(B&&!B.entering){ for(const p of B.parts){ if(!p.alive||p.covered||p.y>sh.y||p.y<-20) continue; const v=Math.abs(p.x-sh.x)*1.2-(p.vit?40:0)-(p.k==='core'?80:0)+(p.k==='armor'?140:0); if(v<bv){ bv=v; best=p; } } }
  return best; }
function botThink(st,o,mem){ const sh=st.ship, I=st.in, out=[], R=o.R;
  const want={left:0,right:0,up:0,down:0,fire:0};
  const apply=()=>{ for(const k in want){ if(want[k]&&!I[k]) out.push(['p',k]); else if(!want[k]&&I[k]) out.push(['r',k]); } return out; };
  if(sh.dead||(st.phase!=='play'&&st.phase!=='break')){ return apply(); }
  const thr=botThreats(st,o);
  // emergency: a hit is about to land where we are
  const here=botClear(st,Object.assign({},o,{T:9}),thr,sh.x,sh.y);
  if(here<0){ if(st.bombs>0&&rnd(R)<o.bomb*0.5&&thr.out.length>=3) out.push(['p','bomb']);
    else if(st.cfg.roll&&sh.rollCd===0&&rnd(R)<o.roll){ const l=botClear(st,o,thr,sh.x-100,sh.y), r=botClear(st,o,thr,sh.x+100,sh.y); if(r>=l) want.right=1; else want.left=1; out.push(['p','roll']); mem.plan=null; } }
  if(st.bombs>0&&o.bomb>0.8&&thr.out.filter(q=>Math.abs(q[0]-sh.x)<150&&q[1]>sh.y-220).length>=6) out.push(['p','bomb']);
  // re-plan every few ticks: pick the safest spot, near where we want to shoot from
  if(--mem.wait<=0||!mem.plan||here<o.margin){ mem.wait=o.react;
    const tg=botTarget(st); let aimX=sh.x;
    if(tg){ aimX=leadX(tg,sh);
      if(tg.k==='shellback'&&tg.mode==='form') aimX+=(sh.x>=tg.x?1:-1)*tg.r*0.85; if(st.wing&&st.wing.state==='on'&&Math.abs(aimX-sh.x-WING_DX)<Math.abs(aimX-sh.x)) aimX-=WING_DX; }
    mem.tg=tg?tg.id:0;
    const pu=st.pups.find(p=>p.y<sh.y&&Math.abs(p.x-sh.x)/SHIP_V<(sh.y-p.y)/PUP_V+10&&rnd(R)<o.pup);
    if(pu&&(!tg||Math.abs(pu.x-sh.x)<200)) aimX=pu.x;
    let bestS=-1e9, bx=sh.x, by=sh.y; const top=st.zoneTop+SHIP_R, bot=FH-SHIP_R-8;
    for(let k=-8;k<=8;k++){ const cx=clamp(sh.x+k*26,SHIP_R+6,FW-SHIP_R-6-(st.wing&&st.wing.state==='on'?WING_DX:0));
      for(const cy of [sh.y,clamp(sh.y-70,top,bot),clamp(sh.y+70,top,bot),clamp(FH-90,top,bot)]){ const c=botClear(st,o,thr,cx,cy);
        let s=Math.min(c,60)*3-(c<o.margin?400:0)-Math.abs(cx-aimX)*0.5-Math.abs(cy-(pu?pu.y+20:FH-90))*0.15-Math.abs(cx-sh.x)*0.05;
        if(s>bestS){ bestS=s; bx=cx; by=cy; } } }
    mem.plan={x:bx,y:by,aimX}; }
  const P=mem.plan, dx=P.x-sh.x, dy=P.y-sh.y;
  // let go a little early, as a player does: the ship coasts about 1.2× its speed after the key is released
  const sx=Math.max(3,Math.abs(sh.vx)*1.2), sy=Math.max(3,Math.abs(sh.vy)*1.2);
  if(dx>sx) want.right=1; else if(dx<-sx) want.left=1; if(dy>sy) want.down=1; else if(dy<-sy) want.up=1;
  // fire when lined up
  const tg=st.enemies.find(e=>e.id===mem.tg)||(st.boss&&st.boss.parts.find(p=>p.id===mem.tg)), xs=[sh.x].concat(st.wing&&st.wing.state==='on'?[st.wing.x]:[]);
  if(tg&&tg.y<sh.y&&(o.tol>1||inFlight(st,tg)<(tg.k&&ETYPES[tg.k]?tg.hp:99))){ const ax=leadX(tg,sh), tol=(tg.r||12)*o.tol+(st.power.spread>0?14:0); if(xs.some(x=>Math.abs(x-ax)<tol)) want.fire=1; }
  if(!want.fire&&rnd(R)<o.spray) want.fire=1;
  if(want.fire&&I.fire&&st.cfg.fire==='tap') { out.push(['r','fire']); want.fire=0; }
  return apply(); }
function botPlay(cfg,kind,maxTicks,onTick,botSeed){ const st=newRun(Object.assign({},cfg,{fire:cfg.fire==='on'?'on':'hold'})), o=Object.assign({R:rngFrom((cfg.seed||'')+'|bot'+kind+'|'+(botSeed||0)),salt:(botSeed||0)*7919},BOT_KINDS[kind]), mem={wait:0,plan:null};
  while(st.phase!=='over'&&st.phase!=='done'&&st.tick<maxTicks){ const ins=botThink(st,o,mem); step(st,ins); if(onTick) onTick(st); }
  if(!st.result) finish(st,false); return st; }
