// ===================== Choosing plays =====================
// Every legal play is rated by the evaluator; stronger levels then look ahead over the 21 different rolls and the best
// reply to each, for the few most promising plays. Long jobs are generators that yield when the ~8 ms slice is used up.
const now=()=>performance.now();
const SLICE={t:Infinity};
function runGen(gen){ SLICE.t=Infinity; let r; do{ r=gen.next(); }while(!r.done); return r.value; }

// ---------- what a result is worth ----------
// c: {len, away:[mine, theirs], cube, owner (0 me, 1 them, −1 centre), cubeOn, crawford, post (the Crawford game is over)}
const MONEY={len:0,away:[0,0],cube:1,owner:-1,cubeOn:false,crawford:false,post:false};
const ctxOf=(st,s)=>({len:st.len,away:[st.len-st.score[s],st.len-st.score[1-s]],cube:st.cube,owner:st.owner<0?-1:st.owner===s?0:1,cubeOn:st.cubeOn,crawford:st.crawford,post:st.crawfordDone&&!st.crawford});
// chance to win a match with a and b points still needed. Without the cube: every game is won half the time, 27% of wins are
// gammons and 1% backgammons. With it: Turner's formula, and exact sums around the Crawford game.
const MET=(()=>{ const N=8, G=[[1,.72],[2,.27],[3,.01]], off=[], on=[], post=[]; for(let a=0;a<N;a++){ off.push([]); on.push([]); }
  for(let a=0;a<N;a++) for(let b=0;b<N;b++){ if(!a||!b){ off[a][b]=a?0:1; continue; } let v=0; for(const [k,w] of G) v+=.5*w*((a-k<=0?1:off[a-k][b])+(b-k<=0?0:off[a][b-k])); off[a][b]=v; }
  post[1]=.5; for(let n=2;n<N;n++){ let v=.5; for(const [k,w] of G) v+=.5*w*(n-2*k<=0?0:post[n-2*k]); post[n]=v; } // the leader's chance; the other side doubles at once
  for(let a=0;a<N;a++) for(let b=0;b<N;b++){ if(!a||!b){ on[a][b]=a?0:1; continue; }
    if(a===1&&b===1){ on[a][b]=.5; continue; } if(a===1||b===1){ const n=Math.max(a,b); let v=.5; for(const [k,w] of G) v+=.5*w*(n-k<=0?0:post[n-k]); on[a][b]=a===1?v:1-v; continue; }
    on[a][b]=.5+(24/Math.max(a,b)+3)*(b-a)/100; }
  return {off,on,post}; })();
// the value to me of winning n points (n < 0: losing them): points in a single game, the chance to win a match otherwise
function valueOf(c,n){ if(!c.len) return n; const a=n>0?c.away[0]-n:c.away[0], b=n<0?c.away[1]+n:c.away[1]; if(a<=0) return 1; if(b<=0) return 0; if(!c.cubeOn) return MET.off[a][b];
  if(c.crawford||c.post) return a===1&&b===1?.5:a===1?MET.post[b]:b===1?1-MET.post[a]:MET.on[a][b]; return MET.on[a][b]; }
// average points a play earns, on the scale where winning a single game is +1 and losing one is −1
function eqOf(y,c){ if(!c.len) return equity(y); const v=c.cube, w1=valueOf(c,v), l1=valueOf(c,-v);
  const m=(y[0]-y[1])*w1+(y[1]-y[2])*valueOf(c,2*v)+y[2]*valueOf(c,3*v)+(1-y[0]-y[3])*l1+(y[3]-y[4])*valueOf(c,-2*v)+y[4]*valueOf(c,-3*v);
  return w1-l1<1e-9?0:(2*m-w1-l1)/(w1-l1); }

