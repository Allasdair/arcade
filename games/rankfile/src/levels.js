// ===================== Rank & File levels: shapes, seeded battalions, 45 campaign levels, drill puzzles, the Daily =====================
// ---------- formation shapes: is there a toy at file c, rank r, of a C x N battalion? (rank 0 is the farthest) ----------
const SHAPES={
 full:()=>true,
 arrow:(c,r,C,N)=>Math.abs(c-(C-1)/2)<=(C-1)/2-r*((C-3)/2)/Math.max(1,N-1),
 wedge:(c,r,C,N)=>Math.abs(c-(C-1)/2)<=1+(r+1)*((C-3)/2)/N,
 towers:(c,r,C)=>c%4<2||(C%4===1&&c===C-1),
 arch:(c,r,C,N)=>r<Math.ceil(N/2)||Math.abs(c-(C-1)/2)>1.5,
 gate:(c,r,C)=>Math.abs(c-(C-1)/2)>.9,
 cross:(c,r,C,N)=>Math.abs(c-(C-1)/2)<=1||Math.abs(r-(N-1)/2)<1,
 diamond:(c,r,C,N)=>Math.abs(c-(C-1)/2)/(C/2)+Math.abs(r-(N-1)/2)/(N/2)<=1.02,
 stairs:(c,r,C,N)=>c>=r*(C-3)/Math.max(1,N),
 ring:(c,r,C,N)=>r===0||r===N-1||c<2||c>C-3,
 castle:(c,r)=>r>0||c%2===0,
 fork:(c,r,C,N)=>r<N/2||c%3===0||c===C-1,
 hour:(c,r,C,N)=>Math.abs(c-(C-1)/2)>=1.2||r===0||r===N-1};
const SHAPE_IDS=Object.keys(SHAPES);
function shapeGrid(id,C,N){ return Array.from({length:N},(_,r)=>Array.from({length:C},(_,c)=>SHAPES[id](c,r,C,N)?'S':'.')); }
// where each unit likes to stand (0 = back rank, 1 = front rank)
const PREF={D:[0,.7],N:[.2,1],H:[.65,1],J:[.3,1],K:[.25,.8],W:[0,.4],O:[.3,.8]};
function placeUnits(g,put,R){ const N=g.length; for(const k of ['W','O','D','K','J','H','N']){ for(let i=0;i<(put[k]||0);i++){ const [a,b]=PREF[k], pool=[];
      g.forEach((row,r)=>row.forEach((v,c)=>{ const f=N>1?r/(N-1):.5; if(v==='S'&&f>=a-.01&&f<=b+.01) pool.push([r,c]); })); if(!pool.length) g.forEach((row,r)=>row.forEach((v,c)=>{ if(v==='S') pool.push([r,c]); })); if(!pool.length) return g;
      const [r,c]=pool[rint(R,pool.length)]; g[r][c]=k; } } return g; }
const rowsOf=g=>g.map(r=>r.join(''));
function genFormation(R,H,o){ o=o||{}; const C=o.files||H.files, N=o.ranks||H.ranks, id=o.shape||(rnd(R)<.45?'full':SHAPE_IDS[rint(R,SHAPE_IDS.length)]), g=shapeGrid(id,C,N), n=g.flat().filter(v=>v==='S').length;
  const types=Object.keys(TYPE_HEAT).filter(k=>TYPE_HEAT[k]<=H.heat), put={}; let k=Math.round(n*H.special); const tot=()=>types.reduce((a,t)=>a+((put[t]||0)<TYPE_CAP[t]?TYPE_W[t]:0),0);
  while(k-->0&&types.length){ const T=tot(); if(!T) break; let x=rnd(R)*T; for(const t of types){ if((put[t]||0)>=TYPE_CAP[t]) continue; x-=TYPE_W[t]; if(x<=0){ put[t]=(put[t]||0)+1; break; } } }
  return rowsOf(placeUnits(g,put,R)); }

