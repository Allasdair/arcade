// ===================== Four in a Row core =====================
// Save, XP and levels, hints, records, stars, puzzles, the Daily, the campaign, 2-Player games, achievements,
// cosmetics, backup and the Arcade contract. No DOM: storage is passed in, so Node tests can run it.
const VERSION='0.1.0', GAME_ID='fourinarow', KEY='fourinarow.v1', SUMKEY='arcade.summary.fourinarow', ARCADE_KEY='arcade.v1';
const MAXL=10, LVXP=[0,50,150,300,525,825,1225,1725,2375,3175]; // Sweep's first 10 steps: 50,100,150,225,300,400,500,650,800
const levelOf=xp=>{ let l=1; while(l<MAXL&&xp>=LVXP[l]) l++; return l; };
const SHARED=['appearance','motion','sfx','music','haptics','fullscreen','cb','lefty','lang'];
const HINT_CAP=5, HINT_MAX=99;
const ACC_STAR=75; // the third star in Classic and campaign games: the share of your real choices that kept your best result
const parFor=n=>Math.ceil(n*1.5)+2; // par discs in drills and positions, from the solver's fastest win (never more than the discs left)

function defSave(reduced){ return {v:1,xp:0,ach:{},camp:{},campTab:0,hints:HINT_CAP,hintDate:'',
  setup:{level:3,grid:'standard',first:'you'},nextFirst:'you',puz:{by:'grade',grade:'easy',theme:'w2'},pused:{},
  rec:{by:{},grid:{},streak:0,bestStreak:0,games:0,wins:0,diag:0,grids:{},puzSolved:0,puzFirst:0,puzStreak:0,puzBest:0,puzDay:{date:'',xp:0},pp:{a:0,b:0,d:0}},
  daily:{date:'',scored:false,cleared:false,stars:0,time:0,first:false,hints:0,run:null,practice:null},
  dhist:{},dstreak:{cur:0,best:0,last:''},dweek:[0,0,0,0,0,0,0],dclears:0,d3:0,
  tp:{games:[],deleted:[],wins:0,counted:[],nearWins:0,nearGames:0,nearFriends:[]},anq:[],
  look:{discs:'coral',grid:'slate',fall:'bounce',line:'glow',win:'none',track:'recess',amb:'none',sound:'clack'},
  prefs:{preview:true,threats:false,confirm:false,cols:true,delay:true,analyse:true,marked:false,contrast:false,speed:'normal'},
  sfx:true,music:true,haptics:true,motion:!reduced,appearance:'system',fullscreen:false,cb:false,lefty:false,lang:'auto',name:'',
  run:null,seenVer:'',bk:{last:0},howto:false}; }
const NESTED=['setup','puz','rec','daily','dstreak','tp','look','prefs','bk'];
// Old saves missing new fields are filled in from defSave() (one level deep for nested groups)
function loadSave(raw,reduced){ const d=defSave(reduced); let s=null; try{ s=raw?JSON.parse(raw):null; }catch(e){ s=null; }
  if(!s||typeof s!=='object') return d;
  for(const k in d){ if(s[k]===undefined) continue;
    if(NESTED.includes(k)&&s[k]&&typeof s[k]==='object'&&!Array.isArray(s[k])) d[k]=Object.assign(d[k],s[k]); else d[k]=s[k]; }
  return d; }
const fmtTime=ms=>{ const s=Math.max(0,Math.floor(ms/1000)); return Math.floor(s/60)+':'+String(s%60).padStart(2,'0'); };
const strengthName=n=>STRENGTHS[n].name;

