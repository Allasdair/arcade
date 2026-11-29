// ===================== Forage grids =====================
// The letter bag (our own weights, not any board game's dice), the balance rules, the grid solver (a depth-first walk
// through the DAWG), path finding for typed words, and the generator with its floors and goal checks.
// Pure and deterministic. Needs dict.js (dawg, dEdge) and words.js (tierAt). A grid is an array of letter codes,
// 0-25, row by row; code 16 (Q) is the Qu tile and spells two letters.
const QU=16, A_=65;
const VOWELS=new Set([0,4,8,14,20]); // A E I O U
// The bag: roughly how often each letter appears in English words (weights per 1000), in one table.
const BAG={A:84,B:20,C:42,D:34,E:112,F:16,G:26,H:27,I:76,J:2,K:10,L:55,M:29,N:66,O:70,P:30,Q:3,R:74,S:62,T:69,U:35,V:10,W:12,X:3,Y:16,Z:3};
const RARE=new Set([9,10,16,23,25]); // J K Q(u) X Z
const BAG_W=Object.keys(BAG).map(c=>BAG[c]), BAG_T=BAG_W.reduce((a,b)=>a+b,0);
// The balance rules: about 35-45% vowels, at most two of any rare letter, at most one Qu, no letter more than 3 times on
// 4x4 (4 on 5x5, 5 on 6x6).
const MAXSAME={3:2,4:3,5:4,6:5};
const VOWEL_RANGE=[.35,.45];
// Floors: a grid needs at least this many valid words (3+ letters) or it is drawn again.
const FLOOR={4:60,5:150,6:300};
const letterOf=k=>k===QU?'Qu':String.fromCharCode(A_+k);
const spell=k=>k===QU?'QU':String.fromCharCode(A_+k);
const wordOfPath=(g,p)=>p.map(i=>spell(g[i])).join('');
// letters a word counts (Qu counts as two)
const wordLen=w=>w.length;

// ---------- adjacency: 8 directions ----------
const _adj={};
function adjOf(n){ if(_adj[n]) return _adj[n]; const a=[];
  for(let r=0;r<n;r++) for(let c=0;c<n;c++){ const o=[]; for(let dr=-1;dr<=1;dr++) for(let dc=-1;dc<=1;dc++){ if(!dr&&!dc) continue; const R=r+dr, C=c+dc; if(R>=0&&R<n&&C>=0&&C<n) o.push(R*n+C); } a.push(o); }
  return (_adj[n]=a); }
const touching=(n,i,j)=>i!==j&&Math.abs((i/n|0)-(j/n|0))<=1&&Math.abs(i%n-j%n)<=1;
// is a path legal: touching steps, no tile twice, no covered tile
function pathOk(n,p,covered){ const seen=new Set(); for(let k=0;k<p.length;k++){ const i=p[k]; if(i<0||i>=n*n||seen.has(i)||(covered&&covered[i])) return false; seen.add(i); if(k&&!touching(n,p[k-1],i)) return false; } return p.length>0; }

// ---------- drawing letters ----------
function drawLetter(rng,count,n,avoid){ const mx=MAXSAME[n]||5;
  for(let tries=0;tries<200;tries++){ let x=rng()*BAG_T, k=0; while(x>=BAG_W[k]){ x-=BAG_W[k]; k++; } if(k>25) k=25;
    if(avoid&&avoid.has(k)) continue;
    const c=count[k]||0; if(c>=mx) continue; if(RARE.has(k)&&c>=(k===QU?1:2)) continue; return k; }
  return 4; }
function balanced(g,n){ const cnt={}; let v=0; for(const k of g){ cnt[k]=(cnt[k]||0)+1; if(VOWELS.has(k)) v++; }
  const f=v/g.length, mx=MAXSAME[n]||5; if(f<VOWEL_RANGE[0]-1e-9||f>VOWEL_RANGE[1]+1e-9) return false;
  for(const k in cnt){ const c=cnt[k], kk=+k; if(c>mx) return false; if(RARE.has(kk)&&c>(kk===QU?1:2)) return false; } return true; }
