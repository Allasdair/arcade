// ===================== Pool core =====================
// Save, XP and levels, hints, records, stars, matches, campaign, the Daily, achievements, cosmetics, backup and the
// Arcade contract. No DOM: storage is passed in, so Node tests can run it.
const VERSION='0.1.0', GAME_ID='pool', KEY='pool.v1', SUMKEY='arcade.summary.pool', ARCADE_KEY='arcade.v1';
const MAXL=10, LVXP=[0,50,150,300,525,825,1225,1725,2375,3175]; // Sweep's first 10 steps: 50,100,150,225,300,400,500,650,800
const levelOf=xp=>{ let l=1; while(l<MAXL&&xp>=LVXP[l]) l++; return l; };
const SHARED=['appearance','motion','sfx','music','haptics','fullscreen','cb','lefty','lang'];
const HINT_CAP=5, HINT_MAX=99;
const OPPS=AI.LEVELS.map(l=>l.name), WINXP=[8,12,16,21,26,32], GAMES={'8':'8-Ball','9':'9-Ball'};

function defSave(reduced){ return {v:1,xp:0,ach:{},camp:{},campTab:0,hints:HINT_CAP,hintDate:'',
  setup:{game:'8',opp:0,racks:1,table:'',guide:'standard',pockets:'standard',call:'off',foul:'any',push:'off',clock:'off'},
  two:{n1:'',n2:'',game:'8',racks:1},
  rec:{vs:{},run:0,bnr:0},
  tot:{pots:0,racks:0,two:0,shots:0},
  daily:{date:'',scored:false,cleared:false,stars:0,shots:0,assisted:false,run:null,practice:null},
  dhist:{},dstreak:{cur:0,best:0,last:''},dweek:[0,0,0,0,0,0,0],dclears:0,d3:0,
  look:{cloth:'green',frame:'walnut',cue:'maple',ball:'standard',room:'pub',win:'none',track:'corner'},
  prefs:{table:'',guide:'standard',pockets:'standard',cloth:'normal',onehand:false,big:false,slow:true},
  sfx:true,music:true,haptics:true,motion:!reduced,appearance:'system',fullscreen:false,cb:false,lefty:false,lang:'auto',name:'',
  run:null,table:null,layouts:[],seenVer:'',bk:{last:0},howto:false}; }
const NESTED=['setup','two','rec','tot','daily','dstreak','look','prefs','bk'];
// Old saves missing new fields are filled in from defSave() (one level deep for nested groups)
function loadSave(raw,reduced){ const d=defSave(reduced); let s=null; try{ s=raw?JSON.parse(raw):null; }catch(e){ s=null; }
  if(!s||typeof s!=='object') return d;
  for(const k in d){ if(s[k]===undefined) continue;
    if(NESTED.includes(k)&&s[k]&&typeof s[k]==='object'&&!Array.isArray(s[k])) d[k]=Object.assign(d[k],s[k]); else d[k]=s[k]; }
  return d; }

// ---------- Classic ----------
// Records for each game and opponent. An abandoned match counts as a loss.
const vsKey=(game,opp)=>game+'-'+opp;
const vsOf=(S,game,opp)=>S.rec.vs[vsKey(game,opp)]||{p:0,w:0,cur:0,best:0};
function matchRecord(S,game,opp,won){ const r=vsOf(S,game,opp); r.p++; if(won){ r.w++; r.cur++; r.best=Math.max(r.best,r.cur); } else r.cur=0; S.rec.vs[vsKey(game,opp)]=r; return r; }
// XP for each rack won against the computer, at most 3 racks a match, half with a hint
const rackXP=(opp,racksWon,hinted)=>racksWon>3?0:Math.round(WINXP[opp]*(hinted?.5:1));
const bestOpp=S=>{ let b=-1; for(const k in S.rec.vs) if(S.rec.vs[k].w) b=Math.max(b,+k.split('-')[1]); return b; };

