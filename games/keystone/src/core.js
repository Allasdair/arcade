// ===================== Keystone core =====================
// Save, XP and levels, campaign stars and unlocks, Classic records and milestones, the Daily Wall, achievements, cosmetics,
// backup and the Arcade contract. No DOM: storage is passed in as {get(key), set(key,value)} so Node tests can run it.
const VERSION='0.1.0', GAME_ID='keystone', KEY='keystone.v1', SUMKEY='arcade.summary.keystone', ARCADE_KEY='arcade.v1';
const MAXL=10, LV=[0,50,150,300,525,825,1225,1725,2375,3175]; // the Arcade's shared steps: 50,100,150,225,300,400,500,650,800
const levelOf=xp=>{ let l=1; while(l<MAXL&&xp>=LV[l]) l++; return l; };
const SHARED=['appearance','motion','sfx','music','haptics','fullscreen','cb','lefty','lang'];
const MILESTONE_EVERY=5, DAILY_XP=20;

function defSave(reduced){ return {v:1,xp:0,ach:{},camp:{},campTab:0,
  setup:{diff:'normal',mods:defMods()},
  rec:{classic:{},runs:0},
  daily:{date:'',scored:false,cleared:false,stars:0,score:0,ticks:0,falls:0,run:null,practice:null},
  dhist:{},dstreak:{cur:0,best:0,last:''},dweek:[0,0,0,0,0,0,0],dclears:0,d3:0,
  ctl:{layout:'slider',sens:'normal',size:'normal'},
  look:{paddle:'plank',ball:'steel',brick:'sandstone',sky:'morning',trail:'plain',fx:'none',track:'quarry'},
  access:{contrast:false,bigBall:false},
  sfx:true,music:true,haptics:true,motion:!reduced,appearance:'system',fullscreen:false,cb:false,lefty:false,lang:'auto',name:'',
  stats:{games:0,bricks:0,keys:0,collapses:0,chains:0,maxFall:0,ticks:0,walls:0,strikeBest:0,bosses:0,lost:0},run:null,seenVer:'',bk:{last:0},howto:false}; }
// Old saves missing new fields are filled in from defSave() (one level deep for nested groups)
const NESTED=['setup','rec','daily','dstreak','ctl','look','access','stats','bk'];
function loadSave(raw,reduced){ const d=defSave(reduced); let s=null; try{ s=raw?JSON.parse(raw):null; }catch(e){ s=null; }
  if(!s||typeof s!=='object') return d;
  for(const k in d){ if(s[k]===undefined) continue;
    if(NESTED.includes(k)&&d[k]&&typeof d[k]==='object'&&s[k]&&typeof s[k]==='object'&&!Array.isArray(s[k])) d[k]=Object.assign(d[k],s[k]);
    else d[k]=s[k]; }
  d.setup.mods=Object.assign(defMods(),d.setup.mods||{}); if(!DIFFS[d.setup.diff]) d.setup.diff='normal';
  if(!Array.isArray(d.dweek)||d.dweek.length!==7) d.dweek=[0,0,0,0,0,0,0];
  if(d.run&&d.run.mode==='campaign'&&!LEVEL_BY[d.run.lid]) d.run=null;
  return d; }

