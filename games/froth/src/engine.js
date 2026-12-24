// ===================== Froth engine =====================
// Pure rules: board, flight, landing, pops, drops, specials, ceiling, goals and scoring. No DOM, no timers.
// shoot(state, aim, swap) changes the state and returns everything the screen needs to animate it.
// The guide line and the shot both call flight(), so they can never disagree. Paths use only + − × ÷ and square root,
// and directions come from a table built the same way, so a shot lands in the same slot on every device.

// ---------- seeded RNG (as in Sweep): cyrb128 → sfc32 ----------
function cyrb128(str){ let h1=1779033703,h2=3144134277,h3=1013904242,h4=2773480762;
  for(let i=0,k;i<str.length;i++){ k=str.charCodeAt(i); h1=h2^Math.imul(h1^k,597399067); h2=h3^Math.imul(h2^k,2869860233); h3=h4^Math.imul(h3^k,951274213); h4=h1^Math.imul(h4^k,2716044179); }
  h1=Math.imul(h3^(h1>>>18),597399067); h2=Math.imul(h4^(h2>>>22),2869860233); h3=Math.imul(h1^(h3>>>17),951274213); h4=Math.imul(h2^(h4>>>19),2716044179);
  return [(h1^h2^h3^h4)>>>0,(h2^h1)>>>0,(h3^h1)>>>0,(h4^h1)>>>0]; }
function sfc32(a,b,c,d){ return function(){ a>>>=0;b>>>=0;c>>>=0;d>>>=0; let t=(a+b)|0; a=b^(b>>>9); b=(c+(c<<3))|0; c=(c<<21)|(c>>>11); d=(d+1)|0; t=(t+d)|0; c=(c+t)|0; return (t>>>0)/4294967296; }; }
const rngFor=str=>{ const s=cyrb128(String(str)); return sfc32(s[0],s[1],s[2],s[3]); };
// a number in [0,1) that depends only on (seed, a, b)
function hash01(si,a,b){ let h=(si^Math.imul(a+1,0x9E3779B1)^Math.imul(b+1,0x85EBCA6B))|0; h=Math.imul(h^(h>>>16),0x21F0AAAD); h=Math.imul(h^(h>>>15),0x735A2D97); return ((h^(h>>>15))>>>0)/4294967296; }

// ---------- cells ----------
// A cell is one integer: kind | flavour<<4 | second flavour<<8 | syrup coat<<12. Flavours are 1–7.
const BUB=1, ICE=2, FIZZ=3, CREAM=4, CAP=5, SWIRL=6, SYRUP=7, FRUIT=8, CORK=9, COAT=4096;
const NFL=7, ALLF=254;                                     // bits 1–7
const bub=f=>BUB|f<<4, swirl=(a,b)=>SWIRL|a<<4|b<<8, cap=f=>CAP|f<<4;
const kindOf=c=>c&15, flavOf=c=>c>>4&15, flav2Of=c=>c>>8&15, coated=c=>!!(c&COAT);
// the flavours a cell matches, as bits
function maskOf(c){ const k=c&15; return k===BUB?1<<(c>>4&15):k===CREAM?ALLF:k===SWIRL?1<<(c>>4&15)|1<<(c>>8&15):0; }