// ---------- cosmetics ----------
// Unlocks: lvl (XP level), req (an achievement) or stars (campaign star total). In every disc set the two sides differ
// in brightness and carry a different mark. The Marked set and the high-contrast grid are free settings, never locked.
const COS={
 discs:[{id:'coral',name:'Coral & Cream'},{id:'fruit',name:'Fruit',lvl:3},{id:'buttons',name:'Buttons',lvl:6},{id:'pixel',name:'Pixel',lvl:9},{id:'planets',name:'Planets',stars:30},{id:'gems',name:'Gems',stars:135}],
 grid:[{id:'slate',name:'Slate'},{id:'birch',name:'Birch',lvl:2},{id:'blueprint',name:'Blueprint',lvl:5},{id:'neon',name:'Neon',lvl:8},{id:'night',name:'Night Sky',stars:75}],
 fall:[{id:'bounce',name:'Bounce'},{id:'feather',name:'Feather',lvl:4},{id:'heavy',name:'Heavy',lvl:7},{id:'comet',name:'Comet',req:'lightning'}],
 line:[{id:'glow',name:'Glow'},{id:'ribbon',name:'Ribbon',lvl:5},{id:'sparks',name:'Sparks',req:'double'}],
 win:[{id:'none',name:'None'},{id:'confetti',name:'Confetti',lvl:2},{id:'spill',name:'Spill',lvl:7},{id:'fireworks',name:'Fireworks',req:'beat8'}],
 track:[{id:'recess',name:'Recess'},{id:'skyline',name:'Skyline',lvl:10},{id:'daylight',name:'Daylight',req:'dstar1'}],
 amb:[{id:'none',name:'No ambience'},{id:'playground',name:'Playground',lvl:4},{id:'rain',name:'Rain',lvl:8},{id:'hall',name:'Arcade Hall',req:'pstreak10'}],
 sound:[{id:'clack',name:'Clack'},{id:'wood',name:'Wood',lvl:3},{id:'chip',name:'Chiptune',lvl:9}]};
const COS_KINDS=[['discs','Disc set'],['grid','Grid'],['fall','Drop style'],['line','Winning line'],['win','Win effect'],['track','Music'],['amb','Ambience'],['sound','Sound pack']];
const owned=(S,it)=>(!it.lvl||levelOf(S.xp)>=it.lvl)&&(!it.req||!!S.ach[it.req])&&(!it.stars||totalStars(S)>=it.stars);
const findCos=(kind,id)=>COS[kind].find(c=>c.id===id)||COS[kind][0];
function rewardsAt(level){ const o=[]; for(const [k,n] of COS_KINDS) for(const it of COS[k]) if(it.lvl===level) o.push(`${it.name} (${n.toLowerCase()})`); return o; }
const STARTER='Coral & Cream discs, Slate grid, Bounce drop, Glow line, Recess music, Clack sounds';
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
// Classic game: a win pays 3 + 3 × strength (6–27); a draw half; an assisted result half again; losses nothing.
function classicXP(level,result,assisted){ const base=3+3*level; let x=result==='win'?base:result==='draw'?base/2:0; if(assisted) x/=2; return Math.round(x); }
// Puzzles: 2 XP per Classic puzzle solved first try, capped at 30 a day
function puzzleXP(S,today){ const d=S.rec.puzDay; if(d.date!==today){ d.date=today; d.xp=0; } const x=Math.min(2,30-d.xp); d.xp+=Math.max(0,x); return Math.max(0,x); }

// ---------- records ----------
// wins, draws and losses per grid × strength × who started; fastest win, best accuracy and best streak per grid.
// An abandoned Classic game counts as a loss for the streak.
const recKey=(grid,level,side)=>grid+'|'+level+'|'+(side===0?'y':'c');
const gridRec=(S,grid)=>S.rec.grid[grid]||(S.rec.grid[grid]={fast:0,acc:0,best:0,cur:0,w:0,d:0,l:0});
function recordGame(S,o){ // o: {level, side (0 = you started), grid, result 'win'|'draw'|'loss', discs (yours)}
  const k=recKey(o.grid,o.level,o.side), r=S.rec.by[k]||(S.rec.by[k]={w:0,d:0,l:0}), R=S.rec, Q=gridRec(S,o.grid), fresh=[];
  r[o.result[0]]++; Q[o.result[0]]++; R.games++;
  if(o.result==='win'){ R.wins++; R.streak++; Q.cur++; R.grids[o.grid]=1; if(R.streak>R.bestStreak) R.bestStreak=R.streak; if(Q.cur>Q.best){ Q.best=Q.cur; if(Q.cur>1) fresh.push('Longest win streak'); }
    if(o.discs&&(!Q.fast||o.discs<Q.fast)){ if(Q.fast) fresh.push('Fastest win'); Q.fast=o.discs; } } else { R.streak=0; Q.cur=0; }
  return fresh; }
