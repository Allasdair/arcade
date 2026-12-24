// ===================== Four in a Row: solver =====================
// Our own exact solver and depth-limited search in one: alpha-beta on bitboards (two 32-bit halves) that looks only at
// moves that don't lose at once, tries the moves that make most threats first, starts from the middle, and remembers
// positions. It keeps its own stack instead of calling itself, so it can stop after any number of nodes and carry on
// later: the page runs it in slices of about 8 ms and never freezes.
//
// Values, for the side to move: WIN − (discs on the grid when it wins) for a win, the negative for a loss, 0 for a
// draw. A faster win is worth more. A depth-limited search returns smaller numbers (|v| < 500) for "nobody wins yet".
const WIN=2000, WINV=1900, INF=3000, FULL=99;
const now=()=>performance.now();
// one search at a time shares this: slice = when to hand back control, hard = when to give up (stop is then set)
const SR={slice:Infinity,hard:Infinity,stop:false,nodes:0};
const winIn=(v,n)=>Math.ceil((WIN-Math.abs(v)-n)/2); // discs the winner still has to drop, from a position with n discs
const pop32=v=>{ v=v-(v>>>1&0x55555555); v=(v&0x33333333)+(v>>>2&0x33333333); return Math.imul(v+(v>>>4)&0x0f0f0f0f,0x01010101)>>>24; };

