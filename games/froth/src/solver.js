// ===================== Froth solver and bots =====================
// Every shot that ends in the same slot is the same shot, so a position has about 15–40 different ones (twice that with
// the swap). A beam search over them proves a level can be won. Not finding a win proves nothing, unless nothing was cut.

// The different shots from here: [{slot, aim (the middle of its widest run of aims), n (aims in that run), bounces}].
// opts: {step, direct (no bounces)}
function listShots(st,opts){ const step=opts&&opts.step||1, tg=targets(st), by=new Map(); let run=null;
  const close=()=>{ if(!run) return; const o=by.get(run.slot), len=run.b-run.a+step; const better=!o||(run.bounces<o.bounces&&len>=12)||(run.bounces===o.bounces?len>o.n:o.n<12&&len>o.n); if(better) by.set(run.slot,{slot:run.slot,aim:(run.a+run.b)>>1,n:len,bounces:run.bounces}); run=null; };
  for(let a=0;a<AIMS;a+=step){ const f=flight(st,a,tg,false); if(f.slot<0||(opts&&opts.direct&&f.bounces)){ close(); continue; }
    if(run&&run.slot===f.slot&&run.bounces===f.bounces) run.b=a; else { close(); run={slot:f.slot,bounces:f.bounces,a,b:a}; } }
  close(); const out=[...by.values()].sort((a,b)=>a.slot-b.slot);
  // the middle of a run found with a coarse step might lie in a narrow gap: keep only aims that really reach the slot
  if(step>1) for(const s of out){ if(flight(st,s.aim,tg,false).slot!==s.slot) s.aim-=s.aim%step; }
  return out; }
// how many bubbles must go before each cork or fruit can be reached: steps through filled cells from the open air
function digDepth(st,kind){ const g=st.g, W=st.W, N=g.length+W*2, dist=new Int16Array(N).fill(-1), q=[], top=(((N/W)|0)-1)*W; let sum=0;
  for(let c=0;c<rowLen(st,(top/W)|0);c++){ dist[top+c]=0; q.push(top+c); }
  // 0–1 search: open cells cost 0, filled cells 1
  let cur=q, d=0; while(cur.length){ const nx=[]; for(let h=0;h<cur.length;h++){ const i=cur[h]; const n=around(st,i); for(let k=0;k<n;k++){ const j=NB[k]; if(j>=N||dist[j]>=0) continue; const c=g[j]; if(!c){ dist[j]=d; cur.push(j); } else { const kd=c&15; dist[j]=d+1; if(kd===kind) sum+=d; nx.push(j); } } } cur=nx; d++; }
  return sum; }
// how good a position looks for its goals (higher is better)
function posValue(st){ const g=st.g, c=counts(st); let v=0, single=0; const flav=new Set();
  if(st.won) return 1e6-st.shots*100+st.score/1e4; if(st.over) return -1e6;
  for(let i=0;i<g.length;i++){ const x=g[i]; if(!x) continue; const k=x&15; if(k===BUB){ flav.add(x>>4&15); const m=1<<(x>>4&15), n=around(st,i); let same=0; for(let k2=0;k2<n;k2++) if(maskOf(g[NB[k2]]||0)&m) same++; if(!same) single++; if(x&COAT) v-=8; } }
  const clear=st.goals.some(q=>q.t==='clear')||!st.goals.length;
  v-=clear?c.left*10+(c.any-c.left)*2+single*4+flav.size*12:c.any*2+single*1.5+flav.size*3;
  for(const q of st.goals){ if(q.t==='rescue') v-=c.fruit*70+digDepth(st,FRUIT)*4; else if(q.t==='uncork') v-=c.cork*70+digDepth(st,CORK)*22; }
  const low=c.low+st.ceil; if(low>=9) v-=(low-8)*30; if(st.lights) v-=st.lit*4+Math.max(0,st.ceil)*8;
  return v; }
// Beam search as a generator, so the phone can run it in short slices. Returns {win, path:[[aim,swap],…], proven, first}
//  win: a winning line was found · proven: nothing was cut, so "no win" is certain · first: the best-looking shot otherwise
function* solveGen(st0,opts){ opts=opts||{}; const width=opts.width||120, step=opts.step||1, maxD=opts.depth||60; let cut=step>1&&!opts.exactStep, level=[{st:st0,path:null}], best=null, work=0;
  const unroll=p=>{ const o=[]; for(;p;p=p.up) o.push([p.aim,p.swap]); return o.reverse(); };
  for(let d=0;d<maxD&&level.length;d++){ const seen=new Set(), next=[];
    for(const nd of level){ const shots=listShots(nd.st,opts), swaps=nd.st.noSwap||!nd.st.next||nd.st.next===nd.st.cur?[0]:[0,1];
      for(const s of shots) for(const w of swaps){ const c=cloneSt(nd.st); if(c.endless) c.endless=Object.assign({},c.endless); if(w) swapBubbles(c); land(c,s.slot,s.bounces); const path={aim:s.aim,swap:w,up:nd.path};
        if(c.won) return {win:true,path:unroll(path),proven:true,first:null,states:c};
        if(c.over) continue; const key=posKey(c); if(seen.has(key)) continue; seen.add(key); next.push({st:c,path,v:posValue(c)+(opts.score?c.score*opts.score:0)}); }
      if(++work%(opts.chunk||4)===0) yield d; }
    next.sort((a,b)=>b.v-a.v); if(next.length&&(!best||next[0].v>best.v||opts.last)) best=next[0];
    if(next.length>width){ next.length=width; cut=true; } level=next; if(level.length&&d===maxD-1) cut=true; }
  return {win:false,path:best?unroll(best.path):[],proven:!cut,first:best?unroll(best.path)[0]:null}; }
