// node tools/build_levels.js   writes src/levels.js and tools/levels_report.json (a few minutes; CAMP=0|1|2 builds one campaign to /tmp for running side by side,
// then JOIN=1 puts the three together). Every set shot is solved in the real physics; every run-out is cleared by the Champion within its target.
const fs=require('fs'),path=require('path');const {Physics:P,Rules,AI,Tasks}=require('../tests/lib.js'),{solve,setPar,clear,clearPar}=require('./solve.js');
const TB={standard:P.table('bar'),tight:P.table('bar','tight')},mm=v=>Math.round(v*1000),R=P.R,D=2*R;
let rnd=Math.random,tb=TB.standard;const U=(a,b)=>a+(b-a)*rnd(),pick=a=>a[Math.floor(rnd()*a.length)];
const inside=(x,y,m=.05)=>x>m&&y>m&&x<tb.W-m&&y<tb.L-m;
// one ball near a pocket, the cue ball at a cut angle to it
function shotAt({od=[.25,.6],cd=[.3,.7],cut=[0,0],n=1,corner=false}){
  for(let k=0;k<500;k++){const p=pick(AI.pocketPoints(tb).filter(p=>!corner||!p.side)),a=U(0,2*Math.PI),d=U(...od),x=p.x+Math.cos(a)*d,y=p.y+Math.sin(a)*d;if(!inside(x,y,.07))continue;if(p.side&&Math.abs(Math.cos(a))<.8)continue;
    const g=[x+Math.cos(a)*D,y+Math.sin(a)*D],t=U(...cut)*Math.PI/180*(rnd()<.5?-1:1),c=U(...cd),cx=g[0]+Math.cos(a+t)*c,cy=g[1]+Math.sin(a+t)*c;if(!inside(cx,cy,.07))continue;
    return {l:[0,mm(cx),mm(cy),n,mm(x),mm(y)],p:p.i,g,u:[(g[0]-cx)/c,(g[1]-cy)/c]}}}
