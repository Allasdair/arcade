// ===================== Test players (tuning and tests only; not in the shipped game) =====================
// casual: sees monsters only within 6 cells and 0.35 s late, and misses one turn in twenty. strong: sees everything at once.
function makeBot(kind,seed){ return {kind,seed,R:rngFrom('bot|'+kind+'|'+seed),hist:[],last:-1,plan:-1,left:-1,since:0}; }
const BOT_LAG=21, BOT_SEE=6, BOT_MISS=.05;
// strong also looks 3.5 s ahead: if its first choice gets it caught, it tries the others
function cloneRun(st){ const c=st.cfg; st.cfg=null; const o=JSON.parse(JSON.stringify(st)); st.cfg=c; o.cfg=c; return o; }
function rollout(st,d,n){ const s=cloneRun(st), B=makeBot('greedy',0), c0=s.stats.caught, g0=s.gold.length; if(d>=0) step(s,[d]); for(let k=0;k<n;k++){ if(s.phase!=='play') break; step(s,botInput(B,s)); if(s.stats.caught>c0) return k-1000; } return (g0-s.gold.length)*10+(s.phase==='clear'?500:0); }
function botInput(B,st){ if(B.kind!=='strong') return greedyInput(B,st); const id0=B.last, r=greedyInput(B,st); if(st.phase!=='play'||st.h.pass||B.last===id0) return r;
  // going round in circles for 10 s: a few loose moves. Tries after the first also hesitate now and then, so that no two are alike
  if(st.gold.length!==B.left){ B.left=st.gold.length; B.since=st.tick; } const loose=(st.tick-B.since)%600>480&&st.tick-B.since>480; if(B.seed&&rnd(B.R)<.03) return [];
  const D=dungeonOf(st), at=nextOf(D,st.h); if(loose&&rnd(B.R)<.3){ const o=[0,1,2,3].filter(d=>isOpen(D,at,d)&&rollout(st,d,120)>=0); if(o.length) return [o[rint(B.R,o.length)]]; } if(!st.m.some(m=>m.r!=='jailer'&&dd(D,nextOf(D,m),at)<=9)) return r;
  const g=r.length?r[0]:-1; let best=g, bv=rollout(st,g,210); if(bv>=0) return r; for(let d=0;d<4;d++){ if(d===g||!(isOpen(D,at,d)||d===opp(st.h.d)||passFrom(D,at,d))) continue; const v=rollout(st,d,210); if(v>bv){ bv=v; best=d; } } return best>=0?[best]:[]; }
function greedyInput(B,st){ const D=dungeonOf(st), h=st.h, casual=B.kind==='casual';
  B.hist.push({stone:st.stone,m:st.m.map(m=>({r:m.r,s:m.s,t:m.t,c:nearCell(D,m),d:m.d,i:m.i}))}); if(B.hist.length>BOT_LAG+1) B.hist.shift();
  if(st.phase!=='play'||h.pass) return [];
  // decide once per cell, on the way to its middle
  const at=h.p>0?h.c+D.step[h.d]:h.c, k=st.tick>>4; const id=at*4+h.d+(h.mv?0:1e6+k); if(id===B.last&&h.mv) return []; B.last=id;
  const see=casual?B.hist[0]:B.hist[B.hist.length-1], V=HERO_V, v0=unitsFor(fcOf(st).spd), dgr=[];
  for(const m of see.m){ if(m.r==='jailer') continue; const real=dd(D,m.c,at); if(casual&&real>BOT_SEE) continue; if(see.stone>40&&m.r!=='mino') continue; const asleep=m.r==='sleeper'&&(m.s==='sleep'||m.s==='wake'); if(m.s==='sleep'&&!casual) continue;
    dgr.push({c:m.c,d:m.d,v:m.r==='sleeper'?unitsFor(Math.min(104,fcOf(st).spd+14)):m.r==='mino'?(m.s==='charge'||m.s==='stamp'?unitsFor(210):Math.min(unitsFor(72),v0)):v0,asleep,line:m.r==='mino'&&(m.s==='stamp'||m.s==='charge')}); }
  const T=new Float64Array(D.N).fill(1e9); // when a monster could reach each cell, in ticks
  for(const m of dgr){ const back=isOpen(D,m.c,opp(m.d))?m.c+D.step[opp(m.d)]:-1; for(let i=0;i<D.N;i++){ let n=D.dist[D.ix[m.c]*D.N+i]; if(back>=0&&!m.asleep&&D.dist[D.ix[back]*D.N+i]<n) n+=casual?2:4; let t=n*U/m.v+(m.asleep?45:0); if(t<T[i]) T[i]=t; } if(m.asleep) T[D.ix[m.c]]=1e9; }
  const cell=U/V, seen=new Int16Array(D.N).fill(-1), dep=new Int16Array(D.N).fill(0), first=new Int8Array(D.N).fill(-1), q=[at]; seen[D.ix[at]]=0; const margin=casual?9:7;
  const goals=st.open?[D.stairs]:st.gold; const want=new Set(goals); let best=null, bestRun=null, nearDanger=T[D.ix[at]];
  const val=c=>{ if(want.has(c)) return st.open?100:10; if(st.crown&&st.crown.c===c) return 14; return 0; };
  const relicWorth=nearDanger<cell*7;
  for(let hh=0;hh<q.length;hh++){ const c=q[hh], i=D.ix[c], n=dep[i]; if(n>70) break;
    if(n>0){ const slack=T[i]-n*cell; const g=val(c)+(st.relics.includes(c)?(relicWorth?16:-3):0)+(st.bootsAt===c?4:0); if(g>0){ const sc=g/(n+1.5)+(D.exits[c]>2?.1:0); if(!best||sc>best.sc) best={sc,d:first[i]}; }
      const esc=Math.min(slack,240)+(D.exits[c]>2?20:0)-n*.6; if(n<=14&&(!bestRun||esc>bestRun.sc)) bestRun={sc:esc,d:first[i]}; }
    for(let d=0;d<4;d++){ if(!isOpen(D,c,d)) continue; const j=c+D.step[d], jj=D.ix[j]; if(seen[jj]>=0) continue; if((n+1)*cell+margin>=T[jj]) continue; seen[jj]=0; dep[jj]=n+1; first[jj]=n===0?d:first[i]; q.push(j); }
    // a passage is a way out too
    if(nearDanger<cell*5||n>0){ const pf=passFrom(D,c,0); if(pf&&!st.pcd[pf[0]]){ const o=D.pass[pf[0]][1-pf[1]].c, jj=D.ix[o]; if(seen[jj]<0&&(n+3)*cell+margin<T[jj]){ seen[jj]=0; dep[jj]=n+4; first[jj]=n===0?0:first[i]; q.push(o); } } } }
  let d=best?best.d:bestRun?bestRun.d:-1;
  if(d<0){ // cornered: away from the nearest
    let bv=-1; for(let e=0;e<4;e++) if(isOpen(D,at,e)){ const v=T[D.ix[at+D.step[e]]]; if(v>bv){ bv=v; d=e; } } }
  if(d<0||d===h.d&&h.mv&&isOpen(D,at,d)) return []; if(casual&&rnd(B.R)<BOT_MISS) return []; return [d]; }
// plays a run to its end; cap in seconds
function playBot(cfg,kind,seed,cap){ const st=newRun(cfg), B=makeBot(kind,seed); let n=(cap||600)*HZ; while(st.phase!=='done'&&st.phase!=='over'&&n-->0) step(st,botInput(B,st)); return st; }
