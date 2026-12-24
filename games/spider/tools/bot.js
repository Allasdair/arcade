// A simple player that sees only what a person sees: face-up cards. It tidies up whenever a move makes the table look better
// and deals when nothing does. How often it wins in 20 tries grades the 1-suit deals; it almost never wins with more suits.
module.exports=X=>{ const {rankOf,suitOf}=X;
  const look=st=>{ let v=st.done.length*60; st.cols.forEach((a,i)=>{ const d=st.down[i], n=a.length; if(!n){ v+=7; return; } v-=d*6+(d?5:0); if(!d&&rankOf(a[0])===12) v+=5;
      let len=1; for(let k=d+1;k<n;k++){ if(rankOf(a[k-1])===rankOf(a[k])+1){ if(suitOf(a[k-1])===suitOf(a[k])){ v+=3+len*.3; len++; } else { v+=1; len=1; } } else { v-=2; len=1; } } }); return v; };
  const tryOnce=(st,rnd)=>{ let digs=0; for(let k=0;k<600;k++){ if(st.won) return true; const now=look(st); let best=null, bv=now+.01;
      for(const m of X.legalMoves(st)){ if(m.deal) continue; const had=st.done.length; X.move(st,m.i,m.j,m.to); // a turned card is worth the same whatever it is
        const h=st.hist[st.hist.length-1]; let v=look(st); if(h.includes('*')&&st.done.length===had){ const c=st.cols[m.i], d=st.down[m.i]; v=v+(d?0:rankOf(c[0])===12?-5:0); } X.takeBack(st);
        if(v<=now+.01) continue; v+=rnd()*3; if(v>bv){ bv=v; best=m; } }
      if(best){ X.move(st,best.i,best.j,best.to); continue; }
      // nothing tidier to do: use an empty column to dig out the hidden cards that are easiest to reach
      const gap=st.cols.findIndex(c=>!c.length); if(gap>=0&&digs<40){ const parts=i=>{ let n=1; const a=st.cols[i]; for(let k=st.down[i]+1;k<a.length;k++) if(!X.links(a[k],a[k-1])) n++; return n; };
        const at=st.cols.map((c,i)=>i).filter(i=>st.down[i]>0||(st.cols[i].length&&parts(i)>1)).sort((a,b)=>parts(a)-parts(b)||st.down[a]-st.down[b])[0];
        if(at!=null&&parts(at)<=X.emptyCols(st)){ digs++; X.move(st,at,X.runStart(st,at),gap); continue; } }
      if(!st.stock.length) return false;
      // fill every gap with the highest card that can move, then deal
      while(X.dealCheck(st)==='empty'){ const f=X.legalMoves(st).filter(m=>!m.deal&&!st.cols[m.to].length).sort((a,b)=>rankOf(st.cols[b.i][b.j])-rankOf(st.cols[a.i][a.j]))[0]; if(!f) return false; X.move(st,f.i,f.j,f.to); }
      if(!X.deal(st)) return false; }
    return st.won; };
  // from: a game to carry on from, instead of the start of the deal
  return (n,cfg,tries,from)=>{ let w=0; for(let k=0;k<tries;k++) if(tryOnce(from?X.cloneSt(from):X.newGame(n,cfg),X.rngFor('bot'+n+'|'+k))) w++; return w; }; };
