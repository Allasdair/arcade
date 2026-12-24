// ===================== Froth core =====================
// Save, XP and levels, hints, records, stars, Classic, campaign, the Daily, achievements, cosmetics, backup and the
// Arcade contract. No DOM: storage is passed in, so Node tests can run it.
const VERSION='0.1.0', GAME_ID='froth', KEY='froth.v1', SUMKEY='arcade.summary.froth', ARCADE_KEY='arcade.v1';
const MAXL=10, LVXP=[0,50,150,300,525,825,1225,1725,2375,3175]; // Sweep's first 10 steps: 50,100,150,225,300,400,500,650,800
const levelOf=xp=>{ let l=1; while(l<MAXL&&xp>=LVXP[l]) l++; return l; };
const SHARED=['appearance','motion','sfx','music','haptics','fullscreen','cb','lefty','lang'];
const HINT_CAP=5, HINT_MAX=99;
const DIFF_NAMES={easy:'Easy',normal:'Normal',hard:'Hard'};
const FLAVOURS=['','Lemon','Berry','Mint','Orange','Grape','Cherry','Cola'];

function defSave(reduced){ return {v:1,xp:0,ach:{},camp:{},campTab:0,hints:HINT_CAP,hintDate:'',
  setup:{diff:'normal',guide:'full',swap:'on',spec:'on',board:'std',ceil:'normal',relaxed:'off'},
  rec:{cl:{},games:0,bestDrop:0,bestStreak:0,round:0},
  tot:{popped:0,dropped:0,shots:0,bank:0,bank2:0,needle:0,ice:0,fizz:0,clean:0},
  daily:{date:'',scored:false,cleared:false,stars:0,shots:0,score:0,assisted:false,run:null,practice:null},
  dhist:{},dstreak:{cur:0,best:0,last:''},dweek:[0,0,0,0,0,0,0],dclears:0,d3:0,unaided:{},
  look:{skin:'soda',tap:'brass',parlour:'cafe',pop:'fizz',win:'none',track:'fountain'},
  prefs:{aim:'drag',guide:'full',contrast:false},
  sfx:true,music:true,haptics:true,motion:!reduced,appearance:'system',fullscreen:false,cb:false,lefty:false,lang:'auto',name:'',
  run:null,seenVer:'',bk:{last:0},howto:false}; }
const NESTED=['setup','rec','tot','daily','dstreak','look','prefs','bk'];
// Old saves missing new fields are filled in from defSave() (one level deep for nested groups)
function loadSave(raw,reduced){ const d=defSave(reduced); let s=null; try{ s=raw?JSON.parse(raw):null; }catch(e){ s=null; }
  if(!s||typeof s!=='object') return d;
  for(const k in d){ if(s[k]===undefined) continue;
    if(NESTED.includes(k)&&s[k]&&typeof s[k]==='object'&&!Array.isArray(s[k])) d[k]=Object.assign(d[k],s[k]); else d[k]=s[k]; }
  return d; }

// ---------- Classic ----------
// Records: best score and best round per difficulty, kept apart for runs with any modifier changed. Relaxed runs don't score.
const PLAIN={guide:'full',swap:'on',spec:'on',board:'std',ceil:'normal'};
const isPlain=s=>Object.keys(PLAIN).every(k=>s[k]===PLAIN[k]);
const clKey=s=>s.diff+(isPlain(s)?'':'+');
// every 3 rounds: 25 XP rising by 5, at most 50 each and 200 a run
function milestoneXP(from,to){ let xp=0, run=0; for(let r=3;r<=to;r+=3){ const v=Math.min(50,25+5*(r/3-1)), p=Math.min(v,200-run); run+=p; if(r>from) xp+=p; } return xp; }
function classicResult(S,setup,st){ const rd=roundOf(st), out={round:rd,record:false,relaxed:setup.relaxed==='on'}; S.rec.games++; if(out.relaxed) return out;
  const r=S.rec.cl[clKey(setup)]||(S.rec.cl[clKey(setup)]={games:0,best:0,round:0}); out.record=r.games>0&&st.score>r.best; r.games++; r.best=Math.max(r.best,st.score); r.round=Math.max(r.round,rd); S.rec.round=Math.max(S.rec.round,rd); return out; }

