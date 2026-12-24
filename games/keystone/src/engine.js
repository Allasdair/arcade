// ===================== Keystone engine =====================
// Pure: no DOM, no timers. step(st, inputs) advances one 60 Hz tick. All randomness comes from the run's seeded RNG, angles
// come from a rounded 256-step table and everything else is + − × ÷ and square root, so the same seed and inputs give the
// same run on every device. All state is plain JSON (a save resumes exactly). y grows downward.
// ---------- seeded RNG: cyrb128 -> sfc32 (shared with the other Arcade games) ----------
function rngFrom(str){
  let h1=1779033703,h2=3144134277,h3=1013904242,h4=2773480762;
  for(let i=0;i<str.length;i++){ const k=str.charCodeAt(i); h1=h2^Math.imul(h1^k,597399067); h2=h3^Math.imul(h2^k,2869860233); h3=h4^Math.imul(h3^k,951274213); h4=h1^Math.imul(h4^k,2716044813); }
  h1=Math.imul(h3^(h1>>>18),597399067); h2=Math.imul(h4^(h2>>>22),2869860233); h3=Math.imul(h1^(h3>>>17),951274213); h4=Math.imul(h2^(h4>>>19),2716044813);
  const R={a:(h1^h2^h3^h4)>>>0,b:(h2^h1)>>>0,c:(h3^h1)>>>0,d:(h4^h1)>>>0}; for(let i=0;i<15;i++) rnd(R); return R; }
function rnd(R){ let a=R.a>>>0,b=R.b>>>0,c=R.c>>>0,d=R.d>>>0; let t=(a+b)|0; a=b^(b>>>9); b=(c+(c<<3))|0; c=(c<<21)|(c>>>11); d=(d+1)|0; t=(t+d)|0; c=(c+t)|0;
  R.a=a>>>0; R.b=b>>>0; R.c=c>>>0; R.d=d>>>0; return (t>>>0)/4294967296; }
const rint=(R,n)=>Math.floor(rnd(R)*n);
const randSeed=()=>'KS'+Date.now().toString(36)+Math.floor(Math.random()*1e9).toString(36);
function fnv(str){ let h=2166136261; for(let i=0;i<str.length;i++){ h^=str.charCodeAt(i); h=Math.imul(h,16777619); } return (h>>>0).toString(16).padStart(8,'0'); }
function pickW(R,ws){ let tot=0; for(const [,w] of ws) tot+=w; let r=rnd(R)*tot; for(const [k,w] of ws){ r-=w; if(r<0) return k; } return ws[0][0]; }
// ---------- angles: 0 = straight up, clockwise, 256 steps to a turn ----------
const ASIN=[], ACOS=[]; for(let i=0;i<256;i++){ ASIN.push(Math.round(Math.sin(i*Math.PI/128)*1e6)/1e6); ACOS.push(Math.round(Math.cos(i*Math.PI/128)*1e6)/1e6); }
const sinI=a=>{ const f=Math.floor(a), i=f&255, k=a-f; return ASIN[i]+(ASIN[(i+1)&255]-ASIN[i])*k; };
const cosI=a=>{ const f=Math.floor(a), i=f&255, k=a-f; return ACOS[i]+(ACOS[(i+1)&255]-ACOS[i])*k; };
const DEG=256/360;
const clamp=(v,a,b)=>v<a?a:v>b?b:v;

// ---------- swept collisions: when does a circle moving by (dx,dy) first touch a shape? ----------
// Returns null or {t (0..1), nx, ny, c (1 = a corner), pen (how deep it already is)}. A flat face wins a tie with a corner.
function sweepPoint(px,py,dx,dy,cx,cy,R){ const ex=px-cx, ey=py-cy, a=dx*dx+dy*dy, b=ex*dx+ey*dy, c=ex*ex+ey*ey-R*R; if(b>=0||a===0) return null;
  if(c<=0){ const d=Math.sqrt(ex*ex+ey*ey)||1; return {t:0,nx:ex/d,ny:ey/d,c:1,pen:R-d}; }
  const q=b*b-a*c; if(q<0) return null; const t=(-b-Math.sqrt(q))/a; if(t<0||t>1) return null; return {t,nx:(ex+dx*t)/R,ny:(ey+dy*t)/R,c:1,pen:0}; }
