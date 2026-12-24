// ===================== Starling core =====================
// Save, XP and levels, hints (Lifelines), campaign stars and unlocks, Classic records and milestones, the Daily Mission,
// achievements, cosmetics, backup and the Arcade contract. No DOM: storage is passed in as {get(key), set(key,value)}
// so Node tests can run it.
const VERSION='0.2.1', GAME_ID='starling', KEY='starling.v1', SUMKEY='arcade.summary.starling', ARCADE_KEY='arcade.v1';
const MAXL=10, LV=[0,50,150,300,525,825,1225,1725,2375,3175]; // Sweep's first 10 steps: 50,100,150,225,300,400,500,650,800
const levelOf=xp=>{ let l=1; while(l<MAXL&&xp>=LV[l]) l++; return l; };
const SHARED=['appearance','motion','sfx','music','haptics','fullscreen','cb','lefty','lang'];
const HINT_CAP=5, HINT_MAX=99;

function defSave(reduced){ return {v:2,xp:0,ach:{},camp:{},campTab:0,hints:HINT_CAP,hintDate:'',
  setup:{diff:'normal',mods:defMods()},
  rec:{classic:{},runs:0,cur:0},
  daily:{date:'',scored:false,cleared:false,stars:0,acc:0,score:0,ticks:0,assisted:false,run:null,practice:null},
  dhist:{},dstreak:{cur:0,best:0,last:''},dweek:[0,0,0,0,0,0,0],dclears:0,d3:0,
  ctl:{layout:'dpad',autofire:'',size:'normal'},
  look:{ship:'arrowhead',enemy:'mech',theme:'world',trail:'plain',bullet:'bolt',fx:'none',track:'deepwater',sound:'soft'},
  access:{contrast:false,bigShots:false},danger:true,
  sfx:true,music:true,haptics:true,motion:!reduced,appearance:'system',fullscreen:false,cb:false,lefty:false,lang:'auto',name:'',
  stats:{games:0,kills:0,volleys:0,vhits:0,ticks:0,rolls:0,closeCall:0,bosses:0,levels:0,stages:0},run:null,seenVer:'',bk:{last:0},howto:false}; }
// Old saves missing new fields are filled in from defSave() (one level deep for nested groups)
const NESTED=['setup','rec','daily','dstreak','ctl','look','access','stats','bk'];
function loadSave(raw,reduced){ const d=defSave(reduced); let s=null; try{ s=raw?JSON.parse(raw):null; }catch(e){ s=null; }
  if(!s||typeof s!=='object') return d;
  for(const k in d){ if(s[k]===undefined) continue;
    if(NESTED.includes(k)&&d[k]&&typeof d[k]==='object'&&s[k]&&typeof s[k]==='object'&&!Array.isArray(s[k])) d[k]=Object.assign(d[k],s[k]);
    else d[k]=s[k]; }
  d.setup.mods=Object.assign(defMods(),d.setup.mods||{}); if(!DIFFS[d.setup.diff]) d.setup.diff='normal';
  if(!Array.isArray(d.dweek)||d.dweek.length!==7) d.dweek=[0,0,0,0,0,0,0];
  // v1 → v2 (the expansion): the campaign changed shape, so campaign stars reset; a saved campaign run is dropped;
  // the old default theme becomes World colours. XP, hints, cosmetics, achievements and Classic and Daily records stay.
  if(!s.v||s.v<2){ d.v=2; d.camp={}; d.campTab=0; if(d.run&&d.run.mode==='campaign') d.run=null; if(!s.look||!s.look.theme||s.look.theme==='neptune') d.look.theme='world'; }
  if(d.run&&d.run.mode==='campaign'&&!LEVEL_BY[d.run.lid]) d.run=null;
  return d; }