// ---------- cosmetics ----------
// Flavour symbols are always on and high contrast is never locked.
const COS={
 skin:[{id:'soda',name:'Soda'},{id:'glass',name:'Glass',lvl:3},{id:'candy',name:'Candy',lvl:6},{id:'pearl',name:'Pearl',lvl:9},{id:'paper',name:'Paper',stars:75},{id:'pixel',name:'Pixel',req:'fizz3'}],
 tap:[{id:'brass',name:'Brass'},{id:'copper',name:'Copper',lvl:4},{id:'porcelain',name:'Porcelain',lvl:8},{id:'neon',name:'Neon',stars:135}],
 parlour:[{id:'cafe',name:'Morning Café'},{id:'boardwalk',name:'Boardwalk',lvl:2},{id:'diner',name:'Midnight Diner',lvl:5},{id:'winter',name:'Winter Window',stars:30},{id:'mint',name:'Mint',req:'dweek'}],
 pop:[{id:'fizz',name:'Fizz'},{id:'sparkle',name:'Sparkle',lvl:3},{id:'splash',name:'Splash',lvl:7},{id:'confetti',name:'Confetti',req:'drop15'}],
 win:[{id:'none',name:'None'},{id:'overflow',name:'Overflow',lvl:2},{id:'fireworks',name:'Fireworks',lvl:7}],
 track:[{id:'fountain',name:'Fountain Waltz'},{id:'late',name:'Last Call',lvl:10},{id:'daylight',name:'Daylight',req:'d7'}]};
const COS_KINDS=[['skin','Bubbles'],['tap','Tap'],['parlour','Parlour'],['pop','Pop effect'],['win','Win effect'],['track','Music']];
const owned=(S,it)=>(!it.lvl||levelOf(S.xp)>=it.lvl)&&(!it.req||!!S.ach[it.req])&&(!it.stars||totalStars(S)>=it.stars);
const findCos=(kind,id)=>COS[kind].find(c=>c.id===id)||COS[kind][0];
function rewardsAt(level){ const o=[]; for(const [k,n] of COS_KINDS) for(const it of COS[k]) if(it.lvl===level) o.push(`${it.name} (${n.toLowerCase()})`); return o; }
const STARTER='Soda bubbles, Brass tap, Morning Café, Fizz pops, Fountain Waltz music';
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
// Stars: ★ reach the goal · ★ within the shot target · ★ no hints. They build up across attempts.
const CAMPS=[{id:'counter',name:'The Counter',xp:6,bonus:75},{id:'parlour',name:'The Parlour',xp:10,bonus:150},{id:'works',name:'The Works',xp:15,bonus:225}];
const campOf=(S,id)=>S.camp[id]||{c:0,s:[0,0,0],best:0,tries:0};
const campStars=(S,id)=>campOf(S,id).s.reduce((a,b)=>a+b,0);
const totalStars=S=>typeof LEVELS==='undefined'?0:LEVELS.reduce((a,L)=>a+campStars(S,L.id),0);
const campCleared=(S,id)=>!!campOf(S,id).c;
const campDone=(S,c)=>campCleared(S,LEVELS.find(L=>L.camp===c&&L.n===15).id);
const campOpen=(S,c)=>c===0||campDone(S,c-1);
const unlocked=(S,Lv)=>campOpen(S,Lv.camp)&&(Lv.n===1||campCleared(S,LEVELS.find(L=>L.camp===Lv.camp&&L.n===Lv.n-1).id));
const levelById=id=>LEVELS.find(L=>L.id===id);
const campCfg=L=>levelCfg(L.R,L.seed,L.limit);
const hasTwist=(L,t)=>!!(L&&L.twist&&L.twist.split(' ').includes(t));
const starsFor=(won,shots,par,assisted)=>[won?1:0,won&&shots<=par?1:0,won&&!assisted?1:0];
function campaignResult(S,Lv,won,shots,assisted){ const c=campOf(S,Lv.id), C=CAMPS[Lv.camp], wasDone=campDone(S,Lv.camp), fresh=[]; let xp=0;
  const earned=starsFor(won,shots,Lv.par,assisted); c.tries=(c.tries||0)+1;
  if(won){ c.c=1; if(!c.best||shots<c.best) c.best=shots; if(!assisted) S.unaided[Lv.id]=1; }
  earned.forEach((e,i)=>{ if(e&&!c.s[i]){ c.s[i]=1; fresh.push(i); xp+=C.xp; } });
  S.camp[Lv.id]=c; const finished=!wasDone&&campDone(S,Lv.camp); if(finished) xp+=C.bonus;
  return {earned,fresh,stars:campStars(S,Lv.id),xp,finished}; }

