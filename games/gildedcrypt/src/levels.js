// ===================== Gilded Crypt: campaign levels, par times and the Daily table =====================
const CAMPS=[{id:'crypt',name:'Crypt',diff:'easy'},{id:'mines',name:'Mines',diff:'normal'},{id:'labyrinth',name:'Labyrinth',diff:'hard'}];
const STAR_XP=[6,10,15], CAMP_XP=[75,150,225];
// tw: the twist · nu: something new · x: overrides on the campaign's difficulty (roles, speed and so on)
const TK='tracker', FL='flanker', GU='guardian', SL='sleeper';
const RECIPES=[[
 {size:'s',nu:'start',x:{roles:[TK],spd:68,passes:0,boots:0}},{size:'s',nu:'sleeper',x:{roles:[SL],spd:70,passes:0,boots:0}},{size:'s',x:{roles:[TK,SL],spd:72,passes:0,boots:0}},
 {size:'l',shape:'diamond',x:{passes:0,boots:0}},{size:'m',nu:'passes',x:{boots:0}},{size:'m',x:{boots:0}},{size:'s',tw:'norelics',x:{relics:0,boots:0}},{size:'l',shape:'cross',x:{boots:0}},
 {size:'m',nu:'boots',x:{roles:[TK,TK]}},{silent:0},{size:'m',x:{roles:[TK,SL,SL],spd:77}},{size:'l',shape:'ring',x:{spd:77}},{size:'l',x:{spd:78}},{size:'m',tw:'torch',x:{torch:1}},
 {size:'l',nu:'mino',x:{roles:[TK],mino:1,relics:3}}],[
 {size:'s',x:{roles:[TK,SL]}},{size:'m',x:{roles:[TK,SL],spd:82}},{size:'m',x:{roles:[TK,TK],spd:82}},
 {size:'l',shape:'hourglass',x:{roles:[TK,SL]}},{size:'m',nu:'flanker',x:{roles:[TK,FL],spd:82}},{size:'m',x:{}},{size:'m',tw:'clock',x:{limit:1}},{size:'l',shape:'islands',x:{}},
 {size:'m',nu:'jailer',x:{roles:[TK,FL],jailer:1}},{silent:1},{size:'l',x:{spd:85}},{size:'l',shape:'cross',x:{roles:[TK,FL],spd:85}},{size:'l',x:{roles:[TK,FL,SL],spd:86}},{size:'m',tw:'nopass',x:{passes:0}},
 {size:'l',nu:'mino',x:{roles:[TK,SL],spd:82,mino:1}}],[
 {size:'m',x:{roles:[TK,FL,SL],spd:86}},{size:'m',x:{roles:[TK,FL],spd:88}},{size:'l',x:{roles:[TK,FL,SL],spd:87}},
 {size:'l',shape:'ring',x:{roles:[TK,FL,SL]}},{size:'m',nu:'guardian',x:{roles:[TK,GU,SL],spd:87}},{size:'l',x:{roles:[TK,FL,GU],spd:88}},{size:'m',tw:'onelife',x:{lives:1,roles:[TK,FL],spd:86}},{size:'l',shape:'hourglass',x:{roles:[TK,FL,GU],spd:86}},
 {size:'m',nu:'twotrackers',x:{roles:[TK,TK,FL],spd:88}},{silent:2},{size:'l',x:{spd:88}},{size:'l',shape:'islands',x:{roles:[TK,FL,GU],spd:86}},{size:'l',x:{roles:[TK,FL,GU,SL],spd:89}},{size:'m',tw:'torch',x:{torch:1,roles:[TK,FL,SL]}},
 {size:'l',nu:'mino',x:{roles:[TK,FL,SL],spd:86,mino:1}}]];
