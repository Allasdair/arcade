// ===================== Reversi core =====================
// Save, XP and levels, hints, records, stars, puzzles, the Daily, the campaign, 2-Player games, achievements,
// cosmetics, backup and the Arcade contract. No DOM: storage is passed in, so Node tests can run it.
const VERSION='0.1.0', GAME_ID='reversi', KEY='reversi.v1', SUMKEY='arcade.summary.reversi', ARCADE_KEY='arcade.v1';
const MAXL=10, LVXP=[0,50,150,300,525,825,1225,1725,2375,3175]; // Sweep's first 10 steps: 50,100,150,225,300,400,500,650,800
const levelOf=xp=>{ let l=1; while(l<MAXL&&xp>=LVXP[l]) l++; return l; };
const SHARED=['appearance','motion','sfx','music','haptics','fullscreen','cb','lefty','lang'];
const HINT_CAP=5, HINT_MAX=99;
const ACC_STAR=75; // the third star in Classic and campaign games: accuracy ≥ 75% from the post-game analysis

function defSave(reduced){ return {v:1,xp:0,ach:{},camp:{},campTab:0,hints:HINT_CAP,hintDate:'',
 setup:{level:3,colour:'random',clock:'none',size:8,goal:'most',open:'standard'},puz:{by:'theme',theme:'mix',grade:0},pused:{},
  rec:{by:{},margin:{},bestAcc:0,streak:0,bestStreak:0,games:0,puzSolved:0,puzFirst:0,puzStreak:0,puzBest:0,puzDay:{date:'',xp:0},pp:{w:0,b:0,d:0},wins:0},
  daily:{date:'',scored:false,cleared:false,stars:0,time:0,first:false,hints:0,run:null,practice:null},
  dhist:{},dstreak:{cur:0,best:0,last:''},dweek:[0,0,0,0,0,0,0],dclears:0,d3:0,
  tp:{games:[],deleted:[],wins:0,counted:[],nearWins:0,nearGames:0,nearFriends:[]},anq:[],
  look:{discs:'ink',board:'slate',flip:'turn',win:'none',track:'still',amb:'none',sound:'stone'},
  prefs:{legal:true,preview:true,coords:true,confirm:false,balance:true,delay:true,analyse:true,marked:false,contrast:false,speed:'normal'},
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
const strengthLabel=n=>`${n} · ${STRENGTHS[n].name}`;

// ---------- clocks: a fixed time for each player ----------
const CLOCKS={none:null,'10':{base:600000,inc:0,name:'10 min'},'5':{base:300000,inc:0,name:'5 min'}};

// ---------- cosmetics ----------
// Unlocks: lvl (XP level), req (an achievement) or stars (campaign star total). Dark and light discs always differ in
// brightness as well as colour. Marked discs and the high-contrast board are free settings, never locked.
const COS={
 discs:[{id:'ink',name:'Ink & Ivory'},{id:'pebble',name:'Pebble',lvl:3},{id:'glass',name:'Glass',lvl:6},{id:'coin',name:'Coin',lvl:9},{id:'sun',name:'Sun & Moon',stars:30},{id:'pearl',name:'Obsidian & Pearl',stars:135}],
 board:[{id:'slate',name:'Slate'},{id:'walnut',name:'Walnut',lvl:2},{id:'paper',name:'Paper',lvl:5},{id:'tide',name:'Tide',lvl:8},{id:'midnight',name:'Midnight',stars:75}],
 flip:[{id:'turn',name:'Turn'},{id:'ripple',name:'Ripple',lvl:4},{id:'pop',name:'Pop',lvl:7},{id:'shatter',name:'Shatter',req:'wipeout'}],
 win:[{id:'none',name:'None'},{id:'confetti',name:'Confetti',lvl:2},{id:'discrain',name:'Disc Rain',lvl:5},{id:'fireworks',name:'Fireworks',req:'perfect'}],
 track:[{id:'still',name:'Still Water'},{id:'turnover',name:'Turnover',lvl:10},{id:'daylight',name:'Daylight',req:'dstar1'}],
 amb:[{id:'none',name:'No ambience'},{id:'rain',name:'Rain',lvl:4},{id:'garden',name:'Garden',lvl:7},{id:'library',name:'Library',req:'pstreak10'}],
 sound:[{id:'stone',name:'Stone'},{id:'wood',name:'Wood',lvl:3},{id:'chip',name:'Chiptune',lvl:9}]};
const COS_KINDS=[['discs','Disc set'],['board','Board'],['flip','Flip style'],['win','Win effect'],['track','Music'],['amb','Ambience'],['sound','Sound pack']];
const owned=(S,it)=>(!it.lvl||levelOf(S.xp)>=it.lvl)&&(!it.req||!!S.ach[it.req])&&(!it.stars||totalStars(S)>=it.stars);
const findCos=(kind,id)=>COS[kind].find(c=>c.id===id)||COS[kind][0];
function rewardsAt(level){ const o=[]; for(const [k,n] of COS_KINDS) for(const it of COS[k]) if(it.lvl===level) o.push(`${it.name} (${n.toLowerCase()})`); return o; }
const STARTER='Ink & Ivory discs, Slate board, Turn flips, Still Water music, Stone sounds';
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
// Classic game: a win pays 5 + 5 × strength (10–45); a draw half; an assisted result half again; 6×6 half (it's about
// half as long); losses nothing.
function classicXP(level,result,assisted,n){ const base=5+5*level; let x=result==='win'?base:result==='draw'?base/2:0; if(assisted) x/=2; if(n===6) x/=2; return Math.round(x); }
// Puzzles: 2 XP per Classic puzzle solved first try with no hints, capped at 30 a day
function puzzleXP(S,today){ const d=S.rec.puzDay; if(d.date!==today){ d.date=today; d.xp=0; } const x=Math.min(2,30-d.xp); d.xp+=Math.max(0,x); return Math.max(0,x); }

// ---------- records ----------
// Wins, draws and losses per strength × colour, and the biggest win margin, each kept apart for the four ways to play
// (8×8 or 6×6, most or fewest discs); best accuracy; longest win streak. An abandoned Classic game counts as a loss.
const variantOf=g=>g.n+(g.few?'f':'');
const VARIANTS=[['8','8×8'],['6','6×6'],['8f','8×8 · Fewest'],['6f','6×6 · Fewest']];
const recKey=(level,colour,v)=>(v||'8')+'|'+level+'|'+(colour===DARK?'d':'l');
function recordGame(S,o){ // o: {level, colour, result 'win'|'draw'|'loss', v (variant), margin}
  const k=recKey(o.level,o.colour,o.v), r=S.rec.by[k]||(S.rec.by[k]={w:0,d:0,l:0}), R=S.rec, v=o.v||'8'; const fresh=[];
  r[o.result[0]]++; R.games++;
  if(o.result==='win'){ R.wins++; R.streak++; if(R.streak>R.bestStreak){ R.bestStreak=R.streak; if(R.streak>1) fresh.push('Longest win streak'); } if(o.margin>(R.margin[v]||0)){ if(R.margin[v]) fresh.push('Biggest win'); R.margin[v]=o.margin; } } else R.streak=0;
  return fresh; }
const winsAt=(S,level)=>VARIANTS.reduce((n,[v])=>n+[DARK,LIGHT].reduce((m,c)=>m+((S.rec.by[recKey(level,c,v)]||{w:0}).w),0),0);
// Classic game stars: ★ win, ★ no assists (no hints, no takebacks), ★ accuracy ≥ 75% (arrives with the analysis)
function gameStars(won,assisted,acc){ return [won?1:0,won&&!assisted?1:0,won&&acc!=null&&acc>=ACC_STAR?1:0]; }

// ---------- the puzzle bank (generated by tools/build_puzzles.js: our own engine, every task proven) ----------
const GRADES=['Easy','Normal','Hard','Expert'];
const PUZ_THEME_UI=[['mix','Mixed'],['end','Endgame'],['cor','Corner'],['pas','Pass'],['res','Rescue']];
const THEME_NAME={end:'Endgame',cor:'Corner',pas:'Pass',res:'Rescue',safe:'Safe move',quiet:'Quiet move',flip:'Big flip',dbl:'Double pass'};
const PUZ_LEN=18;
const bankCount=(k,g)=>PUZ_C[k][g].length/PUZ_LEN;
const recAt=(s,i)=>s.slice(i*PUZ_LEN,(i+1)*PUZ_LEN);
function puzById(id){ const m=/^([ecpr])([0-3])-(\d+)$/.exec(id); if(m){ const k=KINDS[m[1]], r=recAt(PUZ_C[k][+m[2]],+m[3]); return r?puzzleFrom(m[1]+r,id,{grade:+m[2]}):null; }
  const d=/^d([0-6])-(\d+)$/.exec(id); if(d){ const D=PUZ_D[+d[1]], r=recAt(D[1],+d[2]); return r?puzzleFrom(D[0]+r,id):null; } return /^[ecprsqfd][0-9a-z]/.test(id)&&id.length===PUZ_LEN+1?puzzleFrom(id):null; }
const themeIds=(k,g)=>Array.from({length:bankCount(k,g)},(_,i)=>`${k[0]}${g}-${i}`);
// Classic puzzles: by theme and grade; no repeats until that part of the bank is used up
function pickPuzzle(S,o,rnd){ const ks=o.theme==='mix'?['end','cor','pas','res']:[o.theme], k=ks[Math.floor(rnd()*ks.length)], key=k+o.grade, all=themeIds(k,o.grade); if(!all.length) return null;
  let used=S.pused[key]||[], left=all.filter(id=>!used.includes(id)); if(!left.length){ used=[]; left=all; }
  const id=left[Math.floor(rnd()*left.length)]; used.push(id); S.pused[key]=used; return puzById(id); }
// Puzzle Streak: first-try solves in a row; every four puzzles the grade goes up
const streakGrade=n=>Math.min(3,Math.floor(n/4));
function pickStreak(S,n,rnd){ return pickPuzzle(S,{theme:'mix',grade:streakGrade(n)},rnd); }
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
//  drill: win · no assists · win by the target margin (Clean Sweep: leave them no discs)
//  game, pos: win · no assists · accuracy ≥ 75%
function levelStarText(L){
  if(L.type==='set'||L.type==='tech') return ['Solve every puzzle','Every puzzle on the first try','No hints'];
  if(L.type==='drill') return ['Win the game','No assists (hints or takebacks)',L.wipe?'Leave them with no discs':TFX('Win by {0} or more',L.margin)];
  return ['Win the game','No assists (hints or takebacks)',TFX('Accuracy {0}% or more',ACC_STAR)]; }
const TFX=(t,...a)=>(typeof TF==='function'?TF(t,...a):t.replace(/\{(\d)\}/g,(_,n)=>a[n]));
// o: {cleared, s2, s3} → stars build up across attempts, each earned once
function campaignResult(S,Lv,o){ const c=campOf(S,Lv.id), C=CAMPS[Lv.camp], wasDone=campDone(S,Lv.camp), fresh=[]; let xp=0;
  const earned=[o.cleared?1:0,o.cleared&&o.s2?1:0,o.cleared&&o.s3?1:0];
  c.tries=(c.tries||0)+1;
  earned.forEach((e,i)=>{ if(e&&!c.s[i]){ c.s[i]=1; fresh.push(i); xp+=C.xp; } });
  S.camp[Lv.id]=c; const finished=!wasDone&&campDone(S,Lv.camp); if(finished) xp+=C.bonus;
  return {earned,fresh,stars:campStars(S,Lv.id),xp,finished}; }
// the accuracy star arrives later, when the analysis finishes
function campaignAccStar(S,Lv,acc){ if((Lv.type!=='game'&&Lv.type!=='pos')||acc==null||acc<ACC_STAR) return null; const c=campOf(S,Lv.id); if(!c.s[0]||c.s[2]) return null;
  const wasDone=campDone(S,Lv.camp); c.s[2]=1; S.camp[Lv.id]=c; return {xp:CAMPS[Lv.camp].xp+(!wasDone&&campDone(S,Lv.camp)?CAMPS[Lv.camp].bonus:0)}; }

// ---------- Daily ----------
// Difficulty by weekday, the same puzzle for everyone. Each weekday has its own reserve (never used by Classic), in an
// order shuffled from the seed RVD1, and uses one a week, so nothing repeats until the whole list has been played.
const DAILY_NAME=['Endgame, 11 squares left','Corner in 2','Endgame, 5 squares left','Leave them no move','Endgame, 7 squares left','Corner in 3','Endgame, 9 squares left']; // Sunday … Saturday
const weekdayOf=date=>{ const [y,m,d]=date.split('-').map(Number); return new Date(Date.UTC(y,m-1,d)).getUTCDay(); };
const DAILY_ORD={};
function dailyPuzzle(date){ const w=weekdayOf(date), n=PUZ_D[w][1].length/PUZ_LEN; if(!n) return null; const ord=DAILY_ORD[w]||(DAILY_ORD[w]=shuffled(Array.from({length:n},(_,i)=>i),rngFor('RVD1|'+w)));
  const wk=Math.floor((dayNum(date)-20444)/7), i=((wk%n)+n)%n; return Object.assign(puzById(`d${w}-${ord[i]}`),{daily:date}); }
const dailyFingerprint=date=>{ const p=dailyPuzzle(date); return p?p.id+' '+p.pos:''; };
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
  return `Reversi Daily · ${WD[weekdayOf(date)]} ${dd} ${MON[m-1]} · ${'★'.repeat(stars)}${'☆'.repeat(3-stars)} · ${solved?(first?'first try':'solved'):'not solved'}${solved?' · '+fmtTime(time):''}`; }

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
 {id:'landslide',g:'Games',name:'Landslide',desc:'Win by 40 or more on the 8×8 board'},
 {id:'whisker',g:'Games',name:'By a Whisker',desc:'Win by 2 or less'},
 {id:'corners4',g:'Games',name:'Four Corners',desc:'Win holding all four corners'},
 {id:'corners0',g:'Games',name:'No Corners',desc:'Win holding no corners'},
 {id:'turnabout',g:'Games',name:'Turnabout',desc:'Win after having 8 discs or fewer with 20 squares left'},
 {id:'wipeout',g:'Games',name:'Wipeout',desc:'Leave them with no discs',reward:'Shatter flip style'},
 {id:'lessmore',g:'Games',name:'Less Is More',desc:'Win a Fewest discs game against strength 4 or higher'},
 {id:'perfect',g:'Games',name:'Perfect Finish',desc:'Win with accuracy 90% or more',reward:'Fireworks win effect'},
 {id:'p10',g:'Puzzles',name:'Puzzler',desc:'Solve 10 puzzles',n:10},
 {id:'p50',g:'Puzzles',name:'Tactician',desc:'Solve 50 puzzles',n:50},
 {id:'p100',g:'Puzzles',name:'Problem Solver',desc:'Solve 100 puzzles',n:100},
 {id:'p250',g:'Puzzles',name:'Corner Hunter',desc:'Solve 250 puzzles',n:250},
 {id:'p500',g:'Puzzles',name:'Puzzle Master',desc:'Solve 500 puzzles',n:500},
 {id:'pstreak10',g:'Puzzles',name:'Hot Streak',desc:'A Puzzle Streak of 10',reward:'Library ambience'},
 {id:'pstreak25',g:'Puzzles',name:'Unstoppable',desc:'A Puzzle Streak of 25'},
 {id:'camp1',g:'Campaign',name:'Edge Graduate',desc:'Finish the Edge campaign'},
 {id:'camp2',g:'Campaign',name:'Corner Graduate',desc:'Finish the Corner campaign'},
 {id:'camp3',g:'Campaign',name:'Crown Graduate',desc:'Finish the Crown campaign'},
 {id:'perf1',g:'Campaign',name:'Perfect Edge',desc:'3 stars on every Edge level'},
 {id:'perf2',g:'Campaign',name:'Perfect Corner',desc:'3 stars on every Corner level'},
 {id:'perf3',g:'Campaign',name:'Perfect Crown',desc:'3 stars on every Crown level'},
 {id:'egmaster',g:'Campaign',name:'Endgame Master',desc:'3 stars on every Last… puzzle set'},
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
// facts about a finished game for the achievements, from the winner's side
function gameFacts(g,me){ const p=gameStart(g), tot=empties(p); let low=99; const q=posAt(g), st=gameStatus(q);
  g.moves.forEach((m,i)=>{ makeMove(p,m); if(p.n===8&&empties(p)===20) low=discs(p,me); });
  return {margin:st.margin,over:st.over,few:q.few,n:q.n,wiped:discs(q,me^1)===0,corners:CORNERS[q.n].filter(s=>at(q,s)===me).length,low}; }
// ctx: {mode, won, level, colour, g (the game), clock, acc, assisted, practice, local, natural (the game was played to its end)}
function checkAch(S,ctx){ const got=[], give=id=>{ if(!S.ach[id]){ S.ach[id]=Date.now(); got.push(id); } };
  if(ctx.practice) return got;
  if(ctx.mode==='tp'){ if(!ctx.local){ for(const a of ACH) if(a.id.startsWith('riv')&&S.tp.wins>=a.n) give(a.id);
      if((S.tp.nearWins||0)>=1) give('neigh'); if((S.tp.nearFriends||[]).length>=3) give('circle'); } return got; }
  if((ctx.mode==='classic'||ctx.mode==='campaign')&&ctx.won&&ctx.g){ const lv=ctx.level, f=gameFacts(ctx.g,ctx.colour);
    if(lv) give('beat'+lv);
    if(f.over){ if(f.margin<=2) give('whisker'); if(f.few){ if(lv>=4) give('lessmore'); }
      else { if(f.n===8&&f.margin>=40&&!ctx.g.start) give('landslide'); if(f.corners===4) give('corners4'); if(f.corners===0) give('corners0'); if(f.low<=8) give('turnabout'); if(f.wiped) give('wipeout'); } } }
  if(ctx.acc!=null&&ctx.acc>=90&&ctx.won) give('perfect');
  const R=S.rec; for(const a of ACH) if(a.g==='Puzzles'&&a.n&&R.puzSolved>=a.n) give(a.id);
  if(R.puzBest>=10) give('pstreak10'); if(R.puzBest>=25) give('pstreak25');
  if(ctx.mode==='campaign'){ CAMPS.forEach((cp,i)=>{ if(campDone(S,i)) give('camp'+(i+1)); if(LEVELS.filter(L=>L.camp===i).every(L=>campStars(S,L.id)>=3)) give('perf'+(i+1)); });
    if(LEVELS.filter(L=>L.last).every(L=>campStars(S,L.id)>=3)) give('egmaster'); }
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
  if(e.mode==='campaign'&&e.won){ const L=levelById(e.lid), r=L?campaignAccStar(S,L,acc):null; if(r){ out.star=true; out.xp=r.xp; } }
  if(e.mode==='classic'&&e.won&&acc>=ACC_STAR) out.star=true;
  if(e.won&&acc>=90&&(e.mode==='classic'||e.mode==='campaign')){ if(!S.ach.perfect){ S.ach.perfect=Date.now(); out.ach.push('perfect'); } }
  if(e.mode==='campaign') for(const id of checkAch(S,{mode:'campaign'})) out.ach.push(id);
  return out; }

// ---------- backup (Reversi only) ----------
// REVERSI1Z.<base64 gzip> where the app can compress, REVERSI1.<base64> otherwise. Both decode here (the app inflates Z).
const b64e=str=>{ const u=new TextEncoder().encode(str); let b=''; for(let i=0;i<u.length;i++) b+=String.fromCharCode(u[i]); return btoa(b); };
const b64d=b=>new TextDecoder().decode(Uint8Array.from(atob(b),c=>c.charCodeAt(0)));
function backupPlain(S){ return 'REVERSI1.'+b64e(JSON.stringify(S)); }
function parseBackup(text){ const m=/REVERSI1\.([A-Za-z0-9+/=]+)/.exec(String(text||'')); if(!m) return null;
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
