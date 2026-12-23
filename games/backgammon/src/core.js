// ===================== Backgammon core =====================
// Save, XP and levels, hints, records, stars, puzzles, the Daily, the campaign, 2-Player games, achievements,
// cosmetics, backup and the Arcade contract. No DOM: storage is passed in, so Node tests can run it.
const VERSION='0.1.0', GAME_ID='backgammon', KEY='backgammon.v1', SUMKEY='arcade.summary.backgammon', ARCADE_KEY='arcade.v1';
const MAXL=10, LVXP=[0,50,150,300,525,825,1225,1725,2375,3175]; // Sweep's first 10 steps
const levelOf=xp=>{ let l=1; while(l<MAXL&&xp>=LVXP[l]) l++; return l; };
const SHARED=['appearance','motion','sfx','music','haptics','fullscreen','cb','lefty','lang'];
const HINT_CAP=5, HINT_MAX=99;
const ACC_STAR=75; // the accuracy star: meant for an ordinary player on a decent day. One constant, easy to loosen.

function defSave(reduced){ return {v:1,xp:0,ach:{},camp:{},campTab:0,hints:HINT_CAP,hintDate:'',
  setup:{level:2,len:0,cube:false},puz:{by:'grade',grade:0,theme:'O'},pused:{},
  rec:{by:{},cube:{w:0,l:0},matches:0,gammons:0,backs:0,bestAcc:0,streak:0,bestStreak:0,games:0,wins:0,puzSolved:0,puzFirst:0,puzStreak:0,puzBest:0,puzDay:{date:'',xp:0},pp:{l:0,d:0}},fair:newFair(),
  daily:{date:'',scored:false,cleared:false,stars:0,time:0,first:0,hints:0,run:null,practice:null},
  dhist:{},dstreak:{cur:0,best:0,last:''},dweek:[0,0,0,0,0,0,0],dclears:0,d3:0,
  tp:{games:[],deleted:[],wins:0,counted:[],nearWins:0,nearGames:0,nearFriends:[]},anq:[],
  look:{board:'walnut',men:'classic',dice:'ivory',roll:'tumble',win:'none',track:'courtyard',amb:'none',sound:'wood'},
  prefs:{layout:'auto',tap:'first',autoRoll:true,forced:false,pipc:true,nums:true,done:true,delay:true,analyse:true,marked:false,bigPips:false,contrast:false,turnBoard:false,speed:'normal'},
  sfx:true,music:true,haptics:true,motion:!reduced,appearance:'system',fullscreen:false,cb:false,lefty:false,lang:'auto',name:'',
  run:null,seenVer:'',bk:{last:0},howto:false,cubeSeen:false,dirSeen:0}; }
const NESTED=['setup','puz','rec','fair','daily','dstreak','tp','look','prefs','bk'];
// Old saves missing new fields are filled in from defSave() (one level deep for nested groups)
function loadSave(raw,reduced){ const d=defSave(reduced); let s=null; try{ s=raw?JSON.parse(raw):null; }catch(e){ s=null; }
  if(!s||typeof s!=='object') return d;
  for(const k in d){ if(s[k]===undefined) continue; if(NESTED.includes(k)&&s[k]&&typeof s[k]==='object'&&!Array.isArray(s[k])) d[k]=Object.assign(d[k],s[k]); else d[k]=s[k]; }
  return d; }
const fmtTime=ms=>{ const s=Math.max(0,Math.floor(ms/1000)); return Math.floor(s/60)+':'+String(s%60).padStart(2,'0'); };
const strengthName=n=>STRENGTHS[n].name;
const TFX=(t,...a)=>(typeof TF==='function'?TF(t,...a):t.replace(/\{(\d)\}/g,(_,n)=>a[n]));

