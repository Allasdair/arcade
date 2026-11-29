// ===================== Forage core =====================
// Save, XP and levels, hints, records, stars, Classic, campaign, the Daily, achievements, cosmetics, backup and the
// Arcade contract. No DOM: storage is passed in, so Node tests can run it.
const VERSION='0.1.0', GAME_ID='forage', KEY='forage.v1', SUMKEY='arcade.summary.forage', ARCADE_KEY='arcade.v1';
const MAXL=10, LVXP=[0,50,150,300,525,825,1225,1725,2375,3175]; // Sweep's first 10 steps: 50,100,150,225,300,400,500,650,800
const levelOf=xp=>{ let l=1; while(l<MAXL&&xp>=LVXP[l]) l++; return l; };
const SHARED=['appearance','motion','sfx','music','haptics','fullscreen','cb','lefty','lang'];
const HINT_CAP=5, HINT_MAX=99;
const TIMERS=[90,180,240,300,0]; // Classic timer choices (seconds; 0 = Untimed, Zen)
const MODS=[{id:'seedlings',name:'Seedlings',x:1,desc:'2-letter words count (1 point)'},
 {id:'longroots',name:'Long roots',x:1.2,desc:'Minimum length 4'},
 {id:'sunset',name:'Sunset',x:1.4,desc:'The timer is halved'},
 {id:'golden',name:'Golden stones',x:1,desc:'3 gold stones double a word\'s score'},
 {id:'overgrowth',name:'Overgrowth',x:1.25,desc:'Every 30 s, 3 unused stones change letter'},
 {id:'thorns',name:'Thorns',x:1.15,desc:'An invalid word costs 3 seconds'}];
const MOD_CAP=3;
const DIFF={easy:{name:'Easy',xp:10},normal:{name:'Normal',xp:15},hard:{name:'Hard',xp:22},expert:{name:'Expert',xp:30}};

function defSave(reduced){ return {v:1,xp:0,ach:{},camp:{},campTab:0,hints:HINT_CAP,hintDate:'',
  setup:{n:4,time:-1,seedlings:false,longroots:false,sunset:false,golden:false,overgrowth:false,thorns:false},
  rec:{cl:{},longest:'',cur:0,bestStreak:0,played:0,clears:0},
  tot:{words:0,rare:0,maxLen:0,rounds:0,clean:0,half:0,sunset:0,best:{4:0,5:0,6:0}},
  daily:{date:'',scored:false,cleared:false,stars:0,score:0,words:0,longest:0,pct:0,n:0,run:null,practice:null},
  dhist:{},dstreak:{cur:0,best:0,last:''},dweek:[0,0,0,0,0,0,0],dclears:0,d3:0,
  look:{stones:'pebbles',ground:'forest',trace:'vine',timer:'sun',basket:'wicker',track:'hedgerow',sound:'wood'},
  prefs:{input:'both',release:true,large:false,showWord:true,rotate:false,speed:'normal',contrast:false,thick:false},
  sfx:true,music:true,haptics:true,motion:!reduced,appearance:'system',fullscreen:false,cb:false,lefty:false,lang:'auto',name:'',
  run:null,seenVer:'',bk:{last:0},howto:false}; }
const NESTED=['setup','rec','tot','daily','dstreak','look','prefs','bk'];
// Old saves missing new fields are filled in from defSave() (one level deep for nested groups)
function loadSave(raw,reduced){ const d=defSave(reduced); let s=null; try{ s=raw?JSON.parse(raw):null; }catch(e){ s=null; }
  if(!s||typeof s!=='object') return d;
  for(const k in d){ if(s[k]===undefined) continue;
    if(NESTED.includes(k)&&s[k]&&typeof s[k]==='object'&&!Array.isArray(s[k])) d[k]=Object.assign(d[k],s[k]); else d[k]=s[k]; }
  if(!d.tot.best||typeof d.tot.best!=='object') d.tot.best={4:0,5:0,6:0};
  if(!Array.isArray(d.dweek)||d.dweek.length!==7) d.dweek=[0,0,0,0,0,0,0];
  return d; }

