// ===================== Checkers core =====================
// Save, XP and levels, hints, records, stars, puzzles, the Daily, the campaign, 2-Player games, achievements,
// cosmetics, backup and the Arcade contract. No DOM: storage is passed in, so Node tests can run it.
const VERSION='0.1.0', GAME_ID='checkers', KEY='checkers.v1', SUMKEY='arcade.summary.checkers', ARCADE_KEY='arcade.v1';
const MAXL=10, LVXP=[0,50,150,300,525,825,1225,1725,2375,3175]; // Sweep's first 10 steps: 50,100,150,225,300,400,500,650,800
const levelOf=xp=>{ let l=1; while(l<MAXL&&xp>=LVXP[l]) l++; return l; };
const SHARED=['appearance','motion','sfx','music','haptics','fullscreen','cb','lefty','lang'];
const HINT_CAP=5, HINT_MAX=99;
const ACC_STAR=75; // the third star in Classic and campaign games: accuracy from the post-game analysis

function defSave(reduced){ return {v:1,xp:0,ach:{},camp:{},campTab:0,hints:HINT_CAP,hintDate:'',
  setup:{level:3,colour:'random',clock:'none',start:'standard',goal:'clear'},puz:{by:'band',band:'easy',theme:'shot'},pused:{},
  rec:{by:{},bestAcc:0,streak:0,bestStreak:0,unbeaten:0,bestUnbeaten:0,give:{w:0,d:0,l:0},games:0,puzSolved:0,puzFirst:0,puzStreak:0,puzBest:0,puzDay:{date:'',xp:0},pp:{w:0,b:0,d:0},wins:0,draws:0},
  daily:{date:'',scored:false,cleared:false,stars:0,time:0,first:false,hints:0,run:null,practice:null},
  dhist:{},dstreak:{cur:0,best:0,last:''},dweek:[0,0,0,0,0,0,0],dclears:0,d3:0,
  tp:{games:[],deleted:[],wins:0,counted:[],nearWins:0,nearGames:0,nearFriends:[]},anq:[],
  look:{pieces:'classic',board:'maple',crown:'classic',cap:'lift',win:'none',track:'porch',amb:'none',sound:'wood'},
  prefs:{legal:true,nums:false,autoF:false,confirm:false,autoFlip:true,delay:true,analyse:true,speed:'normal',marked:false,contrast:false},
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
const fmtClock=ms=>{ if(ms<10000&&ms>0) return (Math.floor(ms/100)/10).toFixed(1); return fmtTime(Math.ceil(ms/1000)*1000); };
const strengthName=n=>STRENGTHS[n].name;

// ---------- clocks: minutes + seconds added per move. Optional only: no star, level or achievement needs one ----------
const CLOCKS={none:null,'10':{base:600000,inc:0,name:'10 min'},'5+3':{base:300000,inc:3000,name:'5 + 3'}};

// ---------- cosmetics ----------
// Unlocks: lvl (XP level), req (an achievement) or stars (campaign star total). The Marked pieces and the high-contrast
// board are free settings, never locked.
const COS={
 pieces:[{id:'classic',name:'Classic'},{id:'flat',name:'Flat',lvl:3},{id:'cap',name:'Bottle Cap',lvl:6},{id:'pixel',name:'Pixel',lvl:9},{id:'glass',name:'Glass',stars:30},{id:'marble',name:'Marble',stars:135}],
 crown:[{id:'classic',name:'Classic'},{id:'star',name:'Star',lvl:4},{id:'laurel',name:'Laurel',lvl:7},{id:'flame',name:'Flame',req:'court'}],
 board:[{id:'maple',name:'Maple'},{id:'club',name:'Club',lvl:2},{id:'slate',name:'Slate',lvl:5},{id:'picnic',name:'Picnic Cloth',lvl:8},{id:'midnight',name:'Midnight',stars:75}],
 cap:[{id:'lift',name:'Lift'},{id:'poof',name:'Poof',lvl:5},{id:'shatter',name:'Shatter',req:'tour'}],
 win:[{id:'none',name:'None'},{id:'confetti',name:'Confetti',lvl:2},{id:'shower',name:'Piece Shower',lvl:7},{id:'fireworks',name:'Fireworks',req:'perfect'}],
 track:[{id:'porch',name:'Front Porch'},{id:'river',name:'Riverboat',lvl:10},{id:'daylight',name:'Daylight',req:'dstar1'}],
 amb:[{id:'none',name:'No ambience'},{id:'porch',name:'Porch',lvl:4},{id:'cafe',name:'Café',lvl:8},{id:'rain',name:'Rain',req:'pstreak10'}],
 sound:[{id:'wood',name:'Wood'},{id:'felt',name:'Felt',lvl:3},{id:'chip',name:'Chiptune',lvl:9}]};
const COS_KINDS=[['pieces','Piece set'],['crown','Crown'],['board','Board'],['cap','Capture effect'],['win','Win effect'],['track','Music'],['amb','Ambience'],['sound','Sound pack']];
const owned=(S,it)=>(!it.lvl||levelOf(S.xp)>=it.lvl)&&(!it.req||!!S.ach[it.req])&&(!it.stars||totalStars(S)>=it.stars);
const findCos=(kind,id)=>COS[kind].find(c=>c.id===id)||COS[kind][0];
function rewardsAt(level){ const o=[]; for(const [k,n] of COS_KINDS) for(const it of COS[k]) if(it.lvl===level) o.push(`${it.name} (${n.toLowerCase()})`); return o; }
const STARTER='Classic pieces and crown, Maple board, Lift effect, Front Porch music, Wood sounds';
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
// Classic game: a win pays 5 + 5 × strength (10–45); a draw half; an assisted result half again; losses nothing.
function classicXP(level,result,assisted){ const base=5+5*level; let x=result==='win'?base:result==='draw'?base/2:0; if(assisted) x/=2; return Math.round(x); }
// Puzzles: 2 XP per Classic puzzle solved first try, capped at 30 a day
function puzzleXP(S,today){ const d=S.rec.puzDay; if(d.date!==today){ d.date=today; d.xp=0; } const x=Math.min(2,30-d.xp); d.xp+=Math.max(0,x); return Math.max(0,x); }

// ---------- records ----------
// wins, draws and losses per strength × side; best accuracy; longest win streak and unbeaten run. Giveaway keeps its own
// record and touches none of the others. An abandoned Classic game counts as a loss for the streaks.
const recKey=(level,colour)=>level+'|'+(colour===DARK?'d':'l');
function recordGame(S,o){ // o: {level, colour, result 'win'|'draw'|'loss', give}
  const R=S.rec, fresh=[], x=o.result[0]; R.games++; if(o.give){ R.give[x]++; return fresh; }
  const k=recKey(o.level,o.colour), r=R.by[k]||(R.by[k]={w:0,d:0,l:0}); r[x]++;
  if(o.result==='win'){ R.wins++; R.streak++; if(R.streak>R.bestStreak){ R.bestStreak=R.streak; if(R.streak>1) fresh.push('Longest win streak'); } } else R.streak=0;
  if(o.result==='draw') R.draws++; if(o.result==='loss') R.unbeaten=0; else { R.unbeaten++; if(R.unbeaten>R.bestUnbeaten){ R.bestUnbeaten=R.unbeaten; if(R.unbeaten>2&&o.result==='draw') fresh.push('Longest unbeaten run'); } }
  return fresh; }
// Classic game stars: ★ win, ★ no assists (no hints, no takebacks), ★ accuracy ≥ 75% (arrives with the analysis)
function gameStars(won,assisted,acc){ return [won?1:0,won&&!assisted?1:0,won&&acc!=null&&acc>=ACC_STAR?1:0]; }

// ---------- the puzzle bank (generated by tools/build_puzzles.js from our own engine's games) ----------
// Entry, 16 characters and more: goal and side, moves and gain, difficulty 0–63, then the board (five squares in two
// characters: 0 empty, 1 dark man, 2 dark king, 3 light man, 4 light king). Rescues add their line, one character a move
// (its place in the list of legal moves); every other solution is worked out by the solver.
const PUZ_BANDS=[['easy','Easy',0,PUZ_CUTS[0]-1],['normal','Normal',PUZ_CUTS[0],PUZ_CUTS[1]-1],['hard','Hard',PUZ_CUTS[1],PUZ_CUTS[2]-1],['expert','Expert',PUZ_CUTS[2],63]];
const PUZ_THEME_UI=[['shot','Shot'],['crown','Crowning'],['trap','Trap'],['end','Endgame'],['save','Rescue']];
const puzId=e=>{ const h=cyrb128(e); return ((h[0]^h[1])>>>0).toString(36).slice(0,6).toUpperCase(); };
function encodePuzzle(z){ const p=fromFEN(z.fen); let s=B64U[GOAL_KINDS.indexOf(z.k)*2+p.side]+B64U[z.n*4+(z.g||0)]+B64U[z.score];
  for(let a=0;a<32;a+=5){ let v=0; for(let i=Math.min(31,a+4);i>=a;i--) v=v*5+pieceAt(p,i); s+=a===30?B64U[v]:B64U[v>>6]+B64U[v&63]; }
  if(z.k==='save') for(const id of z.line){ const ms=legalMoves(p), i=ms.findIndex(m=>m.id===id); s+=B64U[i]; makeMove(p,ms[i]); } return s; }
function decodePuzzle(e){ const v=i=>B64U.indexOf(e[i]), h=v(0), b=[0,0]; let k=0, at=3;
  for(let a=0;a<32;a+=5){ let x=a===30?v(at++):v(at++)*64+v(at++); for(let i=a;i<Math.min(32,a+5);i++){ const c=x%5; x=(x-c)/5; if(c){ b[c>2?1:0]|=1<<i; if(c===2||c===4) k|=1<<i; } } }
  const p=mkPos(b[0],b[1],k,h&1), z={id:puzId(e),fen:toFEN(p),side:h&1,k:GOAL_KINDS[h>>1],n:v(1)>>2,g:v(1)&3,rating:v(2)};
  if(z.k==='save'){ z.line=[]; for(;at<e.length;at++){ const m=legalMoves(p)[v(at)]; z.line.push(m.id); makeMove(p,m); } } return z; }
let PUZ_LIST=null; const PUZ_DAY=[];
function puzList(){ if(!PUZ_LIST) PUZ_LIST=PUZ_C?PUZ_C.split(',').map(decodePuzzle):[]; return PUZ_LIST; }
function puzDaily(w){ if(!PUZ_DAY[w]) PUZ_DAY[w]=PUZ_D[w]?PUZ_D[w].split(',').map(decodePuzzle):[]; return PUZ_DAY[w]; }
const puzById=id=>puzList().find(p=>p.id===id)||[0,1,2,3,4,5,6].flatMap(puzDaily).find(p=>p.id===id)||null;
const bandOf=r=>PUZ_BANDS.find(b=>r>=b[2]&&r<=b[3])[0], bandName=r=>PUZ_BANDS.find(b=>r>=b[2]&&r<=b[3])[1], themeName=k=>PUZ_THEME_UI.find(t=>t[0]===k)[1];
// Classic Puzzles: by difficulty or theme; no repeats until that part of the bank is used up
function pickPuzzle(S,o,rnd){ const key=o.by==='theme'?'t:'+o.theme:'b:'+o.band, pool=puzList().filter(p=>o.by==='theme'?p.k===o.theme:bandOf(p.rating)===o.band); if(!pool.length) return null;
  let used=S.pused[key]||[], left=pool.filter(p=>!used.includes(p.id)); if(!left.length){ used=[]; left=pool; }
  const p=left[Math.floor(rnd()*left.length)]; used.push(p.id); S.pused[key]=used; return p; }
// Puzzle Streak: first-try solves in a row, each one a little harder
const streakTarget=n=>Math.min(52,6+n*2);
function pickStreak(n,rnd,avoid){ const t=streakTarget(n), all=puzList(); let best=null, bd=1e9;
  for(let k=0;k<60;k++){ const p=all[Math.floor(rnd()*all.length)]; if(avoid&&avoid.includes(p.id)) continue; const d=Math.abs(p.rating-t)+(p.rating<t-3?6:0); if(d<bd){ bd=d; best=p; } }
  return best||all[Math.floor(rnd()*all.length)]; }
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
//  set (and tech): solve all · all first try · no hints        drill: win · within par moves · no assists
//  game: win · no assists · accuracy ≥ 75% (the last finale also clears with a draw; its second star is the win)
//  pos: win · no assists · within par moves
const NOAST='No assists (hints or takebacks)';
function levelStarText(L){
  if(L.type==='set'||L.type==='tech') return ['Solve every puzzle','Every puzzle on the first try','No hints'];
  if(L.type==='drill') return ['Win the game',TFX('Win within {0} moves',L.par),NOAST];
  if(L.type==='pos') return ['Win the game',NOAST,TFX('Win within {0} moves',L.par)];
  if(L.drawOk) return ['Win or draw','Win the game',TFX('Accuracy {0}% or more',ACC_STAR)];
  if(L.goal==='give') return ['Win the game',NOAST,TFX('Win within {0} moves',L.par)]; // accuracy isn't measured in Giveaway
  return ['Win the game',NOAST,TFX('Accuracy {0}% or more',ACC_STAR)]; }
const accLevel=L=>L.type==='game'&&L.goal!=='give';
const TFX=(t,...a)=>(typeof TF==='function'?TF(t,...a):t.replace(/\{(\d)\}/g,(_,n)=>a[n]));
// o: {cleared, s2, s3} → stars build up across attempts, each earned once
function campaignResult(S,Lv,o){ const c=campOf(S,Lv.id), C=CAMPS[Lv.camp], wasDone=campDone(S,Lv.camp), fresh=[]; let xp=0;
  const earned=[o.cleared?1:0,o.cleared&&o.s2?1:0,o.cleared&&o.s3?1:0];
  c.tries=(c.tries||0)+1;
  earned.forEach((e,i)=>{ if(e&&!c.s[i]){ c.s[i]=1; fresh.push(i); xp+=C.xp; } });
  S.camp[Lv.id]=c; const finished=!wasDone&&campDone(S,Lv.camp); if(finished) xp+=C.bonus;
  return {earned,fresh,stars:campStars(S,Lv.id),xp,finished}; }
// the accuracy star arrives later, when the analysis finishes
function campaignAccStar(S,Lv,acc){ if(!accLevel(Lv)||acc==null||acc<ACC_STAR) return null; const c=campOf(S,Lv.id); if(!c.s[0]||c.s[2]) return null;
  const wasDone=campDone(S,Lv.camp); c.s[2]=1; S.camp[Lv.id]=c; return {xp:CAMPS[Lv.camp].xp+(!wasDone&&campDone(S,Lv.camp)?CAMPS[Lv.camp].bonus:0)}; }

// ---------- Daily ----------
// CKD1|YYYY-MM-DD: every weekday has its own kind of puzzle and its own shuffled list, used one a week in order, so
// nothing repeats until a list runs out. The lists are kept apart from Classic. Everyone gets the same puzzle.
const DAILY_KIND=['Expert: a long shot, or a rescue','Shot in 2 moves','Crowning','Shot in 3 moves','Trap','Endgame','Shot in 4 moves']; // index = getDay(): Sunday … Saturday
const weekdayOf=date=>{ const [y,m,d]=date.split('-').map(Number); return new Date(Date.UTC(y,m-1,d)).getUTCDay(); };
const dayNum=date=>{ const [y,m,d]=date.split('-').map(Number); return Math.round(Date.UTC(y,m-1,d)/864e5); };
const DAY0=dayNum('2026-12-20'); // a Sunday: week 0
function dailyOrder(w){ const n=puzDaily(w).length, r=rngFor('CKD1|order|'+w), a=[...Array(n).keys()]; for(let i=n-1;i>0;i--){ const j=Math.floor(r()*(i+1)); [a[i],a[j]]=[a[j],a[i]]; } return a; }
function dailyPuzzle(date){ const w=weekdayOf(date), pool=puzDaily(w); if(!pool.length) return null; const week=Math.floor((dayNum(date)-DAY0)/7), n=pool.length;
  return Object.assign({},pool[dailyOrder(w)[((week%n)+n)%n]],{daily:date}); }
const dailyFingerprint=date=>{ const p=dailyPuzzle(date); return p?p.id:''; };
function dailyFor(S,date){ if(S.daily.date!==date) S.daily={date,scored:false,cleared:false,stars:0,time:0,first:false,hints:0,run:null,practice:null}; return S.daily; }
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
  return `Checkers Daily · ${WD[weekdayOf(date)]} ${dd} ${MON[m-1]} · ${'★'.repeat(stars)}${'☆'.repeat(3-stars)} · ${solved?(first?'first try':'solved'):'not solved'}${solved?' · '+fmtTime(time):''}`; }

// ---------- 2-Player games list ----------
function tpFind(S,id){ return S.tp.games.find(g=>g.id===id); }
function tpSave(S,g){ const k=S.tp.games.findIndex(x=>x.id===g.id); if(k>=0) S.tp.games[k]=g; else S.tp.games.unshift(g); }
function tpDelete(S,id){ S.tp.games=S.tp.games.filter(g=>g.id!==id); if(!S.tp.deleted.includes(id)) S.tp.deleted.push(id); if(S.tp.deleted.length>200) S.tp.deleted.shift(); }
// a finished share-code or Nearby game won by this device's player counts once toward Rivals; pass-and-play counts nothing
function tpCount(S,g,st){ if((g.mode!=='code'&&g.mode!=='near')||!st.over||S.tp.counted.includes(g.id)) return false; S.tp.counted.push(g.id);
  if(st.winner!=null&&seatOf(g,st.winner)===g.me){ S.tp.wins++; return true; } return false; }

// ---------- achievements ----------
const ACH=[
 ...[1,2,3,4,5,6,7,8].map(n=>({id:'beat'+n,g:'Games',name:`Beat ${STRENGTHS[n].name}`,desc:`Win against strength ${n}`})),
 {id:'firm',g:'Games',name:'Stand Firm',desc:'Draw with or beat Titan'},
 {id:'clean',g:'Games',name:'Clean Board',desc:'Win with 8 or more pieces left'},
 {id:'comeback',g:'Games',name:'Comeback',desc:'Win after being two pieces down'},
 {id:'triple',g:'Games',name:'Triple Jump',desc:'Take three pieces in one move'},
 {id:'tour',g:'Games',name:'Grand Tour',desc:'Take four or more pieces in one move',reward:'Shatter effect'},
 {id:'court',g:'Games',name:'Royal Court',desc:'Have four kings at once',reward:'Flame crown'},
 {id:'nocrown',g:'Games',name:'No Crown',desc:'Win without making a king'},
 {id:'giveall',g:'Games',name:'Give It All',desc:'Win a Giveaway game against strength 4 or higher'},
 {id:'perfect',g:'Games',name:'Perfect Game',desc:'Win with accuracy 90% or more',reward:'Fireworks win effect'},
 {id:'p10',g:'Puzzles',name:'Puzzler',desc:'Solve 10 puzzles',n:10},
 {id:'p50',g:'Puzzles',name:'Tactician',desc:'Solve 50 puzzles',n:50},
 {id:'p100',g:'Puzzles',name:'Problem Solver',desc:'Solve 100 puzzles',n:100},
 {id:'p250',g:'Puzzles',name:'Shot Hunter',desc:'Solve 250 puzzles',n:250},
 {id:'p500',g:'Puzzles',name:'Puzzle Master',desc:'Solve 500 puzzles',n:500},
 {id:'pstreak10',g:'Puzzles',name:'Hot Streak',desc:'A Puzzle Streak of 10',reward:'Rain ambience'},
 {id:'pstreak25',g:'Puzzles',name:'Unstoppable',desc:'A Puzzle Streak of 25'},
 {id:'camp1',g:'Campaign',name:'Man Graduate',desc:'Finish the Man campaign'},
 {id:'camp2',g:'Campaign',name:'King Graduate',desc:'Finish the King campaign'},
 {id:'camp3',g:'Campaign',name:'Master Graduate',desc:'Finish the Master campaign'},
 {id:'perf1',g:'Campaign',name:'Perfect Man',desc:'3 stars on every Man level'},
 {id:'perf2',g:'Campaign',name:'Perfect King',desc:'3 stars on every King level'},
 {id:'perf3',g:'Campaign',name:'Perfect Master',desc:'3 stars on every Master level'},
 {id:'egmaster',g:'Campaign',name:'Endgame Master',desc:'3 stars on every endgame drill'},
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
// What happened in a game, for the achievements: the biggest jump, the most kings at once, the worst balance, pieces left
function gameFacts(g,c){ const p=fromFEN(g.start,g.give), start=count(p,c)-count(p,c^1); let big=0, most=kings(p,c), crowned=false, worst=0;
  for(const id of g.moves){ const s=p.side, m=byId(p,id); if(s===c){ big=Math.max(big,m.n); if(m.crown) crowned=true; } makeMove(p,m); if(!mustJump(p)) worst=Math.min(worst,count(p,c)-count(p,c^1)); most=Math.max(most,kings(p,c)); }
  return {big,most,crowned,worst,left:count(p,c),start}; }
// ctx: {mode, won, draw, level, colour, g (the game), acc, practice, local}
function checkAch(S,ctx){ const got=[], give=id=>{ if(!S.ach[id]){ S.ach[id]=Date.now(); got.push(id); } };
  if(ctx.practice) return got;
  if(ctx.mode==='tp'){ if(!ctx.local){ for(const a of ACH) if(a.id.startsWith('riv')&&S.tp.wins>=a.n) give(a.id);
      if((S.tp.nearWins||0)>=1) give('neigh'); if((S.tp.nearFriends||[]).length>=3) give('circle'); } return got; }
  if((ctx.mode==='classic'||ctx.mode==='campaign')&&ctx.g){ const lv=ctx.level, full=ctx.g.start===START_FEN;
    if(ctx.g.give){ if(ctx.won&&lv>=4) give('giveall'); }
    else { const f=gameFacts(ctx.g,ctx.colour); if(f.big>=3) give('triple'); if(f.big>=4) give('tour'); if(f.most>=4&&full) give('court');
      if(ctx.won&&f.worst<=-2) give('comeback');
      if(full&&lv===8&&(ctx.won||ctx.draw)) give('firm');
      if(ctx.won&&full){ give('beat'+lv); if(f.left>=8) give('clean'); if(!f.crowned) give('nocrown'); } } }
  if(ctx.acc!=null&&ctx.acc>=90&&ctx.won) give('perfect');
  const R=S.rec; for(const a of ACH) if(a.g==='Puzzles'&&a.n&&R.puzSolved>=a.n) give(a.id);
  if(R.puzBest>=10) give('pstreak10'); if(R.puzBest>=25) give('pstreak25');
  if(ctx.mode==='campaign'){ CAMPS.forEach((cp,i)=>{ if(campDone(S,i)) give('camp'+(i+1)); if(LEVELS.filter(L=>L.camp===i).every(L=>campStars(S,L.id)>=3)) give('perf'+(i+1)); });
    if(LEVELS.filter(L=>L.type==='drill').every(L=>campStars(S,L.id)>=3)) give('egmaster'); }
  if(ctx.mode==='daily'){ const n=S.dclears||0, s3=S.d3||0; if(n>=7) give('d7'); if(n>=30) give('d30'); if(n>=100) give('d100');
    if(s3>=1) give('dstar1'); if(s3>=10) give('dstar10'); if(s3>=30) give('dstar30'); if(S.dstreak.cur>=7) give('dstreak'); if(S.dweek.every(Boolean)) give('dweek'); }
  return got; }
const achProgress=(S,a)=>a.g==='Puzzles'&&a.n?Math.min(S.rec.puzSolved,a.n):a.id.startsWith('pstreak')?Math.min(S.rec.puzBest,a.id==='pstreak10'?10:25):/^d\d/.test(a.id)?Math.min(S.dclears||0,a.n):/^dstar/.test(a.id)?Math.min(S.d3||0,a.n):a.id==='dweek'?S.dweek.filter(Boolean).length:a.id==='circle'?Math.min((S.tp.nearFriends||[]).length,3):a.id==='neigh'?null:a.g==='2-Player'?Math.min(S.tp.wins,a.n):null;
const achTotal=a=>a.n||(a.id==='dweek'?7:a.id==='pstreak10'?10:a.id==='pstreak25'?25:null);

// ---------- post-game analysis queue ----------
// Games waiting for analysis (the accuracy star needs it). It runs in the background in slices and resumes after
// leaving; partial results are saved. Entry: {id, mode, lid, level, colour, g, won, assisted, clock, evals, acc}
function queueAnalysis(S,e){ S.anq=S.anq.filter(x=>x.id!==e.id); S.anq.push(e); while(S.anq.length>6) S.anq.shift(); }
// When an analysis finishes: the player's accuracy, the best-accuracy record, the accuracy star and Perfect Game
function analysisDone(S,e,sum){ const acc=sum.acc[e.colour]; e.acc=acc; const out={acc,star:false,xp:0,ach:[]};
  if(acc!=null&&e.mode!=='tp'&&e.mode!=='pp'){ if(acc>S.rec.bestAcc) S.rec.bestAcc=acc; }
  if(e.mode==='campaign'&&(e.won||e.ok)){ const L=levelById(e.lid), r=L?campaignAccStar(S,L,acc):null; if(r){ out.star=true; out.xp=r.xp; } }
  if(e.mode==='classic'&&e.won&&acc>=ACC_STAR) out.star=true;
  if(e.won&&acc>=90&&(e.mode==='classic'||e.mode==='campaign')){ if(!S.ach.perfect){ S.ach.perfect=Date.now(); out.ach.push('perfect'); } }
  if(e.mode==='campaign') for(const id of checkAch(S,{mode:'campaign'})) out.ach.push(id);
  return out; }

// ---------- backup (Checkers only) ----------
// CHECKERS1Z.<base64 gzip> where the app can compress, CHECKERS1.<base64> otherwise. Both decode here (the app inflates Z).
const b64e=str=>{ const u=new TextEncoder().encode(str); let b=''; for(let i=0;i<u.length;i++) b+=String.fromCharCode(u[i]); return btoa(b); };
const b64d=b=>new TextDecoder().decode(Uint8Array.from(atob(b),c=>c.charCodeAt(0)));
function backupPlain(S){ return 'CHECKERS1.'+b64e(JSON.stringify(S)); }
function parseBackup(text){ const m=/CHECKERS1\.([A-Za-z0-9+/=]+)/.exec(String(text||'')); if(!m) return null;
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
