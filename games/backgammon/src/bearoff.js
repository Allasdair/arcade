// ===================== The bear-off table =====================
// For each of the 54,264 ways to have up to 15 checkers in the home board: how likely it is to finish in exactly n rolls
// when every roll is played as fast as possible. Built on the device in slices (a second or two), never shipped.
const NBO=54264, BOL=32;
const BOFF={ready:false,D:null,mean:null,gen:null};
const CBN=(()=>{ const c=[]; for(let n=0;n<22;n++){ c.push(new Int32Array(7)); for(let k=0;k<7;k++) c[n][k]=k===0?1:n===0?0:c[n-1][k-1]+c[n-1][k]; } return c; })();
const boIndex=(a,o)=>{ let n=0,k=0; for(let i=0;i<6;i++){ n+=a[o+i]; k+=CBN[n+i][i+1]; } return k; };
function* buildBearoff(){ if(BOFF.ready) return; const D=new Float32Array(NBO*BOL), mean=new Float32Array(NBO), all=[], by=[]; for(let i=0;i<91;i++) by.push([]);
  const c=[0,0,0,0,0,0]; const list=(i,left,pip)=>{ if(i===6){ by[pip].push(c.slice()); return; } for(let k=0;k<=left;k++){ c[i]=k; list(i+1,left-k,pip+k*(i+1)); } c[i]=0; }; list(0,15,0);
  D[0]=1; const a=new Int8Array(6); let bi=0, bm=0;
  const leaf=()=>{ const k=boIndex(a,0); if(mean[k]<bm){ bm=mean[k]; bi=k; } };
  // every die can always be used here; from the rearmost checker down
  const use=(d,then)=>{ let r=5; while(r>=0&&!a[r]) r--; if(r<0){ then(); return; } for(let f=r;f>=0;f--){ if(!a[f]) continue; const t=f-d; if(t<-1&&f!==r) continue; a[f]--; if(t>=0) a[t]++; then(); if(t>=0) a[t]--; a[f]++; } };
  const dbl=(d,n,from)=>{ let r=5; while(r>=0&&!a[r]) r--; if(!n||r<0){ leaf(); return; } for(let f=Math.min(from,r);f>=0;f--){ if(!a[f]) continue; const t=f-d; if(t<-1&&f!==r) continue; a[f]--; if(t>=0) a[t]++; dbl(d,n-1,f); if(t>=0) a[t]--; a[f]++; } };
  for(let pip=1;pip<91;pip++) for(const q of by[pip]){ a.set(q); const id=boIndex(a,0), o=id*BOL;
      for(const [d,e] of ROLLS){ bm=1e9; if(d===e) dbl(d,4,5); else { use(d,()=>use(e,leaf)); use(e,()=>use(d,leaf)); }
        const w=(d===e?1:2)/36, b=bi*BOL; for(let i=0;i<BOL-1;i++) D[o+i+1]+=w*D[b+i]; }
      let m=0; for(let i=0;i<BOL;i++) m+=i*D[o+i]; mean[id]=m; if(now()>=SLICE.t) yield 0; }
  BOFF.D=D; BOFF.mean=mean; BOFF.ready=true; }
// chance that side s, on roll with both sides home, finishes first
function bearWin(p,s){ const a=boIndex(p,s*25)*BOL, b=boIndex(p,25-s*25)*BOL, D=BOFF.D; let w=0, tail=1; for(let i=0;i<BOL;i++){ w+=D[a+i]*tail; tail-=D[b+i]; } return w>1?1:w; }
const bearNeeded=p=>rearOf(p,0)<6&&rearOf(p,1)<6;