// ---------- Classic ----------
// the timer in effect: the grid's default (-1), a choice, or untimed (0); Sunset halves a timed round
const classicTime=s=>{ const t=s.time<0?DEF_TIME[s.n]:s.time; return t&&s.sunset?Math.round(t/2):t; };
const classicMinLen=s=>s.longroots?4:s.seedlings?2:3;
const classicDiff=s=>s.n===6&&s.longroots?'expert':s.n===6?'hard':s.n===5?'normal':'easy';
function classicMult(s){ let x=1; if(s.longroots&&s.n!==6) x*=1.2; if(s.sunset&&classicTime(s)) x*=1.4; if(s.overgrowth) x*=1.25; if(s.thorns&&classicTime(s)) x*=1.15;
  return Math.min(MOD_CAP,Math.round(x*100)/100); }
// the clear (for XP): this % of the grid's common points, from the casual bot (tools/grade.js)
function clearPct(s){ const t=classicTime(s), ml=s.longroots?4:3, k=`${s.n}|${ml}|${t}`; if(typeof CLEAR_PCT!=='undefined'&&CLEAR_PCT[k]!=null) return CLEAR_PCT[k];
  // a time between the graded ones: the nearest graded time
  if(typeof CLEAR_PCT!=='undefined'){ let best=null, bd=1e9; for(const kk in CLEAR_PCT){ const [n,m,tt]=kk.split('|').map(Number); if(n!==s.n||m!==ml||(!tt)!==(!t)) continue; const d=Math.abs(tt-t); if(d<bd){ bd=d; best=CLEAR_PCT[kk]; } } if(best!=null) return best; }
  return 25; }
function classicCfg(setup,seed){ return {n:setup.n,minLen:classicMinLen(setup),time:classicTime(setup),gold:!!setup.golden,overgrowth:!!setup.overgrowth,thorns:!!setup.thorns,seed}; }
// XP: the difficulty (Easy 10, Normal 15, Hard 22, Expert 30) × the modifiers (capped at ×3), if the round clears.
// Untimed rounds earn half; assisted rounds earn half; a round that doesn't clear earns nothing.
function classicXP(setup,cleared,assisted){ if(!cleared) return 0; let x=DIFF[classicDiff(setup)].xp*classicMult(setup); if(!classicTime(setup)) x/=2; if(assisted) x/=2; return Math.round(x); }
const clKey=s=>`${s.n}|${classicTime(s)}`;
const clRec=(S,k)=>S.rec.cl[k]||(S.rec.cl[k]={played:0,clears:0,best:0,words:0,pct:0});
function classicResult(S,setup,st,assisted){ const rs=roundStats(st), need=clearPct(setup), cleared=rs.pct>=need, r=clRec(S,clKey(setup)), recs=[];
  r.played++; S.rec.played++;
  if(st.score>r.best){ if(r.best) recs.push('score'); r.best=st.score; } const nw=st.found.length; if(nw>r.words){ if(r.words) recs.push('words'); r.words=nw; }
  if(rs.pct>r.pct){ if(r.pct) recs.push('pct'); r.pct=rs.pct; }
  const lw=longestOf(st); if(lw.length>S.rec.longest.length||(lw.length===S.rec.longest.length&&lw&&lw<S.rec.longest)){ if(S.rec.longest&&lw.length>S.rec.longest.length) recs.push('longest'); S.rec.longest=lw; }
  if(cleared){ r.clears++; S.rec.clears++; S.rec.cur++; S.rec.bestStreak=Math.max(S.rec.bestStreak,S.rec.cur); } else S.rec.cur=0;
  return {cleared,need,pct:rs.pct,xp:classicXP(setup,cleared,assisted),recs}; }
