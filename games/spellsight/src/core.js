// ===================== Spellsight core =====================
// Save, XP and levels, hints, records, stars, Classic, campaign, the Daily, achievements, cosmetics, backup and the
// Arcade contract. No DOM: storage is passed in, so Node tests can run it.
const VERSION='0.1.0', GAME_ID='spellsight', KEY='spellsight.v1', SUMKEY='arcade.summary.spellsight', ARCADE_KEY='arcade.v1';
const MAXL=10, LVXP=[0,50,150,300,525,825,1225,1725,2375,3175]; // Sweep's first 10 steps: 50,100,150,225,300,400,500,650,800
const levelOf=xp=>{ let l=1; while(l<MAXL&&xp>=LVXP[l]) l++; return l; };
const SHARED=['appearance','motion','sfx','music','haptics','fullscreen','cb','lefty','lang'];
const HINT_CAP=5, HINT_MAX=99;
const LENGTHS=[5,6,7,8];
const DIFFS={easy:{name:'Easy',tier:1,xp:10},normal:{name:'Normal',tier:2,xp:15},hard:{name:'Hard',tier:3,xp:22},expert:{name:'Expert',tier:3,xp:30,binding:true}};
const DIFF_KEYS=['easy','normal','hard','expert'];
const HOURGLASS=[[0,'Off'],[180,'3:00'],[120,'2:00'],[60,'1:00']];
const MODS=[{id:'binding',name:'Binding',x:1.25,desc:'Every guess must use all revealed runes: Lit runes stay put, Glimmer runes must appear'},
 {id:'hourglass',name:'Hourglass',x:{180:1.15,120:1.3,60:1.5},desc:'The round has a clock'},
 {id:'tight',name:'Tight',x:1.3,desc:'One fewer try'},
 {id:'blind',name:'Blind runes',x:1.15,desc:'The keyboard shows no marks'},
 {id:'twin',name:'Twin spell',x:1.5,desc:'Two words at once; each guess is marked against both; one extra try'},
 {id:'generous',name:'Generous',x:1,desc:'Two extra tries. The round counts as assisted (half XP)'}];
const MOD_CAP=3;

function defSave(reduced){ return {v:1,xp:0,ach:{},camp:{},campTab:0,hints:HINT_CAP,hintDate:'',
  setup:{L:5,diff:'normal',binding:false,hourglass:0,tight:false,blind:false,twin:false,generous:false},
  recent:{4:[],5:[],6:[],7:[],8:[]},
  rec:{cl:{},cur:0,bestStreak:0,fast:{},played:0,won:0},
  tot:{cast:0,len:{4:0,5:0,6:0,7:0,8:0},first:0,two:0,close:0,binding:0,hg60:0,twin:0,expert:0,long8:0},
  daily:{date:'',scored:false,cleared:false,stars:0,tries:0,ms:0,rows:null,run:null,practice:null},
  dhist:{},dstreak:{cur:0,best:0,last:''},dweek:[0,0,0,0,0,0,0],dclears:0,d3:0,
  look:{tablet:'slate',stones:'carved',marks:'arcane',keys:'rune',win:'spellburst',track:'runelight',sound:'chimes'},
  prefs:{enter:'auto',confirm:false,large:false,speed:'normal',clock:true,contrast:false},
  sfx:true,music:true,haptics:true,motion:!reduced,appearance:'system',fullscreen:false,cb:false,lefty:false,lang:'auto',name:'',
  run:null,seenVer:'',bk:{last:0},howto:false}; }
const NESTED=['setup','recent','rec','tot','daily','dstreak','look','prefs','bk'];
// Old saves missing new fields are filled in from defSave() (one level deep for nested groups)
function loadSave(raw,reduced){ const d=defSave(reduced); let s=null; try{ s=raw?JSON.parse(raw):null; }catch(e){ s=null; }
  if(!s||typeof s!=='object') return d;
  for(const k in d){ if(s[k]===undefined) continue;
    if(NESTED.includes(k)&&s[k]&&typeof s[k]==='object'&&!Array.isArray(s[k])) d[k]=Object.assign(d[k],s[k]); else d[k]=s[k]; }
  if(!d.tot.len) d.tot.len={4:0,5:0,6:0,7:0,8:0};
  return d; }

