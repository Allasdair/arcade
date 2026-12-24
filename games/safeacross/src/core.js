// ===================== Safe Across core =====================
// Save, XP and levels, campaign stars and unlocks, records, the Daily, achievements, cosmetics, backup and the Arcade
// contract. No DOM: storage is passed in as {get(key), set(key,value)} so Node tests can run it.
const VERSION='0.1.0', GAME_ID='safeacross', KEY='safeacross.v1', SUMKEY='arcade.summary.safeacross', ARCADE_KEY='arcade.v1';
const MAXL=10, LV=[0,50,150,300,525,825,1225,1725,2375,3175]; // Sweep's first 10 steps: 50,100,150,225,300,400,500,650,800
const levelOf=xp=>{ let l=1; while(l<MAXL&&xp>=LV[l]) l++; return l; };
const SHARED=['appearance','motion','sfx','music','haptics','fullscreen','cb','lefty','lang'];
const DAILY_XP=20, CLASSIC_XP={easy:10,normal:15,hard:22,expert:30};

function defSave(reduced){ return {v:1,xp:0,ach:{},camp:{},campTab:0,
  setup:{diff:'normal',length:'medium',mods:defMods()},
  rec:{classic:{},endless:{rows:0,score:0,rowsMod:0,scoreMod:0}},
  daily:{date:'',scored:false,cleared:false,stars:0,run:null,practice:null},
  dhist:{},dstreak:{cur:0,best:0,last:''},dweek:[0,0,0,0,0,0,0],dclears:0,d3:0,
  ctl:{pad:'off',size:'normal',tap:true},danger:true,
  look:{animal:'hedgehog',side:'summer',traffic:'everyday',hop:'none',win:'none',track:'hopto',sound:'soft'},
  sfx:true,music:true,haptics:true,motion:!reduced,appearance:'system',fullscreen:false,cb:false,lefty:false,lang:'auto',name:'',
  stats:{games:0,home:0,rows:0,littles:0,rivers:0,beetles:0,hops:0,ticks:0},run:null,seenVer:'',bk:{last:0},howto:false}; }
// Old saves missing new fields are filled in from defSave() (one level deep for nested groups)
const NESTED=['setup','rec','daily','dstreak','ctl','look','stats','bk'];
function loadSave(raw,reduced){ const d=defSave(reduced); let s=null; try{ s=raw?JSON.parse(raw):null; }catch(e){ s=null; }
  if(!s||typeof s!=='object') return d;
  for(const k in d){ if(s[k]===undefined) continue;
    if(NESTED.includes(k)&&s[k]&&typeof s[k]==='object'&&!Array.isArray(s[k])) d[k]=Object.assign(d[k],s[k]); else d[k]=s[k]; }
  d.setup.mods=Object.assign(defMods(),d.setup.mods||{}); if(!DIFFS[d.setup.diff]) d.setup.diff='normal'; if(!LENGTHS[d.setup.length]) d.setup.length='medium';
  d.rec.endless=Object.assign(defSave().rec.endless,d.rec.endless||{}); if(!d.rec.classic) d.rec.classic={};
  if(!Array.isArray(d.dweek)||d.dweek.length!==7) d.dweek=[0,0,0,0,0,0,0];
  if(d.run&&(!d.run.st||d.run.mode==='campaign'&&!LEVEL_BY[d.run.lid])) d.run=null;
  return d; }