// ---------- cosmetics ----------
// Unlocks: lvl (XP level), req (an achievement) or stars (campaign star total). The Marked checkers, large-pip dice and
// the high-contrast board are free settings, never locked.
const COS={
 board:[{id:'walnut',name:'Walnut & Felt'},{id:'slate',name:'Slate',lvl:2},{id:'linen',name:'Linen',lvl:5},{id:'mosaic',name:'Mosaic',lvl:8},{id:'midnight',name:'Midnight',stars:75}],
 men:[{id:'classic',name:'Classic'},{id:'flat',name:'Flat',lvl:3},{id:'coin',name:'Coin',lvl:6},{id:'pixel',name:'Pixel',lvl:9},{id:'glass',name:'Glass',stars:30},{id:'marble',name:'Marble',stars:135}],
 dice:[{id:'ivory',name:'Ivory'},{id:'ink',name:'Ink',lvl:4},{id:'brass',name:'Brass',lvl:7},{id:'gem',name:'Gem',req:'prime'}],
 roll:[{id:'tumble',name:'Tumble'},{id:'spin',name:'Spin',lvl:5},{id:'cup',name:'Cup',req:'match3'}],
 win:[{id:'none',name:'None'},{id:'confetti',name:'Confetti',lvl:2},{id:'diceshower',name:'Dice Shower',lvl:7},{id:'fireworks',name:'Fireworks',req:'perfect'}],
 track:[{id:'courtyard',name:'Lantern Court'},{id:'caravan',name:'Caravan',lvl:10},{id:'daylight',name:'Daylight',req:'dstar1'}],
 amb:[{id:'none',name:'No ambience'},{id:'yard',name:'Courtyard',lvl:4},{id:'rain',name:'Rain',lvl:8},{id:'cafe',name:'Café',req:'pstreak10'}],
 sound:[{id:'wood',name:'Wood'},{id:'felt',name:'Felt',lvl:3},{id:'chip',name:'Chiptune',lvl:9}]};
const COS_KINDS=[['board','Board'],['men','Checkers'],['dice','Dice'],['roll','Roll style'],['win','Win effect'],['track','Music'],['amb','Ambience'],['sound','Sound pack']];
const owned=(S,it)=>(!it.lvl||levelOf(S.xp)>=it.lvl)&&(!it.req||!!S.ach[it.req])&&(!it.stars||totalStars(S)>=it.stars);
const findCos=(kind,id)=>COS[kind].find(c=>c.id===id)||COS[kind][0];
function rewardsAt(level){ const o=[]; for(const [k,n] of COS_KINDS) for(const it of COS[k]) if(it.lvl===level) o.push(`${it.name} (${n.toLowerCase()})`); return o; }
const STARTER='Walnut & Felt board, Classic checkers, Ivory dice, Tumble rolls, Lantern Court music, Wood sounds';
const starUnlocks=()=>COS_KINDS.flatMap(([k,n])=>COS[k].filter(it=>it.stars).map(it=>({stars:it.stars,text:`${it.name} (${n.toLowerCase()})`}))).sort((a,b)=>a.stars-b.stars);

// ---------- hints and XP ----------
function refreshHints(S,today){ if(S.hintDate!==today){ S.hints=Math.max(S.hints||0,HINT_CAP); S.hintDate=today; } return S.hints; }
function useHint(S){ if(S.hints<=0) return false; S.hints--; return true; }
function addXP(S,n){ const before=levelOf(S.xp); S.xp+=Math.max(0,Math.round(n)); const after=levelOf(S.xp), rewards=[];
  for(let l=before+1;l<=after;l++) rewards.push(...rewardsAt(l)); const ups=after-before; if(ups>0) S.hints=Math.min(HINT_MAX,(S.hints||0)+ups);
  return {xp:Math.round(n),before,after,rewards,hints:ups}; }
const xpNext=S=>{ const l=levelOf(S.xp); return l>=MAXL?null:LVXP[l]; };
// A win pays 9 × strength; matches ×1.5, ×2 or ×2.5 (to 3, 5, 7); assisted wins half. A loss pays a quarter when it was
// played with 75% accuracy or more and no assists: dice decide many games.
const MATCH_X={0:1,3:1.5,5:2,7:2.5};
const classicXP=(level,len,won,assisted)=>won?Math.round(9*level*MATCH_X[len]*(assisted?.5:1)):0;
const lossXP=(level,len,assisted,acc)=>assisted||acc==null||acc<ACC_STAR?0:Math.round(9*level*MATCH_X[len]/4);
function puzzleXP(S,today){ const d=S.rec.puzDay; if(d.date!==today){ d.date=today; d.xp=0; } const x=Math.min(2,30-d.xp); d.xp+=Math.max(0,x); return Math.max(0,x); }