// ---------- answers: a fresh random word every round, no repeats within the recent list ----------
function drawAnswer(S,rng,L,tier,o){ const rec=S.recent[L]||(S.recent[L]=[]); return pickAnswer(rng,L,tier,rec,o); }
// once a round ends (won, lost, restarted or abandoned) its words join the recent list
function noteRound(S,st){ if(!st||st.noted) return; st.noted=true; for(const i of answerIdx(st)) S.recent[st.L]=noteRecent(S.recent[st.L]||[],i); }

// A round replaced before it ends (Restart, or another round started) counts as a loss: Restart deals a new word, so
// it can't be used to learn the letters and replay them. Classic: a loss for the win streaks; campaign: a failed attempt.
// A round where nothing was typed or guessed yet costs nothing.
function abandonRound(S,run){ if(!run||!run.st||run.st.over) return false; let lost=false;
  if(run.started||run.st.rows.some(r=>!r.omen)){ lost=true;
    if(run.mode==='classic') classicAbandon(S,run.setup); else if(run.mode==='campaign'){ const c=campOf(S,run.lid); c.tries=(c.tries||0)+1; S.camp[run.lid]=c; } }
  noteRound(S,run.st); return lost; }

// ---------- Classic ----------
const clKey=(L,diff)=>`${L}|${diff}`;
const clRec=(S,k)=>S.rec.cl[k]||(S.rec.cl[k]={played:0,won:0,cur:0,best:0,dist:[0,0,0,0,0,0,0,0,0,0,0]});
function classicTries(s){ return TRIES[s.L]-(s.tight?1:0)+(s.twin?1:0)+(s.generous?2:0); }
const classicBinding=s=>!!(s.binding||s.diff==='expert');
function classicMult(s){ let x=1; if(s.binding&&s.diff!=='expert') x*=1.25; if(s.hourglass) x*=MODS[1].x[s.hourglass]||1; if(s.tight) x*=1.3; if(s.blind) x*=1.15; if(s.twin) x*=1.5;
  return Math.min(MOD_CAP,Math.round(x*100)/100); }
function classicCfg(S,setup,seed){ const r=rngFor(seed+'|draw'), tier=DIFFS[setup.diff].tier, L=setup.L, a=drawAnswer(S,r,L,tier);
  const ans=[a]; if(setup.twin) ans.push(drawAnswer(S,r,L,tier,{avoid:[a]}));
  return {L,tries:classicTries(setup),tier,ans,seed,binding:classicBinding(setup)}; }
// XP: the difficulty (Easy 10, Normal 15, Hard 22, Expert 30) × the modifiers (capped at ×3) + 2 per unused try.
// Assisted wins (a hint, or Generous) earn half; losses earn nothing.
function classicXP(setup,won,left,assisted){ if(!won) return 0; const x=DIFFS[setup.diff].xp*classicMult(setup)+2*Math.max(0,left); return Math.round(assisted?x/2:x); }
function classicResult(S,setup,won,used,left,ms,assisted){ const r=clRec(S,clKey(setup.L,setup.diff)); r.played++; S.rec.played++;
  let fastest=false;
  if(won){ r.won++; r.cur++; r.best=Math.max(r.best,r.cur); r.dist[Math.min(10,used)]++; S.rec.won++; S.rec.cur++; S.rec.bestStreak=Math.max(S.rec.bestStreak,S.rec.cur);
    if(!setup.twin&&(!S.rec.fast[setup.L]||ms<S.rec.fast[setup.L])){ fastest=!!S.rec.fast[setup.L]; S.rec.fast[setup.L]=ms; } }
  else { r.cur=0; S.rec.cur=0; }
  return {xp:classicXP(setup,won,left,assisted||setup.generous),fastest}; }
// an abandoned or restarted Classic round counts as a loss for the win streaks
function classicAbandon(S,setup){ const r=clRec(S,clKey(setup.L,setup.diff)); r.played++; r.cur=0; S.rec.played++; S.rec.cur=0; }

