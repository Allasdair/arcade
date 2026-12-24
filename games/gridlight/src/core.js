// ===================== Gridlight core =====================
// Save, XP and levels, hints, records, stars, campaign, the Daily, achievements, cosmetics, backup and the Arcade contract.
// No DOM: storage is passed in, so Node tests can run it.
const VERSION='0.1.0', GAME_ID='gridlight', KEY='gridlight.v1', SUMKEY='arcade.summary.gridlight', ARCADE_KEY='arcade.v1';
const MAXL=10, LVXP=[0,50,150,300,525,825,1225,1725,2375,3175]; // Sweep's first 10 steps: 50,100,150,225,300,400,500,650,800
const levelOf=xp=>{ let l=1; while(l<MAXL&&xp>=LVXP[l]) l++; return l; };
const SHARED=['appearance','motion','sfx','music','haptics','fullscreen','cb','lefty','lang'];
const HINT_CAP=5, HINT_MAX=99, SOLUTION_COST=3;

function defSave(reduced){ return {v:1,xp:0,ach:{},camp:{},campTab:0,hints:HINT_CAP,hintDate:'',
  setup:{board:'5x5',pat:'plus',col:0,grade:'normal'},
  rec:{by:{},clears:0,perfects:0,classicWins:0,cur:0,best:0,shapes:{}},
  daily:{date:'',scored:false,cleared:false,stars:0,time:0,presses:0,assisted:false,run:null,practice:null},
  dhist:{},dstreak:{cur:0,best:0,last:''},dweek:[0,0,0,0,0,0,0],dclears:0,d3:0,
  look:{theme:'night',light:'bulb',press:'ripple',win:'show',track:'low',amb:'none',sound:'click'},
  prefs:{preview:true,showMin:true,large:false,speed:'normal',contrast:false},
  sfx:true,music:true,haptics:true,motion:!reduced,appearance:'system',fullscreen:false,cb:false,lefty:false,lang:'auto',name:'',
  run:null,seenVer:'',bk:{last:0},howto:false}; }
const defRec=()=>({wins:0,bt:0,perf:0});
const NESTED=['setup','rec','daily','dstreak','look','prefs','bk'];
// Old saves missing new fields are filled in from defSave() (one level deep for nested groups)
function loadSave(raw,reduced){ const d=defSave(reduced); let s=null; try{ s=raw?JSON.parse(raw):null; }catch(e){ s=null; }
  if(!s||typeof s!=='object') return d;
  for(const k in d){ if(s[k]===undefined) continue;
    if(NESTED.includes(k)&&s[k]&&typeof s[k]==='object'&&!Array.isArray(s[k])) d[k]=Object.assign(d[k],s[k]); else d[k]=s[k]; }
  for(const k in d.rec.by) d.rec.by[k]=Object.assign(defRec(),d.rec.by[k]);
  return d; }

// ---------- Classic choices ----------
const CLASSIC_BOARDS=['3x3','4x4','5x5','6x6','7x7','9x9'], CLASSIC_SHAPES=['ring9','heart9','diamond9','cross9','hourglass9'];
const patsFor=board=>board==='3x3'?PATTERNS.filter(p=>p!=='wrap'):PATTERNS; // on 3×3 the joined edges leave almost no different boards
const fmtTime=ms=>{ const s=Math.floor(ms/1000); return Math.floor(s/60)+':'+String(s%60).padStart(2,'0'); };
const comboLabel=p=>`${boardName(p.board)} · ${PAT_NAMES[p.pat]}${p.col?' · Colour':''}`;
const puzzleLabel=p=>`${comboLabel(p)} · ${GRADE_NAMES[p.grade]}`;
const classicBoard=(setup,seed)=>genBoard(seed,{board:setup.board,pat:setup.pat,col:setup.col?1:0},setup.grade);