// ---------- cosmetics: looks and sounds only; every animal plays exactly the same ----------
const COS={
 animal:[{id:'hedgehog',name:'Hedgehog'},{id:'duck',name:'Duck'},{id:'rabbit',name:'Rabbit',lvl:2},{id:'squirrel',name:'Squirrel',lvl:4},{id:'cat',name:'Cat',lvl:6},{id:'badger',name:'Badger',lvl:8},{id:'penguin',name:'Penguin',lvl:10},
   {id:'fox',name:'Fox',req:'c_village'},{id:'otter',name:'Otter',req:'c_riverside'},{id:'raccoon',name:'Raccoon',req:'c_city'},{id:'tortoise',name:'Tortoise',req:'lw150'},{id:'redpanda',name:'Red Panda',stars:135},{id:'frog',name:'Frog',secret:true,rivers:100}],
 side:[{id:'summer',name:'Summer'},{id:'autumn',name:'Autumn',lvl:3},{id:'snow',name:'Snow',lvl:5},{id:'blossom',name:'Blossom',stars:30},{id:'moonlit',name:'Moonlit',req:'lw60'},{id:'paper',name:'Paper',lvl:9}],
 traffic:[{id:'everyday',name:'Everyday'},{id:'toybox',name:'Toy Box',lvl:5},{id:'vintage',name:'Vintage',stars:75},{id:'farmshow',name:'Farm Show',req:'r5k'}],
 hop:[{id:'none',name:'None'},{id:'dust',name:'Dust',lvl:3},{id:'petals',name:'Petals',lvl:7},{id:'splashes',name:'Splashes',req:'stones'}],
 win:[{id:'none',name:'None'},{id:'confetti',name:'Confetti',lvl:4},{id:'fireflies',name:'Fireflies',lvl:8},{id:'fireworks',name:'Fireworks',req:'d7'}],
 track:[{id:'hopto',name:'Hop To It'},{id:'daylight',name:'Daylight'},{id:'riverside',name:'Riverside',lvl:7}],
 sound:[{id:'soft',name:'Soft'},{id:'chip',name:'Chiptune',lvl:6}]};
const COS_KINDS=[['animal','Animal'],['side','Countryside'],['traffic','Traffic'],['hop','Hop effect'],['win','Win effect'],['track','Music'],['sound','Sound pack']];
const LITTLE={hedgehog:'hoglets',duck:'ducklings',rabbit:'kits',squirrel:'kits',cat:'kittens',badger:'cubs',penguin:'chicks',fox:'cubs',otter:'pups',raccoon:'kits',tortoise:'hatchlings',redpanda:'cubs',frog:'froglets'};
const owned=(S,it)=>(!it.lvl||levelOf(S.xp)>=it.lvl)&&(!it.req||!!S.ach[it.req])&&(!it.stars||totalStars(S)>=it.stars)&&(!it.rivers||S.stats.rivers>=it.rivers);
const findCos=(kind,id)=>COS[kind].find(c=>c.id===id)||COS[kind][0];
const allCos=S=>COS_KINDS.flatMap(([k])=>COS[k]).filter(it=>!it.secret||owned(S,it));
function rewardsAt(level){ const o=[]; for(const [k,n] of COS_KINDS) for(const it of COS[k]) if(it.lvl===level) o.push([it.name,n]); return o; }
// what's newly owned after a result (levels, achievements, stars and rivers alike)
const ownedIds=S=>COS_KINDS.flatMap(([k])=>COS[k].filter(it=>owned(S,it)).map(it=>k+':'+it.id));

// ---------- XP ----------
function addXP(S,n){ const before=levelOf(S.xp); S.xp+=Math.max(0,Math.round(n)); return {xp:Math.round(n),before,after:levelOf(S.xp)}; }
const xpNext=S=>{ const l=levelOf(S.xp); return l>=MAXL?null:LV[l]; };

// ---------- the outcome of a run ----------
function resultOf(st){ const W=worldFor(st.cfg), s=st.stats, ok=st.phase==='done';
  return {ok,score:scoreOf(st),ticks:st.clock,lost:s.lost,lives:st.lives,littles:st.got.length,total:W.littles.length,rows:st.max,hops:s.hops,back:s.back,beetles:s.beetles,allBeetles:ok&&W.pickups.filter(p=>p.k==='beetle').length,rafts:s.rafts,rivers:s.rivers,flash:s.flash,runMax:Math.max(s.runMax,s.run),how:st.how}; }
const underPar=(res,par)=>res.ok&&res.ticks<=par*60;

