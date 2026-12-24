// ===================== Safe Across levels: Classic setup, the 45 campaign levels, par times and the Daily =====================
const MODS={country:{name:'Country',def:'mixed',opts:[['mixed','Mixed'],['roads','Roads'],['rivers','Rivers'],['rails','Railways']]},
 night:{name:'Night',def:'off',opts:[['off','Off'],['on','On']],mult:{on:1.2}},
 pickups:{name:'Pickups',def:'on',opts:[['on','On'],['off','Off']],mult:{off:1.15}},
 lives:{name:'Lives',def:'3',opts:[['3','3'],['1','1']],mult:{'1':1.5}}};
const MOD_IDS=Object.keys(MODS), defMods=()=>Object.fromEntries(MOD_IDS.map(k=>[k,MODS[k].def]));
const modMult=m=>MOD_IDS.reduce((a,k)=>a*((MODS[k].mult||{})[m[k]]||1),1);
const isPlain=m=>MOD_IDS.every(k=>m[k]===MODS[k].def);

// ---------- par times: for people ----------
// par = the checker's own route (at a person's pace, about 0.4-0.5 s a hop) × PAR_K. The factor was set so par is at least
// 1.25 × the casual test player's median time, and it's never below 2.5. Tune it here (tools/build_levels.js lists both).
const PAR_K=[2.5,2.6,4.6,5]; // Easy, Normal, Hard, Expert; levels in between slide between them
const parK=d=>{ const i=Math.min(2,Math.floor(d)); return PAR_K[i]+(PAR_K[i+1]-PAR_K[i])*(d-i); };
const parOf=cfg=>cfg.quiet||cfg.endless?0:Math.ceil(worldFor(cfg).perfect/60*parK(cfg.d)/5)*5;

// ---------- Classic ----------
function classicCfg(diff,length,mods){ const D=DIFFS[diff], m=Object.assign(defMods(),mods||{}), seed=randSeed(), r=TUNE.littles[D.d], end=length==='endless';
  const c={mode:'classic',diff,length,mods:m,seed,d:D.d,country:m.country,littles:r[0]+rint(rngFrom(seed+'|n'),r[1]-r[0]+1),lives:+m.lives,night:m.night==='on',pickups:m.pickups==='on',mult:(end?1:D.mult)*modMult(m)};
  if(end) Object.assign(c,{endless:true,rows:0,d:0,dawn:2.0,littles:0}); else c.rows=LENGTHS[length].rows; return c; }

// ---------- the Daily: SAD1|YYYY-MM-DD ----------
// d is a finer difficulty than the label: the weekend is Hard, but the gentle end of it, since everyone gets the same one.
const DAILY_DAYS=[{length:'long',d:1.2,diff:'hard',country:'mixed'},{length:'short',d:0,diff:'easy',country:'roads'},{length:'medium',d:.2,diff:'easy',country:'mixed'},{length:'medium',d:.8,diff:'normal',country:'rivers'},
 {length:'medium',d:.9,diff:'normal',country:'mixed'},{length:'medium',d:1,diff:'normal',country:'mixed',night:true},{length:'medium',d:1.5,diff:'hard',country:'rails'}];
