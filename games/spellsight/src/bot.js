// ===================== Spellsight bots =====================
// Two solvers that set the campaign and Daily targets (tools/grade.js) and measure each answer's difficulty.
//   careful  guesses the word that splits the remaining answers into the most groups, using only Common words
//            (plus a remaining answer once 50 or fewer are left), like a careful player. Deterministic.
//   casual   guesses a random Common word that fits every mark so far (or a fitting answer if no Common word fits).
// Both see only what a player sees (a veiled position's marks are hidden from them too).
const BOT_CAND_GUESS=50;
// letters as small ints; a mark pattern as a base-3 number (Dark 0, Glimmer 1, Lit 2), veiled place forced to 0
function codes(words){ const L=words[0].length, a=new Uint8Array(words.length*L); for(let j=0;j<words.length;j++) for(let i=0;i<L;i++) a[j*L+i]=words[j].charCodeAt(i)-65; return a; }
const _cnt=new Int8Array(26);
function patCode(G,gi,A,ai,L,veil){ let lit=0, code=0; const go=gi*L, ao=ai*L;
  for(let i=0;i<L;i++){ const a=A[ao+i]; if(G[go+i]===a) lit|=1<<i; else _cnt[a]++; }
  let p=1; for(let i=0;i<L;i++){ let x; if(lit&(1<<i)) x=2; else { const c=G[go+i]; if(_cnt[c]>0){ _cnt[c]--; x=1; } else x=0; } if(i!==veil) code+=x*p; p*=3; }
  for(let i=0;i<L;i++) _cnt[A[ao+i]]=0; return code; }
// A solver over one pool: answers P (words), guess list Q (Common words of that length)
function makeSolver(P,Q,opts){ const o=opts||{}, L=P[0].length, veil=o.veil==null?-1:o.veil, PA=codes(P), QA=codes(Q), pidx=new Map(P.map((w,i)=>[w,i])), qidx=new Map(Q.map((w,i)=>[w,i]));
  const NP=Math.pow(3,L), seen=new Int32Array(NP).fill(-1); let stamp=0; const cnt=new Int32Array(NP), memo=new Map();
    // best guess for a candidate set (indexes into P); binding: optional filter on guess words
  function best(cands,allow){ if(cands.length<=2) return {w:P[cands[0]],q:-1,p:cands[0]};
    const opt=[]; for(let j=0;j<Q.length;j++) if(!allow||allow(Q[j])) opt.push([QA,j,Q[j]]);
    if(cands.length<=BOT_CAND_GUESS) for(const c of cands) if(!qidx.has(P[c])&&(!allow||allow(P[c]))) opt.push([PA,c,P[c]]);
    const isCand=new Set(cands.map(c=>P[c]));
    let bw=null, bg=-1, bc=false;
    for(const [arr,j,w] of opt){ stamp++; let g=0;
      for(const c of cands){ const k=patCode(arr,j,PA,c,L,veil); if(seen[k]!==stamp){ seen[k]=stamp; g++; } }
      const ic=isCand.has(w); if(g>bg||(g===bg&&ic&&!bc)){ bg=g; bw=w; bc=ic; } }
    if(!bw) bw=P[cands[0]]; return {w:bw}; }
  function split(w,cands){ const arr=pidx.has(w)?PA:QA, j=pidx.has(w)?pidx.get(w):qidx.get(w), groups=new Map();
    if(j==null) return null; for(const c of cands){ const k=patCode(arr,j,PA,c,L,veil); let g=groups.get(k); if(!g) groups.set(k,g=[]); g.push(c); } return groups; }
  const codeOf=(w,a)=>{ const arr=pidx.has(w)?PA:QA, j=pidx.has(w)?pidx.get(w):qidx.get(w); return patCode(arr,j,PA,a,L,veil); };
  // careful: tries to find answer index a; opts.first forces the first guess (Omen); opts.binding restricts guesses
  function careful(a,co){ const c=co||{}; let cands=c.cands||P.map((_,i)=>i), key='', tries=0, hist=[];
    for(;;){ tries++; let w;
      if(tries===1&&c.first) w=c.first;
      else { const mk=(c.binding?'b:':'')+(c.tag||'')+key; let b=memo.get(mk);
        if(!b){ const rules=c.binding&&hist.length?bindingRules(hist):null, allow=rules?(g=>bindingOk(g,rules)):null; b=best(cands,allow); memo.set(mk,b); } w=b.w; }
      const isAns=w===P[a]; if(isAns) return tries; if(tries>40) return tries;
      const code=codeOf(w,a);
      hist.push({g:w,m:shownMarks(w,P[a])}); cands=cands.filter(x=>codeOf(w,x)===code); key+=w+code+'|';
      if(!cands.length) return tries+1; } }
  const shownMarks=(g,a)=>shown(mark(g,a),veil);
  // casual: a random consistent Common word (or a consistent answer if none fits)
  const arrOf=w=>{ const x=new Uint8Array(L); for(let i=0;i<L;i++) x[i]=w.charCodeAt(i)-65; return x; };
  function casual(a,rng,co){ const c=co||{}; let qs=Q.map((_,i)=>i), cs=P.map((_,i)=>i), tries=0;
    for(;;){ tries++; let w;
      if(tries===1&&c.first) w=c.first;
      else w=qs.length?Q[qs[Math.floor(rng()*qs.length)]]:P[cs[Math.floor(rng()*cs.length)]];
      if(w===P[a]) return tries; if(tries>40) return tries;
      const wa=arrOf(w), code=patCode(wa,0,PA,a,L,veil);
      qs=qs.filter(i=>Q[i]!==w&&patCode(wa,0,QA,i,L,veil)===code); cs=cs.filter(i=>P[i]!==w&&patCode(wa,0,PA,i,L,veil)===code);
      if(!cs.length) return tries+1; } }
  const root=()=>{ let b=memo.get(''); if(!b){ b=best(P.map((_,i)=>i)); memo.set('',b); } return b; };
  return {P,Q,L,best,split,careful,casual,codeOf,memo,root}; }
