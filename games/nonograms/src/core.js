// ===================== Nonograms core =====================
// Save, XP and levels, hints, records, stars, pictures and the gallery, campaign, the Daily, achievements, cosmetics,
// backup and the Arcade contract. No DOM: storage is passed in, so Node tests can run it.
const VERSION='0.1.0', GAME_ID='nonograms', KEY='nonograms.v1', SUMKEY='arcade.summary.nonograms', ARCADE_KEY='arcade.v1';
const MAXL=10, LVXP=[0,50,150,300,525,825,1225,1725,2375,3175]; // Sweep's first 10 steps: 50,100,150,225,300,400,500,650,800
const levelOf=xp=>{ let l=1; while(l<MAXL&&xp>=LVXP[l]) l++; return l; };
const SHARED=['appearance','motion','sfx','music','haptics','fullscreen','cb','lefty','lang'];
const HINT_CAP=5, HINT_MAX=99;

function defSave(reduced){ return {v:1,xp:0,ach:{},camp:{},campTab:0,hints:HINT_CAP,hintDate:'',
  setup:{size:'10x10',grade:'normal'},last:'',gal:{},pats:[],patN:0,
  rec:{by:{},clears:0,underPar:0,classicWins:0},
  daily:{date:'',scored:false,cleared:false,stars:0,time:0,mistakes:0,assisted:false,run:null,practice:null},
  dhist:{},dstreak:{cur:0,best:0,last:''},dweek:[0,0,0,0,0,0,0],dclears:0,d3:0,
  look:{theme:'graph',fill:'ink',cross:'cross',font:'inter',reveal:'fade',win:'none',frame:'plain',track:'still',amb:'none',sound:'soft'},
  prefs:{check:true,autoX:true,grey:true,tool:'fill',drag:true,large:false,fit:true,speed:'normal',contrast:false},
  sfx:true,music:true,haptics:true,motion:!reduced,appearance:'system',fullscreen:false,cb:false,lefty:false,lang:'auto',name:'',
  run:null,seenVer:'',bk:{last:0},howto:false,zoomTold:0}; }
const defRec=()=>({games:0,wins:0,cur:0,best:0,bt:0});
const NESTED=['setup','rec','daily','dstreak','look','prefs','bk'];
// Old saves missing new fields are filled in from defSave() (one level deep for nested groups)
function loadSave(raw,reduced){ const d=defSave(reduced); let s=null; try{ s=raw?JSON.parse(raw):null; }catch(e){ s=null; }
  if(!s||typeof s!=='object') return d;
  for(const k in d){ if(s[k]===undefined) continue;
    if(NESTED.includes(k)&&s[k]&&typeof s[k]==='object'&&!Array.isArray(s[k])) d[k]=Object.assign(d[k],s[k]); else d[k]=s[k]; }
  for(const k in d.rec.by) d.rec.by[k]=Object.assign(defRec(),d.rec.by[k]);
  if(!Array.isArray(d.pats)) d.pats=[]; if(!d.gal||typeof d.gal!=='object') d.gal={};
  return d; }

// ---------- pictures ----------
// PICS: {id, name, C, R, src, pal, role ('c' campaign, 'd' Daily reserve, 'l' library), order, grade, par, sol, cols}
// cols: one digit per cell, the palette colour (1 …) of the finished picture, 0 for none
function unpackCells(s){ let sol='', cols=''; for(const ch of s){ const v=PIC_B64.indexOf(ch), n=(v>>4)+1, c=v&15; sol+=(c>>3?'1':'0').repeat(n); cols+=String(c&7).repeat(n); } return {sol,cols}; }
const PIC_B64='ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';
const PICS=PIC_RAW.split('\n').map(l=>{ const [id,name,C,R,src,pal,role,g,par,cells]=l.split('|'); return Object.assign({id,name,C:+C,R:+R,src:PIC_SRC[+src],pal:pal.split(','),role:role[0],order:+role.slice(1)||0,grade:GRADES[+g],par:+par},unpackCells(cells)); });
const PIC_BY={}; for(const p of PICS) PIC_BY[p.id]=p;
const picById=id=>PIC_BY[id]||null;
const gradesFor=size=>size==='5x5'?['easy','normal']:GRADES;
const fmtTime=ms=>{ const s=Math.floor(ms/1000); return Math.floor(s/60)+':'+String(s%60).padStart(2,'0'); };
const puzzleLabel=p=>`${sizeName(sizeKey(p.C,p.R))} · ${GRADE_NAMES[p.grade]}`;
// the name shown once it's solved: the picture's, or the pattern's kind and number
const patternOf=id=>{ const [,size,grade,seed,k]=id.split('|'), [C,R]=size.split('x').map(Number), m=motifGrid(seed+'#'+k,C,R); return {id,motif:1,kind:m.kind,no:100+Math.floor(rngFor(seed+'#n')()*900),C,R,sol:m.sol,grade,pal:m.pal}; };
const coloursOf=p=>p.motif?motifColours(p):[...(p.cols||picById(p.id).cols)].map(Number);

