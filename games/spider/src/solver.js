// ===================== Spider solver =====================
// Two separate searches, because Spider is far too big for one that does everything:
//   makeBeam:  finds wins. From all the positions reached so far it keeps only the most promising few (the width), makes every
//              move from each, and repeats. When it finds nothing, that proves nothing.
//   makeProof: tries everything, once the stock is empty. Only this one may say that a position can't be won.
// Both see every card, face down or not.
//
// A column never changes once made, so positions share them: s = its cards as characters (65 + suit*13 + rank), d = how many are
// face down, r = where its movable run starts, v = its score, h1/h2 = its hash.
const SR=new Int8Array(128), SS=new Int8Array(128); for(let c=0;c<52;c++){ SR[65+c]=c%13; SS[65+c]=(c/13)|0; }
// Weights, tuned by tools/tune.js. Points for a position; the beam keeps the highest.
const WEIGHTS={run:213.6,dealt:-13,hid:-2.63,hidCol:-3.86,empty:4.66,same:9.28,sameLen:.276,other:.8,bad:-1.92,king:3.92,share:.49};
function mkCol(s,d,W){ const n=s.length; if(d===n&&n) d=n-1; let v=0, len=1, h1=d+1, h2=n*7+d, r=n-1, live=true;
  if(d) v+=W.hid*d+W.hidCol; else if(n&&SR[s.charCodeAt(0)]===12) v+=W.king;
  for(let k=0;k<n;k++){ const c=s.charCodeAt(k); h1=Math.imul(h1^c,16777619)^(h1>>>15); h2=Math.imul(h2+c,1540483477)^(h2>>>13); }
  for(let k=d+1;k<n;k++){ const c=s.charCodeAt(k), p=s.charCodeAt(k-1); if(SR[p]===SR[c]+1){ if(SS[p]===SS[c]){ v+=W.same+W.sameLen*len; len++; } else { v+=W.other; len=1; } } else { v+=W.bad; len=1; } }
  if(d&&n>d) v+=W.bad;
  while(r>d){ const c=s.charCodeAt(r), p=s.charCodeAt(r-1); if(SR[p]===SR[c]+1&&SS[p]===SS[c]) r--; else break; }
  if(!n){ v=W.empty; r=0; } return {s,d,r:Math.max(0,r),v,h1:h1|0,h2:h2|0}; }
const encS=a=>a.map(c=>String.fromCharCode(65+c%52)).join('');

function makeSpace(st,W){ const cache=new Map(), stock=st.stock.map(c=>String.fromCharCode(65+c%52)), goal=runsOf(st.cfg.len), rounds=stock.length/NCOL;
  const col=(s,d)=>{ const k=d+s; let c=cache.get(k); if(!c){ if(cache.size>60000) cache.clear(); c=mkCol(s,d,W); cache.set(k,c); } return c; };
  // n: {c (10 columns), q (cards left in the stock), k (completed runs), v (score), p (parent), m (the move that led here)}
  const root={c:st.cols.map((a,i)=>col(encS(a),st.down[i])),q:stock.length,k:st.done.length,v:0,p:null,m:0,g:0};
  // a finished run leaves by itself
  const settle=(n,i)=>{ const c=n.c[i], L=c.s.length; if(L-c.r===13){ n.c[i]=col(c.s.slice(0,-13),c.d); n.k++; } };
  // every move from n; same order and same set as the engine's legalMoves. m = 1 for a deal, else 2 + i + 10·to + 100·j
  const expand=(n,out)=>{ const c=n.c; let m=0, empty=-1, cards=0;
    for(let i=0;i<10;i++){ const L=c[i].s.length; cards+=L; if(!L&&empty<0) empty=i; }
    for(let i=0;i<10;i++){ const a=c[i], L=a.s.length; if(!L) continue;
      for(let j=a.r;j<L;j++){ const r=SR[a.s.charCodeAt(j)]+1; for(let t=0;t<10;t++){ if(t===i) continue; const b=c[t], bl=b.s.length; if(bl?SR[b.s.charCodeAt(bl-1)]!==r:(t!==empty||!j)) continue;
          const q={c:c.slice(),q:n.q,k:n.k,v:0,p:n,m:2+i+10*t+100*j,g:n.g+1}; q.c[i]=col(a.s.slice(0,j),a.d); q.c[t]=col(b.s+a.s.slice(j),b.d); settle(q,t); out[m++]=q; } } }
    if(n.q&&(empty<0||cards<10)){ const q={c:c.slice(),q:n.q-10,k:n.k,v:0,p:n,m:1,g:n.g+1}; for(let i=0;i<10;i++){ q.c[i]=col(c[i].s+stock[n.q-1-i],c[i].d); settle(q,i); } out[m++]=q; }
    out.length=m; return out; };
  const line=n=>{ const a=[]; for(;n.p;n=n.p) a.push(n.m===1?{deal:true}:{i:(n.m-2)%10,j:((n.m-2)/100)|0,to:(((n.m-2)/10)|0)%10}); return a.reverse(); };
  return {root,expand,line,goal,rounds}; }