// an abandoned or restarted Classic round counts as a loss for the clear streak
function classicAbandon(S,setup){ const r=clRec(S,clKey(setup)); r.played++; S.rec.played++; S.rec.cur=0; }
const longestOf=st=>st.found.reduce((a,f)=>f.w.length>a.length||(f.w.length===a.length&&f.w<a)?f.w:a,'');

// A round replaced before it ends (Restart, or another round started) counts as a loss: Restart deals a new grid, so it
// can't be used to learn the words and replay them. Classic: a loss for the clear streak; campaign: a failed attempt.
// A round where nothing was traced yet costs nothing.
function abandonRound(S,run){ if(!run||!run.st||run.st.over) return false; if(!(run.started||run.st.found.length||run.st.bad)) return false;
  if(run.mode==='classic') classicAbandon(S,run.setup); else if(run.mode==='campaign'){ const c=campOf(S,run.lid); c.tries=(c.tries||0)+1; S.camp[run.lid]=c; }
  return true; }

// ---------- cosmetics ----------
// Accessibility (high-contrast stones, large tiles, a thicker trace) is never locked: those are settings.
const COS={
 stones:[{id:'pebbles',name:'River pebbles'},{id:'wood',name:'Wooden discs',lvl:2},{id:'leaves',name:'Leaves',lvl:9},{id:'pixel',name:'Pixel',req:'dweek'},{id:'paper',name:'Paper',stars:30},{id:'neon',name:'Neon',req:'s6'}],
 ground:[{id:'forest',name:'Forest floor'},{id:'meadow',name:'Meadow',lvl:3},{id:'autumn',name:'Autumn',lvl:10},{id:'snow',name:'Snow',stars:100},{id:'night',name:'Night',stars:135}],
 trace:[{id:'vine',name:'Vine'},{id:'ink',name:'Ink',lvl:5},{id:'fireflies',name:'Fireflies',stars:60},{id:'plain',name:'Plain',req:'w1000'}],
 timer:[{id:'sun',name:'Sun arc'},{id:'bar',name:'Hourglass bar',lvl:6},{id:'ring',name:'Ring',req:'half'}],
 basket:[{id:'wicker',name:'Wicker'},{id:'satchel',name:'Satchel',lvl:4},{id:'jar',name:'Jar',req:'clean'}],
 track:[{id:'hedgerow',name:'Hedgerow'},{id:'stillwater',name:'Stillwater',lvl:7},{id:'daylight',name:'Daylight',req:'dstar1'}],
 sound:[{id:'wood',name:'Wood'},{id:'soft',name:'Soft',lvl:8},{id:'chip',name:'Chiptune',req:'rare25'}]};
const COS_KINDS=[['stones','Stones'],['ground','Ground'],['trace','Trace style'],['timer','Timer'],['basket','Basket'],['track','Music'],['sound','Sound pack']];
const owned=(S,it)=>(!it.lvl||levelOf(S.xp)>=it.lvl)&&(!it.req||!!S.ach[it.req])&&(!it.stars||totalStars(S)>=it.stars);
const findCos=(kind,id)=>COS[kind].find(c=>c.id===id)||COS[kind][0];
function rewardsAt(level){ const o=[]; for(const [k,n] of COS_KINDS) for(const it of COS[k]) if(it.lvl===level) o.push(`${it.name} (${n.toLowerCase()})`); return o; }
const STARTER='River pebbles, Forest floor, Vine trace, Sun arc timer, Wicker basket, Hedgerow music, Wood sounds';
const starUnlocks=()=>COS_KINDS.flatMap(([k,n])=>COS[k].filter(it=>it.stars).map(it=>({stars:it.stars,text:`${it.name} (${n.toLowerCase()})`}))).sort((a,b)=>a.stars-b.stars);

