// ===================== Rank & File core =====================
// Save, XP and levels, campaign stars and unlocks, Classic records and milestones, the Daily Muster, achievements,
// cosmetics, backup and the Arcade contract. No DOM: storage is passed in as {get(key), set(key,value)} so Node tests run it.
const VERSION='0.1.0', GAME_ID='rankfile', GAME_NAME='Rank & File', KEY='rankfile.v1', SUMKEY='arcade.summary.rankfile', ARCADE_KEY='arcade.v1';
const MAXL=10, LV=[0,50,150,300,525,825,1225,1725,2375,3175]; // the Arcade's shared steps: 50,100,150,225,300,400,500,650,800
const levelOf=xp=>{ let l=1; while(l<MAXL&&xp>=LV[l]) l++; return l; };
const SHARED=['appearance','motion','sfx','music','haptics','fullscreen','cb','lefty','lang'];
const DEF_LOOK={cannon:'brass',army:'tin',wall:'blocks',room:'moonlit',trail:'plain',fx:'none',track:'clockwork'};

function defSave(reduced){ return {v:1,xp:0,ach:{},camp:{},campTab:0,
  setup:{diff:'normal',mods:defMods()},
  rec:{classic:{},runs:0},
  daily:{date:'',scored:false,cleared:false,stars:0,walls:0,score:0,files:0,ranks:0,run:null,practice:null},
  dhist:{},dstreak:{cur:0,best:0,last:''},dweek:[0,0,0,0,0,0,0],dclears:0,d3:0,
  ctl:{layout:'dpad',size:'normal'},
  look:Object.assign({},DEF_LOOK),
  access:{contrast:false,bigShots:false},lamp:true,
  sfx:true,music:true,haptics:true,motion:!reduced,appearance:'system',fullscreen:false,cb:false,lefty:false,lang:'auto',name:'',
  stats:{games:0,kills:0,shells:0,ticks:0,files:0,ranks:0,trains:0,engines:0,repairs:0,shotDown:0,bosses:0,stages:0},run:null,seenVer:'',bk:{last:0},howto:false}; }
// Old saves missing new fields are filled in from defSave() (one level deep for nested groups)
const NESTED=['setup','rec','daily','dstreak','ctl','look','access','stats','bk'];
function loadSave(raw,reduced){ const d=defSave(reduced); let s=null; try{ s=raw?JSON.parse(raw):null; }catch(e){ s=null; }
  if(!s||typeof s!=='object') return d;
  for(const k in d){ if(s[k]===undefined) continue;
    if(NESTED.includes(k)&&d[k]&&typeof d[k]==='object'&&s[k]&&typeof s[k]==='object'&&!Array.isArray(s[k])) d[k]=Object.assign(d[k],s[k]);
    else d[k]=s[k]; }
  d.setup.mods=Object.assign(defMods(),d.setup.mods||{}); for(const k of MOD_IDS) if(!MODS[k].opts.some(o=>o[0]===d.setup.mods[k])) d.setup.mods[k]=MODS[k].def; if(!DIFFS[d.setup.diff]) d.setup.diff='normal';
  if(!Array.isArray(d.dweek)||d.dweek.length!==7) d.dweek=[0,0,0,0,0,0,0];
  if(!['dpad','donly','slider'].includes(d.ctl.layout)) d.ctl.layout='dpad';
  if(d.run&&d.run.mode==='campaign'&&!LEVEL_BY[d.run.lid]) d.run=null;
  return d; }