// ---------- records ----------
// o: {level, len, cube, won, mults (win types of the games you won)}. An abandoned Classic game is a loss for the streak.
function recordGame(S,o){ const R=S.rec, r=R.by[o.level]||(R.by[o.level]={w:0,l:0}), fresh=[], k=o.won?'w':'l'; if(o.cube) R.cube[k]++; else r[k]++; R.games++;
  for(const m of o.mults||[]){ if(m===2) R.gammons++; if(m===3) R.backs++; }
  if(o.won){ R.wins++; if(o.len) R.matches++; R.streak++; if(R.streak>R.bestStreak){ R.bestStreak=R.streak; if(R.streak>1) fresh.push('Longest win streak'); } } else R.streak=0; return fresh; }
const gameStars=(won,assisted,acc)=>[won?1:0,won&&!assisted?1:0,won&&acc!=null&&acc>=ACC_STAR?1:0];

// ---------- the puzzle bank (made by tools/build_puzzles.js) ----------
// A play puzzle: position (14, you are Light) + roll (1) + theme (1) + grade (1) + the right plays, 2 characters each.
// A cube puzzle: position + 'x' + 'C' + grade + answer (D double, W roll on, T take, P drop) + five chances, 2 each.
const PUZ_GRADES=['Easy','Normal','Hard','Expert'];
const PUZ_THEMES=[['O','Opening'],['H','Hit or run'],['B','Build'],['S','Safe play'],['E','Bear-off'],['C','Cube']];
const themeName=t=>(PUZ_THEMES.find(x=>x[0]===t)||['',''])[1];
function decodePuzzle(e){ const th=e[15], o={id:e.slice(0,15)+(th==='C'?e[17]:''),raw:e,p:posFrom(e.slice(0,14)),th,grade:+e[16]};
  if(th==='C'){ o.act=e[17]; o.offer=o.act==='T'||o.act==='P'; o.y=[0,1,2,3,4].map(i=>parseInt(e.substr(18+i*2,2),36)/1000); } else { o.d=ROLLS[parseInt(e[14],36)].slice(); o.ok=[]; for(let i=17;i<e.length;i+=2) o.ok.push(parseInt(e.substr(i,2),36)); }
  return o; }
let PUZ_LIST=null;
const puzList=()=>PUZ_LIST||(PUZ_LIST=PUZ_C.split(',').filter(Boolean).map(e=>({e,th:e[15],grade:+e[16]})));
const puzzlePlays=pz=>sortedPlays(pz.p,0,pz.d);
const playOk=(pz,p)=>puzzlePlays(pz).some((x,i)=>pz.ok.includes(i)&&samePos(x.p,p));
const bestPlayOf=pz=>puzzlePlays(pz)[pz.ok[0]];
const cubeOk=(pz,act)=>act===pz.act;
// Classic Puzzles: by grade or theme; no repeats until that part of the bank is used up
function pickPuzzle(S,o,rnd){ const key=o.by==='theme'?'t:'+o.theme:'g:'+o.grade, pool=puzList().filter(p=>o.by==='theme'?p.th===o.theme:p.grade===+o.grade); if(!pool.length) return null;
  const idOf=p=>p.e.slice(0,15); let used=S.pused[key]||[], left=pool.filter(p=>!used.includes(idOf(p))); if(!left.length){ used=[]; left=pool; } const p=left[Math.floor(rnd()*left.length)]; used.push(idOf(p)); S.pused[key]=used; return decodePuzzle(p.e); }
// Puzzle Streak: first-try solves in a row, getting harder (Easy for 4, then Normal to 10, Hard to 18, then Expert)
const streakGrade=n=>n<4?0:n<10?1:n<18?2:3;
function pickStreak(n,rnd,avoid){ const pool=puzList().filter(p=>p.grade===streakGrade(n)), free=pool.filter(p=>!(avoid||[]).includes(p.e.slice(0,15))), L=free.length?free:pool; return L.length?decodePuzzle(L[Math.floor(rnd()*L.length)].e):null; }
const puzzleStars=(solved,wrong,hints)=>[solved?1:0,solved&&!wrong?1:0,solved&&!hints?1:0];
function recordPuzzle(S,solved,wrong,hints,today){ const R=S.rec, fresh=[]; let xp=0;
  if(solved){ R.puzSolved++; if(!wrong){ R.puzFirst++; R.puzStreak++; if(R.puzStreak>R.puzBest){ R.puzBest=R.puzStreak; if(R.puzBest>1) fresh.push('Puzzle streak'); } if(!hints&&today) xp=puzzleXP(S,today); } else R.puzStreak=0; } else R.puzStreak=0;
  return {xp,fresh}; }