// ---------- Classic: pictures you haven't solved first, then patterns made on the phone ----------
const classicPool=(size,grade)=>PICS.filter(p=>p.role==='l'&&p.grade===grade&&sizeKey(p.C,p.R)===size);
const poolLeft=(S,size,grade)=>classicPool(size,grade).filter(p=>!S.gal[p.id]);
function pickClassic(S,size,grade,rnd,seed){ let left=poolLeft(S,size,grade); if(left.length>1) left=left.filter(p=>p.id!==S.last);
  const [C,R]=size.split('x').map(Number); let p=left.length?left[Math.floor(rnd()*left.length)]:genMotif(seed,C,R,grade,4000);
  if(!p){ const all=classicPool(size,grade); p=all[Math.floor(rnd()*all.length)]; } S.last=p.id; return Object.assign({src2:'classic'},p); }

// ---------- the gallery ----------
// S.gal: {picture id: best time}. Patterns are kept as their recipe (the newest 200) and redrawn from it.
const PAT_MAX=200;
function addToGallery(S,p,time){ const t=Math.round(time); if(p.motif){ const o=S.pats.find(x=>x[0]===p.id); if(o){ if(t<o[1]) o[1]=t; return false; } S.pats.push([p.id,t]); S.patN=(S.patN||0)+1; if(S.pats.length>PAT_MAX) S.pats.shift(); return true; }
  const fresh=!S.gal[p.id]; if(fresh||t<S.gal[p.id]) S.gal[p.id]=Math.max(1,t); return fresh; }
const galCount=S=>PICS.reduce((a,p)=>a+(S.gal[p.id]?1:0),0);

// ---------- cosmetics ----------
// Unlocks: lvl (XP level), req (an achievement) or stars (campaign star total). Filled, crossed and empty cells always read
// clearly, and clue numbers stay readable, whatever the combination.
const COS={
 theme:[{id:'graph',name:'Graph Paper'},{id:'slate',name:'Slate',lvl:2},{id:'midnight',name:'Midnight',lvl:6},{id:'canvas',name:'Canvas',lvl:9},{id:'blueprint',name:'Blueprint',stars:75},{id:'terminal',name:'Terminal',req:'free'}],
 fill:[{id:'ink',name:'Ink'},{id:'hatch',name:'Pencil Hatching',lvl:3},{id:'mosaic',name:'Mosaic Tile',lvl:5},{id:'pixel',name:'Pixel',lvl:8},{id:'stitch',name:'Stitch',req:'gal25'}],
 cross:[{id:'cross',name:'Cross'},{id:'dot',name:'Dot',lvl:2},{id:'slash',name:'Slash',lvl:4}],
 font:[{id:'inter',name:'Inter'},{id:'mono',name:'JetBrains Mono',lvl:5},{id:'rounded',name:'Rounded',lvl:7}],
 reveal:[{id:'fade',name:'Fade-in'},{id:'wipe',name:'Wipe',lvl:3},{id:'splash',name:'Paint Splash',lvl:6},{id:'bloom',name:'Pixel Bloom',lvl:10}],
 win:[{id:'none',name:'None'},{id:'confetti',name:'Confetti',lvl:4},{id:'brush',name:'Brush Strokes',lvl:8},{id:'hang',name:'Frame & Hang',req:'gal100'}],
 frame:[{id:'plain',name:'Plain'},{id:'polaroid',name:'Polaroid',stars:30},{id:'wood',name:'Wood',lvl:7},{id:'gilt',name:'Gilt',stars:135}],
 track:[{id:'still',name:'Still Life'},{id:'night',name:'Night Gallery',lvl:10},{id:'daylight',name:'Daylight',req:'dstar1'}],
 amb:[{id:'none',name:'No ambience'},{id:'rain',name:'Rain',lvl:4},{id:'studio',name:'Studio',lvl:9},{id:'library',name:'Library',req:'tech'}],
 sound:[{id:'soft',name:'Soft'},{id:'pencil',name:'Pencil',lvl:6},{id:'chip',name:'Chiptune',lvl:9}]};