// ---------- geometry ----------
// One unit is a bubble's radius. Rows alternate W and W−1 bubbles; `off` says which kind row 0 is. Row 0 hangs from the
// ceiling. `ceil` is how many rows the ceiling has come down (negative on tall boards: rows still hidden above the glass).
const RH=Math.sqrt(3), LINE=12, SHOOT_Y=25, HIT=1.82, HIT2=HIT*HIT, AIMS=1601, MID=800;
const rowLen=(st,r)=>st.W-((r+st.off)&1);
const slotX=(st,i)=>{ const r=(i/st.W)|0; return 1+((r+st.off)&1)+2*(i%st.W); };
const slotY=(st,i)=>1+((i/st.W)|0)*RH;                     // from the ceiling
const viewY=(st,i)=>slotY(st,i)+st.ceil*RH;                // on the screen
const validSlot=(st,i)=>i>=0&&i%st.W<rowLen(st,(i/st.W)|0);
// the up to six neighbours of a slot, written into NB; returns how many
const NB=[0,0,0,0,0,0];
function around(st,i){ const W=st.W, r=(i/W)|0, c=i%W, odd=(r+st.off)&1, len=W-odd; let n=0;
  if(c>0) NB[n++]=i-1; if(c<len-1) NB[n++]=i+1;
  const a=odd?c:c-1, b=a+1, other=W-1+odd; // columns in the rows above and below
  if(r>0){ if(a>=0) NB[n++]=i-c-W+a; if(b<other) NB[n++]=i-c-W+b; }
  if(a>=0) NB[n++]=i-c+W+a; if(b<other) NB[n++]=i-c+W+b;
  return n; }
const nbList=(st,i)=>{ const n=around(st,i); return NB.slice(0,n); };
// directions for aim 0–1600 (10° to 170°, 0.1° each). Aim 0 points right, 1600 left, 800 straight up.
const DIRX=new Float64Array(AIMS), DIRY=new Float64Array(AIMS);
(function(){ const PI=3.141592653589793; // Taylor series around straight up, with plain arithmetic only
  for(let a=0;a<=MID;a++){ const t=(MID-a)/1800*PI, t2=t*t; let s=0, c=0, term=1; for(let k=0;k<13;k++){ c+=term; const u=term*t/(2*k+1); s+=u; term=-u*t/(2*k+2); }
    const len=Math.sqrt(s*s+c*c); DIRX[a]=s/len; DIRY[a]=-c/len; DIRX[AIMS-1-a]=-s/len; DIRY[AIMS-1-a]=-c/len; } })();
// the bubbles a shot could touch (a bubble with all its neighbours filled can't be reached)
function targets(st){ const xs=[], ys=[], g=st.g; for(let i=0;i<g.length;i++) if(g[i]){ const n=around(st,i); let open=false; for(let k=0;k<n;k++) if(!g[NB[k]]){ open=true; break; } if(open){ xs.push(slotX(st,i)); ys.push(slotY(st,i)); } } return {xs,ys,n:xs.length}; }
// Fly one bubble. Returns {slot, bounces, pts} with pts as [x, y] pairs measured from the ceiling, or slot −1.
function flight(st,aim,tg,keep){ tg=tg||targets(st); const {xs,ys,n}=tg, XR=2*st.W-1; let x=st.W, y=SHOOT_Y-st.ceil*RH, dx=DIRX[aim], dy=DIRY[aim], bounces=0; const pts=keep?[[x,y]]:null;
  for(let s=0;s<60;s++){ const tw=dx>0?(XR-x)/dx:dx<0?(1-x)/dx:1e9, tc=(1-y)/dy; let t=tw<tc?tw:tc, hit=false;
    for(let k=0;k<n;k++){ const ox=xs[k]-x, oy=ys[k]-y, b=ox*dx+oy*dy; if(b<=0) continue; const d2=ox*ox+oy*oy-b*b; if(d2>=HIT2) continue; let th=b-Math.sqrt(HIT2-d2); if(th<0) th=0; if(th<t){ t=th; hit=true; } }
    x+=dx*t; y+=dy*t;
    if(hit||tc<=tw){ const slot=landing(st,x,y); if(keep) pts.push([x,y]); return {slot,bounces,pts,x,y}; }
    x=dx>0?XR:1; dx=-dx; bounces++; if(keep) pts.push([x,y]); }
  return {slot:-1,bounces,pts,x,y}; }
