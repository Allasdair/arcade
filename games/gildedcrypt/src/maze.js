// ===================== Gilded Crypt: dungeons =====================
// Seeded RNG, board shapes and the dungeon generator. Pure: the same key gives the same dungeon on every device.
// Corridors run on a lattice: junction cells ("nodes") sit at odd x and odd y, and the cells between them are links.
const DX=[0,1,0,-1], DY=[-1,0,1,0]; // 0 up, 1 right, 2 down, 3 left
const opp=d=>(d+2)&3;
// ---------- seeded RNG: cyrb128 -> sfc32 (as in Sweep, Drift and Starling), state kept as plain numbers ----------
function rngFrom(str){
  let h1=1779033703,h2=3144134277,h3=1013904242,h4=2773480762;
  for(let i=0;i<str.length;i++){ const k=str.charCodeAt(i); h1=h2^Math.imul(h1^k,597399067); h2=h3^Math.imul(h2^k,2869860233); h3=h4^Math.imul(h3^k,951274213); h4=h1^Math.imul(h4^k,2716044813); }
  h1=Math.imul(h3^(h1>>>18),597399067); h2=Math.imul(h4^(h2>>>22),2869860233); h3=Math.imul(h1^(h3>>>17),951274213); h4=Math.imul(h2^(h4>>>19),2716044813);
  const R={a:(h1^h2^h3^h4)>>>0,b:(h2^h1)>>>0,c:(h3^h1)>>>0,d:(h4^h1)>>>0}; for(let i=0;i<15;i++) rnd(R); return R; }
function rnd(R){ let a=R.a>>>0,b=R.b>>>0,c=R.c>>>0,d=R.d>>>0; let t=(a+b)|0; a=b^(b>>>9); b=(c+(c<<3))|0; c=(c<<21)|(c>>>11); d=(d+1)|0; t=(t+d)|0; c=(c+t)|0;
  R.a=a>>>0; R.b=b>>>0; R.c=c>>>0; R.d=d>>>0; return (t>>>0)/4294967296; }
const rint=(R,n)=>Math.floor(rnd(R)*n);
function shuffle(R,a){ for(let i=a.length-1;i>0;i--){ const j=rint(R,i+1); [a[i],a[j]]=[a[j],a[i]]; } return a; }
const randSeed=()=>'GC'+Date.now().toString(36)+Math.floor(Math.random()*1e9).toString(36);
function fnv(arr){ let h=2166136261; for(const v of arr){ const n=v|0; for(let s=0;s<32;s+=8){ h^=(n>>>s)&255; h=Math.imul(h,16777619); } } return (h>>>0).toString(16).padStart(8,'0'); }

// ---------- sizes and shapes ----------
const SIZES={s:[15,17],m:[17,21],l:[19,25],p:[11,13]}; // p: the Silent Step puzzles
const SIZE_NAMES={s:'Small',m:'Medium',l:'Large',p:'Puzzle'};
const SHAPES=['ring','cross','diamond','hourglass','islands'];
const SHAPE_NAMES={ring:'Ring',cross:'Cross',diamond:'Diamond',hourglass:'Hourglass',islands:'Twin Islands'};
// Sweep's shapes, measured on the lattice of nodes
function shapeMask(name,W,H){ const m=new Uint8Array(W*H);
  for(let y=0;y<H;y++) for(let x=0;x<W;x++){ const u=(x+.5)/W*2-1, v=(y+.5)/H*2-1; let on=1;
    if(name==='ring'){ const r=Math.sqrt(u*u+v*v); on=r<=1.08&&r>=.4; }
    else if(name==='diamond') on=Math.abs(u)+Math.abs(v)<=1.12;
    else if(name==='cross') on=Math.abs(u)<=.37||Math.abs(v)<=.37;
    else if(name==='hourglass') on=Math.abs(u)<=Math.abs(v)*.95+.24;
    else if(name==='islands') on=Math.abs(v)>=.3?Math.abs(u)+Math.abs(v)<=1.62:Math.abs(Math.abs(u)-.44)<.12; // two islands, joined by two bridges
    m[y*W+x]=on?1:0; }
  // a node with only one neighbour would be a dead end
  for(let again=true;again;){ again=false; for(let i=0;i<W*H;i++) if(m[i]){ let k=0; for(let d=0;d<4;d++){ const x=i%W+DX[d], y=((i/W)|0)+DY[d]; if(x>=0&&y>=0&&x<W&&y<H&&m[y*W+x]) k++; } if(k<2){ m[i]=0; again=true; } } }
  return largestRegion4(m,W,H); }
