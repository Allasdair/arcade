// ===================== Safe Across lanes: the crossing generator and the route checker =====================
// Every stretch between two resting places is checked before it's used: a route must exist at a person's pace, with space
// to spare round every vehicle, whenever you happen to set off, with no wait over 4 s. A stretch that fails is redrawn.

// ---------- difficulty (index 0-3; the endless mode slides between them) ----------
const DIFF_IDS=['easy','normal','hard','expert'];
const DIFFS={easy:{name:'Easy',d:0,mult:1},normal:{name:'Normal',d:1,mult:1.5},hard:{name:'Hard',d:2,mult:2},expert:{name:'Expert',d:3,mult:2.5}};
const TUNE={ // cells, cells a second, seconds
  traffic:[[1.0,2.2],[1.6,3.4],[2.2,4.6],[2.8,5.8]], gap:[[3.5,5.5],[3.2,5.0],[3.0,4.6],[3.0,4.4]],
  river:[[0.7,1.2],[0.9,1.7],[1.2,2.2],[1.5,2.8]], raft:[[3,4],[2,4],[2,3],[2,3]], rgap:[[1.2,2.0],[1.3,2.3],[1.4,2.5],[1.5,2.7]],
  train:[[9,12],[7.5,10],[6.5,8.5],[5.5,7.5]], run:[2,3,4,5], littles:[[1,2],[2,3],[3,4],[4,5]],
  pace:[30,25,22,19] }; // ticks between hops the checker allows itself (0.50, 0.42, 0.37, 0.32 s)
const tune2=(k,d)=>{ const a=TUNE[k], i=Math.min(2,Math.floor(d)), f=d-i; return [a[i][0]+(a[i+1][0]-a[i][0])*f,a[i][1]+(a[i+1][1]-a[i][1])*f]; };
const paceFor=d=>{ const i=Math.min(2,Math.floor(d)); return Math.round(TUNE.pace[i]+(TUNE.pace[i+1]-TUNE.pace[i])*(d-i)); };
const LENGTHS={short:{name:'Short',rows:20},medium:{name:'Medium',rows:35},long:{name:'Long',rows:50},endless:{name:'The Long Way Home',rows:0}};
// what each country is made of (weights)
const COUNTRY={mixed:{name:'Mixed',w:{road:5,cycle:1.4,river:3,pads:.8,rail:1,farm:.9}},roads:{name:'Roads',w:{road:5,cycle:1.6,farm:.7}},
  rivers:{name:'Rivers',w:{river:5,pads:1.5,road:.6}},rails:{name:'Railways',w:{rail:4,road:2,cycle:.5}}};