// Counting questions (the technique sets): "pips" asks who leads the race and by how much; "shots" how many rolls hit.
// Entry: position + 'P' or 'S'. Four answers, always in rising order.
function countPuzzle(e){ const p=posFrom(e.slice(0,14)), kind=e[14]==='P'?'pips':'shots', ans=kind==='pips'?pips(p,1)-pips(p,0):shotsExact(p,1), r=rngFor('BGQ|'+e), opts=[ans], gap=kind==='pips'?[4,5,7,9,11]:[2,3,4,6,8];
  while(opts.length<4){ const v=ans+(r()<.5?-1:1)*gap[Math.floor(r()*gap.length)]; if(!opts.includes(v)&&(kind==='pips'?v!==0:v>0&&v<36)) opts.push(v); } return {id:e,raw:e,count:kind,p,ans,opts:opts.sort((a,b)=>a-b),grade:0,th:'Q'}; }
const anyPuzzle=e=>e.length===15?countPuzzle(e):decodePuzzle(e);

// ---------- campaign ----------
const campOf=(S,id)=>S.camp[id]||{s:[0,0,0],tries:0};
const campStars=(S,id)=>campOf(S,id).s.reduce((a,b)=>a+b,0);
const totalStars=S=>LEVELS.reduce((a,L)=>a+campStars(S,L.id),0);
const campCleared=(S,id)=>!!campOf(S,id).s[0];
const campDone=(S,c)=>campCleared(S,LEVELS.find(L=>L.camp===c&&L.n===15).id);
const campOpen=(S,c)=>c===0||campDone(S,c-1);
const unlocked=(S,Lv)=>campOpen(S,Lv.camp)&&(Lv.n===1||campCleared(S,LEVELS.find(L=>L.camp===Lv.camp&&L.n===Lv.n-1).id));
const levelById=id=>LEVELS.find(L=>L.id===id);
const isSet=L=>L.type==='set'||L.type==='tech';
// a drill's goal: win, get the back checkers out within so many turns, or not lose a gammon
const GOALS={win:'Win from this position',escape:'Get both back checkers out of their home within {0} turns',save:'Take at least one checker off before they finish'};
const goalLine=L=>L.type==='drill'?TFX(GOALS[L.goal],L.turns):isSet(L)?'':L.len?TFX('Win the match to {0}',L.len):'Win the game';
function levelStarText(L){ if(isSet(L)) return ['Solve every puzzle','Every puzzle on the first try','No hints']; return [goalLine(L),'No assists (hints or takebacks)',TFX('Accuracy {0}% or more',ACC_STAR)]; }
// has the drill been decided? 'yes', 'no' or null (still playing). st: the state now
function drillResult(L,st){ if(L.goal==='escape'){ if(!backMen(st.pos,0)) return 'yes'; if(st.over||st.turns.filter(t=>t.s===0&&t.m).length>=L.turns) return 'no'; return null; }
  if(L.goal==='save'){ if(borneOff(st.pos,0)>0) return 'yes'; return st.over?(st.winner===0?'yes':'no'):null; }
  return st.over?(st.winner===0?'yes':'no'):null; }
// o: {cleared, s2, s3} → stars build up across attempts, each earned once
function campaignResult(S,Lv,o){ const c=campOf(S,Lv.id), C=CAMPS[Lv.camp], wasDone=campDone(S,Lv.camp), fresh=[]; let xp=0; const earned=[o.cleared?1:0,o.cleared&&o.s2?1:0,o.cleared&&o.s3?1:0];
  c.tries=(c.tries||0)+1; earned.forEach((e,i)=>{ if(e&&!c.s[i]){ c.s[i]=1; fresh.push(i); xp+=C.xp; } }); S.camp[Lv.id]=c; const finished=!wasDone&&campDone(S,Lv.camp); if(finished) xp+=C.bonus;
  return {earned,fresh,stars:campStars(S,Lv.id),xp,finished}; }