// ---------- cosmetics ----------
// Unlocks: lvl (XP level), req (an achievement) or stars (campaign star total). A lit light always differs from a dark one by
// shape as well as brightness, whatever the combination.
const COS={
 light:[{id:'bulb',name:'Bulbs'},{id:'led',name:'LEDs',lvl:2},{id:'firefly',name:'Fireflies',lvl:4},{id:'gem',name:'Gems',lvl:6},{id:'lantern',name:'Lanterns',stars:30},{id:'neon',name:'Neon Tubes',lvl:9},{id:'star',name:'Stars',req:'dstar1'}],
 theme:[{id:'night',name:'Night Room'},{id:'circuit',name:'Circuit Board',lvl:3},{id:'garden',name:'Garden at Dusk',lvl:5},{id:'deep',name:'Deep Sea',lvl:7},{id:'space',name:'Space',stars:75},{id:'paper',name:'Paper',req:'shapes'}],
 press:[{id:'ripple',name:'Ripple'},{id:'spark',name:'Spark',lvl:2},{id:'pulse',name:'Pulse',lvl:5},{id:'bloom',name:'Bloom',lvl:8}],
 win:[{id:'show',name:'Lights Show'},{id:'fireworks',name:'Fireworks',lvl:4},{id:'aurora',name:'Aurora',lvl:8},{id:'constel',name:'Constellation',stars:135}],
 track:[{id:'low',name:'Low Light'},{id:'after',name:'Afterglow',lvl:10},{id:'daylight',name:'Daylight',req:'d7'}],
 amb:[{id:'none',name:'No ambience'},{id:'crickets',name:'Night Crickets',lvl:3},{id:'rain',name:'Rain',lvl:6},{id:'hum',name:'Hum',req:'chaser'}],
 sound:[{id:'click',name:'Click'},{id:'glass',name:'Glass Chimes',lvl:7},{id:'chip',name:'Chiptune',lvl:9}]};
const COS_KINDS=[['light','Light style'],['theme','Board theme'],['press','Press effect'],['win','Win effect'],['track','Music'],['amb','Ambience'],['sound','Sound pack']];
const owned=(S,it)=>(!it.lvl||levelOf(S.xp)>=it.lvl)&&(!it.req||!!S.ach[it.req])&&(!it.stars||totalStars(S)>=it.stars);
const findCos=(kind,id)=>COS[kind].find(c=>c.id===id)||COS[kind][0];
const rewardText=(k,it)=>`${it.name} (${COS_KINDS.find(x=>x[0]===k)[1].toLowerCase()})`;
function rewardsAt(level){ const o=[]; for(const [k] of COS_KINDS) for(const it of COS[k]) if(it.lvl===level) o.push(rewardText(k,it)); return o; }
const STARTER='Bulbs, Night Room board, Ripple presses, Lights Show win effect, Low Light music, Click sounds';
const starUnlocks=()=>COS_KINDS.flatMap(([k])=>COS[k].filter(it=>it.stars).map(it=>({stars:it.stars,text:rewardText(k,it)}))).sort((a,b)=>a.stars-b.stars);

// ---------- hints: refilled daily to 5, +1 per level-up, earned extras stack to 99 ----------
function refreshHints(S,today){ if(S.hintDate!==today){ S.hints=Math.max(S.hints||0,HINT_CAP); S.hintDate=today; } return S.hints; }
function useHint(S,n){ n=n||1; if(S.hints<n) return false; S.hints-=n; return true; }

// ---------- XP ----------
function addXP(S,n){ const before=levelOf(S.xp); S.xp+=Math.max(0,Math.round(n)); const after=levelOf(S.xp), rewards=[];
  for(let l=before+1;l<=after;l++) rewards.push(...rewardsAt(l));
  const ups=after-before; if(ups>0) S.hints=Math.min(HINT_MAX,(S.hints||0)+ups); // +1 hint per level-up
  return {xp:Math.round(n),before,after,rewards,hints:ups}; }
const xpNext=S=>{ const l=levelOf(S.xp); return l>=MAXL?null:LVXP[l]; };
const CLASSIC_XP={easy:10,normal:15,hard:22,expert:30};
const classicXP=(grade,assisted)=>assisted?Math.ceil(CLASSIC_XP[grade]/2):CLASSIC_XP[grade]; // a hint makes a win assisted: half XP

// ---------- stars: ★ clear, ★ within par presses, ★ no hints ----------
function winStars(won,presses,par,assisted){ return [won?1:0,won&&presses<=par?1:0,won&&!assisted?1:0]; }
const isPerfect=(won,presses,min)=>!!won&&presses<=min;

