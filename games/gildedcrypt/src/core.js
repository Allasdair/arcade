// ===================== Gilded Crypt core =====================
// Save, XP and levels, stars, records, the Daily, achievements, cosmetics, backup and the Arcade contract. No DOM: storage is
// passed in as {get(key), set(key,value)} so Node tests can run it.
const VERSION='0.1.0', GAME_ID='gildedcrypt', KEY='gildedcrypt.v1', SUMKEY='arcade.summary.gildedcrypt', ARCADE_KEY='arcade.v1';
const MAXL=10, LVXP=[0,50,150,300,525,825,1225,1725,2375,3175]; // Sweep's first 10 steps: 50,100,150,225,300,400,500,650,800
const levelOf=xp=>{ let l=1; while(l<MAXL&&xp>=LVXP[l]) l++; return l; };
const xpNext=S=>{ const l=levelOf(S.xp); return l>=MAXL?null:LVXP[l]; };
const SHARED=['appearance','motion','sfx','music','haptics','fullscreen','cb','lefty','lang'];
const defDaily=date=>({date:date||'',scored:false,cleared:false,stars:0,sv:[0,0,0],score:0,time:0,run:null,practice:null});
function defSave(reduced){ return {v:1,xp:0,ach:{},camp:{},campTab:0,
  setup:{dgn:'m',diff:'normal',len:'one',mods:defMods()},
  rec:{by:{},delve:{floor:0,score:0,floorMod:0,scoreMod:0},wins:0,runs:0},
  daily:defDaily(),dhist:{},dstreak:{cur:0,best:0,last:''},dweek:[0,0,0,0,0,0,0],dclears:0,
  ctl:{layout:'swipe',size:'normal'},
  look:{hero:'adventurer',sex:'f',pack:'skeletons',theme:'stone',gold:'coins',fx:'none',track:'tiptoe',sound:'soft'},
  prefs:{prints:true,glow:true,contrast:false},
  sfx:true,music:true,haptics:true,motion:!reduced,appearance:'system',fullscreen:false,cb:false,lefty:false,lang:'auto',name:'',
  stats:{games:0,floors:0,coins:0,gems:0,time:0,caught:0,crowns:0},run:null,seenVer:'',bk:{last:0},howto:false,picked:false}; }
// Old saves missing new fields are filled in from defSave() (one level deep for nested groups)
const NESTED=['setup','rec','daily','dstreak','ctl','look','prefs','stats','bk'];
function loadSave(raw,reduced){ const d=defSave(reduced); let s=null; try{ s=raw?JSON.parse(raw):null; }catch(e){ s=null; } if(!s||typeof s!=='object') return d;
  for(const k in d){ if(s[k]===undefined) continue; if(NESTED.includes(k)&&s[k]&&typeof s[k]==='object'&&!Array.isArray(s[k])) d[k]=Object.assign(d[k],s[k]); else d[k]=s[k]; }
  d.setup.mods=Object.assign(defMods(),d.setup.mods||{}); if(!DIFFS[d.setup.diff]) d.setup.diff='normal'; if(!DGN_IDS.includes(d.setup.dgn)) d.setup.dgn='m';
  d.rec.delve=Object.assign({floor:0,score:0,floorMod:0,scoreMod:0},d.rec.delve||{}); if(!Array.isArray(d.dweek)||d.dweek.length!==7) d.dweek=[0,0,0,0,0,0,0]; if(d.run&&d.run.mode==='campaign'&&!LEVEL_BY[d.run.lid]) d.run=null; return d; }