// ---------- cosmetics ----------
// Looks only: every table plays the same, and large numbers are a setting, never locked.
const COS={
 cloth:[{id:'green',name:'Green'},{id:'blue',name:'Blue',lvl:2},{id:'burgundy',name:'Burgundy',lvl:4},{id:'charcoal',name:'Charcoal',lvl:7},{id:'camel',name:'Camel',stars:30}],
 frame:[{id:'walnut',name:'Walnut'},{id:'black',name:'Black',lvl:3},{id:'oak',name:'White Oak',lvl:6},{id:'chrome',name:'Chrome',stars:75},{id:'neon',name:'Neon',lvl:10}],
 cue:[{id:'maple',name:'Maple'},{id:'ebony',name:'Ebony',lvl:2},{id:'inlaid',name:'Inlaid',lvl:5},{id:'carbon',name:'Carbon',lvl:8},{id:'pixel',name:'Pixel',req:'two1'}],
 ball:[{id:'standard',name:'Standard'},{id:'vintage',name:'Vintage',lvl:5},{id:'pastel',name:'Pastel',lvl:9},{id:'pixel',name:'Pixel',req:'bnr'}],
 room:[{id:'pub',name:'Pub'},{id:'club',name:'Club',lvl:3},{id:'basement',name:'Basement',lvl:6},{id:'arena',name:'Arena',stars:135}],
 win:[{id:'none',name:'None'},{id:'confetti',name:'Confetti',lvl:4},{id:'lights',name:'Lights',lvl:8}],
 track:[{id:'corner',name:'Corner Pocket'},{id:'chalk',name:'Blue Chalk',lvl:7},{id:'daylight',name:'Daylight',req:'d7'}]};
const COS_KINDS=[['cloth','Cloth'],['frame','Table'],['cue','Cue'],['ball','Balls'],['room','Room'],['win','Win effect'],['track','Music']];
const owned=(S,it)=>(!it.lvl||levelOf(S.xp)>=it.lvl)&&(!it.req||!!S.ach[it.req])&&(!it.stars||totalStars(S)>=it.stars);
const findCos=(kind,id)=>COS[kind].find(c=>c.id===id)||COS[kind][0];
function rewardsAt(level){ const o=[]; for(const [k,n] of COS_KINDS) for(const it of COS[k]) if(it.lvl===level) o.push(`${it.name} (${n.toLowerCase()})`); return o; }
const STARTER='Green cloth, Walnut table, Maple cue, Pub, Corner Pocket music';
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
// Stars build up across attempts. Matches: win, no fouls, no hints. Everything else: complete it, within the shot target, no hints.
const CAMPS=[{id:'back',name:'The Back Room',xp:6,bonus:75},{id:'club',name:'The Club',xp:10,bonus:150},{id:'arena',name:'The Arena',xp:15,bonus:225}];
const campOf=(S,id)=>S.camp[id]||{c:0,s:[0,0,0],best:0,tries:0};
const campStars=(S,id)=>campOf(S,id).s.reduce((a,b)=>a+b,0);
const totalStars=S=>typeof LEVELS==='undefined'?0:LEVELS.reduce((a,L)=>a+campStars(S,L.id),0);
const campCleared=(S,id)=>!!campOf(S,id).c;
const campDone=(S,c)=>campCleared(S,LEVELS.find(L=>L.camp===c&&L.n===15).id);
const campOpen=(S,c)=>c===0||campDone(S,c-1);
const unlocked=(S,Lv)=>campOpen(S,Lv.camp)&&(Lv.n===1||campCleared(S,LEVELS.find(L=>L.camp===Lv.camp&&L.n===Lv.n-1).id));
const levelById=id=>LEVELS.find(L=>L.id===id);
const starsFor=(won,second,hinted)=>[won?1:0,won&&second?1:0,won&&!hinted?1:0];
function campaignResult(S,Lv,won,earned,shots){ const c=campOf(S,Lv.id), C=CAMPS[Lv.camp], wasDone=campDone(S,Lv.camp), fresh=[]; let xp=0;
  c.tries=(c.tries||0)+1; if(won){ c.c=1; if(shots&&(!c.best||shots<c.best)) c.best=shots; }
  earned.forEach((e,i)=>{ if(e&&!c.s[i]){ c.s[i]=1; fresh.push(i); xp+=C.xp; } });
  S.camp[Lv.id]=c; const finished=!wasDone&&campDone(S,Lv.camp); if(finished) xp+=C.bonus;
  return {earned,fresh,stars:campStars(S,Lv.id),xp,finished}; }

// ---------- Daily ----------
function dailyFor(S,date){ if(S.daily.date!==date) S.daily={date,scored:false,cleared:false,stars:0,shots:0,assisted:false,run:null,practice:null}; return S.daily; }
// The one scored attempt. st: the three stars it earned. Ending it early counts as the attempt too.
function dailyResult(S,date,won,shots,st,hinted,today){ const d=dailyFor(S,date); if(d.scored) return null; const stars=st.reduce((a,b)=>a+b,0);
  Object.assign(d,{scored:true,cleared:won,stars,shots,assisted:hinted,run:null});
  S.dhist[date]={won,stars,shots,assisted:hinted}; const keys=Object.keys(S.dhist).sort(); while(keys.length>7) delete S.dhist[keys.shift()];
  let xp=0;
  if(won){ S.dclears=(S.dclears||0)+1; xp=20*(date===today?2:1); if(stars===3) S.d3=(S.d3||0)+1;
    const n=dayNum(date), last=S.dstreak.last?dayNum(S.dstreak.last):-99;
    if(n!==last){ S.dstreak.cur=n===last+1?S.dstreak.cur+1:1; S.dstreak.last=date; S.dstreak.best=Math.max(S.dstreak.best,S.dstreak.cur); }
    if(stars===3) S.dweek[weekdayOf(date)]=1; }
  return {stars:st,xp,won}; }
