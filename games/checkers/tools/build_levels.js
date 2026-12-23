// Builds src/levels.js: the 45 campaign levels. node tools/build_levels.js   (after build_puzzles.js pack; about 2 min)
// Puzzle sets are picked by theme, length and difficulty with no repeats. Every drill is a position our engine proves won
// (a win score is exact here: the endgame table ends every line), and par = the winning line × 2 + 6, at most 40. Position
// games start a piece up, taken from the engine's own games; par comes from engine games against the level's strength.
const fs=require('fs'), path=require('path'), {load}=require('../tests/lib.js'); const X=load(['engine.js','endgame.js','search.js','openings.js','solve.js','puzzles.js','codes.js','explain.js','core.js'].filter(f=>f!=='core.js').concat('core.js')); X.egEnsure();
const {pop,DARK,LIGHT}=X, R=X.rngFor('levels|1'), used=new Set();
const info=z=>{ if(z.f) return z.f; const p=X.fromFEN(z.fen), line=z.line||X.solutionLine(p,{k:z.k,g:z.g},z.n), e=X.explainLine(z,line); return z.f={given:e.given,taken:e.taken,pieces:pop(p.b[0]|p.b[1]),kings:pop(p.k),blocked:e.steps.some(s=>s.facts.some(f=>f.k==='block')),line}; };
const all=X.puzList();
function pick(n,test,lo,hi){ const pool=all.filter(z=>!used.has(z.id)&&z.rating>=lo&&z.rating<=hi&&test(z)).sort((a,b)=>a.rating-b.rating||(a.id<b.id?-1:1)); if(pool.length<n) throw new Error('short pool '+test+' '+pool.length);
  const o=[]; for(let i=0;i<n;i++) o.push(pool[Math.floor((i+.3+R()*.4)*pool.length/n)]); o.forEach(z=>used.add(z.id)); return o.map(z=>z.id); }