// ---------- cosmetics ----------
const COS={
 hero:[{id:'adventurer',name:'Adventurer'},{id:'rogue',name:'Rogue',lvl:2},{id:'knight',name:'Knight',lvl:4},{id:'ranger',name:'Ranger',lvl:6},{id:'wizard',name:'Wizard',lvl:8},{id:'viking',name:'Viking',req:'c_crypt'},{id:'miner',name:'Miner',req:'c_mines'},{id:'royal',name:'Royal',stars:135}],
 pack:[{id:'skeletons',name:'Skeletons'},{id:'goblins',name:'Goblins',lvl:3},{id:'mummies',name:'Mummies',lvl:5},{id:'ghosts',name:'Ghosts',lvl:7},{id:'slimes',name:'Slimes',lvl:9},{id:'gargoyles',name:'Gargoyles',stars:75},{id:'minotaurs',name:'Minotaurs',req:'c_labyrinth'}],
 theme:[{id:'stone',name:'Old Stone'},{id:'moss',name:'Mossy Ruins',lvl:2},{id:'ice',name:'Ice Cavern',lvl:5},{id:'lava',name:'Lava Forge',lvl:8},{id:'sand',name:'Sandstone Tomb',stars:30},{id:'map',name:'Parchment Map',lvl:10}],
 gold:[{id:'coins',name:'Gold Coins'},{id:'gems',name:'Gems',lvl:3},{id:'goblets',name:'Goblets',lvl:6},{id:'pearls',name:'Pearls',lvl:9}],
 fx:[{id:'none',name:'None'},{id:'shower',name:'Coin Shower',lvl:4},{id:'fireworks',name:'Fireworks',lvl:7},{id:'torches',name:'Torches',req:'d7'}],
 track:[{id:'tiptoe',name:'Tiptoe'},{id:'deep',name:'Deep Halls',lvl:10},{id:'daylight',name:'Daylight'}],
 sound:[{id:'soft',name:'Soft'},{id:'chip',name:'Chiptune',lvl:4}]};
const COS_KINDS=[['hero','Hero'],['pack','Monsters'],['theme','Dungeon'],['gold','Treasure'],['fx','Win effect'],['track','Music'],['sound','Sound pack']];
let DEMO_ALL=false; // only the preview page can turn this on: every look and level open, for reviewing
const owned=(S,it)=>DEMO_ALL||(!it.lvl||levelOf(S.xp)>=it.lvl)&&(!it.req||!!S.ach[it.req])&&(!it.stars||totalStars(S)>=it.stars);
const findCos=(kind,id)=>COS[kind].find(c=>c.id===id)||COS[kind][0];
const rewardsAt=l=>COS_KINDS.flatMap(([k])=>COS[k].filter(it=>it.lvl===l).map(it=>it.name));
const starUnlocks=()=>COS_KINDS.flatMap(([k])=>COS[k].filter(it=>it.stars)).sort((a,b)=>a.stars-b.stars);
const STARTER='Adventurer · Skeletons · Old Stone · Gold Coins · Tiptoe · Daylight';
function addXP(S,n){ const before=levelOf(S.xp); S.xp+=Math.max(0,Math.round(n)); const after=levelOf(S.xp), rewards=[]; for(let l=before+1;l<=after;l++) rewards.push(...rewardsAt(l)); return {xp:Math.round(n),before,after,rewards}; }

// ---------- Classic ----------
const DGN_IDS=['s','m','l',...SHAPES];
const DGN_NAMES=Object.assign({},SIZE_NAMES,SHAPE_NAMES);
function classicCfg(setup,seed){ const sh=SHAPES.includes(setup.dgn); return makeCfg(setup.diff,setup.mods,{seed,size:sh?'l':setup.dgn,shape:sh?setup.dgn:'',delve:setup.len==='delve'?1:0}); }
const delveXP=floors=>Math.min(60,8*floors);
const winStars=(st,par)=>{ const won=st.phase==='done'; return [won?1:0,won&&!st.stats.caught?1:0,won&&(st.cfg.silent?st.moves<=st.cfg.silent.par:timeOf(st)<=par)?1:0]; };
function recordClassic(S,setup,st){ const r=S.rec, plain=isPlain(st.cfg.mods), out=[], score=scoreOf(st), won=st.phase==='done'; r.runs++;
  if(st.cfg.delve){ const f=st.stats.floors, D=r.delve, a=plain?'floor':'floorMod', b=plain?'score':'scoreMod'; if(f>D[a]){ D[a]=f; out.push('Depth'); } if(score>D[b]){ D[b]=score; out.push('Best score'); } return out; }
  if(!won) return out; r.wins++; const k=setup.dgn+'|'+st.cfg.diff+(plain?'':'|m'), b=r.by[k]||(r.by[k]={score:0,time:0,n:0}); b.n++; if(score>b.score){ if(b.score) out.push('Best score'); b.score=score; } const t=timeOf(st); if(!b.time||t<b.time){ if(b.time) out.push('Best time'); b.time=t; } return out; }