// ---------- campaign: stars build up across attempts ----------
const campOf=(S,id)=>S.camp[id]||{s:[0,0,0],best:0,tries:0};
const campStars=(S,id)=>campOf(S,id).s.reduce((a,b)=>a+b,0);
const totalStars=S=>LEVELS.reduce((a,L)=>a+campStars(S,L.id),0);
const campDone=(S,ci)=>!!campOf(S,lastLevelId(ci)).s[0];
const campUnlocked=(S,ci)=>ci===0||campDone(S,ci-1);
function unlocked(S,id){ const L=LEVEL_BY[id]; if(!campUnlocked(S,L.ci)) return false; return L.n===1||!!campOf(S,CAMPAIGNS[L.ci].code+(L.n-1)).s[0]; }
function starsEarned(L,res){ return [res.ok?1:0,res.ok&&res.lost===0?1:0,(L.quiet?res.ok&&res.hops<=levelPar(L):L.twist==='noback'?res.ok&&res.back===0:underPar(res,levelPar(L)))?1:0]; }
// [pattern, value] so the screens can translate it
function starText(L,i){ return i===0?['Get home with every little one']:i===1?['No lives lost']:L.quiet?['Home within {0} hops',levelPar(L)]:L.twist==='noback'?['Never hop backwards']:['Home within {0}',fmtTime(levelPar(L))]; }
function campaignResult(S,L,res){ const earned=starsEarned(L,res), c=campOf(S,L.id), fresh=[]; let xp=0; const before=campDone(S,L.ci); c.tries=(c.tries||0)+1;
  earned.forEach((e,i)=>{ if(e&&!c.s[i]){ c.s[i]=1; fresh.push(i); xp+=STAR_XP[L.ci]; } });
  if(res.ok){ const v=L.quiet?res.hops:res.ticks; c.best=c.best?Math.min(c.best,v):v; } S.camp[L.id]=c;
  const finished=!before&&campDone(S,L.ci); if(finished) xp+=CAMP_XP[L.ci];
  return {earned,fresh,stars:campStars(S,L.id),xp,finished}; }
function nextLevel(S){ for(const L of LEVELS) if(unlocked(S,L.id)&&!campOf(S,L.id).s[0]) return L; for(const L of LEVELS) if(unlocked(S,L.id)&&campStars(S,L.id)<3) return L; return null; }

// ---------- Classic: best score and time per difficulty × length; runs with modifiers keep their own ----------
const recKey=(diff,length,plain)=>diff+'-'+length+(plain?'':'+');
const recOf=(S,diff,length,plain)=>S.rec.classic[recKey(diff,length,plain!==false)]||{score:0,ticks:0,runs:0,home:0};
const endlessXP=rows=>Math.min(60,Math.floor(rows/20)*5);
function classicResult(S,cfg,res){ const plain=isPlain(cfg.mods);
  if(cfg.endless){ const r=S.rec.endless, a=plain?'rows':'rowsMod', b=plain?'score':'scoreMod', newBest=res.rows>r[a]; r[a]=Math.max(r[a],res.rows); r[b]=Math.max(r[b],res.score); return {plain,newBest,best:r[a],xp:endlessXP(res.rows),stars:null}; }
  const k=recKey(cfg.diff,cfg.length,plain), r=Object.assign({},recOf(S,cfg.diff,cfg.length,plain)); r.runs++; let newBest=false, newTime=false, xp=0;
  if(res.ok){ r.home++; if(res.score>r.score){ r.score=res.score; newBest=true; } if(!r.ticks||res.ticks<r.ticks){ r.ticks=res.ticks; newTime=true; } xp=Math.round(CLASSIC_XP[cfg.diff]*(cfg.length==='short'?.5:1)); }
  S.rec.classic[k]=r; return {plain,newBest,newTime,best:r.score,xp,stars:[res.ok?1:0,res.ok&&!res.lost?1:0,underPar(res,parOf(cfg))?1:0]}; }

// ---------- the Daily: one scored attempt, saved and resumable; then unlimited practice ----------
function dailyFor(S,date){ if(S.daily.date!==date) S.daily={date,scored:false,cleared:false,stars:0,run:null,practice:null}; return S.daily; }
const dailyStars=(date,res)=>[res.ok?1:0,res.ok&&!res.lost?1:0,underPar(res,parOf(dailyCfg(date)))?1:0];
function dailyResult(S,date,res,today){ const d=dailyFor(S,date); if(d.scored) return null; const st=dailyStars(date,res), stars=st.reduce((a,b)=>a+b,0);
  Object.assign(d,{scored:true,cleared:res.ok,stars,sv:st,score:res.score,ticks:res.ticks,littles:res.littles,run:null});
  S.dhist[date]={ok:res.ok,stars,score:res.score,ticks:res.ticks}; const keys=Object.keys(S.dhist).sort(); while(keys.length>7) delete S.dhist[keys.shift()];
  let xp=0;
  if(res.ok){ S.dclears=(S.dclears||0)+1; xp=DAILY_XP*(date===today?2:1); if(stars===3){ S.d3=(S.d3||0)+1; S.dweek[weekdayOf(date)]=1; }
    const n=dayNum(date), last=S.dstreak.last?dayNum(S.dstreak.last):-99;
    if(n>last){ S.dstreak.cur=n===last+1?S.dstreak.cur+1:1; S.dstreak.last=date; S.dstreak.best=Math.max(S.dstreak.best,S.dstreak.cur); } }
  return {stars:st,xp,ok:res.ok}; }