function posKey(st){ let a=5381, b=52711; const g=st.g; for(let i=0;i<g.length;i++){ const c=g[i]; if(c){ a=Math.imul(a^(i*8191+c),0x01000193); b=Math.imul(b^(c*131+i),0x5bd1e995); a^=a>>>13; } } const lo=Math.min(st.cur,st.next), hi=Math.max(st.cur,st.next);
  return (a>>>0)*4096+(b>>>20)+'|'+(st.noSwap?st.cur+','+st.next:lo+','+hi)+'|'+st.ceil+','+st.lit+','+st.off; }
function solve(st,opts){ const it=solveGen(st,opts); let r; do r=it.next(); while(!r.done); return r.value; }
// does a stored line win? path: [[aim, swap], …]
function replay(st,path){ const c=cloneSt(st); if(c.endless) c.endless=Object.assign({},c.endless); for(const [a,w] of path){ if(c.over) break; if(!shoot(c,a,w)) return null; } return c; }

// ---------- trick shots: the full tree ----------
// All winning lines, told apart by the positions they pass through. Returns {n, path}
function trickSolutions(st0,opts){ let n=0, path=null; const lim=opts&&opts.max!=null?opts.max:50, sig=new Set();
  const go=(st,p,s)=>{ if(n>lim||!trickHope(st)) return; for(const x of listShots(st,opts)){ const c=cloneSt(st); land(c,x.slot,x.bounces); const q=p.concat([[x.aim,0]]);
      if(c.won){ const k=s+posKey(c); if(!sig.has(k)){ sig.add(k); n++; if(!path) path=q; } } else if(!c.over) go(c,q,s+posKey(c)+'>'); if(n>lim) return; } };
  go(st0,[],''); return {n,path}; }
// Can the bubbles still to come clear the board at all? Generous on purpose: it takes away every bubble of every flavour
// to come (if two are there to match) and lets the rest fall. If flavours are still hanging, nothing can win.
function trickHope(st){ const g=st.g; let m=0; for(let k=st.dealt-2;k<st.queue.length;k++){ const f=flavOf(st.queue[k]); let c=0; for(const x of g) if((x&15)===BUB&&flavOf(x)===f) c++; if(c>=2) m|=1<<f; }
  const h=g.map(x=>(x&15)===BUB&&m&1<<flavOf(x)?0:x), t={W:st.W,off:st.off,g:h}; dropLoose(t,{drops:[],fruit:0,ice:0}); return !h.some(x=>(x&15)===BUB); }

// ---------- the person bot: sets shot limits and targets ----------
// Looks only at the bubble in the tap and the next one, takes the best-looking pop, rarely banks, and misses its slot by
// one about 1 shot in 12.
const PERSON={miss:1/12,bank:.15,noise:9,step:4};
function personValue(st,s,cell){ const c=cloneSt(st); c.cur=cell; if(c.endless) return 0; const goals=st.goals.map(g=>g.t), W=st.W; let v=0;
  // what the eye sees: pops, drops and goal pieces, not the ceiling or what comes next
  const lit=c.lights; c.lights=0; const r=land(c,s.slot,s.bounces); c.lights=lit; const np=r.pops.length, nd=r.drops.length;
  if(np){ v=20+np*4+nd*7+r.fruit*60+r.corks*70; if(!goals.includes('clear')) for(const p of r.pops) v+=(LINE-((p.i/W)|0))*.5; }
  else { const n=around(st,s.slot); let same=0; const m=maskOf(cell); for(let k=0;k<n;k++) if(maskOf(st.g[NB[k]]||0)&m) same++; v=same*9-((s.slot/W)|0)*2.2-(n-same)*.8; }
  if(((s.slot/W)|0)+st.ceil>=LINE-1&&!np) v-=80; return v; }
function personMove(st,rnd){ const all=listShots(st,{step:PERSON.step}).filter(s=>s.n>=8), direct=all.filter(s=>!s.bounces), useBank=rnd()<PERSON.bank||!direct.length, shots=useBank?all:direct; if(!shots.length) return {aim:MID,swap:0};
  let best=null, bv=-1e9; const seen=st.endless?null:1;
  for(const w of st.noSwap||!st.next||st.next===st.cur?[0]:[0,1]) for(const s of shots){ const v=(seen?personValue(st,s,w?st.next:st.cur):personValueC(st,s,w?st.next:st.cur))+(rnd()-.5)*PERSON.noise-w*3; if(v>bv){ bv=v; best={s,w}; } }
  let s=best.s; if(rnd()<PERSON.miss){ const byAim=all.slice().sort((a,b)=>a.aim-b.aim), k=byAim.indexOf(s), o=byAim[k+(rnd()<.5?-1:1)]; if(o) s=o; }
  return {aim:s.aim,swap:best.w}; }
// Classic has no goals: the same eye, without letting the look-ahead add rows
function personValueC(st,s,cell){ const c=cloneSt(st); c.endless=null; c.lights=0; c.goals=[]; c.limit=0; c.cur=cell; const r=land(c,s.slot,s.bounces), np=r.pops.length, W=st.W;
  if(np) return 20+np*4+r.drops.length*7+((s.slot/W)|0)*1.5; const n=around(st,s.slot); let same=0; const m=maskOf(cell); for(let k=0;k<n;k++) if(maskOf(st.g[NB[k]]||0)&m) same++; return same*9-((s.slot/W)|0)*2.2-(((s.slot/W)|0)>=LINE-1?80:0); }
function personPlay(cfg,noise,cap){ const st=newGame(Object.assign({},cfg,{limit:0})), rnd=rngFor('person|'+noise); while(!st.over&&st.shots<(cap||90)){ const m=personMove(st,rnd); if(!shoot(st,m.aim,m.swap)) break; }
  return {won:st.won,shots:st.shots,st}; }