function largestRegion4(m,W,H){ const seen=new Int32Array(W*H).fill(-1); let best=-1,bestN=0,id=0;
  for(let i=0;i<W*H;i++){ if(!m[i]||seen[i]>=0) continue; let n=0; const st=[i]; seen[i]=id;
    while(st.length){ const c=st.pop(); n++; const x=c%W, y=(c/W)|0; for(let d=0;d<4;d++){ const nx=x+DX[d], ny=y+DY[d]; if(nx<0||ny<0||nx>=W||ny>=H) continue; const j=ny*W+nx; if(m[j]&&seen[j]<0){ seen[j]=id; st.push(j); } } }
    if(n>bestN){ bestN=n; best=id; } id++; }
  for(let i=0;i<W*H;i++) if(m[i]&&seen[i]!==best) m[i]=0; return m; }

// ---------- the generator ----------
// lk[n]: the open directions of node n, as bits. Every change is mirrored left to right.
function growMaze(R,NC,NR,mask){ const N=NC*NR, lk=new Uint8Array(N), half=Math.ceil(NC/2);
  const nb=(n,d)=>{ const x=n%NC+DX[d], y=((n/NC)|0)+DY[d]; if(x<0||y<0||x>=NC||y>=NR) return -1; const j=y*NC+x; return mask[j]?j:-1; };
  const mir=n=>((n/NC)|0)*NC+(NC-1-n%NC), md=d=>d===1?3:d===3?1:d;
  const open=(n,d)=>{ const j=nb(n,d); if(j<0) return false; lk[n]|=1<<d; lk[j]|=1<<opp(d); const a=mir(n), b=mir(j); lk[a]|=1<<md(d); lk[b]|=1<<opp(md(d)); return true; };
  const deg=n=>{ let k=0; for(let d=0;d<4;d++) if(lk[n]>>d&1) k++; return k; };
  // 1. a maze on the left half (each separate piece of it gets its own; the middle joins them)
  const inHalf=n=>n>=0&&n%NC<half, seen=new Uint8Array(N), order=shuffle(R,[...Array(N).keys()].filter(n=>mask[n]&&inHalf(n)));
  for(const s of order){ if(seen[s]) continue; seen[s]=1; const st=[s]; let last=-1;
    while(st.length){ const n=st[st.length-1], opts=[]; for(let d=0;d<4;d++){ const j=nb(n,d); if(inHalf(j)&&!seen[j]) opts.push(d); }
      if(!opts.length){ st.pop(); last=-1; continue; }
      const d=last>=0&&opts.includes(last)&&rnd(R)<.35?last:opts[rint(R,opts.length)], j=nb(n,d); open(n,d); seen[j]=1; st.push(j); last=d; } }
  // 2. links across the middle
  if(NC%2===0){ const rows=[]; for(let y=0;y<NR;y++) if(mask[y*NC+half-1]&&mask[y*NC+half]) rows.push(y); shuffle(R,rows); const k=Math.min(rows.length,2+rint(R,2)); for(let i=0;i<k;i++) open(rows[i]*NC+half-1,1); }
  // 3. a second way out of every dead end
  for(const n of shuffle(R,[...order])) if(deg(n)<2){ const o=[]; for(let d=0;d<4;d++) if(!(lk[n]>>d&1)&&nb(n,d)>=0) o.push(d); if(!o.length) return null; shuffle(R,o); o.sort((a,b)=>deg(nb(n,a))-deg(nb(n,b))); open(n,o[0]); }
  // 4. no lone links: wherever one corridor is the only way between two parts, open another
  for(let guard=0;guard<40;guard++){ const br=findBridge(lk,NC,N,mask); if(!br) return lk; if(br===1) { // two pieces: join them
      const A=reach(lk,NC,order[0],-1,-1), o=[]; for(let n=0;n<N;n++) if(mask[n]&&A[n]) for(let d=0;d<4;d++){ const j=nb(n,d); if(j>=0&&!A[j]) o.push([n,d]); } if(!o.length) return null; const p=o[rint(R,o.length)]; open(p[0],p[1]); continue; }
    const side=reach(lk,NC,br[0],br[0],br[1]), o=[]; for(let n=0;n<N;n++) if(mask[n]&&side[n]) for(let d=0;d<4;d++){ const j=nb(n,d); if(j>=0&&!side[j]&&!(lk[n]>>d&1)) o.push([n,d]); }
    if(!o.length) return null; const p=o[rint(R,o.length)]; open(p[0],p[1]); }
  return null; }
