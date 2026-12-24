// What accuracy does an ordinary player get for a win? node tools/accuracy.js [games per level] [first level] [last level] [seed]
// Someone who has just beaten a level plays about as well as it does, so each level plays itself and only the winner is
// counted. Prints, per level, the share of winners at 75% or more for several values of ACC_K; search.js uses the one
// where that is about half.
const {load}=require('../tests/lib.js'); const X=load(['engine.js','endgame.js','search.js','solve.js']); X.egEnsure();
const N=+(process.argv[2]||12), A=+(process.argv[3]||1), B=+(process.argv[4]||6), SEED=process.argv[5]||'acc', KS=[2.5,3,3.5,4,5,7,10], all=KS.map(()=>[0,0]);
for(let lv=A;lv<=B;lv++){ const per=[]; let g=0;
  while(per.length<N&&g<N*3){ const r=X.rngFor(SEED+lv+'|'+g++), p=X.fromFEN(X.START_FEN), game=X.gameNew(); X.ttClear(); let st;
    while(!(st=X.gameStatus(p)).over&&game.moves.length<200){ const m=X.computerMove(p,lv,r).move; game.moves.push(m.id); X.makeMove(p,m); }
    if(!st.over||st.winner==null) continue; const s=X.runGen(X.analyseGen(game,{evals:[]},{depth:7})); const w=s.moves.filter(m=>m.side===st.winner&&m.cls!=='forced'&&Math.abs(X.winPct(m.before)-50)<=X.DECIDED-50).map(m=>[m.loss,Math.round(X.winPct(m.before)*10)/10]); if(w.length) per.push(w); }
  if(process.env.RAW) require('fs').writeFileSync(process.env.RAW+lv+'.json',JSON.stringify(per));
  const row={level:lv,wins:per.length}; KS.forEach((k,i)=>{ const a=per.map(l=>l.reduce((x,y)=>x+100*Math.exp(-y[0]/k),0)/l.length), hit=a.filter(v=>v>=75).length; all[i][0]+=hit; all[i][1]+=a.length; a.sort((x,y)=>x-y); row['K'+k]=`${Math.round(hit/a.length*100)}% (median ${Math.round(a[a.length>>1])})`; }); console.log(JSON.stringify(row)); }
console.log('all: '+KS.map((k,i)=>`K${k} ${Math.round(all[i][0]/all[i][1]*100)}%`).join('  '));
