// ===================== Spider core =====================
// Save, XP and levels, hints, records, stars, the deal bank, Classic picks, campaign, the Daily, achievements,
// cosmetics, backup and the Arcade contract. No DOM: storage is passed in, so Node tests can run it.
const VERSION='0.1.0', GAME_ID='spider', KEY='spider.v1', SUMKEY='arcade.summary.spider', ARCADE_KEY='arcade.v1';
const MAXL=10, LVXP=[0,50,150,300,525,825,1225,1725,2375,3175]; // Sweep's first 10 steps: 50,100,150,225,300,400,500,650,800
const levelOf=xp=>{ let l=1; while(l<MAXL&&xp>=LVXP[l]) l++; return l; };
const SHARED=['appearance','motion','sfx','music','haptics','fullscreen','cb','lefty','lang'];
const HINT_CAP=5, HINT_MAX=99;
const suitsName=n=>n===1?'1 suit':n+' suits', LEN_NAMES={full:'Full',short:'Short'};
const GRADES=['easy','medium','hard'], GRADE_NAMES={easy:'Easy',medium:'Medium',hard:'Hard'}, SUITS_ON=[1,2,4], LENS=['full','short'];

function defSave(reduced){ return {v:1,xp:0,ach:{},camp:{},campTab:0,hints:HINT_CAP,hintDate:'',
  setup:{suits:1,len:'full',grade:'any',open:false},used:{},
  rec:{total:0,underPar:0,cur:0,best:0,by:{},tops:{}},
  daily:{date:'',scored:false,cleared:false,stars:0,moves:0,time:0,assisted:false,run:null,practice:null},
  dhist:{},dstreak:{cur:0,best:0,last:''},dweek:[0,0,0,0,0,0,0],dclears:0,
  look:{back:'silk',table:'plum',link:'thread',court:'classic',frame:'rounded',deal:'cascade',run:'fold',win:'none',track:'longthread',amb:'none',sound:'soft'},
  prefs:{tap:'best',links:true,warn:true,large:false,four:false,contrast:false,speed:'normal'},
  sfx:true,music:true,haptics:true,motion:!reduced,appearance:'system',fullscreen:false,cb:false,lefty:false,lang:'auto',name:'',
  run:null,seenVer:'',bk:{last:0},howto:false,tips:{}}; }
const NESTED=['setup','rec','daily','dstreak','look','prefs','bk','tips'];
// Old saves missing new fields are filled in from defSave() (one level deep for nested groups)
function loadSave(raw,reduced){ const d=defSave(reduced); let s=null; try{ s=raw?JSON.parse(raw):null; }catch(e){ s=null; }
  if(!s||typeof s!=='object') return d;
  for(const k in d){ if(s[k]===undefined) continue;
    if(NESTED.includes(k)&&s[k]&&typeof s[k]==='object'&&!Array.isArray(s[k])) d[k]=Object.assign(d[k],s[k]); else d[k]=s[k]; }
  return d; }

// ---------- the deal bank ----------
// Every deal the game hands out comes from here, each with a winning line. An entry: {n (deal number), suits, len, grade, best (moves
// in the line), par, line}. Within each group of suits and length the deals run from easiest to hardest, in equal thirds.
let BANK=null;
const groupKey=(suits,len)=>len+suits, unB=s=>{ let v=0; for(const ch of s) v=v*LINE_CH.length+LINE_CH.indexOf(ch); return v; };
function bankList(){ if(!BANK){ BANK=[]; for(const len of LENS) for(const suits of SUITS_ON){ const raw=BANK_RAW[groupKey(suits,len)], g=[]; if(!raw) continue;
      // deal number (2 characters), length of the line (2 characters), the line
      for(let i=0;i<raw.length;){ const n=unB(raw.slice(i,i+2)), k=unB(raw.slice(i+2,i+4)); g.push({n,suits,len,grade:'',best:k,par:parFrom(k),line:raw.slice(i+4,i+4+k)}); i+=4+k; }
      g.forEach((e,i)=>e.grade=GRADES[Math.floor(i*3/g.length)]); BANK.push(...g); } }
  return BANK; }