// ---------- campaign: stars build up across attempts ----------
const campOf=(S,id)=>S.camp[id]||{s:[0,0,0],best:0,bt:0,tries:0};
const campStars=(S,id)=>campOf(S,id).s.reduce((a,b)=>a+b,0);
const totalStars=S=>LEVELS.reduce((a,L)=>a+campStars(S,L.id),0);
const campDone=(S,ci)=>!!campOf(S,lastLevelId(ci)).s[0];
const campOpen=(S,ci)=>DEMO_ALL||ci===0||campDone(S,ci-1);
const unlocked=(S,L)=>campOpen(S,L.ci)&&(DEMO_ALL||L.n===1||!!campOf(S,CAMPS[L.ci].id+(L.n-1)).s[0]);
function campaignResult(S,L,st){ const earned=winStars(st,L.par), c=campOf(S,L.id), fresh=[], was=campDone(S,L.ci); let xp=0; c.tries++; earned.forEach((e,i)=>{ if(e&&!c.s[i]){ c.s[i]=1; fresh.push(i); xp+=STAR_XP[L.ci]; } });
  if(earned[0]){ c.best=Math.max(c.best,scoreOf(st)); const t=st.cfg.silent?st.moves:timeOf(st); c.bt=c.bt?Math.min(c.bt,t):t; } S.camp[L.id]=c; const finished=!was&&campDone(S,L.ci); if(finished) xp+=CAMP_XP[L.ci]; return {earned,fresh,xp,finished}; }
function nextLevel(S){ for(const L of LEVELS) if(unlocked(S,L)&&!campOf(S,L.id).s[0]) return L; return null; }

// ---------- the Daily: one scored attempt, saved and resumable; then unlimited practice ----------
function dailyFor(S,date){ if(S.daily.date!==date) S.daily=defDaily(date); return S.daily; }
function dailyResult(S,date,st,par,today){ const d=dailyFor(S,date); if(d.scored) return null; const sv=winStars(st,par), stars=sv[0]+sv[1]+sv[2], ok=!!sv[0]; Object.assign(d,{scored:true,cleared:ok,stars,sv,score:scoreOf(st),time:timeOf(st),run:null});
  S.dhist[date]={ok,stars,score:d.score,time:d.time}; const keys=Object.keys(S.dhist).sort(); while(keys.length>7) delete S.dhist[keys.shift()]; let xp=0;
  if(ok){ S.dclears++; xp=DAILY_XP*(date===today?2:1); if(stars===3) S.dweek[weekdayOf(date)]=1; const n=dayNum(date), last=S.dstreak.last?dayNum(S.dstreak.last):-99; if(n>last){ S.dstreak.cur=n===last+1?S.dstreak.cur+1:1; S.dstreak.last=date; S.dstreak.best=Math.max(S.dstreak.best,S.dstreak.cur); } }
  return {earned:sv,xp}; }
function streakNow(S,today){ const last=S.dstreak.last?dayNum(S.dstreak.last):-99; if(dayNum(today)-last>1) S.dstreak.cur=0; return S.dstreak.cur; }
const fmtNum=n=>String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g,',');
function shareLine(date,d){ const [,mo,dy]=date.split('-').map(Number); return `Gilded Crypt Daily · ${WD[weekdayOf(date)]} ${dy} ${MON[mo-1]} · ${dailyParts(date)[0]} · ${d.cleared?fmtTime(d.time):'not cleared'} · ${fmtNum(d.score)} · ${'★'.repeat(d.stars)}${'☆'.repeat(3-d.stars)}`; }

