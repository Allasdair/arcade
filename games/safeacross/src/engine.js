// ===================== Safe Across engine =====================
// Pure logic: no DOM, no timers, plain JSON state. step(state, inputs) runs 60 times a second.
// Lengths are whole numbers: 256 units to a cell. A lane's traffic is a repeating pattern worked out from the tick
// number, so the same seed plays the same everywhere, saves are tiny, and the route checker can look ahead exactly.
const U=256, COLS=9, FIELD=COLS*U, HOP=8;            // a hop lasts 8 ticks (0.13 s)
const BODY=90;                                       // half of the middle 70% of the animal's cell: what counts as a hit
const RAFT_IN=80;                                    // landing near a raft's end pulls you this far in from it
const PAD_SINK=72, PAD_BACK=120;                     // a lily pad sinks 1.2 s after you land and comes back 2 s later
const WARN=90;                                       // railway lights flash for 1.5 s before the train
const TRAIN_LEN=16*U, TRAIN_SP=100, TRAIN_PASS=Math.ceil((FIELD+TRAIN_LEN)/TRAIN_SP);
const CLOVER_T=180, SAFE_T=90, TUMBLE_T=54;
const MAX_LIVES=5, LIFE_EVERY=60;
const DAWN_ONE=65536;                                // the dawn's height is kept in 1/65536 of a row

// ---------- seeded randomness (cyrb128 → sfc32) ----------
function cyrb128(s){ let a=1779033703,b=3144134277,c=1013904242,d=2773480762; for(let i=0;i<s.length;i++){ const k=s.charCodeAt(i); a=b^Math.imul(a^k,597399067); b=c^Math.imul(b^k,2869860233); c=d^Math.imul(c^k,951274213); d=a^Math.imul(d^k,2716044179); }
  a=Math.imul(c^(a>>>18),597399067); b=Math.imul(d^(b>>>22),2869860233); c=Math.imul(a^(c>>>17),951274213); d=Math.imul(b^(d>>>19),2716044179); a^=b^c^d; b^=a; c^=a; d^=a; return [a>>>0,b>>>0,c>>>0,d>>>0]; }
function rngFrom(seed){ let [a,b,c,d]=cyrb128(String(seed)); const f=()=>{ a|=0; b|=0; c|=0; d|=0; const t=(a+b|0)+d|0; d=d+1|0; a=b^b>>>9; b=c+(c<<3)|0; c=c<<21|c>>>11; c=c+t|0; return (t>>>0)/4294967296; }; for(let i=0;i<12;i++) f(); return f; }
const rint=(R,n)=>Math.floor(R()*n);
const rbetween=(R,a,b)=>a+R()*(b-a);
const pickW=(R,list)=>{ let t=0; for(const [,w] of list) t+=w; let v=R()*t; for(const [k,w] of list){ v-=w; if(v<0) return k; } return list[list.length-1][0]; };
const randSeed=()=>Math.floor(Math.random()*4294967296).toString(36)+Date.now().toString(36);
const mod=(a,n)=>((a%n)+n)%n;
const clamp=(v,a,b)=>v<a?a:v>b?b:v;
const colX=c=>c*U+U/2;
const xCol=x=>clamp(Math.round((x-U/2)/U),0,COLS-1);

