// ===================== Levels: the 45 campaign walls, target times, Classic and the Daily =====================
const fmtTime=s=>{ s=Math.max(0,Math.floor(s)); return Math.floor(s/60)+':'+String(s%60).padStart(2,'0'); };
const fmtNum=n=>String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g,',');
const CAMPAIGNS=[{id:'village',code:'v',name:'The Village',diff:'easy',sub:'Garden walls, cottages and a mill'},{id:'abbey',code:'a',name:'The Abbey',diff:'normal',sub:'Arches, cloisters and a rose window'},{id:'citadel',code:'c',name:'The Citadel',diff:'hard',sub:'Towers, bastions and the Keep'}];
const STAR_XP=[6,10,15], CAMP_XP=[75,150,225];
// g: the wall (6-letter rows are mirrored). chain: [a,b] = keystone a holds up keystone b (numbered in reading order).
// sway: the wall drifts sideways by that much. tw: a twist. tip: one line shown before the level.
const RAW={v:[
 {n:'Garden Wall',tip:'Break every brick. Where the ball lands on the paddle decides where it goes.',g:['..CCCC','.CCCCC','..CCCC']},
 {n:'The Well',tip:'Stone takes two hits. Strike (B) as the ball lands to send it through a brick.',g:['..CCCC','.CSSCC','.CS...','.CS..C','.CCCCC']},
 {n:'First Arch',tip:'The gold wedge is a keystone. Break it, and the arch it holds comes down.',reach:7,g:['..cccc','.ccccc','.ccccc','.cccc^','.ccc..','.ccc..','.ccc..']},
 {n:'Harvest Heart',tip:'Find the keystone in the middle.',g:['.ccc..','.ccccc','.ccccc','.cccc^','..cccc','...ccc','....cc','.....c']},
 {n:'Glasshouse',tip:'Glass breaks and the ball carries straight on.',g:['...GGG','..GGGG','.gcccc','.ggggg','.ggcc^','.g.g.g','.g.g.g']},
 {n:'Twin Cottages',tip:'Two structures, two keystones.',g:['..c...','.ccc..','ccccc.','sc*cs.','sc.cs.','sc.cs.']},
 {n:'The Old Barn',tip:'No Strike here. Take your time.',tw:'nostrike',g:['....cc','..cccc','.ccccc','.sssss','.scc.^','.scc..','.sss..']},
 {n:'Diamond Quilt',tip:'Glass and Clay, held in the centre.',g:['.....c','....cg','...cgg','..cgc^','...cgg','....cg','.....c','C.....','CC....']},
 {n:'Powder Mill',tip:'Powder explodes and damages the bricks around it.',g:['.ccccc','.cpccp','.ccccc','.cc.c^','.cpc..','.ccc.P','......']},
 {n:'Falling Fences',tip:'One keystone holds up the next. Find the one that starts it all.',tw:'demo',chain:[[2,0],[2,1]],g:['.ccccc','.cc*cc','.ccccc','......','..ssss','..sss^','..s...']},
 {n:'The Hay Cart',tip:'The whole wall is moving.',sway:56,g:['..cccc','..cggc','..cccc','..ccc^','..s..s']},
 {n:'Village Bell',tip:'Go for the crown of the bell.',g:['.....c','...ccc','..cccc','..cgg^','..cggg','..cccc','.sssss','.....C']},
 {n:'Market Hall',tip:'The biggest wall in the Village. The keystones are your friends.',g:['.ccccc','.cscsc','.ccccc','.cscsc','.c*ccc','.ccc.c','.cpc.c','.ccc.c']},
 {n:'The Bridge',tip:'One ball. Take care of it.',tw:'oneball',g:['...ccc','.ccccc','.ccccc','.cccc^','.cc..c','.c...c']},
 {n:'The Gatehouse',tip:'Hit the core while the gate is open, or bring the towers down.',boss:'gatehouse'}],
a:[
 {n:'Cloister Walk',tip:'Granite takes three hits.',g:['cccccc','snsnsn','cccccc','c.*c.c','c..c.c','c..c.c']},
 {n:'The Refectory',tip:'Long walls fall from the middle.',g:['.ccccc','.sssss','.cgggg','.ssss^','.cgggg','.sssss']},
 {n:'Great Arch',tip:'Everything here hangs on one stone.',reach:7,g:['..nccc','.ncccc','nccccc','ncccgg','nccss^','ncc...','ncc...','ncc...']},
 {n:'The Ring',tip:'Get a ball inside and let it work.',g:['..cccc','.csssc','ccc...','cs....','cs....','cc*...','.csssc','..cccc']},
 {n:'Iron Grille',tip:'Iron can\'t be broken, and doesn\'t need to be.',g:['cccccc','cssscc','ccccc^','.i..i.','c.cc.c','c.cc.c']},
 {n:'Two Chapels',tip:'Two keystones, tucked behind Iron.',g:['..c...','.ccc..','ccccc.','sc*cs.','cc.cc.','cc.cc.','i...i.']},
 {n:'Sinking Crypt',tip:'The wall drops a row every 30 seconds.',tw:'sink',g:['cccccc','cscscs','cccc.c','cscs.^','cccc..']},
 {n:'The Moon Window',tip:'Glass outside, Stone within.',g:['..gggg','.gssss','.gscc.','.gs*..','.gscc.','.gssss','..gggg']},
 {n:'Cellar Rails',tip:'Rail bricks slide along their row.',g:['cccccc','cscsc^','cccccc','......','.r..r.','......','R..R..']},
 {n:'The Domino Aisle',tip:'Three keystones in a chain. The right one brings down nearly all of it.',tw:'demo',chain:[[4,3],[3,2],[2,1],[1,0]],g:['cccccc','ccccc^','cccccc','......','ssss..','s*ss..','ssss..','......','..cccc','..ccc^']},
 {n:'Bell Ropes',tip:'Rails under a drifting wall.',sway:10,g:['.ccccc','.cpccp','.cccc^','.csssc','......','.r..r.','......','.R..R.']},
 {n:'Illuminated Cross',tip:'A keystone at the heart of the cross.',g:['...gcc','...gss','.ggccc','.gccc^','.ggccc','...gss','...gcc','...gcc']},
 {n:'The Scriptorium',tip:'Dense, but well supplied with Powder.',g:['cccccc','nscpsc','cccccc','cs*csc','cccccc','nscpsc','cccccc','c.cc.c']},
 {n:'Narrow Stair',tip:'A narrower paddle.',tw:'narrow',g:['cc....','ccs...','cccs..','cc*cs.','ccccss','c.cc.c']},
 {n:'The Rose Window',tip:'Break through the turning ring to the core. Dodge the falling shards.',boss:'rose'}],
c:[
 {n:'Outer Ward',tip:'Everything at once, and faster.',g:['nccccn','csssss','ccccc^','c.nn.c','c.pp.c','c....c']},
 {n:'Arrow Slits',tip:'Iron leaves only narrow ways in.',g:['cccccc','csiscs','cs.scs','c*.scc','csiscs','cccccc']},
 {n:'The Barbican',tip:'One keystone, deep inside.',reach:7,g:['n.nn.n','nccccc','ncccss','ncc.s^','ncc...','nci...','ncc...','ncc...']},
 {n:'Templar Cross',tip:'Granite arms around a gold heart.',g:['....nn','....cc','nccccc','ncccc^','nccccc','....cc','....cc','....nn']},
 {n:'Fresh Mortar',tip:'Mortar rebuilds a broken neighbour if you leave it alone.',g:['cccccc','cmcccc','cccsss','cc*ccm','cccccc','c..c..']},
 {n:'Twin Bastions',tip:'Bring down both towers.',g:['c.c.c.','ccccc.','nsssn.','nc*cn.','ncmcn.','nc.cn.','nc.cn.']},
 {n:'Night Watch',tip:'Only the space around each ball is lit.',tw:'fog',g:['.ccccc','.csssc','.cccc^','.csssc','.c...c']},
 {n:'The Crown',tip:'Five points, two keystones.',g:['c..c.c','cs.csc','cccccc','n*nccn','cpccpc','ssssss']},
 {n:'Siege Engines',tip:'Rails, Mortar and Iron together.',g:['cccccc','csmscc','ccccc^','..i...','......','.r..r.']},
 {n:'The Undermine',tip:'Five keystones. Undermine the lowest and watch.',tw:'demo',chain:[[6,5],[6,4],[4,2],[5,3],[2,0],[3,1]],g:['nccccc','nc*ccc','......','csssc.','cs*sc.','......','..cccc','..c*cc','......','....nn','....n^']},
 {n:'Drawbridge',tip:'It never stops moving.',sway:10,g:['.csscc','.cmccc','.cccc^','.i..i.','......','.rr...','......','.R..R.']},
 {n:'Hourglass',tip:'Work through the waist.',g:['.nnnnn','..cccc','...ccc','....p^','...ccc','..cccc','.sssss']},
 {n:'The Armoury',tip:'The densest wall in the game.',g:['nccccn','cscscs','cpccpc','c*cccc','cscmsc','nccccn','cscscs','c.cc.c']},
 {n:'Last Light',tip:'One ball, and it\'s fast.',tw:'fastone',g:['..cccc','.ccssc','.cccc^','.ccssc','..c..c']},
 {n:'The Keep',tip:'Three walls, each with its own keystone. Then the Keep comes for you.',boss:'keep'}]};