// ---------- one lane ----------
const unit=v=>Math.max(1,Math.round(v*U)), speed=v=>Math.max(4,Math.round(v*U*16/60));
function fill(R,L,cells,next){ let o=0; const min=Math.round(cells*U); while(o<min||L.items.length<2){ const [items,gap]=next(); for(const it of items){ L.items.push(Object.assign({o:o+it.at},it.b)); } const last=items[items.length-1]; o+=last.at+last.b.w+unit(gap); } L.loop=o; return L; }
function makeLane(R,t,d,dir){ const gap=tune2('gap',d);
  if(t==='road'){ const tr=tune2('traffic',d), slow=R()<.13; let v=rbetween(R,tr[0],tr[1]); if(slow) v=Math.max(.7,v*.5);
    return fill(R,{t,dir,sp:speed(v),items:[]},15,()=>{ const k=slow?(R()<.7?'tractor':'van'):pickW(R,[['car',5],['van',2.4],['lorry',v>tr[1]*.8?1:2]]), w={car:1.5,van:2,lorry:2.6,tractor:1.6}[k]; return [[{at:0,b:{w:unit(w),k,c:rint(R,6)}}],rbetween(R,gap[0],gap[1])]; }); }
  if(t==='cycle'){ const tr=tune2('traffic',d);
    return fill(R,{t,dir,sp:speed(rbetween(R,(tr[0]+tr[1])/2,tr[1]*1.1)),items:[]},15,()=>{ const n=1+rint(R,3), a=[]; for(let i=0;i<n;i++) a.push({at:i*unit(1.15),b:{w:unit(.8),k:'bike',c:rint(R,6)}}); return [a,rbetween(R,gap[0]+.6,gap[1]+1)]; }); }
  if(t==='river'){ const rv=tune2('river',d), rl=tune2('raft',d), rg=tune2('rgap',d), k=pickW(R,[['log',5],['barge',1.6],['punt',1.8]]); let v=rbetween(R,rv[0],rv[1]); if(k==='barge') v=rv[0]*.9;
    return fill(R,{t,dir,sp:speed(v),items:[]},14,()=>{ const w=k==='barge'?4+rint(R,2):k==='punt'?Math.max(2,Math.floor(rl[0])):Math.round(rbetween(R,rl[0],rl[1])); return [[{at:0,b:{w:w*U,k,c:rint(R,4)}}],rbetween(R,rg[0],rg[1])]; }); }
  if(t==='pads'){ let p=[]; do{ p=[]; for(let c=0;c<COLS;c++) if(R()<.6) p.push(c); }while(p.length<4||p.length>7); return {t,pads:p}; }
  if(t==='rail'){ const tp=tune2('train',d), per=Math.round(rbetween(R,tp[0],tp[1])*60); return {t,dir,per,off:rint(R,per),c:rint(R,3)}; }
  if(t==='farm') return fill(R,{t,dir,sp:speed(rbetween(R,.7,1.1)),walk:90+rint(R,60),stop:50+rint(R,50),items:[]},13,()=>{ const n=1+rint(R,3), a=[]; for(let i=0;i<n;i++) a.push({at:i*unit(1),b:{w:unit(.85),k:'sheep',c:rint(R,3)}}); return [a,rbetween(R,2.4,4.5)]; });
  return {t:'grass',block:[]}; }
// bushes and walls: along the sides, now and then one in the middle; never a pocket you'd have to back out of
function makeGrass(R,n){ const b=[]; let l=0, r=0; for(let i=0;i<n;i++){ if(R()<.5) l++; else r++; } l=Math.min(l,2); r=Math.min(r,2); for(let i=0;i<l;i++) b.push(i); if(n&&R()<.35) b.push(3+rint(R,3)); for(let i=r-1;i>=0;i--) b.push(COLS-1-i); return {t:'grass',block:b,v:rint(R,1000)}; }

// ---------- the route search ----------
// Moves through time, a hop at a time, at a set pace. o: {lane(r), row,x,t,off (lane time − tick), littles:[{i,row,x,raft}],
// need (bitmask), lo,hi (rows allowed), from (lily pads below this row are out: they may still be under), goal(node), pace, pad (extra space, in units), slack (ticks early or late), limit (ticks)}
// Returns {path:[[tick,dir]…], t, x, row} or null.
const STEP=5, WAIT_MAX=240;
function laneClear(L,x,a,b,pad,slack){ // nothing touches an animal at x from lane-time a to b, give or take slack ticks
  a-=slack; b+=slack; const h=BODY+pad;
  if(L.t==='rail'){ const lo=railPhase(L,a), len=b-a; return lo+len<L.per-TRAIN_PASS; }
  const s0=shift(L,Math.max(0,a)), D=shift(L,Math.max(0,b))-s0, base=L.dir>0?s0:-s0-D;
  for(const it of L.items){ const u=mod(x+h-(it.o+base),L.loop); if(u>0&&u<it.w+D+2*h) return false; } return true; }