// ---------- cosmetics (high contrast and Larger ball are settings and never locked) ----------
const COS={
 paddle:[{id:'plank',name:'Plank'},{id:'trowel',name:'Trowel',lvl:2},{id:'brass',name:'Brass',lvl:5},{id:'crystal',name:'Crystal',req:'domino'},{id:'neon',name:'Neon',lvl:9},{id:'pixel',name:'Pixel',req:'s10'}],
 ball:[{id:'steel',name:'Steel'},{id:'marble',name:'Marble',lvl:3},{id:'ember',name:'Ember',lvl:6},{id:'orb',name:'Orb',req:'juggler'},{id:'pixel',name:'Pixel',lvl:8}],
 brick:[{id:'sandstone',name:'Sandstone'},{id:'slate',name:'Slate',lvl:2},{id:'terracotta',name:'Terracotta',lvl:4},{id:'ice',name:'Ice',lvl:7},{id:'stained',name:'Stained Glass',req:'b_rose'},{id:'blueprint',name:'Blueprint',lvl:10}],
 sky:[{id:'morning',name:'Morning'},{id:'dusk',name:'Dusk',lvl:3},{id:'night',name:'Night',lvl:6},{id:'storm',name:'Storm',req:'b_keep'},{id:'paper',name:'Paper',lvl:8}],
 trail:[{id:'plain',name:'Plain'},{id:'dust',name:'Dust',lvl:4},{id:'sparks',name:'Sparks',lvl:7},{id:'comet',name:'Comet',req:'beat'}],
 fx:[{id:'none',name:'None'},{id:'fireworks',name:'Fireworks',lvl:5},{id:'doves',name:'Doves',req:'c_abbey'}],
 track:[{id:'quarry',name:'Quarry'},{id:'cathedral',name:'Cathedral',lvl:9},{id:'daylight',name:'Daylight'}]};
const COS_KINDS=[['paddle','Paddle'],['ball','Ball'],['brick','Masonry'],['sky','Sky'],['trail','Trail'],['fx','Win effect'],['track','Soundtrack']];
const owned=(S,it)=>(!it.lvl||levelOf(S.xp)>=it.lvl)&&(!it.req||!!S.ach[it.req]);
const findCos=(kind,id)=>COS[kind].find(c=>c.id===id)||COS[kind][0];
function rewardsAt(level){ const o=[]; for(const [k,n] of COS_KINDS) for(const it of COS[k]) if(it.lvl===level) o.push([it.name,n.toLowerCase()]); return o; }

// ---------- XP ----------
function addXP(S,n){ const before=levelOf(S.xp); S.xp+=Math.max(0,Math.round(n)); const after=levelOf(S.xp), rewards=[];
  for(let l=before+1;l<=after;l++) rewards.push(...rewardsAt(l)); return {xp:Math.round(n),before,after,rewards}; }
const xpNext=S=>{ const l=levelOf(S.xp); return l>=MAXL?null:LV[l]; };

// ---------- campaign: stars build up across attempts; clearing is required for any star ----------
const campOf=(S,id)=>S.camp[id]||{s:[0,0,0],best:0,time:0,tries:0};
const campStars=(S,id)=>campOf(S,id).s.reduce((a,b)=>a+b,0);
const totalStars=S=>LEVELS.reduce((a,L)=>a+campStars(S,L.id),0);
const lastLevelId=ci=>CAMPAIGNS[ci].code+'15';
const campDone=(S,ci)=>!!campOf(S,lastLevelId(ci)).s[0];
const campUnlocked=(S,ci)=>ci===0||campDone(S,ci-1);
function unlocked(S,id){ const L=LEVEL_BY[id]; if(!campUnlocked(S,L.ci)) return false; return L.n===1||!!campOf(S,CAMPAIGNS[L.ci].code+(L.n-1)).s[0]; }
function starsEarned(L,res){ return [res.ok?1:0,res.ok&&res.lost===0?1:0,res.ok&&(noPupStar(L)?res.pups===0:res.ticks<=parOf(L)*HZ)?1:0]; }
function campaignResult(S,L,res){ const earned=starsEarned(L,res), c=campOf(S,L.id), fresh=[]; let xp=0;
  const doneBefore=campDone(S,L.ci); c.tries=(c.tries||0)+1;
  earned.forEach((e,i)=>{ if(e&&!c.s[i]){ c.s[i]=1; fresh.push(i); xp+=STAR_XP[L.ci]; } });
  if(res.ok){ c.best=Math.max(c.best||0,res.score); c.time=c.time?Math.min(c.time,res.ticks):res.ticks; } S.camp[L.id]=c;
  const finished=!doneBefore&&campDone(S,L.ci); if(finished) xp+=CAMP_XP[L.ci];
  return {earned,fresh,stars:campStars(S,L.id),xp,finished}; }
