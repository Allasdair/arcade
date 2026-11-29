// ===================== Forage engine =====================
// Pure and deterministic: seeded randomness, rounds (finding words, scoring, the modifiers), goals and stars, hints and
// the Daily's grid. No DOM. Needs dict.js, words.js and grid.js (they are concatenated into one script by build.py).

// ---------- seeded RNG (as in Sweep): cyrb128 → sfc32 ----------
function cyrb128(str){ let h1=1779033703,h2=3144134277,h3=1013904242,h4=2773480762;
  for(let i=0,k;i<str.length;i++){ k=str.charCodeAt(i); h1=h2^Math.imul(h1^k,597399067); h2=h3^Math.imul(h2^k,2869860233); h3=h4^Math.imul(h3^k,951274213); h4=h1^Math.imul(h4^k,2716044179); }
  h1=Math.imul(h3^(h1>>>18),597399067); h2=Math.imul(h4^(h2>>>22),2869860233); h3=Math.imul(h1^(h3>>>17),951274213); h4=Math.imul(h2^(h4>>>19),2716044179);
  return [(h1^h2^h3^h4)>>>0,(h2^h1)>>>0,(h3^h1)>>>0,(h4^h1)>>>0]; }
function sfc32(a,b,c,d){ return function(){ a>>>=0;b>>>=0;c>>>=0;d>>>=0; let t=(a+b)|0; a=b^(b>>>9); b=(c+(c<<3))|0; c=(c<<21)|(c>>>11); d=(d+1)|0; t=(t+d)|0; c=(c+t)|0; return (t>>>0)/4294967296; }; }
const rngFor=str=>{ const s=cyrb128(String(str)); return sfc32(s[0],s[1],s[2],s[3]); };
// a fresh random seed for Classic and campaign rounds (no outside requests)
function freshSeed(){ try{ const a=new Uint32Array(4); (globalThis.crypto||{}).getRandomValues(a); return Array.from(a,x=>x.toString(36)).join('.'); }catch(e){ return Date.now().toString(36)+'.'+Math.floor(Math.random()*1e9).toString(36); } }

// ---------- grids, timers and modifiers ----------
const SIZES=[4,5,6];
const DEF_TIME={3:0,4:180,5:180,6:240};
const GOLD_N=3, MOSS_N={4:3,5:5,6:7};
const OG_EVERY=30000, OG_TILES=3, THORN_MS=3000;
// the tiles a level or round needs from the generator
function genSpec(cfg){ const s={n:cfg.n,minLen:cfg.minLen,seedlings:cfg.minLen===2,gold:cfg.gold?GOLD_N:0,moss:cfg.moss?MOSS_N[cfg.n]||4:0};
  if(cfg.floor!=null) s.floor=cfg.floor; if(cfg.ok) s.ok=cfg.ok; return s; }

// ---------- a round ----------
// cfg: {n, minLen (2 Seedlings, 3, or 4 Long roots), time (seconds; 0 untimed), gold, moss, overgrowth, thorns,
//       basket (an invalid word ends the round), seed, goal (campaign), full (Full Basket: the target words)}
// grid: makeGrid()'s result. The round keeps only plain data, so it saves and restores exactly.
function newRound(cfg,grid){ const N=cfg.n*cfg.n;
  return {n:cfg.n,g:grid.g.slice(),gold:(grid.gold||[]).slice(),cov:(grid.cov||new Array(N).fill(0)).slice(),minLen:cfg.minLen||3,time:cfg.time||0,
    overgrowth:!!cfg.overgrowth,thorns:!!cfg.thorns,basket:!!cfg.basket,seed:cfg.seed||'',goal:cfg.goal||null,full:cfg.full||null,
    found:[],bad:0,score:0,pen:0,og:0,ver:0,over:false,won:false,ended:'',sprout:null,hints:0}; }