function sweepBox(px,py,dx,dy,x0,y0,x1,y1,r){
  const X0=x0-r, X1=x1+r, Y0=y0-r, Y1=y1+r;
  if((px<=X0&&px+dx<X0)||(px>=X1&&px+dx>X1)||(py<=Y0&&py+dy<Y0)||(py>=Y1&&py+dy>Y1)) return null;
  if(px>X0&&px<X1&&py>Y0&&py<Y1){ const cx=clamp(px,x0,x1), cy=clamp(py,y0,y1), ex=px-cx, ey=py-cy, d2=ex*ex+ey*ey;
    if(d2===0){ const l=px-x0, rr=x1-px, u=py-y0, d=y1-py, m=Math.min(l,rr,u,d); // the centre is inside: leave by the nearest face
      if(m===d) return {t:0,nx:0,ny:1,c:0,pen:d+r}; if(m===u) return {t:0,nx:0,ny:-1,c:0,pen:u+r}; return m===l?{t:0,nx:-1,ny:0,c:0,pen:l+r}:{t:0,nx:1,ny:0,c:0,pen:rr+r}; }
    if(d2<r*r){ const d=Math.sqrt(d2), nx=ex/d, ny=ey/d; if(dx*nx+dy*ny>=0) return null; return {t:0,nx,ny,c:ex&&ey?1:0,pen:r-d}; }
    return sweepPoint(px,py,dx,dy,cx,cy,r); }
  let tx=-1, ty=-1; if(dx>0) tx=(X0-px)/dx; else if(dx<0) tx=(X1-px)/dx; if(dy>0) ty=(Y0-py)/dy; else if(dy<0) ty=(Y1-py)/dy;
  const t=Math.max(tx,ty); if(t<0||t>1) return null; const hx=px+dx*t, hy=py+dy*t;
  if(hx<X0-1e-7||hx>X1+1e-7||hy<Y0-1e-7||hy>Y1+1e-7) return null;
  if((hx<x0||hx>x1)&&(hy<y0||hy>y1)) return sweepPoint(px,py,dx,dy,hx<x0?x0:x1,hy<y0?y0:y1,r);
  return tx>=ty?{t,nx:dx>0?-1:1,ny:0,c:0,pen:0}:{t,nx:0,ny:dy>0?-1:1,c:0,pen:0}; }
const sweepBrick=(b,px,py,dx,dy)=>b.o?sweepPoint(px,py,dx,dy,b.x+b.o,b.y+b.o,b.o+BR):sweepBox(px,py,dx,dy,b.x,b.y,b.x+b.w,b.y+b.h,BR);
const solid=b=>b.hp>0&&b.w>6;
const required=b=>b.hp>0&&b.k!=='iron'&&b.k!=='gate';

// ---------- a run ----------
// cfg: {mode, diff, seed, lives, pups, strike, cursed, sink, fog, spMul, padMul, mult, lid (campaign), date (daily)}
function newRun(cfg){ const D=DIFFS[cfg.diff];
  const st={v:1,cfg,rng:rngFrom(cfg.seed),tick:0,time:0,started:0,phase:'play',phT:0,score:0,lives:cfg.lives,nextLife:LIFE_EVERY,lifeN:1,wall:0,bid:0,bricks:[],balls:[],toks:[],bolts:[],shards:[],boom:[],
    pad:{x:FW/2,px:FW/2,tx:FW/2,v:0,w:D.pad*cfg.padMul,strike:0,cd:0,hitS:0},eff:{wide:0,slow:0,catch:0,pierce:0,narrow:0,fast:0},held:null,net:0,cannon:0,fireCd:0,
    combo:0,hits:0,sp:D.v0*cfg.spMul,in:{left:0,right:0,fire:0},wx:0,wy:0,sinkT:0,since:0,col:{},boss:null,vault:0,def:null,ev:[],result:null,
    stats:{bricks:0,keys:0,chains:0,maxFall:0,collapses:0,strikes:0,strikeRow:0,strikeBest:0,maxBalls:1,comboMax:1,cannonKey:0,lost:0,pups:0,paddle:0,walls:0,clean:0,cleanBest:0,bareHard:0,bosses:[],bossClean:0},wallLost:0,wallPups:0};
  startWall(st); return st; }
// the ball's starting speed: Classic gets a little faster with every wall
const baseSpeed=st=>{ const D=DIFFS[st.cfg.diff]; return Math.min(D.vmax,D.v0*(st.cfg.mode==='classic'?1+WALL_SPEED*(st.wall-1):1))*st.cfg.spMul; };
const padW=st=>{ const D=DIFFS[st.cfg.diff]; return D.pad*st.cfg.padMul*(st.eff.wide?1.4:1)*(st.eff.narrow?0.65:1); };
const speedOf=st=>st.sp*(st.eff.slow?0.75:1)*(st.eff.fast?1.25:1);
const padTop=st=>PAD_Y-(st.pad.strike>0?PAD_REACH*Math.min(1,(STRIKE_T+1-st.pad.strike)/3,st.pad.strike/3):0);
const comboMul=st=>Math.min(COMBO_MAX,1+COMBO_STEP*st.combo);
function startWall(st){ st.wall++; const def=wallDef(st); st.def={chain:def.chain||null,sway:def.sway||0,name:def.name||'',boss:def.boss||null};
  st.wx=0; st.wy=0; st.sinkT=0; st.since=0; st.col={}; st.boss=null; st.balls=[]; st.toks=[]; st.bolts=[]; st.shards=[]; st.boom=[]; st.combo=0; st.wallLost=0; st.wallPups=0; st.wallT=0; st.hits=0; st.sp=baseSpeed(st);
  st.vault=def.vault?VAULT_T:0; st.bricks=buildBricks(st,def.grid,def.chain,def.reach); if(def.boss) bossBuild(st,def.boss);
  newBall(st); st.phase='play'; st.show=120; st.ev.push({e:'wall',n:st.wall,vault:def.vault?1:0,boss:st.boss?st.boss.name:''}); }
