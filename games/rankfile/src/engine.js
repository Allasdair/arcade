// ===================== Rank & File engine =====================
// Pure: no DOM, no timers. step(st, inputs) advances one 60 Hz tick. All randomness comes from the run's seeded RNG
// (cyrb128 -> sfc32) and all state is plain JSON, so the same seed and inputs give the same run and a save resumes exactly.
// The field is fixed (600 x 750, always fully on screen); y grows downward. The march and the walls use whole numbers.
const HZ=60, FW=600, FH=750;
// ---------- seeded RNG (as in Starling, Linefall and Drift), state kept as plain numbers ----------
function rngFrom(str){
  let h1=1779033703,h2=3144134277,h3=1013904242,h4=2773480762;
  for(let i=0;i<str.length;i++){ const k=str.charCodeAt(i); h1=h2^Math.imul(h1^k,597399067); h2=h3^Math.imul(h2^k,2869860233); h3=h4^Math.imul(h3^k,951274213); h4=h1^Math.imul(h4^k,2716044813); }
  h1=Math.imul(h3^(h1>>>18),597399067); h2=Math.imul(h4^(h2>>>22),2869860233); h3=Math.imul(h1^(h3>>>17),951274213); h4=Math.imul(h2^(h4>>>19),2716044813);
  const R={a:(h1^h2^h3^h4)>>>0,b:(h2^h1)>>>0,c:(h3^h1)>>>0,d:(h4^h1)>>>0}; for(let i=0;i<15;i++) rnd(R); return R; }
function rnd(R){ let a=R.a>>>0,b=R.b>>>0,c=R.c>>>0,d=R.d>>>0; let t=(a+b)|0; a=b^(b>>>9); b=(c+(c<<3))|0; c=(c<<21)|(c>>>11); d=(d+1)|0; t=(t+d)|0; c=(c+t)|0;
  R.a=a>>>0; R.b=b>>>0; R.c=c>>>0; R.d=d>>>0; return (t>>>0)/4294967296; }
const rint=(R,n)=>Math.floor(rnd(R)*n);
const randSeed=()=>'RF'+Date.now().toString(36)+Math.floor(Math.random()*1e9).toString(36);
function fnv(arr){ let h=2166136261; for(const v of arr){ const n=v|0; for(let s=0;s<32;s+=8){ h^=(n>>>s)&255; h=Math.imul(h,16777619); } } return (h>>>0).toString(16).padStart(8,'0'); }
const clamp=(v,a,b)=>v<a?a:v>b?b:v;
// angles: a 256-step table, rounded so every device builds the same one (0 = right, 64 = down)
const COS256=[], SIN256=[]; for(let i=0;i<256;i++){ COS256.push(Math.round(Math.cos(i*Math.PI/128)*1e5)/1e5); SIN256.push(Math.round(Math.sin(i*Math.PI/128)*1e5)/1e5); }
const cosA=a=>COS256[Math.round(a)&255], sinA=a=>SIN256[Math.round(a)&255];

// ---------- the battalion ----------
const DX=46, DY=38, UHW=18, UHH=15;   // files and ranks stand this far apart; a unit's half width and half height
const STEP=10, SHELF=24, EDGE=6;      // one step sideways, one shelf down, the margin at the sides
const TOP_Y=106, TRAIN_Y=56;
const LINE_Y=676;                     // a unit whose base reaches this has reached your shelf
const HOLD_FIRE_Y=560;                // units this low stop firing, so no shot comes from point-blank range
// ---------- the cannon ----------
const CAN_Y=694, CAN_HW=17, CAN_V=260/60, MUZZLE=20;
const SHELL_V=13, MISS_CD=21, FIRE_GAP=8;
const TAP_BUFFER=10;                  // a tap this many ticks early still fires
const DIE_T=90, PROT_T=120, OVER_T=80;
const QUICK_T=360, STOP_T=120, SLOW_T=360, DAMP_T=180;
const SCRAP_MAX=5;
// ---------- walls: four castles of toy blocks, 12 x 8 cells of 6 units ----------
const CELL=6, WC=12, WR=8, WALL_Y=596, WALL_W=WC*CELL;
const WALL_SHAPE=[0b110011110011,0b110011110011,0b111111111111,0b111111111111,0b111111111111,0b111111111111,0b111110011111,0b111100001111];
const WALL_X=[39,189,339,489];        // left edges
const REPAIR_T=60, REPAIR_SHARE=1/3;
const bits=n=>{ let c=0; while(n){ n&=n-1; c++; } return c; };
const WALL_CELLS=WALL_SHAPE.reduce((a,r)=>a+bits(r),0);
// what each hit knocks out, as [dx,dy] cells round the point of impact
const DISC=r=>{ const o=[]; for(let y=-r;y<=r;y++) for(let x=-r;x<=r;x++) if(x*x+y*y<=r*r+(r>1?1:0)) o.push([x,y]); return o; };
const BITE={shell:DISC(1),cork:DISC(1).concat([[1,1],[-1,1],[-1,-1],[1,-1],[0,2],[-1,2],[1,2]]),pellet:DISC(1).concat([[0,2]]),spring:DISC(2),nut:DISC(3)};