// the round's solution, cached per grid version (Overgrowth changes letters)
const _sol=new WeakMap();
function solOf(st){ let c=_sol.get(st); if(c&&c.v===st.ver) return c.s; const s=solve(st.g,st.n,st.minLen===2?2:st.minLen); _sol.set(st,{v:st.ver,s}); return s; }
const cmin=st=>Math.max(3,st.minLen);
const foundSet=st=>new Set(st.found.map(f=>f.w));
// time left (ms) on a timed round, given the clock (ms since the first move); Thorns take time off
const timeLeft=(st,ms)=>st.time?Math.max(0,st.time*1000-ms-st.pen):Infinity;
// tracing a path and letting go: the result, and the round updated
// kinds: 'new' (points), 'repeat' (already in the basket), 'invalid' (not a word), 'short' (too short), 'none' (one tile
// or an illegal path; ignored)
function submit(st,path,ms){ if(st.over) return {kind:'none'}; if(!Array.isArray(path)||path.length<1||!pathOk(st.n,path,st.cov)) return {kind:'none'};
  const w=wordOfPath(st.g,path);
  if(path.length<2) return {kind:'none',w};
  if(w.length<st.minLen) return {kind:'short',w};
  const rep=st.found.findIndex(f=>f.w===w); if(rep>=0) return {kind:'repeat',w,i:rep};
  if(!isWord(w)){ st.bad++; let pen=0, ended=false; if(st.thorns&&st.time){ st.pen+=THORN_MS; pen=THORN_MS; } if(st.basket){ st.over=true; st.ended='basket'; ended=true; }
    return {kind:'invalid',w,pen,ended}; }
  const t=tierOf(w), gh=path.filter(i=>st.gold.includes(i)).length, pts=wordPoints(w,t,gh), rare=w.length>=3&&!isCommonTier(t);
  const f={w,p:path.slice(),pts,t,rare:rare?1:0,gold:gh?1:0,at:Math.round(ms||0)}; st.found.push(f); st.score+=pts;
  if(st.sprout&&st.sprout.w===w) st.sprout=null;
  const opened=openMoss(st,path);
  return {kind:'new',w,pts,rare,gold:!!gh,opened,f}; }
// Mossy tiles open when a word uses a tile next to them
function openMoss(st,path){ const adj=adjOf(st.n), o=[]; for(const i of path) for(const j of adj[i]) if(st.cov[j]){ st.cov[j]=0; o.push(j); } if(o.length) st.ver++; return o; }
const covered=st=>st.cov.some(Boolean);
// Overgrowth: every 30 s, 3 tiles that no found word has used change letter. Returns the changed tiles.
function overgrow(st,ms){ if(!st.overgrowth||st.over) return []; const waves=Math.floor(ms/OG_EVERY), changed=[];
  while(st.og<waves){ st.og++; const r=rngFor(st.seed+'|og|'+st.og), used=new Set(st.found.flatMap(f=>f.p));
    let pool=[...Array(st.n*st.n).keys()].filter(i=>!used.has(i)&&!st.cov[i]); if(pool.length<OG_TILES) pool=[...Array(st.n*st.n).keys()].filter(i=>!st.cov[i]&&!changed.includes(i));
    for(let i=pool.length-1;i>0;i--){ const j=Math.floor(r()*(i+1)); [pool[i],pool[j]]=[pool[j],pool[i]]; }
    const pick=pool.slice(0,OG_TILES), cnt={}; for(const k of st.g) cnt[k]=(cnt[k]||0)+1;
    for(const i of pick){ cnt[st.g[i]]--; const keepV=VOWELS.has(st.g[i]); let k, tries=0;
      do{ k=drawLetter(r,cnt,st.n,new Set([st.g[i]])); tries++; }while(VOWELS.has(k)!==keepV&&tries<40);
      st.g[i]=k; cnt[k]=(cnt[k]||0)+1; changed.push(i); }
    st.ver++; }
  return changed; }