// nodes reachable from s without using the link (cn, cd)
function reach(lk,NC,s,cn,cd){ const seen=new Uint8Array(lk.length), st=[s]; seen[s]=1; while(st.length){ const n=st.pop(); for(let d=0;d<4;d++) if(lk[n]>>d&1){ const j=n+DX[d]+DY[d]*NC; if((n===cn&&d===cd)||(cn>=0&&j===cn&&d===opp(cd))) continue; if(!seen[j]){ seen[j]=1; st.push(j); } } } return seen; }
// 0: every corridor has another way round · 1: more than one piece · [node, dir]: a lone link
function findBridge(lk,NC,N,mask){ let s=0, cnt=0; for(let n=0;n<N;n++) if(mask[n]){ if(!cnt) s=n; cnt++; }
  const low=new Int32Array(N), num=new Int32Array(N); let t=0, found=0; const st=[[s,-1,0]]; num[s]=low[s]=++t;
  while(st.length){ const f=st[st.length-1], n=f[0]; if(f[2]<4){ const d=f[2]++; if(!(lk[n]>>d&1)||d===f[1]) continue; const j=n+DX[d]+DY[d]*NC; if(num[j]) low[n]=Math.min(low[n],num[j]); else { num[j]=low[j]=++t; st.push([j,opp(d),0]); } }
    else { st.pop(); if(st.length){ const p=st[st.length-1][0]; low[p]=Math.min(low[p],low[n]); if(low[n]>num[p]&&!found) found=[n,f[1]]; } } }
  return t<cnt?1:found; }

// spec: {seed, size, shape, relics, passes, boots, roles, jailer, mino, silent, coins}
// The result is static: open cells, distances between them, and where everything starts. Cells are numbered y*W+x.
function buildDungeon(spec){ const [W,H]=SIZES[spec.size], NC=(W-1)/2, NR=(H-1)/2, mask=spec.shape?shapeMask(spec.shape,NC,NR):new Uint8Array(NC*NR).fill(1);
  for(let tr=0;tr<200;tr++){ const R=rngFrom(spec.seed+'|'+spec.size+'|'+(spec.shape||'')+'|'+tr), lk=growMaze(R,NC,NR,mask); if(!lk) continue; const D=layDungeon(R,spec,W,H,NC,NR,mask,lk); if(D){ D.tries=tr+1; return D; } }
  throw new Error('no dungeon for '+spec.seed); }