const bankFind=(n,suits,len)=>bankList().find(e=>e.n===n&&e.suits===suits&&e.len===len)||null;
// Par moves: the shortest line found + 30%. The solver sees the face-down cards; the player doesn't.
const parFrom=best=>Math.ceil(best*1.3-1e-9);
// Par time, for ordinary people: seconds for each par move, by suits, rounded up to 5 s.
const PAR_SPM={1:5,2:7,4:9}, ceil5=x=>Math.ceil(x/5-1e-9)*5;
const parTimeOf=(suits,par)=>ceil5(par*PAR_SPM[suits]);
const bankDeal=(e,open)=>({n:e.n,suits:e.suits,len:e.len,grade:e.grade,open:!!open,par:e.par,parTime:parTimeOf(e.suits,e.par)});
const dealGame=(d,ex)=>newGame(d.n,Object.assign({suits:d.suits,len:d.len,open:!!d.open},ex||{}));
// the usual length of a game, for the setup sheet: the middle par time of what's on offer, in whole minutes
function usualMinutes(setup){ const t=classicPool(setup).map(e=>parTimeOf(e.suits,e.par)).sort((a,b)=>a-b); return t.length?Math.max(1,Math.round(t[t.length>>1]/60)):0; }

// ---------- Classic: pick a deal, no repeats until that part of the bank is used up ----------
const classicPool=s=>bankList().filter(e=>e.suits===s.suits&&e.len===s.len&&(s.grade==='any'||e.grade===s.grade));
const poolKey=s=>groupKey(s.suits,s.len)+'|'+s.grade;
function pickClassic(S,setup,rnd){ const pool=classicPool(setup); if(!pool.length) return null; const key=poolKey(setup);
  let used=S.used[key]||[]; let left=pool.filter(e=>!used.includes(e.n)); if(!left.length){ used=[]; left=pool; }
  const e=left[Math.floor(rnd()*left.length)]; used.push(e.n); S.used[key]=used; return bankDeal(e,setup.open); }

// ---------- cosmetics ----------
// Unlocks: lvl (XP level), req (an achievement) or stars (campaign star total). Card faces always keep standard suits,
// clear red and black (or 4 colours) and large corners: cosmetics change everything around that.
const COS={
 back:[{id:'silk',name:'Silk Thread'},{id:'dewdrop',name:'Dewdrop',lvl:3},{id:'crimson',name:'Crimson',lvl:5},{id:'loom',name:'Loom',lvl:7},{id:'geometric',name:'Geometric',lvl:9},{id:'moth',name:'Moth Wing',stars:30},{id:'lantern',name:'Lantern',req:'camp1'},{id:'moonweb',name:'Moonlit Web',stars:135,anim:1}],
 table:[{id:'plum',name:'Plum'},{id:'moss',name:'Moss',lvl:2},{id:'slate',name:'Slate',lvl:4},{id:'attic',name:'Attic Wood',lvl:6},{id:'midnight',name:'Midnight',lvl:8},{id:'twilight',name:'Twilight',lvl:10},{id:'frost',name:'Frost',req:'perf2'}],
 link:[{id:'thread',name:'Thread'},{id:'dotted',name:'Dotted',lvl:2},{id:'gold',name:'Gold Cord',lvl:5},{id:'glow',name:'Glow',req:'camp2'},{id:'rainbow',name:'Rainbow',stars:75}],
 court:[{id:'classic',name:'Classic'},{id:'minimal',name:'Minimal',lvl:4},{id:'botanical',name:'Botanical',lvl:9},{id:'pixel',name:'Pixel',req:'c100'},{id:'constellation',name:'Constellation',req:'puzzle'}],
 frame:[{id:'rounded',name:'Rounded'},{id:'ink',name:'Ink Outline',lvl:3},{id:'gilt',name:'Gilt Edge',lvl:6},{id:'shadow',name:'Soft Shadow',lvl:10}],
 deal:[{id:'cascade',name:'Cascade'},{id:'riffle',name:'Riffle',lvl:4},{id:'fan',name:'Fan-out',lvl:7}],
 run:[{id:'fold',name:'Fold Away'},{id:'spin',name:'Spin Up',lvl:3},{id:'ribbon',name:'Ribbon',lvl:8},{id:'sparks',name:'Sparks',req:'weaver'}],
 win:[{id:'none',name:'None'},{id:'web',name:'Web Weave',lvl:2},{id:'burst',name:'Foundation Burst',lvl:5},{id:'fountain',name:'Card Fountain',lvl:8},{id:'lanterns',name:'Lantern Rise',req:'camp3'}],
 track:[{id:'longthread',name:'Long Thread'},{id:'attic',name:'Attic Window',lvl:10},{id:'daylight',name:'Daylight',req:'dstar'}],
 amb:[{id:'none',name:'No ambience'},{id:'rain',name:'Rain',lvl:3},{id:'night',name:'Night Garden',lvl:6},{id:'fire',name:'Fireplace',lvl:9}],
 sound:[{id:'soft',name:'Soft'},{id:'wood',name:'Wooden',lvl:4},{id:'chip',name:'Chiptune',lvl:7}]};