// ---------- records: wins, best time (no hints) and Perfects, per board × pattern (Colour apart) ----------
const recOf=(S,p)=>S.rec.by[comboKey(p)]||(S.rec.by[comboKey(p)]=defRec());
function recordClassic(S,p,won,time,assisted,perfect){ const fresh=[], q=S.rec; if(!won){ q.cur=0; return fresh; }
  const r=recOf(S,p); r.wins++; q.classicWins++; q.cur++; q.best=Math.max(q.best,q.cur); if(perfect&&!assisted) r.perf++; if(!assisted&&(!r.bt||time<r.bt)){ r.bt=time; fresh.push('Best time'); } return fresh; }
// every cleared board (Classic, campaign or the Daily's scored attempt). A Perfect found with hints doesn't count.
function countClear(S,p,perfect,assisted){ S.rec.clears++; if(perfect&&!assisted) S.rec.perfects++; const b=boardOf(p.board); if(b.shape) S.rec.shapes[b.shape]=1; }

// ---------- campaign ----------
const campOf=(S,id)=>S.camp[id]||{c:0,s:[0,0,0],bp:0,tries:0,perf:0};
const campStars=(S,id)=>campOf(S,id).s.reduce((a,b)=>a+b,0);
const totalStars=S=>LEVELS.reduce((a,L)=>a+campStars(S,L.id),0);
const campCleared=(S,id)=>!!campOf(S,id).c;
const campDone=(S,c)=>campCleared(S,LEVELS.find(L=>L.camp===c&&L.n===15).id);
const campOpen=(S,c)=>c===0||campDone(S,c-1);
// clearing a level unlocks the next; clearing level 15 unlocks the next campaign
const unlocked=(S,Lv)=>campOpen(S,Lv.camp)&&(Lv.n===1||campCleared(S,LEVELS.find(L=>L.camp===Lv.camp&&L.n===Lv.n-1).id));
const levelById=id=>LEVELS.find(L=>L.id===id);
const levelCfg=L=>L.twist==='exact'?{limit:L.min}:L.twist==='noundo'?{noundo:true}:L.twist==='dark'?{dark:true}:{};
const slimP=p=>({board:p.board,pat:p.pat,col:p.col,grade:p.grade,start:p.start,min:p.min,par:p.par});
// Stars build up across attempts (each is earned once). Clearing is required for any star.
function campaignResult(S,Lv,won,presses,assisted){ const c=campOf(S,Lv.id), C=CAMPS[Lv.camp], wasDone=campDone(S,Lv.camp), fresh=[]; let xp=0;
  const earned=winStars(won,presses,Lv.par,assisted);
  c.tries=(c.tries||0)+1;
  if(won){ c.c=1; if(!c.bp||presses<c.bp) c.bp=presses; if(presses<=Lv.min&&!assisted) c.perf=1; }
  earned.forEach((e,i)=>{ if(e&&!c.s[i]){ c.s[i]=1; fresh.push(i); xp+=C.xp; } });
  S.camp[Lv.id]=c; const finished=!wasDone&&campDone(S,Lv.camp); if(finished) xp+=C.bonus;
  return {earned,fresh,stars:campStars(S,Lv.id),xp,finished}; }

// ---------- Daily ----------
// GLD1|YYYY-MM-DD. The weekday sets the board; Friday's shape changes every week.
const DAILY_TABLE=[ // index = getDay(): 0 Sunday … 6 Saturday
  {board:'5x5',pat:'plus',col:1,grade:'expert'},{board:'5x5',pat:'plus',col:0,grade:'easy'},{board:'5x5',pat:'x',col:0,grade:'normal'},{board:'6x6',pat:'hex',col:0,grade:'normal'},
  {board:'5x5',pat:'wrap',col:0,grade:'hard'},{board:null,pat:'plus',col:0,grade:'hard'},{board:'6x6',pat:'knight',col:0,grade:'hard'}];