// ---------- lanes ----------
// {t:'grass', block:[cols], start?|gate?}
// {t:'road'|'cycle', dir, sp, loop, items:[{o,w,k,c}]}   sp: units per 16 ticks; o: offset in the loop; w: width
// {t:'river', dir, sp, loop, items:[{o,w,k}]}            rafts
// {t:'pads', pads:[cols]}
// {t:'rail', dir, per, off}
// {t:'farm', dir, sp, loop, walk, stop, items}           sheep: they walk, then stop to graze
const isRest=L=>L.t==='grass';
const isWater=L=>L.t==='river'||L.t==='pads';
const hasTraffic=L=>L.t==='road'||L.t==='cycle';
// how far a lane's pattern has moved by lane-time t (never negative)
function shift(L,t){ if(L.t==='farm'){ const P=L.walk+L.stop, n=Math.floor(t/P), r=t-n*P; return Math.floor(L.sp*(n*L.walk+Math.min(r,L.walk))/16); } return Math.floor(L.sp*t/16); }
const itemLeft=(L,it,t)=>it.o+L.dir*shift(L,t);      // one copy; every copy is this plus k × loop
// the item of a lane covering any of [x0,x1] at lane-time t, or -1
function itemAt(L,x0,x1,t){ const s=L.dir*shift(L,t); for(let i=0;i<L.items.length;i++){ const it=L.items[i], u=mod(x1-(it.o+s),L.loop); if(u>0&&u<it.w+(x1-x0)) return i; } return -1; }
// a raft that holds an animal centred at x (a quarter of a cell of kindness at each end), or -1
const raftAt=(L,x,t)=>itemAt(L,x-64,x+64,t);
// the raft copy's left edge nearest to x
function nearLeft(L,it,x,t){ const l=itemLeft(L,it,t), c=x-it.w/2; return l+Math.round((c-l)/L.loop)*L.loop; }
// railway: 0 clear, 1 lights flashing, 2 train passing
const railPhase=(L,t)=>mod(t+L.off,L.per);
function railState(L,t){ const p=railPhase(L,t); return p>=L.per-TRAIN_PASS?2:p>=L.per-TRAIN_PASS-WARN?1:0; }
// the train's front, measured along its direction of travel from the edge it enters by (negative while it's still coming)
const trainFront=(L,t)=>(railPhase(L,t)-(L.per-TRAIN_PASS))*TRAIN_SP;
function trainHits(L,x0,x1,t){ const f=trainFront(L,t); if(railPhase(L,t)<L.per-TRAIN_PASS) return false; const a=L.dir>0?x0:FIELD-x1, b=L.dir>0?x1:FIELD-x0; return b>f-TRAIN_LEN&&a<f; }
// does anything in this lane touch an animal centred at x?
function laneHits(L,x,t){ if(hasTraffic(L)) return itemAt(L,x-BODY,x+BODY,t)>=0; if(L.t==='rail') return trainHits(L,x-BODY,x+BODY,t); return false; }

// ---------- a run ----------
function newRun(cfg){ const W=worldFor(cfg), endless=!!cfg.endless;
  return {cfg,tick:0,tt:0,clock:0,on:0,row:0,x:colX(4),face:'u',hop:null,q:'',raft:-1,rel:0,
    lives:cfg.lives||3,shield:0,clover:0,inv:0,down:0,how:'',rest:{row:0,x:colX(4)},got:[],taken:[],pads:{},max:0,open:!endless&&W.littles.length===0,
    dawn:cfg.dawn?-7*DAWN_ONE:null,phase:'play',ev:[],
    stats:{hops:0,back:0,lost:0,beetles:0,rafts:0,rivers:0,run:0,runMax:0,flash:0,flashRow:-1,near:0}}; }
const snapshot=st=>{ const o=JSON.parse(JSON.stringify(st)); o.ev=[]; return o; };
const laneAt=(st,r)=>worldFor(st.cfg).lane(r);
const padDown=(st,r,c)=>{ const p=st.pads[r+':'+c]; return p!==undefined&&st.tick-p>=PAD_SINK&&st.tick-p<PAD_SINK+PAD_BACK; };
const leftToFind=st=>worldFor(st.cfg).littles.length-st.got.length;
function scoreParts(st){ const s=st.stats; return {rows:st.max*10,littles:st.got.length*200,beetles:s.beetles*50,home:st.phase==='done'?500:0,lives:st.phase==='done'?st.lives*250:0}; }
function scoreOf(st){ const p=scoreParts(st); return Math.round((p.rows+p.littles+p.beetles+p.home+p.lives)*(st.cfg.mult||1)); }

// Where a hop in direction d would land: {row,x}, or a reason it can't ('edge','block','gate','car','dawn')
function hopTarget(st,d){ const W=worldFor(st.cfg), L=W.lane(st.row);
  if(d==='l'||d==='r'){ const s=d==='l'?-1:1;
    if(L.t==='river'){ const x=st.x+s*U; return x<0||x>FIELD?'edge':{row:st.row,x}; }
    const c=xCol(st.x)+s; if(c<0||c>=COLS) return 'edge'; return landAt(st,W,st.row,colX(c)); }
  const r=st.row+(d==='u'?1:-1); if(r<0) return 'edge';
  if(st.dawn!==null&&d==='d'&&r*DAWN_ONE<=st.dawn) return 'dawn';
  return landAt(st,W,r,st.x); }
