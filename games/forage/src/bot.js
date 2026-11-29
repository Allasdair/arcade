// ===================== Forage bot =====================
// The casual bot: it finds words from the grid's common list, favouring short and very common words, at a human pace
// (one word every few seconds, slower for longer words and as the easy words run out), and misses some on purpose. It
// plays through the real engine (submit, Mossy tiles, Overgrowth, Thorns), so its rounds count exactly as a player's.
// Its speed and miss rate live in one constant, BOT. It sets every campaign target (tools/grade.js) and checks the
// Daily and Classic percentages. Used for grading only; the page never runs it.
const BOT={
  know:{1:.72,2:.36},   // chance the bot "knows" (will ever spot) a Common / Standard word of 3 letters ...
  fall:.9,              // ... times this per extra letter (long words are spotted less often)
  pace:5.2,             // seconds per word, plus
  perLetter:1.4,        // seconds per letter over 3, plus
  longSpot:2.5,         // seconds per letter over 5 (long words take longer to spot), plus
  scarce:14,            // seconds / sqrt(known words left): searching gets slower as the easy words run out
  jitter:[.6,1.5],      // each word's time is multiplied by a random factor in this range
  invalid:.05,          // chance, per word, of an invalid try first (Thorns cost time; Basket ends the round)
  basketInvalid:.012,   // in a Basket level the bot is careful
  untimedKnow:1.35,     // untimed rounds (Full Basket): more time to look, so more words are spotted (capped at .95)
  focus:2.5,              // weight on words that count toward the goal (long words for Long stems and Prize find)
  untimed:420};         // seconds the bot plays an untimed round (Full Basket) before stopping
// one bot round: cfg as for newRound, grid from makeGrid, rng. Returns the finished round.
function botPlay(cfg,grid,rng,o){ o=o||{}; const st=newRound(cfg,grid), seen=new Map(), goal=cfg.goal, gl=goal&&(goal.k==='long'||goal.k==='prize')?goal.L:
    goal&&goal.k==='gathering'?(goal.parts.find(p=>p.k==='long')||{}).L:0;
  const lim=(cfg.time||BOT.untimed)*1000, inv=cfg.basket?BOT.basketInvalid:BOT.invalid;
  const knows=w=>{ if(seen.has(w)) return seen.get(w); const t=tierOf(w), p=Math.min(.95,(BOT.know[t]||0)*Math.pow(BOT.fall,Math.max(0,w.length-3))*(cfg.time?1:BOT.untimedKnow)), k=rng()<p; seen.set(w,k); return k; };
  let ms=0; const cache={v:-1,sol:null};
  for(let guard=0;guard<400&&!st.over;guard++){
    overgrow(st,ms);
    if(cache.v!==st.ver){ cache.v=st.ver; cache.sol=covered(st)?solve(st.g,st.n,cmin(st),st.cov):solOf(st); }
    const have=foundSet(st), cand=[]; for(const [w,x] of cache.sol) if(w.length>=cmin(st)&&isCommonTier(x.t)&&!have.has(w)&&knows(w)) cand.push({w,p:x.p});
    if(!cand.length) break;
    const wt=c=>(tierOf(c.w)===1?3:1)*Math.pow(.72,c.w.length-3)*(gl&&c.w.length>=gl?BOT.focus*Math.pow(1.6,c.w.length-3):1);
    let tot=0; for(const c of cand) tot+=wt(c); let x=rng()*tot, pick=cand[0]; for(const c of cand){ x-=wt(c); if(x<=0){ pick=c; break; } }
    const L=pick.w.length, J=BOT.jitter, dt=1000*(BOT.pace+BOT.perLetter*Math.max(0,L-3)+BOT.longSpot*Math.max(0,L-5)+BOT.scarce/Math.sqrt(cand.length))*(J[0]+rng()*(J[1]-J[0]));
    if(ms+dt>lim||(st.time&&timeLeft(st,ms+dt)<=0)) break;
    ms+=dt;
    if(rng()<inv){ // an invalid try: a real non-word traced on the grid if one exists, else counted directly
      st.bad++; if(st.thorns&&st.time) st.pen+=THORN_MS; if(st.basket){ st.over=true; st.ended='basket'; break; } }
    submit(st,pick.p,ms);
    if(goal&&o.stopAtGoal!==false&&(goal.k==='prize'?goalValue(st,goal)!=null:goal.k==='full'?goalValue(st,goal)>=(st.full||[]).length:false)) break; }
  st.botMs=ms; return st; }