// who starts the next Classic game: a choice, or whoever lost the last one (after a draw, whoever didn't start it)
const firstSide=S=>S.setup.first==='you'?0:S.setup.first==='cpu'?1:S.nextFirst==='cpu'?1:0;
function noteFirst(S,result,side){ S.nextFirst=result==='win'?'cpu':result==='loss'?'you':side===0?'cpu':'you'; }
// Classic game stars: ★ win, ★ no assists (no hints, takebacks or threats helper), ★ accuracy ≥ 75% (arrives with the analysis)
function gameStars(won,assisted,acc){ return [won?1:0,won&&!assisted?1:0,won&&acc!=null&&acc>=ACC_STAR?1:0]; }

// ---------- the puzzle bank (generated and proved by tools/build_puzzles.js) ----------
// PUZ_C: {group: entries}, PUZ_D: [entries per weekday, Sunday first]. Entry: 9 characters of position (engine.js), a
// grade 0–3, and for block and rescue the columns to play (yours, theirs, yours).
const GRADES=[['easy','Easy'],['normal','Normal'],['hard','Hard'],['expert','Expert']];
const PUZ_THEMES=[['w1','Win in 1'],['w2','Win in 2'],['w3','Win in 3'],['w4','Win in 4'],['w5','Win in 5'],['w6','Win in 6'],['w7','Win in 7'],['w8','Win in 8'],['b','Block'],['r','Rescue']];
function decodePuzzle(e){ const [k,x]=e.split(':'), z={id:e,pos:x.slice(0,9),grade:+x[9]||0,kind:k==='b'?'block':k==='r'?'rescue':'win',n:1}; if(z.kind==='win') z.n=+k[1]; else { z.sol=[...x.slice(10)].map(Number); z.n=(z.sol.length+1)/2; } return z; }
const themeOf=z=>z.kind==='win'?'w'+z.n:z.kind[0];
const puzTitle=z=>PUZ_THEMES.find(t=>t[0]===themeOf(z))[1];
let PUZ_LIST=null;
function puzList(){ if(!PUZ_LIST){ PUZ_LIST=[]; for(const k in PUZ_C) for(const e of PUZ_C[k].split(',')) if(e) PUZ_LIST.push(decodePuzzle(k+':'+e)); } return PUZ_LIST; }
const puzDaily=w=>PUZ_D[w].split(',').map(decodePuzzle);
const inPuzGroup=(z,o)=>o.by==='theme'?themeOf(z)===o.theme:GRADES[z.grade][0]===o.grade;
// Classic Puzzles: by grade or theme; no repeats until that part of the bank is used up
function pickPuzzle(S,o,rnd){ const key=o.by==='theme'?'t:'+o.theme:'g:'+o.grade, pool=puzList().filter(z=>inPuzGroup(z,o)); if(!pool.length) return null;
  let used=S.pused[key]||[]; const tag=z=>z.pos; let left=pool.filter(z=>!used.includes(tag(z))); if(!left.length){ used=[]; left=pool; }
  const z=left[Math.floor(rnd()*left.length)]; used.push(tag(z)); S.pused[key]=used; return z; }