// ---------- drill puzzles: a set number of shells, no enemy fire. tools/drills.js makes them and proves the best count ----------
// [rows, fewest shells that clear it]
/*DRILLS*/
const DRILLS=[
 [["SSSSSS","KS.SKS","SH.SSS"],5],
 [[".SSSSSH","SSSKSS.",".HKSSSS",".SSSSSK"],10],
 [["SS.SN.S","SSSKSSS","K.SSSKS","H..S.SK"],10],
 [["SSKHS.S",".SSSKSS",".SSS.KN","KSSSSSS"],10],
 [["S..S.K.","SKSSSS.","SSSS.SH","..SSKSS"],11],
 [["HSSS.SS","S.NSSSS","SK.SKSS",".SSSKKS"],11],
 [["HS.SHSS","SSKSKSS","...SSKS","SSSSSSS"],11],
 [["SS..HS.","S.SKSSS","KSH.S.K","SSSKSSS"],9],
 [[".SSKSSS","SKSSSKS","S...NSS",".HSS.SS"],11],
 [["SSSSKSS","SSSS.SH","SSKSKKS","SSSS.SH"],11],
 [["S.S..SS","SSSSKS.","SSSSSK.","HKS.SNS"],10],
 [["SSKSSN.","SSSSSKS","SSSSKH.",".SSSSKS"],10],
 [["SKS.SSK","S..S.SS","SSNSS..","SNKS.S."],10],
 [["SSSSSSN","SSKSSK.","SSS.SSK","SSKSSSH"],10],
 [[".SSS.S.","NSSSSSK","SK..NSS",".SSSKS."],10],
 [["HKSSSSS","SSKKSKS","SS.S.SS","..NS.SS"],10],
 [["S.SH.SK","SNS..SS",".SKS.SK","..S.SSS"],11],
 [["SSSS.SS","SK..SSS",".KNSSKS","SS.KHSS"],8],
 [["SS.S.S.",".SSSK.S","SNS.SSS","SKSSSHK"],11],
 [["SSSSSKS","KK..SSS","SHSS..S","SS..SKN"],9],
 [[".SS.SSS","SSKNKKS","SSSHSSS",".S.SS.S"],10],
 [["SSSSSSS",".SK.NS.","S.SHSKS","K.SSKSS"],9],
 [["HSSSSSS","SKSKSHS","SS..SKS","SSSSSSS"],11],
 [["S.SSKSS",".SKKSSS","SSSSSSS","SSSS.HK"],11],
 [["S.SSS..","SKS..SS","SSKH.KN","S.SSSSS"],7],
 [[".SKSSS.","SKSSSNS","KS.SKSS","SNSSSSS"],10],
 [[".SKSSK.","H.SSSSS","NKSSSSS","S.SS.SS"],11],
 [[".S.SSSS","SSH.SHK","SKK.SSS","SSSSSSK"],10],
 [["SSKSS.S","SKSH.SK","HSSS.SS",".S.SS.S"],10]];
/*END*/
// what one shell into file c does to a drill (the same rules as the engine): returns the new state, or null if the file is empty
function drillShot(rows,c){ const g=rows.map(r=>[...r]); let r=g.length-1; while(r>=0&&g[r][c]==='.') r--; if(r<0) return null; const k=g[r][c];
  if(k==='H') g[r][c]='S'; else if(k==='N') g[r][c]='M'; else if(k==='M') g[r][c]='S'; else { const q=[[r,c]]; while(q.length){ const [y,x]=q.pop(), v=g[y][x]; if(v==='.') continue; g[y][x]='.'; if(v==='K') for(let a=-1;a<=1;a++) for(let b=-1;b<=1;b++) if(g[y+a]&&g[y+a][x+b]&&g[y+a][x+b]!=='.') q.push([y+a,x+b]); } }
  return g.map(r=>r.join('')); }
// fewest shells, by full search level by level (every order is covered; repeated positions are merged). null if over the limit
function solveDrill(rows,limit){ let front=[rows], n=0; const seen=new Set([rows.join('/')]), from={}; while(front.length){ const next=[]; for(const g of front){ if(g.every(r=>/^\.*$/.test(r))){ const path=[]; let k=g.join('/'); while(from[k]){ path.unshift(from[k][1]); k=from[k][0]; } return {n,path,seen:seen.size}; }
      for(let c=0;c<g[0].length;c++){ const h=drillShot(g,c); if(!h) continue; const k=h.join('/'); if(seen.has(k)) continue; seen.add(k); from[k]=[g.join('/'),c]; next.push(h); } } n++; front=next; if(seen.size>(limit||4e5)) return null; } return null; }

