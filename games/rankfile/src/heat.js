// ===================== Rank & File tuning: the heat table and every multiplier =====================
// One number, heat (0-100), sets how hard a battalion is: how fast it marches, how much it fires, its size and its units.
// Values are linear between the keys. This is the one file to tune.
// Direction: +1 means a bigger value is harder, -1 means a smaller value is harder (tests check the table never gets easier).
const HEAT_KEYS=[0,25,50,75,100];
const HEAT_TABLE={
 full:     {dir:-1,v:[60,52,43,33,25]},        // ticks between steps with the whole battalion standing (60 ticks = 1 s)
 last:     {dir:-1,v:[8,6,4.4,4,3.4]},         // ticks between steps with one unit left
 fireEvery:{dir:-1,v:[84,64,42,28,19]},       // ticks between enemy shots
 shotCap:  {dir:1, v:[3,4,6,7,8]},             // enemy shots in the air at most (each difficulty has its own ceiling too)
 shotV:    {dir:1, v:[2.8,3.4,4.4,5.5,6.8]},   // enemy shot speed, units per tick
 aim:      {dir:1, v:[.25,.35,.45,.5,.55]},        // chance a shot comes from the file nearest the cannon
 files:    {dir:1, v:[7,8,9,10,11]},
 ranks:    {dir:1, v:[3,4,4,5,6]},
 low:      {dir:1, v:[0,0,1,2,3]},             // shelves lower the battalion starts
 special:  {dir:1, v:[.05,.16,.28,.4,.5]},     // share of the battalion that isn't Tin Soldiers
 bossHp:   {dir:1, v:[.75,.9,1,1.2,1.4]}};
const HEAT_IDS=Object.keys(HEAT_TABLE), HEAT_WHOLE=['shotCap','files','ranks','low'];
function heatAt(h){ h=Math.max(0,Math.min(100,+h||0)); const o={heat:h}; let i=0; while(i<HEAT_KEYS.length-2&&h>HEAT_KEYS[i+1]) i++;
  const f=(h-HEAT_KEYS[i])/(HEAT_KEYS[i+1]-HEAT_KEYS[i]);
  for(const k of HEAT_IDS){ const v=HEAT_TABLE[k].v; o[k]=v[i]+(v[i+1]-v[i])*f; if(HEAT_WHOLE.includes(k)) o[k]=Math.round(o[k]); }
  return o; }
// when each unit starts to appear in seeded battalions, and how often
const TYPE_HEAT={D:8,N:16,H:28,J:40,K:46,W:58,O:66};
const TYPE_W={D:10,N:26,H:22,J:18,K:12,W:8,O:10};
const TYPE_CAP={D:2,N:8,H:10,J:6,K:4,W:2,O:2};

// ---------- the march ----------
const MARCH_CURVE=.8;               // how quickly the step shortens as the battalion shrinks
const DRUM_MULT=1/1.2, SLOW_MULT=1/.75, DOUBLE_MULT=.68;

// ---------- Classic ----------
const DIFFS={
 easy:{id:'easy',name:'Easy',heat0:12,rise:3,mult:1,cap:4},
 normal:{id:'normal',name:'Normal',heat0:34,rise:5,mult:1.5,cap:6},
 hard:{id:'hard',name:'Hard',heat0:56,rise:5,mult:2,cap:8}};
const DIFF_IDS=['easy','normal','hard'];
const PARADE_EVERY=5, BOSS_EVERY=10;
const MODS={
 lives:{name:'Lives',opts:[['3','3',1],['1','1 (Hardcore)',1.5]],def:'3'},
 walls:{name:'Walls',opts:[['4','Four',1],['2','Two',1.15],['0','None',1.4]],def:'4'},
 repair:{name:'Repairs',opts:[['on','On',1],['off','Off',1.1]],def:'on'},
 march:{name:'March',opts:[['normal','Normal',1],['double','Double time',1.3]],def:'normal'},
 special:{name:'Special shells',opts:[['on','On',1],['off','Off',1.1]],def:'on'},
 dark:{name:'Lights out',opts:[['off','Off',1],['on','On',1.3]],def:'off'},
 free:{name:'Free fire',opts:[['off','Off',1],['on','On',.6]],def:'off'}};
const MOD_IDS=Object.keys(MODS);
function defMods(){ const m={}; for(const k of MOD_IDS) m[k]=MODS[k].def; return m; }
function modMult(m){ let x=1; for(const k of MOD_IDS){ const o=MODS[k].opts.find(o=>o[0]===m[k]); if(o) x*=o[2]; } return Math.round(x*1000)/1000; }
const isPlain=m=>MOD_IDS.every(k=>m[k]===MODS[k].def);

// ---------- stars, XP and scoring ----------
const WALL_TARGETS=[.75,.7,.65];     // third star: share of the walls still standing, per campaign
const STREAK_TARGETS=[10,12,14];     // third star on twist levels: hits in a row without a miss
const DAILY_WALLS=.7, DAILY_XP=20;
const STAR_XP=[6,10,15], CAMP_XP=[75,150,225];
const MILESTONE_EVERY=5;
const LIFE_EVERY=20000, LIVES_MAX=5;
// a line pays by how many toys are still standing when it falls (never less than the floor), so lines pay best early
const FILE_PTS=60, RANK_PTS=80, FILE_MIN=300, RANK_MIN=400, PARADE_LINE=800;
// line combo: another line within LINE_COMBO_T ticks pays half as much again, up to x3
const LINE_COMBO_T=240, LINE_COMBO=.5, LINE_COMBO_MAX=3;
const TRAIN_PTS=300, ENGINE_PTS=600, SHOT_PTS=25, PARADE_PTS=3000;
const CLEAR_WALLS=1000;             // a cleared battalion pays this times the share of walls standing