// ---------- units: one letter each in a formation ----------
const TYPES={
 S:{id:'soldier',name:'Tin Soldier',hp:1}, D:{id:'drummer',name:'Drummer',hp:1}, N:{id:'doll',name:'Nesting Doll',hp:3},
 H:{id:'shield',name:'Shieldbearer',hp:1}, J:{id:'jack',name:'Jack-in-the-Box',hp:1}, K:{id:'keg',name:'Powder Keg',hp:1},
 W:{id:'winder',name:'Winder',hp:2}, O:{id:'officer',name:'Officer',hp:2}, C:{id:'numeral',name:'Numeral',hp:1}};
const TYPE_IDS=['S','D','N','H','J','K','W','O'];
const DOLL_HW=[0,9,13,18];            // a Nesting Doll gets narrower with each hit
const JACK_CYCLE=6, JACK_OPEN=3;      // steps: the lid is open for 3 of every 6
const WIND_T=600, WIND_MAX=3;
const TRAIN_V=2, TRAIN_GAP=[1200,1800], CAR_W=34;
const SHELLS=['lance','sweep','twin','damper','mortar'];
const SHELL_NAMES={lance:'Lance',sweep:'Sweep',twin:'Twin',damper:'Damper',mortar:'Mortar'};
const MORTAR_R=62;
const MIN_LINE=3;                     // a file or rank needs this many toys to pay

const sqOf=(st,u)=>st.sq[u.s];
const ux=(st,u)=>st.sq[u.s].x+u.c*DX, uy=(st,u)=>st.sq[u.s].y+u.r*DY;
const uhw=u=>u.k==='N'?DOLL_HW[u.hp]:UHW;
const uhh=u=>u.k==='N'&&u.hp<3?UHH-3*(3-u.hp):UHH;
const alive=st=>st.units.filter(u=>u.hp>0);
const jackOpen=(st,u)=>u.k!=='J'||((sqOf(st,u).n+u.id*2)%JACK_CYCLE)<JACK_OPEN;

// ---------- new run ----------
// cfg.mode: classic | campaign | daily. cfg.stages lists the battalions (campaign, daily); Classic builds them by number.
function newRun(cfg){ const c=Object.assign({mode:'classic',diff:'normal',heat0:32,rise:4,cap:6,stages:null,lives:3,walls:4,repair:true,march:1,special:true,dark:false,free:false,mult:1,seed:'rankfile',fire:'hold'},cfg);
  const st={v:1,cfg:c,tick:0,phase:'play',pt:0,rng:rngFrom(c.seed+'|run'),nid:1,
    can:{x:FW/2,dead:0,prot:0},in:{left:0,right:0,fire:0,mx:0,fireP:0,repP:0,loadP:0},
    shells:[],shots:[],units:[],sq:[],walls:newWalls(c.walls),rep:null,train:null,trainT:0,boss:null,
    cd:0,gap:0,quick:0,stop:0,slow:0,lineT:0,lc:0,held:null,load:null,ammo:null,scrap:1,
    score:0,lives:c.lives,nextLife:LIFE_EVERY,streak:0,stage:null,
    stats:{kills:0,shells:0,misses:0,files:0,ranks:0,trains:0,engines:0,repairs:0,shotDown:0,livesLost:0,bestStreak:0,chainMax:0,linesMax:0,comboMax:0,book:0,clean:0,intact:0,quickLast:0,noCover:0,parades:0,stages:0,bosses:[]},
    result:null,ev:[]};
  startStage(st,1); return st; }
function newWalls(n){ const x=n===4?WALL_X:n===2?[WALL_X[1]-45,WALL_X[2]+45]:[]; return x.map(x=>({x,r:WALL_SHAPE.slice()})); }
const wallCells=w=>w.r.reduce((a,r)=>a+bits(r),0);
const wallShare=st=>st.walls.length?st.walls.reduce((a,w)=>a+wallCells(w),0)/(WALL_CELLS*st.walls.length):0;

// ---------- stages ----------
// a stage: {t:'n' battalion | 'p' parade | 'b' boss | 'd' drill, heat, forms:[{rows, x, y, dir}], ...}
const stageCount=st=>st.cfg.mode==='classic'?Infinity:st.cfg.stages.length;
function stageSpec(st,n){ const c=st.cfg; if(c.mode!=='classic') return Object.assign({seed:`${c.seed}|s${n}`},c.stages[n-1]);
  const heat=Math.min(100,c.heat0+c.rise*(n-1)), seed=`${c.seed}|s${n}`;
  if(n%BOSS_EVERY===0) return {t:'b',heat,seed,boss:BOSS_IDS[(n/BOSS_EVERY-1)%BOSS_IDS.length],tough:Math.floor((n/BOSS_EVERY-1)/BOSS_IDS.length)};
  if(n%PARADE_EVERY===0) return {t:'p',heat,seed};
  return {t:'n',heat,seed}; }
