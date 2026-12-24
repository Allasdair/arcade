// node tools/potrate.js [repeats]   How often each strength pots 200 standard shots (one ball, sensible angle and distance).
// Targets from the kickoff: about 35, 50, 63, 76, 87 and 95%. Tune LEVELS[].aim in src/ai.js to move them.
const {Physics:P,Rules,AI,rnd,reseed}=require('../tests/lib.js');const REP=+process.argv[2]||5,WANT=[35,50,63,76,87,95];
function standard(tb){reseed(77);const pts=AI.pocketPoints(tb),out=[];
  while(out.length<200){const b=[0,9].map(n=>({n,x:.07+rnd()*(tb.W-.14),y:.07+rnd()*(tb.L-.14)}));if(Math.hypot(b[0].x-b[1].x,b[0].y-b[1].y)<.2)continue;
    let e=0;for(const l of AI.lines(tb,pts,b,b[1]))e=Math.max(e,AI.rate(b,l,b[0].x,b[0].y));if(e>=.35)out.push(b)}return out}
if(require.main===module){const tb=P.table('bar'),set=standard(tb);
  for(const i of (process.argv[3]||'0,1,2,3,4,5').split(',').map(Number)){const L=AI.LEVELS[i];let hit=0,n=0;reseed(5+i);
    for(const b of set){const m={...Rules.newMatch({game:'9'}),phase:'play',hand:''},r=AI.all(AI.think({tb,balls:b,m,level:i,rnd}));
      for(let k=0;k<REP;k++){const s=AI.err(r.shot,L,rnd),o=P.simulate(tb,b,s,{paths:false});n++;if(o.balls[1].out&&!o.balls[0].out)hit++}}
    console.log(`${L.name.padEnd(9)} aim ${L.aim}  pots ${(100*hit/n).toFixed(0)}%  (target ${WANT[i]}%)`)}}
module.exports={standard,WANT};
