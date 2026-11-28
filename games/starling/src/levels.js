// ===================== Starling campaigns, Classic and the Daily Mission =====================
// Three campaigns follow Neptune's moons outward. Each has 15 levels; each level is a recipe with a fixed seed: its heat,
// its stages (normal, Gauntlet or boss), enemy mix, power-ups, twist and accuracy target. The mix follows the kickoff:
// 1-2 basics, 3 Gauntlet, 4 three stages, 5 Boss I, 6 a new enemy type, 7 twist, 8 Gauntlet, 9 mixed, 10 Boss II,
// 11 the second new type, 12 four stages with rising heat, 13 twist, 14 the hardest regular level, 15 the finale.
const fmtTime=s=>{ s=Math.max(0,Math.floor(s)); return Math.floor(s/60)+':'+String(s%60).padStart(2,'0'); };
const fmtNum=n=>String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g,',');
const CAMPAIGNS=[
 {id:'rings',name:'The Rings',sub:'The inner moons, among Neptune\'s ring arcs',heat:[10,50],dens:[1.35,2],bosses:['naiad','thalassa','despina'],base:['krill','dart'],add:['nautilus','dart'],intro:['Nautilus','Dart squadrons']},
 {id:'deep',name:'The Deep',sub:'The larger moons, inside Neptune\'s storms',heat:[42,72],dens:[1.2,2],bosses:['galatea','proteus','triton'],base:['krill','dart','nautilus'],add:['jelly','spout'],intro:['Jelly','Spout']},
 {id:'far',name:'The Far Reaches',sub:'The distant, irregular outer moons',heat:[60,95],bosses:['nereid','halimede','neso'],base:['krill','dart','nautilus','jelly','spout'],add:['shellback','siren'],intro:['Shellback','Siren']}];
const LEVEL_NAMES={
 rings:['First Light','Ring Dust','Arc Run','Shepherd Moons','Naiad','Spiral Shells','Standing Ground','Through the Arcs','Ringfall','Thalassa','Needle Swarm','Inner Orbit','Bare Hands','Ring Breaker','Despina'],
 deep:['Undertow','Pressure','Current Run','Storm Wall','Galatea','Bloom','Squall','Rip Current','Dark Water','Proteus','Geyser Field','Supersonic','Lights Out','The Great Dark Spot','Triton'],
 far:['Outbound','Long Orbit','Drift Lanes','Cold Light','Nereid','Hardshell','Last Chance','Far Gauntlet','Retrograde','Halimede','Siren Song','Edge of the System','Night Side','The Long Dark','Neso']};
const TWIST_NAMES={noroll:'No roll',onelife:'One life',nopups:'No power-ups',storm:'Bullet storm',dark:'Darkness'};
const TWISTS=[{7:'noroll',13:'nopups'},{7:'storm',13:'dark'},{7:'onelife',13:'dark'}];
const TYPE_NAMES={krill:'Krill',dart:'Dart',nautilus:'Nautilus',jelly:'Jelly',spout:'Spout',shellback:'Shellback',siren:'Siren',mini:'Krill'};
const PUP_NAMES={spread:'Spread',rapid:'Rapid',lance:'Lance',shield:'Shield',bomb:'Bomb',wing:'Wingman'};
// per-level accuracy targets for the third star: the casual bot's median accuracy (aimed auto-fire, 8 runs a level,
// tests/sim.js levels, 2026-11-28 balance pass) rounded down to 5% and capped at 90%, so the bot reaches it in a bit over half
// its runs. ACC_TARGETS (in heat.js) is the fallback for a level with no measured value.
const ACC_LEVEL={r1:0.65,r2:0.85,r3:0.9,r4:0.9,r5:0.65,r6:0.9,r7:0.9,r8:0.9,r9:0.75,r10:0.9,r11:0.85,r12:0.8,r13:0.8,r14:0.75,r15:0.85,d1:0.9,d2:0.8,d3:0.85,d4:0.75,d5:0.85,d6:0.9,d7:0.85,d8:0.75,d9:0.85,d10:0.9,d11:0.85,d12:0.85,d13:0.85,d14:0.85,d15:0.9,f1:0.85,f2:0.9,f3:0.8,f4:0.85,f5:0.85,f6:0.8,f7:0.8,f8:0.8,f9:0.8,f10:0.75,f11:0.85,f12:0.85,f13:0.85,f14:0.85,f15:0.8};

