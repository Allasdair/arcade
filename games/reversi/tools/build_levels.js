// node tools/build_levels.js   → src/levels.js: the 45 campaign levels (needs src/puzzles.js)
// Puzzle sets and prepared positions come from seeded self-play and are checked by the engine. A drill's target margin is
// half of what the engine wins by from the same position against the same opponent (median of 7 games).
const fs=require('fs'), path=require('path'), {load}=require('../tests/lib.js'); const X=load(['engine.js','search.js','book.js','tasks.js','puzzles.js']);
const rnd=X.rngFor('RVLEVELS-1'), seen=new Set(), key=p=>X.canon(p).key;
for(const recs of [...Object.values(X.PUZ_C).flat(),...X.PUZ_D.map(d=>d[1])]) for(let i=0;i<recs.length;i+=18) seen.add(key(X.unpackPos(recs.slice(i+1,i+18))));
const shallow=p=>X.think(p,{depth:2,all:true,fresh:true}).root.slice().sort((a,b)=>b.s-a.s).map(r=>r.m);
const deep=p=>X.think(p,{depth:9,exact:14,value:1,fresh:true}).score/100;
const corners=(p,c)=>X.CORNERS[p.n].filter(s=>X.at(p,s)===c).length;
const nearCorner=s=>{ const r=Math.min(s>>3,7-(s>>3)), c=Math.min(s&7,7-(s&7)); return r<=1&&c<=1&&r+c>0; };
const pz=(k,n)=>({k:X.KINDS[k],n});
// puzzle recipes: test(p) → n (the task's number) or 0
const endT=(e,extra)=>p=>{ if(X.empties(p)!==e) return 0; const ms=X.legalMoves(p); if(ms.length<Math.min(3,e-1)) return 0; const v=X.solveMoves(p,{win:1}), ok=v.filter(x=>x.s>0).map(x=>x.m); if(!ok.length||ok.length>ms.length/2) return 0; const t=shallow(p); if(ok.includes(t[0])&&(e<6||ok.includes(t[1]))) return 0; return !extra||extra(p,ok,t)?e:0; };
const right=(k,n,p)=>X.legalMoves(p).filter(m=>X.judge(pz(k,n),p,m,X.taskMoves(pz(k,n))).ok);
const forceT=(k,n,few)=>p=>{ const e=X.empties(p); if(e<14||e>44) return 0; const ms=X.legalMoves(p); if(ms.length<6||(k==='c'&&n>1&&ms.some(m=>X.isCorner(p,m)))) return 0; const K=X.KINDS[k], f=X.forceIn(K,p,p.side,n); if(f!==n) return 0; return right(k,n,p).length<=(few||2)?n:0; };
const R={
 f:p=>{ const ms=X.legalMoves(p), e=X.empties(p); if(e<34||e>50||ms.length<4) return 0; const v=ms.map(m=>X.flipsAt(p,m).length).sort((a,b)=>b-a); return v[0]>=3&&v[0]>=v[1]+1?v[0]:0; },
 c1:forceT('c',1,2), c2:forceT('c',2,3), c3:forceT('c',3,2), p1:forceT('p',1,1), p2:forceT('p',2,2),
 s:p=>{ const e=X.empties(p), ms=X.legalMoves(p); if(e<16||e>40||ms.length<5||X.movesFor(p,p.side^1).some(s=>X.isCorner(p,s))||ms.some(m=>X.isCorner(p,m))) return 0; const r=right('s',1,p); return r.length&&r.length<=ms.length*.45&&ms.some(m=>nearCorner(m)&&!r.includes(m))?1:0; },
 q:p=>{ const e=X.empties(p), ms=X.legalMoves(p); if(e<18||e>42||ms.length<6) return 0; const v=ms.map(m=>{ const q=X.clonePos(p), ev=X.makeMove(q,m); return ev==='pass'?0:X.movesFor(q,p.side^1).length; }).sort((a,b)=>a-b); return v[0]>=1&&v[0]<=3&&v[1]>=v[0]+2?v[0]:0; },
 d:p=>{ const e=X.empties(p); if(e<6||e>40) return 0; const ms=X.legalMoves(p); if(ms.length<4) return 0; const r=right('d',2,p); return r.length&&r.length<=2?2:0; },
 r:p=>{ const e=X.empties(p); if(e<6||e>10) return 0; const v=X.solveMoves(p,{win:1}), ok=v.filter(x=>x.s>=0); return ok.length===1&&v.length>=5&&shallow(p)[0]!==ok[0].m?1:0; },
 par:endT(8,(p,ok,t)=>{ if(ok.length>1) return false; const area=s=>{ const S=new Set([s]), st=[s]; while(st.length){ const x=st.pop(); for(let r=-1;r<=1;r++) for(let c=-1;c<=1;c++){ const a=(x>>3)+r, b=(x&7)+c, u=a*8+b; if(a<0||a>7||b<0||b>7||S.has(u)||X.at(p,u)>=0) continue; S.add(u); st.push(u); } } return S.size; }; return area(ok[0])%2===1&&area(ok[0])<=5&&area(t[0])%2===0; }),
 e4:endT(4),e5:endT(5),e6:endT(6),e7:endT(7),e8:endT(8),e9:endT(9),e10:endT(10),e11:endT(11)};