function landAt(st,W,r,x){ const L=W.lane(r); if(!L) return 'edge';
  if(L.t==='river') return {row:r,x};
  const c=xCol(x), cx=colX(c);
  if(L.gate){ if(!L.gate.includes(c)) return 'block'; if(!st.open) return 'gate'; return {row:r,x:cx}; }
  if(L.t==='grass'&&L.block.includes(c)) return 'block';
  if(st.clover>0&&laneHits(L,cx,st.tt)) return 'car';
  return {row:r,x:cx}; }

function startHop(st,d){ const to=hopTarget(st,d); st.face=d;
  if(typeof to==='string'){ st.ev.push(['bump',to]); return; }
  if(!st.on) st.on=1;
  st.stats.hops++; if(d==='d') st.stats.back++;
  st.hop={t0:st.tick,r0:st.row,x0:st.x,r1:to.row,x1:to.x,d}; st.raft=-1; st.ev.push(['hop',d]); }

function hurt(st,how){ if(st.inv>0&&how!=='splash') return;
  st.hop=null; st.q='';
  if(st.shield){ st.shield=0; st.ev.push(['shield',how]); if(how!=='splash'){ st.inv=SAFE_T; return; } backToRest(st); st.inv=SAFE_T; return; }
  st.down=TUMBLE_T; st.how=how; st.lives--; st.stats.lost++; st.stats.run=0; st.ev.push(['hit',how]); }
function backToRest(st){ st.row=st.rest.row; st.x=st.rest.x; st.raft=-1; st.face='u'; st.hop=null; st.stats.run=0;
  if(st.dawn!==null&&st.dawn>(st.row-3)*DAWN_ONE) st.dawn=(st.row-3)*DAWN_ONE; } // the dawn gives you a moment after a tumble

function collect(st,W){ const r=st.row;
  for(const p of W.littlesAt(r)){ if(st.got.includes(p.i)) continue; let lx=p.x;
    if(p.raft!==undefined){ const L=W.lane(r); lx=nearLeft(L,L.items[p.raft],st.x,st.tick)+p.x; }
    if(Math.abs(st.x-lx)<=160){ st.got.push(p.i); st.ev.push(['little',p.i]); if(!st.cfg.endless&&!st.open&&st.got.length>=W.littles.length){ st.open=true; st.ev.push(['open']); } } }
  if(st.cfg.pickups===false) return;
  for(const p of W.pickupsAt(r)){ if(st.taken.includes(p.i)||Math.abs(st.x-p.x)>150) continue; st.taken.push(p.i);
    if(p.k==='beetle') st.stats.beetles++; else if(p.k==='leaf') st.shield=1; else if(p.k==='clover') st.clover=CLOVER_T; st.ev.push([p.k]); } }

function land(st,W){ const h=st.hop; st.hop=null; const from=W.lane(h.r0), L=W.lane(h.r1); st.row=h.r1; st.x=h.x1;
  if(L.gate){ st.phase='done'; st.max=Math.max(st.max,st.row); st.ev.push(['home']); return; }
  if(L.t==='river'){ const i=raftAt(L,st.x,st.tick); if(i<0){ hurt(st,'splash'); return; }
    const it=L.items[i], l=nearLeft(L,it,st.x,st.tick); st.x=clamp(st.x,l+RAFT_IN,l+it.w-RAFT_IN); st.raft=i; st.rel=st.x-l; if(h.r0!==h.r1) st.stats.rafts++; }
  if(L.t==='pads'){ const c=xCol(st.x); if(!L.pads.includes(c)||padDown(st,st.row,c)){ hurt(st,'splash'); return; } const k=st.row+':'+c, p=st.pads[k]; if(p===undefined||st.tick-p>=PAD_SINK+PAD_BACK) st.pads[k]=st.tick; }
  if(L.t==='rail'&&railState(L,st.tt)===1) st.stats.flashRow=st.row;
  if(from.t==='rail'&&h.r1===h.r0+1&&st.stats.flashRow===h.r0&&railState(from,st.tt)>0) st.stats.flash++;
  if(st.row>st.max){ for(let r=st.max;r<st.row;r++) if(isWater(W.lane(r))) st.stats.rivers++; st.max=st.row;
    if(!isRest(L)){ st.stats.run++; } if(st.cfg.endless&&st.max%LIFE_EVERY===0&&st.lives<MAX_LIVES){ st.lives++; st.ev.push(['life']); } }
  if(isRest(L)){ st.stats.runMax=Math.max(st.stats.runMax,st.stats.run); st.stats.run=0; if(st.rest.row!==st.row) st.ev.push(['rest']); st.rest={row:st.row,x:st.x}; }
  st.ev.push(['land',L.t]); }

