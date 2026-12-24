// ===================== The evaluator =====================
// Two small networks trained by self-play (tools/train.c): one while the sides are still in contact, one for races.
// Input: 218 numbers for a position, seen by the player on roll (109 for each side). Output: the chances to win, win a
// gammon or more, win a backgammon, lose a gammon or more, lose a backgammon. Finished bear-offs use the exact table in
// bearoff.js. It is only ever given a position: never the dice to come, and never the seed they come from.
const NI=218, NO=5;
let NETS=null;
function unpackNets(){ if(NETS) return NETS; const b=Uint8Array.from(atob(WEIGHTS),c=>c.charCodeAt(0)), dv=new DataView(b.buffer); let o=0; const one=()=>{ const H=dv.getUint16(o,true); o+=2; const sc=new Float32Array(H), w=new Float32Array((NI+1)*H), v=new Float32Array((H+1)*NO);
    for(let j=0;j<H;j++){ sc[j]=dv.getFloat32(o,true); o+=4; } const lo=o+NI*H; for(let k=0;k<NI*H;k++) w[k]=(dv.getInt8(o++)*4+(b[lo+(k>>2)]>>2*(k&3)&3))*sc[k%H]; o=lo+Math.ceil(NI*H/4);
    for(let j=0;j<H;j++){ w[NI*H+j]=dv.getFloat32(o,true); o+=4; } const vs=dv.getFloat32(o,true); o+=4; for(let i=0;i<(H+1)*NO;i++){ v[i]=dv.getInt16(o,true)*vs; o+=2; } return {H,w,v}; };
  return NETS={c:one(),r:one()}; }

// how many of the 36 rolls let side s hit a lone checker of the other side
function hitRolls(p,s,list){ const me=s*25, op=25-me; let S=0,B=0,T=0; for(let i=0;i<24;i++){ if(p[me+i]) S|=1<<i; const n=p[op+i]; if(n>=2) B|=1<<(23-i); else if(n===1) T|=1<<(23-i); }
  if(!T) return 0; const bar=p[me+BAR], O=~B; let n=0;
  for(let d=1;d<=6;d++) for(let e=1;e<=d;e++){ let hit=false;
    if(bar){ const a=(1<<(24-d))&O, b=(1<<(24-e))&O; hit=((a|b)&T)!==0;
      if(!hit){ if(d===e){ if(a&&bar<4){ let q=S|a; for(let k=4-bar;k>0&&!hit;k--){ q=(q>>d)&O; hit=(q&T)!==0; } } }
        else if(bar===1) hit=!!(a&&((S|a)>>e&T))||!!(b&&((S|b)>>d&T)); } }
    else if(d===e){ let q=S; for(let k=0;k<4&&!hit;k++){ q=(q>>d)&O; hit=(q&T)!==0; } }
    else hit=((S>>d|S>>e)&T)!==0||(((S>>d&O)>>e|(S>>e&O)>>d)&T)!==0;
    if(hit){ n+=d===e?1:2; if(list) list.push([d,e]); } }
  return n; }
const HV=new Float32Array(128), SV=new Float64Array(NO);
function addRow(w,H,i,c){ let k=i*H; if(c===1) for(let j=0;j<H;j++) HV[j]+=w[k++]; else for(let j=0;j<H;j++) HV[j]+=c*w[k++]; }
function sideIn(N,p,s,base){ const w=N.w, H=N.H, me=s*25, op=25-me; let cnt=0, pip=0, home=0, back=0, run=0, best=0;
  for(let i=0;i<25;i++){ const n=p[me+i]; if(!n){ run=0; continue; } cnt+=n; pip+=n*(i+1); const k=base+i*4;
    if(n===1){ addRow(w,H,k,1); run=0; } else { addRow(w,H,k+1,1); if(n>=3) addRow(w,H,k+2,1); if(n>3) addRow(w,H,k+3,(n-3)*.5); if(i<6) home++; if(i<24&&++run>best) best=run; }
    if(i>=18) back+=n; }
  const off=15-cnt; if(off) addRow(w,H,base+100,(off<5?off:5)/5); if(off>5) addRow(w,H,base+101,((off<10?off:10)-5)/5); if(off>10) addRow(w,H,base+102,(off-10)/5);
  addRow(w,H,base+103,pip/167); if(home) addRow(w,H,base+104,home/6); const hr=hitRolls(p,s); if(hr) addRow(w,H,base+105,hr/36); if(best) addRow(w,H,base+106,best/6);
  const r=rearOf(p,1-s); let blk=0; for(let k=1;k<=6;k++){ const t=r-k; if(t>=0&&p[me+23-t]>=2) blk++; } if(blk) addRow(w,H,base+107,blk/6); if(back) addRow(w,H,base+108,back/4); }