function startStage(st,n){ const sp=stageSpec(st,n), H=heatAt(sp.heat), R=rngFrom(sp.seed+'|form');
  H.shotCap=Math.min(H.shotCap,st.cfg.cap);
  st.stage={n,t:sp.t,heat:sp.heat,H,tick:0,wait:50,n0:0,fireT:120,kills:0,miss:0,files:0,ranks:0,book:1,bookC:null,hit:0,lost:0,oneAt:0,done:0,paradeHit:0,budget:0,rush:sp.rush||0};
  st.units=[]; st.sq=[]; st.shots=[]; st.shells=[]; st.boss=null; st.stop=0; st.slow=0; st.ammo=null; st.train=null; st.trainT=sp.rush?200:TRAIN_GAP[0]+rint(st.rng,TRAIN_GAP[1]-TRAIN_GAP[0]);
  if(sp.t==='b') spawnBoss(st,sp.boss,sp.tough||0);
  else if(sp.t==='p') buildParade(st,R);
  else { const forms=sp.forms||[{rows:genFormation(R,H)}], low=sp.low!=null?sp.low:sp.forms?0:H.low;
    for(const f of forms) addSquad(st,f.rows,{x:f.x,y:(f.y!=null?f.y:TOP_Y)+low*SHELF,dir:f.dir||1});
    if(sp.t==='d'){ st.stage.budget=st.ammo=sp.shells; st.stage.best=sp.best; st.stage.rows=forms[0].rows; }
    else if(st.cfg.special){ const pool=st.units.filter(u=>u.k==='S'); if(pool.length>4) pool[rint(R,pool.length)].gift=1; } }
  st.stage.n0=st.units.length;
  st.ev.push({e:'stage',n,t:sp.t,boss:sp.boss}); }
function addSquad(st,rows,o){ const w=Math.max(...rows.map(r=>r.length)), s=st.sq.length, x=o.x!=null?o.x:Math.round((FW-(w-1)*DX)/2);
  st.sq.push({x,y:o.y,x0:x,y0:o.y,dir:o.dir||1,t:0,n:0,m:o.m||'march',last:0,rows:rows.length});
  rows.forEach((row,r)=>[...row].forEach((k,c)=>{ if(!TYPES[k]) return; st.units.push({id:st.nid++,k,s,c,r,hp:TYPES[k].hp,sh:k==='H'?1:0,wt:k==='W'?WIND_T:0,wn:0,cl:0,fl:0}); })); return s; }
// a Parade: six lines of five cross the shelves, alternately from each side, and don't fire
function buildParade(st,R){ for(let i=0;i<6;i++){ const dir=i%2?-1:1, k='SSDNS'[rint(R,5)]; const s=addSquad(st,[k.repeat(5)],{x:0,y:TOP_Y+20+(i%3)*76+(i>2?38:0),dir,m:'parade'}), q=st.sq[s];
    q.x=q.x0=dir>0?-5*DX-i*150:FW+DX+i*150; } for(const u of st.units) if(u.k==='N') u.hp=1; }

// ---------- the march ----------
// ticks between steps with n of n0 units left
function stepTicks(H,n,n0){ const f=n0>1?Math.pow(clamp((n-1)/(n0-1),0,1),MARCH_CURVE):0; return H.last+(H.full-H.last)*f; }
function interval(st){ const S=st.stage, H=S.H; if(S.t==='d') return 40; if(S.t==='p') return 9;
  if(st.boss) return st.boss.iv; let n=0, drum=false; for(const u of st.units) if(u.hp>0){ n++; if(u.k==='D') drum=true; }
  let t=stepTicks(H,n,S.n0); if(drum) t*=DRUM_MULT; if(st.slow>0) t*=SLOW_MULT; return Math.max(3,Math.round(t*st.cfg.march)); }
function extent(st,s){ let a=1e9,b=-1e9,t=1e9,l=-1e9; for(const u of st.units) if(u.hp>0&&u.s===s){ const x=ux(st,u), y=uy(st,u); if(x<a) a=x; if(x>b) b=x; if(y<t) t=y; if(y>l) l=y; } return a>b?null:{a,b,t,l}; }
function marchStep(st,s){ const q=st.sq[s], E=extent(st,s); if(!E) return; q.n++; q.last=st.tick;
  if(q.m==='parade'){ q.x+=q.dir*STEP; const gone=q.dir>0?E.a>FW+30:E.b<-30; if(gone) for(const u of st.units) if(u.s===s&&u.hp>0){ u.hp=0; u.away=1; } return; }
  if(q.m==='fall'){ q.x+=q.dir*STEP; q.dir=-q.dir; q.y+=12; }
  else if(q.dir>0?E.b+STEP+UHW>FW-EDGE:E.a-STEP-UHW<EDGE){ q.dir=-q.dir; q.y+=SHELF; st.ev.push({e:'drop',s});
    // two half-battalions never overlap: the upper one pushes the lower one down with it
    for(let o=0;o<st.sq.length;o++){ if(o===s) continue; const P=extent(st,o), Q=extent(st,s); if(P&&Q&&P.t>=E.t&&P.t-Q.l<DY-4&&st.sq[o].m==='march') st.sq[o].y+=SHELF; } }
  else q.x+=q.dir*STEP;
  for(const u of st.units) if(u.hp>0&&u.s===s) flatten(st,ux(st,u),uy(st,u),UHW,UHH); }
function flatten(st,x,y,hw,hh){ if(y+hh<=WALL_Y) return; for(const w of st.walls){ if(x+hw<=w.x||x-hw>=w.x+WALL_W) continue; let any=false;
    for(let r=0;r<WR;r++){ const cy=WALL_Y+r*CELL; if(cy>=y+hh||cy+CELL<=y-hh) continue; for(let c=0;c<WC;c++){ const cx=w.x+c*CELL; if(cx+CELL<=x-hw||cx>=x+hw) continue; const b=1<<(WC-1-c); if(w.r[r]&b){ w.r[r]&=~b; any=true; } } }
    if(any) st.ev.push({e:'crush',x,y:Math.max(y,WALL_Y)}); } }