// the nearest free slot that touches a bubble or the ceiling
function landing(st,x,y){ const W=st.W, r0=Math.round((y-1)/RH); let best=-1, bd=1e9;
  for(let r=Math.max(0,r0-2);r<=r0+2;r++){ const odd=(r+st.off)&1, c0=Math.round((x-1-odd)/2); for(let c=c0-2;c<=c0+2;c++){ if(c<0||c>=W-odd) continue; const i=r*W+c; if(st.g[i]) continue;
      if(r>0){ const n=around(st,i); let held=false; for(let k=0;k<n;k++) if(st.g[NB[k]]){ held=true; break; } if(!held) continue; }
      const ex=1+odd+2*c-x, ey=1+r*RH-y, d=ex*ex+ey*ey; if(d<bd-1e-9){ bd=d; best=i; } } }
  return best; }

// ---------- a new game ----------
// cfg: {W, seed, g (cells), off, flavs, goals:['clear'|'rescue'|'uncork'], limit, lights, tall, queue, swap, cream, mul, endless:{diff,…}}
function newGame(cfg){ const seed=String(cfg.seed), st={v:1,W:cfg.W||10,off:cfg.off||0,ceil:0,g:(cfg.g||[]).slice(),seed,si:cyrb128('FR|'+seed)[0],flavs:cfg.flavs.slice(),
    cur:0,next:0,dealt:0,run:[0,0],queue:cfg.queue||null,noSwap:cfg.swap===false,cream:cfg.cream||0,shots:0,limit:cfg.limit||0,lights:cfg.lights||0,lit:0,streak:0,score:0,mul:cfg.mul||1,
    goals:(cfg.goals||[]).map(t=>({t,n:0})),endless:cfg.endless||null,rows:0,over:false,won:false,ended:'',
    stats:{popped:0,dropped:0,bestDrop:0,bestStreak:0,bank:0,bank2:0,needle:0,ice:0,fizz:0,clean:0}};
  if(st.endless) for(let k=0;k<6;k++) pushRow(st);
  const c=counts(st); for(const g of st.goals) g.n=g.t==='clear'?c.left:g.t==='rescue'?c.fruit:c.cork;
  if(cfg.tall) scrollDown(st,true);
  st.cur=deal(st); st.next=deal(st); return st; }
const cloneSt=st=>Object.assign({},st,{g:st.g.slice(),run:st.run.slice(),stats:Object.assign({},st.stats)});
function counts(st){ let left=0, fruit=0, cork=0, any=0, low=-1; for(let i=0;i<st.g.length;i++){ const c=st.g[i]; if(!c) continue; any++; low=i; const k=c&15; if(k===BUB||k===CAP||k===SWIRL) left++; else if(k===FRUIT) fruit++; else if(k===CORK) cork++; }
  return {left,fruit,cork,any,low:low<0?-1:(low/st.W)|0}; }
function goalLeft(st,g,c){ c=c||counts(st); return g.t==='clear'?c.left:g.t==='rescue'?c.fruit:c.cork; }
const shotsLeft=st=>st.limit?Math.max(0,st.limit-st.shots):0;
// ---------- which bubble comes next ----------
function flavoursOn(st){ let m=0; for(const c of st.g){ const k=c&15; if(k===BUB||k===CAP) m|=1<<(c>>4&15); else if(k===SWIRL) m|=1<<(c>>4&15)|1<<(c>>8&15); } const o=[]; for(let f=1;f<=NFL;f++) if(m&1<<f) o.push(f); return o.length?o:st.flavs.slice(); }
function deal(st){ const n=st.dealt++; if(st.queue) return st.queue[n]||0;
  if(st.cream&&n>2&&hash01(st.si,n,11)<st.cream) return CREAM;
  const on=flavoursOn(st); let f=on[Math.floor(hash01(st.si,n,1)*on.length)];
  if(f===st.run[0]&&st.run[1]>=3&&on.length>1){ const o=on.filter(x=>x!==f); f=o[Math.floor(hash01(st.si,n,2)*o.length)]; }
  if(f===st.run[0]) st.run[1]++; else st.run=[f,1]; return bub(f); }
// a waiting bubble whose flavour has left the board changes to one that's still there
function freshen(st){ if(st.queue) return false; const on=flavoursOn(st); let ch=false;
  for(const k of ['cur','next']){ const c=st[k]; if((c&15)===BUB&&!on.includes(c>>4&15)){ st[k]=bub(on[Math.floor(hash01(st.si,st.dealt,k==='cur'?5:6)*on.length)]); ch=true; } }
  return ch; }