// ---------- cosmetics (accessibility is never locked: high contrast and larger enemy shots are settings) ----------
const COS={
 ship:[{id:'arrowhead',name:'Arrowhead'},{id:'falcon',name:'Falcon',lvl:2},{id:'twintail',name:'Twin-Tail',lvl:4},{id:'needle',name:'Needle',lvl:7},{id:'orbiter',name:'Orbiter',lvl:10},
   {id:'prism',name:'Prism',req:'c_pluto',was:'c_rings'},{id:'ghost',name:'Ghost',req:'moonwalk'}],
 enemy:[{id:'mech',name:'Mechanical'},{id:'crystal',name:'Crystal',lvl:3},{id:'neon',name:'Neon',lvl:5},{id:'organic',name:'Organic',lvl:8},{id:'pixel',name:'Pixel',lvl:9},{id:'wire',name:'Wireframe',req:'pgaunt'}],
 theme:[{id:'world',name:'World colours'},{id:'neptune',name:'Neptune Deep'},{id:'triton',name:'Triton Ice',lvl:3},{id:'storm',name:'Storm Violet',lvl:6},{id:'gold',name:'Ring Gold',lvl:9},{id:'retro',name:'Retro Green',lvl:10},{id:'midnight',name:'Midnight',req:'dstreak'}],
 trail:[{id:'plain',name:'Plain'},{id:'ion',name:'Ion',lvl:4},{id:'sparkle',name:'Sparkle',lvl:9},{id:'comet',name:'Comet',req:'rescue'}],
 bullet:[{id:'bolt',name:'Bolt'},{id:'orb',name:'Orb',lvl:2},{id:'laser',name:'Laser',lvl:7}],
 fx:[{id:'none',name:'None'},{id:'fireworks',name:'Fireworks',lvl:8},{id:'supernova',name:'Supernova',req:'b_neso'}],
 track:[{id:'deepwater',name:'Deepwater'},{id:'icegiant',name:'Ice Giant',lvl:6},{id:'orbit',name:'Orbit'}],
 sound:[{id:'soft',name:'Soft'},{id:'chip',name:'Chiptune',lvl:5}]};
const COS_KINDS=[['ship','Ship'],['enemy','Enemy style'],['theme','Colour theme'],['trail','Trail'],['bullet','Shots'],['fx','Win effect'],['track','Soundtrack'],['sound','Sound pack']];
const owned=(S,it)=>(!it.lvl||levelOf(S.xp)>=it.lvl)&&(!it.req||!!S.ach[it.req]||!!(it.was&&S.ach[it.was])); // was: the achievement that unlocked it before the expansion
const findCos=(kind,id)=>COS[kind].find(c=>c.id===id)||COS[kind][0];
function rewardsAt(level){ const o=[]; for(const [k,n] of COS_KINDS) for(const it of COS[k]) if(it.lvl===level) o.push(`${it.name} (${n.toLowerCase()})`); return o; }
const STARTER='Arrowhead ship, Mechanical enemies, Neptune Deep, Bolt shots, Deepwater and Orbit soundtracks, Soft sounds';

// ---------- hints: Sweep's counter. Refilled daily to 5, +1 per level-up, earned extras stack to 99 ----------
// A hint buys a Lifeline: the run starts with a Shield. Assisted runs can't earn the "no lives lost" star.
function refreshHints(S,today){ if(S.hintDate!==today){ S.hints=Math.max(S.hints||0,HINT_CAP); S.hintDate=today; } return S.hints; }
function useHint(S){ if(S.hints<=0) return false; S.hints--; return true; }

// ---------- XP ----------
function addXP(S,n){ const before=levelOf(S.xp); S.xp+=Math.max(0,Math.round(n)); const after=levelOf(S.xp), rewards=[];
  for(let l=before+1;l<=after;l++) rewards.push(...rewardsAt(l));
  const ups=after-before; if(ups>0) S.hints=Math.min(HINT_MAX,(S.hints||0)+ups);
  return {xp:Math.round(n),before,after,rewards,hints:ups}; }
const xpNext=S=>{ const l=levelOf(S.xp); return l>=MAXL?null:LV[l]; };