// ---------- Daily ----------
function dailyFor(S,date){ if(S.daily.date!==date) S.daily={date,scored:false,cleared:false,stars:0,shots:0,score:0,assisted:false,run:null,practice:null}; return S.daily; }
const dailyFingerprint=date=>fingerprint(newGame(dailyCfg(date)));
// The one scored attempt. Ending it without reaching the goal counts as the attempt too.
function dailyResult(S,date,won,shots,score,assisted,today){ const d=dailyFor(S,date); if(d.scored) return null; const cfg=dailyCfg(date);
  const st=starsFor(won,shots,cfg.par,assisted), stars=st.reduce((a,b)=>a+b,0);
  Object.assign(d,{scored:true,cleared:won,stars,shots,score,assisted,run:null});
  S.dhist[date]={won,stars,shots,score,assisted}; const keys=Object.keys(S.dhist).sort(); while(keys.length>7) delete S.dhist[keys.shift()];
  let xp=0;
  if(won){ S.dclears=(S.dclears||0)+1; xp=20*(date===today?2:1); if(stars===3) S.d3=(S.d3||0)+1;
    const n=dayNum(date), last=S.dstreak.last?dayNum(S.dstreak.last):-99;
    if(n!==last){ S.dstreak.cur=n===last+1?S.dstreak.cur+1:1; S.dstreak.last=date; S.dstreak.best=Math.max(S.dstreak.best,S.dstreak.cur); }
    if(stars===3) S.dweek[weekdayOf(date)]=1; }
  return {stars:st,xp,won}; }
function streakNow(S,today){ const last=S.dstreak.last?dayNum(S.dstreak.last):-99; if(dayNum(today)-last>1) S.dstreak.cur=0; return S.dstreak.cur; }
const WD=['Sun','Mon','Tue','Wed','Thu','Fri','Sat'], MON=['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
const fmtNum=n=>String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g,',');
function shareLine(date,stars,shots,par,won,assisted){ const [,m,dd]=date.split('-').map(Number);
  return `Froth Daily · ${WD[weekdayOf(date)]} ${dd} ${MON[m-1]} · ${won?`${shots} shots (target ${par})`:'not cleared'} · ${'★'.repeat(stars)}${'☆'.repeat(3-stars)}${assisted?' · assisted':''}`; }

// ---------- achievements ----------
const ACH=[
 {id:'bank1',g:'Shots',name:'Off the Wall',desc:'Pop something after a bounce',f:'bank',n:1},{id:'bank2',g:'Shots',name:'Double Bank',desc:'Pop something after two bounces',f:'bank2',n:1},
 {id:'needle',g:'Shots',name:'Thread the Needle',desc:'Land in a slot with bubbles on five sides',f:'needle',n:1},{id:'hot10',g:'Shots',name:'Hot Streak',desc:'Pop something 10 shots in a row'},
 {id:'drop15',g:'Drops',name:'Avalanche',desc:'Drop 15 bubbles at once',reward:'Confetti pop effect'},{id:'drop30',g:'Drops',name:'Bottomless',desc:'Drop 30 bubbles at once'},{id:'clean',g:'Drops',name:'Clean Glass',desc:'Clear the whole board in Classic'},
 {id:'ice5',g:'Specials',name:'Brain Freeze',desc:'Clear 5 ice cubes with one shot'},{id:'fizz3',g:'Specials',name:'Chain Fizz',desc:'Set off 3 Fizz with one shot',reward:'Pixel bubbles'},{id:'last1',g:'Specials',name:'Under Pressure',desc:'Win a level with your last shot'},
 {id:'un10',g:'Unaided',name:'Own Two Hands',desc:'Clear 10 campaign levels with no hint',n:10},{id:'un25',g:'Unaided',name:'Steady Pour',desc:'Clear 25 campaign levels with no hint',n:25},{id:'un45',g:'Unaided',name:'House Special',desc:'Clear all 45 campaign levels with no hint',n:45},
 {id:'camp1',g:'Campaign',name:'The Counter',desc:'Finish The Counter'},{id:'camp2',g:'Campaign',name:'The Parlour',desc:'Finish The Parlour'},{id:'camp3',g:'Campaign',name:'The Works',desc:'Finish The Works'},
 {id:'perf1',g:'Campaign',name:'Polished Counter',desc:'3 stars on every level of The Counter'},{id:'perf2',g:'Campaign',name:'Perfect Parlour',desc:'3 stars on every level of The Parlour'},{id:'perf3',g:'Campaign',name:'Works of Art',desc:'3 stars on every level of The Works'},
 {id:'r5',g:'Classic',name:'Regular',desc:'Reach round 5 in Classic',n:5},{id:'r10',g:'Classic',name:'Soda Jerk',desc:'Reach round 10 in Classic',n:10},{id:'r20',g:'Classic',name:'Bottomless Glass',desc:'Reach round 20 in Classic',n:20},
 {id:'d7',g:'Daily',name:'Week of Pours',desc:'Clear 7 Dailies',n:7,reward:'Daylight music'},{id:'d30',g:'Daily',name:'Daily Regular',desc:'Clear 30 Dailies',n:30},{id:'d100',g:'Daily',name:'Part of the Furniture',desc:'Clear 100 Dailies',n:100},
 {id:'dweek',g:'Daily',name:'Full Week',desc:'3 stars on every weekday\'s Daily (Monday–Sunday, any weeks)',reward:'Mint parlour'},
 {id:'b1k',g:'Lifetime',name:'Bubbly',desc:'Pop or drop 1,000 bubbles',n:1000},{id:'b25k',g:'Lifetime',name:'Ocean of Froth',desc:'Pop or drop 25,000 bubbles',n:25000}];