function mkSearcher(grid,ttBits){
  const W=GRIDS[grid].w, H=GRIDS[grid].h, S=H+1, B=LOC*S, CELLS=W*H, HC=W-LOC;
  const colMask=(1<<H)-1; let bL=0, bH=0; for(let c=0;c<LOC;c++) bL|=1<<(c*S); for(let c=0;c<HC;c++) bH|=1<<(c*S);
  const BOTL=bL, BOTH=bH; let fL=0, fH=0; for(let c=0;c<LOC;c++) fL|=colMask<<(c*S); for(let c=0;c<HC;c++) fH|=colMask<<(c*S);
  const BRDL=fL, BRDH=fH;
  /* rows the second player of each pair fills by always answering on top: the top row, then every other one down */
  let tL=0, tH=0; for(let r=H-1;r>=0;r-=2){ tL|=BOTL<<r; tH|=BOTH<<r; } const TOPL=tL, TOPH=tH;
  /* rows 1, 3, 5 … (counting from 1) */
  let oL=0, oH=0; for(let r=0;r<H;r+=2){ oL|=BOTL<<r; oH|=BOTH<<r; } const ODDL=oL, ODDH=oH;
  const ORD=[...Array(W).keys()].sort((a,b)=>Math.abs(2*a-W+1)-Math.abs(2*b-W+1)||a-b); /* the middle first */
  const CML=new Int32Array(W), CMH=new Int32Array(W); for(let c=0;c<W;c++){ if(c<LOC) CML[c]=colMask<<(c*S); else CMH[c]=colMask<<((c-LOC)*S); }
  const midL=CML[LOC-1]|(W===6?CML[2]:0), midH=W===8?CMH[4]:0;
  const X1=S-1, Y1=S, Z1=S+1, X2=2*X1, Y2=2*Y1, Z2=2*Z1, X3=3*X1, Y3=3*Y1, Z3=3*Z1;
  let OL=0, OH=0; // results of wins(): empty spaces that complete four
  function wins(pl,ph,ml,mh){ let rl=(pl<<1)&(pl<<2)&(pl<<3), rh=(ph<<1)&(ph<<2)&(ph<<3), l1,h1,l2,h2,l3,h3,a1,g1,a2,g2,a3,g3;
    l1=pl<<X1; h1=ph<<X1|pl>>>(B-X1); l2=pl<<X2; h2=ph<<X2|pl>>>(B-X2); l3=pl<<X3; h3=ph<<X3|pl>>>(B-X3); a1=pl>>>X1|ph<<(B-X1); g1=ph>>>X1; a2=pl>>>X2|ph<<(B-X2); g2=ph>>>X2; a3=pl>>>X3|ph<<(B-X3); g3=ph>>>X3;
    rl|=(l1&l2&(l3|a1))|(a1&a2&(a3|l1)); rh|=(h1&h2&(h3|g1))|(g1&g2&(g3|h1));
    l1=pl<<Y1; h1=ph<<Y1|pl>>>(B-Y1); l2=pl<<Y2; h2=ph<<Y2|pl>>>(B-Y2); l3=pl<<Y3; h3=ph<<Y3|pl>>>(B-Y3); a1=pl>>>Y1|ph<<(B-Y1); g1=ph>>>Y1; a2=pl>>>Y2|ph<<(B-Y2); g2=ph>>>Y2; a3=pl>>>Y3|ph<<(B-Y3); g3=ph>>>Y3;
    rl|=(l1&l2&(l3|a1))|(a1&a2&(a3|l1)); rh|=(h1&h2&(h3|g1))|(g1&g2&(g3|h1));
    l1=pl<<Z1; h1=ph<<Z1|pl>>>(B-Z1); l2=pl<<Z2; h2=ph<<Z2|pl>>>(B-Z2); l3=pl<<Z3; h3=ph<<Z3|pl>>>(B-Z3); a1=pl>>>Z1|ph<<(B-Z1); g1=ph>>>Z1; a2=pl>>>Z2|ph<<(B-Z2); g2=ph>>>Z2; a3=pl>>>Z3|ph<<(B-Z3); g3=ph>>>Z3;
    rl|=(l1&l2&(l3|a1))|(a1&a2&(a3|l1)); rh|=(h1&h2&(h3|g1))|(g1&g2&(g3|h1));
    OL=rl&(BRDL^ml); OH=rh&(BRDH^mh); }
  function four(pl,ph){ let ml=pl&(pl>>>1), mh=ph&(ph>>>1); if(ml&(ml>>>2)||mh&(mh>>>2)) return true;
    ml=pl&(pl>>>X1|ph<<(B-X1)); mh=ph&(ph>>>X1); if(ml&(ml>>>X2|mh<<(B-X2))||mh&(mh>>>X2)) return true;
    ml=pl&(pl>>>Y1|ph<<(B-Y1)); mh=ph&(ph>>>Y1); if(ml&(ml>>>Y2|mh<<(B-Y2))||mh&(mh>>>Y2)) return true;
    ml=pl&(pl>>>Z1|ph<<(B-Z1)); mh=ph&(ph>>>Z1); return !!(ml&(ml>>>Z2|mh<<(B-Z2))||mh&(mh>>>Z2)); }

  /* the table of positions already searched: the key, the value, the kind of bound, the depth left and the best column */
  const TN=1<<ttBits, TM=TN-1, K1=new Int32Array(TN), K2=new Int32Array(TN), TV=new Int16Array(TN), TD=new Int8Array(TN), TF=new Int8Array(TN);
  const clear=()=>{ K1.fill(0); K2.fill(0); TF.fill(0); };
  const slot=(a,b)=>{ let h=Math.imul(a,0x9E3779B1)^Math.imul(b,0x85EBCA77); h^=h>>>15; h=Math.imul(h,0x2C1B3C6D); return (h^h>>>13)&TM; };

  /* the stack */
  const MX=CELLS+2, ML=new Int32Array(MX), MH=new Int32Array(MX), AL=new Int32Array(MX), AH=new Int32Array(MX), LO=new Int32Array(MX), HI=new Int32Array(MX), A0=new Int32Array(MX), BS=new Int32Array(MX), DL=new Int32Array(MX), CN=new Int32Array(MX), IX=new Int32Array(MX), KL=new Int32Array(MX), KH=new Int32Array(MX);
  const VL=new Int32Array(MX*8), VH=new Int32Array(MX*8), VS=new Int32Array(8);
  let sp=0, n0=0, ret=0, entering=false, active=false, wise=true, parity=true;

  /* the quick judgement at the end of a depth-limited search: threats still waiting, and the middle columns */
  function judge(ml,mh,al,ah,n){ const ol=ml^al, oh=mh^ah; wins(ml,mh,al,ah); const tl=OL, th=OH; wins(ol,oh,al,ah); const ul=OL, uh=OH;
    let v=(pop32(ml&midL)+pop32(mh&midH)-pop32(ol&midL)-pop32(oh&midH))*6+(pop32(tl)+pop32(th)-pop32(ul)-pop32(uh))*22;
    if(parity){ /* odd rows suit the player who went first, even rows the other; only the lowest threat in a column counts */
      const first=n&1?-1:1; for(let c=0;c<W;c++){ const sh=(c%LOC)*S, a=(c<LOC?tl:th)>>>sh&colMask, b=(c<LOC?ul:uh)>>>sh&colMask; if(!(a|b)) continue; const lo=(a|b)&-(a|b), odd=!!((ODDL&colMask)&lo);
        if(lo&a&&(first===1)===odd) v+=70; if(lo&b&&(first===-1)===odd) v-=70; } }
    return v>480?480:v<-480?-480:v; }

  function start(p,a,b,depth,o){ sp=0; n0=p.n; ML[0]=p.meL; MH[0]=p.meH; AL[0]=p.maL; AH[0]=p.maH; LO[0]=a; HI[0]=b; DL[0]=depth==null?FULL:depth; wise=!o||o.wise!==false; parity=!o||o.parity!==false; entering=true; active=true; }
  /* runs at most `budget` nodes; true when the search is finished (the value is in result()) */
  function run(budget){ let left=budget;
    while(active){
      if(entering){ if(left--<=0) return false; entering=false; SR.nodes++;
        const ml=ML[sp], mh=MH[sp], al=AL[sp], ah=AH[sp], n=n0+sp, d=DL[sp], ol=ml^al, oh=mh^ah; let a=LO[sp], b=HI[sp];
        if(n>=CELLS){ ret=0; pop(); continue; }
        /* where a disc can land without losing at once */
        wins(ol,oh,al,ah); const wl=OL, wh=OH; let pl=(al+BOTL|0)&BRDL, ph=(ah+BOTH|0)&BRDH; const fl=pl&wl, fh=ph&wh;
        if(fl|fh){ if((fl&(fl-1))|(fh&(fh-1))||(fl&&fh)){ ret=n+2-WIN; pop(); continue; } pl=fl; ph=fh; }
        pl&=~(wl>>>1); ph&=~(wh>>>1); if(!(pl|ph)){ ret=n+2<=CELLS?n+2-WIN:0; pop(); continue; }
        if(n>=CELLS-2){ ret=0; pop(); continue; }
        if(b>WIN-n-3) b=WIN-n-3; if(a<n+4-WIN) a=n+4-WIN; if(a>=b){ ret=a; pop(); continue; }
        if(d<=0){ ret=judge(ml,mh,al,ah,n); pop(); continue; }
        if(wise){ const el=BRDL^al, eh=BRDH^ah;
          /* every column has an even number of spaces left: the other side can always answer on top */
          if(!(n+CELLS&1)&&!(((al+BOTL|0)&BRDL&TOPL)|((ah+BOTH|0)&BRDH&TOPH))&&!four(ml|(el&~TOPL),mh|(eh&~TOPH))){ const cap=four(ol|(el&TOPL),oh|(eh&TOPH))?CELLS-WIN:0; if(b>cap){ b=cap; if(a>=b){ ret=b; pop(); continue; } } }
          if(n>=CELLS>>1){ if(!four(ml|el,mh|eh)){ if(b>0) b=0; } if(!four(ol|el,oh|eh)){ if(a<0) a=0; } if(a>=b){ ret=a>0?a:b<0?b:0; pop(); continue; } } }
        const kl=ml+al|0, kh=mh+ah|0, t=slot(kl,kh); let bc=-1;
        if(TF[t]&&K1[t]===kl&&K2[t]===kh){ bc=(TF[t]>>2)-1; if(TD[t]>=d){ const v=TV[t], f=TF[t]&3; if(f===3){ ret=v; pop(); continue; } if(f===1){ if(v>=b){ ret=v; pop(); continue; } if(v>a) a=v; } else { if(v<=a){ ret=v; pop(); continue; } if(v<b) b=v; } } }
        /* a move that already has a good enough answer in the table */
        if(d>4){ let hit=false; for(let c=0;c<W;c++){ const xl=pl&CML[c], xh=ph&CMH[c]; if(!(xl|xh)) continue; const ql=ol+(al|xl)|0, qh=oh+(ah|xh)|0, u=slot(ql,qh); if(TF[u]&2&&K1[u]===ql&&K2[u]===qh&&TD[u]>=d-1&&-TV[u]>=b){ ret=-TV[u]; hit=true; break; } } if(hit){ pop(); continue; } }
        LO[sp]=a; HI[sp]=b; A0[sp]=a; BS[sp]=-INF; KL[sp]=kl; KH[sp]=kh; let k=0; const base=sp*8;
        for(let i=0;i<W;i++){ const c=ORD[i], xl=pl&CML[c], xh=ph&CMH[c]; if(!(xl|xh)) continue; wins(ml|xl,mh|xh,al,ah); let s=pop32(OL)+pop32(OH); if(c===bc) s+=50; let j=k++; while(j>0&&VS[j-1]<s){ VS[j]=VS[j-1]; VL[base+j]=VL[base+j-1]; VH[base+j]=VH[base+j-1]; j--; } VS[j]=s; VL[base+j]=xl; VH[base+j]=xh; }
        CN[sp]=k; IX[sp]=0; }
      else { /* a child has returned */
        const v=-ret, i=IX[sp]; if(v>BS[sp]){ BS[sp]=v; if(v>LO[sp]) LO[sp]=v; if(i>0){ const q=sp*8, a=VL[q], b=VH[q]; VL[q]=VL[q+i]; VH[q]=VH[q+i]; VL[q+i]=a; VH[q+i]=b; } }
        IX[sp]=i+1; }
      if(LO[sp]>=HI[sp]||IX[sp]>=CN[sp]){ const best=BS[sp], t=slot(KL[sp],KH[sp]), f=best>=HI[sp]?1:best<=A0[sp]?2:3, n=n0+sp; ret=best;
        if(!(TF[t]&&K1[t]===KL[sp]&&K2[t]===KH[sp]&&TD[t]>DL[sp]&&f!==3)){ const q=sp*8; let bit=VL[q], c; if(bit) c=((31-Math.clz32(bit))/S)|0; else c=LOC+(((31-Math.clz32(VH[q]))/S)|0);
          K1[t]=KL[sp]; K2[t]=KH[sp]; TV[t]=best; TD[t]=DL[sp]>=CELLS-n?FULL:DL[sp]; TF[t]=f|(c+1)<<2; }
        pop(); continue; }
      /* go down */
      const j=sp*8+IX[sp], s=sp+1; ML[s]=ML[sp]^AL[sp]; MH[s]=MH[sp]^AH[sp]; AL[s]=AL[sp]|VL[j]; AH[s]=AH[sp]|VH[j]; LO[s]=-HI[sp]; HI[s]=-LO[sp]; DL[s]=DL[sp]===FULL?FULL:DL[sp]-1; sp=s; entering=true; }
    return true; }
  function pop(){ if(sp===0) active=false; else sp--; }
  /* the best column found when this position was last searched, or -1 */
  function bestCol(p){ const kl=p.meL+p.maL|0, kh=p.meH+p.maH|0, t=slot(kl,kh); return TF[t]&&K1[t]===kl&&K2[t]===kh?(TF[t]>>2)-1:-1; }
  /* can the side to move complete four right now? */
  function nowWins(p){ wins(p.meL,p.meH,p.maL,p.maH); return !!((OL&(p.maL+BOTL|0)&BRDL)|(OH&(p.maH+BOTH|0)&BRDH)); }
  /* empty spaces that complete four for a side, as cell indexes */
  function threats(p,side){ const own=side===(p.n&1); wins(own?p.meL:p.meL^p.maL,own?p.meH:p.meH^p.maH,p.maL,p.maH); const o=[]; for(let c=0;c<W;c++) for(let r=0;r<H;r++) if((c<LOC?OL:OH)>>>((c%LOC)*S+r)&1) o.push(r*W+c); return o; }
  return {grid,W,H,CELLS,ORD,start,run,result:()=>ret,clear,bestCol,nowWins,threats}; }