function streakNow(S,today){ const last=S.dstreak.last?dayNum(S.dstreak.last):-99; if(dayNum(today)-last>1) S.dstreak.cur=0; return S.dstreak.cur; }
const WD=['Sun','Mon','Tue','Wed','Thu','Fri','Sat'], MON=['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
const fmtNum=n=>String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g,',');
function shareLine(date,stars,shots,won,hinted){ const [,m,dd]=date.split('-').map(Number), wd=weekdayOf(date), n=DAILY_BALLS[wd];
  return `Pool Daily · ${WD[wd]} ${dd} ${MON[m-1]} · ${won?(n?`${n} balls in ${shots} shots`:`trick shot in ${shots} ${shots===1?'try':'tries'}`):'not cleared'} · ${'★'.repeat(stars)}${'☆'.repeat(3-stars)}${hinted?' · assisted':''}`; }

// ---------- achievements ----------
const ACH=[
 {id:'bank',g:'Shots',name:'Off the Rail',desc:'Pot a ball off a cushion'},{id:'combo',g:'Shots',name:'Combination',desc:'Pot a ball by hitting another into it'},
 {id:'drawb',g:'Shots',name:'Draw Back',desc:'Pot a ball and bring the cue ball back a table\'s width'},{id:'long',g:'Shots',name:'Long Shot',desc:'Pot a ball at the far end of the table'},{id:'two1',g:'Shots',name:'Two for One',desc:'Pot two balls with one shot',reward:'Pixel cue'},
 {id:'bnr',g:'Play',name:'Break and Run',desc:'Break and win the rack without your opponent getting a shot',reward:'Pixel balls'},{id:'golden',g:'Play',name:'Golden Break',desc:'Pot the 9 on the break in 9-Ball'},
 {id:'run5',g:'Play',name:'Five in a Row',desc:'Pot 5 balls in one visit',n:5},{id:'run8',g:'Play',name:'On a Roll',desc:'Pot 8 balls in one visit',n:8},
 {id:'spotless',g:'Play',name:'Spotless',desc:'Win a match of 3 or more racks with no fouls'},{id:'comeback',g:'Play',name:'Comeback',desc:'Win a rack of 8-Ball after being 5 or more balls behind'},{id:'safe3',g:'Play',name:'Safe Pair of Hands',desc:'Win three fouls with safe shots in one rack'},
 ...OPPS.map((n,i)=>({id:'opp'+i,g:'Opponents',name:['First Win','Casual Friday','Regular Winner','League of Your Own','Shark Bait','New Champion'][i],desc:'Beat '+n})),
 {id:'camp1',g:'Campaign',name:'Out of the Back Room',desc:'Finish The Back Room'},{id:'camp2',g:'Campaign',name:'Club Member',desc:'Finish The Club'},{id:'camp3',g:'Campaign',name:'Main Event',desc:'Finish The Arena'},
 {id:'perf1',g:'Campaign',name:'Back Room Legend',desc:'3 stars on every level of The Back Room'},{id:'perf2',g:'Campaign',name:'Honorary Member',desc:'3 stars on every level of The Club'},{id:'perf3',g:'Campaign',name:'Lights Down',desc:'3 stars on every level of The Arena'},
 {id:'d7',g:'Daily',name:'A Week at the Table',desc:'Clear 7 Dailies',n:7,reward:'Daylight music'},{id:'d30',g:'Daily',name:'House Regular',desc:'Clear 30 Dailies',n:30},{id:'d100',g:'Daily',name:'Own Cue',desc:'Clear 100 Dailies',n:100},
 {id:'dweek',g:'Daily',name:'Full Week',desc:'3 stars on every weekday\'s Daily (Monday–Sunday, any weeks)'},{id:'dperf',g:'Daily',name:'Perfect Table',desc:'Clear a Daily with one shot for each ball'},
 {id:'p100',g:'Lifetime',name:'Chalked Up',desc:'Pot 100 balls',n:100},{id:'p1000',g:'Lifetime',name:'Pocketful',desc:'Pot 1,000 balls',n:1000},{id:'p10000',g:'Lifetime',name:'Bottomless Pockets',desc:'Pot 10,000 balls',n:10000},
 {id:'r25',g:'Lifetime',name:'Rack Em Up',desc:'Win 25 racks',n:25},{id:'r100',g:'Lifetime',name:'Table Manners',desc:'Win 100 racks',n:100},{id:'two10',g:'2-Player',name:'House Party',desc:'Finish 10 games of 2-Player',n:10}];