// ---------- cosmetics (accessibility is never locked: high contrast and larger enemy shots are settings) ----------
const COS={
 cannon:[{id:'brass',name:'Brass'},{id:'popgun',name:'Popgun',lvl:2},{id:'catapult',name:'Catapult',lvl:4},{id:'kettle',name:'Tea Kettle',lvl:7},{id:'crystal',name:'Crystal',req:'c_clock'},{id:'pixel',name:'Pixel Cannon',lvl:10}],
 army:[{id:'tin',name:'Tin'},{id:'wooden',name:'Wooden',lvl:3},{id:'paper',name:'Paper',lvl:5},{id:'porcelain',name:'Porcelain',lvl:8},{id:'neon',name:'Neon',req:'b_clock'},{id:'pixel',name:'Pixel Army',lvl:10}],
 wall:[{id:'blocks',name:'Toy Blocks'},{id:'books',name:'Books',lvl:3},{id:'sand',name:'Sandcastle',lvl:6},{id:'dominoes',name:'Dominoes',req:'book'}],
 room:[{id:'moonlit',name:'Moonlit Shelf'},{id:'nursery',name:'Nursery',lvl:4},{id:'workshop',name:'Workshop',lvl:6},{id:'attic',name:'Attic',lvl:9},{id:'snow',name:'Snow Window',req:'dweek'}],
 trail:[{id:'plain',name:'Plain'},{id:'smoke',name:'Smoke',lvl:2},{id:'sparks',name:'Sparks',lvl:5},{id:'ribbon',name:'Ribbon',req:'drillsgt'}],
 fx:[{id:'none',name:'None'},{id:'fireworks',name:'Fireworks',lvl:7},{id:'confetti',name:'Confetti',lvl:9}],
 track:[{id:'clockwork',name:'Clockwork'},{id:'midnight',name:'Midnight Parade',lvl:8},{id:'daylight',name:'Daylight'}]};
const COS_KINDS=[['cannon','Cannon'],['army','Army style'],['wall','Walls'],['room','Room'],['trail','Shell trail'],['fx','Win effect'],['track','Soundtrack']];
const owned=(S,it)=>(!it.lvl||levelOf(S.xp)>=it.lvl)&&(!it.req||!!S.ach[it.req]);
const findCos=(kind,id)=>COS[kind].find(c=>c.id===id)||COS[kind][0];
function rewardsAt(level){ const o=[]; for(const [k,n] of COS_KINDS) for(const it of COS[k]) if(it.lvl===level) o.push(`${it.name} (${n.toLowerCase()})`); return o; }
const STARTER='Brass cannon, Tin army, Toy Blocks, Moonlit Shelf, Clockwork and Daylight soundtracks';

// ---------- XP ----------
function addXP(S,n){ const before=levelOf(S.xp); S.xp+=Math.max(0,Math.round(n)); const after=levelOf(S.xp), rewards=[];
  for(let l=before+1;l<=after;l++) rewards.push(...rewardsAt(l));
  
  return {xp:Math.round(n),before,after,rewards}; }
const xpNext=S=>{ const l=levelOf(S.xp); return l>=MAXL?null:LV[l]; };

// ---------- campaign: stars build up across attempts; clearing is required for any star ----------
const campOf=(S,id)=>S.camp[id]||{s:[0,0,0],best:0,walls:0,tries:0};
const campStars=(S,id)=>campOf(S,id).s.reduce((a,b)=>a+b,0);
const totalStars=S=>LEVELS.reduce((a,L)=>a+campStars(S,L.id),0);
const campDone=(S,ci)=>!!campOf(S,lastLevelId(ci)).s[0];
const campUnlocked=(S,ci)=>ci===0||campDone(S,ci-1);
function unlocked(S,id){ const L=LEVEL_BY[id]; if(!campUnlocked(S,L.ci)) return false; return L.n===1||!!campOf(S,CAMPAIGNS[L.ci].code+(L.n-1)).s[0]; }
const starsEarned=(L,res)=>[res.ok?1:0,res.ok&&res.livesLost===0?1:0,res.ok&&thirdMet(thirdStar(L),res)?1:0];
// each star's text as a translatable pattern and its value
function thirdParts(t){ return t.t==='walls'?['At least {0}% of your walls standing',Math.round(t.n*100)]:t.t==='streak'?['{0} hits in a row without a miss',t.n]:['A shell to spare']; }
function starParts(L,i){ return [[L.boss?'Defeat the boss':'Clear the level'],['No life lost'],thirdParts(thirdStar(L))][i]; }
function campaignResult(S,L,res){ const earned=starsEarned(L,res), c=campOf(S,L.id), fresh=[]; let xp=0;
  const doneBefore=campDone(S,L.ci); c.tries=(c.tries||0)+1;
  earned.forEach((e,i)=>{ if(e&&!c.s[i]){ c.s[i]=1; fresh.push(i); xp+=STAR_XP[L.ci]; } });
  if(res.ok){ c.best=Math.max(c.best||0,res.score); c.walls=Math.max(c.walls||0,res.walls); } S.camp[L.id]=c;
  const finished=!doneBefore&&campDone(S,L.ci); if(finished) xp+=CAMP_XP[L.ci];
  return {earned,fresh,stars:campStars(S,L.id),xp,finished}; }