// ---------- campaign: stars build up across attempts; clearing is required for any star ----------
const campOf=(S,id)=>S.camp[id]||{s:[0,0,0],best:0,acc:0,tries:0};
const campStars=(S,id)=>campOf(S,id).s.reduce((a,b)=>a+b,0);
const totalStars=S=>LEVELS.reduce((a,L)=>a+campStars(S,L.id),0);
const campDone=(S,ci)=>CAMPAIGNS[ci].playable?!!campOf(S,lastLevelId(ci)).s[0]:false;
const campUnlocked=(S,ci)=>!!CAMPAIGNS[ci].playable&&(ci===0||campDone(S,ci-1));
function unlocked(S,id){ const L=LEVEL_BY[id]; if(!campUnlocked(S,L.ci)) return false; return L.n===1||!!campOf(S,CAMPAIGNS[L.ci].code+(L.n-1)).s[0]; }
function starsEarned(L,res){ return [res.ok?1:0,res.ok&&res.livesLost===0&&!res.assist?1:0,res.ok&&res.acc>=L.acc?1:0]; }
function starText(L,i){ return [L.boss?`Defeat ${BOSS_DEFS[L.boss].name}`:'Clear the level','No lives lost',`Accuracy ${Math.round(L.acc*100)}% or better`][i]; }
function campaignResult(S,L,res){ const earned=starsEarned(L,res), c=campOf(S,L.id), fresh=[]; let xp=0;
  const doneBefore=campDone(S,L.ci); c.tries=(c.tries||0)+1;
  earned.forEach((e,i)=>{ if(e&&!c.s[i]){ c.s[i]=1; fresh.push(i); xp+=STAR_XP[L.ci]; } });
  if(res.ok){ c.best=Math.max(c.best||0,res.score); c.acc=Math.max(c.acc||0,res.acc); } S.camp[L.id]=c;
  const finished=!doneBefore&&campDone(S,L.ci); if(finished) xp+=CAMP_XP[L.ci];
  return {earned,fresh,stars:campStars(S,L.id),xp,finished}; }
function nextLevel(S){ for(const L of LEVELS) if(unlocked(S,L.id)&&!campOf(S,L.id).s[0]) return L; for(const L of LEVELS) if(unlocked(S,L.id)&&campStars(S,L.id)<3) return L; return null; }

// ---------- Classic: records per difficulty (a separate best for modified runs), milestones every 5 stages ----------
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

// ---------- the Daily Mission: one scored attempt, saved and resumable; then unlimited practice ----------
function dailyFor(S,date){ if(S.daily.date!==date) S.daily={date,scored:false,cleared:false,stars:0,acc:0,score:0,ticks:0,assisted:false,run:null,practice:null}; return S.daily; }
const dailyStars=(m,res)=>[res.ok?1:0,res.ok&&res.livesLost===0&&!res.assist?1:0,res.ok&&res.acc>=dailyAcc(m)?1:0];
function dailyResult(S,date,res,today){ const d=dailyFor(S,date); if(d.scored) return null; const m=dailyMission(date);
  const st=dailyStars(m,res), stars=st.reduce((a,b)=>a+b,0);
  Object.assign(d,{scored:true,cleared:res.ok,stars,sv:st,acc:res.acc,score:res.score,ticks:res.ticks,assisted:!!res.assist,run:null});
  S.dhist[date]={ok:res.ok,stars,score:res.score,acc:res.acc}; const keys=Object.keys(S.dhist).sort(); while(keys.length>7) delete S.dhist[keys.shift()];
  let xp=0;
  if(res.ok){ S.dclears=(S.dclears||0)+1; xp=DAILY_XP*(date===today?2:1); if(stars===3){ S.d3=(S.d3||0)+1; S.dweek[weekdayOf(date)]=1; }
    const n=dayNum(date), last=S.dstreak.last?dayNum(S.dstreak.last):-99;
    if(n>last){ S.dstreak.cur=n===last+1?S.dstreak.cur+1:1; S.dstreak.last=date; S.dstreak.best=Math.max(S.dstreak.best,S.dstreak.cur); } } // an older day finished late doesn't move the streak back
  return {stars:st,xp,ok:res.ok}; }