function swapBubbles(st){ if(st.noSwap||st.over||!st.next) return false; const c=st.cur; st.cur=st.next; st.next=c; return true; }

// ---------- a shot ----------
function shoot(st,aim,swap){ if(st.over) return null; if(swap&&!swapBubbles(st)) return null; const f=flight(st,aim,null,true); if(f.slot<0) return null;
  const r=land(st,f.slot,f.bounces); r.path=f; return r; }
const dropScore=n=>20*Math.min(5,n)+40*Math.min(5,Math.max(0,n-5))+80*Math.max(0,n-10);
// Put the current bubble in a slot and work everything out. `off`, `ceil0` in the result place the old cells on screen.
function land(st,slot,bounces){ const g=st.g, W=st.W, cell=st.cur, s=st.stats, r={slot,cell,bounces,pops:[],opens:[],uncoat:[],drops:[],coats:[],score:0,off:st.off,ceil0:st.ceil,moved:0,fizz:0,corks:0,fruit:0,ice:0,label:''};
  let filled=0; { const n=around(st,slot); for(let k=0;k<n;k++) if(g[NB[k]]) filled++; } if(filled>=5) s.needle++;
  while(g.length<=slot) g.push(0);
  g[slot]=cell; st.shots++;
  // matches: flood once for each flavour the bubble counts as
  const hitAt=new Map(), m0=maskOf(cell);
  for(let f=1;f<=NFL;f++){ if(!(m0&1<<f)) continue; const seen=new Map([[slot,0]]), q=[slot]; for(let h=0;h<q.length;h++){ const i=q[h], d=seen.get(i), n=around(st,i); for(let k=0;k<n;k++){ const j=NB[k]; if(g[j]&&!seen.has(j)&&maskOf(g[j])&1<<f){ seen.set(j,d+1); q.push(j); } } }
    if(q.length>=3) for(const [i,d] of seen) if(!hitAt.has(i)||hitAt.get(i)>d) hitAt.set(i,d); }
  if(hitAt.size) popAll(st,hitAt,r);
  if(r.pops.length) dropLoose(st,r);
  // scoring
  const np=r.pops.length, nd=r.drops.length;
  if(hitAt.size){ st.streak++; let v=10*np+dropScore(nd); if(bounces) v*=1.25; v*=Math.min(2,1+.1*(st.streak-1)); r.score=Math.round(v*st.mul); st.score+=r.score; if(bounces>=1) s.bank++; if(bounces>=2) s.bank2++; }
  else st.streak=0;
  s.popped+=np; s.dropped+=nd; s.bestDrop=Math.max(s.bestDrop,nd); s.bestStreak=Math.max(s.bestStreak,st.streak); s.ice=Math.max(s.ice,r.ice); s.fizz=Math.max(s.fizz,r.fizz);
  // syrup coats a neighbour after every 4 shots
  if(st.shots%4===0) for(let i=0;i<g.length;i++) if((g[i]&15)===SYRUP){ const o=nbList(st,i).filter(j=>{ const k=g[j]&15; return (k===BUB||k===SWIRL)&&!coated(g[j]); }); if(o.length){ const j=o[Math.floor(hash01(st.si,st.shots,i+40)*o.length)]; g[j]|=COAT; r.coats.push(j); } }
  // the ceiling
  if(st.lights&&!hitAt.size){ st.lit++; if(st.lit>=lightsNow(st)){ st.lit=0; r.sank=true; if(st.endless) pushRow(st); else st.ceil++; r.moved++; } }
  if(st.endless){ let c=counts(st); if(!c.any){ s.clean++; r.clean=true; const v=Math.round(1000*st.mul); st.score+=v; r.score+=v; } while(c.low<4){ pushRow(st); r.moved++; c=counts(st); } }
  else if(st.ceil<0) r.moved+=scrollDown(st);
  // the next bubble
  st.cur=st.next; st.next=deal(st); r.fresh=freshen(st);
  // the end
  const c=counts(st);
  if(st.goals.length&&st.goals.every(x=>goalLeft(st,x,c)===0)){ st.over=true; st.won=true; st.ended='won'; }
  else if(c.low+st.ceil>=LINE){ st.over=true; st.ended='over'; }
  else if((st.limit&&st.shots>=st.limit)||!st.cur){ st.over=true; st.ended='shots'; }
  return r; }
