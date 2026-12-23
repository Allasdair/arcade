// node tests/run.js [part …]   Parts, which can run side by side: rules bank1 bank2 bank3 engine play core (bank = all three). All of them when none is named.
// rules: perft, hand-made positions, draws, notation, Giveaway, the endgame table against a plain search
// bank: every puzzle proved again, every explanation checked, the campaign's sets · engine: legal moves, slices, analysis
// play: strength order, and every drill won within par · core: Daily, campaign, 2-Player codes, saves, the Arcade contract
const fs=require('fs'), path=require('path');
const {load,ok,eq,res}=require('./lib.js');
const X=load(), t0=Date.now(), PARTS=process.argv.slice(2), want=k=>!PARTS.length||PARTS.includes(k);
const sec=n=>console.log(`- ${n}`), SLICE_MS=6.5;
const S0=path.join(__dirname,'..','src'), SRC=fs.readFileSync(path.join(S0,'app.html'),'utf8'), ALLSRC=SRC+fs.readdirSync(S0).filter(f=>f.endsWith('.js')).map(f=>fs.readFileSync(path.join(S0,f),'utf8')).join('\n');
const ids=p=>X.legalMoves(p).map(m=>m.id).sort(), mv=(p,id)=>{ const m=X.byId(p,id); if(!m) throw new Error('no move '+id+' in '+X.toFEN(p)); return m; };
const randomGame=(seed,n,give)=>{ const p=X.fromFEN(X.START_FEN,give), r=X.rngFor(seed), moves=[]; while(moves.length<n&&!X.gameStatus(p).over){ const ms=X.legalMoves(p), m=ms[Math.floor(r()*ms.length)]; moves.push(m.id); X.makeMove(p,m); } return {p,moves}; };