// ---------- walls ----------
function cellAt(st,x,y){ if(y<WALL_Y||y>=WALL_Y+WR*CELL) return null; for(const w of st.walls){ if(x<w.x||x>=w.x+WALL_W) continue; const c=Math.floor((x-w.x)/CELL), r=Math.floor((y-WALL_Y)/CELL); return w.r[r]&(1<<(WC-1-c))?{w,c,r}:null; } return null; }
function bite(st,h,kind){ for(const [dx,dy] of BITE[kind]||BITE.cork){ const c=h.c+dx, r=h.r+dy; if(c<0||c>=WC||r<0||r>=WR) continue; h.w.r[r]&=~(1<<(WC-1-c)); }
  st.ev.push({e:'wall',x:h.w.x+(h.c+.5)*CELL,y:WALL_Y+(h.r+.5)*CELL,k:kind}); }
// is the way straight up from x clear of your own walls? (hw: the shell's half width)
function wallAbove(st,x){ for(const w of st.walls){ if(x+2<w.x||x-2>=w.x+WALL_W) continue; const c0=clamp(Math.floor((x-2-w.x)/CELL),0,WC-1), c1=clamp(Math.floor((x+2-w.x)/CELL),0,WC-1);
    for(let c=c0;c<=c1;c++) for(let r=0;r<WR;r++) if(w.r[r]&(1<<(WC-1-c))) return true; } return false; }
function nearestWall(st){ let b=null,d=1e9; for(const w of st.walls){ const k=Math.abs(w.x+WALL_W/2-st.can.x); if(k<d){ d=k; b=w; } } return b; }
function startRepair(st){ if(!st.cfg.repair||st.rep||!st.walls.length||st.can.dead) return; const w=nearestWall(st), miss=WALL_CELLS-wallCells(w);
  if(!miss){ st.ev.push({e:'no',why:'full'}); return; } if(st.scrap<=0){ st.ev.push({e:'no',why:'scrap'}); return; }
  st.scrap--; st.stats.repairs++; st.rep={w:st.walls.indexOf(w),left:Math.min(miss,Math.round(WALL_CELLS*REPAIR_SHARE)),t:0,every:0}; st.rep.every=REPAIR_T/st.rep.left; st.ev.push({e:'repair',x:w.x+WALL_W/2}); }
function repairStep(st){ const p=st.rep; if(!p) return; p.t++; const w=st.walls[p.w];
  while(p.left>0&&p.t>=p.every){ p.t-=p.every; p.left--; let put=false;
    for(let r=WR-1;r>=0&&!put;r--) for(let c=0;c<WC;c++){ const i=(c*5+r)%WC, b=1<<(WC-1-i); if((WALL_SHAPE[r]&b)&&!(w.r[r]&b)){ w.r[r]|=b; put=true; break; } }
    if(!put) p.left=0; }
  if(p.left<=0){ st.rep=null; st.ev.push({e:'repaired',x:w.x+WALL_W/2}); } }

// ---------- damage ----------
function addScore(st,n){ st.score+=Math.round(n*st.cfg.mult); while(st.score>=st.nextLife){ st.nextLife+=LIFE_EVERY; if(st.cfg.lives>1&&st.lives<LIVES_MAX){ st.lives++; st.ev.push({e:'life'}); } } }
const streakMult=st=>Math.min(2,1+.05*Math.max(0,st.streak-1));
function gotHit(st){ st.streak++; if(st.streak>st.stats.bestStreak) st.stats.bestStreak=st.streak; }
function addScrap(st,n){ const b=st.scrap; st.scrap=Math.min(SCRAP_MAX,st.scrap+n); return st.scrap-b; }
// returns 'miss' if the unit was already down, else what happened
function hurt(st,u,dmg,how){ if(u.hp<=0) return 'miss'; const x=ux(st,u), y=uy(st,u);
  if(u.sh&&how!=='blast'){ u.sh=0; u.fl=8; st.ev.push({e:'shield',x,y}); return 'shield'; }
  if(how!=='blast'&&!jackOpen(st,u)){ u.fl=4; st.ev.push({e:'clank',x,y}); return 'clank'; }
  u.hp=Math.max(0,u.hp-dmg); u.fl=8; if(u.hp>0){ st.ev.push({e:'hit',x,y,k:u.k,hp:u.hp}); return 'hit'; }
  downed(st,u,x,y); return 'kill'; }
function downed(st,u,x,y){ const S=st.stage, q=sqOf(st,u); st.stats.kills++; S.kills++;
  const pts=Math.round((100+20*Math.max(0,q.rows-1-u.r))*streakMult(st)); addScore(st,pts); st.ev.push({e:'kill',x,y,k:u.k,pts});
  if(u.gift&&st.cfg.special){ u.gift=0; giveShell(st,x,y); }
  // "one file at a time": no toy falls outside the file you're working on
  if(q.m==='march'&&S.t==='n'){ if(S.bookC!==null&&S.bookC!==u.s+'|'+u.c) S.book=0; S.bookC=st.units.some(v=>v.hp>0&&v.s===u.s&&v.c===u.c)?u.s+'|'+u.c:null; }
  if(st.chain!=null) st.chain++;
  lines(st,u,x,y);
  if(u.k==='K'){ const top=st.chain==null; if(top) st.chain=0; st.ev.push({e:'bang',x,y}); for(const v of st.units) if(v.hp>0&&v.s===u.s&&Math.abs(v.c-u.c)<=1&&Math.abs(v.r-u.r)<=1) hurt(st,v,9,'blast'); if(top){ st.stats.chainMax=Math.max(st.stats.chainMax,st.chain); delete st.chain; } }
  let left=0; for(const v of st.units) if(v.hp>0) left++; if(left===1&&!S.oneAt) S.oneAt=S.tick; }