const bubblesOf=S=>S.tot.popped+S.tot.dropped, unaidedN=S=>Object.keys(S.unaided).length;
// fold one shot into the totals. before: the engine's stats before the shot
function addStats(S,before,after){ const T=S.tot; T.shots++; for(const k of ['popped','dropped','bank','bank2','needle','clean']) T[k]+=after[k]-before[k]; for(const k of ['ice','fizz']) T[k]=Math.max(T[k],after[k]);
  S.rec.bestDrop=Math.max(S.rec.bestDrop,after.bestDrop); S.rec.bestStreak=Math.max(S.rec.bestStreak,after.bestStreak); }
// ctx: {st (engine state), practice, relaxed}
function checkAch(S,ctx){ const got=[], T=S.tot, R=S.rec, st=ctx&&ctx.st, give=(id,ok)=>{ if(ok&&!S.ach[id]){ S.ach[id]=Date.now(); got.push(id); } };
  for(const a of ACH) if(a.f) give(a.id,T[a.f]>=a.n);
  give('hot10',R.bestStreak>=10); give('drop15',R.bestDrop>=15); give('drop30',R.bestDrop>=30); give('clean',T.clean>0); give('ice5',T.ice>=5); give('fizz3',T.fizz>=3);
  give('last1',!!st&&st.won&&!st.queue&&st.limit>0&&st.shots===st.limit);
  for(const n of [10,25,45]) give('un'+n,unaidedN(S)>=n);
  if(typeof LEVELS!=='undefined') CAMPS.forEach((c,i)=>{ give('camp'+(i+1),campDone(S,i)); give('perf'+(i+1),LEVELS.filter(L=>L.camp===i).every(L=>campStars(S,L.id)>=3)); });
  for(const n of [5,10,20]) give('r'+n,R.round>=n); for(const n of [7,30,100]) give('d'+n,(S.dclears||0)>=n); give('dweek',S.dweek.every(Boolean));
  give('b1k',bubblesOf(S)>=1000); give('b25k',bubblesOf(S)>=25000); return got; }
function achProgress(S,a){ const v=/^un/.test(a.id)?unaidedN(S):/^r\d/.test(a.id)?S.rec.round:/^d\d/.test(a.id)&&a.g==='Daily'?S.dclears||0:/^b\d/.test(a.id)?bubblesOf(S):null; if(a.id==='dweek') return [S.dweek.filter(Boolean).length,7]; return v==null?null:[Math.min(v,a.n),a.n]; }

// ---------- backup (Froth only) ----------
const b64e=str=>{ const u=new TextEncoder().encode(str); let b=''; for(let i=0;i<u.length;i++) b+=String.fromCharCode(u[i]); return btoa(b); };
const b64d=b=>new TextDecoder().decode(Uint8Array.from(atob(b),c=>c.charCodeAt(0)));
function backupPlain(S){ return 'FROTH1.'+b64e(JSON.stringify(S)); }
function parseBackup(text){ const m=/FROTH1\.([A-Za-z0-9+/=]+)/.exec(String(text||'')); if(!m) return null;
  try{ const o=JSON.parse(b64d(m[1])); if(!o||typeof o!=='object'||typeof o.xp!=='number') return null; return o; }catch(e){ return null; } }

// ---------- Arcade contract ----------
function readArcade(store){ try{ const a=JSON.parse(store.get(ARCADE_KEY)||'null'); if(!a||typeof a!=='object') return null; return a; }catch(e){ return null; } }
function applyShared(S,a){ if(!a) return S; const o=Object.assign({},S), set=a.set||{}; for(const k of SHARED) if(set[k]!==undefined) o[k]=set[k]; if(typeof a.name==='string'&&a.name) o.name=a.name; return o; }
function summary(S){ const l=levelOf(S.xp), nL=typeof LEVELS==='undefined'?45:LEVELS.length;
  return {v:1,game:GAME_ID,ver:VERSION,level:l,maxLevel:MAXL,xp:S.xp,xpLevel:l,xpNext:xpNext(S),
    ach:ACH.map(a=>[a.name,a.desc,!!S.ach[a.id]]),
    hi:[['Best Classic round',String(S.rec.round||0)],['Campaign stars',`${totalStars(S)}/${nL*3}`],['Biggest drop',String(S.rec.bestDrop||0)]],
    last:Date.now()}; }