function nextLevel(S){ for(const L of LEVELS) if(unlocked(S,L.id)&&!campOf(S,L.id).s[0]) return L; for(const L of LEVELS) if(unlocked(S,L.id)&&campStars(S,L.id)<3) return L; return null; }

// ---------- Classic: records per difficulty (a separate best for modified runs), milestones every 5 battalions ----------
const milestoneXP=k=>Math.min(50,25+5*(k-1));
function milestoneAt(stage){ return stage>0&&stage%MILESTONE_EVERY===0?milestoneXP(stage/MILESTONE_EVERY):0; }
function classicXP(stagesCleared){ let x=0; for(let k=1;k*MILESTONE_EVERY<=stagesCleared;k++) x+=milestoneXP(k); return Math.min(200,x); }
const recOf=(S,diff)=>S.rec.classic[diff]||(S.rec.classic[diff]={best:0,stage:0,bestMod:0,stageMod:0,runs:0});
function classicResult(S,cfg,res){ const r=recOf(S,cfg.diff), plain=isPlain(cfg.mods||defMods()); r.runs++; S.rec.runs++;
  let newBest=false, newStage=false;
  if(plain){ if(res.score>r.best){ r.best=res.score; newBest=true; } if(res.stage>r.stage){ r.stage=res.stage; newStage=true; } }
  else { if(res.score>r.bestMod){ r.bestMod=res.score; newBest=true; } if(res.stage>r.stageMod){ r.stageMod=res.stage; newStage=true; } }
  return {newBest,newStage,plain}; }
const bestStage=S=>Math.max(0,...DIFF_IDS.map(d=>{ const r=S.rec.classic[d]; return r?Math.max(r.stage,r.stageMod):0; }));

// ---------- the Daily Muster: one scored attempt, saved and resumable; then unlimited practice ----------
function dailyFor(S,date){ if(S.daily.date!==date) S.daily={date,scored:false,cleared:false,stars:0,walls:0,score:0,files:0,ranks:0,run:null,practice:null}; return S.daily; }
const dailyStars=(m,res)=>[res.ok?1:0,res.ok&&res.livesLost===0?1:0,res.ok&&thirdMet(dailyThird(m),res)?1:0];
function dailyResult(S,date,res,today){ const d=dailyFor(S,date); if(d.scored) return null; const m=dailyMuster(date);
  const st=dailyStars(m,res), stars=st.reduce((a,b)=>a+b,0);
  Object.assign(d,{scored:true,cleared:res.ok,stars,sv:st,walls:res.walls,score:res.score,files:res.files,ranks:res.ranks,spare:res.spare,run:null});
  S.dhist[date]={ok:res.ok,stars,score:res.score}; const keys=Object.keys(S.dhist).sort(); while(keys.length>7) delete S.dhist[keys.shift()];
  let xp=0;
  if(res.ok){ S.dclears=(S.dclears||0)+1; xp=DAILY_XP*(date===today?2:1); if(stars===3){ S.d3=(S.d3||0)+1; S.dweek[weekdayOf(date)]=1; }
    const n=dayNum(date), last=S.dstreak.last?dayNum(S.dstreak.last):-99;
    if(n>last){ S.dstreak.cur=n===last+1?S.dstreak.cur+1:1; S.dstreak.last=date; S.dstreak.best=Math.max(S.dstreak.best,S.dstreak.cur); } } // an older day finished late doesn't move the streak back
  return {stars:st,xp,ok:res.ok}; }
function streakNow(S,today){ const last=S.dstreak.last?dayNum(S.dstreak.last):-99; if(dayNum(today)-last>1) S.dstreak.cur=0; return S.dstreak.cur; }
// e.g. Rank & File Daily · Tue 22 Dec · 4 files, 2 ranks · walls 63% · ★★★
function shareLine(date,m,d){ const [,mo,dd]=date.split('-').map(Number), n=d.stars, pl=(k,w)=>`${k} ${w}${k===1?'':'s'}`;
  const mid=m.t==='drill'?`Drill puzzle · ${d.cleared?pl(d.spare||0,'shell')+' to spare':'not cleared'}`:m.t==='boss'?`${BOSS_DEFS[m.boss].name} · ${d.cleared?'walls '+Math.round(d.walls*100)+'%':'not cleared'}`:`${pl(d.files,'file')}, ${pl(d.ranks,'rank')} · ${d.cleared?'walls '+Math.round(d.walls*100)+'%':'not cleared'}`;
  return `${GAME_NAME} Daily · ${WD[weekdayOf(date)]} ${dd} ${MON[mo-1]} · ${mid} · ${'★'.repeat(n)}${'☆'.repeat(3-n)}`; }