// Ranks and files. A line pays when its last toy falls. Each toy counts for one line only, and a line needs three that count.
function lines(st,u,x,y){ const q=sqOf(st,u); if(q.m==='fall'||st.stage.t==='d') return;
  const row=st.units.filter(v=>v.s===u.s&&v.r===u.r), col=st.units.filter(v=>v.s===u.s&&v.c===u.c);
  if(q.m==='parade'){ if(row.every(v=>v.hp<=0&&!v.away)){ st.stage.paradeHit++; st.stats.ranks++; addScore(st,PARADE_LINE); addScrap(st,1); st.ev.push({e:'line',t:'rank',s:u.s,i:0,x,y,pts:Math.round(PARADE_LINE*st.cfg.mult)}); } return; }
  const can=L=>L.every(v=>v.hp<=0)&&L.filter(v=>!v.cl).length>=MIN_LINE, pay=(L,t)=>{ for(const v of L) v.cl=1; const S=st.stage, n=alive(st).length; st.lc=st.lineT>0?st.lc+1:0; st.lineT=LINE_COMBO_T; const m=Math.min(LINE_COMBO_MAX,1+LINE_COMBO*st.lc), p=Math.round((t==='file'?Math.max(FILE_MIN,FILE_PTS*n):Math.max(RANK_MIN,RANK_PTS*n))*m); addScore(st,p); st.stats.comboMax=Math.max(st.stats.comboMax,st.lc+1);
    if(t==='file'){ S.files++; st.stats.files++; st.quick=QUICK_T; } else { S.ranks++; st.stats.ranks++; st.stop=STOP_T; st.slow=STOP_T+SLOW_T; }
    addScrap(st,1); st.stats.linesMax=Math.max(st.stats.linesMax,S.files+S.ranks); st.ev.push({e:'line',t,s:u.s,i:t==='file'?u.c:u.r,x,y,m,pts:Math.round(p*st.cfg.mult)}); };
  if(can(row)) pay(row,'rank'); if(can(col)) pay(col,'file'); }
// lines with one toy left that can still pay (for the marker on screen)
function almost(st){ const o=[], seen={}; if(st.stage.t!=='n') return o; for(const u of st.units) for(const [t,i] of [['file',u.c],['rank',u.r]]){ const k=t+u.s+'|'+i, a=seen[k]||(seen[k]={t,s:u.s,i,n:0,f:0,u:null}); if(!u.cl) a.f++; if(u.hp>0){ a.n++; a.u=u; } }
  for(const k in seen){ const a=seen[k]; if(a.n===1&&a.f>=MIN_LINE) o.push(a); } return o; }
function giveShell(st,x,y){ st.held=SHELLS[rint(st.rng,SHELLS.length)]; st.ev.push({e:'gift',k:st.held,x,y}); }

// ---------- your shells ----------
const shellMax=st=>(st.cfg.free?3:1)+(st.quick>0?1:0);
const loaded=st=>!st.can.dead&&st.cd<=0&&st.gap<=0&&st.shells.filter(b=>!b.b).length<shellMax(st)&&(st.ammo===null||st.ammo>0);
function fire(st){ const k=st.load||'plain', x=st.can.x, y=CAN_Y-MUZZLE; st.load=null; st.gap=FIRE_GAP; st.stats.shells++; if(st.ammo!==null) st.ammo--;
  const add=(dx,b)=>st.shells.push({id:st.nid++,k,x:clamp(x+dx,4,FW-4),y,b:b?1:0,hit:[],n:0});
  if(k==='twin'){ add(-23); add(23,1); } else add(0); st.ev.push({e:'fire',x,k}); }
function hitDone(st,b){ if(!b.b) st.cd=0; b.gone=1; }
function shellStep(st,b){ for(let i=0;i<SHELL_V&&!b.gone;i++){ b.y-=1; if(shellHit(st,b)) break; if(b.y<10){ b.gone=1; if(b.n>0){ hitDone(st,b); continue; }
      // a pair of Twin shells only misses if both do
      if(b.k!=='twin'||(!b.pair&&!st.shells.some(o=>o!==b&&o.k==='twin'&&!o.gone))) missed(st); if(!b.b) st.cd=MISS_CD; } } }