// Twin spell: two answers at once; each guess is marked against both. Careful: the first guess is the single-word
// opening; then the guess that makes the most groups over both words still to solve; a word left alone is guessed.
function twinCareful(S,a,b){ const want=[a,b], cand=[S.P.map((_,i)=>i),S.P.map((_,i)=>i)], done=[false,false]; let tries=0;
  const open=S.root().w;
  for(;;){ tries++; let w;
    if(tries===1) w=open;
    else { const k=!done[0]&&cand[0].length===1?0:!done[1]&&cand[1].length===1?1:-1;
      if(k>=0) w=S.P[cand[k][0]];
      else { const live=[0,1].filter(i=>!done[i]), merged=[...new Set(live.flatMap(i=>cand[i]))];
        w=live.length===1?S.best(cand[live[0]]).w:S.best(merged).w; } }
    for(const i of [0,1]) if(!done[i]){ if(w===S.P[want[i]]) done[i]=true; else { const c=S.codeOf(w,want[i]); cand[i]=cand[i].filter(x=>S.codeOf(w,x)===c); } }
    if(done[0]&&done[1]) return tries; if(tries>40) return tries; } }
function twinCasual(S,a,b,rng){ const want=[a,b], cand=[S.P.map((_,i)=>i),S.P.map((_,i)=>i)], done=[false,false]; let tries=0;
  for(;;){ tries++; const live=[0,1].filter(i=>!done[i]), k=live[Math.floor(rng()*live.length)], pool=cand[k], wi=pool[Math.floor(rng()*pool.length)], w=S.P[wi];
    for(const i of [0,1]) if(!done[i]){ if(wi===want[i]) done[i]=true; else { const c=S.codeOf(w,want[i]); cand[i]=cand[i].filter(x=>x!==wi&&S.codeOf(w,x)===c); } }
    if(done[0]&&done[1]) return tries; if(tries>40) return tries; } }
