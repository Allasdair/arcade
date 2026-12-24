// ===================== FreeCell core =====================
// Save, XP and levels, hints, records, stars, the deal bank, Classic picks, campaign, the Daily, achievements,
// cosmetics, backup and the Arcade contract. No DOM: storage is passed in, so Node tests can run it.
const VERSION='0.1.0', GAME_ID='freecell', KEY='freecell.v1', SUMKEY='arcade.summary.freecell', ARCADE_KEY='arcade.v1';
const MAXL=10, LVXP=[0,50,150,300,525,825,1225,1725,2375,3175]; // Sweep's first 10 steps: 50,100,150,225,300,400,500,650,800
const levelOf=xp=>{ let l=1; while(l<MAXL&&xp>=LVXP[l]) l++; return l; };
const SHARED=['appearance','motion','sfx','music','haptics','fullscreen','cb','lefty','lang'];
const HINT_CAP=5, HINT_MAX=99;
const cellsName=n=>n===1?'1 free cell':n+' free cells';

function defSave(reduced){ return {v:1,xp:0,ach:{},camp:{},campTab:0,hints:HINT_CAP,hintDate:'',
  setup:{cells:4,grade:'any'},used:{},
  rec:{games:0,wins:0,cur:0,best:0,total:0,underPar:0,tops:{}},
  daily:{date:'',scored:false,cleared:false,stars:0,moves:0,time:0,assisted:false,run:null,practice:null},
  dhist:{},dstreak:{cur:0,best:0,last:''},dweek:[0,0,0,0,0,0,0],dclears:0,
  look:{back:'honeycomb',table:'teal',cell:'outline',court:'classic',frame:'rounded',deal:'cascade',win:'none',track:'stillwater',amb:'none',sound:'soft'},
  prefs:{tap:'best',auto:true,warn:true,large:false,four:false,contrast:false,speed:'normal'},
  sfx:true,music:true,haptics:true,motion:!reduced,appearance:'system',fullscreen:false,cb:false,lefty:false,lang:'auto',name:'',
  run:null,seenVer:'',bk:{last:0},howto:false}; }
const NESTED=['setup','rec','daily','dstreak','look','prefs','bk'];
// Old saves missing new fields are filled in from defSave() (one level deep for nested groups)
function loadSave(raw,reduced){ const d=defSave(reduced); let s=null; try{ s=raw?JSON.parse(raw):null; }catch(e){ s=null; }
  if(!s||typeof s!=='object') return d;
  for(const k in d){ if(s[k]===undefined) continue;
    if(NESTED.includes(k)&&s[k]&&typeof s[k]==='object'&&!Array.isArray(s[k])) d[k]=Object.assign(d[k],s[k]); else d[k]=s[k]; }
  return d; }

// ---------- the deal bank ----------
// Each entry: {n (deal number), need (fewest free cells it can be won with), par: {cells: par moves}}
let BANK=null;
function bankList(){ if(!BANK){ BANK=[]; for(const need of [1,2,3,4]){ const s=BANK_RAW[need], w=3+(5-need)*2;
      for(let i=0;i<s.length;i+=w){ const e={n:parseInt(s.slice(i,i+3),36),need,par:{}}; for(let c=need;c<=4;c++) e.par[c]=parseInt(s.slice(i+3+(c-need)*2,i+5+(c-need)*2),36); BANK.push(e); } } }
  return BANK; }
// Par time, for ordinary people: par moves × seconds a move by difficulty, 15% more for each cell taken away, rounded up to 5 s.
const PAR_SPM={easy:7,medium:8,hard:9,expert:10}, FEWER_CELLS=.15;
const ceil5=x=>Math.ceil(x/5-1e-9)*5;
const parTimeOf=(grade,cells,par)=>ceil5(par*PAR_SPM[grade]*(1+FEWER_CELLS*(4-cells)));
// the deal a game is played with
const dealWith=(n,need,cells,par)=>{ const grade=gradeFor(cells,need); return {n,need,cells,grade,par,parTime:parTimeOf(grade,cells,par)}; };
const bankDeal=(e,cells)=>dealWith(e.n,e.need,cells,e.par[cells]);