// one searcher for playing and one for the background analysis, for the grid in use
const SEARCHERS={};
let TT_BITS=20;
function searcher(grid,role){ role=role||'play'; const s=SEARCHERS[role]; if(s&&s.grid===grid) return s; return SEARCHERS[role]=mkSearcher(grid,role==='play'?TT_BITS:TT_BITS-1); }

// ---------- searches as generators: they yield when the slice is used up ----------
// the value of a position inside the window (a, b); null if the time ran out
function* valueGen(Z,p,a,b,depth,o){ const st=gameStatus(p); if(st.over) return st.winner==null?0:p.n-WIN; if(Z.nowWins(p)) return WIN-p.n-1;
  Z.start(p,a,b,depth,o); while(!Z.run(1000)){ const t=now(); if(t>=SR.hard){ SR.stop=true; return null; } if(t>=SR.slice) yield 0; } return Z.result(); }
function runGen(gen){ let r; SR.slice=Infinity; do{ r=gen.next(); }while(!r.done); return r.value; }
const freshSR=hard=>{ SR.stop=false; SR.hard=hard?now()+hard:Infinity; };

// ---------- win, draw or loss with perfect play (1, 0, −1 for the side to move) ----------
// Standard: read from the table while there are few discs (src/book.js), then solved live. Small: always live.
const exactGrid=grid=>grid!=='wide';
function* wdlGen(Z,p){ const st=gameStatus(p); if(st.over) return st.winner==null?0:-1; if(Z.nowWins(p)) return 1;
  if(p.grid==='standard'&&p.n<=10&&BOOK_ON){ const oc=openCols(p), must=oc.filter(c=>winsNow(p,c,1-sideOf(p)));
    if(must.length>1) return -1;
    if(must.length===1){ drop(p,must[0]); const v=yield* wdlGen(Z,p); lift(p,must[0]); return v==null?null:-v; }
    if(p.n!==9) return bookValue(p);
    let best=-1; for(const c of Z.ORD){ if(!canDrop(p,c)) continue; drop(p,c); const v=yield* wdlGen(Z,p); lift(p,c); if(v==null) return null; if(-v>best) best=-v; if(best===1) break; } return best; }
  if(p.grid==='small'&&p.n<=SMALL_PLIES&&BOOK_ON){ const v=smallBook().get(smallKey(p)); if(v!==undefined) return v; }
  const v=yield* valueGen(Z,p,0,1); if(v==null) return null; if(v>0) return 1; const u=yield* valueGen(Z,p,-1,0); return u==null?null:u<0?-1:0; }
