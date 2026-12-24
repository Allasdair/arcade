// ===================== Checkers endgame table: every position with up to 3 pieces =====================
// Solved exactly on the device the first time a game needs it (in slices, so the screen never freezes), kept in memory.
// It works backwards from the lost positions. A value is 0 for a draw, else plies to the end + 1: an even distance means
// the side to move has lost, an odd one that it wins. Tables are stored with the two-piece side as Dark; other positions
// are turned round (square i ↔ 31−i, colours swapped). American rules only, never used in Giveaway.
const EG={ready:false,job:null,t:{},ms:0};
// key: how many kings the big side has (0–2), its size, whether the small side's piece is a king
const egKey=(n,nk,wk)=>n*8+nk*2+wk;
const EG_ORDER=[[1,1,1],[1,1,0],[1,0,1],[1,0,0],[2,2,1],[2,2,0],[2,1,1],[2,1,0],[2,0,1],[2,0,0]]; // later ones lead only to earlier ones
const rev32=x=>{ x=((x>>>1)&0x55555555)|((x&0x55555555)<<1); x=((x>>>2)&0x33333333)|((x&0x33333333)<<2); x=((x>>>4)&0x0F0F0F0F)|((x&0x0F0F0F0F)<<4); x=((x>>>8)&0x00FF00FF)|((x&0x00FF00FF)<<8); return (x>>>16)|(x<<16); };
// index of a position with Dark the big side: [big 1][big 2][small][side to move]. With one king and one man, the king is first.
function egProbe(me,op,k,side){ let d=side===DARK?me:op, l=side===DARK?op:me; if(!d||!l) return -1; // −1: not in the table (someone has no pieces)
  let nd=pop(d), nl=pop(l); if(nd+nl>3) return -1;
  if(nl>nd){ const t=rev32(d); d=rev32(l); l=t; k=rev32(k); side^=1; const z=nd; nd=nl; nl=z; }
  const w=lsb(l), wk=k&l?1:0; let a=lsb(d), b=0, nk=0;
  if(nd===2){ b=31-Math.clz32(d); const ka=k&(1<<a), kb=k&(1<<b); nk=(ka?1:0)+(kb?1:0); if(nk===1&&!ka){ const z=a; a=b; b=z; } } else nk=k&d?1:0;
  const T=EG.t[egKey(nd,nk,wk)]; return T?T[((((a<<5)|b)<<5|w)<<1)|side]:-1; }
function* egBuild(tick){ const t0=performance.now(), ply=127; // borrows the last ply of the search's move lists
  for(const [n,nk,wk] of EG_ORDER){ const T=new Uint8Array(65536), SZ=65536, cnt=new Uint8Array(SZ), mx=new Uint8Array(SZ), head=new Int32Array(SZ).fill(-1); let nxt=new Int32Array(1<<17), src=new Int32Array(1<<17), ne=0;
    const bucket=[], push=(d,i)=>{ (bucket[d]||(bucket[d]=[])).push(i); }, self=egKey(n,nk,wk); EG.t[self]=T;
    // a man never stands on its crown row
    const okD=(s,kg)=>kg||s<28, okL=(s,kg)=>kg||s>3;
    for(let a=0;a<32;a++){ if(!okD(a,nk>0)) continue; for(let b=n===2?0:0;b<(n===2?32:1);b++){ if(n===2&&(a===b||!okD(b,nk>1)||(nk!==1&&b<a))) continue;
        for(let w=0;w<32;w++){ if(w===a||(n===2&&w===b)||!okL(w,wk)) continue;
          const d=(1<<a)|(n===2?1<<b:0), l=1<<w, k=(nk>0?1<<a:0)|(nk>1?1<<b:0)|(wk?l:0);
          for(let side=0;side<2;side++){ const id=((((a<<5)|b)<<5|w)<<1)|side, me=side?l:d, op=side?d:l, m=genList(me,op,k,side,ply); if(!m){ push(0,id); cnt[id]=255; continue; }
            let c=0, best=255; for(let i=ply*LM,z=i+m;i<z;i++){ const fb=1<<L_F[i], tb=1<<L_T[i], cp=L_C[i]; let k2=k&~cp, cr=false; if(k&fb) k2=(k2&~fb)|tb; else if(side===DARK?L_T[i]>27:L_T[i]<4){ k2|=tb; cr=true; }
              const me2=(me&~fb)|tb, op2=op&~cp;
              if(!op2){ best=Math.min(best,0); continue; } // took the last piece: they have lost
              if(!cp&&!cr){ // stays in this table: remember who leads here
                const D=side?op2:me2, L=side?me2:op2; let x=lsb(D), y=n===2?31-Math.clz32(D):0; if(nk===1&&n===2&&!(k2&(1<<x))){ const q=x; x=y; y=q; }
                const to=((((x<<5)|y)<<5|lsb(L))<<1)|(side^1); if(ne===nxt.length){ const A=new Int32Array(ne*2), B=new Int32Array(ne*2); A.set(nxt); B.set(src); nxt=A; src=B; }
                nxt[ne]=head[to]; src[ne]=id; head[to]=ne++; c++; continue; }
              const v=egProbe(op2,me2,k2,side^1); if(v<=0){ c+=100; continue; } // a draw: this side can never be lost
              if(v&1) best=Math.min(best,v-1); else mx[id]=Math.max(mx[id],v-1); }
            if(best<255){ push(best+1,id); c+=100; } // it can win by leaving this table, so it is never lost
            cnt[id]=Math.min(250,c); if(!c&&best===255) push(mx[id]+1,id); } } }
      if(tick&&tick()) yield 0; }
    for(let d=0;d<bucket.length;d++){ const B=bucket[d]; if(!B) continue;
      for(let j=0;j<B.length;j++){ const id=B[j]; if(T[id]) continue; T[id]=d+1; // an even d is a loss for the side to move
        for(let e=head[id];e>=0;e=nxt[e]){ const q=src[e]; if(T[q]) continue; if(!(d&1)) push(d+1,q); else { mx[q]=Math.max(mx[q],d); if(--cnt[q]===0) push(mx[q]+1,q); } }
        if((j&255)===255&&tick&&tick()) yield 0; } } }
  EG.ready=true; EG.ms=performance.now()-t0; return EG; }
function egEnsure(){ if(!EG.ready){ const g=egBuild(null); while(!g.next().done); } return EG; }
// for a position object: {win: true|false|null (draw), plies} from the side to move, or undefined if it isn't covered
function egLook(p){ if(!EG.ready||p.give) return undefined; const v=egProbe(p.b[p.side],p.b[p.side^1],p.k,p.side); if(v<0) return undefined; return v===0?{win:null}:{win:!(v&1),plies:v-1}; }