// ---------- hints: refilled daily to 5, +1 per level-up, earned extras stack to 99 ----------
function refreshHints(S,today){ if(S.hintDate!==today){ S.hints=Math.max(S.hints||0,HINT_CAP); S.hintDate=today; } return S.hints; }
function useHint(S){ if(S.hints<=0) return false; S.hints--; return true; }

// ---------- XP ----------
function addXP(S,n){ const before=levelOf(S.xp); S.xp+=Math.max(0,Math.round(n)); const after=levelOf(S.xp), rewards=[];
  for(let l=before+1;l<=after;l++) rewards.push(...rewardsAt(l));
  const ups=after-before; if(ups>0) S.hints=Math.min(HINT_MAX,(S.hints||0)+ups);
  return {xp:Math.round(n),before,after,rewards,hints:ups}; }
const xpNext=S=>{ const l=levelOf(S.xp); return l>=MAXL?null:LVXP[l]; };

// ---------- campaign ----------
// Each level has one goal and three rising targets; stars build up across attempts. An assisted round (a hint) can
// still clear the level (★1) but can't earn ★2 or ★3 for that attempt.
const CAMP_XP=[{xp:6,bonus:75},{xp:10,bonus:150},{xp:15,bonus:225}];
const campOf=(S,id)=>S.camp[id]||{c:0,s:[0,0,0],tries:0};
const campStars=(S,id)=>campOf(S,id).s.reduce((a,b)=>a+b,0);
const totalStars=S=>typeof LEVELS==='undefined'?0:LEVELS.reduce((a,L)=>a+campStars(S,L.id),0);
const campCleared=(S,id)=>!!campOf(S,id).c;
const campDone=(S,c)=>campCleared(S,LEVELS.find(L=>L.camp===c&&L.n===15).id);
const campOpen=(S,c)=>c===0||campDone(S,c-1);
const unlocked=(S,Lv)=>campOpen(S,Lv.camp)&&(Lv.n===1||campCleared(S,LEVELS.find(L=>L.camp===Lv.camp&&L.n===Lv.n-1).id));
const levelById=id=>LEVELS.find(L=>L.id===id);
// the round config and the generator spec for a level: a fresh random grid every attempt, one that supports the goal
function levelCfg(Lv,seed){ return {n:Lv.grid,minLen:3,time:Lv.time,gold:Lv.twist==='gold',moss:Lv.twist==='moss',overgrowth:Lv.twist==='og',basket:Lv.goal.k==='basket',seed,goal:Lv.goal}; }
function levelSpec(Lv){ const s=genSpec(levelCfg(Lv,'')); if(Lv.goal.k==='full'){ s.floor=0; s.ok=fullOk(Lv.grid); } else s.ok=(sol,st)=>goalOk(Lv.goal,sol,st); return s; }
// build a level's round from a generated grid (Full Basket: its target words)
function levelRound(Lv,seed,grid){ const cfg=levelCfg(Lv,seed); if(Lv.goal.k==='full') cfg.full=fullWords(grid.sol); return newRound(cfg,grid); }
function levelStars(Lv,st,assisted){ const s=goalStars(st,Lv.goal); return [s[0],assisted?0:s[1],assisted?0:s[2]]; }
function campaignResult(S,Lv,st,assisted){ const c=campOf(S,Lv.id), C=CAMP_XP[Lv.camp], wasDone=campDone(S,Lv.camp), fresh=[]; let xp=0;
  const earned=levelStars(Lv,st,assisted), won=!!earned[0]; c.tries=(c.tries||0)+1; if(won) c.c=1;
  earned.forEach((e,i)=>{ if(e&&!c.s[i]){ c.s[i]=1; fresh.push(i); xp+=C.xp; } });
  S.camp[Lv.id]=c; const finished=!wasDone&&campDone(S,Lv.camp); if(finished) xp+=C.bonus;
  return {earned,fresh,stars:campStars(S,Lv.id),xp,finished,won}; }