const COS_KINDS=[['theme','Board theme'],['fill','Fill style'],['cross','Cross style'],['font','Clue font'],['reveal','Reveal effect'],['win','Win effect'],['frame','Gallery frame'],['track','Music'],['amb','Ambience'],['sound','Sound pack']];
const owned=(S,it)=>(!it.lvl||levelOf(S.xp)>=it.lvl)&&(!it.req||!!S.ach[it.req])&&(!it.stars||totalStars(S)>=it.stars);
const findCos=(kind,id)=>COS[kind].find(c=>c.id===id)||COS[kind][0];
const rewardText=(k,it)=>`${it.name} (${COS_KINDS.find(x=>x[0]===k)[1].toLowerCase()})`;
function rewardsAt(level){ const o=[]; for(const [k] of COS_KINDS) for(const it of COS[k]) if(it.lvl===level) o.push(rewardText(k,it)); return o; }
const STARTER='Graph Paper board, Ink fill, Cross marks, Inter clues, Fade-in reveal, Still Life music, Soft sounds';
const starUnlocks=()=>COS_KINDS.flatMap(([k])=>COS[k].filter(it=>it.stars).map(it=>({stars:it.stars,text:rewardText(k,it)}))).sort((a,b)=>a.stars-b.stars);

// ---------- hints: refilled daily to 5, +1 per level-up, earned extras stack to 99 ----------
function refreshHints(S,today){ if(S.hintDate!==today){ S.hints=Math.max(S.hints||0,HINT_CAP); S.hintDate=today; } return S.hints; }
function useHint(S){ if(S.hints<=0) return false; S.hints--; return true; }

// ---------- XP ----------
function addXP(S,n){ const before=levelOf(S.xp); S.xp+=Math.max(0,Math.round(n)); const after=levelOf(S.xp), rewards=[];
  for(let l=before+1;l<=after;l++) rewards.push(...rewardsAt(l));
  const ups=after-before; if(ups>0) S.hints=Math.min(HINT_MAX,(S.hints||0)+ups); // +1 hint per level-up
  return {xp:Math.round(n),before,after,rewards,hints:ups}; }
const xpNext=S=>{ const l=levelOf(S.xp); return l>=MAXL?null:LVXP[l]; };
const CLASSIC_XP={easy:10,normal:15,hard:22,expert:30};
// Classic win by grade; an assisted win (a hint or a red mistake) earns half. Losses earn nothing.
const classicXP=(grade,assisted)=>assisted?Math.ceil(CLASSIC_XP[grade]/2):CLASSIC_XP[grade];

// ---------- stars: ★ clear, ★ under par time, ★ no assists (no hints and no mistakes) ----------
const assistedOf=(hints,mistakes)=>hints>0||mistakes>0;
function winStars(won,time,par,assisted){ return [won?1:0,won&&time<=par*1000?1:0,won&&!assisted?1:0]; }

// ---------- records ----------
// Wins, best time (unassisted) and the win streak, per size × difficulty. A started Classic game that is abandoned counts
// as a loss for the streak.
const recKey=p=>sizeKey(p.C,p.R)+'|'+p.grade;
const recOf=(S,k)=>S.rec.by[k]||(S.rec.by[k]=defRec());
function recordClassic(S,p,won,time,assisted){ const r=recOf(S,recKey(p)), fresh=[];
  r.games++; if(won){ r.wins++; r.cur++; r.best=Math.max(r.best,r.cur); S.rec.classicWins++; if(!assisted&&(!r.bt||time<r.bt)){ r.bt=time; fresh.push('Best time'); } } else r.cur=0;
  return fresh; }