// ---------- achievements ----------
const ACH=[
 {id:'file',g:'Lines',name:'Single File',desc:'Clear a whole file'},{id:'rank',g:'Lines',name:'Break Ranks',desc:'Clear a whole rank'},
 {id:'drillsgt',g:'Lines',name:'Drill Sergeant',desc:'Clear 6 files and ranks in one battalion',reward:'Ribbon shell trail'},
 {id:'book',g:'Lines',name:'By the Book',desc:'Clear a battalion of five files or more, one file at a time',reward:'Dominoes walls'},
 {id:'clean',g:'Shooting',name:'Every Shell Counts',desc:'Clear a battalion without missing'},{id:'shot',g:'Shooting',name:'Shot for Shot',desc:'Shoot down 10 enemy shots in one game'},
 {id:'last',g:'Shooting',name:'Last One Standing',desc:'Hit the last toy within 2 seconds'},{id:'chain',g:'Shooting',name:'Chain of Command',desc:'Take out 5 toys with one Powder Keg'},
 {id:'intact',g:'Walls',name:'Not a Scratch',desc:'Finish a battalion with more than 90% of your walls'},{id:'handy',g:'Walls',name:'Handyman',desc:'Repair your walls 100 times',n:100},
 {id:'nocover',g:'Walls',name:'No Cover',desc:'Clear a battalion on Hard with no walls'},
 {id:'t25',g:'Trains',name:'Great Train Robbery',desc:'Hit 25 Supply Trains',n:25},{id:'eng',g:'Trains',name:'Engine Driver',desc:'Hit the engine 5 times in one game'},
 {id:'b_nutcracker',g:'Bosses',name:'Tough Nut',desc:'Defeat The Nutcracker'},{id:'b_carousel',g:'Bosses',name:'Ride\'s Over',desc:'Defeat The Carousel'},{id:'b_clock',g:'Bosses',name:'Out of Time',desc:'Defeat The Grand Clock',reward:'Neon army'},
 {id:'c_nursery',g:'Campaign',name:'Lights Out, Nursery',desc:'Finish The Nursery'},{id:'c_shop',g:'Campaign',name:'Shop Closed',desc:'Finish The Toy Shop'},{id:'c_clock',g:'Campaign',name:'Midnight',desc:'Finish The Clock Tower',reward:'Crystal cannon'},
 {id:'a_nursery',g:'Campaign',name:'Head of the Nursery',desc:'3 stars on every level of The Nursery'},{id:'a_shop',g:'Campaign',name:'Shopkeeper',desc:'3 stars on every level of The Toy Shop'},{id:'a_clock',g:'Campaign',name:'Master of the Tower',desc:'3 stars on every level of The Clock Tower'},
 {id:'s10',g:'Classic',name:'Holding the Shelf',desc:'Reach battalion 10 in Classic',n:10},{id:'s25',g:'Classic',name:'Long Night',desc:'Reach battalion 25 in Classic',n:25},{id:'s50',g:'Classic',name:'Until Morning',desc:'Reach battalion 50 in Classic',n:50},
 {id:'d7',g:'Daily',name:'Mustered',desc:'Complete 7 Daily Musters',n:7},{id:'d30',g:'Daily',name:'Regular',desc:'Complete 30 Daily Musters',n:30},{id:'d100',g:'Daily',name:'Old Guard',desc:'Complete 100 Daily Musters',n:100},
 {id:'dweek',g:'Daily',name:'Full Week',desc:'3 stars on every weekday\'s Muster (Monday to Sunday, any weeks)',reward:'Snow Window room'},
 {id:'k1',g:'Totals',name:'Toy Box',desc:'Take out 1,000 toys',n:1000},{id:'k2',g:'Totals',name:'Toy Factory',desc:'Take out 25,000 toys',n:25000}];