function recipe(ci,n){ const C=CAMPAIGNS[ci], id=C.id[0]+n, h0=C.heat[0], h1=C.heat[1], heat=Math.round(h0+(h1-h0)*(n-1)/14);
  let types=C.base.slice(); if(ci===0&&n===1) types=['krill'];
  if(n>=6&&!types.includes(C.add[0])) types.push(C.add[0]); if(n>=11&&!types.includes(C.add[1])) types.push(C.add[1]);
  const N=(h,o)=>Object.assign({t:'n',heat:h,types},o||{}), G=h=>({t:'g',heat:h,types}), B=b=>({t:'b',heat,boss:b});
  const intro=(k)=>({1:k,2:k});
  let stages;
  switch(n){
    case 1: stages=[N(heat)]; break;
    case 2: stages=[N(heat),N(heat+2)]; break;
    case 3: stages=[G(heat)]; break;
    case 4: stages=[N(heat),N(heat+2),N(heat+4)]; break;
    case 5: stages=[B(C.bosses[0])]; break;
    case 6: stages=[N(heat,{only:ci===0?{0:'nautilus'}:intro(C.add[0])}),N(heat+2)]; break;
    case 7: stages=[N(heat),N(heat+2)]; break;
    case 8: stages=[N(heat),G(heat+2)]; break;
    case 9: stages=[N(heat),N(heat+2),N(heat+4)]; break;
    case 10: stages=[B(C.bosses[1])]; break;
    case 11: stages=[N(heat,{only:intro(C.add[1])}),N(heat+2)]; break;
    case 12: stages=[N(heat),N(heat+3),N(heat+6),N(heat+9)]; break;
    case 13: stages=[N(heat),N(heat+2),N(heat+4)]; break;
    case 14: stages=[N(heat+2,{swarm:1}),N(heat+4,{swarm:1}),N(heat+6,{swarm:1}),N(heat+8,{swarm:1})]; break; // the hardest: four swarm stages
    case 15: stages=[B(C.bosses[2])]; break; }
  // power-ups: The Rings brings them in over its levels; later campaigns have them all
  let pk=['spread','rapid','shield']; if(ci>0||n>=8) pk.push('lance'); if(ci>0||n>=10) pk.push('bomb'); if(ci>0||n>=12) pk.push('wing');
  const twist=TWISTS[ci][n]||null;
  if(twist==='onelife'){ stages=[N(heat-6)]; } // one life: a single, slightly cooler stage (tests/sim.js: 2 stages cleared too rarely)
  return {id,ci,n,camp:C.id,name:LEVEL_NAMES[C.id][n-1],heat,stages,pupKinds:pk,twist,boss:n%5===0?C.bosses[n/5-1]:null,
    seed:`STC1|${id}`,dens:C.dens||null,acc:ACC_LEVEL[id]||ACC_TARGETS[ci],intro:n===6?C.intro[0]:n===11?C.intro[1]:null}; }
const LEVELS=[]; for(let ci=0;ci<3;ci++) for(let n=1;n<=15;n++) LEVELS.push(recipe(ci,n));
const LEVEL_BY={}; for(const L of LEVELS) LEVEL_BY[L.id]=L;
function levelCfg(L,extra){ const tw=L.twist;
  return Object.assign({mode:'campaign',lid:L.id,stages:L.stages,lives:tw==='onelife'?1:3,pups:tw!=='nopups',pupKinds:L.pupKinds,roll:tw!=='noroll',
    storm:tw==='storm',dark:tw==='dark',speed:1,mult:1,seed:L.seed,dens:L.dens},extra||{}); }
function levelLabel(L){ const s=L.stages, g=s.filter(x=>x.t==='g').length, n=s.filter(x=>x.t==='n').length;
  if(L.boss) return 'Boss';
  const p=[]; if(n) p.push(n===1?'1 stage':`${n} stages`); if(g) p.push('Gauntlet'); if(L.twist) p.push(TWIST_NAMES[L.twist]); if(L.intro) p.push('New: '+L.intro); return p.join(' · '); }
function levelTip(L){ if(L.boss) return BOSS_TIPS[L.boss];
  if(L.twist) return TWIST_TIPS[L.twist];
  if(L.intro) return INTRO_TIPS[L.intro]||'';
  if(L.stages.some(s=>s.t==='g')&&L.stages.length===1) return 'A Gauntlet: waves fly through without firing. Shoot as many as you can; you can\'t lose a life here.';
  return L.n===1&&L.ci===0?'Enemies swoop in, take their places in the formation, then peel off to dive at you. Clear every enemy to clear the stage.':'Clear every stage to clear the level.'; }
const BOSS_TIPS={naiad:'Small and quick. Take out its two turrets and its hangar, then its core.',thalassa:'Two halves that weave around each other. Break one half and the other gets angry.',
 despina:'Ring plates orbit it. Shoot through the gaps. Its shield generators must fall before the core.',galatea:'Four arc shields circle it. Each arc you break changes how it attacks.',
 proteus:'It changes shape each phase: turrets, then hangars, then it charges down to the flight line.',triton:'Geysers erupt across the field (they glow first) and its conch blast pushes you away.',
 nereid:'It swoops in and out of view, and releases Sirens that go for your Wingman.',halimede:'It shatters into three fragments. Destroy them quickly, or they rejoin and heal.',
 neso:'The last moon. Four phases that bring back every trick, and a dark storm that bends its shots.'};