// one balanced grid straight from the bag (redraws until the rules hold)
function drawGrid(rng,n){ const N=n*n, lo=Math.ceil(VOWEL_RANGE[0]*N), hi=Math.floor(VOWEL_RANGE[1]*N);
  for(let t=0;t<500;t++){ const g=[], cnt={}; for(let i=0;i<N;i++){ const k=drawLetter(rng,cnt,n); g.push(k); cnt[k]=(cnt[k]||0)+1; }
    let v=g.filter(k=>VOWELS.has(k)).length;
    // nudge the vowel share into range by redrawing random tiles as vowels or consonants
    for(let fix=0;fix<N*2&&(v<lo||v>hi);fix++){ const i=Math.floor(rng()*N), isV=VOWELS.has(g[i]); if(v<lo&&isV||v>hi&&!isV) continue;
      cnt[g[i]]--; const want=v<lo; let k, tries=0; do{ k=drawLetter(rng,cnt,n); tries++; }while(VOWELS.has(k)!==want&&tries<60);
      if(VOWELS.has(k)!==want){ cnt[g[i]]++; continue; } g[i]=k; cnt[k]=(cnt[k]||0)+1; v+=want?1:-1; }
    if(balanced(g,n)) return g; }
  return Array.from({length:N},(_,i)=>[0,4,19,18,17,13,14,8][i%8]); }

// ---------- the solver ----------
// Every valid word in the grid (minLen and longer), each with one path and its rank (dict.js) and tier (words.js).
// covered: optional array of truthy for tiles that can't be used. Returns Map word -> {p:[cells], r:rank, t:tier}.
function solve(g,n,minLen,covered){ const D=DAWG||dawg(), adj=adjOf(n), N=n*n, out=new Map(), used=new Uint8Array(N), path=[], chars=[];
  const L=D.L, F=D.F, C=D.C, P=D.P, ml=minLen||3;
  const edge=(node,k)=>{ if(!node) return -1; for(let i=node;;i++){ const l=L[i]; if(l===k) return i; if(l>k||(F[i]&2)) return -1; } };
  // go(cell, node, rank, lastFinal)
  const go=(cell,node,r,lf)=>{ const k=g[cell]; let e=edge(node,k); if(e<0) return; r+=(lf?1:0)+P[e]; let fin=F[e]&1, nd=C[e];
    chars.push(k===QU?'QU':String.fromCharCode(A_+k));
    if(k===QU){ const e2=edge(nd,20); if(e2<0){ chars.pop(); return; } r+=(fin?1:0)+P[e2]; fin=F[e2]&1; nd=C[e2]; }
    used[cell]=1; path.push(cell);
    if(fin){ const w=chars.join(''); if(w.length>=ml&&!out.has(w)) out.set(w,{p:path.slice(),r,t:tierAt(r)}); }
    if(nd) for(const j of adj[cell]) if(!used[j]&&!(covered&&covered[j])) go(j,nd,r,fin);
    used[cell]=0; path.pop(); chars.pop(); };
  for(let i=0;i<N;i++) if(!(covered&&covered[i])) go(i,D.root,0,0);
  return out; }
// the common words (tiers 1-2) in a solution, as [word, info] pairs
const commonOf=sol=>[...sol].filter(([,x])=>x.t===1||x.t===2);
const isCommonTier=t=>t===1||t===2;

// ---------- typed words: find a path that spells the word (or a prefix of it) ----------
// prefer: paths through more golden tiles, then through more covered-neighbour (moss-opening) tiles, then the first in
// reading order of start cell; 'from' (a partial path) is kept when it can be extended.
function findPaths(g,n,word,covered,limit){ const W=String(word||'').toUpperCase(), adj=adjOf(n), N=n*n, out=[], used=new Uint8Array(N), path=[]; if(!W) return out;
  const go=(cell,at)=>{ if(out.length>=(limit||64)) return; const k=g[cell], s=spell(k); if(W.substr(at,s.length)!==s){ if(!(k===QU&&W.length===at+1&&W[at]==='Q')) return; }
    used[cell]=1; path.push(cell); const nx=at+s.length;
    if(nx>=W.length) out.push(path.slice()); else for(const j of adj[cell]) if(!used[j]&&!(covered&&covered[j])) go(j,nx);
    used[cell]=0; path.pop(); };
  for(let i=0;i<N;i++) if(!(covered&&covered[i])) go(i,0);
  return out; }