// ---------- the campaign ----------
const CAMPAIGNS=[{ci:0,id:'nursery',code:'nu',name:'The Nursery',sub:'Easy',diff:'easy'},{ci:1,id:'shop',code:'ts',name:'The Toy Shop',sub:'Normal',diff:'normal'},{ci:2,id:'clock',code:'ct',name:'The Clock Tower',sub:'Hard',diff:'hard'}];
// w: battalions, each [shape, files, ranks, units, options]; 'split' marches two halves in opposite directions
const RAW=[[
 {name:'Lights Off',heat:0,low:2,w:[['full',6,2,{}]],tip:'One shell at a time. A hit reloads at once; a miss makes you wait, so pick your shot.'},
 {name:'Four Walls',heat:5,low:1,w:[['full',7,3,{}]],tip:'Your walls stop shots, yours too. B spends 1 scrap to rebuild part of the nearest one.'},
 {name:'Rank and File',heat:8,w:[['rows',['SSSDSSS','S.S.S.S','S.S.S.S','S.S.S.S']]],tip:'Clear a whole file for two shells at once, or a whole rank to stop the march. Start with a file here. While the Drummer lives, they march faster.'},
 {name:'Arrowhead',heat:11,w:[['arrow',9,4,{D:1}]],tip:'A narrower battalion has farther to walk before each shelf.'},
 {name:'Dolls in Dolls',heat:14,w:[['full',7,3,{N:4}]],tip:'Nesting Dolls take three hits, and get smaller each time.'},
 {name:'Second Shift',heat:16,w:[['wedge',7,3,{D:1}],['full',8,3,{N:3}]],tip:'Two battalions, one after the other. Your walls don\'t come back between them.'},
 {name:'Bare Boards',heat:16,walls:0,twist:'walls',w:[['gate',8,3,{N:2}]],tip:'No walls tonight. Keep moving.'},
 {name:'Express Delivery',heat:20,rush:1,w:[['towers',9,4,{D:1,N:3}]],tip:'The Supply Train runs often here. Hit it for scrap and a special shell; the engine pays double.'},
 {name:'Shields Up',heat:22,w:[['full',8,4,{H:4,D:1}]],tip:'A shield stops one shell. Mortar shells and explosions go straight past it.'},
 {name:'Drill: Powder Room',drill:0,tip:'A puzzle: a set number of shells and no enemy fire. A Powder Keg takes its neighbours with it, so choose the order.'},
 {name:'Cross Traffic',heat:24,split:1,w:[['full',7,2,{N:2}],['full',7,2,{D:1}]],tip:'Two half-battalions march in opposite directions.'},
 {name:'Low Shelf',heat:25,low:4,w:[['arch',9,4,{H:2,N:2}]],tip:'They start low. The bottom rank buys you height.'},
 {name:'Three Bells',wt:0.7,heat:26,w:[['castle',7,3,{D:1}],['diamond',9,4,{N:3}],['full',8,3,{H:3,N:2}]],tip:'Three battalions with one set of walls. Save some scrap.'},
 {name:'One Good Shot',heat:24,lives:1,twist:'life',w:[['stairs',8,4,{N:3,H:2}]],tip:'One life only.'},
 {name:'The Nutcracker',heat:30,boss:'nutcracker',wt:.5,tip:'Only a shell into his open mouth hurts him. His nuts smash walls.'}],[
 {name:'Opening Time',heat:32,w:[['full',8,4,{D:1,N:3}]],tip:'More of them, and quicker. The same rules win: whole files, whole ranks.'},
 {name:'Window Display',heat:35,w:[['hour',9,4,{H:4,N:2}]],tip:'Shoot through the gaps between your walls, not through the walls.'},
 {name:'File Under F',heat:36,w:[['rows',['SDSSSSSDS','SNS.S.SNS','SSS.S.SSS','SHS.S.SHS']]],tip:'Edge files are the slow way to safety: each one gives them farther to walk.'},
 {name:'Steeple',heat:38,w:[['cross',9,5,{N:3,D:1,H:2}]],tip:'Clear the arms first and the rest has a long way to walk.'},
 {name:'Surprise Inside',heat:40,w:[['full',8,4,{J:4,N:2}]],tip:'A Jack-in-the-Box can only be hit while its lid is open. Its springs zigzag.'},
 {name:'Double Order',wt:0.65,heat:42,w:[['arrow',9,4,{D:1,J:2}],['full',9,4,{H:4,N:2}]],tip:'Two battalions, one set of walls.'},
 {name:'Double Time',heat:32,march:1,twist:'double',w:[['full',8,3,{N:3}]],tip:'They march at double time.'},
 {name:'Mail Train',heat:44,rush:1,w:[['fork',10,4,{J:3,N:3,D:1}]],tip:'The Supply Train runs often. A Damper stops the whole battalion for 3 seconds.'},
 {name:'Handle with Care',heat:45,w:[['full',9,4,{K:3,H:3,N:2}]],tip:'Shoot a Powder Keg and its neighbours go with it. They still count for their file and rank.'},
 {name:'Drill: Short Fuse',drill:1,tip:'A puzzle: count what each keg can reach before you light it.'},
 {name:'Counter March',heat:46,split:1,w:[['full',8,2,{N:2,J:1}],['full',8,2,{H:3,D:1}]],tip:'Two half-battalions march in opposite directions.'},
 {name:'Bargain Basement',heat:47,low:5,w:[['arch',9,4,{H:3,K:2}]],tip:'They start very low. Break a rank early.'},
 {name:'Stocktake',wt:0.65,heat:47,w:[['diamond',9,4,{J:2,D:1}],['castle',9,4,{H:4}],['full',9,4,{K:2,N:3}]],tip:'Three battalions with one set of walls.'},
 {name:'No Refunds',heat:46,walls:2,repair:false,twist:'norepair',w:[['ring',10,4,{N:3,H:3}]],tip:'Two walls, and no repairs.'},
 {name:'The Carousel',heat:50,boss:'carousel',wt:.35,tip:'The riders shield the centre pole. Clear some, then time your shot through the gap.'}],[
 {name:'First Stair',heat:65,w:[['full',9,5,{D:1,N:3,H:3}]],tip:'The tower\'s guard is quick. Watch the reload light, not the shell.'},
 {name:'Mainspring',heat:67,w:[['hour',10,5,{J:3,K:2,N:2}]],tip:'Broken files buy time; a broken rank stops everything.'},
 {name:'Clean Lines',heat:67,w:[['rows',['SSDSSSSDSS','SKS.SS.SKS','SSS.SS.SSS','SHS.SS.SHS','SSS....SSS']]],tip:'Two kegs, two edges. Think in files.'},
 {name:'Spire',wt:0.5,heat:70,w:[['arrow',11,5,{D:2,N:3,H:3}]],tip:'Two Drummers. Both have to fall before the march slows.'},
 {name:'Rewound',heat:71,w:[['full',9,4,{W:1,H:3,J:2}]],tip:'A Winder winds a fallen neighbour back up every 10 seconds. Put it out of work first.'},
 {name:'Changing the Guard',wt:0.55,heat:73,w:[['wedge',9,4,{J:3,D:1}],['towers',10,5,{W:1,N:3,K:2}]],tip:'Two battalions, one set of walls.'},
 {name:'Lights Out',heat:58,dark:true,twist:'dark',w:[['full',9,4,{N:2,H:2}]],tip:'You only see them when they step, or when they\'re hit.'},
 {name:'Night Freight',wt:0.55,heat:75,rush:1,w:[['fork',11,5,{W:1,J:3,K:2}]],tip:'The Supply Train runs often. A Lance goes through a whole file.'},
 {name:'Orders to Aim',heat:75,w:[['full',9,5,{O:2,H:3,D:1}]],tip:'Toys next to an Officer take aim at you. Everyone else fires straight down.'},
 {name:'Drill: Chain Reaction',drill:2,tip:'A puzzle: the first shell matters most.'},
 {name:'Pendulum',heat:76,split:1,w:[['full',9,2,{W:1,J:2}],['full',9,3,{O:1,H:3}]],tip:'Two half-battalions march in opposite directions.'},
 {name:'Bottom Step',heat:77,low:5,w:[['arch',10,5,{O:1,H:3,K:2}]],tip:'They start very low.'},
 {name:'Three Quarters',wt:0.5,heat:77,w:[['diamond',9,5,{J:3,D:1}],['castle',10,4,{W:1,N:4}],['full',10,4,{O:1,K:3,H:3}]],tip:'Three battalions with one set of walls.'},
 {name:'Last Watch',heat:50,lives:1,march:1,twist:'rush1',w:[['ring',9,4,{N:3,K:2}]],tip:'One life, and they march at double time.'},
 {name:'The Grand Clock',heat:83,boss:'clock',wt:.7,tip:'Break the pendulum to stop the tick and open the case, then hit the spring inside. The hour hand points where it fires next.'}]];