// ---------- cosmetics ----------
// Marks always keep their shapes (star sigil, ring, flat) in every skin. Accessibility (high contrast, large tiles)
// is never locked.
const COS={
 tablet:[{id:'slate',name:'Slate'},{id:'parchment',name:'Parchment',lvl:2},{id:'obsidian',name:'Obsidian',lvl:9},{id:'moonstone',name:'Moonstone',stars:75},{id:'neon',name:'Neon',req:'x10'},{id:'pixel',name:'Pixel',req:'dweek'}],
 stones:[{id:'carved',name:'Carved'},{id:'etched',name:'Etched',lvl:3},{id:'soft',name:'Soft',stars:30},{id:'chunky',name:'Chunky',req:'long8'},{id:'lcd',name:'Retro LCD',req:'puzzle'}],
 marks:[{id:'arcane',name:'Arcane violet & gold'},{id:'ember',name:'Ember',lvl:4},{id:'ocean',name:'Ocean',lvl:10},{id:'mono',name:'Mono',req:'close10'}],
 keys:[{id:'rune',name:'Rune keys'},{id:'type',name:'Typewriter',lvl:5},{id:'flat',name:'Flat',req:'two10'}],
 win:[{id:'spellburst',name:'Spellburst'},{id:'sparks',name:'Sparks',lvl:6},{id:'starfall',name:'Starfall',req:'dstar10'},{id:'portal',name:'Portal',stars:135}],
 track:[{id:'runelight',name:'Runelight'},{id:'moonwell',name:'Moonwell',lvl:7},{id:'daylight',name:'Daylight',req:'dstar1'}],
 sound:[{id:'chimes',name:'Chimes'},{id:'soft',name:'Soft',lvl:8},{id:'chip',name:'Chiptune',req:'st15'}]};
const COS_KINDS=[['tablet','Tablet'],['stones','Rune stones'],['marks','Mark colours'],['keys','Keyboard'],['win','Win effect'],['track','Music'],['sound','Sound pack']];
const owned=(S,it)=>(!it.lvl||levelOf(S.xp)>=it.lvl)&&(!it.req||!!S.ach[it.req])&&(!it.stars||totalStars(S)>=it.stars);
const findCos=(kind,id)=>COS[kind].find(c=>c.id===id)||COS[kind][0];
function rewardsAt(level){ const o=[]; for(const [k,n] of COS_KINDS) for(const it of COS[k]) if(it.lvl===level) o.push(`${it.name} (${n.toLowerCase()})`); return o; }
const STARTER='Slate tablet, Carved stones, Arcane marks, Rune keys, Spellburst, Runelight music, Chimes';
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
// Stars: ★ Cast (solve it) · ★ Sure-handed (in par tries or fewer) · ★ Quickened (within the time).
// They build up across attempts. An assisted solve gives only the Cast star for that attempt.
const CAMP_XP=[{xp:6,bonus:75},{xp:10,bonus:150},{xp:15,bonus:225}];
const campOf=(S,id)=>S.camp[id]||{c:0,s:[0,0,0],tries:0,best:0};
const campStars=(S,id)=>campOf(S,id).s.reduce((a,b)=>a+b,0);
const totalStars=S=>typeof LEVELS==='undefined'?0:LEVELS.reduce((a,L)=>a+campStars(S,L.id),0);
const campCleared=(S,id)=>!!campOf(S,id).c;
const campDone=(S,c)=>campCleared(S,LEVELS.find(L=>L.camp===c&&L.n===15).id);
const campOpen=(S,c)=>c===0||campDone(S,c-1);
const unlocked=(S,Lv)=>campOpen(S,Lv.camp)&&(Lv.n===1||campCleared(S,LEVELS.find(L=>L.camp===Lv.camp&&L.n===Lv.n-1).id));
const levelById=id=>LEVELS.find(L=>L.id===id);
// a fresh word every attempt; early levels (1–6) skip the hardest 10% of their tier
function levelCfg(S,Lv,seed){ const r=rngFor(seed+'|draw'), guard=Lv.guard, a=drawAnswer(S,r,Lv.L,Lv.tier,{guard});
  const cfg={L:Lv.L,tries:Lv.tries,tier:Lv.tier,ans:[a],seed,binding:Lv.type==='binding'};
  if(Lv.type==='twin') cfg.ans.push(drawAnswer(S,r,Lv.L,Lv.tier,{avoid:[a]}));
  if(Lv.type==='veil') cfg.veil=Math.floor(r()*Lv.L);
  if(Lv.type==='omen'){ const n=poolSize(Lv.L,1); let w; do w=wordAt(Lv.L,Math.floor(r()*n)); while(w===wordAt(Lv.L,a)); cfg.omen=w; }
  if(Lv.type==='prophecy'){ let g=null, k=0, ai=a; while(!(g=prophecy(r,Lv.L,Lv.tier,ai))&&k++<20) ai=drawAnswer(S,r,Lv.L,Lv.tier,{avoid:[ai]}); cfg.ans=[ai]; cfg.given=g||[]; }
  return cfg; }