// ctx: {mode, cfg, res}
function checkAch(S,ctx){ const got=[], give=id=>{ if(!S.ach[id]){ S.ach[id]=Date.now(); got.push(id); } }; const {mode,res}=ctx;
  if(res){ const s=res.stats; if(s.files>0) give('file'); if(s.ranks>s.parades*6||(s.ranks>0&&!s.parades)) give('rank'); if(s.linesMax>=6) give('drillsgt'); if(s.book) give('book'); if(s.clean) give('clean'); if(s.shotDown>=10) give('shot');
    if(s.quickLast) give('last'); if(s.chainMax>=5) give('chain'); if(s.intact) give('intact'); if(s.noCover) give('nocover'); if(s.engines>=5) give('eng'); for(const id of s.bosses) give('b_'+id);
    if(mode==='classic') for(const n of [10,25,50]) if(res.stage>=n) give('s'+n); }
  if(S.stats.repairs>=100) give('handy'); if(S.stats.trains>=25) give('t25'); if(S.stats.kills>=1000) give('k1'); if(S.stats.kills>=25000) give('k2');
  CAMPAIGNS.forEach((C,ci)=>{ if(campDone(S,ci)) give('c_'+C.id); if(LEVELS.filter(L=>L.ci===ci).every(L=>campStars(S,L.id)>=3)) give('a_'+C.id); });
  if(S.dclears>=7) give('d7'); if(S.dclears>=30) give('d30'); if(S.dclears>=100) give('d100'); if(S.dweek.every(x=>x)) give('dweek');
  return got; }
const achValue=(S,id)=>({handy:S.stats.repairs,t25:S.stats.trains,s10:bestStage(S),s25:bestStage(S),s50:bestStage(S),d7:S.dclears,d30:S.dclears,d100:S.dclears,k1:S.stats.kills,k2:S.stats.kills})[id];

// ---------- lifetime stats ----------
function addStats(S,res){ const t=S.stats, s=res.stats; t.games++; for(const k of ['kills','shells','files','ranks','trains','engines','repairs','shotDown','stages']) t[k]+=s[k]; t.ticks+=res.ticks; t.bosses+=s.bosses.length; }

// ---------- backup (Rank & File only) ----------
// RANKFILE1Z.<base64 gzip> where the app can compress, RANKFILE1.<base64> otherwise. Both decode here (the app inflates Z).
const b64e=str=>{ const u=new TextEncoder().encode(str); let b=''; for(let i=0;i<u.length;i++) b+=String.fromCharCode(u[i]); return btoa(b); };
const b64d=b=>new TextDecoder().decode(Uint8Array.from(atob(b),c=>c.charCodeAt(0)));
function backupPlain(S){ const o=Object.assign({},S); o.run=null; return 'RANKFILE1.'+b64e(JSON.stringify(o)); }
function parseBackup(text){ const m=/RANKFILE1\.([A-Za-z0-9+/=]+)/.exec(String(text||'')); if(!m) return null;
  try{ const o=JSON.parse(b64d(m[1])); if(!o||typeof o!=='object'||typeof o.xp!=='number') return null; return o; }catch(e){ return null; } }

// ---------- Arcade contract ----------
// Shared settings live in arcade.v1 (read only, never written). They're applied in memory only.
function readArcade(store){ try{ const a=JSON.parse(store.get(ARCADE_KEY)||'null'); if(!a||typeof a!=='object') return null; return a; }catch(e){ return null; } }
function applyShared(S,a){ if(!a) return S; const o=Object.assign({},S), set=a.set||{}; for(const k of SHARED) if(set[k]!==undefined) o[k]=set[k]; if(typeof a.name==='string') o.name=a.name; return o; }
function summary(S){ const l=levelOf(S.xp), bs=bestStage(S);
  return {v:1,game:GAME_ID,ver:VERSION,level:l,maxLevel:MAXL,xp:S.xp,xpLevel:l,xpNext:xpNext(S),
    ach:ACH.map(a=>[a.name,a.desc,!!S.ach[a.id]]),
    hi:[['Best Classic battalion',bs?String(bs):'—'],['Campaign stars',`${totalStars(S)}/${LEVELS.length*3}`],['Files cleared',String(S.stats.files)]],
    last:Date.now()}; }