// Drills, positions and Giveaway pars take minutes to find, so they are kept in tools/levels_found.json. Delete an entry to
// search again; `node tools/build_levels.js find <id>` looks for one and only saves it (run a few side by side).
const FOUND=path.join(__dirname,'levels_found.json'), ONLY=process.argv[2]==='find'?process.argv[3]:null, readF=()=>fs.existsSync(FOUND)?JSON.parse(fs.readFileSync(FOUND)):{};
function kept(name,make){ const have=readF()[name]; if(have&&ONLY!==name) return have; if(ONLY&&ONLY!==name) return {fen:'',par:1,win:1}; const v=make(), o=readF(); o[name]=v; fs.writeFileSync(FOUND,JSON.stringify(o,null,1)); if(ONLY){ console.log('found',name,v); process.exit(); } return v; }
// a proven win: plies to the end, or 0
function proof(p,ms){ X.ttClear(); const r=X.think(p,{depth:40,time:ms,hard:ms*2}); return r.score>=X.MATE_IN?X.MATE-r.score:0; }
const parOf=plies=>Math.min(40,Math.ceil(plies/2)*2+6);
// random positions of a pattern until one is won in lo–hi of the player's moves; the player is always Dark, to move
const drill=(name,make,lo,hi,ms)=>kept(name,()=>findDrill(name,make,lo,hi,ms)), middle=(name,st,lo,hi)=>kept(name,()=>findMiddle(name,st,lo,hi));
function findDrill(name,make,lo,hi,ms){ for(let t=0;t<4000;t++){ const p=make(); if(!p||X.mustJump(p)) continue; const o=X.clonePos(p); o.side=LIGHT; if(X.mustJump(o)) continue; const d=proof(p,ms); if(!d) continue; const n=Math.ceil(d/2); if(n<lo||n>hi) continue; const f=X.toFEN(p); console.log(name,f,'won in',n,'par',parOf(d),'tries',t); return {fen:f,par:parOf(d),win:n}; } throw new Error('no drill '+name); }
const rs=(a,b)=>a+Math.floor(R()*(b-a+1));
const put=(dm,dk,lm,lk)=>{ let d=0,l=0,k=0; const free=(i)=>!((d|l)&(1<<i)); for(const i of dm){ if(i<0||i>27||!free(i)) return null; d|=1<<i; } for(const i of dk){ if(!free(i)) return null; d|=1<<i; k|=1<<i; } for(const i of lm){ if(i<4||!free(i)) return null; l|=1<<i; } for(const i of lk){ if(!free(i)) return null; l|=1<<i; k|=1<<i; } return X.mkPos(d,l,k,DARK); };
const any=n=>[...Array(n)].map(()=>rs(0,31)), mens=(n,a,b)=>[...Array(n)].map(()=>rs(a,b));
// a middle position from the engine's own games: the player (Dark) is one piece up with nothing hanging
function findMiddle(name,strength,lo,hi){ for(let t=0;t<400;t++){ const p=X.fromFEN(X.START_FEN), r=X.rngFor('pos|'+name+'|'+t); X.ttClear(); for(let i=0;i<34;i++){ if(X.gameStatus(p).over) break; const nd=pop(p.b[0]), nl=pop(p.b[1]);
        if(p.side===DARK&&i>=14&&nd===nl+1&&nl>=6&&!X.mustJump(p)){ const o=X.clonePos(p); o.side=LIGHT; if(!X.mustJump(o)){ X.ttClear(); const e=X.think(p,{depth:9}); if(e.score>=lo&&e.score<=hi){ const start=X.toFEN(p), wins=[]; for(let g=0;g<3;g++){ const q=X.fromFEN(start), rr=X.rngFor(name+t+g); X.ttClear(); let n=0; for(;n<200;n++){ const st=X.gameStatus(q); if(st.over){ if(st.winner===DARK) wins.push(Math.ceil(n/2)); break; } X.makeMove(q,X.computerMove(q,q.side===DARK?6:strength,rr,{hard:120}).move); } }
              if(wins.length>=(name==='t11'?2:3)&&wins.sort((a,b)=>a-b)[1]<=45){ const par=wins[1]*2+6; console.log(name,start,'wins',wins.join('/'),'par',par); return {fen:start,par,win:wins[1]}; } } } }
        X.makeMove(p,X.computerMove(p,p.side===DARK?5:3,r).move); } } throw new Error('no position '+name); }