function missed(st){ if(st.streak>2) st.ev.push({e:'streakEnd'}); st.streak=0; st.stats.misses++; st.stage.miss++; st.ev.push({e:'miss'}); }
// one unit of travel: walls, enemy shots, the train, units, the boss
function shellHit(st,b){ if(b.k!=='mortar'){ const h=cellAt(st,b.x,b.y)||cellAt(st,b.x-1.5,b.y)||cellAt(st,b.x+1.5,b.y); if(h){ bite(st,h,'shell'); st.streak=0; st.stage.miss++; hitDone(st,b); return true; }
    for(const s of st.shots) if(!s.gone&&Math.abs(s.x-b.x)<(s.k==='nut'?13:9)&&Math.abs(s.y-b.y)<7){ s.gone=1; st.stats.shotDown++; gotHit(st); addScore(st,SHOT_PTS); st.ev.push({e:'shotDown',x:s.x,y:s.y,k:s.k}); if(b.k!=='lance'){ pairHit(st,b); return true; } } }
  const T=st.train; if(T&&!T.hit&&Math.abs(b.y-TRAIN_Y)<14){ const d=(b.x-T.x)*T.dir; if(d<=16&&d>=-16-CAR_W*2){ const eng=d>-14; T.hit=1; T.t=0; gotHit(st); st.stats.trains++; if(eng) st.stats.engines++;
      addScore(st,eng?ENGINE_PTS:TRAIN_PTS); const n=addScrap(st,eng?2:1); if(st.cfg.special) giveShell(st,b.x,TRAIN_Y+14); st.ev.push({e:'train',x:b.x,y:TRAIN_Y,eng,n,pts:Math.round((eng?ENGINE_PTS:TRAIN_PTS)*st.cfg.mult)}); if(b.k!=='lance'){ pairHit(st,b); return true; } b.n++; } }
  if(st.boss&&bossHit(st,b)){ pairHit(st,b); return true; }
  for(const u of st.units){ if(u.hp<=0||b.hit.includes(u.id)) continue; const dx=Math.abs(ux(st,u)-b.x); if(dx>uhw(u)+2||Math.abs(uy(st,u)-b.y)>uhh(u)) continue;
    b.hit.push(u.id); if(b.guard===u.s+'|'+u.c){ b.guard=null; continue; }
    if(b.k==='lance'){ const r=hurt(st,u,3,'shell'); if(r==='shield') b.guard=u.s+'|'+u.c; if(!b.n) gotHit(st); b.n++; continue; }
    if(b.k==='mortar'){ const x=b.x, y=b.y; gotHit(st); st.ev.push({e:'burst',x,y}); for(const v of st.units) if(v.hp>0){ const ax=Math.abs(ux(st,v)-x), ay=Math.abs(uy(st,v)-y+10); if(ax*ax+ay*ay<MORTAR_R*MORTAR_R) hurt(st,v,2,'blast'); } hitDone(st,b); return true; }
    const r=hurt(st,u,1,'shell'); if(r!=='clank') gotHit(st);
    if(b.k==='sweep'){ st.ev.push({e:'sweep',x:b.x,y:uy(st,u)}); for(const v of st.units.filter(v=>v.hp>0&&v.s===u.s&&v.r===u.r&&v!==u&&Math.abs(v.c-u.c)<=2)) hurt(st,v,1,'shell'); }
    if(b.k==='damper'){ st.stop=Math.max(st.stop,DAMP_T); st.ev.push({e:'damp',x:b.x,y:b.y}); }
    pairHit(st,b); return true; }
  return false; }
// a Twin shell that lands spares its partner's miss
function pairHit(st,b){ if(b.k==='twin') for(const o of st.shells) if(o!==b&&o.k==='twin') o.pair=1; hitDone(st,b); }

// ---------- enemy fire ----------
function enemyFire(st){ const S=st.stage; if(S.t!=='n'||--S.fireT>0) return; S.fireT=Math.round(S.H.fireEvery*(.7+.6*rnd(st.rng)));
  if(st.shots.length>=S.H.shotCap) return; const low={}; for(const u of st.units){ if(u.hp<=0) continue; const k=u.s+'|'+u.c; if(!low[k]||low[k].r<u.r) low[k]=u; }
  const c=Object.values(low).filter(u=>uy(st,u)<HOLD_FIRE_Y&&jackOpen(st,u)); if(!c.length) return; let u;
  if(rnd(st.rng)<S.H.aim){ u=c[0]; for(const v of c) if(Math.abs(ux(st,v)-st.can.x)<Math.abs(ux(st,u)-st.can.x)) u=v; } else u=c[rint(st.rng,c.length)];
  const led=st.units.some(o=>o.k==='O'&&o.hp>0&&o.s===u.s&&Math.abs(o.c-u.c)<=1&&Math.abs(o.r-u.r)<=1);
  shoot(st,u.k==='J'?'spring':led?'pellet':'cork',ux(st,u),uy(st,u)+UHH); }
function shoot(st,k,x,y,vx){ const v=st.stage.H.shotV*(k==='spring'?.85:k==='nut'?.9:1); let h=vx||0;
  if(k==='pellet') h=clamp(Math.round((st.can.x-x)*v/(CAN_Y-y)*16)/16,-2.5,2.5); // aimed, in sixteenths so every device agrees
  st.shots.push({id:st.nid++,k,x,y,x0:x,vx:h,v:Math.round(v*16)/16,t:0}); st.ev.push({e:'eshot',x,y,k}); }
const zig=t=>{ const p=t%48; return p<12?p:p<36?24-p:p-48; }; // a triangle wave, -12..12
function shotStep(st,s){ s.t++; const n=2; for(let i=0;i<n&&!s.gone;i++){ s.y+=s.v/n; if(s.k==='spring') s.x=s.x0+zig(s.t)*2; else s.x+=s.vx/n;
    const h=cellAt(st,s.x,s.y+4); if(h){ bite(st,h,s.k); s.gone=1; return; }
    const c=st.can, r=s.k==='nut'?8:4; if(!c.dead&&Math.abs(s.x-c.x)<CAN_HW+r-2&&s.y+r>CAN_Y-10&&s.y-r<CAN_Y+6){ s.gone=1; if(c.prot<=0) loseLife(st,'shot'); return; } }
  if(s.y>FH-26||s.x<-20||s.x>FW+20) s.gone=1; }

