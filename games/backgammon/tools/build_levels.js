// Writes src/levels.js: the 45 campaign levels. Puzzle sets come from tools/level_sets.json (made by build_puzzles.js).
//   node tools/build_levels.js          write the file
//   node tools/build_levels.js check 200 [ids]  how often good play (strength 4 as you) reaches each drill's and position's goal
// Positions: points in each side's own numbering, [point, checkers]; 25 is the bar. Dark's point p is Light's 25 − p.
const fs=require('fs'), path=require('path'), {load}=require('../tests/lib.js'), B=load(['engine.js']);
const pos=(L,D)=>{ const p=new Int8Array(50); L.forEach(([i,n])=>p[i-1]=n); D.forEach(([i,n])=>p[24+i]=n); const id=B.posId(p), q=B.posFrom(id); if(!q) throw new Error('bad position '+JSON.stringify([L,D])); return id; };
const HOME=[[6,3],[5,3],[4,3],[3,2],[2,2],[1,2]];
const sets=JSON.parse(fs.readFileSync(path.join(__dirname,'level_sets.json'),'utf8'));
const S=(name,tip,set)=>({type:'set',name,tip,q:sets[set]}), T=(name,tip,tech,set)=>({type:'tech',name,tip,tech,q:sets[set]});
const D=(name,tip,strength,goal,start,turns)=>Object.assign({type:'drill',name,tip,strength,goal,start},turns?{turns}:{});
const G=(name,tip,strength,o)=>Object.assign({type:o&&o.len?'match':'game',name,tip,strength},o||{});
const PO=(name,tip,strength,start,o)=>Object.assign({type:'pos',name,tip,strength,start},o||{});
const CAMPS=[{name:'Point',xp:6,bonus:75},{name:'Block',xp:10,bonus:150},{name:'Prime',xp:15,bonus:225}];
const L=[[
 S('Moving Home','Your checkers move toward your home, points 1 to 6 at the bottom right. Find the best way to use both dice, then count a race.','point1'),
 S('Hit!','A lone checker can be hit. It goes to the bar and has to start over, so look for hits first.','point2'),
 S('Safe Spots','Two checkers on a point are safe and block the way. Look for a pair you can bring together.','point3'),
 D('Bear Off','Everyone is home and you are ahead. Take your checkers off, and try not to waste big numbers.',1,'win',pos(HOME,[[6,4],[5,3],[4,3],[8,2],[10,1],[13,2]])),
 S('Coming In','With a checker on the bar, bring it in first. Then make the most of the other die.','point5'),
 G('First Game','A whole game against Pebble. Hit when you can, and don\'t leave checkers alone where they can be hit.',1),
 PO('Quick Start','A short set-up: ten checkers each, so every hit counts for more.',2,pos([[24,1],[13,3],[8,2],[6,4]],[[24,1],[13,3],[8,2],[6,4]]),{twists:['quick']}),
 D('Run for It','Your two back checkers are deep in their home. Get both out before the way is blocked.',2,'escape',pos([[24,2],[13,4],[8,3],[6,4],[4,2]],[[25,1],[24,2],[13,7],[8,2],[6,3]]),12),
 S('Race or Wait','When you are ahead, break away and race. When you are behind, stay and wait for a shot.','point9'),
 T('Counting Pips','Who is ahead? Add up how far each side still has to go.','pips','point10'),
 PO('Ahead','You lead the race and your back checkers are out. Bring the rest home safely.',2,pos([[13,3],[8,3],[6,4],[5,3],[4,2]],[[24,2],[13,4],[8,3],[6,4],[5,2]])),
 D('Last Four','Four checkers left. Take two off with every roll you can.',2,'win',pos([[6,1],[4,1],[3,1],[1,1]],[[6,2],[5,2],[4,2],[3,1]])),
 S('Mixed Bag','A bit of everything so far. Hit, build, stay safe or run?','point13'),
 G('No Help','A game with no hints and no takebacks. Trust yourself.',2,{twists:['nohelp']}),
 G('Point Finale','A full game against Lantern. Everything in this campaign, in one game.',2,{final:1})
],[
 S('Openings','The first roll of the game. A few plays are known to be best: learn the usual ones.','block1'),
 G('Steady','Falcon plays soundly. Make points early, and let it take the risks.',3),
 S('Six in a Row','Points side by side make a wall. Four are hard to pass, and six can\'t be passed at all.','block3'),
 D('Bar Fight','Your checker is on the bar behind four closed points, but they have two on the bar too. Come in and win.',3,'win',pos([[25,1],[8,3],[7,2],[6,3],[5,3],[4,3]],[[25,2],[6,2],[5,2],[4,2],[3,2],[13,5]])),
 S('Anchor','A point you hold in their home is an anchor: a safe place to land, whatever happens.','block5'),
 G('Midway','Halfway there. Another game against Falcon.',3),
 G('Doubling','A game with the doubling cube. Double when you are clearly ahead, and drop when you win less than a quarter.',3,{twists:['cube']}),
 D('Closed Board','They have a checker on the bar and your home is shut. Bear off without letting it back in too soon.',3,'win',pos(HOME,[[25,1],[8,2],[6,4],[5,3],[4,3],[3,2]])),
 S('Blitz','They have a weak spot at home. Attack it: hit, and close points while they are on the bar.','block9'),
 T('Counting Shots','How many of the 36 rolls hit you? Knowing the number turns a guess into a decision.','shots','block10'),
 PO('Pressure','Three of their checkers are stuck behind your wall. Keep it, and close in.',3,pos([[13,2],[8,3],[7,2],[6,3],[5,3],[4,2]],[[24,3],[13,4],[8,3],[6,5]])),
 D('Clear from the Back','They hold a point in your home and wait for a shot. Clear your furthest points first.',3,'win',pos([[8,2],[6,3],[5,3],[4,3],[3,2],[2,2]],[[24,2],[6,4],[5,3],[4,3],[3,3]])),
 S('Midgame Mix','Five positions from the middle of real games, one of each kind.','block13'),
 G('No Help Match','A match to 3 with no hints and no takebacks.',3,{len:3,twists:['nohelp']}),
 G('Block Finale','A match to 3 against Falcon.',3,{len:3,final:1})
],[
 S('Replies','They have moved. How do you answer? Hit, block, or make a point of your own.','prime1'),
 G('Iron','Sage makes few mistakes. Play solidly and wait for your chance.',4),
 S('Timing','A wall is only good while it stands. Find the play that keeps it.','prime3'),
 D('Prime Time','Your six-point wall traps two checkers. Roll it home without letting them out.',4,'win',pos([[13,2],[9,2],[8,2],[7,2],[6,3],[5,2],[4,2]],[[24,2],[13,2],[8,3],[6,4],[5,3],[4,1]])),
 S('Back Game','Two points in their home give you chances even when you are far behind.','prime5'),
 G('Tower','A match to 3 against Sage.',4,{len:3}),
 G('Cube Match','A match to 3 with the doubling cube. The score changes when to double.',4,{len:3,twists:['cube']}),
 D('Save the Gammon','This game is probably lost, but losing 1 point beats losing 2. Get everyone home and take one checker off.',4,'save',pos([[18,1],[13,1],[8,3],[7,2],[6,4],[5,2],[4,2]],[[6,2],[5,2],[4,2],[3,2],[2,2],[1,1]])),
 S('Double or Not','Is your lead big enough to double, or is it better to roll on?','prime9'),
 T('The Cube','Double, roll on, take or drop: one of each.','cube','prime10'),
 PO('Fine Line','A small lead, and a long way to go. Every choice counts.',4,pos([[20,2],[13,3],[8,3],[6,4],[5,3]],[[24,2],[13,4],[8,3],[6,4],[3,2]])),
 D('Holding On','You hold their 5-point and they have two checkers behind your wall. Win from here.',4,'win',pos([[20,2],[13,2],[8,3],[7,2],[6,3],[5,3]],[[24,2],[13,3],[8,3],[6,4],[4,2],[3,1]])),
 S('Master Mix','Five hard ones. Look twice, and count before you choose.','prime13'),
 G('No Help Master','A match to 3 against Sage, with no hints and no takebacks.',4,{len:3,twists:['nohelp']}),
 G('Prime Finale','A match to 5 against Sage, with the doubling cube.',4,{len:5,twists:['cube'],final:1})
]];
const LEVELS=L.flatMap((c,ci)=>c.map((x,i)=>Object.assign({id:'pbq'[ci]+(i+1),camp:ci,n:i+1},x)));
if(process.argv[2]==='check'){ const n=+process.argv[3]||200, only=(process.argv[4]||'').split(',').filter(Boolean), F=load(), {playGame}=require('./calibrate.js');
  for(const v of LEVELS.filter(v=>v.start&&(!only.length||only.includes(v.id)))){ let w=0; for(let i=0;i<n;i++){ const g={len:0,cube:false,start:v.start,side:0,ev:[]}, res=st=>v.type==='drill'?F.drillResult(v,st):null, st=playGame(F,g,'LV'+v.id+i,[4,v.strength],res); if(v.type==='drill'?res(st)==='yes':st.winner===0) w++; } console.log(v.id,v.name.padEnd(20),(100*w/n).toFixed(0)+'%'); } }
else { fs.writeFileSync(path.join(__dirname,'..','src','levels.js'),`// Generated by tools/build_levels.js. Don't edit.\nconst CAMPS=${JSON.stringify(CAMPS)};\nconst LEVELS=[\n${LEVELS.map(v=>JSON.stringify(v)).join(',\n')}];\n`); console.log('45 levels',LEVELS.length); }