function levelStars(Lv,won,used,ms,assisted){ return [won?1:0,won&&!assisted&&used<=Lv.par?1:0,won&&!assisted&&ms<=Lv.time*1000?1:0]; }
function campaignResult(S,Lv,won,used,ms,assisted){ const c=campOf(S,Lv.id), C=CAMP_XP[Lv.camp], wasDone=campDone(S,Lv.camp), fresh=[]; let xp=0;
  const earned=levelStars(Lv,won,used,ms,assisted); c.tries=(c.tries||0)+1; if(won) c.c=1;
  earned.forEach((e,i)=>{ if(e&&!c.s[i]){ c.s[i]=1; fresh.push(i); xp+=C.xp; } });
  S.camp[Lv.id]=c; const finished=!wasDone&&campDone(S,Lv.camp); if(finished) xp+=C.bonus;
  return {earned,fresh,stars:campStars(S,Lv.id),xp,finished}; }

// ---------- Daily ----------
const dailyTarget=wd=>(typeof DAILY_TARGETS!=='undefined'&&DAILY_TARGETS.find(d=>d.wd===wd))||{par:TRIES[DAILY_WD[wd].L]-2,time:240};
function dailyCfg(date){ const D=dailySpec(date), T=dailyTarget(D.wd); return {L:D.L,tries:D.tries,tier:1,ans:[D.ans],seed:D.seed,binding:D.binding,par:T.par,time:T.time,wd:D.wd,date}; }
// practice: random words from the same Daily pool and setup, never today's word
function practiceCfg(date,seed){ const D=dailySpec(date), pool=dailyPool(D.L,+date.slice(0,4)), r=rngFor(seed+'|draw'); let a; do a=pool[Math.floor(r()*pool.length)]; while(a===D.ans);
  return {L:D.L,tries:D.tries,tier:1,ans:[a],seed,binding:D.binding,date}; }
function dailyFor(S,date){ if(S.daily.date!==date) S.daily={date,scored:false,cleared:false,stars:0,tries:0,ms:0,rows:null,run:null,practice:null}; return S.daily; }
const dailyStars=(won,used,ms,cfg)=>[won?1:0,won&&used<=cfg.par?1:0,won&&ms<=cfg.time*1000?1:0];
// The one scored attempt. Ending it unsolved ("End attempt") uses it up too.
function dailyResult(S,date,won,used,ms,rows,today){ const d=dailyFor(S,date); if(d.scored) return null; const cfg=dailyCfg(date);
  const st=dailyStars(won,used,ms,cfg), stars=st.reduce((a,b)=>a+b,0);
  Object.assign(d,{scored:true,cleared:won,stars,tries:used,ms,rows,run:null});
  S.dhist[date]={won,stars,tries:used,ms}; const keys=Object.keys(S.dhist).sort(); while(keys.length>7) delete S.dhist[keys.shift()];
  let xp=0;
  if(won){ S.dclears=(S.dclears||0)+1; xp=20*(date===today?2:1); if(stars===3) S.d3=(S.d3||0)+1;
    const n=dayNum(date), last=S.dstreak.last?dayNum(S.dstreak.last):-99;
    if(n!==last){ S.dstreak.cur=n===last+1?S.dstreak.cur+1:1; S.dstreak.last=date; S.dstreak.best=Math.max(S.dstreak.best,S.dstreak.cur); }
    if(stars===3) S.dweek[weekdayOf(date)]=1; }
  return {stars:st,xp,won}; }
function streakNow(S,today){ const last=S.dstreak.last?dayNum(S.dstreak.last):-99; if(dayNum(today)-last>1) S.dstreak.cur=0; return S.dstreak.cur; }
const WD=['Sun','Mon','Tue','Wed','Thu','Fri','Sat'];
const fmtNum=n=>String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g,',');
const fmtClock=ms=>{ const s=Math.max(0,Math.floor(ms/1000)); return Math.floor(s/60)+':'+String(s%60).padStart(2,'0'); };
// The share line: no letters and no coloured squares. ● Lit, ○ Glimmer, · Dark.
const SYM={[LIT]:'●',[GLIM]:'○',[DARK]:'·'};
function shareLine(date,rows,won,tries,ms,stars,binding){ const L=rows.length?rows[0].length:dailySpec(date).L, n=Array.isArray(stars)?stars.reduce((a,b)=>a+b,0):stars;
  return [`Spellsight · ${WD[weekdayOf(date)]} ${date} · ${L} letters${binding?' · Binding':''}`,
    `${won?rows.length:'✕'}/${tries} · ${fmtClock(ms)} · ${'★'.repeat(n)}${'☆'.repeat(3-n)}`,
    ...rows.map(m=>m.map(x=>SYM[x]).join(''))].join('\n'); }