function findRoute(o){ const pace=o.pace, pad=o.pad===undefined?26:o.pad, slack=o.slack===undefined?4:o.slack, limit=o.t+o.limit, off=o.off||0, goalMask=o.need||0;
  const buckets=[], seen=new Set(), b0=o.t; let count=0;
  const LT=t=>t+off;
  const push=n=>{ if(n.t>limit) return; const key=((((n.row-o.lo)*48+((n.x>>6)+2))*64+(n.mask&63))*4096)+Math.floor((n.t-b0)/STEP); if(seen.has(key)) return; seen.add(key); const i=Math.floor((n.t-b0)/STEP); (buckets[i]||(buckets[i]=[])).push(n); };
  const grab=n=>{ if(!goalMask) return n; for(const p of o.littles){ if(p.row!==n.row||n.mask>>p.b&1) continue; let lx=p.x; if(p.raft!==undefined){ const L=o.lane(n.row); lx=nearLeft(L,L.items[p.raft],n.x,n.t)+p.x; } if(Math.abs(n.x-lx)<=150) n.mask|=1<<p.b; } return n; };
  const dwell=(n,L,a,b)=>{ // can the animal stay where it is from tick a to b?
    if(L.t==='grass') return true;
    if(L.t==='river'){ const l=nearLeft(L,L.items[n.raft],n.x,n.t), x=n.x+(L.dir*shift(L,b)-L.dir*shift(L,n.t)); return x>=60&&x<=FIELD-60; }
    if(L.t==='pads') return b-n.at<=PAD_SINK-10;
    return laneClear(L,n.x,LT(a),LT(b),pad,slack); };
  const drift=(n,L,b)=>L.t==='river'?n.x+L.dir*(shift(L,b)-shift(L,n.t)):n.x;
  push(grab({row:o.row,x:o.x,t:o.t,at:o.t,raft:o.raft===undefined?-1:o.raft,mask:0,p:null,d:''}));
  for(let i=0;i<buckets.length;i++){ const B=buckets[i]; if(!B) continue; for(let q=0;q<B.length;q++){ const n=B[q]; if(++count>60000) return null; const L=o.lane(n.row);
      if(o.goal(n)&&(n.mask&goalMask)===goalMask){ const path=[]; let m=n; while(m){ if(m.d) path.push([m.h,m.d]); m=m.p; } path.reverse(); return {path,t:n.t,x:n.x,row:n.row,count}; }
      // wait a little
      if(n.t+STEP-n.at<=WAIT_MAX&&dwell(n,L,n.t,n.t+STEP)) push({row:n.row,x:drift(n,L,n.t+STEP),t:n.t+STEP,at:n.at,raft:n.raft,mask:n.mask,p:n.p,d:n.d,h:n.h});
      // or hop
      if(!dwell(n,L,n.t,n.t+HOP/2)) continue;
      const land=n.t+HOP, next=n.t+Math.max(pace,HOP+1);
      for(const d of ['u','l','r','d']){ let row=n.row, x=n.x; if(d==='u') row++; else if(d==='d') row--; else if(L.t==='river'){ x+=d==='l'?-U:U; if(x<60||x>FIELD-60) continue; } else { const c=xCol(x)+(d==='l'?-1:1); if(c<0||c>=COLS) continue; x=colX(c); }
        if(row<o.lo||row>o.hi) continue; const M=o.lane(row); if(!M) continue; let raft=-1, nx=x;
        if(M.t==='river'){ raft=raftAt(M,x,land); if(raft<0) continue; const it=M.items[raft], l=nearLeft(M,it,x,land); if(x<l+RAFT_IN||x>l+it.w-RAFT_IN) continue; nx=x+M.dir*(shift(M,next)-shift(M,land)); if(nx<60||nx>FIELD-60) continue; }
        else { const c=xCol(x); x=nx=colX(c); if(M.gate){ if(!M.gate.includes(c)||(n.mask&goalMask)!==goalMask) continue; } else if(M.t==='grass'){ if(M.block.includes(c)) continue; }
          else if(M.t==='pads'){ if(!M.pads.includes(c)||row<(o.from||0)) continue; let m=n, bad=false; while(m&&land-m.t<PAD_SINK+PAD_BACK+20){ if(m.row===row&&xCol(m.x)===c){ bad=true; break; } m=m.p; } if(bad||next-land>PAD_SINK-10) continue; }
          else if(!laneClear(M,x,LT(n.t+HOP/2),LT(next),pad,slack)) continue; }
        push(grab({row,x:nx,t:next,at:land,raft,mask:n.mask,p:n,d,h:n.t})); } } }
  return null; }

