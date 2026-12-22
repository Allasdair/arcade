// ===================== Starling tuning: the heat table and every multiplier =====================
// One number, heat (0-100), drives the difficulty of a stage: enemy speed, dives, fire, the bullet cap, formation size,
// the enemy mix and boss strength. Values are linear between the keys below. This is the one file to tune.
// Direction: +1 means a bigger value is harder, -1 means a smaller value is harder (tests check the table never gets easier).
const HEAT_KEYS=[0,25,50,75,100];
const HEAT_TABLE={
 espd:         {dir:1, v:[2.4,2.7,3.0,3.5,4.2]},     // flight speed along entry paths (units/tick)
 diveSpd:      {dir:1, v:[2.6,3.0,3.5,4.4,5.6]},     // speed on a dive
 diveEvery:    {dir:-1,v:[170,110,76,52,36]},       // ticks between dive launches
 maxDivers:    {dir:1, v:[1,2,4,5,8]},               // dive groups in the air at once
 fireP:        {dir:1, v:[0.2,0.42,0.62,0.82,1]}, // chance a diver fires at each of its fire points
 formFireEvery:{dir:-1,v:[520,340,220,130,75]},     // ticks between shots from the formation
 bulletCap:    {dir:1, v:[3,5,9,14,22]},              // enemy bullets on screen at most
 shotV:        {dir:1, v:[3.4,4.4,5.5,6.6,7.8]},     // enemy bullet speed
 formSize:     {dir:1, v:[20,26,32,36,40]},          // enemies in a stage's formation
 groupGap:     {dir:-1,v:[150,130,110,92,78]},      // ticks between entry groups
 entryFireP:   {dir:1, v:[0,0.08,0.18,0.32,0.45]},   // chance an entering enemy fires once
 dartLow:      {dir:1, v:[0,0.08,0.16,0.24,0.3]},    // share of Darts in the bottom rows
 bossHp:       {dir:1, v:[0.7,0.85,1,1.15,1.3]},     // boss part health multiplier
 bossRate:     {dir:-1,v:[1.25,1.08,0.95,0.84,0.75]},// boss attack interval multiplier
 hangarCap:    {dir:1, v:[3,4,5,6,6]},               // units a boss keeps in the air at most
 bossParts:    {dir:1, v:[2,2,3,3,4]},
 burst:        {dir:1, v:[1,1.2,1.9,2.8,4]}};             // shots per diver fire point (rounded down, plus a chance)              // parts per phase for seeded bosses
const HEAT_IDS=Object.keys(HEAT_TABLE);
function heatAt(h){ h=Math.max(0,Math.min(100,+h||0)); const o={heat:h}; let i=0; while(i<HEAT_KEYS.length-2&&h>HEAT_KEYS[i+1]) i++;
  const f=(h-HEAT_KEYS[i])/(HEAT_KEYS[i+1]-HEAT_KEYS[i]);
  for(const k of HEAT_IDS){ const v=HEAT_TABLE[k].v; o[k]=v[i]+(v[i+1]-v[i])*f; }
  o.maxDivers=Math.round(o.maxDivers); o.bulletCap=Math.round(o.bulletCap); o.formSize=Math.round(o.formSize); o.hangarCap=Math.round(o.hangarCap); o.bossParts=Math.round(o.bossParts);
  return o; }
// enemy types brought in by heat in Classic and seeded stages (the campaign lists its own)
const TYPE_HEAT={krill:0,dart:0,nautilus:0,jelly:30,spout:40,shellback:58,siren:66};
const MID_W={dart:30,jelly:24,spout:22,shellback:20,siren:14,tumbler:16,hooper:14,stormcell:12,sapper:14,eclipser:14,smogger:12}; // weights for the middle rows

// ---------- the stage clock ----------
const SOFT_T=2700;      // 45 s after the formation fills: the rest dive more often
const STAGE_BREAK=150;  // ticks between stages
// ---------- third stars: accuracy targets per campaign (volleys that hit ÷ volleys fired) ----------
const ACC_TARGETS=[0.60,0.65,0.70];
const accTargetFor=heat=>heat<35?ACC_TARGETS[0]:heat<65?ACC_TARGETS[1]:ACC_TARGETS[2];