const COS_KINDS=[['back','Card back'],['table','Table'],['link','Run link'],['court','Court art'],['frame','Card frame'],['deal','Deal animation'],['run','Run complete effect'],
  ['win','Win effect'],['track','Music'],['amb','Ambience'],['sound','Sound pack']];
const owned=(S,it)=>(!it.lvl||levelOf(S.xp)>=it.lvl)&&(!it.req||!!S.ach[it.req])&&(!it.stars||totalStars(S)>=it.stars);
const findCos=(kind,id)=>COS[kind].find(c=>c.id===id)||COS[kind][0];
function rewardsAt(level){ const o=[]; for(const [k,n] of COS_KINDS) for(const it of COS[k]) if(it.lvl===level) o.push(`${it.name} (${n.toLowerCase()})`); return o; }
const STARTER='Silk Thread back, Plum table, Thread run links, Classic court art, Long Thread music, Soft sounds';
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
const CLASSIC_XP={1:{easy:12,medium:15,hard:18},2:{easy:20,medium:25,hard:30},4:{easy:35,medium:42,hard:50}};
// Classic win: by suits and difficulty. A Short game earns 60% of it, and an assisted win (a hint was used) half.
// Replaying a deal you just won pays as an Easy one, so nobody can farm a single deal.
function classicXP(d,assisted){ let x=CLASSIC_XP[d.suits][d.casual?'easy':d.grade]; if(d.len==='short') x=Math.ceil(x*.6-1e-9); return assisted?Math.ceil(x/2):x; }

// ---------- stars ----------
// Classic and Daily: ★ clear, ★ at or under par moves, ★ at or under par time.
function winStars(won,moves,time,par,parTime){ return [won?1:0,won&&moves<=par?1:0,won&&time<=parTime*1000?1:0]; }
const fmtTime=ms=>{ const s=Math.floor(ms/1000); return Math.floor(s/60)+':'+String(s%60).padStart(2,'0'); };