// ---------- plays ----------
const Y0=new Float64Array(5), Z0=new Float64Array(5);
// plays for a roll, best first by the evaluator alone: [{p, m, e (equity), y}]
function rankPlays(p,s,d,c){ const pl=genPlays(p,s,d[0],d[1]); for(const x of pl){ evalPos(x.p,1-s,Y0); x.y=Array.from(flipOut(Y0,Z0)); x.e=eqOf(x.y,c||MONEY); } return pl.sort((a,b)=>b.e-a.e); }
function bestReply(p,s,d){ const pl=genPlays(p,s,d[0],d[1]); let be=-9, b=null; const y=[0,0,0,0,0]; for(const x of pl){ evalPos(x.p,1-s,Y0); flipOut(Y0,Z0); const e=equity(Z0); if(e>be){ be=e; b=x; for(let k=0;k<5;k++) y[k]=Z0[k]; } } return {x:b,y,e:be}; }
// chances for side s on roll: averaged over all 21 rolls, each played well. deep: one more roll after that.
function* ahead(p,s,deep){ if(!onBoard(p,1-s)) return Array.from(evalPos(p,s,Y0)); const t=[0,0,0,0,0];
  for(const d of ROLLS){ const r=bestReply(p,s,d), w=(d[0]===d[1]?1:2)/36; let y=r.y; if(deep&&onBoard(r.x.p,s)) y=flipOut(yield* ahead(r.x.p,1-s,false),[0,0,0,0,0]); for(let k=0;k<5;k++) t[k]+=w*y[k]; if(now()>=SLICE.t) yield 0; }
  return t; }
// the bear-off table is finished first when a position needs it, so an answer never depends on timing
function* ready(p){ if(!BOFF.ready&&rearOf(p,0)<12&&rearOf(p,1)<12){ if(!BOFF.gen) BOFF.gen=buildBearoff(); while(!BOFF.ready){ const r=BOFF.gen.next(); if(r.done) break; yield 0; } } }
// look ahead for the `n` best plays (and any play in `also`); the result is sorted best first. x.la marks looked-ahead plays.
function* deepRank(p,s,d,c,n,deepN,also){ yield* ready(p); const pl=rankPlays(p,s,d,c); if(pl.length<2) return pl;
  for(let i=0;i<pl.length;i++){ const x=pl[i]; if((i<n&&x.e>pl[0].e-.35)||(also&&samePos(x.p,also))){ x.y=flipOut(yield* ahead(x.p,1-s,false),[0,0,0,0,0]); x.e2=eqOf(x.y,c); x.la=1; } }
  const by=(a,b)=>(b.la||0)-(a.la||0)||(b.la?b.e2-a.e2:b.e-a.e); pl.sort(by);
  if(deepN){ const top=pl.filter(x=>x.la&&x.e2>pl[0].e2-.05).slice(0,deepN); if(top.length>1){ for(const x of top){ x.y=flipOut(yield* ahead(x.p,1-s,true),[0,0,0,0,0]); x.e2=eqOf(x.y,c); x.la=2; } pl.sort(by); } }
  for(const x of pl) x.e=x.la?x.e2:Math.min(x.e,pl[0].e2-.001); return pl; }

// ---------- the doubling cube ----------
// Janowski's published formulas: between a cube that is never turned again and one that always can be, 68% of the way to the
// second. In a match the same steps use the chance to win the match instead of points.
const CUBE_LIFE=.68;
function cubeInfo(y,c){ const val=(who,n)=>who?(c.len?1-valueOf(c,-n):n):valueOf(c,n), v=c.cube, p=y[0];
  const W=(who,k)=>{ const a=who?[1-p,y[3],y[4]]:[p,y[1],y[2]], w=Math.max(a[0],1e-6), g=Math.min(1,a[1]/w), b=Math.min(g,a[2]/w); return (1-g)*val(who,k)+(g-b)*val(who,2*k)+b*val(who,3*k); };
  const L=(who,k)=>{ const a=who?[p,y[1],y[2]]:[1-p,y[3],y[4]], w=Math.max(a[0],1e-6), g=Math.min(1,a[1]/w), b=Math.min(g,a[2]/w); return (1-g)*val(who,-k)+(g-b)*val(who,-2*k)+b*val(who,-3*k); };
  const useless=(who,k)=>c.len?c.away[who]<=k:k>=64, cl=x=>Math.max(0,Math.min(1,x));
  // the least winning chance with which `who` can take a cube of value k
  const take=(who,k,deep)=>{ const lo=L(who,k), pass=val(who,-k/2); if(useless(who,k)||deep>5) return cl((pass-lo)/(W(who,k)-lo)); const C=1-take(1-who,2*k,deep+1); return cl((pass-lo)/(val(who,k)-lo)*C); };
  const line=(x,x0,y0,x1,y1)=>x<=x0?y0:x>=x1?y1:y0+(y1-y0)*(x-x0)/(x1-x0);
  const dead=k=>p*W(0,k)+(1-p)*L(0,k);
  const live=(k,own)=>{ const lo=own===0||useless(1,k)?[0,L(0,k)]:[take(0,2*k,0),val(0,-k)], hi=own===1||useless(0,k)?[1,W(0,k)]:[1-take(1,2*k,0),val(0,k)]; if(hi[0]<1&&p>hi[0]) return Math.max(hi[1],dead(k)); return line(p,lo[0],lo[1],hi[0],hi[1]); };
  const mix=(k,own)=>CUBE_LIFE*live(k,own)+(1-CUBE_LIFE)*dead(k), w1=val(0,v), l1=val(0,-v), nz=x=>(2*x-w1-l1)/Math.max(1e-9,w1-l1);
  const nd=nz(mix(v,c.owner)), dt=nz(mix(2*v,1)), dp=1;
  return {nd,dt,dp,double:Math.min(dt,dp)>nd+1e-6,take:dt<=dp,lossDouble:nd-Math.min(dt,dp),lossTake:dt-dp}; }