// ---------- lives ----------
function loseLife(st,why){ const c=st.can; if(c.dead||st.phase!=='play') return; st.lives--; st.stats.livesLost++; st.stage.lost++; st.stage.hit=1; st.streak=0; c.dead=DIE_T; c.why=why; st.shells=[]; st.load=null; st.cd=0;
  st.ev.push({e:'boom',x:c.x,y:CAN_Y,why}); }
function revive(st){ const c=st.can; if(st.lives<=0){ st.phase='over'; finish(st,false); return; } c.prot=PROT_T; st.shots=[]; if(st.stage.t==='d'){ resetDrill(st); return; }
  if(c.why==='line') pushBack(st); }
function pushBack(st){ for(const q of st.sq) if(q.m!=='parade'){ q.y=q.y0; q.t=0; } if(st.boss) st.boss.y=st.boss.y0; st.ev.push({e:'pushed'}); }
function resetDrill(st){ const S=st.stage; st.units=[]; st.sq=[]; addSquad(st,S.rows,{y:TOP_Y}); st.ammo=S.budget; st.shells=[]; S.kills=0; }

// ---------- inputs ----------
function applyInputs(st,ins){ const I=st.in; for(const e of ins||[]){ if(e[0]==='mv'){ I.mx=clamp(I.mx+e[1],-FW,FW); continue; } const on=e[0]==='p'?1:0;
    switch(e[1]){ case 'left': case 'right': I[e[1]]=on; break; case 'fire': I.fire=on; if(on) I.fireP=TAP_BUFFER; break; case 'repair': if(on) I.repP=1; break; case 'load': if(on) I.loadP=1; break; } } }
// where a unit will be when a shell fired from x now gets to it (also used by automatic fire and the bots)
function predict(st,u,wait){ const q=sqOf(st,u); let x=q.x, y=q.y, dir=q.dir, t=q.t; const E=extent(st,u.s), iv=interval(st); let stop=st.stop; if(!E) return {x:0,y:0};
  let a=E.a-q.x, b=E.b-q.x, T=(wait||0)+Math.max(0,(CAN_Y-MUZZLE-(y+u.r*DY)-UHH)/SHELL_V); const rest=Math.min(stop,T); T-=rest; t+=T;
  while(t>=iv){ t-=iv; if(q.m==='fall'){ x+=dir*STEP; dir=-dir; y+=12; } else if(q.m==='march'&&(dir>0?x+b+STEP+UHW>FW-EDGE:x+a-STEP-UHW<EDGE)){ dir=-dir; y+=SHELF; } else x+=dir*STEP; }
  return {x:x+u.c*DX,y:y+u.r*DY}; }
function lowest(st){ const low={}; for(const u of st.units){ if(u.hp<=0) continue; const k=u.s+'|'+u.c; if(!low[k]||low[k].r<u.r) low[k]=u; } return Object.values(low); }
// automatic fire: only when the shell should land on something, and never into your own wall
function autoAim(st){ const x=st.can.x; if(st.load!=='mortar'&&wallAbove(st,x)) return false; if(st.boss&&bossAim(st,x)) return true;
  const T=st.train; if(T&&!T.hit){ const tx=T.x+T.dir*TRAIN_V*((CAN_Y-MUZZLE-TRAIN_Y)/SHELL_V), d=(x-tx)*T.dir; if(d<14&&d>-14-CAR_W*2&&!lowest(st).some(u=>Math.abs(predict(st,u).x-x)<UHW+4)) return true; }
  return lowest(st).some(u=>jackOpen(st,u)&&Math.abs(predict(st,u).x-x)<=uhw(u)-2); }

// ---------- one tick ----------
function step(st,ins){ st.ev=[]; applyInputs(st,ins); if(st.phase==='over'||st.phase==='done') return st;
  st.tick++; const c=st.can, I=st.in, S=st.stage; for(const u of st.units) if(u.fl>0) u.fl--;
  if(c.dead){ I.fireP=I.repP=I.loadP=0; I.mx=0; if(--c.dead===0) revive(st); return st; }
  S.tick++; if(c.prot>0) c.prot--; if(st.gap>0) st.gap--; if(st.cd>0) st.cd--; if(st.quick>0) st.quick--; if(st.lineT>0) st.lineT--;
  // the cannon
  let dx=(I.right-I.left)*CAN_V; if(I.mx){ const m=clamp(I.mx,-CAN_V*1.6,CAN_V*1.6); I.mx-=m; if(Math.abs(I.mx)<.05) I.mx=0; dx+=m; } c.x=clamp(c.x+dx,CAN_HW+EDGE,FW-CAN_HW-EDGE);
  if(I.loadP&&st.held&&!st.load){ st.load=st.held; st.held=null; st.ev.push({e:'load',k:st.load}); }
  if(I.repP) startRepair(st);
  if(S.wait>0) S.wait--; else if(!S.done&&loaded(st)&&(I.fireP||(I.fire&&st.cfg.fire!=='tap')||(st.cfg.fire==='on'&&autoAim(st)))){ fire(st); I.fireP=0; } 
  if(I.fireP>0) I.fireP--; I.repP=I.loadP=0;
  repairStep(st);
  if(S.done){ if(--S.done===0) nextStage(st); shellsAndShots(st); return st; }
  // the march
  if(st.stop>0) st.stop--; else if(!S.wait) for(let s=0;s<st.sq.length;s++){ const q=st.sq[s]; if(++q.t>=(q.m==='fall'?30:interval(st))){ q.t=0; marchStep(st,s); if(q.m!=='fall') st.ev.push({e:'step',s,iv:interval(st)}); } }
  if(st.slow>0) st.slow--;
  if(st.boss) bossStep(st);
  if(!S.wait&&!st.stop) enemyFire(st);
  winders(st); trainStep(st); shellsAndShots(st);
  if(st.phase!=='play'||c.dead) return st;
  // your shelf
  if(st.units.some(u=>u.hp>0&&sqOf(st,u).m!=='parade'&&uy(st,u)+UHH>=LINE_Y)||(st.boss&&st.boss.y+st.boss.hh>=LINE_Y)){ if(c.prot<=0||S.t!=='d') { c.prot=0; loseLife(st,'line'); } return st; }
  const left=st.units.some(u=>u.hp>0);
  if(S.t==='d'&&left&&st.ammo<=0&&!st.shells.length){ loseLife(st,'ammo'); return st; }
  if(st.boss?st.boss.hp<=0:!left) stageClear(st);
  return st; }