// ---------- records ----------
// Wins, win rate and streaks for 1, 2 and 4 suits; best time and fewest moves for each mix of suits, length and difficulty
// (unassisted wins only; Open deck games keep their own). A loss is recorded when a started game is abandoned.
// A casual deal (replayed after a win) only adds to the win total. rec.cur and rec.best are the streak across every game.
const recBy=(S,suits)=>S.rec.by[suits]||{games:0,wins:0,cur:0,best:0};
const topKey=d=>groupKey(d.suits,d.len)+'|'+d.grade+(d.open?'|open':'');
function recordClassic(S,d,won,moves,time,assisted){ const R=S.rec, fresh=[], b=recBy(S,d.suits);
  if(won) R.total++;
  if(d.casual) return fresh;
  b.games++; for(const x of [R,b]) if(won){ x.cur++; x.best=Math.max(x.best,x.cur); } else x.cur=0; if(won) b.wins++; R.by[d.suits]=b;
  if(won&&!assisted){ const k=topKey(d), t=R.tops[k]||{t:0,m:0};
    if(!t.t||time<t.t){ t.t=time; fresh.push('Best time'); } if(!t.m||moves<t.m){ t.m=moves; fresh.push('Fewest moves'); } R.tops[k]=t; }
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
// SPD1|YYYY-MM-DD picks a deal from the bank by the day's suits, length and difficulty.
const DAILY_TABLE=[ // index = getDay(): 0 Sunday … 6 Saturday
  {suits:4,len:'full',grade:'medium'},{suits:1,len:'short',grade:'easy'},{suits:1,len:'full',grade:'easy'},{suits:1,len:'full',grade:'medium'},
  {suits:2,len:'short',grade:'medium'},{suits:2,len:'full',grade:'medium'},{suits:4,len:'short',grade:'medium'}];
const weekdayOf=date=>{ const [y,m,d]=date.split('-').map(Number); return new Date(Date.UTC(y,m-1,d)).getUTCDay(); };
function dailyDeal(date){ const pool=classicPool(DAILY_TABLE[weekdayOf(date)]), r=rngFor('SPD1|'+date); return Object.assign(bankDeal(pool[Math.floor(r()*pool.length)]),{daily:date}); }
function dailyFor(S,date){ if(S.daily.date!==date) S.daily={date,scored:false,cleared:false,stars:0,moves:0,time:0,assisted:false,run:null,practice:null}; return S.daily; }
// an unfinished scored attempt from an earlier day: it can still be finished, and counts for the day it belongs to
const dailyRun=(S,today)=>S.daily.date&&S.daily.date<today&&!S.daily.scored&&S.daily.run?S.daily.run:null;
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
  return `Spider Daily · ${WD[weekdayOf(date)]} ${dd} ${MON[m-1]} · ${suitsName(DAILY_TABLE[weekdayOf(date)].suits)} · ${won?moves+' moves · '+fmtTime(time):'not cleared'} · ${'★'.repeat(n)}${'☆'.repeat(3-n)}${assisted?' · hinted':''}`; }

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
 {id:'s3',g:SKILL,name:'Hot Streak',desc:'Win 3 in a row'},
 {id:'s5',g:SKILL,name:'On Fire',desc:'Win 5 in a row'},
 {id:'suits2',g:SKILL,name:'Two-Tone',desc:'Win with 2 suits'},
 {id:'web',g:SKILL,name:'Full Web',desc:'Win a Full game with 4 suits'},
 {id:'weaver',g:SKILL,name:'Weaver',desc:'Win 10 games with 4 suits',n:10,reward:'Sparks run effect'},
 {id:'noundo',g:SKILL,name:'No Take-Backs',desc:'Win without undo'},
 {id:'par',g:SKILL,name:'Under Par',desc:'Win at or under par moves'},
 {id:'quick',g:SKILL,name:'Quick Spinner',desc:'Win a Full 1-suit game in under 8 minutes'},
 {id:'open',g:SKILL,name:'Open Book',desc:'Win an Open deck game'},
 {id:'clean',g:SKILL,name:'Clean Sweep',desc:'Win a Hard deal with no hints and no undo'},
 {id:'last',g:SKILL,name:'Last Thread',desc:'Win after dealing the whole stock with no run completed yet'},
 {id:'early',g:SKILL,name:'Early Bird',desc:'Complete a run before the first deal, and win'},
 {id:'camp1',g:'Campaign',name:'First Strand',desc:'Finish One Suit',reward:'Lantern back'},
 {id:'camp2',g:'Campaign',name:'Double Weave',desc:'Finish Two Suits',reward:'Glow run links'},
 {id:'camp3',g:'Campaign',name:'Master Weaver',desc:'Finish Four Suits',reward:'Lantern Rise win effect'},
 {id:'perf1',g:'Campaign',name:'Perfect Strand',desc:'3 stars on every One Suit level'},
 {id:'perf2',g:'Campaign',name:'Perfect Weave',desc:'3 stars on every Two Suits level',reward:'Frost table'},
 {id:'perf3',g:'Campaign',name:'Perfect Web',desc:'3 stars on every Four Suits level'},
 {id:'puzzle',g:'Campaign',name:'Puzzle Solver',desc:'3 stars on all three puzzle levels',reward:'Constellation court art'},
 {id:'dstar',g:'Daily',name:'Daily Star',desc:'3 stars on a Daily',reward:'Daylight music'},
 {id:'dstreak',g:'Daily',name:'Daily Streak',desc:'Clear the Daily 7 days in a row'},
 {id:'dweek',g:'Daily',name:'Full Week',desc:'3 stars on every weekday\'s Daily (Monday–Sunday, any weeks)'},
 {id:'dreg',g:'Daily',name:'Daily Regular',desc:'Clear 30 Dailies',n:30}];