// the text grid becomes bricks. Lower-case letters can be held by a keystone, upper-case ones never are.
// '*' is a keystone one brick wide, '^^' one two bricks wide. Each held brick belongs to the nearest keystone it's joined to.
function mkBrick(st,k,c,r,w){ const K=KINDS[k]; return {id:++st.bid,k,c,r,bx:GX+c*BW,by:GY+r*BH,x:GX+c*BW,y:GY+r*BH,w:w||BW,h:BH,hp:K.hp,max:K.hp}; }
function buildBricks(st,grid,chain,reach){ reach=reach||REACH; const out=[], at={}, keys=[], loose=new Set();
  grid.forEach((row,r)=>{ for(let c=0;c<COLS;c++){ const ch=row[c]; if(!ch||ch==='.'||ch===' ') continue;
      if(ch==='*'||ch==='^'){ const w=ch==='^'&&row[c+1]==='^'?2:1, b=mkBrick(st,'key',c,r,BW*w); out.push(b); keys.push(b); at[c+','+r]=b; if(w===2){ at[(c+1)+','+r]=b; c++; } continue; }
      const low=ch.toLowerCase(), b=mkBrick(st,SYM[low],c,r); out.push(b); at[c+','+r]=b; if(ch!==low||low==='i') loose.add(b.id); if(low==='r') b.dir=1; if(low==='m'){ b.mt=MORTAR_T; b.left=MORTAR_MAX; } } });
  let q=[]; for(const k of keys){ k.d=0; q.push([k,k]); } const seen=new Set(keys.map(k=>k.id));
  while(q.length){ const nq=[]; for(const [b,k] of q){ if(b.d>=reach) continue; const cs=b.w>BW?[b.c,b.c+1]:[b.c]; for(const c of cs) for(const [dc,dr] of [[0,-1],[-1,0],[1,0],[0,1]]){ const n=at[(c+dc)+','+(b.r+dr)]; if(!n||seen.has(n.id)||loose.has(n.id)) continue; seen.add(n.id); n.g=k.id; n.d=b.d+1; nq.push([n,k]); } } q=nq; }
  for(const [a,b] of chain||[]) if(keys[a]&&keys[b]){ keys[b].g=keys[a].id; keys[b].cd=6; }
  // rails that touch slide together
  let g=0; for(const b of out) if(b.k==='rail'){ const l=at[(b.c-1)+','+b.r]; b.rg=l&&l.k==='rail'?l.rg:++g; }
  return out; }
function newBall(st){ const b={x:st.pad.x,y:PAD_Y-BR,dx:0,dy:-1,stuck:1,off:0,t:0,idle:0,pow:0,pass:0,pt:-99}; st.balls.push(b); return b; }

// ---------- inputs: ['p',key], ['r',key], ['mv',dx] (relative drag), ['to',x] (mouse) ----------
function applyInputs(st,ins){ for(const [t,a] of ins||[]){
  if(t==='mv'){ st.pad.tx+=a; const h=padW(st)/2; st.pad.tx=clamp(st.pad.tx,h,FW-h); } else if(t==='to') st.pad.tx=a;
  else if(t==='r'){ if(a in st.in) st.in[a]=0; }
  else if(t==='p'){ if(a in st.in) st.in[a]=1; if(a==='fire') st.in.press=1; else if(a==='strike') st.in.strike=1; else if(a==='use') st.in.use=1; } } }

// ---------- one tick ----------
function step(st,ins){ st.ev=[]; st.tick++; applyInputs(st,ins); const I=st.in;
  if(st.phase==='clear'){ if(--st.phT<=0){ if(st.cfg.mode==='classic') startWall(st); else finish(st,true); } padMove(st); fallStep(st); I.press=I.strike=I.use=0; return; }
  if(st.phase==='over'){ if(--st.phT<=0) finish(st,false); fallStep(st); I.press=I.strike=I.use=0; return; }
  if(st.phase!=='play') return;
  if(st.started){ st.time++; st.wallT++; } if(st.show>0) st.show--;
  const P=st.pad, E=st.eff; padMove(st);
  // Strike
  if(P.cd>0) P.cd--; if(P.strike>0&&--P.strike===0&&!P.hitS){ st.stats.strikeRow=0; }
  if(I.strike&&st.cfg.strike&&P.cd===0){ P.strike=STRIKE_T; P.cd=STRIKE_CD; P.hitS=0; st.stats.strikes++; st.ev.push({e:'strike',x:P.x}); for(const b of st.balls) if(!b.stuck&&st.tick-b.pt<=STRIKE_LATE) power(st,b); }
  for(const k in E) if(E[k]>0&&--E[k]===0) st.ev.push({e:'end',k});
  // the A button: launch what's waiting, or fire the Cannon
  let launched=0; for(const b of st.balls) if(b.stuck){ b.t++; b.x=clamp(P.x+b.off,BR,FW-BR); b.y=padTop(st)-BR; if(I.press||b.t>=LAUNCH_T){ launch(st,b); launched=1; } }
  if(st.fireCd>0) st.fireCd--; if(!launched&&st.cannon>0&&(I.press||I.fire)&&st.fireCd===0){ const h=padW(st)/2-8; st.bolts.push({x:P.x-h,y:PAD_Y-6},{x:P.x+h,y:PAD_Y-6}); st.cannon-=2; st.fireCd=BOLT_CD; st.ev.push({e:'bolt',x:P.x}); }
  if(I.use&&st.held) useHeld(st); I.press=I.strike=I.use=0;
  wallMove(st); if(st.boss) bossStep(st);
  if(st.phase!=='play') return;
  boltStep(st); tokStep(st); st.since++;
  for(const b of st.balls.slice()) if(!b.stuck) moveBall(st,b);
  st.balls=st.balls.filter(b=>!b.dead); boomStep(st); fallStep(st); mortarStep(st);
  if(st.phase!=='play') return;
  if(!st.boss&&st.since===GIVE_T){ const left=st.bricks.filter(required); if(left.length<=HELP_N){ for(const b of left) if(!b.ct){ b.ct=20; b.root=0; } st.ev.push({e:'give'}); } }
  if(st.boss?st.boss.dead:!st.bricks.some(required)) return cleared(st);
  if(st.vault>0&&st.started&&--st.vault===0) return cleared(st,true);
  if(!st.balls.length) loseBall(st); }
