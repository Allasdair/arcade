// ===================== Safe Across bots (tests, par times and tuning only) =====================
// casual: an ordinary, unhurried player. Takes 0.35 s to react, looks two lanes ahead, waits when unsure, sometimes hops late.
// strong: looks a whole stretch ahead and rarely slips.
const BOTS={casual:{react:21,pace:27,late:7,slip:.10,slipT:16,look:2,pad:44,slack:7},strong:{react:5,pace:14,late:2,slip:0,slipT:0,look:9,pad:22,slack:4}};
function botPlay(cfg,kind,maxTicks,seed){ const B=BOTS[kind], R=rngFrom('bot|'+kind+'|'+(seed||0)), st=newRun(cfg), W=worldFor(cfg); let next=30, plan=null;
  const need=()=>{ let r=st.row; while(r>0&&!isRest(W.lane(r))) r--; return r; };
  while(st.phase==='play'&&st.tick<maxTicks){ const ins=[];
    if(st.down>0||st.hop){ plan=null; next=Math.max(next,st.tick+B.react); }
    else { if(!plan&&st.tick>=next-B.react){ W.ensure(st.row+20); plan=think(st,W,B,R,next); if(!plan) next=st.tick+B.react+15; }
      if(plan&&st.tick>=plan.t){ if(plan.d) ins.push(plan.d); plan=null; next=st.tick+HOP+Math.max(1,B.pace-HOP)+rint(R,6); } }
    step(st,ins); }
  return {st,W}; }
function think(st,W,B,R,next){ const lane=W.lane, row=st.row; let r1=row+1; while(lane(r1)&&!isRest(lane(r1))) r1++;
  const here=isRest(lane(row)); let top=Math.min(r1,row+B.look); let r0=row; while(r0>0&&!isRest(lane(r0))) r0--;
  // little ones still to fetch on this stretch (a missed one sends the bot back for it)
  const miss=W.littles.filter(p=>!st.got.includes(p.i)&&p.row<=top).slice(0,4).map((p,b)=>Object.assign({},p,{b}));
  const now=Math.max(st.tick,1), base={lane,row,x:st.x,t:Math.max(now+1,next),off:st.tt-st.tick,raft:st.raft,pace:B.pace,littles:miss,hi:r1,lo:Math.max(0,Math.min(row-3,...miss.map(p=>p.row-1))),limit:60*(14+miss.length*6)};
  const onGate=lane(r1)&&lane(r1).gate;
  const all=(1<<miss.length)-1, far=n=>n.row>=top&&(!lane(n.row).gate||st.open||miss.length>0), tries=[{need:all,pad:B.pad,slack:B.slack,goal:far}];
  if(miss.length) tries.push({need:all,pad:20,slack:3,goal:far},{need:1,littles:[Object.assign({},miss[miss.length-1],{b:0})],pad:14,slack:2,goal:()=>true});
  if(!onGate||st.open) tries.push({need:0,pad:B.pad,slack:B.slack,goal:far},{need:0,pad:14,slack:2,goal:n=>n.row>row&&(n.row>=top||isRest(lane(n.row)))});
  tries.push({need:0,pad:10,slack:1,limit:240,goal:n=>isRest(lane(n.row))||n.t>=now+100});
  for(let i=0;i<tries.length;i++){ if(here&&i===tries.length-1) break; const p=findRoute(Object.assign({},base,tries[i])); if(p&&p.path.length){ let [t,d]=p.path[0]; t+=rint(R,B.late+1); if(R()<B.slip) t+=rint(R,B.slipT+1); return {t,d}; } if(p) return {t:st.tick+10,d:''}; }
  return here?null:{t:st.tick+4,d:'u'}; }