// ---------- Daily ----------
const dailyPct=wd=>(typeof DAILY_PCT!=='undefined'&&DAILY_PCT[wd])||[25,40,55];
function dailyCfg(date){ const D=dailySpec(date); return {n:D.n,minLen:D.minLen,time:D.time,gold:D.gold,seed:D.seed,wd:D.wd,date,pct:dailyPct(D.wd)}; }
// practice: random grids with the same setup, never today's
function practiceCfg(date,seed){ const c=dailyCfg(date); c.seed=seed; c.practice=true; return c; }
function dailyFor(S,date){ if(S.daily.date!==date) S.daily={date,scored:false,cleared:false,stars:0,score:0,words:0,longest:0,pct:0,n:0,run:null,practice:null}; return S.daily; }
const dailyStarsOf=(pct,wd)=>dailyPct(wd).map(p=>pct>=p?1:0);
// The one scored attempt. Ending it early ("End attempt") uses it up too.
function dailyResult(S,date,st,today){ const d=dailyFor(S,date); if(d.scored) return null; const cfg=dailyCfg(date), rs=roundStats(st);
  const stars=dailyStarsOf(rs.pct,cfg.wd), n=stars.reduce((a,b)=>a+b,0), won=!!stars[0], lw=longestOf(st);
  Object.assign(d,{scored:true,cleared:won,stars:n,score:st.score,words:st.found.length,longest:lw.length,pct:rs.pct,n:cfg.n,run:null});
  S.dhist[date]={won,stars:n,score:st.score,words:st.found.length,pct:rs.pct}; const keys=Object.keys(S.dhist).sort(); while(keys.length>7) delete S.dhist[keys.shift()];
  let xp=0;
  if(won){ S.dclears=(S.dclears||0)+1; xp=20*(date===today?2:1); if(n===3) S.d3=(S.d3||0)+1;
    const k=dayNum(date), last=S.dstreak.last?dayNum(S.dstreak.last):-99;
    if(k!==last){ S.dstreak.cur=k===last+1?S.dstreak.cur+1:1; S.dstreak.last=date; S.dstreak.best=Math.max(S.dstreak.best,S.dstreak.cur); }
    if(n===3) S.dweek[weekdayOf(date)]=1; }
  return {stars,xp,won,pct:rs.pct}; }
function streakNow(S,today){ const last=S.dstreak.last?dayNum(S.dstreak.last):-99; if(dayNum(today)-last>1) S.dstreak.cur=0; return S.dstreak.cur; }
const WD=['Sun','Mon','Tue','Wed','Thu','Fri','Sat'];
const fmtNum=n=>String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g,',');
const fmtClock=ms=>{ const s=Math.max(0,Math.floor(ms/1000)); return Math.floor(s/60)+':'+String(s%60).padStart(2,'0'); };
// The share line: no letters and no words
function shareLine(date,d){ const n=d.n||dailySpec(date).n, k=d.stars||0;
  return [`Forage · ${WD[weekdayOf(date)]} ${date} · ${n}×${n}`,`${'★'.repeat(k)}${'☆'.repeat(3-k)} · ${d.score} pts · ${d.words} words · longest ${d.longest}`].join('\n'); }