function nextLevel(S){ for(const L of LEVELS) if(unlocked(S,L.id)&&!campOf(S,L.id).s[0]) return L; for(const L of LEVELS) if(unlocked(S,L.id)&&campStars(S,L.id)<3) return L; return null; }

// ---------- Classic: records per difficulty (a separate best for modified runs), milestones every 5 walls ----------
const milestoneXP=k=>Math.min(50,25+5*(k-1));
const milestoneAt=wall=>wall>0&&wall%MILESTONE_EVERY===0?milestoneXP(wall/MILESTONE_EVERY):0;
const CLASSIC_XP_CAP=200;
const recOf=(S,diff)=>S.rec.classic[diff]||(S.rec.classic[diff]={best:0,wall:0,bestMod:0,wallMod:0,runs:0});
function classicResult(S,cfg,res){ const r=recOf(S,cfg.diff), plain=isPlain(cfg.mods||defMods()), b=plain?'best':'bestMod', w=plain?'wall':'wallMod'; r.runs++; S.rec.runs++;
  const newBest=res.score>r[b], newWall=res.wall>r[w]; if(newBest) r[b]=res.score; if(newWall) r[w]=res.wall; return {newBest,newWall,plain}; }
const bestWall=S=>Math.max(0,...DIFF_IDS.map(d=>{ const r=S.rec.classic[d]; return r?Math.max(r.wall,r.wallMod):0; }));

// ---------- the Daily Wall: one scored attempt, saved and resumable; then unlimited practice ----------
function dailyFor(S,date){ if(S.daily.date!==date) S.daily={date,scored:false,cleared:false,stars:0,score:0,ticks:0,falls:0,run:null,practice:null}; return S.daily; }
const dailyStars=(m,res)=>[res.ok?1:0,res.ok&&res.lost===0?1:0,res.ok&&res.ticks<=m.par*HZ?1:0];
function dailyResult(S,date,res,today){ const d=dailyFor(S,date); if(d.scored) return null; const m=dailyWall(date);
  const st=dailyStars(m,res), stars=st.reduce((a,b)=>a+b,0);
  Object.assign(d,{scored:true,cleared:res.ok,stars,sv:st,score:res.score,ticks:res.ticks,falls:res.stats.collapses,run:null});
  S.dhist[date]={ok:res.ok,stars,score:res.score,ticks:res.ticks}; const keys=Object.keys(S.dhist).sort(); while(keys.length>7) delete S.dhist[keys.shift()];
  let xp=0;
  if(res.ok){ S.dclears=(S.dclears||0)+1; xp=DAILY_XP*(date===today?2:1); if(stars===3){ S.d3=(S.d3||0)+1; S.dweek[weekdayOf(date)]=1; }
    const n=dayNum(date), last=S.dstreak.last?dayNum(S.dstreak.last):-99;
    if(n>last){ S.dstreak.cur=n===last+1?S.dstreak.cur+1:1; S.dstreak.last=date; S.dstreak.best=Math.max(S.dstreak.best,S.dstreak.cur); } }
  return {stars:st,xp,ok:res.ok}; }
function streakNow(S,today){ const last=S.dstreak.last?dayNum(S.dstreak.last):-99; if(dayNum(today)-last>1) S.dstreak.cur=0; return S.dstreak.cur; }
// e.g. Keystone Daily · Tue 22 Dec · 1:48 · 3 collapses · ★★☆
function shareLine(date,d){ const [,mo,dd]=date.split('-').map(Number), n=d.stars;
  return `Keystone Daily · ${WD[weekdayOf(date)]} ${dd} ${MON[mo-1]} · ${d.cleared?fmtTime(d.ticks/HZ):'not cleared'} · ${d.falls} collapse${d.falls===1?'':'s'} · ${'★'.repeat(n)}${'☆'.repeat(3-n)}`; }