// Made by tools/build_levels.js: a seed and a par time (s) for each level, and the Silent Step puzzles.
/*DATA*/const LEVEL_DATA=[{"seed":"crypt1.0","par":65},{"seed":"crypt2.0","par":55},{"seed":"crypt3.0","par":55},{"seed":"crypt4.0","par":65},{"seed":"crypt5.2","par":80},{"seed":"crypt6.7","par":65},{"seed":"crypt7.1","par":55},{"seed":"crypt8.3","par":65},{"seed":"crypt9.1","par":85},{"seed":"","par":0},{"seed":"crypt11.0","par":105},{"seed":"crypt12.7","par":95},{"seed":"crypt13.3","par":115},{"seed":"crypt14.2","par":105},{"seed":"crypt15.3","par":120},{"seed":"mines1.0","par":55},{"seed":"mines2.1","par":110},{"seed":"mines3.9","par":75},{"seed":"mines4.0","par":80},{"seed":"mines5.8","par":90},{"seed":"mines6.6","par":80},{"seed":"mines7.2","par":95},{"seed":"mines8.1","par":85},{"seed":"mines9.5","par":95},{"seed":"","par":0},{"seed":"mines11.12","par":100},{"seed":"mines12.3","par":65},{"seed":"mines13.7","par":115},{"seed":"mines14.3","par":70},{"seed":"mines15.7","par":115},{"seed":"labyrinth1.0","par":80},{"seed":"labyrinth2.1","par":75},{"seed":"labyrinth3.5","par":105},{"seed":"labyrinth4.11","par":90},{"seed":"labyrinth5.9","par":85},{"seed":"labyrinth6.11","par":110},{"seed":"labyrinth7.9","par":70},{"seed":"labyrinth8.7","par":80},{"seed":"labyrinth9.0","par":70},{"seed":"","par":0},{"seed":"labyrinth11.9","par":115},{"seed":"labyrinth12.4","par":80},{"seed":"labyrinth13.2","par":125},{"seed":"labyrinth14.6","par":95},{"seed":"labyrinth15.3","par":100}];
const PUZZLES=[{"seed":"silent0.81","gold":[84,86,106],"mon":[{"r":"stalker","c":42,"d":3}],"sol":[3,3,0,1,0,1,1,2,1,0,2,2,3,3]},{"seed":"silent1.6","gold":[16,38,62],"mon":[{"r":"stalker","c":14,"d":1},{"r":"walker","c":40,"d":2}],"sol":[1,1,2,0,3,0,0,0,3,0,2,1,2,2,2,3]},{"seed":"silent2.0","gold":[14,36,86,108],"mon":[{"r":"stalker","c":20,"d":3},{"r":"walker","c":84,"d":3}],"sol":[1,1,0,2,3,3,3,3,0,0,1,0,1,0,3,3,2,1,2,3,2,2,1,1]}];/*END*/
const LEVELS=RECIPES.flatMap((rs,ci)=>rs.map((r,k)=>Object.assign({id:CAMPS[ci].id+(k+1),ci,n:k+1},r,LEVEL_DATA[ci*15+k]||{seed:'?',par:60})));
const LEVEL_BY=Object.fromEntries(LEVELS.map(L=>[L.id,L]));
const lastLevelId=ci=>CAMPS[ci].id+15;
function silentCfg(Z){ return makeCfg('easy',null,{seed:Z.seed,size:'p',roles:[],relics:0,passes:0,boots:0,crown:0,silent:{gold:Z.gold,mon:Z.mon,best:Z.sol.length,par:Math.ceil(Z.sol.length*1.25),max:Z.sol.length*2+2},mult:1}); }
function levelCfg(L){ if(L.silent!==undefined) return silentCfg(PUZZLES[L.silent]); const c=makeCfg(CAMPS[L.ci].diff,null,Object.assign({seed:L.seed,size:L.size,shape:L.shape||''},L.x)); if(L.x.limit) c.limit=Math.round(L.par*1.35/5)*5; return c; }

// ---------- par times: for an ordinary, unhurried player ----------
// Classic and Daily par = the plain walk round the dungeon × PAR_K. The casual test player's median is about 1.5 × the walk
// (node tests/sim.js), so 1.25 × that is never more than 2 × the walk; these are a little kinder still.
const PAR_K={easy:2.2,normal:2.2,hard:2.3,expert:2.5}, PAR_TORCH=1.15;
const round5=s=>Math.ceil(s/5)*5;
function parFor(cfg){ if(cfg.silent) return 0; const D=dungeonFor(specOf(floorCfg(cfg,1),1)); return round5(D.walk*U/HERO_V/HZ*PAR_K[cfg.diff]*(cfg.torch?PAR_TORCH:1)); }

// ---------- the Daily ----------
const WD=['Sun','Mon','Tue','Wed','Thu','Fri','Sat'], WDN=['Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday'], MON=['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
const weekdayOf=date=>{ const [y,m,d]=date.split('-').map(Number); return new Date(Date.UTC(y,m-1,d)).getUTCDay(); };
const dayNum=date=>{ const [y,m,d]=date.split('-').map(Number); return Math.round(Date.UTC(y,m-1,d)/864e5); };
const DAILY_TABLE=[{size:'l',diff:'hard',jailer:1},{size:'s',diff:'easy'},{size:'m',diff:'easy'},{size:'m',diff:'normal'},{size:'l',diff:'normal',shaped:1},{size:'m',diff:'normal',torch:1},{size:'l',diff:'hard'}];
const DAILY_XP=20;
const dailyShape=date=>SHAPES[Math.floor((dayNum(date)+3)/7)%5];
function dailyCfg(date){ const t=DAILY_TABLE[weekdayOf(date)], x={seed:'GCD1|'+date,size:t.size}; if(t.shaped) x.shape=dailyShape(date); if(t.jailer) x.jailer=1; if(t.torch) x.torch=1; return makeCfg(t.diff,null,x); }
function dailyParts(date){ const t=DAILY_TABLE[weekdayOf(date)], o=[t.shaped?SHAPE_NAMES[dailyShape(date)]:SIZE_NAMES[t.size],DIFFS[t.diff].name]; if(t.torch) o.push('Torchlight'); if(t.jailer) o.push('The Jailer'); return o; }