const TWIST_NAMES={walls:'No walls',life:'One life',double:'Double time',norepair:'No repairs, two walls',dark:'Lights out',rush1:'One life, double time'};
const LEVELS=[]; RAW.forEach((ls,ci)=>ls.forEach((L,i)=>LEVELS.push(Object.assign({id:CAMPAIGNS[ci].code+(i+1),ci,n:i+1},L))));
const LEVEL_BY={}; for(const L of LEVELS) LEVEL_BY[L.id]=L;
const lastLevelId=ci=>CAMPAIGNS[ci].code+15;
function levelStages(L){ if(L.boss) return [{t:'b',heat:L.heat,boss:L.boss}]; if(L.drill!=null) return [drillStage(LEVEL_DRILLS[L.drill])];
  const f=L.w.map((w,i)=>({rows:w[0]==='rows'?w[1]:rowsOf(placeUnits(shapeGrid(w[0],w[1],w[2]),w[3],rngFrom(`RF|${L.id}|${i}|${L.reseed||0}`)))}));
  if(L.split) return [{t:'n',heat:L.heat,low:L.low||0,forms:[f[0],Object.assign(f[1],{y:TOP_Y+(f[0].rows.length+.5)*DY,dir:-1})]}];
  return f.map((x,i)=>({t:'n',heat:Math.min(100,L.heat+i*2),low:L.low||0,rush:L.rush||0,forms:[x]})); }