function streakNow(S,today){ const last=S.dstreak.last?dayNum(S.dstreak.last):-99; if(dayNum(today)-last>1) S.dstreak.cur=0; return S.dstreak.cur; }
// e.g. Starling Daily · Fri 27 Nov · Boss "Larissa-7" · 2:41 · 78% · ★★☆
function shareLine(date,m,d){ const [,mo,dd]=date.split('-').map(Number), n=d.stars;
  return `Starling Daily · ${WD[weekdayOf(date)]} ${dd} ${MON[mo-1]} · ${missionLabel(m)} · ${d.cleared?fmtTime(d.ticks/60):'not completed'} · ${Math.round(d.acc*100)}% · ${'★'.repeat(n)}${'☆'.repeat(3-n)}${d.assisted?' · assisted':''}`; }

// ---------- achievements ----------
const BOSS_ACH=BOSS_IDS.map(id=>({id:'b_'+id,g:'Bosses',name:`${BOSS_DEFS[id].name} Falls`,desc:`Defeat ${BOSS_DEFS[id].name}`,boss:id,reward:id==='neso'?'Supernova win effect':''}));
const ACH=[...BOSS_ACH,
 {id:'untouch',g:'Bosses',name:'Untouchable',desc:'Beat a boss without losing a life'},
 {id:'speed',g:'Bosses',name:'Speedkill',desc:'Beat a boss under its time target'},
 {id:'pstage',g:'Stages',name:'Perfect Stage',desc:'Clear a stage without being hit, with 80% accuracy or better'},
 {id:'pgaunt',g:'Stages',name:'Perfect Gauntlet',desc:'Destroy all 40 in a Gauntlet',reward:'Wireframe enemies'},
 {id:'sharp',g:'Stages',name:'Sharpshooter',desc:'90% accuracy over a whole campaign level'},
 {id:'moonwalk',g:'Stages',name:'Moon Walker',desc:'3 stars on all five of Neptune\'s boss levels',reward:'Ghost ship'},
 {id:'rescue',g:'Mechanics',name:'Rescue',desc:'Free a Wingman from a Siren',reward:'Comet trail'},
 {id:'twin',g:'Mechanics',name:'Twin Guns',desc:'Keep a Wingman for 3 stages'},
 {id:'divebomb',g:'Mechanics',name:'Dive Bomber',desc:'Destroy 10 enemies mid-dive in one stage'},
 {id:'close',g:'Mechanics',name:'Close Call',desc:'Roll through enemy fire 50 times',n:50},
 {id:'k1',g:'Totals',name:'Swarm Breaker',desc:'Destroy 1,000 enemies',n:1000},{id:'k2',g:'Totals',name:'Tide Turner',desc:'Destroy 10,000 enemies',n:10000},{id:'k3',g:'Totals',name:'Hive Ender',desc:'Destroy 50,000 enemies',n:50000},
 {id:'lv25',g:'Totals',name:'Long Haul',desc:'Clear 25 campaign levels',n:25},
 {id:'s10',g:'Classic',name:'Holding the Line',desc:'Reach stage 10 in Classic',n:10},{id:'s25',g:'Classic',name:'Deep Run',desc:'Reach stage 25 in Classic',n:25},{id:'s50',g:'Classic',name:'Endless Tide',desc:'Reach stage 50 in Classic',n:50},
 {id:'hardcore',g:'Classic',name:'Hardcore',desc:'Reach stage 10 in Classic with one life'},
 {id:'c_pluto',g:'Campaign',name:'Homecoming',desc:'Finish Pluto',reward:'Prism ship'},{id:'c_neptune',g:'Campaign',name:'Ice Giant',desc:'Finish Neptune'},
 {id:'a_pluto',g:'Campaign',name:'Top of the Class',desc:'3 stars on every level of Pluto'},{id:'a_neptune',g:'Campaign',name:'Master of Neptune',desc:'3 stars on every level of Neptune'},
 {id:'c_uranus',g:'Campaign',name:'Sideways',desc:'Finish Uranus'},{id:'c_saturn',g:'Campaign',name:'Ring Crosser',desc:'Finish Saturn'},{id:'c_jupiter',g:'Campaign',name:'Storm Chaser',desc:'Finish Jupiter'},
 {id:'a_uranus',g:'Campaign',name:'Master of Uranus',desc:'3 stars on every level of Uranus'},{id:'a_saturn',g:'Campaign',name:'Master of Saturn',desc:'3 stars on every level of Saturn'},{id:'a_jupiter',g:'Campaign',name:'Master of Jupiter',desc:'3 stars on every level of Jupiter'},
 {id:'c_mars',g:'Campaign',name:'Red Planet',desc:'Finish Mars'},{id:'c_moon',g:'Campaign',name:'Earthrise',desc:'Finish Moon & Earth'},{id:'c_venus',g:'Campaign',name:'Evening Star',desc:'Finish Venus'},
 {id:'a_mars',g:'Campaign',name:'Master of Mars',desc:'3 stars on every level of Mars'},{id:'a_moon',g:'Campaign',name:'Master of the Moon',desc:'3 stars on every level of Moon & Earth'},{id:'a_venus',g:'Campaign',name:'Master of Venus',desc:'3 stars on every level of Venus'},
 {id:'c_mercury',g:'Campaign',name:'Messenger',desc:'Finish Mercury'},{id:'c_sun',g:'Campaign',name:'Mission Complete',desc:'Finish The Sun'},
 {id:'a_mercury',g:'Campaign',name:'Master of Mercury',desc:'3 stars on every level of Mercury'},{id:'a_sun',g:'Campaign',name:'Master of the Sun',desc:'3 stars on every level of The Sun'},
 {id:'d7',g:'Daily',name:'Week of Missions',desc:'Complete 7 Daily Missions',n:7},{id:'d30',g:'Daily',name:'Mission Regular',desc:'Complete 30 Daily Missions',n:30},{id:'d100',g:'Daily',name:'Mission Veteran',desc:'Complete 100 Daily Missions',n:100},
 {id:'ds1',g:'Daily',name:'Daily Star',desc:'3 stars on a Daily Mission',n:1},{id:'ds10',g:'Daily',name:'Star Pilot',desc:'3 stars on 10 Daily Missions',n:10},{id:'ds30',g:'Daily',name:'Constellation',desc:'3 stars on 30 Daily Missions',n:30},
 {id:'dstreak',g:'Daily',name:'Daily Streak',desc:'Complete the Daily Mission 7 days in a row',reward:'Midnight theme'},
 {id:'dweek',g:'Daily',name:'Full Week',desc:'3 stars on every weekday\'s mission (Monday–Sunday, any weeks)'}];