// Puzzle Streak: first-try solves in a row; 3 easy ones, then 5 normal, 8 hard, and expert from there
const streakGrade=n=>n<3?0:n<8?1:n<16?2:3;
function pickStreak(n,rnd,avoid){ const g=streakGrade(n), all=puzList().filter(z=>z.grade===g&&z.n>0), left=all.filter(z=>!(avoid||[]).includes(z.pos)), pool=left.length?left:all; return pool.length?pool[Math.floor(rnd()*pool.length)]:null; }
// puzzle stars: ★ solved, ★ first try (no wrong moves), ★ no hints
const puzzleStars=(solved,wrong,hints)=>[solved?1:0,solved&&!wrong?1:0,solved&&!hints?1:0];
function recordPuzzle(S,pz,solved,wrong,hints,today){ const R=S.rec, fresh=[]; let xp=0;
  if(solved){ R.puzSolved++; if(!wrong){ R.puzFirst++; R.puzStreak++; if(R.puzStreak>R.puzBest){ R.puzBest=R.puzStreak; fresh.push('Puzzle streak'); } if(!hints) xp=puzzleXP(S,today); } else R.puzStreak=0; }
  else R.puzStreak=0;
  return {xp,fresh}; }

// ---------- campaign ----------
const campOf=(S,id)=>S.camp[id]||{s:[0,0,0],tries:0,best:0};
const campStars=(S,id)=>campOf(S,id).s.reduce((a,b)=>a+b,0);
const totalStars=S=>LEVELS.reduce((a,L)=>a+campStars(S,L.id),0);
const campCleared=(S,id)=>!!campOf(S,id).s[0];
const campDone=(S,c)=>campCleared(S,LEVELS.find(L=>L.camp===c&&L.n===15).id);
const campOpen=(S,c)=>c===0||campDone(S,c-1);
// clearing a level unlocks the next; clearing level 15 unlocks the next campaign
const unlocked=(S,Lv)=>campOpen(S,Lv.camp)&&(Lv.n===1||campCleared(S,LEVELS.find(L=>L.camp===Lv.camp&&L.n===Lv.n-1).id));
const levelById=id=>LEVELS.find(L=>L.id===id);
// The three stars by level type (clearing is required for any star):
//  set (and tech): solve all · all first try · no hints
//  drill, pos: win · no assists · within par discs
//  game: win · no assists · accuracy ≥ 75%
function levelStarText(L){
  if(L.type==='set'||L.type==='tech') return ['Solve every puzzle','Every puzzle on the first try','No hints'];
  if(L.type==='drill'||L.type==='pos') return ['Win the game','No assists (hints, takebacks or threats helper)',TFX('Win with {0} discs or fewer',L.par)];
  return ['Win the game','No assists (hints, takebacks or threats helper)',TFX('Accuracy {0}% or more',ACC_STAR)]; }
const TFX=(t,...a)=>(typeof TF==='function'?TF(t,...a):t.replace(/\{(\d)\}/g,(_,n)=>a[n]));
// o: {cleared, s2, s3} → stars build up across attempts, each earned once
function campaignResult(S,Lv,o){ const c=campOf(S,Lv.id), C=CAMPS[Lv.camp], wasDone=campDone(S,Lv.camp), fresh=[]; let xp=0;
  const earned=[o.cleared?1:0,o.cleared&&o.s2?1:0,o.cleared&&o.s3?1:0];
  c.tries=(c.tries||0)+1;
  earned.forEach((e,i)=>{ if(e&&!c.s[i]){ c.s[i]=1; fresh.push(i); xp+=C.xp; } });
  S.camp[Lv.id]=c; const finished=!wasDone&&campDone(S,Lv.camp); if(finished) xp+=C.bonus;
  return {earned,fresh,stars:campStars(S,Lv.id),xp,finished}; }
// the accuracy star arrives later, when the analysis finishes
function campaignAccStar(S,Lv,acc){ if(Lv.type!=='game'||acc==null||acc<ACC_STAR) return null; const c=campOf(S,Lv.id); if(!c.s[0]||c.s[2]) return null;
  const wasDone=campDone(S,Lv.camp); c.s[2]=1; S.camp[Lv.id]=c; return {xp:CAMPS[Lv.camp].xp+(!wasDone&&campDone(S,Lv.camp)?CAMPS[Lv.camp].bonus:0)}; }