const weekdayOf=date=>{ const [y,m,d]=date.split('-').map(Number); return new Date(Date.UTC(y,m-1,d)).getUTCDay(); };
const dayNum=date=>{ const [y,m,d]=date.split('-').map(Number); return Math.round(Date.UTC(y,m-1,d)/864e5); };
function dailyRecipe(date){ const w=DAILY_TABLE[weekdayOf(date)], n=CLASSIC_SHAPES.length; return w.board?w:Object.assign({},w,{board:CLASSIC_SHAPES[((Math.floor(dayNum(date)/7)%n)+n)%n]}); }
const DCACHE={};
function dailyBoard(date){ if(!DCACHE[date]){ const w=dailyRecipe(date); DCACHE[date]=genBoard('GLD1|'+date,{board:w.board,pat:w.pat,col:w.col},w.grade); } return Object.assign({},DCACHE[date]); }
const dailyFingerprint=date=>{ const p=dailyBoard(date); return `${comboKey(p)}|${p.grade}|${p.min}|${cyrb128(p.start)[0].toString(36)}`; };
const newDaily=date=>Object.assign(defSave().daily,{date});
function dailyFor(S,date){ if(S.daily.date!==date) S.daily=newDaily(date); return S.daily; }
// The one scored attempt. Ending it without clearing counts as the attempt too.
function dailyResult(S,date,won,time,presses,assisted,today){ const d=dailyFor(S,date); if(d.scored) return null; const p=dailyBoard(date);
  const st=winStars(won,presses,p.par,assisted), stars=st.reduce((a,b)=>a+b,0);
  Object.assign(d,{scored:true,cleared:won,stars,time,presses,assisted,run:null});
  S.dhist[date]={won,stars,time,presses,min:p.min,assisted,board:p.board,pat:p.pat}; const keys=Object.keys(S.dhist).sort(); while(keys.length>7) delete S.dhist[keys.shift()]; // the last 7 Dailies
  let xp=0;
  if(won){ S.dclears=(S.dclears||0)+1; xp=20*(date===today?2:1); if(stars===3) S.d3=(S.d3||0)+1;
    const n=dayNum(date), last=S.dstreak.last?dayNum(S.dstreak.last):-99;
    if(n!==last){ S.dstreak.cur=n===last+1?S.dstreak.cur+1:1; S.dstreak.last=date; S.dstreak.best=Math.max(S.dstreak.best,S.dstreak.cur); }
    if(stars===3) S.dweek[weekdayOf(date)]=1; }
  return {stars:st,xp,won}; }