const DRILL_SPARE=2;
const LEVEL_DRILLS=[0,1,2];
function drillStage(i,flip){ const [rows,best]=DRILLS[i%DRILLS.length]; return {t:'d',heat:20,forms:[{rows:flip?rows.map(r=>[...r].reverse().join('')):rows}],shells:best+DRILL_SPARE,best}; }
const isDrill=c=>!!(c.stages&&c.stages[0].t==='d');
function levelCfg(L,x){ const d=DIFFS[CAMPAIGNS[L.ci].diff]; return Object.assign({mode:'campaign',lid:L.id,diff:d.id,cap:d.cap,stages:levelStages(L),lives:L.lives||3,walls:L.drill!=null?0:L.walls!=null?L.walls:4,repair:L.repair!==false,march:L.march?DOUBLE_MULT:1,dark:!!L.dark,special:true,mult:d.mult,seed:'RFC|'+L.id},x||{}); }
function classicCfg(diff,mods,x){ const d=DIFFS[diff], m=Object.assign(defMods(),mods||{}); return Object.assign({mode:'classic',diff,heat0:d.heat0,rise:d.rise,cap:d.cap,lives:+m.lives,walls:+m.walls,repair:m.repair==='on',march:m.march==='double'?DOUBLE_MULT:1,special:m.special==='on',dark:m.dark==='on',free:m.free==='on',mult:Math.round(d.mult*modMult(m)*1000)/1000,mods:m,seed:randSeed()},x||{}); }
// the third star: walls standing, or a streak on twist levels, or shells to spare in a drill
function thirdStar(L){ return L.drill!=null?{t:'spare',n:1}:L.twist?{t:'streak',n:STREAK_TARGETS[L.ci]}:{t:'walls',n:L.wt||WALL_TARGETS[L.ci]}; }
const thirdMet=(s,res)=>s.t==='spare'?res.spare>=s.n:s.t==='streak'?res.streak>=s.n:res.walls>=s.n;
function levelLabel(L){ if(L.boss) return 'Boss'; if(L.drill!=null) return 'Drill puzzle'; const p=[]; if(L.twist) p.push(TWIST_NAMES[L.twist]); p.push(L.split?'Two half-battalions':L.w.length===1?'1 battalion':L.w.length+' battalions'); if(L.rush) p.push('Supply Train rush'); return p.join(' · '); }
function levelTypes(L){ if(L.boss) return []; const s=new Set(); for(const g of levelStages(L)) for(const f of g.forms) for(const r of f.rows) for(const k of r) if(TYPES[k]) s.add(k); return TYPE_IDS.filter(k=>s.has(k)); }