// Pop a set of matched cells (Map slot → distance). A pop opens caps, sets off Fizz, washes away syrup and frees corks beside it.
function popAll(st,hitAt,r){ const g=st.g, gone=new Map(), q=[], opened=new Set(), stripped=new Set();
  const pop=(i,d)=>{ if(gone.has(i)||!g[i]) return; if(coated(g[i])){ if(!stripped.has(i)){ stripped.add(i); r.uncoat.push({i,d}); } return; } gone.set(i,g[i]); q.push([i,d]); r.pops.push({i,c:g[i],d}); const k=g[i]&15; if(k===FIZZ) r.fizz++; else if(k===CORK) r.corks++; else if(k===ICE) r.ice++; };
  for(const [i,d] of [...hitAt].sort((a,b)=>a[1]-b[1]||a[0]-b[0])) pop(i,d);
  for(let h=0;h<q.length;h++){ const [i,d]=q[h], me=gone.get(i)&15; if(me===CORK) continue; const nb=nbList(st,i);
    for(const j of nb){ if(gone.has(j)||!g[j]) continue; const k=g[j]&15;
      if(me===FIZZ){ if(k!==FRUIT) pop(j,d+1); }
      else if(k===FIZZ||k===SYRUP||k===CORK) pop(j,d+1);
      else if(k===CAP&&!opened.has(j)){ opened.add(j); r.opens.push({i:j,d:d+1}); } } }
  for(const i of gone.keys()) g[i]=0; for(const i of stripped) g[i]&=~COAT; for(const i of opened) if(g[i]) g[i]=bub(flavOf(g[i])); }
// everything no longer connected to the ceiling falls
function dropLoose(st,r){ const g=st.g, held=new Uint8Array(g.length), q=[]; for(let c=0;c<rowLen(st,0);c++) if(g[c]){ held[c]=1; q.push(c); }
  for(let h=0;h<q.length;h++){ const n=around(st,q[h]); for(let k=0;k<n;k++){ const j=NB[k]; if(g[j]&&!held[j]){ held[j]=1; q.push(j); } } }
  for(let i=0;i<g.length;i++) if(g[i]&&!held[i]){ const k=g[i]&15; if(k===FRUIT) r.fruit++; else if(k===ICE) r.ice++; r.drops.push({i,c:g[i]}); g[i]=0; } }
// tall boards: rows come down into view while there's room above the line
const TALL_ROW=8;
function scrollDown(st,start){ let n=0; const low=counts(st).low; if(start) st.ceil=Math.min(0,TALL_ROW-low); else while(st.ceil<0&&low+st.ceil<TALL_ROW-1){ st.ceil++; n++; } return n; }