// the accuracy star arrives when the analysis is ready; once a level is cleared, it can also be earned in a game you lose
function campaignAccStar(S,Lv,acc){ if(!Lv||isSet(Lv)||acc==null||acc<ACC_STAR) return null; const c=campOf(S,Lv.id); if(!c.s[0]||c.s[2]) return null; c.s[2]=1; S.camp[Lv.id]=c; return {xp:CAMPS[Lv.camp].xp}; }

// ---------- Daily ----------
// BGD1: three positions a day from their own part of the bank, the same for everyone. Each weekday has its own list, used one a
// week in order from Monday 21 December 2026, so nothing repeats until the list runs out.
const dayNum=date=>{ const [y,m,d]=date.split('-').map(Number); return Math.round(Date.UTC(y,m-1,d)/864e5); };
const weekdayOf=date=>{ const [y,m,d]=date.split('-').map(Number); return new Date(Date.UTC(y,m-1,d)).getUTCDay(); };
const DAILY_BASE=dayNum('2026-12-21');
const DAILY_PLAN=[[['B',3],['H',3],['C',3]],[['O',0],['E',0],['B',0]],[['H',0],['S',0],['O',0]],[['B',1],['H',1],['E',1]],[['S',1],['O',1],['B',1]],[['H',2],['S',2],['E',2]],[['B',2],['H',2],['S',2]]]; // Sunday … Saturday
const DAILY_GRADE=[3,0,0,1,1,2,2];
const DAILY_LISTS={};
function dailyWeeks(w){ return DAILY_LISTS[w]||(DAILY_LISTS[w]=(PUZ_D[w]||'').split(',').filter(Boolean)); }
function dailySet(date){ const w=weekdayOf(date), L=dailyWeeks(w), n=Math.floor(L.length/3); if(!n) return null; const k=((Math.floor((dayNum(date)-DAILY_BASE)/7)%n)+n)%n; return L.slice(k*3,k*3+3); }
const dailyFingerprint=date=>(dailySet(date)||[]).map(e=>e.slice(0,15)).join('.');
function dailyFor(S,date){ if(S.daily.date!==date) S.daily={date,scored:false,cleared:false,stars:0,time:0,first:0,hints:0,run:null,practice:null}; return S.daily; }
// o: {solved (0–3), first (0–3), hints, time}. Ending early counts as the attempt too.
function dailyResult(S,date,o,today){ const d=dailyFor(S,date); if(d.scored) return null; const won=o.solved===3, st=[won?1:0,won&&o.first===3?1:0,won&&!o.hints?1:0], stars=st.reduce((a,b)=>a+b,0);
  Object.assign(d,{scored:true,cleared:won,stars,time:o.time,first:o.first,hints:o.hints,run:null}); S.dhist[date]={won,stars,time:o.time,first:o.first}; const keys=Object.keys(S.dhist).sort(); while(keys.length>7) delete S.dhist[keys.shift()];
  let xp=0; if(won){ S.dclears=(S.dclears||0)+1; xp=20*(date===today?2:1); if(stars===3) S.d3=(S.d3||0)+1; const n=dayNum(date), last=S.dstreak.last?dayNum(S.dstreak.last):-99;
    if(n!==last){ S.dstreak.cur=n===last+1?S.dstreak.cur+1:1; S.dstreak.last=date; S.dstreak.best=Math.max(S.dstreak.best,S.dstreak.cur); } if(stars===3) S.dweek[weekdayOf(date)]=1; }
  return {stars:st,xp,won}; }