// ctx: {mode, cfg, res, L (campaign level)}
function checkAch(S,ctx){ const got=[], give=id=>{ if(!S.ach[id]){ S.ach[id]=Date.now(); got.push(id); } };
  const {mode,cfg,res,L}=ctx;
  if(res){ const s=res.stats;
    if(mode==='campaign') for(const id of s.bossKills) if(BOSS_IDS.includes(id)) give('b_'+id);
    if(s.bossNoHit.length) give('untouch'); if(s.bossFast.length) give('speed');
    if(s.perfectStages>0) give('pstage'); if(s.gPerfect>0) give('pgaunt');
    if(mode==='campaign'&&res.ok&&res.acc>=0.9&&res.volleys>=20) give('sharp');
    if(s.rescues>0) give('rescue'); if(s.wingMax>=3) give('twin'); if(s.diveKillsMax>=10) give('divebomb');
    if(mode==='classic'){ if(res.stage>=10) give('s10'); if(res.stage>=25) give('s25'); if(res.stage>=50) give('s50'); if(res.stage>=10&&cfg.lives===1) give('hardcore'); } }
  if(S.stats.closeCall>=50) give('close');
  if(S.stats.kills>=1000) give('k1'); if(S.stats.kills>=10000) give('k2'); if(S.stats.kills>=50000) give('k3');
  if(LEVELS.filter(L=>campOf(S,L.id).s[0]).length>=25) give('lv25');
  CAMPAIGNS.forEach((C,ci)=>{ if(!C.playable) return; if(campDone(S,ci)) give('c_'+C.id); if(LEVELS.filter(L=>L.ci===ci).every(L=>campStars(S,L.id)>=3)) give('a_'+C.id); });
  if(LEVELS.filter(L=>L.boss&&L.camp==='neptune').every(L=>campStars(S,L.id)>=3)) give('moonwalk');
  if(S.dclears>=7) give('d7'); if(S.dclears>=30) give('d30'); if(S.dclears>=100) give('d100');
  if(S.d3>=1) give('ds1'); if(S.d3>=10) give('ds10'); if(S.d3>=30) give('ds30');
  if(S.dstreak.best>=7) give('dstreak'); if(S.dweek.every(x=>x)) give('dweek');
  return got; }