// ---------- finding a win ----------
// makeBeam(state, {width, max (longest line), noise, rnd}) → {step(positions), status: 'run' | 'win' | 'none', line, nodes, done}
function makeBeam(st,o){ o=Object.assign({width:40,max:400,noise:0,rnd:null,w:null},o||{}); const W=o.w||WEIGHTS, X=makeSpace(st,W), S={status:'run',line:null,nodes:0,done:false};
  const seen=new Set(), kids=[]; let level=[X.root], next=[], at=0;
  const end=(s,n)=>{ S.status=s; S.done=true; if(n) S.line=X.line(n); seen.clear(); level=next=null; return s; };
  if(X.root.k===X.goal) end('win',X.root);
  const add=n=>{ let v=n.k*W.run+(X.rounds-n.q/10)*W.dealt, a=n.q, b=n.k+31; for(let i=0;i<10;i++){ const c=n.c[i]; v+=c.v; a=n.q?Math.imul(a,31)+c.h1|0:a+c.h1|0; b=n.q?Math.imul(b,37)+c.h2|0:b+c.h2|0; }
    const key=(a>>>0)*1048576+((b>>>0)&1048575); if(seen.has(key)) return; seen.add(key); if(o.noise) v+=(o.rnd()-.5)*o.noise; n.v=v; next.push(n); };
  S.step=k=>{ while(k-->0&&!S.done){
      if(at>=level.length){ if(!next.length||level[0].g>=o.max) return end('none');
        // the best positions of each round dealt so far, the round with the best position first; each round may take `share`
        // of the places still free, so neither hoarding the stock nor rushing through it can crowd the other out
        next.sort((x,y)=>y.v-x.v); const by=new Map(); for(const n of next){ const g=by.get(n.q); if(g) g.push(n); else by.set(n.q,[n]); }
        level=[]; let free=o.width; const more=[]; for(const g of by.values()){ const take=Math.min(g.length,Math.max(1,Math.round(free*W.share))); for(let k=0;k<take;k++) level.push(g[k]); free-=take; if(take<g.length) more.push([g,take]); if(free<1) break; }
        for(const [g,k] of more){ if(free<1) break; const t=Math.min(free,g.length-k); for(let i=0;i<t;i++) level.push(g[k+i]); free-=t; }
        next=[]; at=0; }
      const n=level[at++]; S.nodes++; X.expand(n,kids); for(const q of kids) if(q.k===X.goal) return end('win',q); for(const q of kids) add(q); }
    return S.status; };
  return S; }
function runAll(S){ while(!S.done) S.step(1e6); return S; }

// ---------- proving a loss ----------
// makeProof(state, limit): only once the stock is empty. Looks at every position that can be reached, best-looking first, and
// remembers each one in full (columns sorted: their order no longer matters). Nothing that could hide a win is skipped: the
// only moves left out put a whole column into an empty one, or choose between empty columns, and neither changes anything.
// .result: 'no' (everything tried: it can't be won), 'yes' (with .line) or 'unknown' (gave up at the limit).
function makeProof(st,limit){ const X=makeSpace(st,WEIGHTS), J={result:null,line:null,nodes:0}, seen=new Set(), Q=[], kids=[]; let top=0;
  const end=(r,n)=>{ J.result=r; if(n) J.line=X.line(n); seen.clear(); Q.length=0; return r; };
  // buckets by score, so the most promising position is always next
  const add=n=>{ const key=n.c.map(c=>c.d+c.s).sort().join(); if(seen.has(key)) return; seen.add(key); let v=n.k*WEIGHTS.run+1500; for(const c of n.c) v+=c.v; const b=Math.max(0,Math.round(v)); (Q[b]||(Q[b]=[])).push(n); if(b>top) top=b; };
  if(st.stock.length) end('unknown'); else if(X.root.k===X.goal) end('yes',X.root); else add(X.root);
  J.step=k=>{ while(k-->0&&!J.result){ while(top>=0&&!(Q[top]&&Q[top].length)) top--; if(top<0) return end('no'); if(J.nodes>=limit) return end('unknown');
      const n=Q[top].pop(); J.nodes++; X.expand(n,kids); for(const q of kids) if(q.k===X.goal) return end('yes',q); for(const q of kids) add(q); }
    return J.result; };
  return J; }

// ---------- can this position be won? ----------
// A sliced job: call .step(positions) until .result is 'yes' (with .line, a way to win), 'no' (proven) or 'unknown' (no win found,
// which proves nothing). Tries wider and wider searches, then, once the stock is empty, the proof.
const HINT_WIDTHS=[20,60,160], CHECK_WIDTHS=[20], PROOF_LIMIT=20000;
function makeCheck(st,widths,limit){ const J={result:null,line:null}, jobs=widths.slice(); let B=null, P=null;
  J.step=n=>{ if(J.result) return J.result;
    if(!P&&!B){ if(jobs.length) B=makeBeam(st,{width:jobs.shift()}); else if(limit&&!st.stock.length) P=makeProof(st,limit); else return J.result='unknown'; }
    if(P){ const r=P.step(n); if(r){ J.result=r; J.line=P.line; } }
    else { const r=B.step(n); if(r==='win'){ J.result='yes'; J.line=B.line; } else if(r==='none') B=null; }
    return J.result; };
  return J; }
function checkAll(st,widths,limit){ const J=makeCheck(st,widths||HINT_WIDTHS,limit==null?PROOF_LIMIT:limit); while(!J.result) J.step(1e6); return J; }