// ---------- Classic: rows from the seed ----------
const DIFFS={easy:{fl:4,lights:7},normal:{fl:5,lights:5},hard:{fl:6,lights:4}};
const roundOf=st=>1+Math.floor(Math.max(0,st.rows-6)/10);   // the first six rows are the starting board
function lightsNow(st){ if(!st.endless) return st.lights; const e=st.endless; return Math.max(2,st.lights-Math.floor((roundOf(st)-1)/2)-(e.fast?2:0)); }
// each new row follows the one below it, so flavours come in clusters
const ROUND_SPECIALS=[[2,FIZZ,.035],[3,ICE,.05],[4,CAP,.05],[5,CREAM,.025],[6,SWIRL,.05],[8,SYRUP,.015]];
function pushRow(st){ const W=st.W, e=st.endless, n=st.rows++, rd=roundOf(st), nf=Math.min(NFL,DIFFS[e.diff].fl+(e.diff==='hard'&&rd>=3?1:0)), fl=st.flavs.slice(0,nf);
  st.off^=1; const len=W-st.off, odd=st.off, row=new Array(W).fill(0), prev=e.prev||[];
  for(let c=0;c<len;c++){ const u=hash01(st.si,n*32+c,21), v=hash01(st.si,n*32+c,22), below=prev[odd?c+(hash01(st.si,n*32+c,24)<.5?0:1):c-(hash01(st.si,n*32+c,24)<.5?0:1)]; let f=0;
    if(u<.34&&c>0) f=flavOf(row[c-1]); else if(u<.62&&below) f=below; if(!f||!fl.includes(f)) f=fl[Math.floor(v*fl.length)]; row[c]=bub(f); }
  e.prev=row.map(flavOf);
  if(e.spec&&n>=6) for(let c=0;c<len;c++){ let w=hash01(st.si,n*32+c,23); for(const [from,k,p] of ROUND_SPECIALS){ if(rd<from) break; if(w<p){ const f=flavOf(row[c]); row[c]=k===CAP?cap(f):k===SWIRL?swirl(f,fl[(fl.indexOf(f)+1+Math.floor(hash01(st.si,n*32+c,25)*(fl.length-1)))%fl.length]):k; break; } w-=p; } }
  st.g=row.concat(st.g); }

// ---------- level boards ----------
// A recipe and a seed make a board: a shape, clusters of flavours, then fruit, corks and special bubbles.
// recipe: {W, fl, rows, shape, blob (cells per cluster), mirror, ice, fizz, cream, cap, swirl, syrup, fruit, cork, goals, lights, deal, swap, tall}
const SHAPES={ // u from −1 to 1 across, v from 0 (ceiling) to 1
  heart:(u,v)=>{ const a=Math.abs(u); return v<.42?a<.98&&!(a<.2&&v<.2):a<1.62*(1-v)+.06; },
  hourglass:(u,v)=>Math.abs(u)<.28+1.5*Math.abs(v-.5),
  cheese:(u,v)=>{ for(const [x,y,r] of [[-.55,.3,.2],[.2,.16,.17],[.62,.5,.21],[-.12,.58,.2],[-.68,.78,.17],[.28,.88,.16]]) if((u-x)*(u-x)+(v-y)*(v-y)*.9<r*r) return false; return true; },
  diamond:(u,v)=>Math.abs(u)<1.12-1.05*Math.abs(v-.42)/.58*.95,
  ring:(u,v)=>{ const y=(v-.5)*2, d=u*u+y*y; return d<1.12&&d>.2; },
  cross:(u,v)=>Math.abs(u)<.36||Math.abs(v-.45)<.2,
  islands:(u,v)=>Math.abs(Math.abs(u)-.58)<.4*(1.05-v*.45),
  glass:(u,v)=>v<.62?Math.abs(u)<1-.55*v:v<.86?Math.abs(u)<.16:Math.abs(u)<.6,
  crown:(u,v)=>v<.5||(Math.abs(u)>.78)||Math.abs(u)<.2||(v<.75&&Math.abs(Math.abs(u)-.5)<.5*(.9-v)) };