// ---------- achievements ----------
const ACH=[...DIFF_IDS.map((d,i)=>({id:'w_'+d,g:'Difficulty',name:['First Haul','Deep Pockets','Nerves of Stone','Crypt Master'][i],desc:`Clear a floor in Classic on ${DIFFS[d].name}`})),
 ...DIFF_IDS.map((d,i)=>({id:'n_'+d,g:'Difficulty',name:['Light Feet','Slippery','Untouched','Never There'][i],desc:`Clear a floor in Classic on ${DIFFS[d].name} without being caught`})),
 {id:'bare',g:'Skill',name:'Bare Hands',desc:'Clear a floor without using a relic'},{id:'gemset',g:'Skill',name:'Gem Collector',desc:'Take every monster\'s gem on one relic'},
 {id:'cold',g:'Skill',name:'Cold Trail',desc:'Shake off a Tracker 5 times on one floor'},{id:'trap',g:'Skill',name:'Trapdoor',desc:'Escape through a passage with a monster within 2 cells'},
 {id:'lie',g:'Skill',name:'Let Them Lie',desc:'Clear a floor without waking its Sleeper'},{id:'unseen',g:'Skill',name:'Unseen',desc:'Clear a floor with the Jailer and never hear the bell'},
 {id:'g1',g:'Totals',name:'Purse',desc:'Collect 1,000 coins',n:1000},{id:'g2',g:'Totals',name:'Treasury',desc:'Collect 10,000 coins',n:10000},
 {id:'f1',g:'Totals',name:'Tomb Visitor',desc:'Clear 10 floors',n:10},{id:'f2',g:'Totals',name:'Tomb Regular',desc:'Clear 50 floors',n:50},{id:'f3',g:'Totals',name:'Tomb Legend',desc:'Clear 200 floors',n:200},
 {id:'dl5',g:'Delve',name:'Going Down',desc:'Clear 5 floors in one Delve',n:5},{id:'dl12',g:'Delve',name:'The Deep',desc:'Clear 12 floors in one Delve',n:12},
 ...CAMPS.map((c,i)=>({id:'c_'+c.id,g:'Campaign',name:['Out of the Crypt','Out of the Mines','Out of the Labyrinth'][i],desc:`Finish ${c.name}`,reward:['Viking','Miner','Minotaurs'][i]})),
 ...CAMPS.map((c,i)=>({id:'a_'+c.id,g:'Campaign',name:['Crypt Cleaned Out','Mines Cleaned Out','Labyrinth Cleaned Out'][i],desc:`3 stars on every ${c.name} level`})),
 {id:'d7',g:'Daily',name:'Week of Gold',desc:'Clear 7 Dailies',n:7,reward:'Torches'},{id:'d30',g:'Daily',name:'Month of Gold',desc:'Clear 30 Dailies',n:30},{id:'ds7',g:'Daily',name:'Seven Nights',desc:'Clear the Daily 7 days in a row',n:7}];
const achProgress=(S,a)=>({g1:S.stats.coins,g2:S.stats.coins,f1:S.stats.floors,f2:S.stats.floors,f3:S.stats.floors,dl5:Math.max(S.rec.delve.floor,S.rec.delve.floorMod),dl12:Math.max(S.rec.delve.floor,S.rec.delve.floorMod),d7:S.dclears,d30:S.dclears,ds7:S.dstreak.best})[a.id];
function checkAch(S,mode,st){ const got=[], give=id=>{ if(!S.ach[id]){ S.ach[id]=Date.now(); got.push(id); } }, s=st.stats, sil=!!st.cfg.silent;
  if(mode==='classic'&&s.floors){ give('w_'+st.cfg.diff); if(s.clean) give('n_'+st.cfg.diff); }
  if(!sil){ if(s.bare) give('bare'); if(s.allGems) give('gemset'); if(s.cold>=5) give('cold'); if(s.trapdoor) give('trap'); if(s.letlie) give('lie'); if(s.unseen) give('unseen'); }
  for(const a of ACH) if(a.n&&achProgress(S,a)>=a.n) give(a.id);
  CAMPS.forEach((c,ci)=>{ if(campDone(S,ci)) give('c_'+c.id); if(LEVELS.filter(L=>L.ci===ci).every(L=>campStars(S,L.id)===3)) give('a_'+c.id); }); return got; }