const zone=(x,y,r)=>({x:Math.round(x*100)/100,y:Math.round(y*100)/100,r});
const G={ // recipes for a stage: each returns {l,goal} or nothing
  straight:o=>{const s=shotAt({cut:[0,2],...o});return s&&{l:s.l,goal:{pot:[1]}}},
  cut:o=>{const s=shotAt({cut:[20,40],...o});return s&&{l:s.l,goal:{pot:[1]}}},
  stop:o=>{const s=shotAt({cut:[0,1.5],...o});return s&&{l:s.l,goal:{pot:[1],zone:zone(s.g[0],s.g[1],o.r||.12)}}},
  follow:o=>{const s=shotAt({od:[.4,.8],cut:[2,9],...o}),d=o.go||.3;if(!s)return;const x=s.g[0]+s.u[0]*d,y=s.g[1]+s.u[1]*d;return inside(x,y,.08)&&{l:s.l,goal:{pot:[1],zone:zone(x,y,o.r||.17)}}},
  draw:o=>{const s=shotAt({cut:[0,6],...o}),d=o.go||.3;if(!s)return;const x=s.g[0]-s.u[0]*d,y=s.g[1]-s.u[1]*d;return inside(x,y,.08)&&{l:s.l,goal:{pot:[1],zone:zone(x,y,o.r||.17)}}},
  // land where a real shot landed: need(shot, facts) picks which kind of shot
  position:o=>{const s=shotAt({cut:[12,40],...o});if(!s)return;let l=s.l;if(o.traffic)l=l.concat(Tasks.scatter(tb,rnd,[2,3,4,5].slice(0,o.traffic)));const b=Tasks.toBalls(l);if(b.some((q,i)=>b.some((r,j)=>j>i&&Math.hypot(q.x-r.x,q.y-r.y)<.075)))return;
    const a=AI.aimOf(s.g[0]-b[0].x,s.g[1]-b[0].y),c=[];for(const p of [220,320,450,600])for(const y of [-70,0,70])for(const x of o.side?[-80,80]:[0]){const r=P.simulate(tb,b,{a,p,x,y},{paths:false}),f=Tasks.facts(tb,b,r),q=r.balls[0];if(!q.out&&f.pots.some(e=>e.a===1)&&f.pots.length===1&&f.cueRails>=(o.rails||0)&&Math.hypot(q.x-s.g[0],q.y-s.g[1])>.3)c.push({x,z:q})}
    if(!c.length)return;const w=pick(c),goal={pot:[1],zone:zone(w.z.x,w.z.y,o.r||.2)};if(o.rails)goal.cueRails=o.rails;
    if(o.side)for(const p of [150,220,280,320,380,450,520,600,700])for(const y of [-90,-60,-30,0,30,60,90])for(const d of [-30,0,30])if(Tasks.check(goal,tb,b,P.simulate(tb,b,{a:a+d,p,x:0,y},{paths:false})))return;
    return {l,goal}},
  bank:o=>{const l=Tasks.scatter(tb,rnd,[0,1]);return{l,goal:{pot:[1],bank:1}}},
  combo:o=>{const s=shotAt({od:[.12,.35],cd:[.07,.2],cut:[0,12],n:2});if(!s)return;const ax=s.l[1],ay=s.l[2];for(let k=0;k<60;k++){const t=Math.atan2(s.g[1]-ay/1000,s.g[0]-ax/1000)+U(-.35,.35),d=U(.3,.6),x=ax/1000-Math.cos(t)*d,y=ay/1000-Math.sin(t)*d;if(inside(x,y,.07))return{l:[0,mm(x),mm(y),1,ax,ay,2,s.l[4],s.l[5]],goal:{pot:[2],first:1,combo:1}}}},
  two:o=>{ // two balls, two pockets, one shot
    const l=Tasks.scatter(tb,rnd,[0,1,2]);return{l,goal:{pot:[1,2]}}},
  kiss:o=>{const l=Tasks.scatter(tb,rnd,[0,1,2]);return{l,goal:{pot:[1],first:1,kiss:1}}},
  kick:o=>{const l=Tasks.scatter(tb,rnd,[0,1]),[,cx,cy,,x,y]=l,d=Math.hypot(x-cx,y-cy);if(d<500)return;const ux=(x-cx)/d,uy=(y-cy)/d;[-62,0,62].forEach((k,i)=>l.push(2+i,Math.round(cx+ux*(170)-uy*k),Math.round(cy+uy*170+ux*k)));
    return Tasks.toBalls(l).every(b=>inside(b.x,b.y,.04))&&{l,goal:{first:1,kick:1}}},
  safe:o=>{const l=Tasks.scatter(tb,rnd,[0,1,2,3,4].slice(0,o.balls||4));return{l,goal:{first:1,safe:o.leave||.3}}},
  cluster:o=>{const s=shotAt({cut:[10,35],od:[.2,.45]});if(!s)return;for(let k=0;k<50;k++){const x=U(.15,tb.W-.15),y=U(.15,tb.L-.15),t=U(0,3.14),e=.0295,b=[x+Math.cos(t)*e,y+Math.sin(t)*e,x-Math.cos(t)*e,y-Math.sin(t)*e];const l=[...s.l,2,mm(b[0]),mm(b[1]),3,mm(b[2]),mm(b[3])],q=Tasks.toBalls(l);if(q.every((u,i)=>q.every((v,j)=>j<=i||Math.hypot(u.x-v.x,u.y-v.y)>.0573))&&q.slice(0,2).every(u=>Math.hypot(u.x-x,u.y-y)>.15))return{l,goal:{pot:[1],first:1,split:[2,3,.2]}}}}
};
const rack9=seed=>{const m=Rules.newMatch({game:'9'});return Rules.rack(m,tb,Tasks.rng(seed)).flatMap(b=>[b.n,Math.round(b.x*1e6)/1000,Math.round(b.y*1e6)/1000])};
const S3=(g,o,lo,hi)=>({kind:'set',stages:[[g,o],[g,o],[g,o]],lo,hi}),S=(g,o,lo,hi)=>({kind:'set',stages:[[g,o]],lo,hi}),C=(n,o={})=>({kind:'clear',balls:n,...o});
const M=(game,opp,need=1)=>({kind:'match',game,opp,need});
const BREAK=(goal)=>['fixed',goal];
const LV=[[
 ['Straight In','Line the ghost ball up with the pocket. Soft and straight is enough.',S3('straight',{},.55,.9)],
 ['A Little Angle','To send a ball left, hit it on its right side. Watch the yellow line.',S3('cut',{},.4,.75)],
 ['Three to Clear','Pot all three, in any order. Think about where the cue ball stops.',C(3)],
 ['Stop Right There','Hit just below the middle and the cue ball stops where it hits.',S3('stop',{},.35,.75)],
 ['First Frame','Your first real game of 8-Ball. Clear your group, then the 8.',M('8',0)],
 ['Follow Through','Drag the red dot up and the cue ball rolls on after the hit.',S3('follow',{},.28,.7)],
 ['Trust Your Eye','No guide lines here. Aim for the spot opposite the pocket.',C(3,{noguide:1,easy:1})],
 ['Pull It Back','Drag the red dot down and hit firmly. The cue ball comes back.',S3('draw',{},.25,.7)],
 ['Count Them Down','Hit the lowest number first, every time.',C(4,{order:1})],
 ['Two for One','Pot both balls with one shot.',S('two',{},.14,.5)],
 ['Off the Cushion','Bounce the ball off a cushion and into a pocket.',S3('bank',{},.16,.5)],
 ['Nine on the Table','9-Ball: hit the lowest number first. Whoever pots the 9 wins.',M('9',0)],
 ['Breaking Time','Hit the rack hard and full. Drive balls to the cushions, then pot one.',{kind:'set',fixed:[{rack:1,goal:{spread:5}},{rack:2,goal:{spread:7}},{rack:3,goal:{any:1}}]}],
 ['Gentle Hands','Soft shots only: the slider stops at 30.',C(4,{pmax:300,easy:1})],
 ['King of the Back Room','First to 2 racks of 8-Ball against Casual.',M('8',1,2)]
],[
 ['Stop and Go','Stop the cue ball, then follow, then stop again.',{kind:'set',stages:[['stop',{cd:[.4,.8],r:.11}],['follow',{go:.4}],['stop',{cd:[.5,.9],r:.11}]],lo:.2,hi:.6}],
 ['Leave It There','Pot the ball and land the cue ball in the ring.',S3('position',{},.17,.5)],
 ['Five to Clear','Pick an order before you start.',C(5)],
 ['Spin the Rail','Side spin changes the angle off a cushion. Straight shots won\'t reach the ring.',S3('position',{side:1},.1,.5)],
 ['Sharp Nines','9-Ball against Regular. A combination on the 9 counts.',M('9',2)],
 ['Bank Clerk','Three bank shots. Aim the bounce as if the cushion were a mirror.',S3('bank',{},.1,.3)],
 ['Tight Spot','Tournament pockets: narrower, and they punish hard shots.',C(5,{tight:1})],
 ['Domino','Hit the 1 into the 2, and the 2 into the pocket.',S('combo',{},.12,.45)],
 ['Six in a Row','Lowest number first, all the way to the 6.',C(6,{order:1})],
 ['The Long Way Round','The 1 is hidden. Reach it off a cushion.',S3('kick',{},.3,.85)],
 ['Nothing to Hit','Don\'t pot anything. Hit the 1 and leave no easy shot.',S3('safe',{balls:4,leave:.3},.12,.6)],
 ['Club Night','8-Ball against Regular.',M('8',2)],
 ['Break and Stay','Pot a ball from the break and keep the cue ball near the middle.',{kind:'set',fixed:[{rack:4,goal:{any:1}},{rack:5,goal:{any:1,zone:{x:.5,y:.99,r:.42}}},{rack:6,goal:{any:1,zone:{x:.5,y:.99,r:.42}}}]}],
 ['No Spin Zone','No spin allowed. Speed is all you have.',C(5,{nospin:1})],
 ['Club Champion','First to 3 racks of 9-Ball against League.',M('9',3,3)]
],[
 ['From Downtown','Long pots, end to end.',S3('straight',{od:[.9,1.4],cd:[.45,.8],cut:[2,14],corner:true},.1,.4)],
 ['Rush Hour','Pot the 1 and land in the ring, through the traffic.',S3('position',{traffic:3,r:.17},.1,.4)],
 ['Seven to Clear','Seven balls, any order.',C(7)],
 ['Two Rails Home','The cue ball must touch two cushions on its way to the ring.',S3('position',{rails:2,r:.19},.07,.4)],
 ['Fast Company','9-Ball against League.',M('9',3)],
 ['Break It Up','Pot the 1 and knock the 2 and 3 apart.',S3('cluster',{},.07,.4)],
 ['Flying Blind','No guide lines, and tight pockets.',C(5,{noguide:1,tight:1})],
 ['The Kiss','Glance the 1 off the 2 and into a pocket.',S('kiss',{},.08,.35)],
 ['Nine in Order','A full run, lowest number first.',C(9,{order:1})],
 ['Three Shots Left','Three balls, lowest first, three shots. No misses.',C(3,{order:1,limit:3,strict:1})],
 ['War of Nerves','Three safeties in a row. Leave nothing.',S3('safe',{balls:5,leave:.18},.07,.4)],
 ['Shark Tank','8-Ball against Shark.',M('8',4)],
 ['Break and Run','Break a full 9-ball rack, then clear it, lowest first.',{kind:'clear',order:1,rack:7}],
 ['Sudden Death','Clear four. One miss ends it.',C(4,{strict:1})],
 ['The Arena Final','First to 3 racks of 8-Ball against Champion.',M('8',5,3)]]];
