// ===================== Rank & File bots (tests and tuning only; build.py leaves this file out) =====================
// person: reacts late, aims with some error, hides under walls when shot at, and doesn't plan for ranks and files.
// strong: quick and accurate, and plans which line to finish (plan:'lines') or shoots whatever is handy, without a plan (plan:'none').
const BOTS={person:{err:12,see:18,dodge:46,plan:'none',think:12,pace:20,notice:.8,noise:22,fix:.12},strong:{err:1,see:1,dodge:70,plan:'lines',think:3,pace:0},easy:{err:1,see:1,dodge:70,plan:'none',think:3,pace:0,noise:45}};
function mkBot(kind,seed){ return Object.assign({kind,R:rngFrom('bot|'+kind+'|'+seed),tx:FW/2,t:0,tid:null,e:0,dir:0,loadT:0},BOTS[kind]); }
const gauss=R=>(rnd(R)+rnd(R)+rnd(R)+rnd(R)-2)*1.2;
function openAbove(st,x){ return !wallAbove(st,clamp(x,24,FW-24)); }
function threat(st,B,x){ let w=0; for(const s of st.shots){ if(s.t<B.see||(B.notice&&((s.id*2654435761>>>0)%1000)/1000>B.notice)) continue; /* a person misses some shots altogether */ const T=(CAN_Y-6-s.y)/s.v; if(T<-22/s.v||T>B.dodge) continue; const sx=s.k==='spring'?s.x0:s.x+s.vx*T, m=CAN_HW+(s.k==='nut'?16:s.k==='spring'?28:9); if(Math.abs(sx-x)<m&&!(s.k!=='nut'&&!openAbove(st,sx)&&s.y<WALL_Y)) w+=1+(B.dodge-T)/B.dodge; } return w; }
function planTarget(st,B){ const x0=st.can.x, c=[];
  if(st.boss){ for(let x=30;x<=FW-30;x+=10){ const w=Math.abs(x-x0)/CAN_V; if(openAbove(st,x)&&bossAim(st,x,w)) c.push([w+rnd(B.R)*6,x,null]); } }
  const T=st.train; if(T&&!T.hit){ const back=T.dir*(B.kind==='person'?20:0); for(const w of [0,20,40,60]){ const x=T.x-back+T.dir*TRAIN_V*(w+48); if(x>30&&x<FW-30&&Math.abs(x-x0)/CAN_V<=w+4&&openAbove(st,x)&&!lowest(st).some(u=>Math.abs(predict(st,u,w).x-x)<24)){ c.push([w-10,x,null]); break; } } }
  const L=lowest(st); let danger=0; for(const u of L) danger=Math.max(danger,uy(st,u));
  for(const u of L){ let p=predict(st,u,0); for(let i=0;i<2;i++) p=predict(st,u,Math.max(0,Math.abs(p.x-x0)/CAN_V-1)); if(p.x<24||p.x>FW-24) continue; let v=Math.abs(p.x-x0)/CAN_V; if(!openAbove(st,p.x)) v+=B.kind==='person'?60:90; if(!jackOpen(st,u)) v+=50;
    if(u.id===B.tid) v-=B.kind==='person'?14:6; if(uy(st,u)>=danger-2&&danger>430) v-=(danger-400)/4;
    if(B.plan==='lines'&&st.stage.t==='n'){ const col=st.units.filter(o=>o.s===u.s&&o.c===u.c), row=st.units.filter(o=>o.s===u.s&&o.r===u.r), ok=a=>a.filter(o=>!o.cl).length>=MIN_LINE, need=a=>a.reduce((n,o)=>n+(o.hp>0?o.hp+(o.sh||0):0),0);
      const nc=need(col), nr=need(row); if(ok(row)&&nr<=nc+1) v-=Math.max(0,60-nr*9); else if(ok(col)) v-=Math.max(0,60-nc*9); if(u.k==='D') v-=12; if(u.k==='W') v-=20; }
    if(B.noise) v+=((Math.imul(u.id*7919+st.stats.kills*104729,2654435761)>>>0)%1000)/1000*B.noise; c.push([v,p.x,u.id]); }
  c.sort((a,b)=>a[0]-b[0]); return c[0]; }
function botInputs(st,B){ const out=[], c=st.can; B.t++; if(c.dead){ B.dir=0; return [['r','left'],['r','right']]; }
  if(B.t%B.think===0){ const p=planTarget(st,B); if(p){ if(p[2]!==B.tid||p[2]===null) B.e=gauss(B.R)*B.err; B.tid=p[2]; B.tx=clamp(p[1]+B.e,24,FW-24); }
    if(st.scrap>0&&st.walls.length&&st.cfg.repair&&!st.rep){ const w=nearestWall(st), f=wallCells(w)/WALL_CELLS; if(B.kind==='person'?f<.6&&rnd(B.R)<B.fix:(f<.68||(st.scrap>=4&&f<.8))) out.push(['p','repair']); }
    if(st.held&&!st.load&&st.stage.t!=='d'){ if(++B.loadT>(B.kind==='person'?30:6)){ out.push(['p','load']); B.loadT=0; } } }
  // dodge
  let goal=B.tx; const here=threat(st,B,c.x); if(here){ let best=here*100, g=c.x; for(const d of [18,34,52,74]) for(const s of [-1,1]){ const x=c.x+s*d; if(x<24||x>FW-24) continue; const v=threat(st,B,x)*100+d*.3+Math.abs(x-B.tx)*.02; if(v<best){ best=v; g=x; } } goal=g; }
  else if(threat(st,B,c.x+Math.sign(goal-c.x)*22)&&Math.abs(goal-c.x)>8) goal=c.x;
  const d=goal-c.x, dir=Math.abs(d)<3?0:Math.sign(d); if(dir!==B.dir){ out.push(['r','left'],['r','right']); if(dir) out.push(['p',dir<0?'left':'right']); B.dir=dir; }
  // fire when lined up. A person judges the lead by eye, so the error in their aim stays in the shot
  if(!loaded(st)) B.rdy=0; else B.rdy=(B.rdy||0)+1;
  if(loaded(st)&&!st.stage.wait&&B.rdy>B.pace){ if(st.load!=='mortar'&&wallAbove(st,c.x)) return out; const ax=c.x-(B.tid!=null?B.e:0), aim=(st.boss&&bossAim(st,ax))||lowest(st).some(u=>jackOpen(st,u)&&Math.abs(predict(st,u).x-ax)<=(B.kind==='person'?12:Math.max(6,uhw(u)-3)))||trainAim(st,ax);
    if(aim&&(B.kind!=='person'||rnd(B.R)<.35)) out.push(['p','fire'],['r','fire']); }
  return out; }
function trainAim(st,x){ const T=st.train; if(!T||T.hit) return false; const tx=T.x+T.dir*TRAIN_V*48, d=(x-tx)*T.dir; return d<12&&d>-76&&!lowest(st).some(u=>Math.abs(predict(st,u).x-x)<24); }
function botPlay(cfg,kind,maxT,seed,opt){ const st=newRun(cfg), B=Object.assign(mkBot(kind,seed||0),opt||{}); const n=maxT||HZ*900; for(let i=0;i<n&&st.phase==='play';i++) step(st,botInputs(st,B)); if(!st.result){ st.timeout=1; finish(st,false); } return st; }