const TWISTS={nostrike:'No Strike',oneball:'One ball',sink:'Sinking wall',narrow:'Narrow paddle',fog:'Fog',fastone:'One ball, fast',demo:'Demolition puzzle'};
const LEVELS=[], LEVEL_BY={}; CAMPAIGNS.forEach((C,ci)=>RAW[C.code].forEach((L,i)=>{ const o={id:C.code+(i+1),ci,n:i+1,name:L.n,tip:L.tip,tw:L.tw||'',boss:L.boss||'',chain:L.chain||null,sway:L.sway||0,reach:L.reach||(L.tw==='demo'?99:0),grid:L.boss?bossGrid(L.boss):fullGrid(L.g)}; LEVELS.push(o); LEVEL_BY[o.id]=o; }));
// Twist levels (not the demolition puzzles) give the third star for clearing them without a power-up instead of for time.
const noPupStar=L=>!!L.tw&&L.tw!=='demo';
// Target times in seconds: the person bot's median winning time plus 10%, rounded up to 5 s (node tools/par.js writes them).
const PARS={v1:125,v2:180,v3:40,v4:130,v5:60,v6:135,v7:140,v8:70,v9:85,v10:50,v11:85,v12:75,v13:170,v14:80,v15:95,a1:125,a2:95,a3:50,a4:135,a5:125,a6:105,a7:165,a8:155,a9:90,a10:40,a11:70,a12:140,a13:165,a14:135,a15:130,c1:125,c2:200,c3:175,c4:155,c5:125,c6:145,c7:70,c8:120,c9:80,c10:30,c11:80,c12:115,c13:245,c14:55,c15:115}; /*PARS*/
const parOf=L=>Math.max(60,PARS[L.id]||180); // never under a minute, however fast a chain of keystones can be
const baseCfg=(diff,seed)=>({diff,seed,lives:3,pups:1,strike:1,cursed:0,sink:0,fog:0,spMul:1,padMul:1,mult:DIFFS[diff].mult});
function levelCfg(L){ const c=Object.assign(baseCfg(CAMPAIGNS[L.ci].diff,'KSC1|'+L.id),{mode:'campaign',lid:L.id});
  if(L.tw==='nostrike') c.strike=0; if(L.tw==='oneball'||L.tw==='fastone') c.lives=1; if(L.tw==='fastone') c.spMul=1.1; if(L.tw==='sink') c.sink=1; if(L.tw==='narrow') c.padMul=NARROW_MUL; if(L.tw==='fog') c.fog=1; if(L.tw==='demo') c.pups=0; return c; }