// ---------- achievements ----------
const ACH=[
 ...[10,50,100,250,500].map(n=>({id:'c'+n,g:'Spellcasting',name:{10:'Spark',50:'Incantation',100:'Centurion',250:'Spellbinder',500:'Archwizard'}[n],desc:`Cast ${n} spells (solve ${n} words)`,n})),
 {id:'first',g:'Spellcasting',name:'First Try',desc:'Solve a word with your first guess'},
 {id:'two10',g:'Spellcasting',name:'Two-Step',desc:'Solve in 2 guesses, 10 times',n:10,reward:'Flat keyboard'},
 {id:'close10',g:'Spellcasting',name:'Close Shave',desc:'Solve on the last try, 10 times',n:10,reward:'Mono marks'},
 ...LENGTHS.map(L=>({id:'len'+L,g:'Lengths',name:{5:'Five Runes',6:'Six Runes',7:'Seven Runes',8:'Eight Runes'}[L],desc:`Solve 25 words of ${L} letters`,L,n:25})),
 {id:'long8',g:'Lengths',name:'Long Haul',desc:'Solve an 8-letter word in 4 tries or fewer',reward:'Chunky rune stones'},
 {id:'bind25',g:'Modifiers',name:'Bound by Oath',desc:'Solve with Binding 25 times',n:25},
 {id:'hg60',g:'Modifiers',name:'Sands of Time',desc:'Beat the 1:00 Hourglass'},
 {id:'twin10',g:'Modifiers',name:'Twin Spell',desc:'Solve 10 Twin spells',n:10},
 {id:'x10',g:'Modifiers',name:'Expert Caster',desc:'Solve 10 words at Expert difficulty',n:10,reward:'Neon tablet'},
 ...[5,15,50].map(n=>({id:'st'+n,g:'Streaks',name:{5:'On a Roll',15:'Unbroken',50:'Legendary'}[n],desc:`A Classic win streak of ${n}`,n,reward:n===15?'Chiptune sounds':''})),
 {id:'camp1',g:'Campaign',name:'Apprentice',desc:'Finish Apprentice'},{id:'camp2',g:'Campaign',name:'Adept',desc:'Finish Adept'},{id:'camp3',g:'Campaign',name:'Archmage',desc:'Finish Archmage'},
 {id:'perf1',g:'Campaign',name:'Perfect Apprentice',desc:'3 stars on every Apprentice level'},{id:'perf2',g:'Campaign',name:'Perfect Adept',desc:'3 stars on every Adept level'},{id:'perf3',g:'Campaign',name:'Perfect Archmage',desc:'3 stars on every Archmage level'},
 {id:'puzzle',g:'Campaign',name:'Puzzle Master',desc:'All three Prophecies at 3 stars',reward:'Retro LCD rune stones'},
 {id:'d7',g:'Daily',name:'Week of Dailies',desc:'Clear 7 Dailies',n:7},{id:'d30',g:'Daily',name:'Daily Regular',desc:'Clear 30 Dailies',n:30},{id:'d100',g:'Daily',name:'Daily Devotee',desc:'Clear 100 Dailies',n:100},
 {id:'dstar1',g:'Daily',name:'Daily Star',desc:'3 stars on a Daily',n:1,reward:'Daylight music'},{id:'dstar10',g:'Daily',name:'Star Collector',desc:'3 stars on 10 Dailies',n:10,reward:'Starfall win effect'},{id:'dstar30',g:'Daily',name:'Constellation',desc:'3 stars on 30 Dailies',n:30},
 {id:'dweek',g:'Daily',name:'Full Week',desc:'3 stars on every weekday\'s Daily (Monday–Sunday, any weeks)',reward:'Pixel tablet'}];
// fold a solve into the totals. ctx: {mode, won, used, tries, L, binding, twin, hourglass, expert, practice}
function addSolve(S,ctx){ if(ctx.practice||!ctx.won) return; const T=S.tot; T.cast++; T.len[ctx.L]=(T.len[ctx.L]||0)+1;
  if(ctx.used===1) T.first++; if(ctx.used===2) T.two++; if(ctx.used===ctx.tries) T.close++;
  if(ctx.binding) T.binding++; if(ctx.hourglass===60) T.hg60++; if(ctx.twin) T.twin++; if(ctx.expert) T.expert++; if(ctx.L===8&&ctx.used<=4&&!ctx.twin) T.long8++; }