const shot=(n,g)=>z=>z.k==='shot'&&(Array.isArray(n)?n.includes(z.n):z.n===n)&&(!g||z.g>=g)&&info(z).pieces>=6, th=(...k)=>z=>k.includes(z.k);
const C=X.PUZ_CUTS, L=[]; const add=(o)=>L.push(o);
const set=(id,camp,n,name,tip,ids,o)=>add(Object.assign({id,camp,n,name,type:'set',puzzles:ids,tip},o||{})), game=(id,camp,n,name,strength,tip,o)=>add(Object.assign({id,camp,n,name,type:'game',strength,tip},o||{}));
// techniques first, so the sets don't use up their puzzles
const T1=pick(5,z=>z.k==='shot'&&z.n===2&&z.g===1&&info(z).given===1&&info(z).taken===2&&info(z).pieces>=8,0,63), T2=pick(5,z=>z.k==='trap'&&info(z).blocked,0,63), T3=pick(5,z=>z.k==='crown'&&info(z).given>=1&&info(z).pieces>=7,0,63);
// three more of the same kind, never used as puzzles in a set, for the How to play diagrams: the ones with the fewest pieces
const few=(test,n)=>{ const z=all.filter(z=>!used.has(z.id)&&test(z)).sort((a,b)=>info(a).kings-info(b).kings||info(a).pieces-info(b).pieces||a.rating-b.rating)[0]; used.add(z.id); return {fen:z.fen,line:info(z).line.slice(0,n)}; };
const TECH={twoforone:few(z=>z.k==='shot'&&z.n===2&&z.g===1&&info(z).given===1&&info(z).taken===2&&info(z).line.length===3&&info(z).pieces>=6,3),opposition:few(z=>z.k==='trap'&&z.n===2&&info(z).blocked&&info(z).given===0&&info(z).taken===0,3),breakthrough:few(z=>z.k==='crown'&&z.n===2&&info(z).given===1&&info(z).pieces>=5,3)};
set('m1',0,1,'First Steps','Men move one square diagonally forward and jump forward over an enemy piece. Find the move that wins a piece.',pick(3,shot(2),0,C[0]-1));
set('m2',0,2,'Must Jump','If you can jump, you must. So can they: leave a piece where they have to take it, then take more back.',pick(4,z=>shot(2)(z)&&info(z).given===1,0,C[0]));
set('m3',0,3,'Double Jump','A jump goes on for as long as there is another piece to take. Look for two in a row.',pick(4,z=>z.k==='shot'&&z.n<=3&&(()=>{ const p=X.fromFEN(z.fen); let b=0; for(const id of info(z).line){ const m=X.byId(p,id); if(p.side===z.side) b=Math.max(b,m.n); X.makeMove(p,m); } return b>=2; })(),0,C[1]));
add(Object.assign({id:'m4',camp:0,n:4,name:'King Hunt',type:'drill',strength:6,tip:'Two kings against one. Drive the lone king out of the corner with one king and cut it off with the other. Work together, one square at a time.'},drill('m4',()=>put([],any(2),[],any(1)),8,11,300)));
set('m5',0,5,'Crown Me','A man that reaches the far row becomes a king, which also moves and jumps backwards. Force your way through.',pick(4,z=>z.k==='crown'&&z.n<=3,0,C[1]));
game('m6',0,6,'First Game',1,'A full game against Pebble, the gentlest opponent. Keep your pieces together and look before every move: can they jump?');
const gv1=kept('gv1',()=>{ const f=[]; for(let g=0;g<5;g++){ const p=X.fromFEN(X.START_FEN,true), r=X.rngFor('gv'+g); X.ttClear(); let n=0; for(;n<200;n++){ const st=X.gameStatus(p); if(st.over){ if(st.winner===DARK) f.push(Math.ceil(n/2)); break; } X.makeMove(p,X.computerMove(p,p.side===DARK?4:1,r).move); } } f.sort((a,b)=>a-b); return {win:f[f.length>>1]}; }).win;
const gv5=kept('gv5',()=>{ const f=[]; for(let g=0;g<3;g++){ const p=X.fromFEN(X.START_FEN,true), r=X.rngFor('gw'+g); X.ttClear(); let n=0; for(;n<200;n++){ const st=X.gameStatus(p); if(st.over){ if(st.winner===DARK) f.push(Math.ceil(n/2)); break; } X.makeMove(p,X.computerMove(p,p.side===DARK?7:5,r,{time:120}).move); } } f.sort((a,b)=>a-b); return {win:f[f.length>>1]||25}; }).win; console.log('giveaway wins',gv1,gv5);
game('m7',0,7,'Give It Away',1,'Giveaway: the rules are the same but the goal is reversed. You win by losing all your pieces or having no move.',{twists:['give'],goal:'give',par:gv1*2+6});
add(Object.assign({id:'m8',camp:0,n:8,name:'Numbers',type:'drill',strength:6,tip:'Three pieces against two. When you are ahead, swap one for one: with fewer pieces left, your extra one counts for more.'},drill('m8',()=>put(mens(1,8,22),any(2),mens(1,12,24),any(1)),6,12,900)));
set('m9',0,9,'Easy Shots','A shot gives something up to win more. Count the jumps before you play the first move.',pick(5,shot([2,3]),0,C[0]+1));
add({id:'m10',camp:0,n:10,name:'Two for One',type:'tech',tech:'twoforone',puzzles:T1,tip:'Technique: the two-for-one. Give one piece, and the jump they are forced to make opens the way to take two.'});
add(Object.assign({id:'m11',camp:0,n:11,name:'A Piece Up',type:'pos',strength:2,tip:'You start a piece ahead of Twig. Keep your pieces safe, swap when you can, and turn the extra piece into a king.'},middle('m11',2,70,260)));
add(Object.assign({id:'m12',camp:0,n:12,name:'Two Kings Home',type:'drill',strength:6,tip:'Two kings against a king and a man. Stop the man first or trap it on the edge, then hunt the last king.'},drill('m12',()=>put([],any(2),mens(1,12,28),any(1)),8,14,900)));
set('m13',0,13,'Sharp Eyes','A mix of everything so far. Read what each puzzle asks for before you move.',[].concat(pick(2,shot([2,3]),C[0]-4,C[1]),pick(1,th('crown'),C[0]-6,C[1]),pick(1,th('end'),0,C[1]),pick(1,th('trap'),0,C[1])));
game('m14',0,14,'No Help',2,'A game against Twig with no takebacks and no hints. Before every move, look for the jumps it allows.',{twists:['noassist']});
game('m15',0,15,'Man Finale',3,'The Man campaign\'s finale: a full game against Lantern.',{final:1});
set('k1',1,1,'Two for One','Shots in three moves. The first move is often a quiet one or a gift.',pick(4,shot(3),C[0]-2,C[1]));
game('k2',1,2,'Steady',4,'A full game against Brook. Hold your back row early: it keeps their kings out.');
set('k3',1,3,'Breakthrough','Open a road to the far row. Giving up a man is fine if you get a king for it.',pick(4,z=>z.k==='crown'&&z.n>=3,C[0]-4,C[2]));
add(Object.assign({id:'k4',camp:1,n:4,name:'Three on Two',type:'drill',strength:6,tip:'Three kings against two. Offer swaps until they can\'t refuse one: two against one is a win you know.'},drill('k4',()=>put([],any(3),[],any(2)),8,14,1500)));
set('k5',1,5,'Trapped','A side with no legal move loses. Take away the last safe squares.',pick(4,th('trap'),0,63));
game('k6',1,6,'Midway',5,'A full game against Falcon, who sees most short shots. Keep your pieces supported from behind.');
game('k7',1,7,'Drawn Openings',4,'The first three moves are drawn at random from openings our engine rates as fair. Work out the position before you move.',{twists:['open']});
add(Object.assign({id:'k8',camp:1,n:8,name:'Back Row',type:'drill',strength:6,tip:'Their last men guard the back row. Bring your king round, attack the guards from behind and clear the road.'},drill('k8',()=>put(mens(rs(1,2),12,22),any(rs(1,2)),[29,31],[]),7,14,1200)));
set('k9',1,9,'Kings Around','Small endings with kings. Think about the squares the other king can still reach.',pick(5,z=>z.k==='end'&&info(z).kings>=2&&z.n>=3,0,63));
add({id:'k10',camp:1,n:10,name:'The Opposition',type:'tech',tech:'opposition',puzzles:T2,tip:'Technique: the opposition. When pieces face each other, the side that runs out of safe moves first loses.'});
add(Object.assign({id:'k11',camp:1,n:11,name:'Piece Up Again',type:'pos',strength:5,tip:'A piece ahead of Falcon. Swap evenly, guard against shots, and don\'t hurry.'},middle('k11',5,80,220)));
add(Object.assign({id:'k12',camp:1,n:12,name:'Bridge',type:'drill',strength:6,tip:'Two men on 30 and 32 are the bridge: they hold the back row against a lone man. Use your king to pull one of them away.'},drill('k12',()=>put(mens(rs(2,3),12,24),any(1),[29,31].concat(mens(1,16,27)),[]),7,16,1500)));
set('k13',1,13,'Tactics Mix','Shots, crowns, traps and endings, all mixed.',[].concat(pick(2,shot([3,4]),C[0],C[2]),pick(1,th('crown'),C[0],63),pick(1,th('end'),C[0]-4,63),pick(1,th('save'),0,63)));
game('k14',1,14,'Light Side',5,'You play Light, so Falcon moves first. No takebacks and no hints.',{twists:['light','noassist']});
game('k15',1,15,'King Finale',5,'The King campaign\'s finale: a full game against Falcon.',{final:1});
set('t1',2,1,'Three for One','Bigger gains: give up what you must and come out at least two pieces ahead.',pick(4,z=>z.k==='shot'&&z.g>=2&&z.n>=3,C[0],63));
game('t2',2,2,'Iron',6,'A full game against Tower, who looks nine moves ahead and knows the small endings exactly.');
set('t3',2,3,'Hidden Shots','Two gifts come first here. Count the whole exchange before you start it.',pick(4,z=>z.k==='shot'&&info(z).given>=2&&z.n>=3,C[1]-2,63));
add(Object.assign({id:'t4',camp:2,n:4,name:'Opposition',type:'drill',strength:6,tip:'One extra man. Keep the opposition so that they have to give way, and escort your man home.'},drill('t4',()=>put(mens(2,8,20),any(1),mens(1,14,25),any(1)),9,17,1500)));
set('t5',2,5,'Hold On','You are behind. Find the only move that saves the draw.',pick(4,th('save'),0,63));
game('t6',2,6,'Tower',6,'Tower again, from a three-move opening drawn at random.',{twists:['open']});
game('t7',2,7,'Give It All Away',5,'Giveaway against Falcon. Make them jump: every forced jump takes one of your pieces off your hands.',{twists:['give'],goal:'give',par:gv5*2+6});
add(Object.assign({id:'t8',camp:2,n:8,name:'Corner Pocket',type:'drill',strength:6,tip:'The lone king sits in the double corner, its safest place. One king must chase it out while the other waits on the right square.'},drill('t8',()=>put([],any(2),[],[R()<.5?27:31]),13,17,300)));
set('t9',2,9,'Expert Shots','Long shots from the top of the bank.',pick(5,z=>z.k==='shot'&&z.n>=4,C[2]-3,63));
add({id:'t10',camp:2,n:10,name:'Breakthrough Gift',type:'tech',tech:'breakthrough',puzzles:T3,tip:'Technique: the breakthrough. Give up a man to pull a guard off the back row, then crown behind it.'});
add(Object.assign({id:'t11',camp:2,n:11,name:'Small Edge',type:'pos',strength:6,tip:'One piece ahead of Tower. Converting a small edge against a strong defender takes patience.'},middle('t11',6,150,420)));
add(Object.assign({id:'t12',camp:2,n:12,name:'Long Road',type:'drill',strength:6,tip:'King and man against a king. Your man is worth more as a second king: walk it home under escort.'},drill('t12',()=>put(mens(1,4,14),any(1),[],any(1)),16,17,300)));
set('t13',2,13,'Master Mix','The hardest of every kind.',[].concat(pick(2,shot([4,5,6]),C[2],63),pick(1,th('crown'),C[1],63),pick(1,th('trap'),C[0],63),pick(1,th('end'),C[1],63)));
game('t14',2,14,'Unaided Opening',6,'A three-move opening against Tower, with no takebacks and no hints.',{twists:['open','noassist']});
game('t15',2,15,'Master Finale',7,'The grand finale against Sage. With perfect play Checkers is a draw, so holding the draw clears the level too.',{final:1,drawOk:1});
const CAMPS=[{name:'Man',xp:6,bonus:75},{name:'King',xp:10,bonus:150},{name:'Master',xp:15,bonus:225}], rep={}; L.forEach(l=>{ if(l.win){ rep[l.id]={fen:l.fen,win:l.win,par:l.par}; delete l.win; } if(l.goal) rep[l.id]={par:l.par}; });
if(L.length!==45) throw new Error('levels '+L.length);
fs.writeFileSync(path.join(__dirname,'levels_report.json'),JSON.stringify(rep,null,1));
fs.writeFileSync(path.join(__dirname,'..','src','levels.js'),`// Generated by tools/build_levels.js. Do not edit by hand.\n// The 45 campaign levels. Puzzle ids are from src/puzzles.js; positions are start positions, the player moves first.\nconst CAMPS=${JSON.stringify(CAMPS)};\nconst TECH=${JSON.stringify(TECH)};\nconst LEVELS=[\n${L.map(l=>' '+JSON.stringify(l)).join(',\n')}];\n`); console.log('45 levels');