// ---------- building a world ----------
// A world holds the lanes, little ones and pickups made from cfg; it's cached by the parts of cfg that shape it, never saved.
const WORLDS=new Map();
const GEN_KEYS=['seed','rows','d','country','types','run','littles','endless','quiet','fast','float'];
const worldKey=cfg=>JSON.stringify(GEN_KEYS.map(k=>cfg[k]===undefined?null:cfg[k]));
function worldFor(cfg){ const k=worldKey(cfg); let W=WORLDS.get(k); if(!W){ W=cfg.quiet?makeQuiet(cfg):makeWorld(cfg); if(WORLDS.size>6) WORLDS.delete(WORLDS.keys().next().value); WORLDS.set(k,W); } return W; }
const PHASES=[137,611,1709]; // the checker also sets off at these other moments, since nobody arrives exactly on time
function makeWorld(cfg){
  const lanes=[makeGrass(rngFrom(cfg.seed+'|first'),2)]; lanes[0].start=true; lanes[0].block=[0,8];
  const N=cfg.endless?Infinity:cfg.rows, W={lanes,littles:[],pickups:[],byRow:{},pickRow:{},perfect:0,path:[],redraws:0,rows:cfg.endless?0:cfg.rows,sections:[]};
  const R0=rngFrom(cfg.seed+'|plan'), want=cfg.endless?0:cfg.littles, spots=[]; for(let i=0;i<want;i++) spots.push((i+.35+.5*R0())/want*(N-3)+1);
  let at={row:0,x:colX(4),t:0}, sec=0, nextLittle=cfg.endless?8:0, nextPick=4+rint(R0,5), done=false, flip=1, pend=[]; // pend: little ones waiting in the current resting row
  W.lane=r=>lanes[r]||null; W.littlesAt=r=>W.byRow[r]||[]; W.pickupsAt=r=>W.pickRow[r]||[];
  const dAt=r=>cfg.endless?Math.min(3,r/200*3):cfg.d;
  const weights=()=>{ const w=cfg.types||COUNTRY[cfg.country||'mixed'].w; return Object.entries(w); };
  function addLittle(p){ p.i=W.littles.length; W.littles.push(p); (W.byRow[p.row]||(W.byRow[p.row]=[])).push(p); return p; }
  function section(){ const r0=lanes.length-1, d=dAt(r0), D=Math.min(3,Math.round(d)), pace=paceFor(d), maxRun=cfg.run||TUNE.run[D];
    const left=N-1-r0; // rows still to fill before the last resting row
    if(left<=0){ finish(); return; }
    for(let a=0;a<80;a++){ const R=rngFrom(`${cfg.seed}|s${sec}|${a}`);
      let k=1+rint(R,maxRun); if(R()<.45) k=Math.max(k,Math.min(maxRun,2)); if(a>40) k=Math.min(k,2); if(a>60) k=1; k=Math.min(k,left-1); if(left-1-k===1&&k<maxRun) k++; if(k<1) k=0;
      const add=[]; let dir=R()<.5?1:-1, rails=0, first=null;
      for(let i=0;i<k;i++){ let t=pickW(R,weights()); if(first&&R()<.5) t=first; if(t==='rail'){ if(++rails>2) t=weights().some(w=>w[0]==='road')?'road':t; } first=t; add.push(makeLane(R,t,d,dir)); if(R()<.72) dir=-dir; }
      const g=makeGrass(R,rint(R,4)); add.push(g); const r1=r0+k+1, lane=r=>r>r0?add[r-r0-1]||null:lanes[r];
      if(add.length>1&&isWater(add[add.length-2])) g.block=g.block.filter(c=>c===0||c===COLS-1); // a bank you can always step out on
      // a little one riding a raft, now and then
      let floating=null; const due=!cfg.endless?spots.length&&spots[0]<=r1:r1>=nextLittle;
      if(due&&cfg.float!==false&&d>=1&&R()<.35){ const rs=add.map((L,i)=>[L,i]).filter(([L])=>L.t==='river'); if(rs.length){ const [L,i]=rs[rint(R,rs.length)], j=rint(R,L.items.length); floating={row:r0+1+i,raft:j,x:Math.round(L.items[j].w/2)}; } }
      const ls=pend.concat(floating?[floating]:[]).map((p,b)=>Object.assign({},p,{b})), need=(1<<ls.length)-1;
      const lim=60*(9+3*(k+1)+(ls.length?8:0)), base={lane,littles:ls,lo:Math.max(0,r0-2),hi:r1,from:r0,pace,off:0,limit:lim,goal:n=>n.row===r1};
      const main=findRoute(Object.assign({},base,{row:at.row,x:at.x,t:at.t,need})); if(!main){ W.redraws++; continue; }
      let ok=true; for(const ph of PHASES){ let c; do c=rint(R,COLS); while(lanes[r0].block.includes(c)); if(!findRoute(Object.assign({},base,{lo:r0,row:r0,x:colX(c),t:at.t+ph,need:0,limit:60*(6+3*(k+1))}))){ ok=false; break; } }
      if(!ok){ W.redraws++; continue; }
      // accepted
      lanes.push(...add); W.sections.push([r0,r1]); W.path.push(...main.path); at={row:r1,x:main.x,t:main.t}; pend=[]; if(floating) addLittle(floating);
      if(due&&!floating){ const c=xCol(main.x), free=[]; for(let i=0;i<COLS;i++) if(!g.block.includes(i)&&Math.abs(i-c)>=2) free.push(i); const near=free.filter(i=>{ for(let j=Math.min(i,c);j<=Math.max(i,c);j++) if(g.block.includes(j)) return false; return true; }), from=near.length?near:free;
        if(from.length) pend.push(addLittle({row:r1,x:colX(from[rint(R,from.length)])})); else { g.block=[]; pend.push(addLittle({row:r1,x:colX(c>4?1:7)})); } }
      if(due){ if(cfg.endless) nextLittle=r1+12+rint(R,6); else spots.shift(); }
      while(nextPick<=r1){ if(nextPick>r0){ const L=lane(nextPick); let c=rint(R,COLS), k=pickW(R,[['beetle',5],['leaf',1.5],['clover',1.4]]); const okLane=L.t==='grass'?!L.block.includes(c):L.t==='road'||L.t==='cycle'||L.t==='farm'||L.t==='rail';
            if(okLane&&!(W.byRow[nextPick]||[]).some(p=>p.raft===undefined&&p.x===colX(c))){ const p={i:W.pickups.length,k,row:nextPick,x:colX(c)}; W.pickups.push(p); (W.pickRow[nextPick]||(W.pickRow[nextPick]=[])).push(p); nextPick+=5+rint(R,6); } else nextPick++; } else nextPick++; }
      sec++; return; }
    throw new Error('no safe stretch found'); }
  function finish(){ const top=lanes.length-1; lanes.push({t:'grass',gate:[3,4,5],block:[]}); lanes[top].block=lanes[top].block.filter(c=>c<1||c>7);
    while(spots.length&&W.littles.length<want){ spots.shift(); const free=[1,7,0,8,2,6].filter(c=>!lanes[top].block.includes(c)&&!(W.byRow[top]||[]).some(p=>p.x===colX(c))); pend.push(addLittle({row:top,x:colX(free[0])})); }
    const ls=pend.map((p,b)=>Object.assign({},p,{b})), rt=findRoute({lane:W.lane,littles:ls,need:(1<<ls.length)-1,lo:Math.max(0,top-2),hi:top+1,from:top,row:at.row,x:at.x,t:at.t,pace:paceFor(cfg.d),limit:60*30,goal:n=>n.row===top+1});
    if(!rt){ lanes[top].block=[]; const r2=findRoute({lane:W.lane,littles:ls,need:(1<<ls.length)-1,lo:Math.max(0,top-2),hi:top+1,from:top,row:at.row,x:at.x,t:at.t,pace:paceFor(cfg.d),limit:60*30,goal:n=>n.row===top+1}); if(!r2) throw new Error('no way home'); W.path.push(...r2.path); W.perfect=r2.t; }
    else { W.path.push(...rt.path); W.perfect=rt.t; } done=true; W.top=top+1; }
  W.ensure=r=>{ if(cfg.endless) while(lanes.length<=r) section(); };
  if(cfg.endless) W.ensure(40); else while(!done) section();
  return W; }