if(want('rules')){
sec('perft (reference numbers)');
{ const N=[7,49,302,1469,7361,36768,179740,845931,3963680], p=X.fromFEN(X.START_FEN);
  for(let d=1;d<=9;d++) eq(X.perftFast(p.b[0],p.b[1],p.k,p.side,d,0),N[d-1],`perft ${d}`); for(let d=1;d<=6;d++) eq(X.perft(p,d),N[d-1],`perft ${d}, the generator the page plays with`); eq(X.toFEN(p),X.START_FEN,'position restored'); }
sec('hand-made positions');
{ const P=(f,g)=>X.fromFEN(f,g);
  eq(ids(P('B:W18:B14,1')),['14x23'],'a jump is compulsory'); eq(ids(P('B:W18,27:B14')),['14x23x32'],'a jump must be finished');
  eq(ids(P('B:W6,7:B1,3')).length,2,'free choice between jumps'); { const p=P('B:W18,17,25:B14'); ok(ids(p).includes('14x23')&&ids(p).includes('14x21x30'),'the shorter jump is allowed too: '+ids(p).join(' ')); }
  { const p=P('B:W26,27:B22'), m=X.legalMoves(p)[0]; eq([m.id,m.crown],['22x31',true],'crowning ends the move: no jump back over 27'); }
  { const p=P('B:W26,27:BK22'); ok(ids(p).some(i=>i.startsWith('22x31x24')),'a king carries on from the same square'); }
  eq(ids(P('B:W10:BK15')),['15x6'],'a king jumps backwards'); ok(!ids(P('B:W10:B15')).some(i=>i.includes('x')),'a man doesn\'t');
  { const p=P('B:W9,10,17,18:BK6'); const c=ids(p); ok(c.some(i=>i.split('x').length===5&&i.startsWith('6x')&&i.endsWith('x6')),'a king can go round and land where it started: '+c.join(' ')); }
  { const p=P('W:W32:B28,27,24,23,19'); ok(X.legalMoves(p).length===0||ids(p).length>0,'dense position generates'); }
  eq(X.gameStatus(P('W:W29:B25,22')).winner,0,'a side with no move loses'); eq(X.gameStatus(P('W:W:B1')).winner,0,'a side with no pieces loses');
  eq(X.gameStatus(P('W:W29:B25,22',true)).winner,1,'Giveaway: no move wins'); eq(X.gameStatus(P('W:W:B1',true)).winner,1,'Giveaway: no pieces wins');
  { const p=P(X.START_FEN,true); ok(X.evaluate(p.b[0],p.b[1],p.k,0)!==undefined,'Giveaway evaluates'); const q=P('B:W18:B14,1',true); eq(ids(q),['14x23'],'Giveaway keeps compulsory jumps'); } }
sec('draws');
{ const p=X.fromFEN('B:WK32:BK1'); for(const m of ['1-6','32-27','6-1','27-32','1-6','32-27','6-1','27-32']) X.makeMove(p,mv(p,m)); eq(X.gameStatus(p).reason,'repetition','the same position three times');
  const q=X.fromFEN('B:WK32,21:BK1,12'); q.half=79; X.makeMove(q,mv(q,'1-6')); eq(X.gameStatus(q).reason,'forty','40 moves each without a jump or a man moved'); const z=X.fromFEN('B:WK32,21:BK1,12'); z.half=79; X.makeMove(z,mv(z,'12-16')); eq([X.gameStatus(z).over,z.half],[false,0],'moving a man starts the count again');
  ok(X.acceptsDraw(40,10)&&!X.acceptsDraw(39,0)&&!X.acceptsDraw(60,80),'draw offers: from move 20, when level'); }
sec('notation');
{ let bad=0, n=0; for(let g=0;g<60;g++){ const {moves}=randomGame('note'+g,150), p=X.fromFEN(X.START_FEN); for(const id of moves){ const L=X.legalMoves(p), notes=L.map(m=>X.toNote(p,m,L)); n+=L.length; if(new Set(notes).size!==L.length) bad++; L.forEach((m,i)=>{ if(X.fromNote(p,notes[i],L)!==m||X.fromNote(p,m.id,L)!==m) bad++; }); if(X.toFEN(X.fromFEN(X.toFEN(p)))!==X.toFEN(p)) bad++; X.makeMove(p,X.byId(p,id,L)); } }
  eq(bad,0,`${n} moves written, read back and told apart; positions round-trip`); const p=X.fromFEN(X.START_FEN); eq([X.fromNote(p,'11 15').id,X.fromNote(p,'11-30')],['11-15',null],'typed moves'); }
sec('endgame table against a plain search');
{ X.egEnsure(); const r=X.rngFor('eg'), rnd=n=>Math.floor(r()*n); let bad=0, n=0, chk=0, deep=0;
  const pos=()=>{ const k=2+rnd(2), at=new Set(); while(at.size<k) at.add(rnd(32)); const b=[0,0]; let kg=0; [...at].forEach((i,j)=>{ const c=j<2?j:rnd(2); b[c]|=1<<i; if(rnd(2)||(c===0?i>27:i<4)) kg|=1<<i; }); return X.mkPos(b[0],b[1],kg,rnd(2)); };
  const val=p=>X.legalMoves(p).length?X.egProbe(p.b[p.side],p.b[p.side^1],p.k,p.side):1; // 0 draw, odd lost (1 = now), even won
  for(let i=0;i<20000;i++){ const p=pos(), v=val(p), ms=X.legalMoves(p); if(!ms.length) continue; const kids=ms.map(m=>{ X.makeMove(p,m); const w=p.b[p.side]?val(p):1; X.unmakeMove(p); return w; }); n++;
    const lost=kids.filter(w=>w&1), want=lost.length?Math.min(...lost)+1:kids.every(w=>w)?Math.max(...kids)+1:0; if(v!==want) bad++; }
  eq(bad,0,`${n} positions agree with their own replies one move on`);
  bad=0; for(let i=0;i<4000&&deep<250;i++){ const p=pos(), v=val(p); if(X.legalMoves(p).length<2||v===0||v>8) continue; deep++; X.ttClear(); const s=X.think(p,{depth:10,egt:false}).score; const w=(v&1)?-X.MATE+v-1:X.MATE-v+1; if(s!==w){ bad++; } } eq(bad,0,`${deep} short wins and losses: a plain search finds the same length`);
  bad=0; for(let i=0;i<300&&chk<80;i++){ const p=pos(); if(val(p)!==0||X.legalMoves(p).length<2) continue; chk++; X.ttClear(); if(Math.abs(X.think(p,{depth:11,egt:false}).score)>=X.MATE_IN) bad++; } eq(bad,0,`${chk} draws: a plain search finds no win`); } }