function layDungeon(R,spec,W,H,NC,NR,mask,lk){ const open=new Uint8Array(W*H), cell=n=>(2*((n/NC)|0)+1)*W+2*(n%NC)+1;
  for(let n=0;n<NC*NR;n++) if(mask[n]){ const c=cell(n); open[c]=2; for(let d=0;d<4;d++) if(lk[n]>>d&1) open[c+DX[d]+DY[d]*W]=1; }
  for(let c=0;c<W*H;c++) if(open[c]===1&&(c%W)%2===1&&((c/W)|0)%2===1) open[c]=2;
  // no straight corridor longer than 80% of the height
  let run=0; const maxRun=Math.floor(H*.8); for(let x=0;x<W;x++){ run=0; for(let y=0;y<H;y++){ run=open[y*W+x]?run+1:0; if(run>maxRun) return null; } } for(let y=0;y<H;y++){ run=0; for(let x=0;x<W;x++){ run=open[y*W+x]?run+1:0; if(run>maxRun) return null; } }
  const cells=[], ix=new Int16Array(W*H).fill(-1); for(let c=0;c<W*H;c++) if(open[c]){ ix[c]=cells.length; cells.push(c); }
  const step=[-W,1,W,-1], N=cells.length, ex=new Uint8Array(W*H); for(const c of cells) for(let d=0;d<4;d++) if(open[c+step[d]]) ex[c]|=1<<d;
  const dist=new Uint8Array(N*N).fill(255); for(let i=0;i<N;i++){ const q=[cells[i]]; dist[i*N+i]=0; for(let h=0;h<q.length;h++){ const c=q[h], v=dist[i*N+ix[c]]; for(let d=0;d<4;d++) if(ex[c]>>d&1){ const j=c+step[d]; if(dist[i*N+ix[j]]===255){ dist[i*N+ix[j]]=v+1; q.push(j); } } } }
  const D={W,H,open,cells,ix,ex,step,N,dist,nodes:cells.filter(c=>open[c]===2)}; const dd=(a,b)=>dist[ix[a]*N+ix[b]]; const mir=c=>((c/W)|0)*W+(W-1-c%W);
  D.exits=new Uint8Array(W*H); for(const c of cells){ let k=0; for(let d=0;d<4;d++) if(ex[c]>>d&1) k++; D.exits[c]=k; }
  // the stairs: near the bottom, close to the middle
  const low=D.nodes.slice().sort((a,b)=>(Math.abs((a%W)-(W-1)/2)*1.2-((a/W)|0)*1)-(Math.abs((b%W)-(W-1)/2)*1.2-((b/W)|0)*1)); D.stairs=low[rint(R,Math.min(3,low.length))];
  let far=0; for(const c of D.nodes) far=Math.max(far,dd(c,D.stairs));
  // monsters: far from the stairs and apart from each other; a Sleeper lies about halfway
  D.starts=[]; const used=[D.stairs], pick=(lo,hi,gap)=>{ for(let relax=0;relax<8;relax++){ const o=D.nodes.filter(c=>{ const v=dd(c,D.stairs); return v>=far*lo-relax&&v<=far*hi+relax&&used.every(u=>u===D.stairs||dd(u,c)>=gap-relax); }); if(o.length){ const c=o[rint(R,o.length)]; used.push(c); return c; } } return D.nodes[rint(R,D.nodes.length)]; };
  for(const r of spec.roles||[]) D.starts.push(r==='sleeper'?pick(.4,.7,5):pick(.6,1,5));
  D.mino=spec.mino?pick(.7,1,3):-1;
  if(spec.jailer){ // a fixed round through the four corners of the dungeon
    const qs=[[.2,.2],[.8,.2],[.8,.8],[.2,.8]].map(([u,v])=>D.nodes.slice().sort((a,b)=>Math.abs(a%W-u*W)+Math.abs(((a/W)|0)-v*H)-Math.abs(b%W-u*W)-Math.abs(((b/W)|0)-v*H))[0]); D.route=qs; }
  else D.route=null;
  // relics: one per quarter, never beside the stairs
  D.relics=[]; const quart=shuffle(R,[0,1,2,3]); for(let k=0;k<(spec.relics||0);k++){ const q=quart[k%4], o=D.nodes.filter(c=>((c%W)<W/2?0:1)+(((c/W)|0)<H/2?0:2)===q&&!used.includes(c)&&!D.relics.includes(c)&&dd(c,D.stairs)>4); const l=o.length?o:D.nodes.filter(c=>!used.includes(c)&&!D.relics.includes(c)&&dd(c,D.stairs)>4); D.relics.push(l[rint(R,l.length)]); }
  D.boots=-1; if(spec.boots){ const o=D.nodes.filter(c=>!used.includes(c)&&!D.relics.includes(c)&&dd(c,D.stairs)>5); D.boots=o[rint(R,o.length)]; }
  // secret passages: an archway in a wall, always entered upwards, so its opening faces the player. a: the wall cell, c: the corridor cell in front, d: the way in
  D.pass=[]; const arches=[]; for(const c of D.nodes) for(const d of [0]){ const a=c+step[d]; if(open[a]) continue; const x=a%W, y=(a/W)|0; if(x===0||x===W-1) continue; if(c===D.stairs) continue; arches.push({a,c,d}); }
  const taken=new Set(); for(let k=0;k<(spec.passes||0);k++){ const o=arches.filter(e=>!taken.has(e.a)&&![...taken].some(t=>Math.abs(t%W-e.a%W)+Math.abs(((t/W)|0)-((e.a/W)|0))<5)); if(o.length<2) return null; const A=o[rint(R,o.length)], far2=o.filter(e=>e.a!==A.a&&dd(e.c,A.c)>=Math.max(9,far*.5)); if(!far2.length) return null; const B=far2[rint(R,far2.length)]; taken.add(A.a); taken.add(B.a); D.pass.push([A,B]); }
  // gold: on every node (every second corridor cell), and a few more in place of what the relics took
  const no=new Set([D.stairs,D.boots,...D.relics]); D.gold=D.nodes.filter(c=>!no.has(c));
  if(spec.coins){ const o=shuffle(R,D.gold.filter(c=>dd(c,D.stairs)>2)); D.gold=o.slice(0,spec.coins); }
  else { const links=cells.filter(c=>open[c]===1&&c%W<=(W-1)/2); shuffle(R,links); for(let k=0;k<3&&k<links.length;k++){ D.gold.push(links[k]); if(mir(links[k])!==links[k]) D.gold.push(mir(links[k])); } }
  D.gold.sort((a,b)=>a-b); D.far=far; D.walk=walkLen(D); return D; }