const SHAPE_NAMES={heart:'Heart',hourglass:'Hourglass',cheese:'Swiss Cheese',diamond:'Diamond',ring:'Ring',cross:'Cross',islands:'Twin Islands',glass:'Sundae Glass',crown:'Crown'};
function buildBoard(R,seed){ const W=R.W||10, r=rngFor('FRL|'+seed), rows=R.rows, off=0, st={W,off,g:new Array(rows*W).fill(0),ceil:0}, g=st.g, cells=[];
  const all=[1,2,3,4,5,6,7]; if(R.pick!==false) for(let i=6;i>0;i--){ const j=Math.floor(r()*(i+1)); [all[i],all[j]]=[all[j],all[i]]; } const flavs=(R.flavs||all.slice(0,R.fl)).slice().sort((a,b)=>a-b);
  const inShape=R.shape?SHAPES[R.shape]:()=>true;
  for(let i=0;i<g.length;i++){ if(!validSlot(st,i)) continue; const u=(slotX(st,i)-W)/(W-1), v=((i/W)|0)/Math.max(1,rows-1); if(inShape(u,v)) cells.push(i); }
  const mark=new Set(cells);
  // every part of a shape hangs from the ceiling: loose parts get a string of bubbles up to it
  for(let again=true;again;){ again=false; const held=new Set(), q=[...mark].filter(i=>i<W); q.forEach(i=>held.add(i)); for(let h=0;h<q.length;h++) for(const j of nbList(st,q[h])) if(mark.has(j)&&!held.has(j)){ held.add(j); q.push(j); }
    const loose=[...mark].filter(i=>!held.has(i)).sort((a,b)=>a-b)[0]; if(loose!=null){ const up=nbList(st,loose).filter(j=>j<loose-1); mark.add(up[up.length>1&&slotX(st,loose)<W?1:0]); again=true; } }
  const list=[...mark].sort((a,b)=>a-b);
  // clusters: scattered centres, each with a flavour; a cell takes the nearest centre's
  const nC=Math.max(flavs.length,Math.round(list.length/(R.blob||4))), cen=[], mx=x=>R.mirror?Math.min(x,2*W-x):x;
  for(let k=0;k<nC;k++){ const i=list[Math.floor(r()*list.length)]; cen.push([mx(slotX(st,i))+r()-.5,slotY(st,i)+r()-.5,flavs[k<flavs.length?k:Math.floor(r()*flavs.length)]]); }
  for(const i of list){ const x=mx(slotX(st,i)), y=slotY(st,i); let b=1e9, f=0; for(const c of cen){ const d=(x-c[0])*(x-c[0])+(y-c[1])*(y-c[1]); if(d<b){ b=d; f=c[2]; } } g[i]=bub(f); }
  const used=new Set(), low=rows-1, rowOf=i=>(i/W)|0;
  const place=(n,ok,make,gap)=>{ for(let t=0,p=0;p<n&&t<400;t++){ const i=list[Math.floor(r()*list.length)]; if(used.has(i)||!ok(i)) continue; if(gap&&t<300&&[...used].some(j=>{ const dx=slotX(st,i)-slotX(st,j), dy=slotY(st,i)-slotY(st,j); return dx*dx+dy*dy<gap*gap; })) continue; used.add(i); g[i]=make(g[i],i); p++; } };
  if(R.cork){ const len=rowLen(st,0); for(let k=0;k<R.cork;k++){ let c=Math.round((k+.5)*len/R.cork-.5); while(!g[c]&&c<len-1) c++; if(g[c]){ g[c]=CORK; used.add(c); } } }
  const f0=R.fruitRows||[Math.min(2,low),Math.max(2,low-1)];
  place(R.fruit||0,i=>rowOf(i)>=f0[0]&&rowOf(i)<=f0[1]&&nbList(st,i).filter(j=>g[j]).length>=3,()=>FRUIT,3.4);
  place(R.fizz||0,i=>rowOf(i)>0&&nbList(st,i).filter(j=>g[j]).length>=4,()=>FIZZ,3.4);
  place(R.ice||0,i=>rowOf(i)>0,()=>ICE,2.4); place(R.syrup||0,i=>rowOf(i)>0&&nbList(st,i).filter(j=>g[j]).length>=5,()=>SYRUP,3.4);
  place(R.cream||0,()=>true,()=>CREAM,3); place(R.cap||0,()=>true,c=>cap(flavOf(c)),0); place(R.swirl||0,()=>true,c=>{ const f=flavOf(c), o=flavs.filter(x=>x!==f); return swirl(f,o[Math.floor(r()*o.length)]); },0);
  return {W,off,g,flavs}; }