function padMove(st){ const P=st.pad, I=st.in, h=padW(st)/2, d=(I.right?1:0)-(I.left?1:0); P.px=P.x; P.w=h*2;
  if(d){ if(P.v*d<=0) P.v=d*KEY_V0; else P.v=d*Math.min(KEY_V1,Math.abs(P.v)+(KEY_V1-KEY_V0)/KEY_RAMP); P.tx=P.x+P.v; } else P.v=0;
  P.tx=clamp(P.tx,h,FW-h); P.x+=clamp(P.tx-P.x,-PAD_MAXV,PAD_MAXV); }
const aimAng=t=>AIM_ANG*sinI((t%AIM_PERIOD)*256/AIM_PERIOD);
function setAng(b,deg){ const a=deg*DEG; b.dx=sinI(a); b.dy=-cosI(a); }
function launch(st,b){ if(b.held) setAng(b,clamp(b.off/(st.pad.w/2),-1,1)*PAD_ANG); else setAng(b,aimAng(b.t)); b.stuck=0; b.held=0; b.idle=0; b.pt=st.tick; if(!st.started) st.started=1; st.ev.push({e:'launch',x:b.x,y:b.y}); }
function power(st,b){ if(b.pow) return; b.pow=1; b.pass=1; st.pad.hitS=1; const s=st.stats; s.strikeRow++; if(s.strikeRow>s.strikeBest) s.strikeBest=s.strikeRow; st.ev.push({e:'power',x:b.x,y:b.y}); }
// turn a direction by a few degrees (used by the loop breaker and last-brick help)
function turn(b,deg){ const a=deg*DEG, s=sinI(a+256), c=cosI(a+256), x=b.dx*c-b.dy*s, y=b.dx*s+b.dy*c, l=Math.sqrt(x*x+y*y); b.dx=x/l; b.dy=y/l; }
function notFlat(b){ if(Math.abs(b.dy)<MIN_SIN){ b.dy=b.dy<0?-MIN_SIN:MIN_SIN; b.dx=b.dx<0?-MIN_COS:MIN_COS; } }