// ---------- what's in the grid, for hints, goals and the end of a round ----------
// common words (minLen+, 3+) still to find, with a reachable path (covered tiles avoided) when there is one
function unfoundCommon(st){ const have=foundSet(st), ml=cmin(st), o=[]; for(const [w,x] of solOf(st)) if(isCommonTier(x.t)&&w.length>=ml&&!have.has(w)) o.push([w,x]); return o; }
function roundStats(st){ const sol=solOf(st), ml=cmin(st), have=foundSet(st); let com=0, comPts=0, comFound=0, comFoundPts=0, obscure=0, obscureFound=0, best=null;
  for(const [w,x] of sol){ if(w.length<ml) continue;
    if(isCommonTier(x.t)){ const b=basePoints(w.length); com++; comPts+=b; if(have.has(w)){ comFound++; comFoundPts+=b; } if(!best||b>best.p||(b===best.p&&w<best.w)) best={w,p:b,path:x.p}; }
    else { obscure++; if(have.has(w)) obscureFound++; } }
  // the found points that count toward the grid's percentage: every found word's base points (finds outside the list too)
  let foundPts=0; for(const f of st.found) if(f.w.length>=ml) foundPts+=basePoints(f.w.length);
  return {com,comPts,comFound,comFoundPts,obscure,obscureFound,best,foundPts,pct:comPts?Math.round(Math.min(1,foundPts/comPts)*1000)/10:0}; }
// the percentage of the grid's common points (what the Daily stars and the Classic clear use): the table points of every
// word found (minLen+, no bonuses; finds outside the list count too) against the common words' total, capped at 100
const pctOf=st=>roundStats(st).pct;
// What you missed: every common word not found, longest first, plus how many obscure words were left
function missed(st){ const s=solOf(st), ml=cmin(st), have=foundSet(st), o=[]; let obs=0;
  for(const [w,x] of s){ if(w.length<ml||have.has(w)) continue; if(isCommonTier(x.t)) o.push({w,p:x.p,pts:basePoints(w.length)}); else obs++; }
  o.sort((a,b)=>b.w.length-a.w.length||(a.w<b.w?-1:1)); return {words:o,obscure:obs}; }

// ---------- hints ----------
// Sprout: the first two letters and the length of a common word you haven't found, and its first tile lit.
// Prefers 4-6 letters, then longer, then 3; deterministic per round and hint number.
function hintSprout(st){ const cand=unfoundCommon(st).map(([w])=>({w,p:bestPath(st.g,st.n,w,{covered:st.cov})})).filter(c=>c.p); if(!cand.length) return null;
  const band=w=>w.length>=4&&w.length<=6?0:w.length>6?1:2, b=Math.min(...cand.map(c=>band(c.w))), pool=cand.filter(c=>band(c.w)===b).sort((x,y)=>x.w<y.w?-1:1);
  const r=rngFor(st.seed+'|sprout|'+st.hints), c=pool[Math.floor(r()*pool.length)];
  st.sprout={w:c.w,a:c.w.slice(0,2),n:c.w.length,cell:c.p[0]}; st.hints++; return st.sprout; }
// Scent: the tiles that start at least one unfound common word of 5+ letters
function hintScent(st){ const cells=new Set(); for(const [w] of unfoundCommon(st)){ if(w.length<5) continue; for(const p of findPaths(st.g,st.n,w,st.cov,8)) cells.add(p[0]); }
  if(!cells.size) return null; st.hints++; return [...cells].sort((a,b)=>a-b); }