// ---------- Classic: difficulty and modifiers ----------
const DIFFS={
 easy:{id:'easy',name:'Easy',heat0:16,rise:6,mult:1},
 normal:{id:'normal',name:'Normal',heat0:36,rise:8.5,mult:1.5},
 hard:{id:'hard',name:'Hard',heat0:52,rise:10,mult:2}};
// past heat 100 Classic keeps getting harder: a surge (0-1) that speeds up dives and shots
const SURGE_PER=1/120, SURGE_MAX=1;
function surgeHeat(H,surge){ if(surge<=0) return H; const k=Math.min(SURGE_MAX,surge);
  H.shotV*=1+0.45*k; H.diveSpd*=1+0.4*k; H.espd*=1+0.25*k; H.diveEvery*=1-0.45*k; H.formFireEvery*=1-0.45*k; H.burst+=2.5*k; H.bulletCap=Math.round(H.bulletCap*(1+0.6*k)); H.maxDivers+=Math.round(3*k); H.surge=k; return H; }
const DIFF_IDS=['easy','normal','hard'];
const MODS={
 lives:{name:'Lives',opts:[['3','3',1],['1','1 (Hardcore)',1.5]],def:'3'},
 pups:{name:'Power-ups',opts:[['on','On',1],['off','Off',1.2]],def:'on'},
 speed:{name:'Enemy speed',opts:[['normal','Normal',1],['fast','Fast',1.25]],def:'normal'},
 storm:{name:'Bullet storm',opts:[['off','Off',1],['on','On',1.3]],def:'off'},
 glass:{name:'Glass cannon',opts:[['off','Off',1],['on','On',2]],def:'off'},
 roll:{name:'Roll',opts:[['on','On',1],['off','Off',1.15]],def:'on'},
 wing:{name:'Wingman start',opts:[['off','Off',1],['on','On',0.85]],def:'off'},
 swarm:{name:'Swarm',opts:[['off','Off',1],['on','On',1.25]],def:'off'}};
const MOD_IDS=Object.keys(MODS);
function defMods(){ const m={}; for(const k of MOD_IDS) m[k]=MODS[k].def; return m; }
function modMult(m){ let x=1; for(const k of MOD_IDS){ const o=MODS[k].opts.find(o=>o[0]===m[k]); if(o) x*=o[2]; } return Math.round(x*1000)/1000; }
const isPlain=m=>MOD_IDS.every(k=>m[k]===MODS[k].def);
// what each modifier does to a run's config
const SPEED_FAST=1.22, STORM_FIRE=1.5, SWARM_SIZE=8, SWARM_DIVERS=1;

// ---------- the Daily: heat by weekday (index = getDay(): 0 Sunday … 6 Saturday) ----------
const DAILY_DAYS=[
 {type:'boss',heat:62,mods:[2,3]},      // Sunday
 {type:'eliminate',heat:14,mods:[0,0]}, // Monday
 {type:'survive',heat:16,mods:[0,0]},   // Tuesday
 {type:'eliminate',heat:36,mods:[1,1]}, // Wednesday
 {type:'survive',heat:36,mods:[1,1]},   // Thursday
 {type:'boss',heat:40,mods:[0,0]},      // Friday
 {type:'either',heat:58,mods:[2,2]}];   // Saturday
const DAILY_XP=20;
// ---------- XP ----------
// per campaign (Pluto first): XP for each new star, and for finishing the campaign
const STAR_XP=[4,8,9,10,11,12,13,14,15,16], CAMP_XP=[50,150,165,180,195,210,225,240,255,300];
// Classic: milestones every 5 stages pay 25 XP, rising by 5, max 50 each and 200 a run
const MILESTONE_EVERY=5;
// ---------- scoring ----------
const COMBO_T=60, LIFE_EVERY=30000, LIVES_MAX=5;
const GAUNTLET_GROUP=1000, GAUNTLET_PERFECT=10000, RESCUE_BONUS=1000;
const CLEAR_ACC=1000, CLEAR_NOHIT=500; // a cleared stage pays accuracy × CLEAR_ACC, plus CLEAR_NOHIT if you weren't hit (× the score multiplier)