function moveBall(st,b){ let rem=1; b.idle++;
  // last-brick help: curve a rising ball gently toward the nearest brick
  if(!st.boss&&st.since>HELP_T&&b.dy<0){ const req=st.bricks.filter(required); if(req.length<=HELP_N){ let t=null, bd=1e9; for(const q of req){ const ex=q.x+q.w/2-b.x, ey=q.y+q.h/2-b.y, d=ex*ex+ey*ey; if(d<bd){ bd=d; t=[ex,ey]; } }
      if(t){ const cr=b.dx*t[1]-b.dy*t[0], dot=b.dx*t[0]+b.dy*t[1], l=Math.sqrt(bd)||1; if(dot<0||Math.abs(cr)/l>0.01){ turn(b,(cr>0?1:-1)*HELP_DEG/HZ); notFlat(b); } } } }
  for(let n=0;n<10&&rem>1e-5;n++){ const v=speedOf(st)/HZ*rem, dx=b.dx*v, dy=b.dy*v; let best=null, what=null, br=null;
    const take=(h,w,q)=>{ if(!h) return; if(!best||h.t<best.t-1e-7||(Math.abs(h.t-best.t)<=1e-7&&h.c<best.c)){ best=h; what=w; br=q; } };
    if(dx<0&&b.x+dx<BR) take({t:Math.max(0,(BR-b.x)/dx),nx:1,ny:0,c:0,pen:0},'side'); if(dx>0&&b.x+dx>FW-BR) take({t:Math.max(0,(FW-BR-b.x)/dx),nx:-1,ny:0,c:0,pen:0},'side');
    if(dy<0&&b.y+dy<TOP+BR) take({t:Math.max(0,(TOP+BR-b.y)/dy),nx:0,ny:1,c:0,pen:0},'top');
    if(dy>0&&st.net&&b.y<=NET_Y-BR&&b.y+dy>NET_Y-BR) take({t:(NET_Y-BR-b.y)/dy,nx:0,ny:-1,c:0,pen:0},'net');
    if(dy>0&&b.y<PAD_Y+PAD_H){ const P=st.pad, top=padTop(st), h=P.w/2, m=clamp(P.px-P.x,-40,40); take(sweepBox(b.x,b.y,dx,dy,P.x-h+Math.min(0,m),top,P.x+h+Math.max(0,m),PAD_Y+PAD_H,BR),'pad'); }
    for(const q of st.bricks) if(q.hp>0&&q.w>6) { const h=sweepBrick(q,b.x,b.y,dx,dy); if(h) take(h,'brick',q); }
    if(!best){ b.x+=dx; b.y+=dy; break; }
    b.x+=dx*best.t; b.y+=dy*best.t; rem*=1-best.t; if(best.pen){ b.x+=best.nx*best.pen; b.y+=best.ny*best.pen; }
    if(what==='pad'){ padHit(st,b); if(b.stuck) break; continue; }
    if(what==='brick'&&hitBrick(st,b,br)) continue;                // it carried straight on
    const dot=b.dx*best.nx+b.dy*best.ny; if(dot<0){ b.dx-=2*dot*best.nx; b.dy-=2*dot*best.ny; const l=Math.sqrt(b.dx*b.dx+b.dy*b.dy); b.dx/=l; b.dy/=l; }
    if(what==='net'){ st.net=0; b.idle=0; st.ev.push({e:'net',x:b.x}); } else if(what!=='brick') st.ev.push({e:'bounce',x:b.x,y:b.y});
    if(b.idle>LOOP_T){ turn(b,(rnd(st.rng)<0.5?-1:1)*(4+4*rnd(st.rng))); b.idle=LOOP_T/2; st.loops=(st.loops||0)+1; }
    notFlat(b); }
  b.x=clamp(b.x,BR,FW-BR); if(b.y<TOP+BR) b.y=TOP+BR;
  if(b.y>FH+BR*2){ b.dead=1; st.ev.push({e:'drain',x:b.x}); } }
function padHit(st,b){ const P=st.pad, off=clamp((b.x-P.x)/(P.w/2),-1,1); b.y=Math.min(b.y,padTop(st)-BR); b.idle=0; b.pow=0; b.pass=0; b.pt=st.tick; st.combo=0; st.stats.paddle++;
  setAng(b,off*PAD_ANG); if(P.strike>0) power(st,b); else st.ev.push({e:'paddle',x:b.x,off});
  if(st.eff.catch&&!b.pow){ b.stuck=1; b.held=1; b.off=b.x-P.x; b.t=0; st.ev.push({e:'caught'}); return; }
  if(++st.hits%SPEED_EVERY===0){ const D=DIFFS[st.cfg.diff], v=Math.min(D.vmax*st.cfg.spMul,st.sp*(1+SPEED_STEP)); st.sp=v; } }

// ---------- bricks ----------
// returns true when the ball carries straight on (Glass, a power ball's first kill, Pierce)
function hitBrick(st,b,q){ const hard=q.k==='iron'||q.k==='gate'; if(hard){ st.ev.push({e:'clank',x:b.x,y:b.y}); return false; }
  b.idle=0; const pierce=st.eff.pierce>0, dmg=q.k==='core'?(b.pow||pierce?2:1):pierce?9:b.pow?2:1, dead=hurt(st,q,dmg,'ball');
  if(!dead||q.k==='core') return false; if(pierce||q.k==='glass') return true; if(b.pass){ b.pass=0; return true; } return false; }
function hurt(st,q,dmg,src){ if(q.hp<=0||q.k==='iron'||q.k==='gate') return false; q.hp=Math.max(0,q.hp-dmg); q.fl=st.tick; st.since=0;
  if(st.boss) bossHit(st,q); if(q.hp>0){ if(q.k==='key') q.show=st.tick; st.ev.push({e:'hit',k:q.k,x:q.x+q.w/2,y:q.y+q.h/2}); return false; }
  broken(st,q,src,1); return true; }
function broken(st,q,src,mul){ const s=st.stats, x=q.x+q.w/2, y=q.y+q.h/2; st.combo++; const m=comboMul(st); if(m>s.comboMax) s.comboMax=m; const pts=Math.round(KINDS[q.k].pts*mul*m*st.cfg.mult/10)*10;
  if(q.k!=='core') s.bricks++; addScore(st,pts); q.bt=st.tick; st.ev.push({e:src==='fall'?'fall':'break',k:q.k,x,y,w:q.w,h:q.h,o:q.o||0,pts,n:st.combo,id:q.id,max:q.max});
  if(q.k==='powder'&&src!=='fall') st.boom.push({x,y,t:POWDER_T});
  if(q.k==='key'){ s.keys++; if(src==='fall') s.chains++; if(src==='bolt') s.cannonKey=1; collapse(st,q,src); }
  if(st.boss) bossBroken(st,q); else if(q.k!=='key') drop(st,x,y); if(st.boss&&q.k!=='core') drop(st,x,y); }