// ---------- Daily ----------
// FWD1: everyone gets the same puzzle. Each weekday has its own reserved list (never used by Classic, not even mirrored),
// shuffled from the seed and used one a week in order, so nothing repeats until the list runs out.
const DAILY_KIND=['Win in 7 or 8','Win in 2','Block','Win in 3','Win in 4','Rescue','Win in 5 or 6']; // index = getDay(): Sunday … Saturday
const weekdayOf=date=>{ const [y,m,d]=date.split('-').map(Number); return new Date(Date.UTC(y,m-1,d)).getUTCDay(); };
const DAILY_WEEK0=2972; // the week of 21 December 2026, counted from 1 January 1970
function dailyPuzzle(date){ const w=weekdayOf(date), pool=puzDaily(w), k=Math.floor((dayNum(date)+3)/7)-DAILY_WEEK0, n=pool.length, cyc=Math.floor(k/n), i=k-cyc*n; /* weeks start on Monday */
  return Object.assign({},shuffled(pool,rngFor('FWD1|'+w+'|'+cyc))[i],{daily:date}); }
const dailyFingerprint=date=>dailyPuzzle(date).id;
function dailyFor(S,date){ if(S.daily.date!==date) S.daily={date,scored:false,cleared:false,stars:0,time:0,first:false,hints:0,run:null,practice:null}; return S.daily; }
const dayNum=date=>{ const [y,m,d]=date.split('-').map(Number); return Math.round(Date.UTC(y,m-1,d)/864e5); };
// The one scored attempt. Ending it without solving counts as the attempt too.
function dailyResult(S,date,solved,wrong,hints,time,today){ const d=dailyFor(S,date); if(d.scored) return null;
  const st=puzzleStars(solved,wrong,hints), stars=st.reduce((a,b)=>a+b,0);
  Object.assign(d,{scored:true,cleared:solved,stars,time,first:solved&&!wrong,hints,run:null});
  S.dhist[date]={won:solved,stars,time,first:solved&&!wrong}; const keys=Object.keys(S.dhist).sort(); while(keys.length>7) delete S.dhist[keys.shift()]; // the last 7 Dailies
  let xp=0;
  if(solved){ S.dclears=(S.dclears||0)+1; xp=20*(date===today?2:1); if(stars===3) S.d3=(S.d3||0)+1;
    const n=dayNum(date), last=S.dstreak.last?dayNum(S.dstreak.last):-99;
    if(n!==last){ S.dstreak.cur=n===last+1?S.dstreak.cur+1:1; S.dstreak.last=date; S.dstreak.best=Math.max(S.dstreak.best,S.dstreak.cur); }
    if(stars===3) S.dweek[weekdayOf(date)]=1; }
  return {stars:st,xp,won:solved}; }