function step(st,ins){ st.ev=[]; if(st.phase!=='play') return st; const W=worldFor(st.cfg);
  W.ensure(st.row+40);
  for(const d of ins||[]) if(st.down<=0) st.q=d;                     // one more hop can wait while you're in the air
  if(st.down<=0&&!st.hop&&st.q){ const d=st.q; st.q=''; startHop(st,d); }
  // time
  st.tick++; if(st.on) st.clock++;
  if(st.clover>0){ st.clover--; if(!st.clover) st.ev.push(['cloverEnd']); }
  else if(!st.cfg.quiet||st.hop) st.tt++;                            // Quiet Road: traffic moves only while you hop
  if(st.inv>0) st.inv--;
  if(st.dawn!==null&&st.on){ const slow=st.cfg.dawn, sec=st.cfg.endless?Math.max(1.6,slow-0.4*st.max/200):slow; st.dawn+=Math.round(DAWN_ONE/(sec*60)); const lo=(st.max-14)*DAWN_ONE; if(st.dawn<lo) st.dawn=lo; }
  if(st.down>0){ st.down--; if(!st.down){ if(st.lives<=0){ st.phase='over'; st.ev.push(['over',st.how]); } else { backToRest(st); st.inv=30; st.ev.push(['back']); } } return st; }
  // the animal
  if(st.hop){ const k=st.tick-st.hop.t0; if(k>=HOP) land(st,W);
    else { const second=k>HOP/2, L=W.lane(second?st.hop.r1:st.hop.r0), x=second?st.hop.x1:st.hop.x0; if(!L.gate&&st.inv<=0&&laneHits(L,x,st.tt)&&!(st.clover>0)){ if(second){ st.row=st.hop.r1; st.x=x; } hurt(st,L.t); } } }
  if(st.phase!=='play'||st.down>0) return st;
  if(!st.hop){ const L=W.lane(st.row);
    if(L.t==='river'&&st.raft>=0){ const it=L.items[st.raft], l=nearLeft(L,it,st.x,st.tick); st.x=l+st.rel; if(st.x<0||st.x>FIELD){ st.x=clamp(st.x,0,FIELD); hurt(st,'splash'); return st; } }
    else if(L.t==='pads'){ const c=xCol(st.x); if(padDown(st,st.row,c)){ hurt(st,'splash'); return st; } }
    else if(L.t==='farm'){ const i=itemAt(L,st.x-BODY,st.x+BODY,st.tt); if(i>=0){ const it=L.items[i], l=nearLeft(L,it,st.x,st.tt), want=L.dir>0?l+it.w+BODY:l-BODY, nx=clamp(st.x+clamp(want-st.x,-24,24),U/2,FIELD-U/2); if(nx!==st.x&&(want-st.x)*L.dir>0){ st.x=nx; if(st.tick%30===0) st.ev.push(['nudge']); } } }
    else if(st.inv<=0&&!(st.clover>0)&&laneHits(L,st.x,st.tt)){ hurt(st,L.t); if(st.down>0) return st; }
    collect(st,W); }
  if(st.dawn!==null&&!st.hop&&st.dawn>=(st.row+.5)*DAWN_ONE){ st.phase='over'; st.how='dawn'; st.ev.push(['over','dawn']); }
  return st; }

const fmtTime=s=>{ s=Math.max(0,Math.floor(s)); const m=Math.floor(s/60); return m>=60?`${Math.floor(m/60)}:${String(m%60).padStart(2,'0')}:${String(s%60).padStart(2,'0')}`:`${m}:${String(s%60).padStart(2,'0')}`; };
const fmtNum=n=>String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g,',');