function bestPath(g,n,word,o){ o=o||{}; const ps=findPaths(g,n,word,o.covered,200); if(!ps.length) return null; const gold=new Set(o.gold||[]);
  const pref=o.from&&o.from.length?o.from:null;
  const score=p=>{ let s=0; for(const i of p) if(gold.has(i)) s+=100; if(pref){ let k=0; while(k<pref.length&&k<p.length&&pref[k]===p[k]) k++; s+=k*1000; } return s; };
  let best=ps[0], bs=score(best); for(const p of ps){ const s=score(p); if(s>bs){ best=p; bs=s; } } return best; }

// ---------- scoring (one table) ----------
const SCORE={2:1,3:1,4:2,5:4,6:6,7:9,8:12};
const basePoints=L=>L<2?0:L<=8?SCORE[L]:12+3*(L-8);
// a word's points: the table, +1 for a rare find (3+ letters, not on the common list), doubled by a golden stone
function wordPoints(w,tier,goldHits){ const L=w.length; let p=basePoints(L); if(L>=3&&!isCommonTier(tier)) p+=1; if(goldHits) p*=2; return p; }
// the grid's common points: what every common word of minLen+ letters is worth (no bonuses)
function commonPoints(sol,minLen){ let s=0; for(const [w,x] of sol) if(isCommonTier(x.t)&&w.length>=(minLen||3)) s+=basePoints(w.length); return s; }

// ---------- grid statistics, for floors and goals ----------
function gridStats(sol,minLen){ const ml=Math.max(3,minLen||3); let all=0, com=0, pts=0; const longC={}, best={w:'',p:0};
  for(const [w,x] of sol){ if(w.length<ml) continue; all++; if(!isCommonTier(x.t)) continue; com++; const b=basePoints(w.length); pts+=b; longC[w.length]=(longC[w.length]||0)+1;
    if(b>best.p||(b===best.p&&w<best.w)) { best.w=w; best.p=b; } }
  const atLeast=L=>{ let s=0; for(const k in longC) if(+k>=L) s+=longC[k]; return s; };
  return {all,com,pts,atLeast,best}; }

// ---------- the generator ----------
// spec: {n, minLen (3 or 4; 2 counts as 3 for the floor), floor (default FLOOR[n]), ok(sol, stats) -> extra goal check,
//        gold (number of golden stones), moss (number of covered tiles), max (attempts before giving up the checks)}
// Draws balanced grids until one passes its floor and its goal check. Deterministic for a given rng.
// A generator function, so the page can run it in ~8 ms slices per frame; makeGrid() runs it to the end.
function* gridSteps(rng,spec){ const n=spec.n, ml=Math.max(3,spec.minLen||3), floor=spec.floor!=null?spec.floor:(FLOOR[n]||0), max=spec.max||4000;
  let tries=0, g=null, sol=null, st=null;
  for(;;){ tries++; g=drawGrid(rng,n); sol=solve(g,n,spec.seedlings?2:ml); st=gridStats(sol,ml);
    if(st.all>=floor&&(!spec.ok||spec.ok(sol,st,g))) break;
    if(tries>=max){ break; } // never reached in practice (tests check the rates); keeps a page from hanging
    yield tries; }
  const N=n*n, gold=[], cov=new Array(N).fill(0);
  if(spec.gold){ const pick=[...Array(N).keys()]; for(let i=pick.length-1;i>0;i--){ const j=Math.floor(rng()*(i+1)); [pick[i],pick[j]]=[pick[j],pick[i]]; } gold.push(...pick.slice(0,spec.gold).sort((a,b)=>a-b)); }
  if(spec.moss){ const adj=adjOf(n); let left=spec.moss, guard=0;
    while(left>0&&guard++<500){ const i=Math.floor(rng()*N); if(cov[i]||gold.includes(i)) continue;
      if(adj[i].filter(j=>!cov[j]).length<3) continue; if(adj[i].some(j=>cov[j]&&adj[j].filter(x=>!cov[x]&&x!==i).length<3)) continue; cov[i]=1; left--; } }
  return {g,sol,stats:st,tries,gold,cov}; }
function makeGrid(rng,spec){ const it=gridSteps(rng,spec); for(;;){ const r=it.next(); if(r.done) return r.value; } }