const TWIST_TIPS={noroll:'No roll on this level: dodge by moving.',onelife:'One life. Any hit ends the level.',nopups:'No power-ups drop on this level.',storm:'Bullet storm: enemies fire half as often again.',
 dark:'Darkness: only a circle around your ship and enemy muzzle flashes are lit.'};
const INTRO_TIPS={Nautilus:'The Nautilus leads the formation, dives with two Krill as escort and always drops a power-up. Shoot the escorts first for more points.',
 'Dart squadrons':'Darts fly in squadrons now. They dive fast and straight at where you are.',
 Jelly:'Jellies split into two small, fast Krill when destroyed.',Spout:'Spouts drop slow ice bombs that burst into a small spread.',
 Shellback:'Shellbacks have a shell on their front. Hit them from the side, or while they turn during a dive.',
 Siren:'Sirens try to steal your Wingman with their tendrils. Destroy the Siren to set it free.'};

// ---------- Classic ----------
function classicCfg(diff,mods,extra){ const D=DIFFS[diff], m=Object.assign(defMods(),mods||{});
  return Object.assign({mode:'classic',diff,heat0:D.heat0,rise:D.rise,lives:+m.lives,pups:m.pups==='on',speed:m.speed==='fast'?SPEED_FAST:1,storm:m.storm==='on',
    glass:m.glass==='on',roll:m.roll==='on',wingStart:m.wing==='on',swarm:m.swarm==='on',dark:false,mult:D.mult*modMult(m),mods:m,seed:randSeed()},extra||{}); }

// ---------- the Daily Mission: STD1|YYYY-MM-DD picks the mission, its targets, the stage seeds and 1-3 modifiers ----------
const DAILY_MODS={fast:'Enemy speed: Fast',storm:'Bullet storm',swarm:'Swarm',noroll:'No roll',dark:'Darkness',nopups:'No power-ups',wing:'Wingman start'};
// curated combinations only (the bots check them, tests/sim.js daily)
const DAILY_COMBOS={1:[['fast'],['storm'],['swarm'],['noroll'],['dark'],['nopups'],['wing']],
 2:[['fast','storm'],['swarm','noroll'],['storm','nopups'],['fast','swarm'],['dark','wing'],['noroll','storm'],['swarm','dark']],
 3:[['fast','storm','noroll'],['swarm','dark','wing'],['storm','nopups','swarm'],['fast','swarm','dark']]};
// days the casual bot couldn't complete get the next combination (tests/sim.js daily 120, from 2026-11-28; 0 left failing)
const DAILY_REROLL={'2026-12-12':1,'2027-02-14':1};
const WD=['Sun','Mon','Tue','Wed','Thu','Fri','Sat'], WDN=['Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday'], MON=['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
const weekdayOf=date=>{ const [y,m,d]=date.split('-').map(Number); return new Date(Date.UTC(y,m-1,d)).getUTCDay(); };
const dayNum=date=>{ const [y,m,d]=date.split('-').map(Number); return Math.round(Date.UTC(y,m-1,d)/864e5); };
const dayDate=n=>{ const t=new Date(n*864e5); return t.getUTCFullYear()+'-'+String(t.getUTCMonth()+1).padStart(2,'0')+'-'+String(t.getUTCDate()).padStart(2,'0'); };
function dailyMission(date,reroll){ const wd=weekdayOf(date), D=DAILY_DAYS[wd], R=rngFrom('STD1|'+date), seed='STD1|'+date;
  let type=D.type; if(type==='either') type=rnd(R)<0.5?'eliminate':'survive';
  const lo=D.mods[0], hi=D.mods[1], nm=lo+rint(R,hi-lo+1), base=rint(R,97);
  const k=reroll===undefined?(DAILY_REROLL[date]||0):reroll;
  const mods=nm?DAILY_COMBOS[nm][(base+k)%DAILY_COMBOS[nm].length].slice():[];
  const heat=D.heat, m={type,heat,mods,seed,wd};
  if(type==='survive') m.secs=[120,150,180,210,240][Math.min(4,Math.floor(heat/20)+rint(R,2))];
  if(type==='eliminate') m.n=Math.round((60+heat*1.1+rint(R,3)*10)/10)*10;
  if(type==='boss'){ const def=assembleBoss(seed+'|boss',heat); m.bossName=def.name; m.par=def.par; }
  return m; }
function dailyCfg(date,extra,reroll){ const m=dailyMission(date,reroll), has=k=>m.mods.includes(k);
  return Object.assign({mode:'daily',date,heat0:m.heat,mission:m,lives:3,pups:!has('nopups'),speed:has('fast')?SPEED_FAST:1,storm:has('storm'),swarm:has('swarm'),
    roll:!has('noroll'),dark:has('dark'),wingStart:has('wing'),mult:1,seed:m.seed},extra||{}); }
function missionLabel(m){ return m.type==='survive'?`Survive ${fmtTime(m.secs)}`:m.type==='eliminate'?`Eliminate ${m.n}`:`Boss "${m.bossName}"`; }
const dailyAcc=m=>accTargetFor(m.heat);