function addScore(st,n){ st.score+=n; while(st.score>=st.nextLife){ st.nextLife+=LIFE_EVERY*++st.lifeN; if(st.lives<LIFE_MAX&&st.cfg.lives>1){ st.lives++; st.ev.push({e:'life'}); } } }
// a keystone breaks: everything it holds cracks, then falls, from the keystone outward
function collapse(st,q,src){ const root=src==='fall'&&q.root?q.root:q.id; let n=0; for(const b of st.bricks) if(b.g===q.id&&b.hp>0&&!b.ct){ b.ct=Math.min(FALL_MAX,b.cd||1+(b.d||1)*FALL_STEP); b.root=root; n++; }
  if(!st.col[root]) st.col[root]={n:0,x:q.x+q.w/2,y:q.y+q.h/2}; if(n) st.stats.collapses+=root===q.id?1:0; st.ev.push({e:'collapse',x:q.x+q.w/2,y:q.y+q.h/2,n,chain:root!==q.id?1:0}); }
function fallStep(st){ for(const b of st.bricks) if(b.ct>0&&--b.ct===0&&b.hp>0){ b.hp=0; st.since=0; const c=st.col[b.root]; if(c){ c.n++; if(c.n>st.stats.maxFall) st.stats.maxFall=c.n; } broken(st,b,'fall',FALL_MUL); } }
function boomStep(st){ if(!st.boom.length) return; const go=st.boom.filter(b=>--b.t<=0); st.boom=st.boom.filter(b=>b.t>0);
  for(const B of go){ st.ev.push({e:'boom',x:B.x,y:B.y}); for(const q of st.bricks) if(q.hp>0&&Math.abs(q.x+q.w/2-B.x)<q.w/2+BW*0.75&&Math.abs(q.y+q.h/2-B.y)<q.h/2+BH*0.75) hurt(st,q,1,'boom'); } }
function mortarStep(st){ for(const m of st.bricks) if(m.k==='mortar'&&m.hp>0&&m.left>0){ if(m.fl===st.tick) m.mt=MORTAR_T; if(--m.mt>0) continue; m.mt=MORTAR_T;
    const q=st.bricks.find(b=>b.hp<=0&&b.k!=='key'&&b.k!=='mortar'&&b.k!=='rail'&&b.k!=='core'&&!b.o&&Math.abs(b.c-m.c)<=1&&Math.abs(b.r-m.r)<=1&&!st.balls.some(p=>p.x>b.x-BR-4&&p.x<b.x+b.w+BR+4&&p.y>b.y-BR-4&&p.y<b.y+b.h+BR+4));
    if(!q) continue; m.left--; q.hp=q.max; q.g=0; q.ct=0; st.ev.push({e:'mend',x:q.x+q.w/2,y:q.y+q.h/2,mx:m.x+m.w/2,my:m.y+m.h/2}); } }
// rails slide along their row; swaying walls drift; a sinking wall drops a row every 30 s
function wallMove(st){ const D=st.def;
  if(D.sway&&!st.boss) st.wx=D.sway*sinI(st.tick*256/900);
  if(st.cfg.sink&&!st.vault&&!st.boss&&st.started&&++st.sinkT>=SINK_T){ st.sinkT=0; st.wyT=(st.wyT||0)+BH; st.ev.push({e:'sink'}); }
  if(st.wyT>0){ st.wy+=2; st.wyT-=2; }
  if(st.cfg.sink&&!st.boss){ let low=0; for(const b of st.bricks) if(required(b)) low=Math.max(low,b.y+b.h); if(low>SINK_LINE){ st.wy=Math.max(0,st.wy-SINK_BACK*BH); st.wyT=0; st.ev.push({e:'reached'}); place(st); loseBall(st); return; } }
  const done={}; for(const b of st.bricks) if(b.k==='rail'&&b.hp>0&&!done[b.rg]){ done[b.rg]=1; const g=st.bricks.filter(q=>q.k==='rail'&&q.rg===b.rg&&q.hp>0), d=b.dir; let block=false;
    for(const q of g){ const nx=q.bx+d*RAIL_V; if(nx<GX||nx+q.w>GX+COLS*BW){ block=true; break; } for(const o of st.bricks) if(o.hp>0&&o.r===q.r&&!(o.k==='rail'&&o.rg===q.rg)&&nx<o.bx+o.w&&nx+q.w>o.bx){ block=true; break; } if(block) break; }
    for(const q of g){ if(block) q.dir=-d; else q.bx+=d*RAIL_V; } }
  place(st); }
function place(st){ if(st.boss) return; for(const b of st.bricks){ b.x=b.bx+st.wx; b.y=b.by+st.wy; } }

// ---------- power-ups ----------
function drop(st,x,y){ if(!st.cfg.pups||st.vault||st.toks.length>=TOK_MAX||rnd(st.rng)>=DROP_P) return; const ws=Object.keys(PUPS).map(k=>[k,PUPS[k].w]); if(st.cfg.cursed) for(const k in CURSES) ws.push([k,CURSES[k].w]);
  st.toks.push({x:clamp(x,TOK_R,FW-TOK_R),y,k:pickW(st.rng,ws)}); }