// The exact value once the result is known: how fast the win is (or how long the loss can be held off). Looks for wins
// in 1, 2, 3 … discs, so short wins are quick to prove. null if the time ran out.
function* fastestGen(Z,p,wdl){ const st=gameStatus(p); if(st.over) return st.winner==null?0:p.n-WIN; if(wdl==null){ wdl=yield* wdlGen(Z,p); if(wdl==null) return null; } if(wdl===0) return 0;
  if(wdl>0){ for(let end=p.n+1;end<=Z.CELLS;end+=2){ const v=yield* valueGen(Z,p,WIN-end-1,WIN-end); if(v==null) return null; if(v>=WIN-end) return WIN-end; } return 0; }
  for(let end=p.n+2;end<=Z.CELLS;end+=2){ const v=yield* valueGen(Z,p,end-WIN,end-WIN+1); if(v==null) return null; if(v<=end-WIN) return end-WIN; } return 0; }
// can the side to move force four with at most k more discs of its own?
function* winsWithinGen(Z,p,k){ if(k<=0) return false; const end=p.n+2*k-1, v=yield* valueGen(Z,p,WIN-end-1,WIN-end); return v==null?null:v>=WIN-end; }
// the result of each open column for the side to move: {col: 1 | 0 | −1}
function* columnsGen(Z,p){ const o={}; for(const c of Z.ORD){ if(!canDrop(p,c)) continue; drop(p,c); const v=yield* wdlGen(Z,p); lift(p,c); if(v==null) return null; o[c]=-v; } return o; }