module.exports={G,setTable:(t,r)=>{tb=t;rnd=r}};if(require.main!==module)return;
const FILE=c=>`/tmp/pool_camp${c}.json`,only=process.env.CAMP;
function make(camp,i){const [name,tip,o]=LV[camp][i],id=`${camp+1}-${i+1}`,L={id,camp,n:i+1,name,tip,kind:o.kind};rnd=Tasks.rng('lv3|'+id);tb=o.tight?TB.tight:TB.standard;
  for(const k of ['noguide','tight','nospin','strict'])if(o[k])L[k]=1;if(o.pmax)L.pmax=o.pmax;if(o.limit)L.limit=o.limit;if(o.order)L.order=1;const lim={};if(o.pmax)lim.p=o.pmax;if(o.nospin)lim.spin=false;const rep={id,name};
  if(o.kind==='match'){Object.assign(L,{game:o.game,opp:o.opp,need:o.need});return[L,rep]}
  if(o.kind==='set'){L.stages=[];const cs=[];
    if(o.fixed)for(const f of o.fixed){const l=rack9('rack'+f.rack),s=solve(tb,l,f.goal,rnd);if(!s)throw Error(id+' break unsolved');L.stages.push({l,goal:f.goal,sol:s.sol});cs.push(s.c)}
    else for(const [g,q] of o.stages){let best=null;const t0=Date.now();for(let k=0;k<4000;k++){const st=G[g](q);if(!st)continue;const s=solve(tb,st.l,st.goal,rnd,lim);if(!s)continue;const ok=s.c>=o.lo&&s.c<=o.hi;if(ok){best={...st,...s};break}if(Date.now()-t0>90000)throw Error(id+' '+g+' no layout, last '+s.c)}
      L.stages.push({l:best.l,goal:best.goal,sol:best.sol});cs.push(best.c)}
    rep.chance=cs;L.par=Math.max(cs.length,setPar(cs,rnd));return[L,rep]}
  for(let k=0;k<200;k++){const l=o.rack?rack9('run'+k):Tasks.scatter(tb,rnd,[0,...Array(o.balls).keys()].map((v,i)=>i?v+1:0).slice(0,o.balls+1),.1);
    const par=o.strict?o.balls:clearPar(tb,l,o.order,rnd,lim,21);let done=null;for(let j=0;j<12&&!done;j++){const n=clear(tb,l,o.order,5,rnd,lim);if(n!==null&&n<=par)done=n}
    if(!done||(o.easy&&par>o.balls*2+1))continue;L.l=l;L.par=par;Object.assign(rep,{par,champion:done});return[L,rep]}
  throw Error(id+' no layout')}
if(process.env.JOIN){const all=[0,1,2].map(c=>JSON.parse(fs.readFileSync(FILE(c)))),lv=all.flatMap(a=>a.map(x=>x[0]));
  fs.writeFileSync(path.join(__dirname,'../src/levels.js'),'// Generated by tools/build_levels.js. Layouts are [ball,x,y,...] in millimetres; sol is a proven shot: aim, power, side, follow/draw.\nconst LEVELS=[\n'+lv.map(l=>JSON.stringify(l)).join(',\n')+'\n];\n');
  fs.writeFileSync(path.join(__dirname,'levels_report.json'),JSON.stringify(all.flatMap(a=>a.map(x=>x[1])),null,1));console.log(lv.length+' levels')}
else for(const c of only?[+only]:[0,1,2]){const out=[];for(let i=0;i<15;i++){const t=Date.now(),x=make(c,i);out.push(x);console.log(x[0].id,x[0].name,'par',x[0].par||'-',x[1].chance?x[1].chance.map(v=>v.toFixed(2)).join(' '):x[1].champion?'champion '+x[1].champion:'',((Date.now()-t)/1000).toFixed(0)+'s')}fs.writeFileSync(FILE(c),JSON.stringify(out))}