function tokStep(st){ const P=st.pad; for(const t of st.toks){ t.y+=TOK_V; if(t.y>padTop(st)-TOK_R&&t.y<PAD_Y+PAD_H+TOK_R&&Math.abs(t.x-P.x)<P.w/2+TOK_R*0.8){ t.dead=1; pickup(st,t.k,t.x,t.y); } else if(t.y>FH+TOK_R) t.dead=1; } st.toks=st.toks.filter(t=>!t.dead);
  for(const s of st.shards){ s.y+=s.v; if(s.y>PAD_Y-8&&s.y<PAD_Y+PAD_H&&Math.abs(s.x-P.x)<P.w/2+6){ s.dead=1; st.eff.narrow=300; st.ev.push({e:'shard',x:s.x,y:s.y}); } else if(s.y>FH+20) s.dead=1; } st.shards=st.shards.filter(s=>!s.dead); }
function pickup(st,k,x,y){ st.ev.push({e:'pickup',k,x,y}); if(!CURSES[k]){ st.stats.pups++; st.wallPups++; }
  if(k==='split'){ const live=st.balls.filter(b=>!b.stuck), src=live.length?live:st.balls.slice(0,1); for(const b of src) for(const d of [-18,18]){ if(st.balls.length>=BALL_MAX) break; const n=Object.assign({},b); if(n.stuck){ n.stuck=0; n.held=0; setAng(n,d); } else { turn(n,d); notFlat(n); } st.balls.push(n); } if(!live.length&&src[0]&&src[0].stuck&&!st.started) st.started=1; if(st.balls.length>st.stats.maxBalls) st.stats.maxBalls=st.balls.length; }
  else if(PUPS[k]&&PUPS[k].held) st.held=k;
  else { st.eff[k]=EFF_T[k]; if(k==='wide') st.eff.narrow=0; if(k==='narrow') st.eff.wide=0; if(k==='slow') st.eff.fast=0; if(k==='fast') st.eff.slow=0; } }
function useHeld(st){ const k=st.held; st.held=null; if(k==='net') st.net=1; else if(k==='pierce') st.eff.pierce=EFF_T.pierce; else if(k==='cannon'){ st.cannon=BOLT_N; st.fireCd=0; } st.ev.push({e:'use',k}); }
function boltStep(st){ for(const b of st.bolts){ const y0=b.y; b.y-=BOLT_V; if(b.y<TOP){ b.dead=1; continue; } let hit=null; for(const q of st.bricks) if(solid(q)&&b.x>q.x-2&&b.x<q.x+q.w+2&&b.y<q.y+q.h&&y0>q.y&&(!hit||q.y>hit.y)) hit=q;
    if(hit){ b.dead=1; if(!hurt(st,hit,1,'bolt')&&(hit.k==='iron'||hit.k==='gate')) st.ev.push({e:'clank',x:b.x,y:b.y}); } } st.bolts=st.bolts.filter(b=>!b.dead); }

// ---------- losing a ball, clearing a wall, the result ----------
function loseBall(st){ if(st.vault){ st.balls=[]; newBall(st); return; }
  st.lives--; st.stats.lost++; st.wallLost++; st.stats.clean=0; st.stats.strikeRow=0; st.balls=[]; st.toks=[]; st.bolts=[]; st.shards=[]; st.cannon=0; st.combo=0; for(const k in st.eff) st.eff[k]=0; st.sp=baseSpeed(st); st.hits=0;
  st.ev.push({e:'lost',lives:st.lives}); if(st.lives<=0){ st.phase='over'; st.phT=OVER_T; st.ev.push({e:'over'}); } else newBall(st); }
function cleared(st,timeUp){ const s=st.stats, bonus=timeUp?0:Math.round((CLEAR_BONUS+CLEAR_LIFE*st.lives)*st.cfg.mult/10)*10; addScore(st,bonus); s.walls++; if(!st.def.boss||!st.boss){ if(!st.wallLost&&!timeUp){ s.clean++; if(s.clean>s.cleanBest) s.cleanBest=s.clean; } }
  if(st.cfg.diff==='hard'&&!st.wallPups&&!st.vaultWall&&!timeUp&&!(st.wall%VAULT_EVERY===0&&st.cfg.mode==='classic')) s.bareHard=1;
  if(st.boss){ s.bosses.push(st.boss.id); if(!st.wallLost) s.bossClean=1; }
  for(const k in st.eff) st.eff[k]=0; st.toks=[]; st.bolts=[]; st.shards=[]; st.cannon=0; st.phase='clear'; st.phT=CLEAR_T; st.ev.push({e:'clear',bonus,n:st.wall,vault:st.vault>0||timeUp?1:0,timeUp:timeUp?1:0}); }
function finish(st,ok){ st.phase='done'; const s=st.stats; st.result={ok:!!ok,score:st.score,ticks:st.time,lost:s.lost,wall:ok&&st.cfg.mode==='classic'?st.wall:st.wall,walls:s.walls,pups:s.pups,stats:s}; st.ev.push({e:'done',ok:ok?1:0}); }
function snapshot(st){ const o=JSON.parse(JSON.stringify(st)); o.ev=[]; return o; }