// ---------- the table of early results ----------
// BOOK_DATA (src/book.js, made by tools/build_book.c and tools/pack_book.js) answers win, draw or loss for every
// Standard position with up to 8 discs, or exactly 10, where nobody can complete four at once. It stores no positions:
// each one picks a group and a row of numbers 0–2 from its own bits, and their weighted sum (mod 3) is the answer.
let BOOK_ON=typeof BOOK_DATA!=='undefined', BK=null;
const mix32=(a,b)=>{ let h=Math.imul(a^0x5bd1e995,0x9E3779B1)^Math.imul(b+0x7f4a7c15|0,0x85EBCA77); h^=h>>>16; h=Math.imul(h,0x7feb352d); h^=h>>>15; h=Math.imul(h,0x297a2d39); return h^h>>>16; };
// the key of a position, or of its mirror image, whichever is smaller: [low half, high half]
function bookKey(p){ let kl=p.meL+p.maL|0, kh=p.meH+p.maH|0; const col=c=>c<4?kl>>>(c*7)&127:kh>>>((c-4)*7)&127; let ml=0, mh=0; for(let c=0;c<7;c++){ const v=col(6-c); if(c<4) ml|=v<<(c*7); else mh|=v<<((c-4)*7); }
  return mh<kh||(mh===kh&&ml<kl)?[ml,mh]:[kl,kh]; }