const LET=k=>k==='par'?'e':k[0];
// prepared positions: the side to move is the player
const wall=(p,c)=>{ let best=0; for(let i=2;i<6;i++) for(const h of [0,1]){ let run=0; for(let j=0;j<8;j++){ if(X.at(p,h?i*8+j:j*8+i)===c){ run++; best=Math.max(best,run); } else run=0; } } return best; };
const between=(v,a,b)=>v>=a&&v<=b, D={
 two:p=>between(X.empties(p),24,34)&&corners(p,p.side)===2&&!corners(p,p.side^1)&&between(deep(p),8,30),
 ahead:p=>between(X.empties(p),36,42)&&!corners(p,0)&&!corners(p,1)&&between(deep(p),7,16),
 swing:p=>between(X.empties(p),10,12)&&X.discs(p,p.side)+18<=X.discs(p,p.side^1)&&between(X.solve(p),6,24),
 hold:p=>between(X.empties(p),24,32)&&corners(p,p.side)===1&&!corners(p,p.side^1)&&[[0,1],[7,1],[0,8],[56,1]].some(([s,d])=>{ let n=0; for(let i=0;i<8;i++) if(X.at(p,s===7?7+i*8:s+i*d)===p.side) n++; return n>=5; })&&between(deep(p),6,22),
 down1:p=>between(X.empties(p),24,34)&&!corners(p,p.side)&&corners(p,p.side^1)===1&&between(deep(p),4,14),
 level:p=>between(X.empties(p),36,42)&&!corners(p,0)&&!corners(p,1)&&between(deep(p),-1.5,2),
 wall:p=>between(X.empties(p),24,36)&&wall(p,p.side^1)>=6&&corners(p,p.side)<=corners(p,p.side^1)&&between(deep(p),4,16),
 one:p=>between(X.empties(p),13,14)&&Math.abs(X.discs(p,0)-X.discs(p,1))<=6&&between(X.solve(p),2,4),
 down2:p=>between(X.empties(p),18,34)&&!corners(p,p.side)&&corners(p,p.side^1)===2&&between(deep(p),4,16),
 behind:p=>between(X.empties(p),36,42)&&!corners(p,0)&&!corners(p,1)&&between(deep(p),-9,-4),
 sweep:p=>{ const o=X.discs(p,p.side^1); if(o>9||X.empties(p)<10||X.empties(p)>40) return false; const f=(q,me,n)=>{ if(!X.discs(q,me^1)) return true; const l=X.legalMoves(q); if(!l.length||n<1) return false; if(q.side===me) return l.some(m=>{ const z=X.clonePos(q); X.makeMove(z,m); return f(z,me,n-1); }); return l.every(m=>{ const z=X.clonePos(q); X.makeMove(z,m); return f(z,me,n); }); }; return !f(p,p.side,1)&&f(p,p.side,3); }};