// one shot by the person holding the phone. f: Tasks.facts, legal: no foul, visit: balls potted in this visit so far
function shotAch(S,f,legal,tb,visit){ const got=[], give=(id,ok)=>{ if(ok&&!S.ach[id]){ S.ach[id]=Date.now(); got.push(id); } }; S.tot.shots++;
  if(!legal) return got; const n=f.pots.length; S.tot.pots+=n; S.rec.run=Math.max(S.rec.run,visit);
  if(n){ give('bank',f.bank); give('combo',f.combo); give('long',f.long); give('drawb',f.back>=tb.W); give('two1',n>=2); }
  return got.concat(checkAch(S)); }
// flags: spotless, comeback, golden, bnr, safe3, opp (index beaten), dperf
function checkAch(S,flags={}){ const got=[], give=(id,ok)=>{ if(ok&&!S.ach[id]){ S.ach[id]=Date.now(); got.push(id); } };
  for(const k of ['spotless','comeback','golden','bnr','safe3','dperf']) give(k,flags[k]); if(flags.opp!=null) give('opp'+flags.opp,true);
  give('run5',S.rec.run>=5); give('run8',S.rec.run>=8);
  if(typeof LEVELS!=='undefined') CAMPS.forEach((c,i)=>{ give('camp'+(i+1),campDone(S,i)); give('perf'+(i+1),LEVELS.filter(L=>L.camp===i).every(L=>campStars(S,L.id)>=3)); });
  for(const n of [7,30,100]) give('d'+n,(S.dclears||0)>=n); give('dweek',S.dweek.every(Boolean));
  for(const n of [100,1000,10000]) give('p'+n,S.tot.pots>=n); for(const n of [25,100]) give('r'+n,S.tot.racks>=n); give('two10',S.tot.two>=10); return got; }
function achProgress(S,a){ if(a.id==='dweek') return [S.dweek.filter(Boolean).length,7]; const v=/^p\d/.test(a.id)?S.tot.pots:/^r\d/.test(a.id)?S.tot.racks:/^d\d/.test(a.id)?S.dclears||0:/^run/.test(a.id)?S.rec.run:a.id==='two10'?S.tot.two:null; return v==null?null:[Math.min(v,a.n),a.n]; }

// ---------- backup (Pool only) ----------
const b64e=str=>{ const u=new TextEncoder().encode(str); let b=''; for(let i=0;i<u.length;i++) b+=String.fromCharCode(u[i]); return btoa(b); };
const b64d=b=>new TextDecoder().decode(Uint8Array.from(atob(b),c=>c.charCodeAt(0)));
function backupPlain(S){ return 'POOL1.'+b64e(JSON.stringify(S)); }
function parseBackup(text){ const m=/POOL1\.([A-Za-z0-9+/=]+)/.exec(String(text||'')); if(!m) return null;
  try{ const o=JSON.parse(b64d(m[1])); if(!o||typeof o!=='object'||typeof o.xp!=='number') return null; return o; }catch(e){ return null; } }

// ---------- Arcade contract ----------
function readArcade(store){ try{ const a=JSON.parse(store.get(ARCADE_KEY)||'null'); if(!a||typeof a!=='object') return null; return a; }catch(e){ return null; } }
function applyShared(S,a){ if(!a) return S; const o=Object.assign({},S), set=a.set||{}; for(const k of SHARED) if(set[k]!==undefined) o[k]=set[k]; if(typeof a.name==='string'&&a.name) o.name=a.name; return o; }
function summary(S){ const l=levelOf(S.xp), nL=typeof LEVELS==='undefined'?45:LEVELS.length, b=bestOpp(S);
  return {v:1,game:GAME_ID,ver:VERSION,level:l,maxLevel:MAXL,xp:S.xp,xpLevel:l,xpNext:xpNext(S),
    ach:ACH.map(a=>[a.name,a.desc,!!S.ach[a.id]]),
    hi:[['Best opponent beaten',b<0?'—':OPPS[b]],['Campaign stars',`${totalStars(S)}/${nL*3}`],['Longest run',String(S.rec.run||0)]],
    last:Date.now()}; }