// every solved puzzle (Classic, campaign or the Daily's scored attempt) counts toward the cumulative clears and the gallery
function countClear(S,p,time,par){ S.rec.clears++; if(time<=par*1000) S.rec.underPar++; return addToGallery(S,p,time); }

// ---------- campaign ----------
for(const L of LEVELS){ const p=picById(L.key); L.pic=p; if(!L.par) L.par=p.par; }
const campOf=(S,id)=>S.camp[id]||{c:0,s:[0,0,0],bt:0,tries:0};
const campStars=(S,id)=>campOf(S,id).s.reduce((a,b)=>a+b,0);
const totalStars=S=>LEVELS.reduce((a,L)=>a+campStars(S,L.id),0);
const campCleared=(S,id)=>!!campOf(S,id).c;
const campDone=(S,c)=>campCleared(S,LEVELS.find(L=>L.camp===c&&L.n===15).id);
const campOpen=(S,c)=>c===0||campDone(S,c-1);
// clearing a level unlocks the next; clearing level 15 unlocks the next campaign
const unlocked=(S,Lv)=>campOpen(S,Lv.camp)&&(Lv.n===1||campCleared(S,LEVELS.find(L=>L.camp===Lv.camp&&L.n===Lv.n-1).id));
const levelById=id=>LEVELS.find(L=>L.id===id);
// the rules a level plays under (its twist): only what the twist fixes; the rest follows the player's settings
const TWIST_CFG={noauto:{autoX:false},nogrey:{grey:false},limit:{limit:3,check:true},nocheck:{check:false}};
const levelCfg=L=>Object.assign({},TWIST_CFG[L.twist]||{});
const levelPuzzle=L=>Object.assign({},L.pic,{par:L.par,start:L.start||null});
// Stars build up across attempts (each is earned once). Clearing is required for any star.
function campaignResult(S,Lv,won,time,assisted){ const c=campOf(S,Lv.id), C=CAMPS[Lv.camp], wasDone=campDone(S,Lv.camp), fresh=[]; let xp=0;
  const earned=winStars(won,time,Lv.par,assisted);
  c.tries=(c.tries||0)+1;
  if(won){ c.c=1; if(!c.bt||time<c.bt) c.bt=time; }
  earned.forEach((e,i)=>{ if(e&&!c.s[i]){ c.s[i]=1; fresh.push(i); xp+=C.xp; } });
  S.camp[Lv.id]=c; const finished=!wasDone&&campDone(S,Lv.camp); if(finished) xp+=C.bonus;
  return {earned,fresh,stars:campStars(S,Lv.id),xp,finished}; }

// ---------- Daily ----------
// NOND1|YYYY-MM-DD. Size and difficulty by weekday. Each weekday has its own reserve of pictures that appear nowhere else in
// the game, one a week in order from the week of 21 December 2026. When a weekday's reserve runs out, new patterns and
// repeats of its pictures take turns.
const DAILY_TABLE=[ // index = getDay(): 0 Sunday … 6 Saturday
  {size:'20x20',grade:'expert'},{size:'10x10',grade:'easy'},{size:'10x10',grade:'normal'},{size:'10x15',grade:'normal'},
  {size:'15x15',grade:'normal'},{size:'15x15',grade:'hard'},{size:'15x20',grade:'hard'}];
const weekdayOf=date=>{ const [y,m,d]=date.split('-').map(Number); return new Date(Date.UTC(y,m-1,d)).getUTCDay(); };
const dayNum=date=>{ const [y,m,d]=date.split('-').map(Number); return Math.round(Date.UTC(y,m-1,d)/864e5); };
const DAILY_EPOCH=dayNum('2026-12-21');
const dailyPool=w=>PICS.filter(p=>p.role==='d'&&sizeKey(p.C,p.R)===w.size&&p.grade===w.grade).sort((a,b)=>a.order-b.order);
const DCACHE={};
function dailyPuzzle(date){ if(DCACHE[date]) return Object.assign({},DCACHE[date]); const w=DAILY_TABLE[weekdayOf(date)], pool=dailyPool(w), n=pool.length, k=Math.floor((dayNum(date)-DAILY_EPOCH)/7), seed='NOND1|'+date;
  let p=k>=0&&k<n?pool[k]:null; if(!p&&Math.abs(k-n)%2===1) p=pool[((k-n-1)/2%n+n)%n|0];
  if(!p){ const [C,R]=w.size.split('x').map(Number); p=genMotif(seed.replace('|','~'),C,R,w.grade,4000)||pool[0]; }
  return Object.assign({},DCACHE[date]=Object.assign({daily:date},p)); }