// ---------- achievements ----------
const ACH=[
 {id:'first',g:'Keystones',name:'First Fall',desc:'Break a keystone'},{id:'domino',g:'Keystones',name:'Domino',desc:'Break one keystone with another\'s collapse'},
 {id:'avalanche',g:'Keystones',name:'Avalanche',desc:'Bring down 25 bricks in one collapse'},{id:'mason',g:'Keystones',name:'Master Mason',desc:'Break 500 keystones',n:500},
 {id:'beat',g:'Skill',name:'On the Beat',desc:'Land 10 Strikes in a row'},{id:'juggler',g:'Skill',name:'Juggler',desc:'Keep 6 balls in play at once'},{id:'rally',g:'Skill',name:'Long Rally',desc:'Reach a ×3 combo'},
 {id:'safe',g:'Skill',name:'Safe Hands',desc:'Clear 5 Classic walls in a row without losing a ball'},{id:'bare',g:'Skill',name:'Bare Hands',desc:'Clear a wall on Hard with no power-ups'},{id:'bolt',g:'Skill',name:'Bolt from Below',desc:'Break a keystone with the Cannon'},
 {id:'b_gatehouse',g:'Bosses',name:'Gatecrasher',desc:'Beat The Gatehouse',boss:'gatehouse'},{id:'b_rose',g:'Bosses',name:'Shattered Light',desc:'Beat The Rose Window',boss:'rose'},{id:'b_keep',g:'Bosses',name:'Not for Keeps',desc:'Beat The Keep',boss:'keep'},
 {id:'untouched',g:'Bosses',name:'Untouched',desc:'Beat a boss without losing a ball'},
 ...CAMPAIGNS.map((C,i)=>({id:'c_'+C.id,g:'Campaign',name:['Village Mason','Cloister Mason','Siege Master'][i],desc:`Finish ${C.name}`})),
 ...CAMPAIGNS.map((C,i)=>({id:'a_'+C.id,g:'Campaign',name:['Pride of the Village','Light of the Abbey','Lord of the Citadel'][i],desc:`3 stars on every level of ${C.name}`})),
 {id:'s10',g:'Classic',name:'Ten Walls Down',desc:'Reach wall 10 in Classic'},{id:'s20',g:'Classic',name:'Wrecking Crew',desc:'Reach wall 20 in Classic'},{id:'s40',g:'Classic',name:'Nothing Left Standing',desc:'Reach wall 40 in Classic'},
 {id:'d7',g:'Daily',name:'Week of Walls',desc:'Clear 7 Daily Walls',n:7},{id:'d30',g:'Daily',name:'Daily Labour',desc:'Clear 30 Daily Walls',n:30},{id:'d100',g:'Daily',name:'Life\'s Work',desc:'Clear 100 Daily Walls',n:100},
 {id:'dweek',g:'Daily',name:'Full Week',desc:'3 stars on every weekday\'s wall (any weeks)'},
 {id:'k1',g:'Lifetime',name:'Rubble',desc:'Break 1,000 bricks',n:1000},{id:'k2',g:'Lifetime',name:'Mountain of Rubble',desc:'Break 25,000 bricks',n:25000}];