// ---------- Quiet Road: traffic moves a whole number of cells each time you hop ----------
// Everything sits on whole cells between hops. The puzzle is solved in full; the seed is only used if it has an answer.
function makeQuiet(cfg){ const R=rngFrom(cfg.seed+'|quiet'), lanes=[Object.assign(makeGrass(R,0),{start:true})], N=cfg.rows, W={lanes,littles:[],pickups:[],byRow:{},pickRow:{},rows:N,sections:[],redraws:0,path:[],perfect:0};
  W.lane=r=>lanes[r]||null; W.littlesAt=r=>W.byRow[r]||[]; W.pickupsAt=()=>[]; W.ensure=()=>{};
  while(lanes.length<N-1){ const k=Math.min(N-1-lanes.length,2+rint(R,cfg.run-1)); let dir=R()<.5?1:-1;
    for(let i=0;i<k;i++){ const n=1+(R()<cfg.fast?1:0), L={t:'road',dir,sp:n*U*16/HOP,items:[]}; let o=0; while(o<14){ const kd=pickW(R,[['car',4],['van',3],['lorry',2]]), cells={car:1,van:2,lorry:3}[kd], w={car:320,van:2*U,lorry:666}[kd]; if(o+cells>13) break; L.items.push({o:o*U+(cells*U-w)/2+(0),w,k:kd,c:rint(R,6)}); o+=cells+2+rint(R,4); } L.loop=Math.max(14,o)*U; lanes.push(L); if(R()<.7) dir=-dir; }
    if(lanes.length<N-1) lanes.push(makeGrass(R,rint(R,5))); }
  while(lanes.length<N) lanes.push(makeGrass(R,2)); lanes[N-1].block=lanes[N-1].block.filter(c=>c<2||c>6); lanes.push({t:'grass',gate:[3,4,5],block:[]}); W.top=N;
  const rest=lanes.map((L,r)=>[L,r]).filter(([L,r])=>L.t==='grass'&&r>0&&r<N); for(let i=0;i<cfg.littles&&rest.length;i++){ const [L,r]=rest.splice(rint(R,rest.length),1)[0], free=[]; for(let c=0;c<COLS;c++) if(!L.block.includes(c)&&(c<3||c>5)) free.push(c); if(!free.length) continue; const p={i:W.littles.length,row:r,x:colX(free[rint(R,free.length)])}; W.littles.push(p); (W.byRow[r]||(W.byRow[r]=[])).push(p); }
  return W; }