// ---------- the 5 strengths ----------
// Weaker levels choose worse plays; nobody's dice are ever changed. noise: how far a play's rating can be misjudged, in
// points. ply: 0 the evaluator alone, 1 looks ahead. Measured by tools/calibrate.js.
const STRENGTHS=[null,
 {name:'Pebble',hand:1,noise:.18},
 {name:'Lantern',noise:.24},
 {name:'Falcon',noise:.157},
 {name:'Sage',noise:.08},
 {name:'Titan',noise:0,ply:1,deep:4}];
const gauss=r=>Math.sqrt(-2*Math.log(r()+1e-12))*Math.cos(2*Math.PI*r());
// The computer's play. It is given only what is on the board: the position, this roll, the cube and the score. Its small
// misjudgements come from the position itself, so nothing here can depend on a roll that hasn't been made.
function* choosePlay(p,s,d,c,level){ const L=STRENGTHS[level], rnd=rngFor(`AI|${level}|${posId(p)}|${s}|${d[0]}${d[1]}|${c.away}`);
  if(L.ply){ const pl=yield* deepRank(p,s,d,c,8,L.deep); return pl[0]; }
  if(!L.noise||L.noise<.1) yield* ready(p);
  const pl=L.hand?genPlays(p,s,d[0],d[1]).map(x=>Object.assign(x,{e:onBoard(x.p,s)?-handEval(x.p,1-s):9})):rankPlays(p,s,d,c); let b=pl[0], be=-1e9;
  for(const x of pl){ const e=x.e+gauss(rnd)*L.noise; if(e>be){ be=e; b=x; } } return b; }
function* chooseCube(p,s,c,level,offered){ yield* ready(p); const L=STRENGTHS[level], rnd=rngFor(`AC|${level}|${posId(p)}|${s}|${c.away}|${c.cube}`); let y=yield* ahead(p,s,false);
  if(L.noise){ const k=gauss(rnd)*L.noise*.35; y=y.slice(); y[0]=Math.max(0,Math.min(1,y[0]+k)); if(y[1]>y[0]) y[1]=y[0]; if(y[2]>y[1]) y[2]=y[1]; if(y[3]>1-y[0]) y[3]=1-y[0]; if(y[4]>y[3]) y[4]=y[3]; }
  const i=cubeInfo(y,c); return offered?i.take:i.double&&y[0]>.5; } // offered: s is the side that doubled; true = the other side takes
// does the computer (side s) accept a resignation of `mult` points? Only when it no longer hopes for more.
function* acceptsResign(p,s,mult,onRoll){ yield* ready(p); let y=yield* ahead(p,onRoll,false); if(onRoll!==s) y=flipOut(y,[0,0,0,0,0]); const need=y[2]>.05?3:y[1]>.08?2:1; return {ok:mult>=need||mult===3,need}; }