for(const k in COS) for(const it of COS[k]) if(it.req){ const a=ACH.find(a=>a.id===it.req); a.reward=[it.name,COS_KINDS.find(c=>c[0]===k)[1].toLowerCase()]; }
const achCount=(S,a)=>({mason:S.stats.keys,d7:S.dclears,d30:S.dclears,d100:S.dclears,k1:S.stats.bricks,k2:S.stats.bricks})[a.id];
// ctx: {mode, cfg, res}
function checkAch(S,ctx){ const got=[], give=id=>{ if(!S.ach[id]){ S.ach[id]=Date.now(); got.push(id); } }, {mode,cfg,res}=ctx;
  if(res){ const s=res.stats; if(s.keys>0) give('first'); if(s.chains>0) give('domino'); if(s.maxFall>=25) give('avalanche'); if(s.strikeBest>=10) give('beat'); if(s.maxBalls>=6) give('juggler');
    if(s.comboMax>=COMBO_MAX) give('rally'); if(mode==='classic'&&s.cleanBest>=5) give('safe'); if(s.bareHard) give('bare'); if(s.cannonKey) give('bolt');
    if(mode==='campaign') for(const id of s.bosses) give('b_'+id); if(s.bossClean) give('untouched');
    if(mode==='classic') for(const n of [10,20,40]) if(res.wall>=n) give('s'+n); }
  CAMPAIGNS.forEach((C,ci)=>{ if(campDone(S,ci)) give('c_'+C.id); if(LEVELS.filter(L=>L.ci===ci).every(L=>campStars(S,L.id)>=3)) give('a_'+C.id); });
  for(const a of ACH) if(a.n&&achCount(S,a)>=a.n) give(a.id); if(S.dweek.every(x=>x)) give('dweek'); return got; }
function addStats(S,res){ const t=S.stats, s=res.stats; t.games++; t.bricks+=s.bricks; t.keys+=s.keys; t.collapses+=s.collapses; t.chains+=s.chains; t.maxFall=Math.max(t.maxFall,s.maxFall); t.ticks+=res.ticks; t.walls+=s.walls; t.strikeBest=Math.max(t.strikeBest,s.strikeBest); t.bosses+=s.bosses.length; t.lost+=s.lost; }

// ---------- backup (Keystone only) ----------
// KEYSTONE1Z.<base64 gzip> where the app can compress, KEYSTONE1.<base64> otherwise. Both decode here (the app inflates Z).
const b64e=str=>{ const u=new TextEncoder().encode(str); let b=''; for(let i=0;i<u.length;i++) b+=String.fromCharCode(u[i]); return btoa(b); };
const b64d=b=>new TextDecoder().decode(Uint8Array.from(atob(b),c=>c.charCodeAt(0)));
function backupPlain(S){ const o=Object.assign({},S); o.run=null; return 'KEYSTONE1.'+b64e(JSON.stringify(o)); }
function parseBackup(text){ const m=/KEYSTONE1\.([A-Za-z0-9+/=]+)/.exec(String(text||'')); if(!m) return null;
  try{ const o=JSON.parse(b64d(m[1])); if(!o||typeof o!=='object'||typeof o.xp!=='number') return null; return o; }catch(e){ return null; } }

// ---------- Arcade contract ----------
// Shared settings live in arcade.v1 (read only, never written). They're applied in memory only.
function readArcade(store){ try{ const a=JSON.parse(store.get(ARCADE_KEY)||'null'); if(!a||typeof a!=='object') return null; return a; }catch(e){ return null; } }
function applyShared(S,a){ if(!a) return S; const o=Object.assign({},S), set=a.set||{}; for(const k of SHARED) if(set[k]!==undefined) o[k]=set[k]; if(typeof a.name==='string') o.name=a.name; return o; }
function summary(S){ const l=levelOf(S.xp), bw=bestWall(S);
  return {v:1,game:GAME_ID,ver:VERSION,level:l,maxLevel:MAXL,xp:S.xp,xpLevel:l,xpNext:xpNext(S),
    ach:ACH.map(a=>[a.name,a.desc,!!S.ach[a.id]]),
    hi:[['Best Classic wall',bw?String(bw):'—'],['Campaign stars',`${totalStars(S)}/${LEVELS.length*3}`],['Keystones broken',fmtNum(S.stats.keys)]],
    last:Date.now()}; }