function streakNow(S,today){ const last=S.dstreak.last?dayNum(S.dstreak.last):-99; if(dayNum(today)-last>1) S.dstreak.cur=0; return S.dstreak.cur; }
const dailyLabel=date=>{ const D=DAILY_DAYS[weekdayOf(date)]; return [LENGTHS[D.length].name,DIFFS[D.diff].name,COUNTRY[D.country].name].concat(D.night?['Night']:[]); };
// e.g. Safe Across Daily · Wed 23 Dec · Rivers · 1:18 · 4 little ones · ★★★
function shareLine(date,d){ const [,mo,dd]=date.split('-').map(Number), D=DAILY_DAYS[weekdayOf(date)], n=d.stars;
  return `Safe Across Daily · ${WD[weekdayOf(date)]} ${dd} ${MON[mo-1]} · ${COUNTRY[D.country].name} · ${d.cleared?fmtTime(d.ticks/60):'not home yet'} · ${d.littles} little one${d.littles===1?'':'s'} · ${'★'.repeat(n)}${'☆'.repeat(3-n)}`; }

// ---------- achievements (30) ----------
const ACH=[
 ...DIFF_IDS.map(k=>({id:'h_'+k,g:'Difficulty',name:{easy:'Sunday Stroll',normal:'Well Travelled',hard:'Streetwise',expert:'Nerves of Steel'}[k],desc:`Get home on ${DIFFS[k].name}`})),
 ...DIFF_IDS.map(k=>({id:'n_'+k,g:'Difficulty',name:{easy:'Not a Scratch',normal:'Clean Paws',hard:'Light on Your Feet',expert:'Untouchable'}[k],desc:`Get home on ${DIFFS[k].name} with no lives lost`})),
 {id:'look',g:'Skill',name:'Look Both Ways',desc:'Get home without hopping backwards'},
 {id:'gap',g:'Skill',name:'Mind the Gap',desc:'Cross 5 lanes without resting'},
 {id:'stones',g:'Skill',name:'Stepping Stones',desc:'Ride 10 rafts in one crossing',reward:'Splashes'},
 {id:'aboard',g:'Skill',name:'All Aboard',desc:'Cross a railway while its lights flash'},
 {id:'feast',g:'Skill',name:'Beetle Feast',desc:'Collect every beetle in a crossing (at least 2)'},
 {id:'light',g:'Skill',name:'Travelling Light',desc:'Get home on Hard with pickups off'},
 {id:'l50',g:'Totals',name:'Full Basket',desc:'Bring 50 little ones home',n:50},{id:'l500',g:'Totals',name:'Head Count',desc:'Bring 500 little ones home',n:500},
 {id:'r1k',g:'Totals',name:'Out and About',desc:'Cross 1,000 rows',n:1000},{id:'r5k',g:'Totals',name:'Seasoned Walker',desc:'Cross 5,000 rows',n:5000,reward:'Farm Show'},{id:'r20k',g:'Totals',name:'Round the World',desc:'Cross 20,000 rows',n:20000},
 {id:'lw60',g:'The Long Way Home',name:'Early Riser',desc:'Reach 60 rows in The Long Way Home',n:60,reward:'Moonlit'},{id:'lw150',g:'The Long Way Home',name:'Slow and Steady',desc:'Reach 150 rows in The Long Way Home',n:150,reward:'Tortoise'},
 {id:'c_village',g:'Campaign',name:'Village Green',desc:'Finish Village',reward:'Fox'},{id:'c_riverside',g:'Campaign',name:'River Crossing',desc:'Finish Riverside',reward:'Otter'},{id:'c_city',g:'Campaign',name:'City Limits',desc:'Finish City Edge',reward:'Raccoon'},
 {id:'a_village',g:'Campaign',name:'Pride of the Village',desc:'3 stars on every Village level'},{id:'a_riverside',g:'Campaign',name:'King of the River',desc:'3 stars on every Riverside level'},{id:'a_city',g:'Campaign',name:'Talk of the Town',desc:'3 stars on every City Edge level'},
 {id:'d7',g:'Daily',name:'Regular Route',desc:'Clear 7 Dailies',n:7,reward:'Fireworks'},{id:'d30',g:'Daily',name:'Creature of Habit',desc:'Clear 30 Dailies',n:30},{id:'dstreak',g:'Daily',name:'Seven in a Row',desc:'Clear the Daily 7 days in a row',n:7}];