// ---------- goals (campaign) ----------
// goal: {k:'gather'|'harvest'|'rush'|'long'|'prize'|'basket'|'full', T:[t1,t2,t3], L (long, prize)} or
//       {k:'gathering', parts:[goal, goal]} (two goals at once; a star needs both parts' target)
// For prize, T are times in seconds (0 = any time): the first word of L+ letters found within that time.
function goalValue(st,goal){ const ml=cmin(st), words=st.found.filter(f=>f.w.length>=ml);
  switch(goal.k){ case 'gather': case 'rush': case 'basket': return words.length;
    case 'harvest': return st.score;
    case 'long': return words.filter(f=>f.w.length>=goal.L).length;
    case 'prize': { const f=words.find(f=>f.w.length>=goal.L); return f?f.at:null; }
    case 'full': { const need=new Set(st.full||[]); return words.filter(f=>need.has(f.w)).length; } }
  return 0; }
function goalStars(st,goal){ if(goal.k==='gathering'){ const a=goalStars(st,goal.parts[0]), b=goalStars(st,goal.parts[1]); return a.map((x,i)=>x&&b[i]?1:0); }
  const v=goalValue(st,goal);
  if(goal.k==='prize') return goal.T.map(t=>v!=null&&(!t||v<=t*1000)?1:0);
  if(goal.k==='full'){ const n=(st.full||[]).length||1; return goal.T.map(p=>v>=Math.ceil(n*p/100)?1:0); }
  return goal.T.map(t=>v>=t?1:0); }
// does the round end now (all three stars reached, the prize found, the basket full)
function goalDone(st,goal){ return goalStars(st,goal).every(Boolean); }
// The grid must support the goal: its common words alone reach at least 2.5x the third target
const GOAL_SLACK=2.5;
function goalOk(goal,sol,stats){ if(goal.k==='gathering') return goal.parts.every(p=>goalOk(p,sol,stats));
  const T3=goal.T[2];
  switch(goal.k){ case 'gather': case 'rush': case 'basket': return stats.com>=Math.ceil(GOAL_SLACK*T3);
    case 'harvest': return stats.pts>=Math.ceil(GOAL_SLACK*T3);
    case 'long': return stats.atLeast(goal.L)>=Math.ceil(GOAL_SLACK*T3);
    case 'prize': return stats.atLeast(goal.L)>=Math.ceil(GOAL_SLACK);
    case 'full': return true; }
  return true; }
// Full Basket: every common word of 4+ letters in a small untimed grid; between FULL_MIN and 25 such words
const FULL_CAP=25, FULL_MIN={3:6,4:10};
const fullWords=sol=>[...sol].filter(([w,x])=>isCommonTier(x.t)&&w.length>=4).map(([w])=>w).sort();
function fullOk(n){ return (sol)=>{ const k=fullWords(sol).length; return k>=(FULL_MIN[n]||8)&&k<=FULL_CAP; }; }

// ---------- the Daily ----------
// The same grid for everyone: seeded FRD1|YYYY-MM-DD, with the same generator and floors. By weekday (getUTCDay):
const DAILY_WD=[{n:6,time:240,minLen:4},{n:4,time:180},{n:4,time:120},{n:5,time:180},{n:5,time:180,gold:1},{n:5,time:120},{n:6,time:240}];
const DAILY_STARS=[25,40,55]; // % of the grid's common points
const weekdayOf=date=>{ const [y,m,d]=date.split('-').map(Number); return new Date(Date.UTC(y,m-1,d)).getUTCDay(); };
const dayNum=date=>{ const [y,m,d]=date.split('-').map(Number); return Math.round(Date.UTC(y,m-1,d)/864e5); };
const dateOfNum=n=>new Date(n*864e5).toISOString().slice(0,10);
function dailySpec(date){ const wd=weekdayOf(date), D=DAILY_WD[wd]; return {date,wd,n:D.n,time:D.time,minLen:D.minLen||3,gold:!!D.gold,seed:'FRD1|'+date}; }
const _daily={};
function dailyGrid(date){ if(_daily[date]) return _daily[date]; const D=dailySpec(date); return (_daily[date]=makeGrid(rngFor(D.seed),genSpec(D))); }
const pctStars=pct=>DAILY_STARS.map(p=>pct>=p?1:0);