function netOut(N,p,s,y){ const H=N.H, w=N.w, v=N.v; for(let j=0,k=NI*H;j<H;j++) HV[j]=w[k++]; sideIn(N,p,s,0); sideIn(N,p,1-s,109);
  for(let k=0;k<NO;k++) SV[k]=v[H*NO+k]; for(let j=0;j<H;j++){ const h=HV[j]; if(h>0){ const k=j*NO; SV[0]+=h*v[k]; SV[1]+=h*v[k+1]; SV[2]+=h*v[k+2]; SV[3]+=h*v[k+3]; SV[4]+=h*v[k+4]; } }
  for(let k=0;k<NO;k++) y[k]=1/(1+Math.exp(-SV[k])); }
// chances for side s, who is on roll
function evalPos(p,s,y){ const o=1-s, no=onBoard(p,o), nx=onBoard(p,s);
  if(!no){ y[0]=y[1]=y[2]=y[4]=0; y[3]=0; if(nx===15){ y[3]=1; if(winType(p,o)===3) y[4]=1; } return y; }
  const N=unpackNets(), rx=rearOf(p,s), ro=rearOf(p,o);
  if(rx+ro>23) netOut(N.c,p,s,y); else { netOut(N.r,p,s,y); if(rx<6&&ro<6&&BOFF.ready) y[0]=bearWin(p,s); }
  if(no<15) y[1]=y[2]=0; if(nx<15) y[3]=y[4]=0;
  if(y[1]>y[0]) y[1]=y[0]; if(y[2]>y[1]) y[2]=y[1]; if(y[3]>1-y[0]) y[3]=1-y[0]; if(y[4]>y[3]) y[4]=y[3]; return y; }
const flipOut=(y,z)=>{ const a=y[1],b=y[2]; z[0]=1-y[0]; const c=y[3], d=y[4]; z[1]=c; z[2]=d; z[3]=a; z[4]=b; return z; };
// average points for a game: a win 1, a gammon 2, a backgammon 3
const equity=y=>2*y[0]-1+y[1]+y[2]-y[3]-y[4];

// ---------- a simple rule of thumb (no training): the weakest level, and a yardstick for puzzle difficulty ----------
// pips, checkers left open and how easily they're hit, points made, walls, checkers on the bar and borne off
function handEval(p,s){ const side=(s)=>{ const me=s*25; let v=0, run=0; for(let i=0;i<24;i++){ const n=p[me+i]; if(n>=2){ run++; v+=i<6?.075:i<12?.045:i>17?.05:.02; if(run>2) v+=.04; if(n>3) v-=(n-3)*.03; } else run=0; }
      return v-pips(p,s)*.0085+borneOff(p,s)*.04-p[me+BAR]*.12; };
  const o=1-s, risk=hitRolls(p,o)/36, chance=hitRolls(p,s)/36; let homeO=0, homeS=0; for(let i=0;i<6;i++){ if(p[o*25+i]>=2) homeO++; if(p[s*25+i]>=2) homeS++; }
  return side(s)-side(o)+chance*(.18+homeS*.06)-risk*(.12+homeO*.05)+(p[o*25+BAR]*homeS-p[s*25+BAR]*homeO)*.05; }