// ---------- Classic: pick a deal, no repeats until that part of the bank is used up ----------
const classicPool=setup=>bankList().filter(e=>e.need<=setup.cells&&(setup.grade==='any'||gradeFor(setup.cells,e.need)===setup.grade));
const poolKey=setup=>setup.cells+'|'+setup.grade;
function pickClassic(S,setup,rnd){ const pool=classicPool(setup); if(!pool.length) return null; const key=poolKey(setup);
  let used=S.used[key]||[]; let left=pool.filter(e=>!used.includes(e.n)); if(!left.length){ used=[]; left=pool; }
  const e=left[Math.floor(rnd()*left.length)]; used.push(e.n); S.used[key]=used; return bankDeal(e,setup.cells); }
// A typed deal number: 1 to 1,000,000, or null
function parseDeal(t){ const m=/^\s*#?\s*(\d{1,7})\s*$/.exec(String(t).replace(/[,. ](?=\d{3}\b)/g,'')); const n=m?+m[1]:0; return n>=1&&n<=DEAL_MAX?n:null; }
// Check a typed deal in slices: .step(positions) until .result = {status:'yes'|'no'|'unknown', deal}. Works out the fewest
// cells it needs (for its difficulty; need 0 when a search hits its limit) and its par.
function makeDealJob(n,cells){ const J={result:null}, e=bankList().find(e=>e.n===n);
  if(e&&e.need<=cells){ J.result={status:'yes',deal:bankDeal(e,cells)}; J.step=()=>J.result; return J; }
  let phase='win', c=cells, first=null, need=0, W=makeWinCheck(newGame(n,{cells}));
  const done=par=>{ const known=need>0, d=dealWith(n,known?need:cells,cells,par); if(!known) d.grade=null; return J.result={status:'yes',deal:d}; };
  J.step=k=>{ if(J.result) return J.result; const r=W.step(k); if(!r) return null;
    if(phase==='par') return done(r.par);
    if(phase==='win'){ if(r!=='yes') return J.result={status:r,deal:null}; first={line:W.solution,cost:W.cost}; phase='need'; need=c; }
    else if(r==='yes') need=c; else { if(r==='unknown') need=0; c=0; }
    if(c>1){ c--; W=makeWinCheck(newGame(n,{cells:c}),30000); } else { phase='par'; W=makeParJob(newGame(n,{cells}),first); }
    return null; };
  return J; }

// ---------- cosmetics ----------
// Unlocks: lvl (XP level), req (an achievement) or stars (campaign star total). Card faces always keep standard suits,
// clear red and black (or 4 colours) and large corners: cosmetics change everything around that.
const COS={
 back:[{id:'honeycomb',name:'Honeycomb'},{id:'porthole',name:'Porthole',lvl:3},{id:'circuit',name:'Circuit',lvl:6},{id:'stained',name:'Stained Glass',lvl:9},{id:'marble',name:'Marble',stars:30},{id:'aurora',name:'Aurora',stars:135,anim:1}],
 table:[{id:'teal',name:'Deep Teal'},{id:'slate',name:'Slate',lvl:2},{id:'library',name:'Library Green',lvl:4},{id:'linen',name:'Linen',lvl:7},{id:'copper',name:'Copper',lvl:8},{id:'midnight',name:'Midnight',lvl:10},{id:'harbour',name:'Harbour Night',req:'perf3'}],
 cell:[{id:'outline',name:'Outline'},{id:'brass',name:'Brass Tray',lvl:2},{id:'glass',name:'Glass',lvl:5},{id:'velvet',name:'Velvet',req:'camp2'},{id:'neon',name:'Neon',stars:75}],
 court:[{id:'classic',name:'Classic'},{id:'minimal',name:'Minimal',lvl:5},{id:'botanical',name:'Botanical',lvl:9},{id:'pixel',name:'Pixel',req:'c100'},{id:'constellation',name:'Constellation',req:'puzzle'}],
 frame:[{id:'rounded',name:'Rounded'},{id:'ink',name:'Ink Outline',lvl:3},{id:'gilt',name:'Gilt Edge',lvl:6},{id:'shadow',name:'Soft Shadow',lvl:10}],
 deal:[{id:'cascade',name:'Cascade'},{id:'riffle',name:'Riffle',lvl:4},{id:'fan',name:'Fan-out',lvl:7}],
 win:[{id:'none',name:'None'},{id:'unlock',name:'Cells Unlock',lvl:2},{id:'ribbon',name:'Card Ribbon',lvl:6},{id:'fountain',name:'Card Fountain',lvl:8},{id:'fireworks',name:'Fireworks',req:'clean'}],
 track:[{id:'stillwater',name:'Still Water'},{id:'nightferry',name:'Night Ferry',lvl:10},{id:'daylight',name:'Daylight',req:'dstar'}],
 amb:[{id:'none',name:'No ambience'},{id:'rain',name:'Rain',lvl:3},{id:'cafe',name:'Café',lvl:7},{id:'fire',name:'Fireplace',lvl:9}],
 sound:[{id:'soft',name:'Soft'},{id:'wood',name:'Wooden',lvl:4},{id:'chip',name:'Chiptune',lvl:8}]};
const COS_KINDS=[['back','Card back'],['table','Table'],['cell','Free cell style'],['court','Court art'],['frame','Card frame'],['deal','Deal animation'],
  ['win','Win effect'],['track','Music'],['amb','Ambience'],['sound','Sound pack']];
const owned=(S,it)=>(!it.lvl||levelOf(S.xp)>=it.lvl)&&(!it.req||!!S.ach[it.req])&&(!it.stars||totalStars(S)>=it.stars);
const findCos=(kind,id)=>COS[kind].find(c=>c.id===id)||COS[kind][0];
function rewardsAt(level){ const o=[]; for(const [k,n] of COS_KINDS) for(const it of COS[k]) if(it.lvl===level) o.push(`${it.name} (${n.toLowerCase()})`); return o; }
const STARTER='Honeycomb back, Deep Teal table, Outline free cells, Classic court art, Still Water music, Soft sounds';
const starUnlocks=()=>COS_KINDS.flatMap(([k,n])=>COS[k].filter(it=>it.stars).map(it=>({stars:it.stars,text:`${it.name} (${n.toLowerCase()})`}))).sort((a,b)=>a.stars-b.stars);

// ---------- hints: refilled daily to 5, +1 per level-up, earned extras stack to 99 ----------
function refreshHints(S,today){ if(S.hintDate!==today){ S.hints=Math.max(S.hints||0,HINT_CAP); S.hintDate=today; } return S.hints; }
function useHint(S){ if(S.hints<=0) return false; S.hints--; return true; }

// ---------- XP ----------
function addXP(S,n){ const before=levelOf(S.xp); S.xp+=Math.max(0,Math.round(n)); const after=levelOf(S.xp), rewards=[];
  for(let l=before+1;l<=after;l++) rewards.push(...rewardsAt(l));
  const ups=after-before; if(ups>0) S.hints=Math.min(HINT_MAX,(S.hints||0)+ups); // +1 hint per level-up
  return {xp:Math.round(n),before,after,rewards,hints:ups}; }
const xpNext=S=>{ const l=levelOf(S.xp); return l>=MAXL?null:LVXP[l]; };
const CLASSIC_XP={easy:10,medium:15,hard:22,expert:30};
// Classic win: by difficulty, +5 for each cell taken away; an assisted win (a hint was used) earns half. Losses earn nothing.
// Typed deal numbers and replays of a deal you just won pay Easy XP, so nobody can farm one easy deal.
function classicXP(d,assisted){ const x=d.casual?CLASSIC_XP.easy:CLASSIC_XP[d.grade]+5*(4-d.cells); return assisted?Math.ceil(x/2):x; }

// ---------- stars ----------
// Classic and Daily: ★ clear, ★ at or under par moves, ★ at or under par time.
function winStars(won,moves,time,par,parTime){ return [won?1:0,won&&moves<=par?1:0,won&&time<=parTime*1000?1:0]; }
const fmtTime=ms=>{ const s=Math.floor(ms/1000); return Math.floor(s/60)+':'+String(s%60).padStart(2,'0'); };

// ---------- records ----------
// Wins, win rate and current and best streak; best time and fewest moves for each number of cells and difficulty
// (unassisted wins only). A loss is recorded when a started game is abandoned. A casual deal (typed, or replayed after a win)
// only adds to the win total.
function recordClassic(S,d,won,moves,time,assisted){ const R=S.rec, fresh=[]; if(d.unscored) return fresh;
  if(won) R.total++;
  if(d.casual) return fresh;
  R.games++; if(won){ R.wins++; R.cur++; R.best=Math.max(R.best,R.cur); } else R.cur=0;
  if(won&&!assisted){ const k=d.cells+'|'+d.grade, b=R.tops[k]||{t:0,m:0};
    if(!b.t||time<b.t){ b.t=time; fresh.push('Best time'); } if(!b.m||moves<b.m){ b.m=moves; fresh.push('Fewest moves'); } R.tops[k]=b; }
  if(won&&moves<=d.par) R.underPar++;
  return fresh; }

// ---------- campaign ----------
const campOf=(S,id)=>S.camp[id]||{c:0,s:[0,0,0],bm:0,bt:0,tries:0};
const campStars=(S,id)=>campOf(S,id).s.reduce((a,b)=>a+b,0);
const totalStars=S=>LEVELS.reduce((a,L)=>a+campStars(S,L.id),0);
const campCleared=(S,id)=>!!campOf(S,id).c;
const campDone=(S,c)=>campCleared(S,LEVELS.find(L=>L.camp===c&&L.n===15).id);
const campOpen=(S,c)=>c===0||campDone(S,c-1);
// clearing a level unlocks the next; clearing level 15 unlocks the next campaign
const unlocked=(S,Lv)=>campOpen(S,Lv.camp)&&(Lv.n===1||campCleared(S,LEVELS.find(L=>L.camp===Lv.camp&&L.n===Lv.n-1).id));
const levelById=id=>LEVELS.find(L=>L.id===id);
// Stars build up across attempts (each is earned once). Clearing is required for any star: ★ par moves, ★ par time, ★ no hints.
function campaignResult(S,Lv,won,moves,time,hints){ const c=campOf(S,Lv.id), C=CAMPS[Lv.camp], wasDone=campDone(S,Lv.camp), fresh=[]; let xp=0;
  const earned=[won&&moves<=Lv.par?1:0,won&&time<=Lv.parTime*1000?1:0,won&&!hints?1:0];
  c.tries=(c.tries||0)+1;
  if(won){ c.c=1; if(!c.bm||moves<c.bm) c.bm=moves; if(!c.bt||time<c.bt) c.bt=time; }
  earned.forEach((e,i)=>{ if(e&&!c.s[i]){ c.s[i]=1; fresh.push(i); xp+=C.xp; } });
  S.camp[Lv.id]=c; const finished=!wasDone&&campDone(S,Lv.camp); if(finished) xp+=C.bonus;
  return {earned,fresh,stars:campStars(S,Lv.id),xp,finished}; }

// ---------- Daily ----------
// FCD1|YYYY-MM-DD picks a deal from the bank by the day's cells and difficulty.
const DAILY_TABLE=[ // index = getDay(): 0 Sunday … 6 Saturday
  {cells:4,grades:['expert']},{cells:4,grades:['easy']},{cells:4,grades:['easy','medium']},{cells:4,grades:['medium']},
  {cells:4,grades:['medium','hard']},{cells:4,grades:['hard']},{cells:3,grades:['hard']}];
const weekdayOf=date=>{ const [y,m,d]=date.split('-').map(Number); return new Date(Date.UTC(y,m-1,d)).getUTCDay(); };
function dailyDeal(date){ const w=DAILY_TABLE[weekdayOf(date)], pool=bankList().filter(e=>e.need<=w.cells&&w.grades.includes(gradeFor(w.cells,e.need)));
  const r=rngFor('FCD1|'+date); return Object.assign(bankDeal(pool[Math.floor(r()*pool.length)],w.cells),{daily:date}); }
function dailyFor(S,date){ if(S.daily.date!==date) S.daily={date,scored:false,cleared:false,stars:0,moves:0,time:0,assisted:false,run:null,practice:null}; return S.daily; }
const dayNum=date=>{ const [y,m,d]=date.split('-').map(Number); return Math.round(Date.UTC(y,m-1,d)/864e5); };
// The one scored attempt. A loss (giving up) counts as the attempt too.
function dailyResult(S,date,won,moves,time,assisted,today){ const d=dailyFor(S,date); if(d.scored) return null; const dd=dailyDeal(date);
  const st=winStars(won,moves,time,dd.par,dd.parTime), stars=st.reduce((a,b)=>a+b,0);
  Object.assign(d,{scored:true,cleared:won,stars,moves,time,assisted,run:null});
  S.dhist[date]={won,stars,moves,time,assisted}; const keys=Object.keys(S.dhist).sort(); while(keys.length>7) delete S.dhist[keys.shift()]; // the last 7 Dailies
  let xp=0;
  if(won){ S.dclears=(S.dclears||0)+1; xp=20*(date===today?2:1);
    const n=dayNum(date), last=S.dstreak.last?dayNum(S.dstreak.last):-99;
    if(n!==last){ S.dstreak.cur=n===last+1?S.dstreak.cur+1:1; S.dstreak.last=date; S.dstreak.best=Math.max(S.dstreak.best,S.dstreak.cur); }
    if(stars===3) S.dweek[weekdayOf(date)]=1; }
  return {stars:st,xp,won}; }
// a streak is broken once a whole day has passed without a cleared Daily
function streakNow(S,today){ const last=S.dstreak.last?dayNum(S.dstreak.last):-99; if(dayNum(today)-last>1) S.dstreak.cur=0; return S.dstreak.cur; }
const WD=['Sun','Mon','Tue','Wed','Thu','Fri','Sat'], MON=['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
function shareLine(date,moves,time,stars,assisted,won){ const [,m,dd]=date.split('-').map(Number), n=stars.reduce?stars.reduce((a,b)=>a+b,0):stars;
  return `FreeCell Daily · ${WD[weekdayOf(date)]} ${dd} ${MON[m-1]} · ${won?moves+' moves · '+fmtTime(time):'not cleared'} · ${'★'.repeat(n)}${'☆'.repeat(3-n)}${assisted?' · hinted':''}`; }

// ---------- achievements ----------
const CLEARS='Classic clears', SKILL='Classic skill';
const ACH=[
 {id:'c1',g:CLEARS,name:'First Clear',desc:'Win a Classic game',n:1},
 {id:'c10',g:CLEARS,name:'Regular',desc:'Win 10 Classic games',n:10},
 {id:'c25',g:CLEARS,name:'Dedicated',desc:'Win 25 Classic games',n:25},
 {id:'c50',g:CLEARS,name:'Card Shark',desc:'Win 50 Classic games',n:50},
 {id:'c100',g:CLEARS,name:'Centurion',desc:'Win 100 Classic games',n:100,reward:'Pixel court art'},
 {id:'c250',g:CLEARS,name:'Devotee',desc:'Win 250 Classic games',n:250},
 {id:'c500',g:CLEARS,name:'Grand Master',desc:'Win 500 Classic games',n:500},
 {id:'c1000',g:CLEARS,name:'Legend',desc:'Win 1,000 Classic games',n:1000},
 {id:'s3',g:SKILL,name:'Hot Streak',desc:'Win 3 in a row'},
 {id:'s5',g:SKILL,name:'On Fire',desc:'Win 5 in a row'},
 {id:'s10',g:SKILL,name:'Unstoppable',desc:'Win 10 in a row'},
 {id:'noundo',g:SKILL,name:'No Take-Backs',desc:'Win without undo'},
 {id:'par',g:SKILL,name:'Under Par',desc:'Win at or under par moves'},
 {id:'quick',g:SKILL,name:'Quick Hands',desc:'Win in under 5 minutes'},
 {id:'light',g:SKILL,name:'Lightning',desc:'Win in under 3 minutes'},
 {id:'expert',g:SKILL,name:'Full House',desc:'Win an Expert deal'},
 {id:'cells3',g:SKILL,name:'Three\'s Enough',desc:'Win with 3 free cells'},
 {id:'cells2',g:SKILL,name:'Two\'s Company',desc:'Win with 2 free cells'},
 {id:'cells1',g:SKILL,name:'Solitary',desc:'Win with 1 free cell'},
 {id:'spare',g:SKILL,name:'Room to Spare',desc:'Win without ever filling every free cell'},
 {id:'clean',g:SKILL,name:'Clean Sweep',desc:'Win a Hard or Expert deal with no hints and no undo',reward:'Fireworks win effect'},
 {id:'camp1',g:'Campaign',name:'Open for Business',desc:'Finish Open Cells'},
 {id:'camp2',g:'Campaign',name:'Tight Fit',desc:'Finish Tight Cells',reward:'Velvet free cells'},
 {id:'camp3',g:'Campaign',name:'Last One Standing',desc:'Finish Last Cell'},
 {id:'perf1',g:'Campaign',name:'Perfect Opening',desc:'3 stars on every Open Cells level'},
 {id:'perf2',g:'Campaign',name:'Perfect Fit',desc:'3 stars on every Tight Cells level'},
 {id:'perf3',g:'Campaign',name:'Perfect Finish',desc:'3 stars on every Last Cell level',reward:'Harbour Night table'},
 {id:'puzzle',g:'Campaign',name:'Puzzle Solver',desc:'3 stars on all three puzzle levels',reward:'Constellation court art'},
 {id:'dstar',g:'Daily',name:'Daily Star',desc:'3 stars on a Daily',reward:'Daylight music'},
 {id:'dstreak',g:'Daily',name:'Daily Streak',desc:'Clear the Daily 7 days in a row'},
 {id:'dweek',g:'Daily',name:'Full Week',desc:'3 stars on every weekday\'s Daily (Monday–Sunday, any weeks)'},
 {id:'dreg',g:'Daily',name:'Daily Regular',desc:'Clear 30 Dailies',n:30}];
// ctx: {mode:'classic'|'campaign'|'daily', won, deal, moves, time, hints, undos, full (every cell was filled at some point)}
function checkAch(S,ctx){ const got=[], give=id=>{ if(!S.ach[id]){ S.ach[id]=Date.now(); got.push(id); } };
  if(ctx.mode==='classic'&&ctx.won&&!ctx.deal.unscored){ const R=S.rec, d=ctx.deal;
    for(const a of ACH) if(a.g===CLEARS&&R.total>=a.n) give(a.id);
    if(!d.casual){ if(R.cur>=3) give('s3'); if(R.cur>=5) give('s5'); if(R.cur>=10) give('s10');
      if(!ctx.undos) give('noundo'); if(ctx.moves<=d.par) give('par'); if(ctx.time<300000) give('quick'); if(ctx.time<180000) give('light');
      if(d.grade==='expert') give('expert'); if(d.cells<=3) give('cells3'); if(d.cells<=2) give('cells2'); if(d.cells===1) give('cells1');
      if(!ctx.full) give('spare'); if((d.grade==='hard'||d.grade==='expert')&&!ctx.hints&&!ctx.undos) give('clean'); } }
  if(ctx.mode==='campaign'){ CAMPS.forEach((cp,i)=>{ if(campDone(S,i)) give('camp'+(i+1)); if(LEVELS.filter(L=>L.camp===i).every(L=>campStars(S,L.id)>=3)) give('perf'+(i+1)); });
    if(LEVELS.filter(L=>L.type==='puzzle').every(L=>campStars(S,L.id)>=3)) give('puzzle'); }
  if(ctx.mode==='daily'){ if(S.daily.stars>=3) give('dstar'); if(S.dstreak.cur>=7) give('dstreak'); if(S.dweek.every(Boolean)) give('dweek'); if((S.dclears||0)>=30) give('dreg'); }
  return got; }
const achProgress=(S,a)=>a.g===CLEARS?Math.min(S.rec.total,a.n):a.id==='dreg'?Math.min(S.dclears||0,30):a.id==='dweek'?S.dweek.filter(Boolean).length:null;

// ---------- backup (FreeCell only) ----------
// FREECELL1Z.<base64 gzip> where the app can compress, FREECELL1.<base64> otherwise. Both decode here (the app inflates Z).
const b64e=str=>{ const u=new TextEncoder().encode(str); let b=''; for(let i=0;i<u.length;i++) b+=String.fromCharCode(u[i]); return btoa(b); };
const b64d=b=>new TextDecoder().decode(Uint8Array.from(atob(b),c=>c.charCodeAt(0)));
function backupPlain(S){ return 'FREECELL1.'+b64e(JSON.stringify(S)); }
function parseBackup(text){ const m=/FREECELL1\.([A-Za-z0-9+/=]+)/.exec(String(text||'')); if(!m) return null;
  try{ const o=JSON.parse(b64d(m[1])); if(!o||typeof o!=='object'||typeof o.xp!=='number') return null; return o; }catch(e){ return null; } }

// ---------- Arcade contract ----------
// Shared settings live in arcade.v1 (read only, never written). They're applied in memory only.
function readArcade(store){ try{ const a=JSON.parse(store.get(ARCADE_KEY)||'null'); if(!a||typeof a!=='object') return null; return a; }catch(e){ return null; } }
function applyShared(S,a){ if(!a) return S; const o=Object.assign({},S), set=a.set||{}; for(const k of SHARED) if(set[k]!==undefined) o[k]=set[k]; if(typeof a.name==='string'&&a.name) o.name=a.name; return o; }
function summary(S){ const l=levelOf(S.xp);
  return {v:1,game:GAME_ID,ver:VERSION,level:l,maxLevel:MAXL,xp:S.xp,xpLevel:l,xpNext:xpNext(S),
    ach:ACH.map(a=>[a.name,a.desc,!!S.ach[a.id]]),
    hi:[['Wins',String(S.rec.total)],['Campaign stars',`${totalStars(S)}/${LEVELS.length*3}`],['Daily streak',String(S.dstreak.cur)]],
    last:Date.now()}; }
