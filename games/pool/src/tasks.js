// Set shots, run-outs and the Daily: seeded layouts, the goals a shot can have, and what a shot achieved. Pure.
const Tasks=(()=>{
const R=TUNE.R,D=2*R;
// seeded numbers from whole-number arithmetic, the same on every device
function hash(s){let h=2166136261;for(let i=0;i<s.length;i++)h=Math.imul(h^s.charCodeAt(i),16777619);return h>>>0}
function rng(seed){let a=typeof seed==='string'?hash(seed):seed>>>0;return()=>{a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}}
// a layout is stored as [n,x,y,n,x,y...] in whole millimetres, cue ball first
const toBalls=l=>{const o=[];for(let i=0;i<l.length;i+=3)o.push({n:l[i],x:l[i+1]/1000,y:l[i+2]/1000});return o};
const mirror=(tb,l)=>l.map((v,i)=>i%3===1?Math.round(tb.W*1000)-v:v);
function scatter(tb,rnd,nums,gap=.075){
  const W=Math.round(tb.W*1000),L=Math.round(tb.L*1000),out=[];
  for(const n of nums){let x=0,y=0,g=0;do{x=60+Math.floor(rnd()*(W-120));y=60+Math.floor(rnd()*(L-120))}while(g++<400&&out.some(o=>((o[1]-x)*(o[1]-x)+(o[2]-y)*(o[2]-y))<gap*gap*1e6));out.push([n,x,y])}
  return out.flat();
}

// goal: pot [balls that must drop], first (ball to hit first), bank, combo, kiss, kick (cue ball off a cushion first), cueRails (cushions after
// contact), zone {x,y,r} where the cue ball must stop, split [a,b,distance], safe (best pot chance left), spread (balls to a cushion), any (balls to pot)
function check(goal,tb,before,res,after){
  const ev=res.ev,f=facts(tb,before,res),cue=res.balls.find(b=>b.n===0);if(cue.out||!f.first)return false;
  const down=n=>res.balls.find(b=>b.n===n).out;
  if(goal.first&&f.first!==goal.first)return false;
  if(goal.pot&&!goal.pot.every(down))return false;
  if(goal.any&&f.pots.length<goal.any)return false;
  if(goal.bank&&!f.bank)return false;
  if(goal.combo&&!f.combo)return false;
  if(goal.kiss&&!f.kiss)return false;
  if(goal.kick&&!f.kick)return false;
  if(goal.cueRails&&f.cueRails<goal.cueRails)return false;
  if(goal.zone){const z=goal.zone;if((cue.x-z.x)*(cue.x-z.x)+(cue.y-z.y)*(cue.y-z.y)>z.r*z.r)return false}
  if(goal.split){const [a,b,d]=goal.split,p=res.balls.find(o=>o.n===a),q=res.balls.find(o=>o.n===b);if(!p.out&&!q.out&&(p.x-q.x)*(p.x-q.x)+(p.y-q.y)*(p.y-q.y)<d*d)return false}
  if(goal.spread&&new Set(ev.filter(e=>e.k==='rail'&&e.a).map(e=>e.a).concat(f.pots.map(e=>e.a))).size<goal.spread)return false;
  if(goal.safe){if(f.pots.length)return false;if(!ev.some(e=>(e.k==='rail'||e.k==='jaw')&&e.t>=f.t))return false;const m={...Rules.newMatch({game:'9'}),phase:'play'};if(AI.outlook(tb,AI.pocketPoints(tb),res.balls,m,0,.45)>goal.safe)return false}
  return true;
}
// what happened in a shot, for goals and achievements
function facts(tb,before,res){
  const ev=res.ev,h=ev.find(e=>e.k==='hit'&&(e.a===0||e.b===0)),first=h?(h.a===0?h.b:h.a):0,t=h?h.t:1e9,pots=ev.filter(e=>e.k==='pot'&&e.a),o={first,t,pots,bank:false,combo:false,kiss:false,long:false,kick:false,back:0,cueRails:0};
  if(!h)return o;
  o.kick=ev.some(e=>e.k==='rail'&&e.a===0&&e.t<t);o.cueRails=ev.filter(e=>e.k==='rail'&&e.a===0&&e.t>t).length;
  const c0=before.find(b=>b.n===0),far=(e,p)=>{const g=tb.holes[p];return(e.x-g.x)*(e.x-g.x)+(e.y-g.y)*(e.y-g.y)>.1};
  for(const p of pots){
    if(ev.some(e=>e.k==='rail'&&e.a===p.a&&e.t<p.t&&far(e,p.p)))o.bank=true;
    if(p.a!==first&&!ev.some(e=>e.k==='hit'&&e.t<p.t&&(e.a===0&&e.b===p.a||e.b===0&&e.a===p.a)))o.combo=true;
    if(p.a===first&&ev.some(e=>e.k==='hit'&&e.t>t&&e.t<p.t&&e.a&&e.b&&(e.a===p.a||e.b===p.a)))o.kiss=true;
    if(Math.abs(c0.y-tb.holes[p.p].y)>tb.L*.75)o.long=true;
  }
  // how far the cue ball came back from the ball it hit
  const b=before.find(b=>b.n===first),c=res.balls.find(b=>b.n===0),dx=b.x-c0.x,dy=b.y-c0.y,l=Math.sqrt(dx*dx+dy*dy);if(!c.out&&!o.kick)o.back=((b.x-c.x)*dx+(b.y-c.y)*dy)/l;
  return o;
}
return {rng,hash,toBalls,mirror,scatter,check,facts};
})();
if(typeof module!=='undefined')module.exports={Physics,TUNE,Rules,AI,Tasks};