// a streak is broken once a whole day has passed without a cleared Daily
function streakNow(S,today){ const last=S.dstreak.last?dayNum(S.dstreak.last):-99; if(dayNum(today)-last>1) S.dstreak.cur=0; return S.dstreak.cur; }
const WD=['Sun','Mon','Tue','Wed','Thu','Fri','Sat'], MON=['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
const dailyName=p=>`${p.col?'Colour':PAT_NAMES[p.pat]} ${boardName(p.board)}`;
function shareLine(date,presses,stars,assisted,won){ const [,m,dd]=date.split('-').map(Number), n=stars.reduce?stars.reduce((a,b)=>a+b,0):stars, p=dailyBoard(date);
  return `Gridlight Daily · ${WD[weekdayOf(date)]} ${dd} ${MON[m-1]} · ${dailyName(p)} · ${won?`${presses} presses (min ${p.min})`:'not cleared'} · ${'★'.repeat(n)}${'☆'.repeat(3-n)}${assisted?' · assisted':''}`; }

// ---------- achievements ----------
const ACH=[
 {id:'g_easy',g:'Difficulty',name:'Lights Out for the Night',desc:'Clear an Easy board'},
 {id:'g_normal',g:'Difficulty',name:'Dimmer Switch',desc:'Clear a Normal board'},
 {id:'g_hard',g:'Difficulty',name:'Night Shift',desc:'Clear a Hard board'},
 {id:'g_expert',g:'Difficulty',name:'Master Switch',desc:'Clear an Expert board'},
 {id:'p_easy',g:'Difficulty',name:'Clean Cut',desc:'A Perfect on an Easy board'},
 {id:'p_normal',g:'Difficulty',name:'Straight Line',desc:'A Perfect on a Normal board'},
 {id:'p_hard',g:'Difficulty',name:'Not One Wasted',desc:'A Perfect on a Hard board'},
 {id:'p_expert',g:'Difficulty',name:'Pure Logic',desc:'A Perfect on an Expert board'},
 {id:'a_easy',g:'Difficulty',name:'On My Own',desc:'Clear an Easy board with no hints'},
 {id:'a_normal',g:'Difficulty',name:'Own Way Home',desc:'Clear a Normal board with no hints'},
 {id:'a_hard',g:'Difficulty',name:'Without a Torch',desc:'Clear a Hard board with no hints'},
 {id:'a_expert',g:'Difficulty',name:'Eyes in the Dark',desc:'Clear an Expert board with no hints'},
 {id:'t_x',g:'Patterns',name:'Crossed Wires',desc:'Clear an X board'},
 {id:'t_hex',g:'Patterns',name:'Hive Mind',desc:'Clear a Hex board'},
 {id:'t_wrap',g:'Patterns',name:'Edge to Edge',desc:'Clear a Wrap board'},
 {id:'t_knight',g:'Patterns',name:'Knight Light',desc:'Clear a Knight board'},
 {id:'t_colour',g:'Patterns',name:'Traffic Control',desc:'Clear a Colour board'},
 {id:'shapes',g:'Patterns',name:'Shape Shifter',desc:'Clear every shaped board in Classic',n:5,reward:'Paper board'},
 {id:'c10',g:'Boards cleared',name:'Ten Dark Rooms',desc:'Clear 10 boards',n:10},
 {id:'c50',g:'Boards cleared',name:'Caretaker',desc:'Clear 50 boards',n:50},
 {id:'c100',g:'Boards cleared',name:'Blackout Crew',desc:'Clear 100 boards',n:100},
 {id:'c250',g:'Boards cleared',name:'Night Owl',desc:'Clear 250 boards',n:250},
 {id:'c500',g:'Boards cleared',name:'City Asleep',desc:'Clear 500 boards',n:500},
 {id:'perf10',g:'Skill',name:'Perfectionist',desc:'Get 10 Perfects',n:10},
 {id:'perf25',g:'Skill',name:'Flawless 25',desc:'Get 25 Perfects',n:25},
 {id:'chaser',g:'Skill',name:'Chaser',desc:'Clear a 7×7 or larger Plus board by light chasing',reward:'Hum ambience'},
 {id:'quick',g:'Skill',name:'Quick Switch',desc:'Clear a 5×5 Plus board in under 20 seconds'},
 {id:'dark',g:'Skill',name:'In the Dark',desc:'Clear a level with the lights hidden'},
 {id:'camp1',g:'Campaign',name:'Sparked',desc:'Finish Spark'},
 {id:'camp2',g:'Campaign',name:'Glowing',desc:'Finish Glow'},
 {id:'camp3',g:'Campaign',name:'Ablaze',desc:'Finish Blaze'},
 {id:'perf1',g:'Campaign',name:'Perfect Spark',desc:'3 stars on every Spark level'},
 {id:'perf2',g:'Campaign',name:'Perfect Glow',desc:'3 stars on every Glow level'},
 {id:'perf3',g:'Campaign',name:'Perfect Blaze',desc:'3 stars on every Blaze level'},
 {id:'d7',g:'Daily',name:'Week of Dailies',desc:'Clear 7 Dailies',n:7,reward:'Daylight music'},
 {id:'d30',g:'Daily',name:'Daily Regular',desc:'Clear 30 Dailies',n:30},
 {id:'d100',g:'Daily',name:'Daily Devotee',desc:'Clear 100 Dailies',n:100},
 {id:'dstar1',g:'Daily',name:'Daily Star',desc:'3 stars on a Daily',n:1,reward:'Stars light style'},
 {id:'dstar10',g:'Daily',name:'Star Collector',desc:'3 stars on 10 Dailies',n:10},
 {id:'dstar30',g:'Daily',name:'Constellation',desc:'3 stars on 30 Dailies',n:30},
 {id:'dstreak',g:'Daily',name:'Daily Streak',desc:'Clear the Daily 7 days in a row'},
 {id:'dweek',g:'Daily',name:'Full Week',desc:'3 stars on every weekday\'s Daily (Monday–Sunday, any weeks)'}];
const shapesDone=S=>CLASSIC_SHAPES.filter(k=>Object.keys(S.rec.by).some(r=>r.startsWith(k+'|')&&S.rec.by[r].wins>0)).length;
// ctx: {mode, won, p, time, presses, assisted, perfect, chase (every press followed the method), dark, practice}
function checkAch(S,ctx){ const got=[], give=id=>{ if(!S.ach[id]){ S.ach[id]=Date.now(); got.push(id); } };
  if(ctx.practice||ctx.mode==='practice') return got;
  if(ctx.won&&ctx.p){ const p=ctx.p, g=p.grade, b=boardOf(p.board);
    give('g_'+g); if(ctx.perfect&&!ctx.assisted) give('p_'+g); if(!ctx.assisted) give('a_'+g);
    if(p.pat!=='plus') give('t_'+p.pat); if(p.col) give('t_colour'); if(shapesDone(S)>=5) give('shapes');
    for(const a of ACH) if(a.g==='Boards cleared'&&S.rec.clears>=a.n) give(a.id);
    if(S.rec.perfects>=10) give('perf10'); if(S.rec.perfects>=25) give('perf25');
    if(ctx.chase&&p.pat==='plus'&&!b.shape&&b.H>=7&&!ctx.assisted) give('chaser');
    if(p.pat==='plus'&&!p.col&&p.board==='5x5'&&ctx.time<20000&&!ctx.assisted) give('quick'); if(ctx.dark) give('dark'); }
  if(ctx.mode==='campaign') CAMPS.forEach((cp,i)=>{ if(campDone(S,i)) give('camp'+(i+1)); if(LEVELS.filter(L=>L.camp===i).every(L=>campStars(S,L.id)>=3)) give('perf'+(i+1)); });
  if(ctx.mode==='daily'){ const n=S.dclears||0, s3=S.d3||0; if(n>=7) give('d7'); if(n>=30) give('d30'); if(n>=100) give('d100');
    if(s3>=1) give('dstar1'); if(s3>=10) give('dstar10'); if(s3>=30) give('dstar30'); if(S.dstreak.cur>=7) give('dstreak'); if(S.dweek.every(Boolean)) give('dweek'); }
  return got; }
const achProgress=(S,a)=>a.g==='Boards cleared'?Math.min(S.rec.clears,a.n):/^perf\d\d/.test(a.id)?Math.min(S.rec.perfects,a.n):a.id==='shapes'?shapesDone(S):/^d\d/.test(a.id)?Math.min(S.dclears||0,a.n):/^dstar/.test(a.id)?Math.min(S.d3||0,a.n):a.id==='dweek'?S.dweek.filter(Boolean).length:null;
const achTotal=a=>a.n||(a.id==='dweek'?7:null);

// ---------- backup (Gridlight only) ----------
// GRIDLIGHT1Z.<base64 gzip> where the app can compress, GRIDLIGHT1.<base64> otherwise. Both decode here (the app inflates Z).
const b64e=str=>{ const u=new TextEncoder().encode(str); let b=''; for(let i=0;i<u.length;i++) b+=String.fromCharCode(u[i]); return btoa(b); };
const b64d=b=>new TextDecoder().decode(Uint8Array.from(atob(b),c=>c.charCodeAt(0)));
function backupPlain(S){ return 'GRIDLIGHT1.'+b64e(JSON.stringify(S)); }
function parseBackup(text){ const m=/GRIDLIGHT1\.([A-Za-z0-9+/=]+)/.exec(String(text||'')); if(!m) return null;
  try{ const o=JSON.parse(b64d(m[1])); if(!o||typeof o!=='object'||typeof o.xp!=='number') return null; return o; }catch(e){ return null; } }

// ---------- Arcade contract ----------
// Shared settings live in arcade.v1 (read only, never written). They're applied in memory only.
function readArcade(store){ try{ const a=JSON.parse(store.get(ARCADE_KEY)||'null'); if(!a||typeof a!=='object') return null; return a; }catch(e){ return null; } }
function applyShared(S,a){ if(!a) return S; const o=Object.assign({},S), set=a.set||{}; for(const k of SHARED) if(set[k]!==undefined) o[k]=set[k]; if(typeof a.name==='string'&&a.name) o.name=a.name; return o; }
function summary(S){ const l=levelOf(S.xp);
  return {v:1,game:GAME_ID,ver:VERSION,level:l,maxLevel:MAXL,xp:S.xp,xpLevel:l,xpNext:xpNext(S),
    ach:ACH.map(a=>[a.name,a.desc,!!S.ach[a.id]]),
    hi:[['Boards cleared',String(S.rec.clears)],['Perfects',String(S.rec.perfects)],['Campaign stars',`${totalStars(S)}/${LEVELS.length*3}`]],
    last:Date.now()}; }