// the shortest answer to a Quiet Road puzzle, found by trying every position (breadth first, using the game's own step)
function solveQuiet(cfg,cap){ const W=worldFor(cfg), lcm=(a,b)=>{ let x=a,y=b; while(y) [x,y]=[y,x%y]; return a/x*b; };
  let per=1; for(const L of W.lanes) if(L.t==='road') per=lcm(per,L.loop/U/(L.sp*HOP/16/U)%1?L.loop/U:L.loop/U/(L.sp*HOP/16/U));
  const hits=(r,x,t)=>{ const L=W.lane(r); return L.t==='road'&&laneHits(L,x,t); }, full=(1<<W.littles.length)-1;
  const grab=(r,x,m)=>{ for(const p of W.littlesAt(r)) if(Math.abs(p.x-x)<=160) m|=1<<p.i; return m; };
  let cur=[{r:0,c:4,m:0,p:null,d:''}]; const seen=new Set(['0,4,0,0']);
  for(let n=0;n<(cap||80)&&cur.length;n++){ const next=[]; for(const s of cur) for(const d of ['u','l','r','d']){ const r=s.r+(d==='u'?1:d==='d'?-1:0), c=s.c+(d==='l'?-1:d==='r'?1:0); if(r<0||c<0||c>=COLS) continue; const L=W.lane(r); if(!L) continue;
        if(L.gate){ if(!L.gate.includes(c)||s.m!==full) continue; } else if(L.t==='grass'&&L.block.includes(c)) continue;
        const t0=n*HOP; let ok=true; for(let k=1;k<HOP&&ok;k++) ok=k<=HOP/2?!hits(s.r,colX(s.c),t0+k):L.gate?true:!hits(r,colX(c),t0+k); if(ok&&!L.gate&&hits(r,colX(c),t0+HOP)) ok=false; if(!ok) continue;
        const m=grab(r,colX(c),s.m), q={r,c,m,p:s,d}; if(L.gate){ let a='', z=q; while(z){ a=z.d+a; z=z.p; } return a; }
        const key=`${r},${c},${m},${(n+1)%per}`; if(seen.has(key)) continue; seen.add(key); next.push(q); }
    cur=next; }
  return null; }