// ---------- lifetime stats ----------
function addStats(S,res,cfg){ const t=S.stats, s=res.stats; t.games++; t.kills+=s.kills; t.volleys+=s.volleys; t.vhits+=s.vhits; t.ticks+=res.ticks; t.rolls+=s.rolls;
  t.closeCall+=s.closeCall; t.stages+=s.stages; if(cfg&&cfg.mode==='campaign') t.bosses+=s.bossKills.length; }
const bossesBeaten=S=>BOSS_IDS.filter(id=>S.ach['b_'+id]).length;

// ---------- backup (Starling only) ----------
// STARLING1Z.<base64 gzip> where the app can compress, STARLING1.<base64> otherwise. Both decode here (the app inflates Z).
const b64e=str=>{ const u=new TextEncoder().encode(str); let b=''; for(let i=0;i<u.length;i++) b+=String.fromCharCode(u[i]); return btoa(b); };
const b64d=b=>new TextDecoder().decode(Uint8Array.from(atob(b),c=>c.charCodeAt(0)));
function backupPlain(S){ const o=Object.assign({},S); o.run=null; return 'STARLING1.'+b64e(JSON.stringify(o)); }
function parseBackup(text){ const m=/STARLING1\.([A-Za-z0-9+/=]+)/.exec(String(text||'')); if(!m) return null;
  try{ const o=JSON.parse(b64d(m[1])); if(!o||typeof o!=='object'||typeof o.xp!=='number') return null; return o; }catch(e){ return null; } }

// ---------- Arcade contract ----------
// Shared settings live in arcade.v1 (read only, never written). They're applied in memory only.
function readArcade(store){ try{ const a=JSON.parse(store.get(ARCADE_KEY)||'null'); if(!a||typeof a!=='object') return null; return a; }catch(e){ return null; } }
function applyShared(S,a){ if(!a) return S; const o=Object.assign({},S), set=a.set||{}; for(const k of SHARED) if(set[k]!==undefined) o[k]=set[k]; if(typeof a.name==='string') o.name=a.name; return o; }
function summary(S){ const l=levelOf(S.xp), bs=bestStage(S);
  return {v:1,game:GAME_ID,ver:VERSION,level:l,maxLevel:MAXL,xp:S.xp,xpLevel:l,xpNext:xpNext(S),
    ach:ACH.map(a=>[a.name,a.desc,!!S.ach[a.id]]),
    hi:[['Best Classic stage',bs?String(bs):'—'],['Campaign stars',`${totalStars(S)}/${LEVELS.length*3}`],['Bosses defeated',`${bossesBeaten(S)}/${BOSS_IDS.length}`]],
    last:Date.now()}; }