const want={f:3,c1:4,c2:6,c3:6,p1:3,p2:5,s:7,q:9,d:4,r:3,par:5,e4:4,e5:4,e6:1,e7:4,e8:4,e9:1,e10:4,e11:3}, got={}, pos={}; for(const k in want) got[k]=[];
const t0=Date.now(); let games=0; const open=()=>Object.keys(want).filter(k=>got[k].length<want[k]).concat(Object.keys(D).filter(k=>!pos[k]));
while(open().length&&Date.now()-t0<480e3){ games++; const p=X.startPos(8), need=open(), sw=need.includes('sweep')&&games%2, lv=sw?[5,1]:[2+Math.floor(rnd()*4),2+Math.floor(rnd()*4)]; let ply=0; const used=new Set();
  while(!X.gameStatus(p).over){ const k0=key(p); if(!seen.has(k0)&&X.legalMoves(p).length>1&&!used.has('x')) for(const k of X.shuffled(need,rnd)){ if(used.has(k)||(R[k]&&got[k].length>=want[k])||(D[k]&&pos[k])) continue; const n=(R[k]||D[k])(p); if(!n) continue; used.add(k); seen.add(k0); if(R[k]){ got[k].push(LET(k)+n.toString(36)+X.packPos(p)); used.add('x'); } else pos[k]=X.packPos(p); break; }
    if(used.has('x')&&rnd()<.15) used.delete('x'); const ms=X.legalMoves(p); X.makeMove(p,ply++<5||rnd()<.05?ms[Math.floor(rnd()*ms.length)]:X.computerMove(p,lv[p.side],rnd).move); } }