const dailyFingerprint=date=>{ const p=dailyPuzzle(date); return `${sizeKey(p.C,p.R)}|${p.grade}|${p.motif?'pattern '+cyrb128(p.sol)[0].toString(36):p.id}`; };
function dailyFor(S,date){ if(S.daily.date!==date) S.daily={date,scored:false,cleared:false,stars:0,time:0,mistakes:0,assisted:false,run:null,practice:null}; return S.daily; }
// The one scored attempt. Ending it without clearing counts as the attempt too.
function dailyResult(S,date,won,time,mistakes,assisted,today){ const d=dailyFor(S,date); if(d.scored) return null; const p=dailyPuzzle(date);
  const st=winStars(won,time,p.par,assisted), stars=st.reduce((a,b)=>a+b,0);
  Object.assign(d,{scored:true,cleared:won,stars,time,mistakes,assisted,run:null});
  S.dhist[date]={won,stars,time,assisted,size:sizeKey(p.C,p.R)}; const keys=Object.keys(S.dhist).sort(); while(keys.length>7) delete S.dhist[keys.shift()]; // the last 7 Dailies
  let xp=0;
  if(won){ S.dclears=(S.dclears||0)+1; xp=20*(date===today?2:1); if(stars===3) S.d3=(S.d3||0)+1;
    const n=dayNum(date), last=S.dstreak.last?dayNum(S.dstreak.last):-99;
    if(n!==last){ S.dstreak.cur=n===last+1?S.dstreak.cur+1:1; S.dstreak.last=date; S.dstreak.best=Math.max(S.dstreak.best,S.dstreak.cur); }
    if(stars===3) S.dweek[weekdayOf(date)]=1; }
  return {stars:st,xp,won}; }