function checkAch(S,ctx){ const got=[], give=id=>{ if(!S.ach[id]){ S.ach[id]=Date.now(); got.push(id); } }, {mode,cfg,res}=ctx;
  if(res){ const scored=mode!=='practice', quiet=cfg&&cfg.quiet;
    if(res.ok&&mode==='classic'){ give('h_'+cfg.diff); if(!res.lost) give('n_'+cfg.diff); if(cfg.diff==='hard'&&!cfg.pickups) give('light'); }
    if(scored&&!quiet){ if(res.ok&&res.back===0) give('look'); if(res.runMax>=5) give('gap'); if(res.rafts>=10) give('stones'); if(res.flash>0) give('aboard'); if(res.ok&&cfg.pickups&&res.allBeetles>=2&&res.beetles>=res.allBeetles) give('feast'); }
    if(cfg&&cfg.endless){ if(res.rows>=60) give('lw60'); if(res.rows>=150) give('lw150'); } }
  if(S.stats.littles>=50) give('l50'); if(S.stats.littles>=500) give('l500'); if(S.stats.rows>=1000) give('r1k'); if(S.stats.rows>=5000) give('r5k'); if(S.stats.rows>=20000) give('r20k');
  CAMPAIGNS.forEach((C,ci)=>{ if(campDone(S,ci)) give('c_'+C.id); if(LEVELS.filter(L=>L.ci===ci).every(L=>campStars(S,L.id)>=3)) give('a_'+C.id); });
  if(S.dclears>=7) give('d7'); if(S.dclears>=30) give('d30'); if(S.dstreak.best>=7) give('dstreak');
  return got; }

// ---------- lifetime stats (little ones count once they're home; in The Long Way Home, as soon as they're found) ----------
function addStats(S,res,cfg){ const t=S.stats; t.games++; if(res.ok) t.home++; t.rows+=res.rows; t.rivers+=res.rivers; t.beetles+=res.beetles; t.hops+=res.hops; t.ticks+=res.ticks; if(res.ok||cfg.endless) t.littles+=res.littles; }

// ---------- backup (Safe Across only) ----------
// SAFEACROSS1Z.<base64 gzip> where the app can compress, SAFEACROSS1.<base64> otherwise. Both decode here (the app inflates Z).
const b64e=str=>{ const u=new TextEncoder().encode(str); let b=''; for(let i=0;i<u.length;i++) b+=String.fromCharCode(u[i]); return btoa(b); };
const b64d=b=>new TextDecoder().decode(Uint8Array.from(atob(b),c=>c.charCodeAt(0)));
function backupPlain(S){ const o=Object.assign({},S); o.run=null; return 'SAFEACROSS1.'+b64e(JSON.stringify(o)); }
function parseBackup(text){ const m=/SAFEACROSS1\.([A-Za-z0-9+/=]+)/.exec(String(text||'')); if(!m) return null;
  try{ const o=JSON.parse(b64d(m[1])); if(!o||typeof o!=='object'||typeof o.xp!=='number') return null; return o; }catch(e){ return null; } }

// ---------- Arcade contract ----------
// Shared settings live in arcade.v1 (read only, never written). They're applied in memory only.
function readArcade(store){ try{ const a=JSON.parse(store.get(ARCADE_KEY)||'null'); if(!a||typeof a!=='object') return null; return a; }catch(e){ return null; } }
function applyShared(S,a){ if(!a) return S; const o=Object.assign({},S), set=a.set||{}; for(const k of SHARED) if(set[k]!==undefined) o[k]=set[k]; if(typeof a.name==='string') o.name=a.name; return o; }
function summary(S){ const l=levelOf(S.xp), b=Math.max(S.rec.endless.rows,S.rec.endless.rowsMod);
  return {v:1,game:GAME_ID,ver:VERSION,level:l,maxLevel:MAXL,xp:S.xp,xpLevel:l,xpNext:xpNext(S),
    ach:ACH.map(a=>[a.name,a.desc,!!S.ach[a.id]]),
    hi:[['Crossings',String(S.stats.home)],['Campaign stars',`${totalStars(S)}/${LEVELS.length*3}`],['Best Long Way Home',b?`${b} rows`:'—']],
    last:Date.now()}; }
