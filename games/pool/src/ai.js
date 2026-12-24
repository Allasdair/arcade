// The computer opponent. It lists sensible shots, tries them in the real physics, repeats the best ones with its own
// human error added, and picks the best result on average. The error on its actual shot is drawn after it has chosen,
// so it never knows how its own shot will turn out. It is a generator: each step is about one trial shot, so the
// screen can keep drawing while it thinks.
const AI=(()=>{
const R=TUNE.R,D=2*R,PI=Math.PI;
// aim: typical aim error in degrees; pow: typical power error (part of the power); tops: how many pots it looks at;
// plan: how much the next shot matters; safe: weighs what it leaves the opponent; extra: banks
const LEVELS=[
 {name:'Beginner',aim:1.8,pow:.14,tops:2,plan:0,safe:0,powers:[330],spins:[0]},
 {name:'Casual',aim:1.1,pow:.10,tops:3,plan:0,safe:0,powers:[280,420],spins:[0]},
 {name:'Regular',aim:.84,pow:.08,tops:4,plan:.5,safe:0,powers:[260,420],spins:[0,60,-60]},
 {name:'League',aim:.6,pow:.055,tops:4,plan:.8,safe:.7,powers:[230,360,520],spins:[0,60,-60]},
 {name:'Shark',aim:.42,pow:.04,tops:5,plan:1,safe:1,powers:[200,320,460,620],spins:[0,70,-70],banks:true},
 {name:'Champion',aim:.26,pow:.025,tops:6,plan:1,safe:1,powers:[190,300,430,600],spins:[0,45,80,-45,-80],banks:true}];

const gauss=rnd=>{let u=0;while(u<1e-9)u=rnd();return Math.sqrt(-2*Math.log(u))*Math.cos(2*PI*rnd())};
const aimOf=(dx,dy)=>((Math.round(Math.atan2(dy,dx)*18000/PI)%36000)+36000)%36000;
// chance that a normal error of size s stays within +-e
const within=(e,s)=>{const x=e/(s*Math.SQRT2),t=1/(1+.3275911*x);return 1-(((((1.061405429*t-1.453152027)*t)+1.421413741)*t-.284496736)*t+.254829592)*t*Math.exp(-x*x)};
function pocketPoints(tb){return tb.holes.map((h,i)=>{const side=i===2||i===3,x=i%2?tb.W:0,y=side?tb.mid:i<2?0:tb.L,k=side?0:tb.c*.35;return {i,side,x:x+(i%2?-k:k),y:y+(side?0:i<2?k:-k)}})}
function clear(balls,x1,y1,x2,y2,skip,w=D){const dx=x2-x1,dy=y2-y1,l2=dx*dx+dy*dy;for(const b of balls){if(b.out||b.n===0||skip.includes(b.n))continue;
  let t=((b.x-x1)*dx+(b.y-y1)*dy)/l2;t=t<0?0:t>1?1:t;const ex=b.x-x1-t*dx,ey=b.y-y1-t*dy;if(ex*ex+ey*ey<w*w)return false}return true}

// how a ball can go into a pocket: where the ball hitting it must be (ghost), and how far off line it may leave (half angle)
function lines(tb,pts,balls,o){
  const out=[];for(const p of pts){const dx=p.x-o.x,dy=p.y-o.y,d=Math.sqrt(dx*dx+dy*dy)||1e-6,ux=dx/d,uy=dy/d;
    let w=tb.c*Math.SQRT1_2-R;if(p.side){w=tb.s*Math.abs(ux)-R;if(w<.006)continue}
    if(!clear(balls,o.x,o.y,p.x,p.y,[o.n]))continue;
    const gx=o.x-ux*D,gy=o.y-uy*D;if(gx<R-.002||gy<R-.002||gx>tb.W-R+.002||gy>tb.L-R+.002)continue;
    out.push({n:o.n,p:p.i,gx,gy,ux,uy,tol:Math.min(.5,w/d)})}
  return out;
}
// from here, how hard is it? ease: the aim error in degrees that still pots it
function rate(balls,l,cx,cy,skip){const dx=l.gx-cx,dy=l.gy-cy,d=Math.sqrt(dx*dx+dy*dy);if(d<1e-4)return 0;const cos=(dx*l.ux+dy*l.uy)/d;if(cos<.2)return 0;
  if(!clear(balls,cx,cy,l.gx,l.gy,skip||[l.n]))return 0;return Math.min(4,l.tol*D*cos/Math.max(d,.05)*180/PI)}

function potLines(tb,pts,balls,m,p){ // every line that would count, straight in or through another ball
  const legal=Rules.targets(m,balls,p),out=[],get=n=>balls.find(b=>b.n===n);
  for(const n of legal)out.push(...lines(tb,pts,balls,get(n)));
  const second=m.game!=='8'?balls.filter(b=>b.n&&!b.out&&!legal.includes(b.n)).map(b=>b.n):legal[0]===8?[]:legal;
  for(const n of second)for(const l of lines(tb,pts,balls,get(n)))for(const k of legal){if(k===n)continue;const a=get(k),dx=l.gx-a.x,dy=l.gy-a.y,d=Math.sqrt(dx*dx+dy*dy);if(d<.004)continue;const ux=dx/d,uy=dy/d,cos=ux*l.ux+uy*l.uy;
    if(cos<.5||d>.7||!clear(balls,a.x,a.y,l.gx,l.gy,[k,n]))continue;const tol=l.tol*D*cos/Math.max(d,.05);if(tol<.01)continue;
    const gx=a.x-ux*D,gy=a.y-uy*D;if(gx<R||gy<R||gx>tb.W-R||gy>tb.L-R)continue;out.push({n:k,via:n,p:l.p,gx,gy,ux,uy,tol:Math.min(.5,tol)})}
  return out;
}
// best chance of a pot for player p from this table, for a player with this aim error
function outlook(tb,pts,balls,m,p,s){
  const c=balls.find(b=>b.n===0);let best=0;for(const l of potLines(tb,pts,balls,m,p)){const e=rate(balls,l,c.x,c.y);if(e>best)best=e}
  return within(best,s);
}

const err=(shot,L,rnd)=>({...shot,a:(((shot.a+Math.round(gauss(rnd)*L.aim*100))%36000)+36000)%36000,p:Math.max(40,Math.min(1000,Math.round(shot.p*(1+gauss(rnd)*L.pow))))});

// ctl.stop: set it to end the search early with the best found so far. lim: {p: hardest shot allowed, spin: false for no spin} on twist levels
function* think({tb,balls,m,level,rnd=Math.random,sure=false,lim={},ctl={}}){
  let L=typeof level==='number'?LEVELS[level]:level;if(lim.p)L={...L,powers:[.55,.75,.95].map(f=>Math.round(lim.p*f)),banks:false};if(lim.spin===false)L={...L,spins:[0]};
  const me=m.turn,pts=pocketPoints(tb),cue=balls.find(b=>b.n===0),hand=m.hand;let trials=0;
  const place=(x,y)=>balls.map(b=>b.n===0?{n:0,x,y,out:false}:b);
  const strength=Math.max(L.aim,.15);
  if(m.phase==='break'){
    let x=tb.W/2+(m.game==='9'?tb.W*.18:tb.W*.04)*(rnd()<.5?-1:1),y=tb.headY+.02;const h=balls.find(b=>b.n===1),b=place(x,y);
    return {x,y,shot:{a:aimOf(h.x-x,h.y-y),p:Math.round(880+100*rnd()),x:0,y:0,call:-1},trials,why:'break'};
  }
  const legal=Rules.targets(m,balls);
  // how good a result is for me
  const worth=(r)=>{const n=r.m;if(n.rack)return n.rack.winner===me?3:-3;
    if(n.game==='c'){if(r.foul)return -1.1;const f=L.plan?outlook(tb,pts,r.balls,n,me,strength):.5;return r.potted.length?.35+.65*f+.1*(r.potted.length-1):-.6+.4*f}
    if(n.turn===me&&!n.choice){const f=outlook(tb,pts,r.balls,n,me,strength);return .35+.65*(L.plan*f+(1-L.plan)*.5)}
    if(r.foul)return -1.1-(n.fouls[me]>=2&&n.game==='9'?.5:0);
    return -(.3+.6*(L.safe*outlook(tb,pts,r.balls,n,1-me,.45)+(1-L.safe)*.6))};
  const run=(pos,shot)=>{trials++;const b=pos?place(pos[0],pos[1]):balls;return worth(Rules.apply(m,tb,b,Physics.simulate(tb,b,shot,{paths:false}),shot))};

  // 1. list the pots
  let list=[];
  if(!hand)for(const l of potLines(tb,pts,balls,m,me)){const e=rate(balls,l,cue.x,cue.y);if(e>0)list.push({l,e,x:cue.x,y:cue.y})}
  if(hand){
    const ok=(x,y)=>Rules.canPlace(m,tb,balls,x,y)&&x>R+.01&&y>R+.01&&x<tb.W-R-.01&&y<tb.L-R-.01;
    for(const l of potLines(tb,pts,balls,m,me)){for(const d of [.16,.3,.5,.8])for(const t of L.plan?[0,.25,-.25,.55,-.55]:[0,.2]){const c=Math.cos(t),s=Math.sin(t),x=l.gx-(l.ux*c-l.uy*s)*d,y=l.gy-(l.uy*c+l.ux*s)*d;
      if(ok(x,y)){const e=rate(balls,l,x,y);if(e>0)list.push({l,e:e*(1-.12*Math.abs(t))*(l.tol>.1?1:.9),x,y,pos:[x,y]})}}yield trials}
  }
  list.sort((a,b)=>b.e-a.e);
  if(hand){const seen={};list=list.filter(c=>{const k=c.l.n+'/'+c.l.p;seen[k]=(seen[k]||0)+1;return seen[k]<=(L.plan?3:1)})}
  const cand=[];
  const add=(c,shot,v)=>cand.push({pos:c.pos||null,shot,v,l:c.l});
  const tops=list.slice(0,L.tops+(hand&&L.plan?2:0));
  for(const c of tops)for(const p of L.powers)for(const y of L.spins){if(ctl.stop&&cand.length)break;
    const shot={a:aimOf(c.l.gx-c.x,c.l.gy-c.y),p,x:0,y,call:c.l.p};
    add(c,shot,run(c.pos,shot)*(.4+.6*within(c.e,strength))+(c.e<L.aim?-.15:0));yield trials}
  const good=()=>cand.reduce((a,c)=>Math.max(a,c.v),-9);
  // 2. nothing easy: banks, then safe or at least legal shots
  if(L.banks&&!hand&&!ctl.stop&&good()<.45){
    let banks=[];for(const n of legal){const o=balls.find(b=>b.n===n);for(const p of pts)for(const w of [[1,R],[1,tb.W-R],[2,R],[2,tb.L-R]]){
      const vx=w[0]===1?2*w[1]-p.x:p.x,vy=w[0]===2?2*w[1]-p.y:p.y,dx=vx-o.x,dy=vy-o.y,d=Math.hypot(dx,dy);if(d>2.2||d<.2)continue;
      const l={n,p:p.i,gx:o.x-dx/d*D,gy:o.y-dy/d*D,ux:dx/d,uy:dy/d,tol:.03/d};if(l.gx<R||l.gy<R||l.gx>tb.W-R||l.gy>tb.L-R)continue;const e=rate(balls,l,cue.x,cue.y);if(e>.12)banks.push({l,e})}}
    banks.sort((a,b)=>b.e-a.e);
    for(const c of banks.slice(0,5))for(const p of [430,650])for(const f of [-.07,0,.07]){const u=c.l,cs=Math.cos(f),s=Math.sin(f),o=balls.find(b=>b.n===u.n),gx=o.x-(u.ux*cs-u.uy*s)*D,gy=o.y-(u.uy*cs+u.ux*s)*D,shot={a:aimOf(gx-cue.x,gy-cue.y),p,x:0,y:0,call:u.p};add({l:u},shot,run(null,shot)-.05);yield trials}
  }
  if(good()<(L.safe?.25:0)&&!(ctl.stop&&cand.length)){
    let pos=null,cx=cue.x,cy=cue.y;
    if(hand&&!cand.length){for(let i=0;i<200&&!pos;i++){const x=.08+rnd()*(tb.W-.16),y=(hand==='line'?tb.headY:.08)+rnd()*(hand==='line'?tb.L-tb.headY-.08:tb.L-.16);if(Rules.canPlace(m,tb,balls,x,y)&&(i>150||legal.some(n=>{const o=balls.find(b=>b.n===n);return clear(balls,x,y,o.x,o.y,[n])})))pos=[x,y]}if(pos)[cx,cy]=pos}
    if(!hand||pos){let seen=0;
      const near=legal.map(n=>balls.find(b=>b.n===n)).sort((a,b)=>Math.hypot(a.x-cx,a.y-cy)-Math.hypot(b.x-cx,b.y-cy)).slice(0,4);
      for(const o of near){const dx=o.x-cx,dy=o.y-cy,d=Math.hypot(dx,dy);for(const f of [0,.45,-.45,.85,-.85]){const gx=o.x-dy/d*D*f-dx/d*D*Math.sqrt(1-f*f),gy=o.y+dx/d*D*f-dy/d*D*Math.sqrt(1-f*f);
        if(!clear(balls,cx,cy,gx,gy,[o.n]))continue;seen++;for(const p of [170,280,420].map(p=>Math.min(p,lim.p||1000))){const shot={a:aimOf(gx-cx,gy-cy),p,x:0,y:0,call:-1};add({pos},shot,run(pos,shot));yield trials}}}
      if(!seen){ // hidden: look for a way round off the cushions
        const b=pos?place(cx,cy):balls,hits=[];for(let a=0;a<36000;a+=75){const r=Physics.simulate(tb,b,{a,p:420,x:0,y:0},{paths:false,after:0,max:2.6}),h=r.ev.find(e=>e.k==='hit');if(h&&legal.includes(h.a===0?h.b:h.a))hits.push({a,t:h.t});if(a%300===0)yield trials}
        // the middle of a wide run of good aims is the easiest one to hit
        for(const h of hits)h.w=hits.filter(g=>Math.abs(g.a-h.a)<=300).length-h.t*.5;hits.sort((x,y)=>y.w-x.w);
        for(const h of hits.slice(0,14))for(const p of [330,480].map(p=>Math.min(p,lim.p||1000))){const shot={a:h.a,p,x:0,y:0,call:-1};add({pos},shot,run(pos,shot));yield trials}
      }
      if(!cand.length)add({pos},{a:aimOf(near[0].x-cx,near[0].y-cy),p:400,x:0,y:0,call:-1},-1);
    }
  }
  // 3. try the best few again with my own unsteady hand
  cand.sort((a,b)=>b.v-a.v);
  const few=cand.slice(0,L.plan?6:3),times=L.plan?12:5,mine=sure?{...L,aim:.35,pow:.05}:L;
  for(const c of few){if(ctl.stop&&few[0].avg!==undefined){c.avg=-9;continue}let s=0,k=0;for(;k<times&&!(ctl.stop&&k);k++){s+=run(c.pos,err(c.shot,mine,rnd));yield trials}c.avg=s/k}
  few.sort((a,b)=>b.avg-a.avg);const c=few[0];
  if(c.shot.call<0)c.shot.call=0;
  return {x:c.pos?c.pos[0]:cue.x,y:c.pos?c.pos[1]:cue.y,shot:c.shot,trials,avg:c.avg,pot:c.l?c.l.via||c.l.n:0,first:c.l?c.l.n:0};
}
// take or leave a choice the rules offer
function decide(tb,balls,m,level){
  const k=m.choice.kind;if(k==='stale')return true;
  const p=outlook(tb,pocketPoints(tb),balls,m,m.choice.by,LEVELS[level].aim);return k==='push'?p>.45:p<.3;
}
const all=g=>{let r;do r=g.next();while(!r.done);return r.value};
return {LEVELS,gauss,aimOf,potLines,think,decide,err,all,outlook,pocketPoints,rate,lines,within};
})();