const SH=[1,2,3].filter(k=>want('bank')||PARTS.includes('bank'+k));
if(SH.length){
sec('puzzles');
{ X.egEnsure(); const all=X.puzList(), day=[0,1,2,3,4,5,6].flatMap(w=>X.puzDaily(w)); eq(all.length,1400,'1,400 Classic puzzles'); eq(day.length,1092,'1,092 Daily puzzles');
  const bad=[], easy=[], line=[], facts=[]; let nf=0; const tf=(t,...a)=>t.replace(/\{(\d)\}/g,(_,n)=>a[n]);
  for(const z of [...all,...day].filter((_,i)=>SH.includes(i%3+1))){ const p=X.fromFEN(z.fen), goal={k:z.k,g:z.g}, ms=X.legalMoves(p); let L;
    if(z.k==='save'){ L=z.line; const q=X.clonePos(p); L.forEach((id,i)=>{ if(i%2===0){ for(const m of X.legalMoves(q)){ X.makeMove(q,m); const e=X.egLook(q), keep=m.id===id; if(!e||(keep?e.win!==null:e.win!==true)) bad.push(z.id+' '+m.id); X.unmakeMove(q); } } X.makeMove(q,mv(q,id)); }); }
    else { X.SR.slice=Infinity; const r=X.solve(p,goal,z.n); if(r.n!==z.n) bad.push(`${z.id} ${z.k}: proved ${r.n}, says ${z.n}`); if(X.workingMoves(p,goal,z.n).length>=ms.length) easy.push(z.id); L=X.solutionLine(p,goal,z.n); if(!L||!L.length) line.push(z.id); }
    // the explanation: every sentence filled in, and the counts it states are the ones on the board
    const ids=(L||[]).map(x=>x.id||x), e=X.explainLine(z,ids); if(!e.steps.length) facts.push(z.id+' empty'); for(const st of e.steps){ nf+=st.facts.length; const t=X.stepText(st,tf); if(!t||/undefined|NaN|\{/.test(t)) facts.push(z.id); const q=X.fromFEN(z.fen); for(let i=0;i<st.ply;i++) X.makeMove(q,mv(q,ids[i])); const m=mv(q,ids[st.ply]);
      for(const f of st.facts){ let good=true; X.makeMove(q,m); const rs=X.legalMoves(q); const nxt=r=>{ X.makeMove(q,r); const b=Math.max(0,...X.legalMoves(q).map(x=>x.n)); X.unmakeMove(q); return b; };
        if(f.k==='take') good=m.n===f.a[0]; else if(f.k==='take1') good=m.n===1; else if(f.k==='crown') good=!!m.crown; else if(f.k==='block') good=!rs.length&&q.b[q.side]!==0; else if(f.k==='last') good=q.b[q.side]===0; else if(f.k==='offer1'||f.k==='offer') good=rs.length>0&&rs.every(r=>r.n>0)&&Math.max(...rs.map(r=>r.n))===(f.a[0]||1); else if(/^(back|lose)/.test(f.k)) good=rs.length>0&&Math.min(...rs.map(nxt))===(f.a[0]||1);
        X.unmakeMove(q); if(f.k==='only') good=X.legalMoves(q).length===1; if(!good) facts.push(z.id+' '+st.note+' '+f.k); } } }
  eq(bad.slice(0,5),[],'every puzzle proved again, at exactly its stated length'); eq(easy.slice(0,5),[],'every puzzle has a wrong first move'); eq(line.slice(0,5),[],'every puzzle has a full solution line'); eq(facts.slice(0,5),[],`${nf} statements about the solutions all hold`);
  const seen=new Set(all.map(z=>z.id)); eq(seen.size,all.length,'no repeated Classic puzzle'); ok(day.every(z=>!seen.has(z.id))&&new Set(day.map(z=>z.id)).size===day.length,'Daily puzzles never appear in Classic, or twice');
  ok(X.PUZ_BANDS.every(b=>all.filter(z=>X.bandOf(z.rating)===b[0]).length>=100),'every difficulty has at least 100 puzzles'); ok(X.PUZ_THEME_UI.every(t=>all.filter(z=>z.k===t[0]).length>=50),'every theme has at least 50');
  const KB=(X.PUZ_C.length+X.PUZ_D.join('').length)/1024; ok(KB<120,`the bank is ${KB.toFixed(0)} KB (< 120)`); for(const z of all.slice(0,300)) if(X.encodePuzzle(Object.assign({score:z.rating},z)).length<10) ok(false,'encode'); }
sec('campaign sets');
{ for(const L of X.LEVELS) if(L.puzzles) ok(L.puzzles.length>=3&&L.puzzles.length<=5&&L.puzzles.every(id=>X.puzById(id)),`${L.id}: ${L.puzzles.length} puzzles, all in the bank`); const u=X.LEVELS.flatMap(L=>L.puzzles||[]); eq(new Set(u).size,u.length,'no puzzle used twice');
  for(const t of Object.values(X.TECH)){ const p=X.fromFEN(t.fen); for(const id of t.line) X.makeMove(p,mv(p,id)); ok(true,'technique diagram plays legally'); } }
sec('openings');
{ const g=X.OPENINGS; eq(new Set(g).size,g.length,`${g.length} different three-move openings`); let bad=0; for(const o of g){ const p=X.fromFEN(X.START_FEN); for(const id of o.split(' ')) X.makeMove(p,mv(p,id)); if(X.gameStatus(p).over||X.count(p,0)<9) bad++; } eq(bad,0,'all legal'); } }

if(want('engine')){
sec('legal moves and slices');
{ let bad=0; X.egEnsure(); for(let g=0;g<14;g++){ const p=X.fromFEN(X.START_FEN,g%4===3), r=X.rngFor('legal'+g); for(let i=0;i<160&&!X.gameStatus(p).over;i++){ const m=X.computerMove(p,1+(g+i)%5,r).move; if(!X.legalMoves(p).some(x=>x.id===m.id)){ bad++; break; } X.makeMove(p,X.byId(p,m.id)); } } eq(bad,0,'the computer never plays an illegal move (American rules and Giveaway)');
  const times=[]; for(const f of [X.START_FEN,'B:W17,19,21,22,26,27,29,30,32:B4,5,6,7,8,10,11,13,14','W:WK3,K7,22,25:BK30,12,16,K24']){ X.ttClear(); const g=X.thinkGen(X.fromFEN(f),{time:1500}); let r; do{ const a=performance.now(); X.SR.slice=a+SLICE_MS; r=g.next(); times.push(performance.now()-a); }while(!r.done); }
  times.sort((a,b)=>a-b); const p99=times[Math.floor(times.length*.99)]; ok(p99<8.5,`search slices: 99% under 8.5 ms (${p99.toFixed(1)} ms, ${times.length} slices)`); ok(times[times.length-1]<25,`worst slice ${times[times.length-1].toFixed(1)} ms`);
  const p=X.fromFEN(X.START_FEN), one=new Set(); for(let i=0;i<30;i++) one.add(X.computerMove(p,5,X.rngFor('v'+i)).move.id); ok(one.size>=3,`the computer varies its first move: ${[...one].join(' ')}`);
  // two unfinished searches swapped back and forth give what they give alone
  const A=X.fromFEN('B:W17,19,21,22,26,27,29,30,32:B4,5,6,7,8,10,11,13,14'), alone=(X.ttClear(),X.think(A,{depth:9})); X.ttClear(); const g=X.thinkGen(A,{depth:9}); let r; X.SR.slice=0; r=g.next(); while(!r.done){ const sc=X.saveScratch(), sr=Object.assign({},X.SR); X.runGen(X.solveGen(X.fromFEN('B:W6,18,20,24:B4,8,12,17'),{k:'shot',g:1},4)); X.loadScratch(sc); Object.assign(X.SR,sr); X.SR.slice=performance.now()+3; r=g.next(); } eq([r.value.move.id,r.value.score],[alone.move.id,alone.score],'a search interrupted by another gives the same answer'); }
sec('analysis');
{ const g=X.gameNew({moves:randomGame('an',46).moves}), a={evals:[]}, NM=g.moves.length, A=X.runGen(X.analyseGen(g,a,{depth:7})); X.ttClear(); X.computerMove(X.fromFEN(X.START_FEN),5,X.rngFor('x')); const B=X.runGen(X.analyseGen(g,{evals:[]},{depth:7})); eq(JSON.stringify(A),JSON.stringify(B),'the same game always gets the same review'); eq([A.moves.length,A.graph.length],[NM,NM+1],'every move reviewed');
  const c={evals:[]}, it=X.analyseGen(g,c,{depth:7}); X.SR.slice=Infinity; for(let k=0;k<9;k++) it.next(); const sv=JSON.parse(JSON.stringify(c)); ok(sv.evals.length>0&&sv.evals.length<NM+1,'partial review saved'); eq(JSON.stringify(X.runGen(X.analyseGen(g,sv,{depth:7}))),JSON.stringify(A),'and it carries on where it stopped');
  ok(A.moves.some(m=>['mistake','blunder','missed'].includes(m.cls)),'random play shows mistakes'); ok(A.acc.every(v=>v>=0&&v<75),`random play scores low (${A.acc.join('%, ')}%)`);
  const o=X.gameNew({open:0,moves:X.openMoves(0).concat(['22-18'].filter(()=>0))}); const p=X.posAt(o); o.moves.push(X.legalMoves(p)[0].id); const O=X.runGen(X.analyseGen(o,{evals:[]},{depth:5})); ok(O.moves.slice(0,3).every(m=>m.cls==='open'||m.cls==='forced'),'a drawn opening isn\'t judged');
  const best=X.gameNew(), q=X.fromFEN(X.START_FEN); for(let i=0;i<24;i++){ X.ttClear(); const m=X.think(q,{depth:9}).move; best.moves.push(m.id); X.makeMove(q,m); } const T=X.runGen(X.analyseGen(best,{evals:[]})); ok(T.acc.every(v=>v>=85),`the engine's own moves score high (${T.acc.join('%, ')}%)`); } }

if(want('play')){
sec('strength order'); X.egEnsure();
for(const [lo,hi] of [[1,3],[2,4],[3,5]]){ let sc=0; const N=10; for(let g=0;g<N;g++){ const p=X.fromFEN(X.START_FEN), r=X.rngFor('ord'+lo+g), hd=g%2===0; X.ttClear(); let st; for(let i=0;i<240&&!(st=X.gameStatus(p)).over;i++) X.makeMove(p,X.computerMove(p,(p.side===0)===hd?hi:lo,r).move); sc+=!st.over||st.winner==null?.5:(st.winner===0)===hd?1:0; } ok(sc/N>=.6,`strength ${hi} beats strength ${lo} (${sc}/${N})`); }
sec('every drill and position game can be won within its par');
for(const L of X.LEVELS.filter(L=>L.type==='drill'||L.type==='pos')){ let best=999; for(let t=0;t<3&&best>L.par;t++){ const p=X.fromFEN(L.fen), me=p.side; let n=0, st; X.ttClear(); while(!(st=X.gameStatus(p)).over&&n<=L.par){ const m=p.side===me?X.think(p,{time:L.type==='pos'?250:120,hard:600,egt:true}).move:X.computerMove(p,L.strength,X.rngFor(L.id+t+'|'+p.ply)).move; if(p.side===me) n++; X.makeMove(p,m); } if(st.over&&st.winner===me) best=n; } ok(best<=L.par,`${L.id} ${L.name}: won in ${best} (par ${L.par})`); } }

if(want('core')){
sec('Daily');
{ const at=i=>new Date(Date.UTC(2026,11,20+i)).toISOString().slice(0,10), fp=[]; const KIND=[null,['shot',2],['crown'],['shot',3],['trap'],['end'],['shot',4]];
  for(let i=0;i<120;i++){ const d=at(i), z=X.dailyPuzzle(d), k=KIND[X.weekdayOf(d)]; fp.push(z.id); ok(k?z.k===k[0]&&(!k[1]||z.n===k[1]):z.k==='shot'||z.k==='save',`${d}: ${z.k} in ${z.n}`); } eq(new Set(fp).size,120,'120 days without a repeat');
  const Y=load(); eq(fp.slice(0,40),Array.from({length:40},(_,i)=>Y.dailyFingerprint(at(i))),'the same date gives the same puzzle in a fresh copy');
  const f=path.join(__dirname,'daily_pins.json'); if(process.env.PIN) fs.writeFileSync(f,JSON.stringify(Object.fromEntries([0,1,2,3,4,5,6,30,90,200,400].map(i=>[at(i),X.dailyFingerprint(at(i))])),null,1)); for(const [d,id] of Object.entries(JSON.parse(fs.readFileSync(f,'utf8')))) eq(X.dailyFingerprint(d),id,`pinned ${d}`);
  const S=X.defSave(); eq(X.dailyResult(S,at(3),true,0,0,48000,at(3)).xp,40,'Daily XP doubles on its own day'); eq(X.dailyResult(S,at(3),true,0,0,1,at(3)),null,'one scored attempt'); eq(X.dailyResult(X.defSave(),at(2),true,0,0,1,at(3)).xp,20,'20 on a later day');
  const line=X.shareLine(at(5),true,3,true,48000); ok(/^Checkers Daily · Fri 25 Dec · ★★★/.test(line)&&!/\d+[-x]\d+/.test(line),'share line gives no moves away: '+line);
  const T=X.defSave(); for(let i=0;i<7;i++) X.dailyResult(T,at(1+i),true,0,0,1000,'x'); eq(T.dstreak.cur,7,'Daily streak'); ok(X.checkAch(T,{mode:'daily'}).includes('dweek'),'Full Week'); }
sec('campaign');
{ const LV=X.LEVELS; eq(LV.length,45,'45 levels'); eq(X.CAMPS.map(c=>c.name),['Man','King','Master'],'three campaigns');
  for(const c of [0,1,2]){ const l=LV.filter(L=>L.camp===c); ok([4,8,12].every(n=>l[n-1].type==='drill'),`campaign ${c}: drills at 4, 8, 12`); eq(l[9].type,'tech',`campaign ${c}: technique at 10`); eq(l[14].type,'game',`campaign ${c}: finale`); } eq([15,30,45].map(n=>LV[n-1].strength),[3,5,7],'finales against 3, 5 and 7'); ok(LV[44].drawOk,'a draw clears the last finale');
  for(const L of LV){ if(L.fen){ const p=X.fromFEN(L.fen); ok(X.legalMoves(p).length>0&&!X.gameStatus(p).over&&L.par>0,`${L.id}: legal start, par ${L.par}`); } if(L.goal==='give') ok(L.par>0,`${L.id}: Giveaway par`); eq(X.levelStarText(L).length,3,`${L.id}: three star goals`); }
  const S=X.defSave(); ok(X.unlocked(S,LV[0])&&!X.unlocked(S,LV[1])&&!X.campOpen(S,1),'only level 1 is open'); let r=X.campaignResult(S,LV[0],{cleared:true,s2:false,s3:true}); eq([r.earned,r.xp],[[1,0,1],12],'6 XP a star'); r=X.campaignResult(S,LV[0],{cleared:true,s2:true,s3:false}); eq([r.fresh,X.campStars(S,'m1')],[[1],3],'stars build up over attempts'); ok(X.unlocked(S,LV[1]),'clearing opens the next level');
  for(const L of LV.filter(L=>L.camp===0)) X.campaignResult(S,L,{cleared:true,s2:true,s3:true}); ok(X.campOpen(S,1),'level 15 opens the next campaign'); const g=LV.find(L=>X.accLevel(L)&&L.camp===1), Z=X.defSave(); X.campaignResult(Z,g,{cleared:true,s2:true,s3:false}); ok(X.campaignAccStar(Z,g,80)&&X.campStars(Z,g.id)===3,'the accuracy star arrives with the review'); eq(X.starUnlocks().map(u=>u.stars),[30,75,135],'star rewards at 30, 75 and 135'); }
sec('2-Player codes');
{ const mk=o=>Object.assign({id:[1,2,3,4,5,6],open:-1,give:false,p0light:false,names:['Ana','Ben'],avs:[3,7],moves:['11-15','22-18','15x22'],end:0,offer:false},o), L0={games:[],deleted:[]};
  const code=X.encodeGame(mk()), d=X.decodeGame(`Here: ${code} :)`); eq([d.moves,d.names,d.avs,d.id],[['11-15','22-18','15x22'],['Ana','Ben'],[3,7],'010203040506'],'round trip'); const n=X.encodeGame(mk({avs:[0,0]})); ok(n.length<code.length&&X.decodeGame(n).avs.join()==='0,0','no avatar bytes when there are none');
  const o=X.decodeGame(X.encodeGame(mk({open:12,give:true,p0light:true,moves:[],end:1,offer:true}))); eq([o.open,o.give,o.p0light,o.end,o.offer],[12,true,true,1,true],'opening, Giveaway, sides, resignation and draw offer travel');
  const lg=randomGame('long',300), lc=X.encodeGame(mk({moves:lg.moves})); eq(X.decodeGame(lc).moves,lg.moves,`a ${lg.moves.length}-move game round-trips (${lc.length} characters)`);
  let slip=0; for(let i=5;i<code.length;i++){ const b=code.slice(0,i)+(code[i]==='A'?'B':'A')+code.slice(i+1); if(X.importCheck(b,L0).ok) slip++; } ok(slip<=1,`a damaged code is refused (${slip} of ${code.length-5} slipped through)`); eq(X.importCheck('hello',L0).why,'nocode','text without a code');
  const b=[1,1,2,3,4,5,6,0,0,1,65,1,66,0,1,250], ck=X.fnv16(b); b.push(ck>>8,ck&255); eq(X.importCheck('CKF1.'+X.toB64U(Uint8Array.from(b)),L0).why,'invalid','an illegal move is refused');
  const j=X.importCheck(X.encodeGame(mk({moves:['11-15']})),L0); ok(j.ok&&j.isNew&&j.me===1,'joining'); eq(X.importCheck(X.encodeGame(mk({moves:['11-15','22-18']})),L0).why,'notyours','not your turn'); const have=Object.assign(mk(),{id:'010203040506',me:1});
  eq(X.importCheck(X.encodeGame(mk({moves:['11-15']})),{games:[have],deleted:[]}).why,'older','an older code'); eq(X.importCheck(code,{games:[have],deleted:[]}).why,'same','the same code twice'); eq(X.importCheck(code,{games:[],deleted:['010203040506']}).why,'deleted','a deleted game');
  const S=X.defSave(); ok(X.tpCount(S,{id:'a',mode:'code',me:0,p0light:false},{over:true,winner:0})&&!X.tpCount(S,{id:'a',mode:'code',me:0,p0light:false},{over:true,winner:0}),'a win counts once'); ok(!X.tpCount(S,{id:'b',mode:'local',me:null},{over:true,winner:0}),'pass-and-play counts nothing'); }
sec('saves, XP, achievements');
{ const S=X.loadSave(JSON.stringify({v:1,xp:120,rec:{wins:3}})); ok(S.xp===120&&S.rec.wins===3&&S.rec.puzSolved===0&&S.prefs&&S.tp&&Array.isArray(S.anq),'an old save gains new fields'); ok(X.loadSave('{broken').xp===0,'a broken save starts fresh');
  for(let l=2;l<=10;l++) ok(X.rewardsAt(l).length>0,`level ${l}: ${X.rewardsAt(l).join(', ')}`); eq([X.classicXP(4,'win',false),X.classicXP(4,'draw',false),X.classicXP(4,'win',true),X.classicXP(4,'loss',false)],[25,13,13,0],'XP for games'); const H=X.defSave(); H.hints=0; X.refreshHints(H,'2026-12-25'); eq(H.hints,X.HINT_CAP,'hints refill daily'); eq(JSON.stringify([X.gameStars(true,false,80),X.gameStars(true,true,null),X.puzzleStars(true,1,1)]),'[[1,1,1],[1,0,0],[1,0,0]]','stars');
  const G=X.defSave(); X.recordGame(G,{level:3,colour:0,result:'win'}); X.recordGame(G,{level:3,colour:0,result:'win'}); X.recordGame(G,{level:3,colour:1,result:'loss'}); eq([G.rec.by['3|d'].w,G.rec.bestStreak,G.rec.streak],[2,2,0],'records'); const Q=X.defSave(); let xp=0; for(let i=0;i<20;i++) xp+=X.recordPuzzle(Q,X.puzList()[0],true,0,0,'2026-12-25').xp; eq(xp,30,'puzzle XP stops at 30 a day');
  const win=(fen,moves,o)=>X.checkAch(X.defSave(),Object.assign({mode:'classic',won:true,level:4,colour:0,g:X.gameNew({fen,moves})},o)); ok(win('B:W6,15,24,32:B1',['1x10x19x28']).includes('triple'),'three pieces in one move'); ok(X.checkAch(X.defSave(),{mode:'classic',won:true,level:4,colour:0,g:X.gameNew({fen:'B:W18:B14',moves:['14x23'],give:true})}).includes('giveall'),'a Giveaway win'); ok(!win('B:W18:B14',['14x23']).includes('beat4'),'a drill doesn\'t count as beating a level');
  const B=X.defSave(); B.xp=999; eq(X.parseBackup('x '+X.backupPlain(B)).xp,999,'backup round trip'); eq(X.parseBackup('nope'),null,'not a backup'); ok(X.COS_KINDS.every(([k])=>X.owned(X.defSave(),X.COS[k][0])),'every default is owned'); ok(X.ACH.every(a=>!a.reward||X.COS_KINDS.some(([k])=>X.COS[k].some(it=>it.req===a.id))),'every achievement reward exists'); eq(new Set(X.ACH.map(a=>a.id)).size,X.ACH.length,`${X.ACH.length} achievements`); }
sec('Arcade contract');
{ const st=new Map([['arcade.v1',JSON.stringify({set:{appearance:'dark',sfx:false,lang:'de',cb:true},name:'Zoe'})]]), P=X.applyShared(X.defSave(),X.readArcade({get:k=>st.get(k)})); eq([P.appearance,P.sfx,P.lang,P.name,P.cb],['dark',false,'de','Zoe',true],'shared settings');
  const sm=X.summary(X.defSave()); for(const k of ['v','game','ver','level','maxLevel','xp','xpLevel','xpNext','ach','hi','last']) ok(k in sm,`summary has ${k}`); eq([sm.game,sm.maxLevel,sm.ach.length],['checkers',10,X.ACH.length],'summary');
  const keys=[...ALLSRC.matchAll(/store\.(?:get|set)\(\s*'([^']+)'/g)].map(m=>m[1]).concat([X.KEY,X.SUMKEY]); ok(keys.every(k=>k.startsWith('checkers.')||k==='arcade.summary.checkers'||k==='arcade.v1'),`keys: ${[...new Set(keys)].join(', ')}`); ok(!/store\.set\(\s*ARCADE_KEY/.test(ALLSRC),'arcade.v1 is never written');
  ok(/ARCADE_HOME='\.\.\/index\.html'/.test(SRC)&&/ARCADE_PREFS='\.\.\/index\.html#prefs'/.test(SRC),'ARCADE_HOME and ARCADE_PREFS'); ok(/function leaveTo\(url\)\{[^}]*location\.replace\(url\)/.test(SRC)&&!/location\.href\s*=|location\.assign\(/.test(SRC),'leaves with location.replace'); ok(/location\.hash==='#game-settings'/.test(SRC)&&/id="arcadeBtn"/.test(SRC)&&/id="settingsBtn"/.test(SRC),'#game-settings and the buttons');
  ok(!/serviceWorker/.test(ALLSRC),'no service worker'); ok(!/https?:\/\/(?!www\.w3\.org)/.test(ALLSRC),'no outside addresses'); ok(!/[Ll]ichess|[Cc]hess/.test(ALLSRC),'nothing left over from Chess'+(ALLSRC.match(/.{20}[Cc]hess.{20}/)||''));
  const sw=ALLSRC.split('\n').map((l,i)=>[l.replace(/'(?:[^'\\]|\\.)*'|"(?:[^"\\]|\\.)*"|`(?:[^`\\]|\\.)*`/g,"''"),i]).filter(([l])=>{ const k=l.search(/(^|[^:])\/\/ /); return k>=0&&/[;{}]\s*(let|const|try|if|for|return|function)\b/.test(l.slice(k)); }); eq(sw.map(x=>x[1]),[],'no code hidden after a // comment');
  const D=path.join(__dirname,'..','dist','checkers','index.html'); if(fs.existsSync(D)){ const h=fs.readFileSync(D,'utf8'); ok(/Content-Security-Policy/.test(h)&&/default-src 'self'/.test(h),'the page carries its security policy'); ok(h.length<500*1024,`the Arcade page is ${Math.round(h.length/1024)} KB (< 500)`); } } }

const {pass,fail}=res(); console.log(`\n${PARTS.join(' ')||'all'}: ${pass} passed, ${fail} failed (${((Date.now()-t0)/1000).toFixed(1)} s)`); if(fail) process.exit(1);