// ---------- achievements ----------
const ACH=[
 ...[100,1000,5000,20000].map(n=>({id:'w'+n,g:'Gathering',name:{100:'Pocketful',1000:'Basketful',5000:'Harvester',20000:'Forest Keeper'}[n],desc:`Find ${fmtNum(n)} words`,n,reward:n===1000?'Plain trace':''})),
 ...[7,8,9,10].map(L=>({id:'len'+L,g:'Gathering',name:{7:'Tall Stem',8:'Deep Root',9:'Old Growth',10:'Giant Redwood'}[L],desc:L<10?`Find a word of ${L} letters`:'Find a word of 10 letters or more',L})),
 {id:'rare25',g:'Gathering',name:'Rare Finds',desc:'Find 25 words outside the everyday list',n:25,reward:'Chiptune sounds'},
 {id:'s4',g:'Rounds',name:'Small Patch',desc:'Score 50 on a 4×4 grid',n:50,grid:4},{id:'s5',g:'Rounds',name:'Wide Glade',desc:'Score 100 on a 5×5 grid',n:100,grid:5},
 {id:'s6',g:'Rounds',name:'Whole Forest',desc:'Score 175 on a 6×6 grid',n:175,grid:6,reward:'Neon stones'},
 {id:'half',g:'Rounds',name:'Half the Wood',desc:'Find 50% of a grid\'s common points in one timed round',reward:'Ring timer'},
 {id:'clean',g:'Rounds',name:'Clean Basket',desc:'A round of 20+ words with no invalid tries',reward:'Jar basket'},
 {id:'sunset',g:'Rounds',name:'Sunset',desc:'Clear a Classic round with the timer halved'},
 {id:'camp1',g:'Campaign',name:'Meadow',desc:'Finish Meadow'},{id:'camp2',g:'Campaign',name:'Woodland',desc:'Finish Woodland'},{id:'camp3',g:'Campaign',name:'Wildwood',desc:'Finish Wildwood'},
 {id:'perf1',g:'Campaign',name:'Perfect Meadow',desc:'3 stars on every Meadow level'},{id:'perf2',g:'Campaign',name:'Perfect Woodland',desc:'3 stars on every Woodland level'},{id:'perf3',g:'Campaign',name:'Perfect Wildwood',desc:'3 stars on every Wildwood level'},
 {id:'puzzle',g:'Campaign',name:'Puzzle Master',desc:'All three Full Baskets at 3 stars'},
 {id:'d7',g:'Daily',name:'Week of Dailies',desc:'Clear 7 Dailies',n:7},{id:'d30',g:'Daily',name:'Daily Regular',desc:'Clear 30 Dailies',n:30},{id:'d100',g:'Daily',name:'Daily Devotee',desc:'Clear 100 Dailies',n:100},
 {id:'dstar1',g:'Daily',name:'Daily Star',desc:'3 stars on a Daily',n:1,reward:'Daylight music'},{id:'dstar10',g:'Daily',name:'Star Collector',desc:'3 stars on 10 Dailies',n:10},{id:'dstar30',g:'Daily',name:'Constellation',desc:'3 stars on 30 Dailies',n:30},
 {id:'dweek',g:'Daily',name:'Full Week',desc:'3 stars on every weekday\'s Daily (Monday–Sunday, any weeks)',reward:'Pixel stones'}];
// fold a finished round into the totals. ctx: {mode, practice, timed, cleared (Classic), sunset}
function addRound(S,st,ctx){ if(ctx.practice) return; const T=S.tot, ml=Math.max(3,st.minLen); T.rounds++;
  for(const f of st.found){ T.words++; if(f.rare) T.rare++; if(f.w.length>T.maxLen) T.maxLen=f.w.length; }
  if(st.score>(T.best[st.n]||0)) T.best[st.n]=st.score;
  if(st.found.filter(f=>f.w.length>=ml).length>=20&&!st.bad) T.clean++;
  if(ctx.timed&&roundStats(st).pct>=50) T.half++;
  if(ctx.mode==='classic'&&ctx.sunset&&ctx.cleared) T.sunset++; }