// ---------- the Daily Muster: one seeded battalion a day, the same for everyone ----------
const WD=['Sun','Mon','Tue','Wed','Thu','Fri','Sat'], WDN=['Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday'], MON=['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
const dayNum=d=>{ const [y,m,dd]=d.split('-').map(Number); return Math.round(Date.UTC(y,m-1,dd)/864e5); };
const dayDate=n=>new Date(n*864e5).toISOString().slice(0,10);
const weekdayOf=d=>((dayNum(d)+4)%7+7)%7;
const DAILY_DAYS=[{t:'boss',heat:44},{t:'n',heat:10,b:1,m:0},{t:'n',heat:20,b:1,m:1},{t:'drill'},{t:'n',heat:28,b:2,m:1},{t:'n',heat:34,b:2,m:1},{t:'n',heat:38,b:3,m:2}];
// curated: only modifiers that play well together
const DAILY_MODS={double:'Double time',dark:'Lights out',walls2:'Two walls',norepair:'No repairs',nospecial:'No special shells'};
const DAILY_COMBOS=[[[]],[[],['walls2'],['norepair'],['nospecial'],['dark']],[['double'],['walls2','norepair'],['dark','nospecial'],['walls2'],['dark'],['double','nospecial']]];
/*REROLL*/
const DAILY_REROLL={};
/*END*/
function dailyMuster(date,k){ if(k==null) k=DAILY_REROLL[date]||0; const wd=weekdayOf(date), D=DAILY_DAYS[wd], seed=`RFD1|${date}`+(k?`|r${k}`:''), R=rngFrom(seed), m={date,wd,t:D.t,seed,mods:[]};
  if(D.t==='boss'){ m.boss=BOSS_IDS[Math.floor(dayNum(date)/7)%BOSS_IDS.length]; m.stages=[{t:'b',heat:D.heat,boss:m.boss}]; return m; }
  if(D.t==='drill'){ const w=Math.floor(dayNum(date)/7)+k; m.stages=[drillStage(LEVEL_DRILLS.length+w%(DRILLS.length-LEVEL_DRILLS.length),Math.floor(w/(DRILLS.length-LEVEL_DRILLS.length))%2)]; return m; }
  const C=DAILY_COMBOS[D.m]; m.mods=C[rint(R,C.length)]; m.stages=Array.from({length:D.b},(_,i)=>{ const heat=D.heat+i*3, H=heatAt(heat); return {t:'n',heat,forms:[{rows:genFormation(R,H)}],low:H.low}; }); return m; }
function dailyCfg(date,x,k){ const m=dailyMuster(date,k), has=q=>m.mods.includes(q); return Object.assign({mode:'daily',date,diff:'normal',cap:6,stages:m.stages,lives:3,walls:m.t==='drill'?0:has('walls2')?2:4,repair:!has('norepair'),march:has('double')?DOUBLE_MULT:1,dark:has('dark'),special:!has('nospecial'),mult:1.5,muster:{t:m.t,boss:m.boss,mods:m.mods,n:m.stages.length},seed:m.seed},x||{}); }
const dailyThird=m=>m.t==='drill'?{t:'spare',n:1}:{t:'walls',n:DAILY_WALLS};
const musterLabel=m=>m.t==='boss'?BOSS_DEFS[m.boss].name:m.t==='drill'?'Drill puzzle':(m.stages?m.stages.length:m.n)===1?'1 battalion':(m.stages?m.stages.length:m.n)+' battalions';