// a streak is broken once a whole day has passed without a cleared Daily
function streakNow(S,today){ const last=S.dstreak.last?dayNum(S.dstreak.last):-99; if(dayNum(today)-last>1) S.dstreak.cur=0; return S.dstreak.cur; }
const WD=['Sun','Mon','Tue','Wed','Thu','Fri','Sat'], MON=['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
// never says what the picture is
function shareLine(date,time,stars,assisted,won){ const [,m,dd]=date.split('-').map(Number), n=stars.reduce?stars.reduce((a,b)=>a+b,0):stars, w=DAILY_TABLE[weekdayOf(date)];
  return `Nonograms Daily · ${WD[weekdayOf(date)]} ${dd} ${MON[m-1]} · ${sizeName(w.size)} · ${won?fmtTime(time):'not cleared'} · ${'★'.repeat(n)}${'☆'.repeat(3-n)}${assisted?' · assisted':''}`; }

// ---------- achievements ----------
const ACH=[
 {id:'g_easy',g:'Difficulty',name:'First Lines',desc:'Clear an Easy puzzle'},
 {id:'g_normal',g:'Difficulty',name:'Taking Shape',desc:'Clear a Normal puzzle'},
 {id:'g_hard',g:'Difficulty',name:'Fine Detail',desc:'Clear a Hard puzzle'},
 {id:'g_expert',g:'Difficulty',name:'Old Master',desc:'Clear an Expert puzzle'},
 {id:'p_easy',g:'Difficulty',name:'Quick Sketch',desc:'Clear an Easy puzzle under par time'},
 {id:'p_normal',g:'Difficulty',name:'Good Pace',desc:'Clear a Normal puzzle under par time'},
 {id:'p_hard',g:'Difficulty',name:'Fast Hands',desc:'Clear a Hard puzzle under par time'},
 {id:'p_expert',g:'Difficulty',name:'Speed Painter',desc:'Clear an Expert puzzle under par time'},
 {id:'a_easy',g:'Difficulty',name:'Clean Sheet',desc:'Clear an Easy puzzle with no assists'},
 {id:'a_normal',g:'Difficulty',name:'Neat Work',desc:'Clear a Normal puzzle with no assists'},
 {id:'a_hard',g:'Difficulty',name:'No Smudges',desc:'Clear a Hard puzzle with no assists'},
 {id:'a_expert',g:'Difficulty',name:'Flawless',desc:'Clear an Expert puzzle with no assists'},
 {id:'s_5x5',g:'Size',name:'Thumbnail',desc:'Clear a 5×5'},
 {id:'s_10x10',g:'Size',name:'Postcard',desc:'Clear a 10×10'},
 {id:'s_15x15',g:'Size',name:'Portrait',desc:'Clear a 15×15'},
 {id:'s_20x20',g:'Size',name:'Full Canvas',desc:'Clear a 20×20'},
 {id:'c10',g:'Puzzles solved',name:'Ten Down',desc:'Clear 10 puzzles',n:10},
 {id:'c50',g:'Puzzles solved',name:'Half Century',desc:'Clear 50 puzzles',n:50},
 {id:'c100',g:'Puzzles solved',name:'Centurion',desc:'Clear 100 puzzles',n:100},
 {id:'c250',g:'Puzzles solved',name:'Devotee',desc:'Clear 250 puzzles',n:250},
 {id:'c500',g:'Puzzles solved',name:'Lifetime\'s Work',desc:'Clear 500 puzzles',n:500},
 {id:'gal25',g:'Gallery',name:'Collector',desc:'Collect 25 pictures',n:25,reward:'Stitch fill'},
 {id:'gal100',g:'Gallery',name:'Curator',desc:'Collect 100 pictures',n:100,reward:'Frame & Hang win effect'},
 {id:'galall',g:'Gallery',name:'Full Gallery',desc:'Collect every picture',n:PICS.length},
 {id:'steady',g:'Skill',name:'Steady Hand',desc:'Clear a 15×15 with no mistakes'},
 {id:'big',g:'Skill',name:'Big Picture',desc:'Clear a 20×20 on Expert'},
 {id:'free',g:'Skill',name:'Freehand',desc:'Clear a 15×15 with auto-cross and faded clues both off',reward:'Terminal board'},
 {id:'camp1',g:'Campaign',name:'Sketch Artist',desc:'Finish Sketch'},
 {id:'camp2',g:'Campaign',name:'Canvas Artist',desc:'Finish Canvas'},
 {id:'camp3',g:'Campaign',name:'Muralist',desc:'Finish Mural'},
 {id:'perf1',g:'Campaign',name:'Perfect Sketch',desc:'3 stars on every Sketch level'},
 {id:'perf2',g:'Campaign',name:'Perfect Canvas',desc:'3 stars on every Canvas level'},
 {id:'perf3',g:'Campaign',name:'Perfect Mural',desc:'3 stars on every Mural level'},
 {id:'tech',g:'Campaign',name:'Technician',desc:'3 stars on all three technique puzzles',reward:'Library ambience'},
 {id:'d7',g:'Daily',name:'Week of Dailies',desc:'Clear 7 Dailies',n:7},
 {id:'d30',g:'Daily',name:'Daily Regular',desc:'Clear 30 Dailies',n:30},
 {id:'d100',g:'Daily',name:'Daily Devotee',desc:'Clear 100 Dailies',n:100},
 {id:'dstar1',g:'Daily',name:'Daily Star',desc:'3 stars on a Daily',n:1,reward:'Daylight music'},
 {id:'dstar10',g:'Daily',name:'Star Collector',desc:'3 stars on 10 Dailies',n:10},
 {id:'dstar30',g:'Daily',name:'Constellation',desc:'3 stars on 30 Dailies',n:30},
 {id:'dstreak',g:'Daily',name:'Daily Streak',desc:'Clear the Daily 7 days in a row'},
 {id:'dweek',g:'Daily',name:'Full Week',desc:'3 stars on every weekday\'s Daily (Monday–Sunday, any weeks)'}];
// ctx: {mode, won, p, time, par, assisted, mistakes, aids (auto-cross or faded clues were on at some point), practice}
function checkAch(S,ctx){ const got=[], give=id=>{ if(!S.ach[id]){ S.ach[id]=Date.now(); got.push(id); } };
  if(ctx.practice) return got;
  if(ctx.won&&ctx.p){ const p=ctx.p, g=p.grade, size=sizeKey(p.C,p.R), gal=galCount(S);
    give('g_'+g); if(ctx.time<=ctx.par*1000) give('p_'+g); if(!ctx.assisted) give('a_'+g);
    if(ACH.some(a=>a.id==='s_'+size)) give('s_'+size);
    for(const a of ACH){ if(a.g==='Puzzles solved'&&S.rec.clears>=a.n) give(a.id); if(a.g==='Gallery'&&gal>=a.n) give(a.id); }
    if(size==='15x15'&&!ctx.mistakes) give('steady'); if(size==='15x15'&&!ctx.aids) give('free'); if(size==='20x20'&&g==='expert') give('big'); }
  if(ctx.mode==='campaign'){ CAMPS.forEach((cp,i)=>{ if(campDone(S,i)) give('camp'+(i+1)); if(LEVELS.filter(L=>L.camp===i).every(L=>campStars(S,L.id)>=3)) give('perf'+(i+1)); });
    if(LEVELS.filter(L=>L.type==='tech').every(L=>campStars(S,L.id)>=3)) give('tech'); }
  if(ctx.mode==='daily'){ const n=S.dclears||0, s3=S.d3||0; if(n>=7) give('d7'); if(n>=30) give('d30'); if(n>=100) give('d100');
    if(s3>=1) give('dstar1'); if(s3>=10) give('dstar10'); if(s3>=30) give('dstar30'); if(S.dstreak.cur>=7) give('dstreak'); if(S.dweek.every(Boolean)) give('dweek'); }
  return got; }
const achProgress=(S,a)=>a.g==='Puzzles solved'?Math.min(S.rec.clears,a.n):a.g==='Gallery'?Math.min(galCount(S),a.n):/^d\d/.test(a.id)?Math.min(S.dclears||0,a.n):/^dstar/.test(a.id)?Math.min(S.d3||0,a.n):a.id==='dweek'?S.dweek.filter(Boolean).length:null;
const achTotal=a=>a.n||(a.id==='dweek'?7:null);

// ---------- backup (Nonograms only) ----------
// NONOGRAMS1Z.<base64 gzip> where the app can compress, NONOGRAMS1.<base64> otherwise. Both decode here (the app inflates Z).
const b64e=str=>{ const u=new TextEncoder().encode(str); let b=''; for(let i=0;i<u.length;i++) b+=String.fromCharCode(u[i]); return btoa(b); };
const b64d=b=>new TextDecoder().decode(Uint8Array.from(atob(b),c=>c.charCodeAt(0)));
function backupPlain(S){ return 'NONOGRAMS1.'+b64e(JSON.stringify(S)); }
function parseBackup(text){ const m=/NONOGRAMS1\.([A-Za-z0-9+/=]+)/.exec(String(text||'')); if(!m) return null;
  try{ const o=JSON.parse(b64d(m[1])); if(!o||typeof o!=='object'||typeof o.xp!=='number') return null; return o; }catch(e){ return null; } }

// ---------- Arcade contract ----------
// Shared settings live in arcade.v1 (read only, never written). They're applied in memory only.
function readArcade(store){ try{ const a=JSON.parse(store.get(ARCADE_KEY)||'null'); if(!a||typeof a!=='object') return null; return a; }catch(e){ return null; } }
function applyShared(S,a){ if(!a) return S; const o=Object.assign({},S), set=a.set||{}; for(const k of SHARED) if(set[k]!==undefined) o[k]=set[k]; if(typeof a.name==='string'&&a.name) o.name=a.name; return o; }
function summary(S){ const l=levelOf(S.xp);
  return {v:1,game:GAME_ID,ver:VERSION,level:l,maxLevel:MAXL,xp:S.xp,xpLevel:l,xpNext:xpNext(S),
    ach:ACH.map(a=>[a.name,a.desc,!!S.ach[a.id]]),
    hi:[['Puzzles solved',String(S.rec.clears)],['Campaign stars',`${totalStars(S)}/${LEVELS.length*3}`],['Daily streak',String(S.dstreak.cur)]],
    last:Date.now()}; }