const WD=['Sun','Mon','Tue','Wed','Thu','Fri','Sat'], WDN=['Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday'], MON=['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
const weekdayOf=date=>{ const [y,m,d]=date.split('-').map(Number); return new Date(Date.UTC(y,m-1,d)).getUTCDay(); };
const dayNum=date=>{ const [y,m,d]=date.split('-').map(Number); return Math.round(Date.UTC(y,m-1,d)/864e5); };
const dayDate=n=>{ const t=new Date(n*864e5); return t.getUTCFullYear()+'-'+String(t.getUTCMonth()+1).padStart(2,'0')+'-'+String(t.getUTCDate()).padStart(2,'0'); };
function dailyCfg(date){ const D=DAILY_DAYS[weekdayOf(date)], i=DIFFS[D.diff].d;
  return {mode:'daily',date,diff:D.diff,length:D.length,rows:LENGTHS[D.length].rows,d:D.d,country:D.country,night:!!D.night,pickups:true,lives:3,littles:TUNE.littles[i][1],mult:DIFFS[D.diff].mult,seed:'SAD1|'+date}; }

// ---------- campaigns ----------
const CAMPAIGNS=[{id:'village',code:'v',name:'Village',diff:'easy',sub:'Quiet lanes, a stream and the branch line',ci:0},
 {id:'riverside',code:'r',name:'Riverside',diff:'normal',sub:'Busier roads and wide water',ci:1},
 {id:'city',code:'c',name:'City Edge',diff:'hard',sub:'The fast roads round the town',ci:2}];
const STAR_XP=[6,10,15], CAMP_XP=[75,150,225];
const RO={road:5}, RC={road:4,cycle:2}, RI={road:4,river:3}, RV={river:5}, RL={rail:5,road:0.01}, ALLV={road:4,river:2.5,cycle:1.6,rail:1.2}, RP={road:3,river:2.5,pads:2}, ALLR={road:4,river:2.6,pads:1.2,cycle:1.4,rail:1.2}, FA={farm:3,road:3,cycle:1}, ALLC={road:4.4,river:2.4,pads:1,cycle:1.5,rail:1.3,farm:1.2};
// [name, rows, d, lanes in a row, little ones, lane mix, extras, tip]
const RAW=[[
 ['First Steps',8,0,1,1,RO,{float:false},'Tap to hop forward. Swipe left, right or down to hop the other ways. Fetch the little one, then go through the gate.'],
 ['Morning Round',13,0,2,1,RO,{float:false},'Two roads in a row. Look at both before you set off.'],
 ['Garden Wall',17,0,2,1,RO,{},'Grass is always safe. Take your time there and pick your moment.'],
 ['Market Day',20,.1,2,2,RO,{},'All roads. Lorries and tractors are long, but they all keep a steady speed.'],
 ['The Stream',18,.05,2,1,{river:4,road:2},{float:false},'Water is only safe on a raft. Rafts carry you along, so hop off before the edge.'],
 ['Mill Lane',22,.15,2,2,RI,{},'The leaf is a shield for one hit.'],
 ['No Turning Back',20,.1,2,1,RI,{twist:'noback'},'The third star is for never hopping backwards. Look for the little ones before you move on.'],
 ['Stepping Out',20,.2,2,2,RV,{},'All water. You can hop sideways along a raft to line up the next one.'],
 ['Bell Ahead',22,.2,2,1,{cycle:4,road:3},{},'Cycle paths: bikes are small and quick, and ride in little groups. Listen for the bell.'],
 ['Quiet Road',9,0,3,1,RO,{quiet:true,fast:0,min:12,max:20},'Nothing moves until you do. Each hop moves the traffic one step.'],
 ['Long Meadow',28,.25,2,2,ALLV,{norail:1},'A longer walk. The clover stops all the traffic for 3 seconds.'],
 ['Branch Line',20,.2,2,2,RL,{},'Railways are clear until the lights flash. Then you have a second and a half.'],
 ['Milk Run',28,.35,2,2,ALLV,{},'Everything the village has, a little quicker.'],
 ['Lamplight',24,.3,2,2,ALLV,{night:true,twist:'night'},'Night. Headlights show you what\'s coming.'],
 ['Home by Dusk',36,.4,2,2,ALLV,{},'The long way through the village, with every kind of lane so far.']],[
 ['Towpath',22,.5,2,2,RI,{},'Rafts are shorter here, and the current is stronger.'],
 ['Boatyard',25,.55,3,2,RI,{},'Up to three lanes between resting places.'],
 ['Ferry Lane',28,.6,3,2,ALLV,{},'Plan two lanes ahead: where will the next raft be?'],
 ['Ring Road',28,.65,3,2,RC,{},'All roads and cycle paths.'],
 ['Lily Pond',24,.6,3,2,RP,{},'Lily pads don\'t drift, but they sink a moment after you land. Keep moving.'],
 ['Weir Side',30,.7,3,3,RP,{},'A little one may be riding a raft. Hop close to pick it up.'],
 ['Slim Pickings',28,.7,3,2,ALLR,{pickups:false,twist:'nopickups'},'No leaves or clovers on this level.'],
 ['Wide Water',26,.75,3,2,{river:5,pads:1.6},{},'All water, three lanes wide.'],
 ['Junction',28,.75,3,2,{rail:4,road:3},{},'Railways and roads together. Never stop on the line.'],
 ['Quiet Road II',12,1,3,1,RO,{quiet:true,fast:.35,min:16,max:28},'Some traffic now moves two steps for every hop.'],
 ['Regatta',32,.85,3,3,ALLR,{},'Boats, bikes and lily pads.'],
 ['Main Line',28,.85,3,2,{rail:5,road:.4},{},'All railway. Watch the lights, not the rails.'],
 ['Spring Tide',35,.9,3,3,ALLR,{},'Longer and faster.'],
 ['Before Sunrise',30,.7,3,2,ALLR,{dawn:2.6,twist:'dawn'},'Daylight is coming up behind you. You can rest, but you can\'t stay.'],
 ['The Long Bridge',45,1,3,3,ALLR,{},'All the way across the valley.']],[
 ['Outskirts',26,1,3,2,RC,{},'The roads are faster here. Wait for a gap you like.'],
 ['Bypass',28,1.05,3,3,RO,{},'Three quick roads in a row.'],
 ['Canal Street',30,1.1,3,3,RP,{},'Short rafts and a strong current.'],
 ['Rush Hour',30,1.1,4,3,RC,{},'Up to four lanes without a rest.'],
 ['City Farm',28,1.1,4,3,FA,{},'Sheep never hurt you, but they do nudge you along. Mind where they push you.'],
 ['Roadworks',32,1.15,4,3,ALLC,{},'A bit of everything.'],
 ['One Chance',26,1,3,2,ALLC,{lives:1,twist:'onelife'},'One life. No hurry.'],
 ['Floodplain',30,1.2,4,3,{river:5,pads:1.3},{},'All water, four lanes wide.'],
 ['Five Lanes',30,1.2,5,3,ALLC,{},'Up to five lanes before the next bit of grass.'],
 ['Quiet Road III',14,1,4,2,RO,{quiet:true,fast:.5,min:20,max:40},'Two little ones, and quicker traffic. Take all the time you need.'],
 ['Crosstown',36,1.25,4,3,ALLC,{},'Long and quick.'],
 ['Express',30,1.25,4,3,{rail:5,road:.4},{},'All railway, and the trains come often.'],
 ['Evening Peak',38,1.35,4,4,ALLC,{},'Nearly there.'],
 ['City Lights',34,1.2,4,3,ALLC,{night:true,twist:'night'},'Night again, on faster roads.'],
 ['The Way Home',60,1.15,5,4,ALLC,{finale:1},'Over the motorway and the wide river, and home.']]];
const TWIST_NAMES={noback:'Never hop backwards',night:'Night',nopickups:'No pickups',onelife:'One life',dawn:'Dawn is coming'};
const LEVELS=[]; RAW.forEach((C,ci)=>C.forEach((r,i)=>{ const x=r[6]; let types=r[5]; if(x.norail){ types=Object.assign({},types); delete types.rail; } LEVELS.push({id:CAMPAIGNS[ci].code+(i+1),ci,n:i+1,name:r[0],rows:r[1],d:r[2],run:r[3],littles:r[4],types,x,tip:r[7],twist:x.twist||'',quiet:!!x.quiet}); }));
const LEVEL_BY=Object.fromEntries(LEVELS.map(L=>[L.id,L]));
const lastLevelId=ci=>CAMPAIGNS[ci].code+15;
function levelCfg(L,seed){ const x=L.x, D=LEVEL_DATA[L.id]||{}, C=CAMPAIGNS[L.ci], c={mode:'campaign',lid:L.id,diff:C.diff,rows:L.rows,d:L.d,run:L.run,littles:L.littles,types:L.types,seed:seed||D.seed||L.id,lives:x.lives||3,night:!!x.night,pickups:x.pickups!==false,mult:DIFFS[C.diff].mult};
  if(x.float===false) c.float=false; if(x.dawn) c.dawn=x.dawn; if(L.quiet){ c.quiet=true; c.fast=x.fast; c.pickups=false; c.lives=3; } return c; }
const levelPar=L=>(LEVEL_DATA[L.id]||{}).par||0;   // seconds, or hops on a Quiet Road
// what a level is made of, for its card
const LANE_NAMES={road:'Roads',cycle:'Cycle paths',river:'Rivers',pads:'Lily pads',rail:'Railways',farm:'Farm lanes'};
const levelLanes=L=>Object.entries(L.types).filter(([,w])=>w>=1).map(([k])=>LANE_NAMES[k]);