console.log('games',games,'missing',open(),Math.round((Date.now()-t0)/1000)+'s');
const nx={}; const take=(k,n)=>{ nx[k]=nx[k]||0; const o=got[k].slice(nx[k],nx[k]+n); nx[k]+=n; return o; };
const C=[{name:'Edge',xp:6,bonus:75},{name:'Corner',xp:10,bonus:150},{name:'Crown',xp:15,bonus:225}], L=[];
const add=(camp,n,o)=>L.push(Object.assign({id:'eck'[camp]+n,camp,n},o)), set=(name,puzzles,tip,x)=>Object.assign({name,type:'set',puzzles,tip},x||{}), last={last:1};
add(0,1,set('First Flips',take('f',3),'Trap a line of their discs between two of yours and they all flip. Lines count in all eight directions.'));
add(0,2,set('Take the Corner',take('c1',4),'A disc in a corner can never be flipped. When a corner is open to you, it\'s nearly always the move.'));
add(0,3,set('Last Four',take('e4',4),'Four squares left. Count each move to the end: only the final number matters.',last));
add(0,4,{name:'Small Board',type:'drill',size:6,strength:1,tip:'A quick game on the 6×6 board against Pebble. Corners matter even more here.'});
add(0,5,set('Danger Squares',take('s',3),'The squares beside an empty corner are dangerous. Pick a move that doesn\'t let them into a corner.'));
add(0,6,{name:'First Game',type:'game',strength:1,tip:'A full game against Pebble, who likes to flip as many discs as possible. Being ahead early means little: go for the corners.'});
add(0,7,{name:'Fewest Wins',type:'game',strength:1,twists:['few'],tip:'Everything is upside down: the player with the fewest discs wins. Give your discs away, and let them have the corners.'});
add(0,8,{name:'Two Corners',type:'drill',start:'two',strength:2,tip:'Two corners are already yours. Grow outward from them: discs joined to your corner along the edge can\'t be flipped.'});
add(0,9,set('Last Five',take('e5',4),'Five squares left. Try to be the one who plays last.',last));
add(0,10,{name:'Beside the Corner',type:'tech',tech:'corner',puzzles:take('s',4),tip:'Technique: the corner and its neighbours. A disc beside an empty corner often gives the corner away.'});
add(0,11,{name:'Ahead',type:'pos',start:'ahead',strength:2,tip:'You join a game with a better position. Keep it: play quiet moves and stay away from the corners\' neighbours.'});
add(0,12,{name:'Swing',type:'drill',start:'swing',strength:3,tip:'You\'re far behind in discs, and winning. The last moves flip whole lines.'});
add(0,13,set('Corner Mix',[...take('c1',0),...take('c2',4)],'Set up the corner: after your move, every reply should let you in.'));
add(0,14,{name:'No Help',type:'game',strength:2,twists:['noassist'],tip:'A game against Twig with no takebacks and no hints. Look at what each move gives them before you play it.'});
add(0,15,{name:'Edge Finale',type:'game',strength:3,final:1,tip:'The Edge campaign\'s finale: a full game against Lantern.'});
add(1,1,set('Quiet Moves',take('q',4),'The side with fewer moves is soon forced to play a bad one. Leave them as few as you can.'));
add(1,2,{name:'Steady',type:'game',strength:4,tip:'A full game against Brook, who looks three moves ahead. Keep your discs few and in the middle early on.'});
add(1,3,set('Last Seven',take('e7',4),'Seven squares left. A big flip now can be flipped back later.',last));
add(1,4,{name:'Hold the Edge',type:'drill',start:'hold',strength:4,tip:'You hold a corner and most of an edge. Those discs are safe for good, so use them to flip everything beside them.'});
add(1,5,set('Force a Pass',take('p1',3).concat(take('p2',1)),'If they can\'t flip anything, they have to pass, and you move again.'));
add(1,6,{name:'Midway',type:'game',strength:5,tip:'A full game against Falcon. Before you take an edge, check what it opens.'});
add(1,7,{name:'No Dots',type:'game',strength:3,twists:['nodots'],tip:'Legal moves aren\'t marked this time. Look along every line yourself.'});
add(1,8,{name:'Corner Down',type:'drill',start:'down1',strength:4,tip:'They already have a corner, but you have more moves. Keep them short of choices and take the others.'});
add(1,9,set('Last Eight',take('e8',4),'Eight squares left. Look for the areas where they can\'t play at all.',last));
add(1,10,{name:'More Moves',type:'tech',tech:'mobility',puzzles:take('q',4),tip:'Technique: having more moves than them. The best move is often the quiet one that opens nothing.'});
add(1,11,{name:'Level',type:'pos',start:'level',strength:4,tip:'An even position in the middle of a game. Whoever runs out of safe moves first will lose it.'});
add(1,12,{name:'Wall',type:'drill',start:'wall',strength:5,tip:'They\'ve built a long wall. A wall gives you moves and gives them none: break it one piece at a time.'});
add(1,13,set('Midgame Mix',[...take('c2',2),...take('p2',1),...take('q',1),...take('r',1)],'A mix of corners, passes, quiet moves and rescues. Read each objective first.'));
add(1,14,{name:'Six by Six',type:'game',size:6,strength:5,twists:['six','noassist'],tip:'The 6×6 board against Falcon, with no takebacks and no hints. The end comes quickly.'});
add(1,15,{name:'Corner Finale',type:'game',strength:5,final:1,tip:'The Corner campaign\'s finale: a full game against Falcon.'});
add(2,1,set('Tight Corners',take('c3',4),'A corner in three. Each move has to leave them no way out.'));
add(2,2,{name:'Iron',type:'game',strength:6,tip:'A full game against Tower, who plays the last ten squares perfectly. Build your lead before then.'});
add(2,3,set('Last Ten',take('e10',4),'Ten squares left. Find the move that keeps the win, then find it again.',last));
add(2,4,{name:'One Disc',type:'drill',start:'one',strength:6,margin:4,tip:'Nearly level, with a winning line in it. Count the empty areas and plan to play last in each.'});
add(2,5,set('Double Pass',take('d',4),'Leave them stuck twice in a row: two passes, three moves for you.'));
add(2,6,{name:'Tower',type:'game',strength:6,twists:['shuffled'],tip:'The first eight moves are already played, from a shuffled opening. No book will help here.'});
add(2,7,{name:'Upside Down',type:'game',strength:5,twists:['few'],tip:'The fewest discs win, against Falcon. Avoid the edges: safe discs are the last thing you want.'});
add(2,8,{name:'Two Down',type:'drill',start:'down2',strength:5,tip:'They hold two corners. It can still be won: keep the move, and take everything around what they have.'});
add(2,9,set('Last Eleven',take('e11',3),'Eleven squares left. Look for passes: a move they can\'t answer is worth two.',last));
add(2,10,{name:'Last Word',type:'tech',tech:'parity',puzzles:take('par',4),tip:'Technique: getting the last move in each area. An area with an odd number of empty squares suits the side that plays there first.'});
add(2,11,{name:'Behind',type:'pos',start:'behind',strength:5,tip:'You start with the worse position against Falcon. Make it complicated, and leave as few safe moves as you can.'});
add(2,12,{name:'Clean Sweep',type:'drill',start:'sweep',strength:6,wipe:1,tip:'They have only a few discs left. Win, and for the third star, leave them with none at all.'});
add(2,13,set('Master Mix',[...take('c3',2),...take('p2',1),...take('r',1),...take('par',1)],'Corners, passes, rescues and endings, all at full strength.'));
add(2,14,{name:'Blindfold',type:'game',strength:6,twists:['nodots','noassist'],tip:'No dots, no takebacks and no hints, against Tower.'});
add(2,15,{name:'Crown Finale',type:'game',strength:7,final:1,tip:'The last finale: a full game against Sage, who thinks for a second and never slips at the end.'});
// drills and positions: play them out with the engine
const med=a=>a.slice().sort((x,y)=>x-y)[a.length>>1];
for(const l of L){ if(l.type!=='drill'&&l.type!=='pos') continue; if(l.start) l.start=pos[l.start]; const ms=[]; for(let g=0;g<7;g++){ const p=l.start?X.unpackPos(l.start):X.startPos(l.size||8), me=l.start?p.side:g%2; while(!X.gameStatus(p).over) X.makeMove(p,p.side===me?X.think(p,{depth:7,exact:12,fresh:true}).move:X.computerMove(p,l.strength,rnd).move); const s=X.gameStatus(p); ms.push(s.winner===me?s.margin:-s.margin); }
  l.engine=med(ms); if(l.type==='drill'&&!l.wipe) l.margin=Math.max(2,2*Math.floor(l.engine/4)); console.log(l.id,l.name,'v',l.strength,'engine margins',ms.sort((a,b)=>a-b).join(' '),'target',l.margin||''); }
for(const l of L) if((l.puzzles&&l.puzzles.length<3)||(l.puzzles&&l.puzzles.some(x=>!x))) console.log('SHORT',l.id,l.puzzles.length);
fs.writeFileSync(path.join(__dirname,'..','src','levels.js'),`// Generated by tools/build_levels.js. Do not edit by hand.\n// The 45 campaign levels. Puzzles are codes (kind, n, packed position); start is a packed position with the player to\n// move; margin is a drill's third-star target; engine is what our engine wins by from there (not shown to players).\nconst CAMPS=${JSON.stringify(C)};\nconst LEVELS=[\n${L.map(l=>' '+JSON.stringify(l)).join(',\n')}];\n`); console.log('levels',L.length);