function streakNow(S,today){ const last=S.dstreak.last?dayNum(S.dstreak.last):-99; if(dayNum(today)-last>1) S.dstreak.cur=0; return S.dstreak.cur; }
const WD=['Sun','Mon','Tue','Wed','Thu','Fri','Sat'], MON=['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
// no spoilers: the share line never shows a move
function shareLine(date,solved,stars,first,time){ const [,m,dd]=date.split('-').map(Number);
  return `Four in a Row Daily · ${WD[weekdayOf(date)]} ${dd} ${MON[m-1]} · ${'★'.repeat(stars)}${'☆'.repeat(3-stars)} · ${solved?(first?'first try':'solved'):'not solved'}${solved?' · '+fmtTime(time):''}`; }

// ---------- 2-Player games list ----------
function tpFind(S,id){ return S.tp.games.find(g=>g.id===id); }
function tpSave(S,g){ const k=S.tp.games.findIndex(x=>x.id===g.id); if(k>=0) S.tp.games[k]=g; else S.tp.games.unshift(g); }
function tpDelete(S,id){ S.tp.games=S.tp.games.filter(g=>g.id!==id); if(!S.tp.deleted.includes(id)) S.tp.deleted.push(id); if(S.tp.deleted.length>200) S.tp.deleted.shift(); }
// a finished share-code or Nearby game won by this device's player counts once toward Rivals; pass-and-play counts nothing
function tpCount(S,g,st){ if((g.mode!=='code'&&g.mode!=='near')||!st.over||S.tp.counted.includes(g.id)) return false; S.tp.counted.push(g.id);
  if(st.winner!=null&&st.winner===g.me){ S.tp.wins++; return true; } return false; }

// ---------- achievements ----------
const ACH=[
 ...[1,2,3,4,5,6,7].map(n=>({id:'beat'+n,g:'Games',name:`Beat ${STRENGTHS[n].name}`,desc:`Win against strength ${n}`})),
 {id:'beat8',g:'Games',name:'Perfection',desc:'Beat Titan on the Standard grid',reward:'Fireworks win effect'},
 {id:'hold',g:'Games',name:'Hold the Line',desc:'Draw with Titan, or beat it'},
 {id:'second',g:'Games',name:'Second Wins',desc:'Win going second against strength 5 or higher'},
 {id:'lightning',g:'Games',name:'Lightning',desc:'Win with your 4th disc',reward:'Comet drop'},
 {id:'wire',g:'Games',name:'Down to the Wire',desc:'Win with 3 or fewer spaces left'},
 {id:'double',g:'Games',name:'Double Four',desc:'Finish two lines with one disc',reward:'Sparks line'},
 {id:'five',g:'Games',name:'Five Alive',desc:'Line up five or more'},
 {id:'slant',g:'Games',name:'Slant',desc:'Win 10 games on a diagonal',n:10},
 {id:'every',g:'Games',name:'Every Grid',desc:'Win on Small, Standard and Wide',n:3},
 {id:'perfect',g:'Games',name:'Perfect Game',desc:'Win with 100% accuracy and at least 5 real choices'},
 {id:'p10',g:'Puzzles',name:'Puzzler',desc:'Solve 10 puzzles',n:10},
 {id:'p50',g:'Puzzles',name:'Tactician',desc:'Solve 50 puzzles',n:50},
 {id:'p100',g:'Puzzles',name:'Problem Solver',desc:'Solve 100 puzzles',n:100},
 {id:'p250',g:'Puzzles',name:'Combination Hunter',desc:'Solve 250 puzzles',n:250},
 {id:'p500',g:'Puzzles',name:'Puzzle Master',desc:'Solve 500 puzzles',n:500},
 {id:'pstreak10',g:'Puzzles',name:'Hot Streak',desc:'A Puzzle Streak of 10',reward:'Arcade Hall ambience'},
 {id:'pstreak25',g:'Puzzles',name:'Unstoppable',desc:'A Puzzle Streak of 25'},
 {id:'camp1',g:'Campaign',name:'Row Graduate',desc:'Finish the Row campaign'},
 {id:'camp2',g:'Campaign',name:'Column Graduate',desc:'Finish the Column campaign'},
 {id:'camp3',g:'Campaign',name:'Diagonal Graduate',desc:'Finish the Diagonal campaign'},
 {id:'perf1',g:'Campaign',name:'Perfect Row',desc:'3 stars on every Row level'},
 {id:'perf2',g:'Campaign',name:'Perfect Column',desc:'3 stars on every Column level'},
 {id:'perf3',g:'Campaign',name:'Perfect Diagonal',desc:'3 stars on every Diagonal level'},
 {id:'planner',g:'Campaign',name:'Planner',desc:'3 stars on every drill'},
 {id:'d7',g:'Daily',name:'Week of Dailies',desc:'Solve 7 Dailies',n:7},
 {id:'d30',g:'Daily',name:'Daily Regular',desc:'Solve 30 Dailies',n:30},
 {id:'d100',g:'Daily',name:'Daily Devotee',desc:'Solve 100 Dailies',n:100},
 {id:'dstar1',g:'Daily',name:'Daily Star',desc:'3 stars on a Daily',n:1,reward:'Daylight music'},
 {id:'dstar10',g:'Daily',name:'Star Collector',desc:'3 stars on 10 Dailies',n:10},
 {id:'dstar30',g:'Daily',name:'Constellation',desc:'3 stars on 30 Dailies',n:30},
 {id:'dstreak',g:'Daily',name:'Daily Streak',desc:'Solve the Daily 7 days in a row'},
 {id:'dweek',g:'Daily',name:'Full Week',desc:"3 stars on every weekday's Daily (Monday–Sunday, any weeks)"},
 {id:'riv1',g:'2-Player',name:'Rivals I',desc:'Win 5 share-code or Nearby games',n:5},
 {id:'riv2',g:'2-Player',name:'Rivals II',desc:'Win 10 share-code or Nearby games',n:10},
 {id:'riv3',g:'2-Player',name:'Rivals III',desc:'Win 20 share-code or Nearby games',n:20},
 {id:'riv4',g:'2-Player',name:'Rivals IV',desc:'Win 50 share-code or Nearby games',n:50},
 {id:'riv5',g:'2-Player',name:'Rivals V',desc:'Win 100 share-code or Nearby games',n:100},
 {id:'neigh',g:'2-Player',name:'Neighbours',desc:'Win a Nearby game'},
 {id:'circle',g:'2-Player',name:'Circle of Friends',desc:'Play Nearby with 3 different friends',n:3}];
// ctx: {mode, won, draw, level, side (0 = you started), grid, g, discs (yours, this game), p (final position), lines, acc, real}
function checkAch(S,ctx){ const got=[], give=id=>{ if(!S.ach[id]){ S.ach[id]=Date.now(); got.push(id); } };
  if(ctx.practice) return got;
  if(ctx.mode==='tp'){ if(!ctx.local){ for(const a of ACH) if(a.id.startsWith('riv')&&S.tp.wins>=a.n) give(a.id);
      if((S.tp.nearWins||0)>=1) give('neigh'); if((S.tp.nearFriends||[]).length>=3) give('circle'); } return got; }
  const lv=ctx.level;
  if((ctx.mode==='classic'||ctx.mode==='campaign')&&ctx.p){ const whole=ctx.g&&!ctx.g.start; /* prepared positions don't count for the full-game feats */
    if(whole&&lv===8&&ctx.grid==='standard'&&(ctx.won||ctx.draw)) give('hold');
    if(ctx.won){ if(whole&&lv&&(lv<8||ctx.grid==='standard')) give('beat'+lv); if(whole&&lv>=5&&ctx.side===1) give('second');
      if(whole&&ctx.discs===4) give('lightning'); if(ctx.p.w*ctx.p.h-ctx.p.n<=3) give('wire');
      const L=ctx.lines||[]; if(L.length>1) give('double'); if(L.some(l=>l.cells.length>4)) give('five'); if(S.rec.diag>=10) give('slant');
      if(GRID_IDS.every(x=>S.rec.grids[x])) give('every'); } }
  const R=S.rec; for(const a of ACH) if(a.g==='Puzzles'&&a.n&&R.puzSolved>=a.n) give(a.id);
  if(R.puzBest>=10) give('pstreak10'); if(R.puzBest>=25) give('pstreak25');
  if(ctx.mode==='campaign'){ CAMPS.forEach((cp,i)=>{ if(campDone(S,i)) give('camp'+(i+1)); if(LEVELS.filter(L=>L.camp===i).every(L=>campStars(S,L.id)>=3)) give('perf'+(i+1)); });
    if(LEVELS.filter(L=>L.type==='drill').every(L=>campStars(S,L.id)>=3)) give('planner'); }
  if(ctx.mode==='daily'){ const n=S.dclears||0, s3=S.d3||0; if(n>=7) give('d7'); if(n>=30) give('d30'); if(n>=100) give('d100');
    if(s3>=1) give('dstar1'); if(s3>=10) give('dstar10'); if(s3>=30) give('dstar30'); if(S.dstreak.cur>=7) give('dstreak'); if(S.dweek.every(Boolean)) give('dweek'); }
  return got; }
const achProgress=(S,a)=>a.g==='Puzzles'&&a.n?Math.min(S.rec.puzSolved,a.n):a.id==='slant'?Math.min(S.rec.diag,10):a.id==='every'?Object.keys(S.rec.grids).length:a.id.startsWith('pstreak')?Math.min(S.rec.puzBest,a.id==='pstreak10'?10:25):/^d\d/.test(a.id)?Math.min(S.dclears||0,a.n):/^dstar/.test(a.id)?Math.min(S.d3||0,a.n):a.id==='dweek'?S.dweek.filter(Boolean).length:a.id==='circle'?Math.min((S.tp.nearFriends||[]).length,3):a.id==='neigh'?null:a.g==='2-Player'?Math.min(S.tp.wins,a.n):null;
const achTotal=a=>a.n||(a.id==='dweek'?7:a.id==='pstreak10'?10:a.id==='pstreak25'?25:null);

// ---------- post-game analysis queue ----------
// Games waiting for analysis (the accuracy star needs it). It runs in the background in slices and resumes after
// leaving; partial results are saved. Entry: {id, mode, lid, level, side, g, won, assisted, ev, acc, sum}
function queueAnalysis(S,e){ S.anq=S.anq.filter(x=>x.id!==e.id); S.anq.push(e); while(S.anq.length>6) S.anq.shift(); }
// When an analysis finishes: the player's accuracy, the best-accuracy record, the accuracy star and Perfect Game
function analysisDone(S,e,sum){ const acc=sum.acc[e.side]; e.acc=acc; const out={acc,star:false,xp:0,ach:[]}, vs=e.mode==='classic'||e.mode==='campaign';
  if(vs&&!e.g.start&&e.won){ const Q=gridRec(S,e.g.grid); if(acc>Q.acc) Q.acc=acc; }
  if(e.mode==='campaign'&&e.won){ const L=levelById(e.lid), r=L?campaignAccStar(S,L,acc):null; if(r){ out.star=true; out.xp=r.xp; } }
  if(e.mode==='classic'&&e.won&&acc>=ACC_STAR) out.star=true;
  if(vs&&e.won&&!e.g.start&&acc===100&&sum.real[e.side]>=5&&!S.ach.perfect){ S.ach.perfect=Date.now(); out.ach.push('perfect'); }
  if(e.mode==='campaign') for(const id of checkAch(S,{mode:'campaign'})) out.ach.push(id);
  return out; }

// ---------- backup (this game only) ----------
// FOURINAROW1Z.<base64 gzip> where the app can compress, FOURINAROW1.<base64> otherwise. Both decode here (the app inflates Z).
const b64e=str=>{ const u=new TextEncoder().encode(str); let b=''; for(let i=0;i<u.length;i++) b+=String.fromCharCode(u[i]); return btoa(b); };
const b64d=b=>new TextDecoder().decode(Uint8Array.from(atob(b),c=>c.charCodeAt(0)));
function backupPlain(S){ return 'FOURINAROW1.'+b64e(JSON.stringify(S)); }
function parseBackup(text){ const m=/FOURINAROW1\.([A-Za-z0-9+/=]+)/.exec(String(text||'')); if(!m) return null;
  try{ const o=JSON.parse(b64d(m[1])); if(!o||typeof o!=='object'||typeof o.xp!=='number') return null; return o; }catch(e){ return null; } }

// ---------- Arcade contract ----------
// Shared settings live in arcade.v1 (read only, never written). They're applied in memory only.
function readArcade(store){ try{ const a=JSON.parse(store.get(ARCADE_KEY)||'null'); if(!a||typeof a!=='object') return null; return a; }catch(e){ return null; } }
function applyShared(S,a){ if(!a) return S; const o=Object.assign({},S), set=a.set||{}; for(const k of SHARED) if(set[k]!==undefined) o[k]=set[k]; if(typeof a.name==='string'&&a.name) o.name=a.name; return o; }
function summary(S){ const l=levelOf(S.xp);
  return {v:1,game:GAME_ID,ver:VERSION,level:l,maxLevel:MAXL,xp:S.xp,xpLevel:l,xpNext:xpNext(S),
    ach:ACH.map(a=>[a.name,a.desc,!!S.ach[a.id]]),
    hi:[['Wins',String(S.rec.wins)],['Puzzles solved',String(S.rec.puzSolved)],['Campaign stars',`${totalStars(S)}/${LEVELS.length*3}`]],
    last:Date.now()}; }