// Trick shots: a small hanging structure of pairs and ice, and a fixed row of bubbles to clear it with. Most random
// boards are no puzzle at all; tools/ keeps only seeds with one or two solutions, all of which need a bounce.
function buildTrick(R,seed){ const W=R.W||10, r=rngFor('FRT|'+seed), n=R.trick, st={W,off:0,g:new Array(8*W).fill(0),ceil:0}, g=st.g, pick=a=>a[Math.floor(r()*a.length)];
  const fl=[1,2,3,4,5,6,7]; for(let i=6;i>0;i--){ const j=Math.floor(r()*(i+1)); [fl[i],fl[j]]=[fl[j],fl[i]]; }
  // grow the structure down from the ceiling
  const cells=[], size=n*4+4+Math.floor(r()*6); for(let k=0;k<2+Math.floor(r()*3);k++){ const c=Math.floor(r()*W); if(!g[c]){ g[c]=ICE; cells.push(c); } }
  for(let t=0;cells.length<size&&t<500;t++){ const i=pick(cells), o=nbList(st,i).filter(j=>j<6*W&&!g[j]); if(!o.length) continue; const j=pick(o); if(j<W&&r()<.6) continue; g[j]=ICE; cells.push(j); }
  // a pair for each bubble you get, then a few loose bubbles that have to fall with something else
  const queue=[]; for(let k=0;k<n;k++){ for(let t=0;t<60;t++){ const i=pick(cells); if(g[i]!==ICE) continue; const o=nbList(st,i).filter(j=>g[j]===ICE); if(!o.length) continue; const f=fl[k]; g[i]=bub(f); g[pick(o)]=bub(f); queue.push(bub(f)); break; } }
  for(let k=0;k<n+1;k++){ const i=pick(cells); if(g[i]===ICE) g[i]=bub(fl[k%n]); }
  for(let i=queue.length-1;i>0;i--){ const j=Math.floor(r()*(i+1)); [queue[i],queue[j]]=[queue[j],queue[i]]; }
  return {W,off:0,g,flavs:fl.slice(0,n).sort((a,b)=>a-b),queue}; }
// the whole level from its recipe
function levelCfg(R,seed,limit){ const b=R.trick?buildTrick(R,seed):buildBoard(R,seed);
  return {W:b.W,off:b.off,g:b.g,flavs:b.flavs,seed,goals:R.goals,limit:limit||0,lights:R.lights||0,tall:!!R.tall,queue:b.queue||null,swap:R.swap!==false&&!R.trick,cream:R.deal||0}; }
// Classic
const MODS={guide:{full:1,one:1.1,short:1.25},swap:{on:1,off:1.15},spec:{on:1,off:1},board:{std:1,narrow:1.2},ceil:{normal:1,fast:1.25}};
function classicMul(s){ let m=1; for(const k in MODS) m*=MODS[k][s[k]]||1; return Math.round(m*1000)/1000; }
function classicCfg(s,seed){ const r=rngFor('FRC|'+seed), fl=[1,2,3,4,5,6,7]; for(let i=6;i>0;i--){ const j=Math.floor(r()*(i+1)); [fl[i],fl[j]]=[fl[j],fl[i]]; }
  return {W:s.board==='narrow'?8:10,seed,flavs:fl,goals:[],lights:s.relaxed==='on'?0:DIFFS[s.diff].lights,swap:s.swap!=='off',mul:classicMul(s),cream:0,
    endless:{diff:s.diff,spec:s.spec!=='off',fast:s.ceil==='fast',prev:null}}; }
// a short fingerprint of the game, for tests (same seed + same shots → same fingerprint)
function fingerprint(st){ let h=2166136261; const add=v=>{ for(let k=0;k<3;k++){ h^=v>>8*k&255; h=Math.imul(h,16777619); } }; for(let i=0;i<st.g.length;i++) if(st.g[i]){ add(i); add(st.g[i]); } add(st.off); add(st.ceil+99); add(st.cur); add(st.next); add(st.shots); add(st.score); add(st.lit); return (h>>>0).toString(36); }