// ---------- Classic ----------
const defMods=()=>{ const o={}; for(const k of MOD_IDS) o[k]=MODS[k].def; return o; };
const modMult=m=>MOD_IDS.reduce((a,k)=>a*(MODS[k].opts.find(o=>o[0]===m[k])||[0,0,1])[2],1);
const isPlain=m=>MOD_IDS.every(k=>m[k]===MODS[k].def);
const modCfg=m=>({lives:+m.lives,pups:m.pups==='on'?1:0,strike:m.strike==='on'?1:0,cursed:m.cursed==='on'?1:0,sink:m.sink==='on'?1:0,spMul:m.speed==='fast'?FAST_MUL:1,padMul:m.paddle==='narrow'?NARROW_MUL:1});
function classicCfg(diff,m,seed){ const c=Object.assign(baseCfg(diff,seed||randSeed()),modCfg(m),{mode:'classic',mods:Object.assign({},m)}); c.mult=DIFFS[diff].mult*modMult(m); return c; }
// ---------- the Daily Wall ----------
const WD=['Sun','Mon','Tue','Wed','Thu','Fri','Sat'], WDN=['Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday'], MON=['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
const weekdayOf=date=>{ const [y,m,d]=date.split('-').map(Number); return new Date(Date.UTC(y,m-1,d)).getUTCDay(); };
const dayNum=date=>{ const [y,m,d]=date.split('-').map(Number); return Math.round(Date.UTC(y,m-1,d)/864e5); };
const dayDate=n=>new Date(n*864e5).toISOString().slice(0,10);
const DAILY_DAYS=[{diff:'normal',heat:60,mods:[]},{diff:'easy',heat:8,mods:[[]]},{diff:'easy',heat:20,mods:[[],['nostrike'],['cursed']]},{diff:'normal',heat:26,mods:[[],['fast'],['nopups']]},{diff:'normal',heat:40,mods:[[],['narrow'],['cursed']]},
  {diff:'normal',heat:50,mods:[[],['nostrike'],['sink'],['cursed']]},{diff:'hard',heat:48,mods:[[],['sink'],['cursed','nostrike'],['nopups']]}];
const DAILY_MODS={nostrike:['No Strike',{strike:0}],cursed:['Cursed tokens',{cursed:1}],fast:['Fast ball',{spMul:1.12}],nopups:['No power-ups',{pups:0}],narrow:['Narrow paddle',{padMul:0.8}],sink:['Sinking wall',{sink:1}]};
const REROLL={"2027-01-26":1,"2027-03-12":1,"2027-03-18":2}; /*REROLL*/
const DAILY_CACHE={};
function dailyWall(date){ if(DAILY_CACHE[date]) return DAILY_CACHE[date]; const wd=weekdayOf(date), D=DAILY_DAYS[wd], seed='KSD1|'+date+(REROLL[date]?'#'+REROLL[date]:''), R=rngFrom(seed), m={date,wd,seed,diff:D.diff,mods:[],boss:null,chain:null,name:''};
  if(wd===0){ m.boss=dailyBoss(R); m.name=m.boss.name; m.grid=bossGrid(m.boss.id,m.boss.v); }
  else { m.mods=D.mods[rint(R,D.mods.length)]; const w=genWall(seed,{heat:D.heat,chain:wd===5,max:wd<3?80:100}); m.grid=w.grid; m.chain=w.chain; m.shape=w.shape; }
  m.par=dailyPar(m); return DAILY_CACHE[date]=m; }
// the Daily's target: a model of the person bot's time (fitted by tools/par.js), then +10% and rounded up to 5 s
const DPAR={base:91.7,brick:0.21,hit:0.32,key:-0.06,boss:{gatehouse:90,rose:160,keep:135}}; /*DPAR*/
function dailyPar(m){ if(m.boss) return DPAR.boss[m.boss.id]; let n=0, h=0; for(const row of m.grid) for(const ch of row){ const k=SYM[ch.toLowerCase()]; if(k&&k!=='iron'){ n++; h+=KINDS[k].hp-1; } }
  const sp=DIFFS[m.diff].v0*(m.mods.includes('fast')?1.12:1)/440; return Math.ceil((DPAR.base+n*DPAR.brick+h*DPAR.hit+countKeys(m.grid)*DPAR.key)/sp*1.2/5)*5; }
function dailyCfg(date){ const m=dailyWall(date), c=Object.assign(baseCfg(m.diff,m.seed),{mode:'daily',date}); for(const k of m.mods) Object.assign(c,DAILY_MODS[k][1]); return c; }
// ---------- the wall for a run ----------
function wallDef(st){ const c=st.cfg;
  if(c.mode==='campaign'){ const L=LEVEL_BY[c.lid]; return {grid:L.grid,chain:L.chain,sway:L.sway,reach:L.boss?99:L.reach,name:L.name,boss:L.boss?{id:L.boss}:null}; }
  if(c.mode==='art') return Object.assign({reach:99},c.art);        // a still picture of a wall for the menus
  if(c.mode==='daily'){ const m=dailyWall(c.date); return {grid:m.grid,chain:m.chain,reach:m.boss?99:0,name:m.name,boss:m.boss}; }
  if(st.wall%VAULT_EVERY===0) return {grid:vaultWall(c.seed+'|V'+st.wall),vault:1};
  return genWall(c.seed+'|'+st.wall,{heat:classicHeat(st.wall,c.diff),max:st.wall<4?60:st.wall<9?80:100}); }