// ===================== Bots (tests and target times) =====================
// 'person': reacts after about 0.3 s, misjudges the landing point by up to a third of a paddle, doesn't aim, rarely Strikes.
//           Target times come from this one.
// 'strong': aims for keystones and times its Strikes. It only proves a wall can be cleared.
function landing(b,y){ if(b.dy<=0) return null; let x=b.x+b.dx/b.dy*(y-b.y); const lo=BR, w=FW-2*BR; x-=lo; x=((x%(2*w))+2*w)%(2*w); if(x>w) x=2*w-x; return x+lo; }
function firstHit(st,x,deg){ const b={x,y:PAD_Y-BR-1}; setAng(b,deg); let px=b.x, py=b.y, dx=b.dx*1400, dy=b.dy*1400; for(let n=0;n<4;n++){ let best=null, q=null; for(const k of st.bricks) if(solid(k)){ const h=sweepBrick(k,px,py,dx,dy); if(h&&(!best||h.t<best.t)){ best=h; q=k; } }
    let tw=2, side=0; if(dx<0) tw=(BR-px)/dx; else if(dx>0) tw=(FW-BR-px)/dx; const tt=dy<0?(TOP+BR-py)/dy:2; if(best&&best.t<=Math.min(tw,tt)) return q; if(tt<=tw) return null; px+=dx*tw; py+=dy*tw; dx=-dx; } return null; }
// how often an ordinary player misreads a return: more with a faster ball or a narrower paddle
const slip=st=>{ const v=speedOf(st)/440, w=96/st.pad.w; return Math.min(0.2,0.045*v*v*w*w); };
function botMem(seed){ return {R:rngFrom('bot'+seed),plan:null,key:'',err:0,see:0,x:FW/2,strikeAt:0}; }
function botInputs(st,kind,M){ const out=[], P=st.pad, person=kind==='person'; if(st.phase!=='play') return out;
  const stuck=st.balls.find(b=>b.stuck); if(stuck&&stuck.t>(person?45+rint(M.R,30):20)) { out.push(['p','fire']); out.push(['r','fire']); }
  if(st.held&&(st.held==='net'||stuck===undefined)&&rnd(M.R)<(person?0.02:0.1)) out.push(['p','use']); if(st.cannon&&st.tick%20===0){ out.push(['p','fire'],['r','fire']); }
  // the ball that lands first
  let tb=null, bt=1e9; for(const b of st.balls) if(!b.stuck&&b.dy>0&&b.y<PAD_Y){ const t=(PAD_Y-BR-b.y)/(b.dy*speedOf(st)/HZ); if(t<bt){ bt=t; tb=b; } }
  let goal=null;
  if(tb){ const key=Math.round(tb.dx*1000)+'|'+st.stats.paddle; if(key!==M.key){ M.key=key; M.see=st.tick+(person?14+rint(M.R,9):1); M.err=person?(rnd(M.R)+rnd(M.R)-1)*(P.w/3)+(rnd(M.R)<slip(st)?(rnd(M.R)<0.5?-1:1)*P.w*(0.7+0.6*rnd(M.R)):0):0; M.off=null; }
    if(st.tick>=M.see){ const x=landing(tb,PAD_Y-BR);
      if(!person&&M.off===null){ let bs=-1; for(const o of [-0.85,-0.6,-0.4,-0.2,0,0.2,0.4,0.6,0.85]){ const q=firstHit(st,x,o*PAD_ANG); const v=!q?0:q.k==='core'?9:q.k==='key'?8:q.k==='iron'||q.k==='gate'?0.2:3+rnd(M.R)*2; if(v>bs){ bs=v; M.off=o; } } if(st.since>420) M.off=rnd(M.R)*1.8-0.9; }
      goal=x+M.err*(person?Math.min(1,0.55+bt/60):0)-(M.off||0)*P.w/2; } }
  else { const t=st.toks.find(t=>t.y>300&&PUPS[t.k]); if(t&&(!person||rnd(M.R)<0.9)) goal=t.x; else if(person&&st.balls.length&&!stuck){ const b=st.balls[0]; goal=P.x+(b.x-P.x)*0.05; } }
  if(goal!==null){ const vmax=person?13:26; M.x=P.x+clamp(goal-P.x,-vmax,vmax); out.push(['to',M.x]); }
  if(st.cfg.strike&&P.cd===0&&tb&&bt<4&&Math.abs(tb.x-P.x)<P.w/2){ if(!person) out.push(['p','strike']); else if(key0(M,st)) out.push(['p','strike']); }
  return out; }
const key0=(M,st)=>{ if(M.sk===st.stats.paddle) return false; M.sk=st.stats.paddle; return rnd(M.R)<0.12; };
function botPlay(cfg,kind,maxT,onTick,seed){ const st=newRun(cfg), M=botMem(seed||0); let t=0; while(st.phase!=='done'&&t++<maxT){ step(st,botInputs(st,kind,M)); if(onTick&&onTick(st)===false) break; } return st; }
