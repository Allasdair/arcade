// node tests/sim.js [games]   How long a Classic run lasts for the "ordinary person" bot (its aim wobbles and it looks one shot ahead).
const {load}=require('./lib.js'), X=load(), N=+process.argv[2]||8, CAP=400, base={guide:'full',swap:'on',spec:'on',board:'std',ceil:'normal',relaxed:'off'};
const q=(a,p)=>a.slice().sort((x,y)=>x-y)[Math.floor((a.length-1)*p)];
for(const diff of ['easy','normal','hard']){ const shots=[], rounds=[]; for(let k=0;k<N;k++){ const st=X.newGame(X.classicCfg(Object.assign({},base,{diff}),'sim'+k)), rnd=X.rngFor('p'+k); while(!st.over&&st.shots<CAP){ const m=X.personMove(st,rnd); if(!X.shoot(st,m.aim,m.swap)) break; } shots.push(st.shots); rounds.push(X.roundOf(st)); }
  console.log(`${diff.padEnd(7)} shots: lowest ${q(shots,0)}, middle ${q(shots,.5)}, highest ${q(shots,1)}${q(shots,1)>=CAP?' (stopped at '+CAP+')':''} · round reached: ${q(rounds,0)}, ${q(rounds,.5)}, ${q(rounds,1)}`); }