function shellsAndShots(st){ for(const b of st.shells.slice()) if(!b.gone) shellStep(st,b); st.shells=st.shells.filter(b=>!b.gone); for(const s of st.shots) if(!s.gone) shotStep(st,s); st.shots=st.shots.filter(s=>!s.gone); }
function winders(st){ if(st.stop>0) return; for(const u of st.units){ if(u.k!=='W'||u.hp<=0||u.wn>=WIND_MAX) continue; if(--u.wt>0) continue; u.wt=WIND_T;
    const n=st.units.filter(v=>v.hp<=0&&v.s===u.s&&v.k!=='W'&&v.k!=='K'&&Math.abs(v.c-u.c)<=1&&Math.abs(v.r-u.r)<=1); if(!n.length){ u.wt=60; continue; }
    const v=n[rint(st.rng,n.length)]; v.hp=TYPES[v.k].hp; v.sh=0; u.wn++; st.stage.oneAt=0; st.ev.push({e:'wound',x:ux(st,v),y:uy(st,v),x2:ux(st,u),y2:uy(st,u)}); } }
function trainStep(st){ const T=st.train, S=st.stage; if(T){ if(T.hit){ if(++T.t>40) st.train=null; return; } T.x+=T.dir*TRAIN_V; if(T.dir>0?T.x>FW+110:T.x<-110){ st.train=null; st.ev.push({e:'trainGone'}); } return; }
  if(S.t!=='n'&&S.t!=='b') return; if(--st.trainT>0) return; const dir=rnd(st.rng)<.5?1:-1; st.train={x:dir>0?-20:FW+20,dir,hit:0,t:0}; st.trainT=S.rush?420:TRAIN_GAP[0]+rint(st.rng,TRAIN_GAP[1]-TRAIN_GAP[0]); st.ev.push({e:'trainIn'}); }
function stageClear(st){ const S=st.stage, s=st.stats, share=wallShare(st); let bonus=0; s.stages++;
  if(S.t==='n'){ bonus=Math.round(CLEAR_WALLS*share); if(!S.miss) s.clean=1; if(st.walls.length&&share>.9) s.intact=1; if(S.book&&S.files>=5&&!S.ranks) s.book=1; if(!st.walls.length&&(st.cfg.diff==='hard'||S.heat>=54)) s.noCover=1; if(S.oneAt&&S.tick-S.oneAt<=120&&S.n0>=10) s.quickLast=1; }
  if(S.t==='p'){ s.parades++; if(S.paradeHit>=6) bonus=PARADE_PTS; }
  if(S.t==='b'){ s.bosses.push(st.boss.id); for(const u of st.units) if(u.hp>0){ u.hp=0; u.away=1; } }
  if(bonus) addScore(st,bonus); st.shots=[]; S.done=130; st.ev.push({e:'clear',t:S.t,n:S.n,bonus:Math.round(bonus*st.cfg.mult),walls:share,files:S.files,ranks:S.ranks,perfect:S.t==='p'&&S.paradeHit>=6}); }
function nextStage(st){ const n=st.stage.n; if(n>=stageCount(st)){ st.phase='done'; finish(st,true); return; } startStage(st,n+1); }
function finish(st,ok){ if(st.result) return; const s=st.stats, S=st.stage; st.phase=ok?'done':'over';
  st.result={ok,score:st.score,ticks:st.tick,stage:S.n,livesLost:s.livesLost,walls:wallShare(st),files:s.files,ranks:s.ranks,kills:s.kills,streak:s.bestStreak,spare:S.t==='d'&&ok?st.ammo:null,stats:JSON.parse(JSON.stringify(s))}; st.ev.push({e:ok?'done':'over'}); }
function snapshot(st){ const o=JSON.parse(JSON.stringify(st)); o.ev=[]; return o; }
const fmtNum=n=>String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g,',');
const fmtTime=s=>{ s=Math.max(0,Math.round(s)); return Math.floor(s/60)+':'+String(s%60).padStart(2,'0'); };