function addStats(S,st){ const t=S.stats, s=st.stats; t.games++; t.floors+=s.floors; t.coins+=s.coins; t.gems+=s.gems; t.time+=timeOf(st); t.caught+=s.caught; t.crowns+=s.crowns; }

// The end of a run: records, stars, XP and achievements in one place. Practice changes nothing.
function finishRun(S,o,st,today){ const res={mode:o.mode,won:st.phase==='done',score:scoreOf(st),time:timeOf(st),stars:null,fresh:[],recs:[],xp:null,ach:[],finished:false}; let xp=0;
  if(o.mode==='practice'){ res.stars=winStars(st,parFor(st.cfg)); return res; }
  addStats(S,st);
  if(o.mode==='classic'){ res.recs=recordClassic(S,o.setup,st); if(st.cfg.delve) xp=delveXP(st.stats.floors); else { res.stars=winStars(st,parFor(st.cfg)); if(res.won) xp=DIFFS[st.cfg.diff].xp; } }
  else if(o.mode==='campaign'){ const r=campaignResult(S,LEVEL_BY[o.lid],st); res.stars=r.earned; res.fresh=r.fresh; res.finished=r.finished; xp=r.xp; }
  else { const r=dailyResult(S,o.date,st,parFor(st.cfg),today); if(r){ res.stars=r.earned; xp=r.xp; } }
  if(xp) res.xp=addXP(S,xp); res.ach=checkAch(S,o.mode,st); return res; }

// ---------- backup (this game only) ----------
const b64e=str=>{ const u=new TextEncoder().encode(str); let b=''; for(let i=0;i<u.length;i++) b+=String.fromCharCode(u[i]); return btoa(b); };
const b64d=b=>new TextDecoder().decode(Uint8Array.from(atob(b),c=>c.charCodeAt(0)));
const backupObj=S=>Object.assign({},S,{run:null});
const backupPlain=S=>'GILDEDCRYPT1.'+b64e(JSON.stringify(backupObj(S)));
const okBackup=o=>o&&typeof o==='object'&&typeof o.xp==='number'?o:null;
function parseBackup(text){ const m=/GILDEDCRYPT1\.([A-Za-z0-9+/=]+)/.exec(String(text||'')); if(!m) return null; try{ return okBackup(JSON.parse(b64d(m[1]))); }catch(e){ return null; } }

// ---------- Arcade contract ----------
// Shared settings live in arcade.v1 (read only, never written). They're applied in memory only.
function readArcade(store){ try{ const a=JSON.parse(store.get(ARCADE_KEY)||'null'); return a&&typeof a==='object'?a:null; }catch(e){ return null; } }
function applyShared(S,a){ if(!a) return S; const o=Object.assign({},S), set=a.set||{}; for(const k of SHARED) if(set[k]!==undefined) o[k]=set[k]; if(typeof a.name==='string') o.name=a.name; return o; }
function summary(S){ const l=levelOf(S.xp), dl=Math.max(S.rec.delve.floor,S.rec.delve.floorMod); return {v:1,game:GAME_ID,ver:VERSION,level:l,maxLevel:MAXL,xp:S.xp,xpLevel:l,xpNext:xpNext(S),ach:ACH.map(a=>[a.name,a.desc,!!S.ach[a.id]]),
  hi:[['Floors cleared',fmtNum(S.stats.floors)],['Campaign stars',`${totalStars(S)}/${LEVELS.length*3}`],['Deepest Delve',dl?`${dl} floors`:'—']],last:Date.now()}; }
