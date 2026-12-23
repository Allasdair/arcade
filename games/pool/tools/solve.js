// Finds the most forgiving shot for a set shot, and how often a Casual player's hand would make it.
const {Physics:P,Rules,AI,Tasks}=require('../tests/lib.js');
const CASUAL=AI.LEVELS[1];
function solve(tb,l,goal,rnd,lim={}){
  const b=Tasks.toBalls(l),cue=b[0],pts=AI.pocketPoints(tb),pmax=lim.p||1000,ok=s=>Tasks.check(goal,tb,b,P.simulate(tb,b,s,{paths:false}));
  let aims=[];const nums=goal.first?[goal.first]:b.filter(o=>o.n).map(o=>o.n);
  if(goal.spread||goal.any){for(let a=26400;a<=27600;a+=100)aims.push(a)}
  else if(!goal.bank&&!goal.kiss&&!goal.kick&&!goal.safe){
    const m={...Rules.newClear(false)};for(const g of AI.potLines(tb,pts,b,m,0)){if(AI.rate(b,g,cue.x,cue.y)>0)for(const d of [-40,0,40])aims.push(AI.aimOf(g.gx-cue.x,g.gy-cue.y)+d)}}
  const powers=[150,220,300,400,520,680,880].filter(p=>p<=pmax),ys=lim.spin===false?[0]:[0,45,85,-45,-85],xs=lim.spin===false||goal.pot&&!goal.zone?[0]:[0,60,-60];let good=[];
  if(aims.length)for(const a of aims)for(const p of powers)for(const y of ys)for(const x of xs){const s={a,p,x,y};if(ok(s))good.push(s)}
  if(!good.length&&!aims.length)for(let a=0;a<36000;a+=40)for(const p of [260,420,650].filter(p=>p<=pmax)){const s={a,p,x:0,y:0};if(ok(s))good.push(s)}
  if(!good.length)return null;
  const hand=goal.kick?{...CASUAL,aim:2.2}:CASUAL; // off a cushion the angle is a guess, so people miss by more
  const chance=(s,n)=>{let k=0;for(let i=0;i<n;i++)if(ok(AI.err(s,hand,rnd)))k++;return k/n};
  while(good.length>50)good.splice(Math.floor(rnd()*good.length),1);
  for(const s of good)s.c=chance(s,14);good.sort((a,b)=>b.c-a.c);good=good.slice(0,6);
  for(const s of good)s.c=chance(s,90);good.sort((a,b)=>b.c-a.c);const s=good[0];return {sol:[s.a,s.p,s.x,s.y],c:s.c}
}
// typical shots a person needs: the middle result of many tries at every stage in turn, plus 10%, rounded up
function setPar(cs,rnd){const t=[];for(let i=0;i<4001;i++){let n=0;for(const c of cs){do n++;while(rnd()>c&&n<200)}t.push(n)}t.sort((a,b)=>a-b);return Math.ceil(t[2000]*1.1-1e-9)}
// play a layout to the end with one strength. Returns the shots it took, or null
function clear(tb,l,order,level,rnd,lim={},cap=40){let m=Rules.newClear(order),b=Tasks.toBalls(l);const L=AI.LEVELS[level];
  while(!m.rack&&m.shots<cap){const r=AI.all(AI.think({tb,balls:b,m,level,rnd,lim}));b=b.map(o=>o.n?o:{n:0,x:r.x,y:r.y});let s=AI.err(r.shot,L,rnd);if(lim.p)s.p=Math.min(s.p,lim.p);const o=Rules.apply(m,tb,b,P.simulate(tb,b,s,{paths:false}),s);m=o.m;b=o.balls;
    if(m.hand){let y=tb.headY;while(!P.free(tb,b,tb.W/2,y,0))y+=.01;b=b.map(q=>q.n?q:{n:0,x:tb.W/2,y,out:false})}}
  return m.rack?m.shots:null}
function clearPar(tb,l,order,rnd,lim,runs){const t=[];for(let i=0;i<runs;i++)t.push(clear(tb,l,order,1,rnd,lim)||40);t.sort((a,b)=>a-b);return Math.max(l.length/3,Math.ceil(t[runs>>1]*1.1-1e-9))}
module.exports={solve,setPar,clear,clearPar,CASUAL};