function streakNow(S,today){ const last=S.dstreak.last?dayNum(S.dstreak.last):-99; if(dayNum(today)-last>1) S.dstreak.cur=0; return S.dstreak.cur; }
const WD=['Sun','Mon','Tue','Wed','Thu','Fri','Sat'], MON=['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
// no spoilers: the share line never shows a play
function shareLine(date,o){ const [,m,dd]=date.split('-').map(Number); return `Backgammon Daily · ${WD[weekdayOf(date)]} ${dd} ${MON[m-1]} · ${'★'.repeat(o.stars)}${'☆'.repeat(3-o.stars)} · ${o.cleared?`${o.first} of 3 first try · ${fmtTime(o.time)}`:'not solved'}`; }

// ---------- 2-Player games list ----------
const tpFind=(S,id)=>S.tp.games.find(g=>g.id===id);
function tpSave(S,g){ const k=S.tp.games.findIndex(x=>x.id===g.id); if(k>=0) S.tp.games[k]=g; else S.tp.games.unshift(g); }
function tpDelete(S,id){ S.tp.games=S.tp.games.filter(g=>g.id!==id); if(!S.tp.deleted.includes(id)) S.tp.deleted.push(id); if(S.tp.deleted.length>200) S.tp.deleted.shift(); }
// a finished share-code or Nearby game won on this phone counts once toward Rivals; pass-and-play counts nothing
function tpCount(S,g,st){ if((g.mode!=='code'&&g.mode!=='near')||!st.over||S.tp.counted.includes(g.id)) return false; S.tp.counted.push(g.id); if(st.winner===g.me){ S.tp.wins++; return true; } return false; }

// ---------- achievements ----------
const ACH=[
 ...[1,2,3,4,5].map(n=>({id:'beat'+n,g:'Games',name:`Beat ${STRENGTHS[n].name}`,desc:`Win against strength ${n}`})),
 {id:'match3',g:'Games',name:'Match Winner',desc:'Win a match to 3',reward:'Cup roll style'},
 {id:'match7',g:'Games',name:'Long Haul',desc:'Win a match to 7'},
 {id:'champ',g:'Games',name:'Champion',desc:'Win a match to 5 or more against Titan'},
 {id:'gammon',g:'Games',name:'Gammon!',desc:'Win a gammon'},
 {id:'backg',g:'Games',name:'Backgammon!',desc:'Win a backgammon'},
 {id:'prime',g:'Games',name:'Full Prime',desc:'Build a wall of six points in a row',reward:'Gem dice'},
 {id:'shut',g:'Games',name:'Shut Out',desc:'Close your whole home board with one of theirs on the bar'},
 {id:'escape',g:'Games',name:'Great Escape',desc:'Win after being 60 or more pips behind'},
 {id:'lastroll',g:'Games',name:'Last Roll',desc:'Win when they needed just one more turn'},
 {id:'gooddbl',g:'Games',name:'Good Double',desc:'Win a game after your double was taken'},
 {id:'wellplayed',g:'Games',name:'Well Played',desc:'75% accuracy in a game you lost'},
 {id:'perfect',g:'Games',name:'Perfect Game',desc:'Win with accuracy 90% or more',reward:'Fireworks win effect'},
 {id:'p10',g:'Puzzles',name:'Puzzler',desc:'Solve 10 puzzles',n:10},{id:'p50',g:'Puzzles',name:'Student of the Board',desc:'Solve 50 puzzles',n:50},{id:'p100',g:'Puzzles',name:'Problem Solver',desc:'Solve 100 puzzles',n:100},{id:'p250',g:'Puzzles',name:'Pip Counter',desc:'Solve 250 puzzles',n:250},{id:'p500',g:'Puzzles',name:'Puzzle Master',desc:'Solve 500 puzzles',n:500},
 {id:'pstreak10',g:'Puzzles',name:'Hot Streak',desc:'A Puzzle Streak of 10',reward:'Café ambience'},{id:'pstreak25',g:'Puzzles',name:'Unstoppable',desc:'A Puzzle Streak of 25'},
 {id:'camp1',g:'Campaign',name:'On Point',desc:'Finish the Point campaign'},{id:'camp2',g:'Campaign',name:'Roadblock',desc:'Finish the Block campaign'},{id:'camp3',g:'Campaign',name:'In Your Prime',desc:'Finish the Prime campaign'},
 {id:'perf1',g:'Campaign',name:'Perfect Point',desc:'3 stars on every Point level'},{id:'perf2',g:'Campaign',name:'Perfect Block',desc:'3 stars on every Block level'},{id:'perf3',g:'Campaign',name:'Perfect Prime',desc:'3 stars on every Prime level'},
 {id:'drills',g:'Campaign',name:'Drill Master',desc:'3 stars on every drill'},
 {id:'d7',g:'Daily',name:'Week of Dailies',desc:'Solve 7 Dailies',n:7},{id:'d30',g:'Daily',name:'Daily Regular',desc:'Solve 30 Dailies',n:30},{id:'d100',g:'Daily',name:'Daily Devotee',desc:'Solve 100 Dailies',n:100},
 {id:'dstar1',g:'Daily',name:'Daily Star',desc:'3 stars on a Daily',n:1,reward:'Daylight music'},{id:'dstar10',g:'Daily',name:'Star Collector',desc:'3 stars on 10 Dailies',n:10},{id:'dstar30',g:'Daily',name:'Constellation',desc:'3 stars on 30 Dailies',n:30},
 {id:'dstreak',g:'Daily',name:'Daily Streak',desc:'Solve the Daily 7 days in a row'},{id:'dweek',g:'Daily',name:'Full Week',desc:"3 stars on every weekday's Daily (Monday–Sunday, any weeks)"},
 ...[5,10,20,50,100].map((n,i)=>({id:'riv'+(i+1),g:'2-Player',name:'Rivals '+['I','II','III','IV','V'][i],desc:`Win ${n} share-code or Nearby games`,n})),
 {id:'neigh',g:'2-Player',name:'Neighbours',desc:'Win a Nearby game'},{id:'circle',g:'2-Player',name:'Circle of Friends',desc:'Play Nearby with 3 different friends',n:3}];
// what happened in a finished game or match, seen by side `me`
function gameFacts(g,me){ const st=stateOf(g), f={won:st.winner===me,len:st.len,mults:[],prime:false,shut:false,escape:false,lastroll:false,gooddbl:false}; let taken=false, behind=0, prev=null;
  st.turns.forEach(t=>{ if(t.cubeAct==='T'&&t.s!==me) taken=true;
    if(t.m){ const q=posFrom(g.ev[t.n].slice(1)); if(t.s===me){ if(longestWall(q,me)>=6) f.prime=true; if(homeMade(q,me)===6&&q[(1-me)*25+BAR]) f.shut=true; } behind=Math.max(behind,pips(q,me)-pips(q,1-me)); prev=q; }
    if(t.end){ if(t.w===me){ f.mults.push(t.mult); if(taken) f.gooddbl=true; if(behind>=60&&t.how==='off') f.escape=true; if(t.how==='off'&&prev&&oneTurnLeft(prev,1-me)) f.lastroll=true; } taken=false; behind=0; prev=null; } }); return f; }
// could this side finish with some single roll (at most 4 checkers left, all at home)?
function oneTurnLeft(p,s){ if(onBoard(p,s)>4||rearOf(p,s)>5) return false; return genPlays(p,s,6,6).some(x=>!onBoard(x.p,s)); }
// ctx: {mode, won, level, facts, acc, assisted, practice, local}
function checkAch(S,ctx){ const got=[], give=id=>{ if(!S.ach[id]){ S.ach[id]=Date.now(); got.push(id); } }; if(ctx.practice) return got;
  if(ctx.mode==='tp'){ if(!ctx.local){ for(const a of ACH) if(a.id.startsWith('riv')&&S.tp.wins>=a.n) give(a.id); if((S.tp.nearWins||0)>=1) give('neigh'); if((S.tp.nearFriends||[]).length>=3) give('circle'); } return got; }
  if((ctx.mode==='classic'||ctx.mode==='campaign')&&ctx.facts){ const f=ctx.facts; if(f.prime) give('prime'); if(f.shut) give('shut'); if(f.mults.includes(2)) give('gammon'); if(f.mults.includes(3)) give('backg'); if(f.gooddbl) give('gooddbl');
    if(ctx.won){ if(ctx.level) give('beat'+ctx.level); if(f.len===3) give('match3'); if(f.len===7) give('match7'); if(f.len>=5&&ctx.level===5) give('champ'); if(f.escape) give('escape'); if(f.lastroll) give('lastroll'); } }
  if(ctx.acc!=null){ if(ctx.won&&ctx.acc>=90) give('perfect'); if(ctx.won===false&&ctx.acc>=ACC_STAR) give('wellplayed'); }
  const R=S.rec; for(const a of ACH) if(a.g==='Puzzles'&&a.n&&R.puzSolved>=a.n) give(a.id); if(R.puzBest>=10) give('pstreak10'); if(R.puzBest>=25) give('pstreak25');
  if(ctx.mode==='campaign'){ CAMPS.forEach((cp,i)=>{ if(campDone(S,i)) give('camp'+(i+1)); if(LEVELS.filter(L=>L.camp===i).every(L=>campStars(S,L.id)>=3)) give('perf'+(i+1)); }); if(LEVELS.filter(L=>L.type==='drill').every(L=>campStars(S,L.id)>=3)) give('drills'); }
  if(ctx.mode==='daily'){ const n=S.dclears||0, s3=S.d3||0; for(const [id,v,k] of [['d7',n,7],['d30',n,30],['d100',n,100],['dstar1',s3,1],['dstar10',s3,10],['dstar30',s3,30]]) if(v>=k) give(id); if(S.dstreak.cur>=7) give('dstreak'); if(S.dweek.every(Boolean)) give('dweek'); }
  return got; }
const achProgress=(S,a)=>a.g==='Puzzles'&&a.n?Math.min(S.rec.puzSolved,a.n):a.id.startsWith('pstreak')?Math.min(S.rec.puzBest,a.id==='pstreak10'?10:25):/^d\d/.test(a.id)?Math.min(S.dclears||0,a.n):/^dstar/.test(a.id)?Math.min(S.d3||0,a.n):a.id==='dweek'?S.dweek.filter(Boolean).length:a.id==='circle'?Math.min((S.tp.nearFriends||[]).length,3):a.id==='neigh'?null:a.g==='2-Player'?Math.min(S.tp.wins,a.n):null;
const achTotal=a=>a.n||(a.id==='dweek'?7:a.id==='pstreak10'?10:a.id==='pstreak25'?25:null);

// ---------- post-game analysis queue ----------
// Entry: {id, mode, lid, level, g, won, assisted, out, acc}. It runs in the background in slices and resumes after leaving.
function queueAnalysis(S,e){ S.anq=S.anq.filter(x=>x.id!==e.id); S.anq.push(e); while(S.anq.length>6) S.anq.shift(); }
function analysisDone(S,e,sum){ const acc=sum.acc[0]; e.acc=acc; const out={acc,star:false,xp:0,ach:[],well:false}; if(acc==null) return out; if(acc>S.rec.bestAcc) S.rec.bestAcc=acc;
  if(e.mode==='campaign'){ const r=campaignAccStar(S,levelById(e.lid),acc); if(r){ out.star=true; out.xp=r.xp; } } else if(e.won&&acc>=ACC_STAR) out.star=true;
  if(!e.won&&acc>=ACC_STAR){ out.well=true; if(e.mode==='classic') out.xp=lossXP(e.level,e.g.len||0,e.assisted,acc); }
  out.ach=checkAch(S,{mode:e.mode,won:!!e.won,acc}); return out; }

// ---------- backup (Backgammon only) ----------
const b64e=str=>{ const u=new TextEncoder().encode(str); let b=''; for(let i=0;i<u.length;i++) b+=String.fromCharCode(u[i]); return btoa(b); };
const b64d=b=>new TextDecoder().decode(Uint8Array.from(atob(b),c=>c.charCodeAt(0)));
const backupPlain=S=>'BACKGAMMON1.'+b64e(JSON.stringify(S));
function parseBackup(text){ const m=/BACKGAMMON1\.([A-Za-z0-9+/=]+)/.exec(String(text||'')); if(!m) return null; try{ const o=JSON.parse(b64d(m[1])); return o&&typeof o==='object'&&typeof o.xp==='number'?o:null; }catch(e){ return null; } }

// ---------- Arcade contract ----------
// Shared settings live in arcade.v1 (read only, never written). They're applied in memory only.
function readArcade(store){ try{ const a=JSON.parse(store.get(ARCADE_KEY)||'null'); return a&&typeof a==='object'?a:null; }catch(e){ return null; } }
function applyShared(S,a){ if(!a) return S; const o=Object.assign({},S), set=a.set||{}; for(const k of SHARED) if(set[k]!==undefined) o[k]=set[k]; if(typeof a.name==='string'&&a.name) o.name=a.name; return o; }
function summary(S){ const l=levelOf(S.xp); return {v:1,game:GAME_ID,ver:VERSION,level:l,maxLevel:MAXL,xp:S.xp,xpLevel:l,xpNext:xpNext(S),ach:ACH.map(a=>[a.name,a.desc,!!S.ach[a.id]]),
    hi:[['Wins',String(S.rec.wins)],['Puzzles solved',String(S.rec.puzSolved)],['Campaign stars',`${totalStars(S)}/${LEVELS.length*3}`]],last:Date.now()}; }