// a simple "go to the nearest coin" round with no monsters, then back to the stairs (in cells)
function walkLen(D){ const left=new Set(D.gold); let c=D.stairs, n=0; while(left.size){ let b=-1, bv=1e9; for(const g of left){ const v=D.dist[D.ix[c]*D.N+D.ix[g]]; if(v<bv){ bv=v; b=g; } } let p=c; while(p!==b){ for(let d=0;d<4;d++) if(D.ex[p]>>d&1&&D.dist[D.ix[p+D.step[d]]*D.N+D.ix[b]]<D.dist[D.ix[p]*D.N+D.ix[b]]){ p+=D.step[d]; break; } n++; left.delete(p); } left.delete(b); c=b; } return n+D.dist[D.ix[c]*D.N+D.ix[D.stairs]]; }
const dungeonPrint=D=>fnv([D.W,D.H,D.stairs,...D.open,...D.gold,...D.relics,...D.starts,D.boots,...D.pass.flat().map(e=>e.a)]);
const DCACHE=new Map();
function dungeonFor(spec){ const k=JSON.stringify(spec); let D=DCACHE.get(k); if(!D){ D=buildDungeon(spec); if(DCACHE.size>12) DCACHE.delete(DCACHE.keys().next().value); DCACHE.set(k,D); } return D; }
