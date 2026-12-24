// → src/levels.js: the 45 campaign levels.   node tools/build_levels.js   (after tools/build_puzzles.js pack)
// Puzzles, drills and positions come from the proved puzzles that Classic and the Daily don't use. A drill is a position
// you win with perfect play, against the best defence; a "position" is the same against a set strength.
// Par = the solver's fastest win × 1.5, rounded up, plus 2, never more than your discs left (and there are always 3 to spare).
const fs=require('fs'), path=require('path'), {load}=require('../tests/lib.js'), X=load(['engine.js','book.js','solver.js','search.js']);
const S=JSON.parse(fs.readFileSync(path.join(__dirname,'pool','spare.json'))), used=new Set();
const left=z=>Math.floor((42-z.discs+1)/2), par=n=>Math.ceil(n*1.5)+2;
const pick=(id,n,ok)=>{ const o=X.shuffled(S,X.rngFor('FWL1|'+id)).filter(z=>!used.has(z.can)&&ok(z)).slice(0,n); if(o.length<n) throw new Error(id+': '+o.length+' of '+n); o.forEach(z=>used.add(z.can)); return o.sort((a,b)=>a.pts-b.pts); };
const w=(...n)=>z=>z.kind==='win'&&n.includes(z.n), t=z=>z.tags, and=(...f)=>z=>f.every(g=>g(z)), G=g=>z=>z.grade===g;
const dir=(...d)=>z=>t(z).dirs.some(x=>d.includes(x)), twice=z=>t(z).twice, quiet=z=>t(z).noSafe&&!t(z).twice, block=(a,b)=>z=>z.kind==='block'&&!z.now&&z.deep>=a&&z.deep<=b, now=z=>z.kind==='block'&&z.now;
const early=(a,b)=>z=>z.discs>=a&&z.discs<=b, both=z=>t(z).dset.includes(0)&&t(z).dset.some(d=>d>1), room=z=>left(z)>=z.n+3;
// the winner's two spaces one above the other at the end of the main line
const stacked=z=>{ const p=X.unpackPos(z.pos); t(z).line.forEach(c=>X.drop(p,c)); const me=z.discs&1, sp=[]; for(let c=0;c<7;c++) for(let r=p.hgt[c];r<6;r++) if(X.wouldWin(p,c,r,me+1)) sp.push(c+','+r); return sp.some(s=>{ const [c,r]=s.split(',').map(Number); return p.hgt[c]===r&&sp.includes(c+','+(r+1)); }); };
const L=[], add=(camp,n,name,type,o)=>L.push(Object.assign({id:'rcd'[camp]+n,camp,n,name,type},o));
const set=(camp,n,name,ps,tip,x)=>add(camp,n,name,(x&&x.tech)?'tech':'set',Object.assign({puzzles:ps.map(z=>z.id),tip},x));
const drill=(camp,n,name,ok,tip)=>{ const z=pick(name,1,and(z=>z.kind==='win',room,ok))[0]; add(camp,n,name,'drill',{start:z.pos,best:z.n,par:Math.min(par(z.n),left(z)),tip}); };
const pos=(camp,n,name,strength,ok,tip,x)=>{ const z=pick(name,1,and(z=>z.kind==='win',room,ok))[0]; add(camp,n,name,'pos',Object.assign({start:z.pos,strength,best:z.n,par:Math.min(par(z.n),left(z)),tip},x)); };
const game=(camp,n,name,strength,tip,x)=>add(camp,n,name,'game',Object.assign({strength,tip},x));
// ---- Row
set(0,1,'Four Across',pick('r1',4,and(w(1),dir(0))),'Three in a row across, with room for a fourth. Finish it.');
set(0,2,'Block It',pick('r2',4,now),'They are one disc from four in a row. Find the space they need and take it.');
set(0,3,'Going Up',[...pick('r3a',2,and(w(1),dir(1))),...pick('r3b',2,and(w(1),dir(2,3)))],'Fours can stand up straight or run on a diagonal too. Look in every direction.');
drill(0,4,'Open Three',and(w(2),twice,early(9,20),z=>t(z).dset.includes(0)),'A row with both ends open can\'t be blocked. Set one up, then finish it.');
set(0,5,'Win in Two',pick('r5',4,and(w(2),twice)),'Your first disc makes two threats. They can only stop one.');
game(0,6,'First Game',1,'A full game against Pebble, the gentlest opponent. The middle column is part of the most lines, so start there.');
game(0,7,'Small Grid',2,'Six columns and five rows, against Twig. Less room means the grid fills up fast.',{grid:'small',twists:['small']});
drill(0,8,'Middle Ground',and(w(3),early(9,16)),'Discs in the middle reach in every direction. Use yours to force a win.');
set(0,9,'Diagonals',pick('r9',4,and(w(2),dir(2,3))),'Diagonals are the easiest lines to miss. Each of these ends on one.');
set(0,10,'The Double Threat',pick('r10',5,and(w(2,3),twice,z=>z.grade<=1)),'Technique: the double threat. One disc that needs two answers wins on the spot.',{tech:'double'});
pos(0,11,'Ahead',2,and(w(4),early(12,20)),'A win in four is there against Twig, if you find it. If it slips, keep playing: you can still win.');
drill(0,12,'Full Columns',and(w(3,4),quiet,early(20,32)),'The grid is filling up. Count the spaces left: soon they have to drop where you want them to.');
set(0,13,'Sharp Eyes',[...pick('r13a',2,and(w(2),z=>t(z).quiet===0)),...pick('r13b',1,block(2,3)),...pick('r13c',2,and(w(3),z=>z.grade<=1))],'A mix of everything so far.');
game(0,14,'No Help',3,'A game against Lantern with no hints, takebacks or threats helper. Look for their fours before you drop.',{twists:['noassist']});
game(0,15,'Row Finale',3,'The Row campaign\'s finale: a full game against Lantern. It always blocks one threat, so make two.',{final:1});
// ---- Column
set(1,1,'Two Ways',pick('c1',4,and(w(3),twice)),'Force them once, then make a double threat.');
game(1,2,'Steady',4,'A full game against Brook, which looks four discs ahead.');
set(1,3,'Win in Three',pick('c3',4,w(3)),'Three discs of yours, and nothing they can do about it.');
drill(1,4,'Stacked',and(w(2,3,4),stacked),'Two winning spaces, one on top of the other. When they block the first, you take the second.');
set(1,5,'Do Not Feed',pick('c5',4,and(w(3,4),z=>t(z).feed)),'A disc in the wrong column hands them the space on top. Check what each drop opens up.');
game(1,6,'Midway',5,'A full game against Falcon, which likes double threats as much as you do.');
game(1,7,'Wide Grid',4,'Eight columns and seven rows, against Brook. There is no single middle column here.',{grid:'wide',twists:['wide']});
drill(1,8,'Seven Trap',and(w(2,3,4),twice,both,z=>!stacked(z)),'A row and a diagonal that share a disc look like a 7, and each needs its own answer.');
set(1,9,'Win in Four',pick('c9',4,w(4)),'Look for the forcing moves first, then the quiet one that sets them up.');
set(1,10,'The Poisoned Space',[...pick('c10a',3,and(w(2,3),z=>t(z).feed)),...pick('c10b',2,and(w(4),z=>t(z).feed&&z.grade<=2))],'Technique: the poisoned space. If a space completes four for one side, nobody wants to drop just below it.',{tech:'poison'});
pos(1,11,'Ahead Again',5,and(w(6),early(11,20)),'A win in six is there, and Falcon won\'t help you find it.');
drill(1,12,'Tempo',and(w(4,5),quiet,early(16,30)),'No threats needed: use up the safe columns until every drop they have loses.');
set(1,13,'Tactics Mix',[...pick('c13a',2,block(3,5)),...pick('c13b',2,and(w(4),G(1))),...pick('c13c',1,w(5))],'Attack and defence, in no particular order.');
game(1,14,'They Start',4,'Brook goes first, and there are no hints, takebacks or threats helper.',{twists:['second','noassist']});
game(1,15,'Column Finale',5,'The Column campaign\'s finale: a full game against Falcon.',{final:1});
// ---- Diagonal
set(2,1,'Long Plan',pick('d1',4,w(5)),'Five discs is a long way ahead. Work out which space you want to end on.');
game(2,2,'Iron',6,'A full game against Tower, which plans around the last few columns.');
set(2,3,'Only Move',pick('d3',4,block(4,7)),'One column holds; every other one loses, though not always quickly.');
drill(2,4,'Odd Row',and(w(4,5,6),quiet,z=>t(z).side===0&&t(z).row%2===1,early(14,30)),'You dropped the first disc of this game, so spaces on odd rows tend to come to you. Save one for the end.');
set(2,5,'Win in Six',pick('d5',4,w(6)),'Six discs, counted out to the end.');
game(2,6,'High Tower',6,'Tower again. Going first is worth a lot, so make the most of it.');
game(2,7,'Their Opening',5,'Falcon goes first. Answer in the middle and stay solid.',{twists:['second']});
drill(2,8,'Even Row',and(w(4,5,6),quiet,z=>t(z).side===1&&t(z).row%2===0,early(14,31)),'This time they dropped the first disc, so the even rows come to you. Answer on top of their discs and wait.');
set(2,9,'Rescue',pick('d9',4,z=>z.kind==='rescue'),'You can\'t win these, but you can save the draw.');
set(2,10,'Odd and Even Rows',pick('d10',5,and(w(4,5),quiet)),'Technique: odd and even rows. When the safe columns run out, someone has to drop below a winning space. Make sure it\'s them.',{tech:'oddeven'});
pos(2,11,'Ahead at Last',7,and(w(8),early(9,18)),'A win in eight is there against Sage. Keep it alive one disc at a time.');
drill(2,12,'Zugzwang',and(w(6,7),quiet,early(10,26)),'Every column they have left is bad for them. Get there with the move on their side.');
set(2,13,'Master Mix',[...pick('d13a',1,and(z=>z.kind==='rescue')),...pick('d13b',2,and(w(5,6),G(2))),...pick('d13c',2,w(7))],'The hardest set in the campaigns. Take your time.');
game(2,14,'Wide and Alone',6,'The wide grid against Tower, with no hints, takebacks or threats helper.',{grid:'wide',twists:['wide','noassist']});
pos(2,15,'Diagonal Finale',8,z=>z.discs===12&&z.n>=6,'The last finale: twelve discs in, the win is yours if you never let it go. Titan plays perfectly.',{final:1});
for(const z of L) if(!z.grid&&(z.type==='game')) z.grid='standard';
const C=[{name:'Row',xp:6,bonus:75},{name:'Column',xp:10,bonus:150},{name:'Diagonal',xp:15,bonus:225}];
fs.writeFileSync(path.join(__dirname,'..','src','levels.js'),'// Generated by tools/build_levels.js. Do not edit by hand.\n// The 45 campaign levels. Puzzles and start positions: engine.js (packPos) and core.js (decodePuzzle). best = the fastest win in discs.\nconst CAMPS='+JSON.stringify(C)+';\nconst LEVELS=[\n'+L.map(l=>' '+JSON.stringify(l)).join(',\n')+'\n];\n');
console.log(L.length,'levels; pars',L.filter(l=>l.par).map(l=>`${l.id} best ${l.best} par ${l.par}`).join(', '));