function checkAch(S,ctx){ const got=[], give=id=>{ if(!S.ach[id]){ S.ach[id]=Date.now(); got.push(id); } };
  if(ctx&&ctx.practice) return got; const T=S.tot;
  for(const n of [10,50,100,250,500]) if(T.cast>=n) give('c'+n);
  if(T.first) give('first'); if(T.two>=10) give('two10'); if(T.close>=10) give('close10');
  for(const L of LENGTHS) if((T.len[L]||0)>=25) give('len'+L); if(T.long8) give('long8');
  if(T.binding>=25) give('bind25'); if(T.hg60) give('hg60'); if(T.twin>=10) give('twin10'); if(T.expert>=10) give('x10');
  for(const n of [5,15,50]) if(S.rec.bestStreak>=n) give('st'+n);
  if(typeof LEVELS!=='undefined'){ CAMPS.forEach((cp,i)=>{ if(campDone(S,i)) give('camp'+(i+1)); if(LEVELS.filter(L=>L.camp===i).every(L=>campStars(S,L.id)>=3)) give('perf'+(i+1)); });
    if(LEVELS.filter(L=>L.type==='prophecy').every(L=>campStars(S,L.id)>=3)) give('puzzle'); }
  const n=S.dclears||0, s3=S.d3||0; if(n>=7) give('d7'); if(n>=30) give('d30'); if(n>=100) give('d100');
  if(s3>=1) give('dstar1'); if(s3>=10) give('dstar10'); if(s3>=30) give('dstar30'); if(S.dweek.every(Boolean)) give('dweek');
  return got; }
function achProgress(S,a){ const T=S.tot; if(/^c\d/.test(a.id)) return [Math.min(T.cast,a.n),a.n]; if(a.id==='two10') return [Math.min(T.two,10),10]; if(a.id==='close10') return [Math.min(T.close,10),10];
  if(a.L) return [Math.min(T.len[a.L]||0,a.n),a.n]; if(a.id==='bind25') return [Math.min(T.binding,25),25]; if(a.id==='twin10') return [Math.min(T.twin,10),10]; if(a.id==='x10') return [Math.min(T.expert,10),10];
  if(/^st\d/.test(a.id)) return [Math.min(S.rec.bestStreak,a.n),a.n];
  if(/^d\d/.test(a.id)) return [Math.min(S.dclears||0,a.n),a.n]; if(/^dstar/.test(a.id)) return [Math.min(S.d3||0,a.n),a.n];
  if(a.id==='dweek') return [S.dweek.filter(Boolean).length,7]; return null; }

// ---------- backup (Spellsight only) ----------
const b64e=str=>{ const u=new TextEncoder().encode(str); let b=''; for(let i=0;i<u.length;i++) b+=String.fromCharCode(u[i]); return btoa(b); };
const b64d=b=>new TextDecoder().decode(Uint8Array.from(atob(b),c=>c.charCodeAt(0)));
function backupPlain(S){ return 'SPELLSIGHT1.'+b64e(JSON.stringify(S)); }
function parseBackup(text){ const m=/SPELLSIGHT1\.([A-Za-z0-9+/=]+)/.exec(String(text||'')); if(!m) return null;
  try{ const o=JSON.parse(b64d(m[1])); if(!o||typeof o!=='object'||typeof o.xp!=='number') return null; return o; }catch(e){ return null; } }

// ---------- Arcade contract ----------
function readArcade(store){ try{ const a=JSON.parse(store.get(ARCADE_KEY)||'null'); if(!a||typeof a!=='object') return null; return a; }catch(e){ return null; } }
function applyShared(S,a){ if(!a) return S; const o=Object.assign({},S), set=a.set||{}; for(const k of SHARED) if(set[k]!==undefined) o[k]=set[k]; if(typeof a.name==='string'&&a.name) o.name=a.name; return o; }
function summary(S){ const l=levelOf(S.xp), nL=typeof LEVELS==='undefined'?45:LEVELS.length;
  return {v:1,game:GAME_ID,ver:VERSION,level:l,maxLevel:MAXL,xp:S.xp,xpLevel:l,xpNext:xpNext(S),
    ach:ACH.map(a=>[a.name,a.desc,!!S.ach[a.id]]),
    hi:[['Spells cast',fmtNum(S.tot.cast)],['Best streak',String(S.rec.bestStreak)],['Campaign stars',`${totalStars(S)}/${nL*3}`]],
    last:Date.now()}; }