function checkAch(S,ctx){ const got=[], give=id=>{ if(!S.ach[id]){ S.ach[id]=Date.now(); got.push(id); } };
  if(ctx&&ctx.practice) return got; const T=S.tot;
  for(const n of [100,1000,5000,20000]) if(T.words>=n) give('w'+n);
  for(const L of [7,8,9,10]) if(T.maxLen>=L) give('len'+L);
  if(T.rare>=25) give('rare25');
  if((T.best[4]||0)>=50) give('s4'); if((T.best[5]||0)>=100) give('s5'); if((T.best[6]||0)>=175) give('s6');
  if(T.half) give('half'); if(T.clean) give('clean'); if(T.sunset) give('sunset');
  if(typeof LEVELS!=='undefined'){ CAMPS.forEach((cp,i)=>{ if(campDone(S,i)) give('camp'+(i+1)); if(LEVELS.filter(L=>L.camp===i).every(L=>campStars(S,L.id)>=3)) give('perf'+(i+1)); });
    if(LEVELS.filter(L=>L.goal.k==='full').every(L=>campStars(S,L.id)>=3)) give('puzzle'); }
  const n=S.dclears||0, s3=S.d3||0; if(n>=7) give('d7'); if(n>=30) give('d30'); if(n>=100) give('d100');
  if(s3>=1) give('dstar1'); if(s3>=10) give('dstar10'); if(s3>=30) give('dstar30'); if(S.dweek.every(Boolean)) give('dweek');
  return got; }
function achProgress(S,a){ const T=S.tot; if(/^w\d/.test(a.id)) return [Math.min(T.words,a.n),a.n]; if(a.id==='rare25') return [Math.min(T.rare,25),25];
  if(a.grid) return [Math.min(T.best[a.grid]||0,a.n),a.n];
  if(/^d\d/.test(a.id)) return [Math.min(S.dclears||0,a.n),a.n]; if(/^dstar/.test(a.id)) return [Math.min(S.d3||0,a.n),a.n];
  if(a.id==='dweek') return [S.dweek.filter(Boolean).length,7];
  if(/^camp|^perf/.test(a.id)&&typeof LEVELS!=='undefined'){ const c=+a.id.slice(-1)-1, Ls=LEVELS.filter(L=>L.camp===c); return a.id[0]==='c'?[Ls.filter(L=>campCleared(S,L.id)).length,15]:[Ls.reduce((s,L)=>s+campStars(S,L.id),0),45]; }
  return null; }

// ---------- backup (Forage only) ----------
const b64e=str=>{ const u=new TextEncoder().encode(str); let b=''; for(let i=0;i<u.length;i++) b+=String.fromCharCode(u[i]); return btoa(b); };
const b64d=b=>new TextDecoder().decode(Uint8Array.from(atob(b),c=>c.charCodeAt(0)));
function backupPlain(S){ return 'FORAGE1.'+b64e(JSON.stringify(S)); }
function parseBackup(text){ const m=/FORAGE1\.([A-Za-z0-9+/=]+)/.exec(String(text||'')); if(!m) return null;
  try{ const o=JSON.parse(b64d(m[1])); if(!o||typeof o!=='object'||typeof o.xp!=='number') return null; return o; }catch(e){ return null; } }

// ---------- Arcade contract ----------
function readArcade(store){ try{ const a=JSON.parse(store.get(ARCADE_KEY)||'null'); if(!a||typeof a!=='object') return null; return a; }catch(e){ return null; } }
function applyShared(S,a){ if(!a) return S; const o=Object.assign({},S), set=a.set||{}; for(const k of SHARED) if(set[k]!==undefined) o[k]=set[k]; if(typeof a.name==='string'&&a.name) o.name=a.name; return o; }
function summary(S){ const l=levelOf(S.xp), nL=typeof LEVELS==='undefined'?45:LEVELS.length;
  return {v:1,game:GAME_ID,ver:VERSION,level:l,maxLevel:MAXL,xp:S.xp,xpLevel:l,xpNext:xpNext(S),
    ach:ACH.map(a=>[a.name,a.desc,!!S.ach[a.id]]),
    hi:[['Words found',fmtNum(S.tot.words)],['Best 4x4 score',String(S.tot.best[4]||0)],['Campaign stars',`${totalStars(S)}/${nL*3}`]],
    last:Date.now()}; }