// ---------- after the game: accuracy and luck ----------
// A decision's loss is the average points it gave up against the best choice, both looked at one roll ahead. Accuracy is
// 100·e^(−average loss ÷ 0.09); forced plays aren't counted. Luck: how much better each roll was than an average roll.
const ACC_SCALE=.09;
const accuracyOf=(sum,n)=>n?Math.round(1000*Math.exp(-sum/n/ACC_SCALE))/10:null;
const classify=l=>l<=.005?'best':l<=.02?'good':l<=.05?'inaccuracy':l<=.11?'mistake':'blunder';
const rollAvg=(p,s)=>{ let t=0; for(const d of ROLLS) t+=(d[0]===d[1]?1:2)/36*bestReply(p,s,d).e; return t; };
// state: {out:[…]} one entry per turn of stateOf(g).turns, resumable
function* analyseGen(g,state){ const st=stateOf(g), T=st.turns; state.out=state.out||[]; yield* ready(startPos());
  if(!BOFF.ready){ if(!BOFF.gen) BOFF.gen=buildBearoff(); while(!BOFF.ready){ if(BOFF.gen.next().done) break; yield 0; } }
  while(state.out.length<T.length){ const t=T[state.out.length]; let o={}; if(!t.end){ const c0=ctxOf({len:st.len,score:t.score,cube:t.cube,owner:t.owner,cubeOn:st.cubeOn,crawford:t.crawford,crawfordDone:false},t.cubeAct==='T'||t.cubeAct==='P'?1-t.s:t.s);
      if(t.cubeAct){ const y=yield* ahead(t.before,t.cubeAct==='D'?t.s:1-t.s,false), i=cubeInfo(y,c0); const l=t.cubeAct==='D'?i.lossDouble:t.cubeAct==='T'?i.lossTake:-i.lossTake; o={l:Math.max(0,l),b:t.cubeAct==='D'?(l>0?'wait':''):l>0?(t.cubeAct==='T'?'drop':'take'):''}; }
      else { const opening=t.d&&g.ev[t.n-1]&&g.ev[t.n-1][0]==='o', first=g.dice&&t.n===0;
        const pl=yield* deepRank(t.before,t.s,t.d,c0,4,0,playedPos(g,t)); const me=pl.find(x=>samePos(x.p,playedPos(g,t)));
        if(pl.length>1){ o.l=Math.max(0,pl[0].e-me.e); o.b=o.l>.005?posId(pl[0].p):''; } else o.f=1;
        o.w=me.y[0]; if(!opening&&!first){ const b=bestReply(t.before,t.s,t.d).e; o.k=b-rollAvg(t.before,t.s); yield 0; }
        // a double that was missed, or rightly left alone: counted only when it was close or wrong
        const cst={cubeOn:st.cubeOn,phase:'roll',crawford:t.crawford,owner:t.owner,side:t.s,len:st.len,score:t.score,cube:t.cube}; const prev=T[state.out.length-1];
        if(!opening&&!first&&canDouble(cst)&&!(prev&&prev.cubeAct==='T')){ const y=yield* ahead(t.before,t.s,false), i=cubeInfo(y,c0), l=-i.lossDouble; if(l>0){ o.cl=l; o.cb='double'; } else if(l>-.15) o.cl=0; } }
      if(o.l) o.l=Math.round(o.l*1e4)/1e4; if(o.k) o.k=Math.round(o.k*1e3)/1e3; if(o.w) o.w=Math.round(o.w*1e3)/1e3; if(o.cl) o.cl=Math.round(o.cl*1e4)/1e4; }
    state.out.push(o); yield {i:state.out.length,n:T.length}; }
  return analysisSummary(g,state); }
const playedPos=(g,t)=>posFrom(g.ev[t.n].slice(1));
function analysisSummary(g,state){ const T=stateOf(g).turns, sum=[0,0], n=[0,0], luck=[0,0], graph=[], cls=[], count=[{},{}];
  T.forEach((t,i)=>{ const o=state.out[i]||{}; let c=''; if(!t.end){ if(o.f) c='forced'; else if(o.l!=null){ sum[t.s]+=o.l; n[t.s]++; c=classify(o.l); count[t.s][c]=(count[t.s][c]||0)+1; }
      if(o.cl!=null){ sum[t.s]+=o.cl; n[t.s]++; if(o.cl>.02){ const k=classify(o.cl); count[t.s][k]=(count[t.s][k]||0)+1; } } if(o.k) luck[t.s]+=o.k; }
    cls.push(c); graph.push(t.end?(t.w===0?1:0):o.w!=null?(t.s===0?o.w:1-o.w):null); });
  for(let i=0;i<graph.length;i++) if(graph[i]==null) graph[i]=i?graph[i-1]:.5;
  return {acc:[accuracyOf(sum[0],n[0]),accuracyOf(sum[1],n[1])],luck:luck.map(x=>Math.round(x*100)/100),n,cls,graph,count}; }
// "Dice: a little in your favour" from the difference in luck
const luckWord=d=>Math.abs(d)<.15?0:Math.sign(d)*(Math.abs(d)<.6?1:Math.abs(d)<1.3?2:3);