// ctx: {mode:'classic'|'campaign'|'daily', won, deal, moves, time, hints, undos, early, late}
function checkAch(S,ctx){ const got=[], give=id=>{ if(!S.ach[id]){ S.ach[id]=Date.now(); got.push(id); } };
  if(ctx.mode==='classic'&&ctx.won){ const R=S.rec, d=ctx.deal;
    for(const a of ACH) if(a.g===CLEARS&&R.total>=a.n) give(a.id);
    if(!d.casual){ if(R.cur>=3) give('s3'); if(R.cur>=5) give('s5');
      if(d.suits===2) give('suits2'); if(d.suits===4&&d.len==='full') give('web'); if(recBy(S,4).wins>=10) give('weaver');
      if(!ctx.undos) give('noundo'); if(ctx.moves<=d.par) give('par'); if(d.suits===1&&d.len==='full'&&ctx.time<480000) give('quick'); if(d.open) give('open');
      if(d.grade==='hard'&&!ctx.hints&&!ctx.undos) give('clean'); if(ctx.late) give('last'); if(ctx.early) give('early'); } }
  if(ctx.mode==='campaign'){ CAMPS.forEach((cp,i)=>{ if(campDone(S,i)) give('camp'+(i+1)); if(LEVELS.filter(L=>L.camp===i).every(L=>campStars(S,L.id)>=3)) give('perf'+(i+1)); });
    if(LEVELS.filter(L=>L.type==='puzzle').every(L=>campStars(S,L.id)>=3)) give('puzzle'); }
  if(ctx.mode==='daily'){ if(S.daily.stars>=3) give('dstar'); if(S.dstreak.cur>=7) give('dstreak'); if(S.dweek.every(Boolean)) give('dweek'); if((S.dclears||0)>=30) give('dreg'); }
  return got; }
const achProgress=(S,a)=>a.g===CLEARS?Math.min(S.rec.total,a.n):a.id==='weaver'?Math.min(recBy(S,4).wins,10):a.id==='dreg'?Math.min(S.dclears||0,30):a.id==='dweek'?S.dweek.filter(Boolean).length:null;

// ---------- backup (Spider only) ----------
// SPIDER1Z.<base64 gzip> where the app can compress, SPIDER1.<base64> otherwise. Both decode here (the app inflates Z).
const b64e=str=>{ const u=new TextEncoder().encode(str); let b=''; for(let i=0;i<u.length;i++) b+=String.fromCharCode(u[i]); return btoa(b); };
const b64d=b=>new TextDecoder().decode(Uint8Array.from(atob(b),c=>c.charCodeAt(0)));
function backupPlain(S){ return 'SPIDER1.'+b64e(JSON.stringify(S)); }
function parseBackup(text){ const m=/SPIDER1\.([A-Za-z0-9+/=]+)/.exec(String(text||'')); if(!m) return null;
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