const bookGroup=(kl,kh,G)=>(mix32(kl,kh)>>>0)%G;
// calls f(i, w) for each slot of the group with a non-zero weight
function bookRow(kl,kh,seed,m,f){ let x=mix32(kl^Math.imul(seed+1,0x632BE5AB),kh^0x3C6EF372)|1; for(let i=0;i<m;){ x^=x<<13; x^=x>>>17; x^=x<<5; let y=x>>>8; for(let k=0;k<15&&i<m;k++,i++){ const w=y%3; y=(y-w)/3; if(w) f(i,w); } } }
function openBook(){ if(BK) return BK; const [G,sizes,seeds,data]=BOOK_DATA, at=new Int32Array(G+1), sd=new Uint8Array(G), A=P64; for(let g=0;g<G;g++){ at[g+1]=at[g]+A.indexOf(sizes[2*g])*64+A.indexOf(sizes[2*g+1]); sd[g]=A.indexOf(seeds[g]); }
  const inv=new Uint8Array(128); for(let i=0;i<64;i++) inv[A.charCodeAt(i)]=i; const T=new Uint8Array(data.length/4*15); let o=0;
  for(let i=0;i<data.length;i+=4){ let v=inv[data.charCodeAt(i)]<<18|inv[data.charCodeAt(i+1)]<<12|inv[data.charCodeAt(i+2)]<<6|inv[data.charCodeAt(i+3)]; for(let k=0;k<15;k++){ const w=v%3; T[o++]=w; v=(v-w)/3; } }
  return BK={G,at,sd,T}; }
function bookValue(p){ const b=openBook(), [kl,kh]=bookKey(p), g=bookGroup(kl,kh,b.G), s=b.at[g]; let v=0; bookRow(kl,kh,b.sd[g],b.at[g+1]-s,(i,w)=>{ v+=w*b.T[s+i]; }); return v%3-1; }

// Small's first moves: every unfinished position with up to SMALL_PLIES discs, mirror images once, in the order they are
// first reached. SMALL_BOOK holds their results as 0–2, five to a pair of characters.
const SMALL_PLIES=6; let SBK=null;
const smallKey=p=>{ const a=p.cells.join(''), b=mirrorPos(p).cells.join(''); return a<b?a:b; };
function smallList(){ const out=[], seen=new Set(); let L=[newPos('small')]; for(let d=0;d<=SMALL_PLIES;d++){ const N=[]; for(const p of L){ const k=smallKey(p); if(seen.has(k)) continue; seen.add(k); out.push([k,p]); if(d<SMALL_PLIES) for(const c of openCols(p)){ if(winsNow(p,c)) continue; const q=clonePos(p); drop(q,c); N.push(q); } } L=N; } return out; }
function smallBook(){ if(SBK) return SBK; SBK=new Map(); const L=smallList(); let v=0; L.forEach(([k],i)=>{ if(i%5===0){ const j=i/5*2; v=P64.indexOf(SMALL_BOOK[j])*64+P64.indexOf(SMALL_BOOK[j+1]); } SBK.set(k,v%3-1); v=(v-v%3)/3; }); return SBK; }
