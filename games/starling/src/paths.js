// ===================== Starling paths and formations =====================
// Entry and Gauntlet paths are chains of cubic Bézier segments in field fractions (x of the width, y of the height),
// drawn for the left side; every path also exists mirrored (x -> 1-x). They're baked once into polylines with their
// arc length, so an enemy's place on a path is just a distance. Entry paths end above the flight zone, then the enemy
// flies home to its slot. Gauntlet paths fly through and leave the field.
const PATHS={
 loop:  [[[0.40,-0.04],[0.40,0.12],[0.18,0.22],[0.16,0.36]],[[0.16,0.36],[0.14,0.50],[0.34,0.56],[0.40,0.44]],[[0.40,0.44],[0.45,0.34],[0.32,0.24],[0.26,0.30]]],
 side:  [[[-0.04,0.54],[0.20,0.55],[0.40,0.50],[0.46,0.38]],[[0.46,0.38],[0.52,0.26],[0.36,0.16],[0.28,0.24]],[[0.28,0.24],[0.22,0.30],[0.30,0.40],[0.38,0.34]]],
 hook:  [[[0.08,-0.04],[0.10,0.20],[0.14,0.44],[0.30,0.48]],[[0.30,0.48],[0.46,0.52],[0.58,0.36],[0.50,0.26]]],
 arc:   [[[-0.04,0.18],[0.25,0.10],[0.60,0.30],[0.62,0.46]],[[0.62,0.46],[0.63,0.56],[0.45,0.58],[0.40,0.46]],[[0.40,0.46],[0.36,0.38],[0.42,0.30],[0.48,0.28]]],
 spiral:[[[0.30,-0.04],[0.30,0.20],[0.32,0.36],[0.44,0.40]],[[0.44,0.40],[0.56,0.44],[0.58,0.28],[0.46,0.26]],[[0.46,0.26],[0.36,0.24],[0.34,0.36],[0.42,0.34]]],
 zig:   [[[0.22,-0.04],[0.40,0.10],[0.62,0.16],[0.58,0.26]],[[0.58,0.26],[0.54,0.36],[0.20,0.32],[0.22,0.44]],[[0.22,0.44],[0.24,0.54],[0.48,0.48],[0.44,0.36]]],
 // Gauntlet fly-throughs
 gsweep:[[[-0.05,0.15],[0.30,0.05],[0.60,0.55],[0.50,0.55]],[[0.50,0.55],[0.40,0.55],[0.60,0.20],[1.06,0.25]]],
 gloop: [[[0.35,-0.05],[0.35,0.35],[0.05,0.50],[0.15,0.30]],[[0.15,0.30],[0.25,0.10],[0.70,0.30],[0.75,0.48]],[[0.75,0.48],[0.80,0.62],[1.00,0.56],[1.06,0.45]]],
 gwave: [[[-0.05,0.35],[0.20,0.10],[0.30,0.58],[0.50,0.35]],[[0.50,0.35],[0.70,0.10],[0.80,0.58],[1.06,0.35]]],
 gdrop: [[[0.10,-0.05],[0.10,0.40],[0.40,0.58],[0.50,0.45]],[[0.50,0.45],[0.60,0.30],[0.40,0.05],[0.60,-0.07]]],
 gcross:[[[-0.05,0.05],[0.40,0.10],[0.60,0.52],[1.06,0.52]]]};
const ENTRY_PATHS=['loop','side','hook','arc','spiral','zig'], GAUNT_PATHS=['gsweep','gloop','gwave','gdrop','gcross'];
// cubic Bézier: plain arithmetic, so every engine gives the same numbers
const bez=(a,b,c,d,t)=>{ const u=1-t; return u*u*u*a+3*u*u*t*b+3*u*t*t*c+t*t*t*d; };
const BAKE_N=24;
function bakePath(segs,mirror){ const pts=[], cum=[0];
  for(let s=0;s<segs.length;s++){ const [p0,p1,p2,p3]=segs[s];
    for(let i=s?1:0;i<=BAKE_N;i++){ const t=i/BAKE_N; let x=bez(p0[0],p1[0],p2[0],p3[0],t), y=bez(p0[1],p1[1],p2[1],p3[1],t); if(mirror) x=1-x; pts.push([Math.round(x*FW*100)/100,Math.round(y*FH*100)/100]); } }
  for(let i=1;i<pts.length;i++){ const dx=pts[i][0]-pts[i-1][0], dy=pts[i][1]-pts[i-1][1]; cum.push(cum[i-1]+Math.sqrt(dx*dx+dy*dy)); }
  return {pts,cum,len:cum[cum.length-1]}; }
const BAKED={}; for(const k in PATHS){ BAKED[k]=bakePath(PATHS[k],false); BAKED[k+'~']=bakePath(PATHS[k],true); }
// position at distance s along a baked path; i is a hint (the last segment index) so walking forward is cheap
function pathAt(name,s,hint){ const P=BAKED[name], c=P.cum; let i=Math.max(0,Math.min(c.length-2,hint||0));
  while(i<c.length-2&&c[i+1]<s) i++; while(i>0&&c[i]>s) i--;
  const seg=c[i+1]-c[i]||1, f=Math.max(0,Math.min(1,(s-c[i])/seg)), a=P.pts[i], b=P.pts[i+1];
  return {x:a[0]+(b[0]-a[0])*f,y:a[1]+(b[1]-a[1])*f,i,dx:b[0]-a[0],dy:b[1]-a[1]}; }

// ---------- the formation: a grid of slots across the upper field ----------
// rows: 0 leaders (Nautilus), 1-2 the middle types, 3-4 the swarmers. Columns 0-9.
const FORM_TOP=120, SLOT_DX=66, SLOT_DY=52;
const FORM_ROWS=[[3,4,5,6],[1,2,3,4,5,6,7,8],[1,2,3,4,5,6,7,8],[0,1,2,3,4,5,6,7,8,9],[0,1,2,3,4,5,6,7,8,9]];
// the middle k columns of a row (symmetric where it can be)
function midCols(cols,k){ k=Math.max(0,Math.min(cols.length,k)); const s=Math.floor((cols.length-k)/2); return cols.slice(s,s+k); }
// slots for a formation of n: leaders, then the middle rows, then the swarm rows, filled from the centre out
function formationSlots(n,leaders){ const out=[], L=Math.max(0,Math.min(4,leaders)); let left=n-L;
  for(const c of midCols(FORM_ROWS[0],L)) out.push({c,r:0});
  const mid=Math.min(16,Math.round(left*0.42)), low=Math.min(20,left-mid);
  const m1=Math.ceil(mid/2), m2=mid-m1; for(const c of midCols(FORM_ROWS[1],m1)) out.push({c,r:1}); for(const c of midCols(FORM_ROWS[2],m2)) out.push({c,r:2});
  const l1=Math.ceil(low/2), l2=low-l1; for(const c of midCols(FORM_ROWS[3],l1)) out.push({c,r:3}); for(const c of midCols(FORM_ROWS[4],l2)) out.push({c,r:4});
  return out; }
// where a slot is now: the formation sways side to side, and breathes once it's full
function slotPos(st,slot){ const f=st.form, sway=f.sway*sinI(f.t*0.55), br=1+f.breath*0.06*(1+sinI(f.t*0.9+192))/2;
  return {x:FW/2+(slot.c-4.5)*SLOT_DX*br+sway, y:FORM_TOP+slot.r*SLOT_DY*br}; }
