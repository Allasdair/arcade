// ===================== Spellsight engine =====================
// Pure and deterministic: marks, consistency, Binding, answer draws, rounds (one word or a Twin spell), hints,
// the Prophecy generator and the Daily word. No DOM. Needs dict.js (isWord) and words.js (POOLS).
const DARK=0, GLIM=1, LIT=2, VEIL=3;
const TRIES={4:6,5:6,6:7,7:7,8:8};
const TIER_NAMES={1:'Common',2:'Standard',3:'Broad'};
const RECENT_MAX=300;

// ---------- seeded RNG (as in Sweep): cyrb128 → sfc32 ----------
function cyrb128(str){ let h1=1779033703,h2=3144134277,h3=1013904242,h4=2773480762;
  for(let i=0,k;i<str.length;i++){ k=str.charCodeAt(i); h1=h2^Math.imul(h1^k,597399067); h2=h3^Math.imul(h2^k,2869860233); h3=h4^Math.imul(h3^k,951274213); h4=h1^Math.imul(h4^k,2716044179); }
  h1=Math.imul(h3^(h1>>>18),597399067); h2=Math.imul(h4^(h2>>>22),2869860233); h3=Math.imul(h1^(h3>>>17),951274213); h4=Math.imul(h2^(h4>>>19),2716044179);
  return [(h1^h2^h3^h4)>>>0,(h2^h1)>>>0,(h3^h1)>>>0,(h4^h1)>>>0]; }
function sfc32(a,b,c,d){ return function(){ a>>>=0;b>>>=0;c>>>=0;d>>>=0; let t=(a+b)|0; a=b^(b>>>9); b=(c+(c<<3))|0; c=(c<<21)|(c>>>11); d=(d+1)|0; t=(t+d)|0; c=(c+t)|0; return (t>>>0)/4294967296; }; }
const rngFor=str=>{ const s=cyrb128(String(str)); return sfc32(s[0],s[1],s[2],s[3]); };
// a fresh random seed for Classic and campaign rounds (no outside requests)
function freshSeed(){ try{ const a=new Uint32Array(4); (globalThis.crypto||{}).getRandomValues(a); return Array.from(a,x=>x.toString(36)).join('.'); }catch(e){ return Date.now().toString(36)+'.'+Math.floor(Math.random()*1e9).toString(36); } }

// ---------- answer pools ----------
const poolSize=(L,tier)=>POOLS[L]?POOLS[L].n[Math.min(3,Math.max(1,tier))-1]:0;
const wordAt=(L,i)=>POOLS[L].s.substr(i*L,L);
const tierOfIdx=(L,i)=>i<POOLS[L].n[0]?1:i<POOLS[L].n[1]?2:3;
function poolWords(L,tier){ const n=poolSize(L,tier), o=new Array(n); for(let i=0;i<n;i++) o[i]=wordAt(L,i); return o; }
// index of an answer word (or -1): each tier's segment is sorted
function answerIndex(w){ const L=w.length, P=POOLS[L]; if(!P) return -1; let lo=0;
  for(const hi0 of P.n){ let a=lo, b=hi0-1; while(a<=b){ const m=(a+b)>>1, x=wordAt(L,m); if(x===w) return m; if(x<w) a=m+1; else b=m-1; } lo=hi0; } return -1; }
// the hardest 10% of a tier (by the bots, tools/grade.js) as a bitset; early campaign levels and the Daily skip them
function isHard(L,tier,i){ const b=typeof HARD!=='undefined'&&HARD[L+'|'+tier]; if(!b) return false; const k=i>>3; return k<b.length&&((b.charCodeAt(k)>>(i&7))&1)===1; }

// ---------- marks ----------
// The standard two-pass rule: first every Lit, then Glimmer only as many times as the letter is still unaccounted
// for in the answer. Extra copies are Dark.
function mark(guess,answer){ const L=guess.length, m=new Array(L).fill(DARK), left={};
  for(let i=0;i<L;i++){ if(guess[i]===answer[i]) m[i]=LIT; else left[answer[i]]=(left[answer[i]]||0)+1; }
  for(let i=0;i<L;i++){ if(m[i]===LIT) continue; const c=guess[i]; if(left[c]>0){ m[i]=GLIM; left[c]--; } }
  return m; }
const allLit=m=>!!m&&m.every(x=>x===LIT);
// the marks a player sees (a veiled position shows nothing until the word is solved)
const shown=(m,veil)=>veil>=0&&!allLit(m)?m.map((x,i)=>i===veil?VEIL:x):m;
// does word fit every mark so far? history: [{g, m}] with VEIL meaning "unknown"
function consistent(word,history){ for(const h of history){ const m=mark(h.g,word);
    for(let i=0;i<m.length;i++){ if(h.m[i]!==VEIL&&h.m[i]!==m[i]) return false; } } return true; }
// Binding: every guess uses all revealed letters. Lit letters stay put; Glimmer letters must appear (as many times as
// they have been revealed). Returns null if the guess is allowed, or the first rule it breaks.
function bindingRules(history){ const lit={}, need={};
  for(const h of history){ const cnt={};
    h.m.forEach((x,i)=>{ if(x===LIT){ lit[i]=h.g[i]; cnt[h.g[i]]=(cnt[h.g[i]]||0)+1; } else if(x===GLIM) cnt[h.g[i]]=(cnt[h.g[i]]||0)+1; });
    for(const c in cnt) need[c]=Math.max(need[c]||0,cnt[c]); }
  return {lit,need}; }
// fast test against precomputed rules (the bots use it)
function bindingOk(guess,R){ for(const i in R.lit) if(guess[i]!==R.lit[i]) return false;
  for(const c in R.need){ let n=0; for(const x of guess) if(x===c) n++; if(n<R.need[c]) return false; } return true; }
function bindingCheck(guess,history){ if(!history.length) return null; const {lit,need}=bindingRules(history);
  for(const i of Object.keys(lit).map(Number).sort((a,b)=>a-b)) if(guess[i]!==lit[i]) return {kind:'lit',pos:i,letter:lit[i]};
  for(const c of Object.keys(need).sort()){ let n=0; for(const x of guess) if(x===c) n++; if(n<need[c]) return {kind:'need',letter:c,count:need[c]}; }
  return null; }

// ---------- drawing answers ----------
// a random word from the pool (index < size), skipping the recent list and, if asked, the hardest 10%.
// If the pool is nearly used up, the oldest recent words become allowed again first.
function pickAnswer(rng,L,tier,recent,opts){ const n=poolSize(L,tier), o=opts||{}, skip=new Set(o.avoid||[]);
  const ok=i=>!skip.has(i)&&!(o.guard&&isHard(L,tier,i));
  const rec=(recent||[]).slice();
  for(;;){ const R=new Set(rec); let free=0; for(let i=0;i<n;i++) if(ok(i)&&!R.has(i)) free++;
    if(free>=Math.min(40,n)||!rec.length){ if(!free) return Math.floor(rng()*n); let k=Math.floor(rng()*free); for(let i=0;i<n;i++) if(ok(i)&&!R.has(i)){ if(!k--) return i; } }
    rec.splice(0,Math.max(1,rec.length>>2)); } }
// remember a drawn answer: the last RECENT_MAX per length, across Classic and campaign
function noteRecent(recent,i){ const r=recent.filter(x=>x!==i); r.push(i); while(r.length>RECENT_MAX) r.shift(); return r; }

// ---------- a round ----------
// cfg: {L, tries, tier, ans:[index…] (one, or two for a Twin spell), seed, binding, veil (position or -1),
//       given:[words] (Prophecy rows, not counted as tries), omen:word (the first try, made for you)}
// The answers are stored as scrambled indexes, not as text (an offline game: this only stops a casual peek).
const saltOf=seed=>cyrb128('SSX|'+seed)[1]&0xffff;
function newRound(cfg){ const salt=saltOf(cfg.seed);
  const st={v:1,L:cfg.L,tries:cfg.tries,tier:cfg.tier,seed:cfg.seed,a:cfg.ans.map(i=>i^salt),binding:!!cfg.binding,veil:cfg.veil==null?-1:cfg.veil,
    given:[],rows:[],solved:cfg.ans.map(()=>-1),over:false,won:false,rev:[],dis:[]};
  for(const g of cfg.given||[]) st.given.push({g,m:answers(st).map(a=>mark(g,a))});
  if(cfg.omen) applyGuess(st,cfg.omen,true);
  return st; }
const answers=st=>{ const salt=saltOf(st.seed); return st.a.map(x=>wordAt(st.L,x^salt)); };
const answerIdx=st=>{ const salt=saltOf(st.seed); return st.a.map(x=>x^salt); };
const triesUsed=st=>st.rows.length;
const triesLeft=st=>st.tries-st.rows.length;
// what the player can see for answer k: the given rows and the tries, with the veil applied
function historyFor(st,k){ const h=[]; for(const r of st.given) h.push({g:r.g,m:shown(r.m[k],st.veil)});
  for(let j=0;j<st.rows.length;j++){ const r=st.rows[j]; if(r.m[k]) h.push({g:r.g,m:shown(r.m[k],st.veil)}); } return h; }
// Binding follows the first unsolved word (in a Twin spell the two words could ask for different letters in a place)
function bindingTarget(st){ const k=st.solved.findIndex(x=>x<0); return k<0?0:k; }
// check a guess without playing it: null if fine, else {why:'short'|'invalid'|'binding', …}
function checkGuess(st,word){ const w=String(word||'').toUpperCase();
  if(w.length!==st.L) return {why:'short'};
  if(!isWord(w)) return {why:'invalid'};
  if(st.binding){ const b=bindingCheck(w,historyFor(st,bindingTarget(st))); if(b) return Object.assign({why:'binding'},b); }
  return null; }
// play a guess. An invalid guess uses no try.
function guess(st,word){ if(st.over) return {ok:false,why:'over'}; const w=String(word||'').toUpperCase(), bad=checkGuess(st,w);
  if(bad) return Object.assign({ok:false},bad); return applyGuess(st,w,false); }
function applyGuess(st,w,omen){ const A=answers(st), m=A.map((a,k)=>st.solved[k]>=0?null:mark(w,a)), solvedNow=[];
  st.rows.push({g:w,m,omen:omen||undefined}); const n=st.rows.length;
  m.forEach((x,k)=>{ if(x&&allLit(x)){ st.solved[k]=n; solvedNow.push(k); } });
  if(st.solved.every(x=>x>=0)){ st.over=true; st.won=true; } else if(n>=st.tries){ st.over=true; st.won=false; }
  return {ok:true,marks:m,solvedNow,over:st.over,won:st.won}; }
// the keyboard: each letter's best mark so far for answer k (Lit beats Glimmer beats Dark), -1 = unknown.
// A veiled position adds nothing; dispelled letters show as Dark.
function keyMarks(st,k){ const o={}; const put=(c,x)=>{ if(x===VEIL) return; if(o[c]==null||x>o[c]) o[c]=x; };
  for(const h of historyFor(st,k)) h.m.forEach((x,i)=>put(h.g[i],x));
  for(const c of st.dis) put(c,DARK); return o; }
// the best mark over every word still to solve (a Twin spell keyboard shows both halves separately)
function letterInAnswers(st,c){ return answers(st).some((a,k)=>st.solved[k]<0&&a.includes(c)); }

// ---------- hints ----------
// Reveal: one letter in its right place, on the first unsolved word, at a place not already Lit or revealed.
function hintReveal(st){ const A=answers(st), k=bindingTarget(st), known=new Set();
  for(const h of historyFor(st,k)) h.m.forEach((x,i)=>{ if(x===LIT) known.add(i); });
  for(const r of st.rev) if(r.k===k) known.add(r.p);
  const free=[]; for(let i=0;i<st.L;i++) if(!known.has(i)) free.push(i); if(free.length<=1) return null;
  const r=rngFor(st.seed+'|rev|'+st.rev.length), p=free[Math.floor(r()*free.length)], o={k,p,c:A[k][p]}; st.rev.push(o); return o; }
// Dispel: up to five letters on the keyboard marked Dark (in no word still to solve, and not yet known)
function hintDispel(st){ const known={}; st.solved.forEach((s,k)=>{ if(s<0) Object.assign(known,keyMarks(st,k)); });
  const free=[]; for(let i=0;i<26;i++){ const c=String.fromCharCode(65+i); if(known[c]==null&&!st.dis.includes(c)&&!letterInAnswers(st,c)) free.push(c); }
  if(!free.length) return null; const r=rngFor(st.seed+'|dis|'+st.dis.length), out=[];
  while(out.length<5&&free.length) out.push(free.splice(Math.floor(r()*free.length),1)[0]);
  st.dis.push(...out); return out; }

// ---------- the Prophecy (campaign level 10) ----------
// Two or three guesses already made, with their marks, that leave exactly one word of the level's pool: pure deduction.
// No given row may be the answer, have more than L-2 Lit stones, or repeat a row. Random every attempt.
function prophecy(rng,L,tier,ansIdx){ const n=poolSize(L,tier), P=poolWords(L,tier), A=wordAt(L,ansIdx), C=poolSize(L,1);
  const fits=(rows)=>{ let c=0; for(const w of P){ if(consistent(w,rows)){ c++; if(c>1) return c; } } return c; };
  const okRow=g=>{ if(g===A) return false; const m=mark(g,A); return m.filter(x=>x===LIT).length<=L-2; };
  for(let tryN=0;tryN<400;tryN++){ const rows=[];
    while(rows.length<2){ const g=wordAt(L,Math.floor(rng()*C)); if(okRow(g)&&!rows.some(r=>r.g===g)) rows.push({g,m:mark(g,A)}); }
    let left=P.filter(w=>consistent(w,rows)); if(left.length===1) return rows.map(r=>r.g);
    if(left.length>60||left.length<2) continue;
    // a third row that leaves exactly one word: search a sample of common words
    for(let k=0;k<300;k++){ const g=wordAt(L,Math.floor(rng()*C)); if(!okRow(g)||rows.some(r=>r.g===g)) continue; const m=mark(g,A);
      let c=0; for(const w of left){ const mm=mark(g,w); if(mm.every((x,i)=>x===m[i])){ c++; if(c>1) break; } }
      if(c===1) return [...rows.map(r=>r.g),g]; } }
  return null; }

// ---------- the Daily ----------
// The same word for everyone: SSD1|YYYY-MM-DD. Lengths by weekday; each length's Daily pool (Common, the hardest 10%
// removed) is shuffled once per year (seed SSD1|YYYY|L), and the n-th day of the year with that length takes the n-th
// word, so a Daily word never repeats within a year.
const DAILY_WD=[{L:8},{L:5},{L:5},{L:6},{L:6},{L:7},{L:7,binding:true}]; // index = getUTCDay(): 0 Sunday … 6 Saturday
const weekdayOf=date=>{ const [y,m,d]=date.split('-').map(Number); return new Date(Date.UTC(y,m-1,d)).getUTCDay(); };
const dayNum=date=>{ const [y,m,d]=date.split('-').map(Number); return Math.round(Date.UTC(y,m-1,d)/864e5); };
const dateOfNum=n=>new Date(n*864e5).toISOString().slice(0,10);
const _dpool={};
function dailyPool(L,year){ const key=L+'|'+year; if(_dpool[key]) return _dpool[key]; const n=poolSize(L,1), ids=[];
  for(let i=0;i<n;i++) if(!isHard(L,1,i)) ids.push(i);
  const r=rngFor('SSD1|'+year+'|'+L); for(let i=ids.length-1;i>0;i--){ const j=Math.floor(r()*(i+1)); [ids[i],ids[j]]=[ids[j],ids[i]]; }
  return (_dpool[key]=ids); }
function dailySpec(date){ const wd=weekdayOf(date), D=DAILY_WD[wd], y=+date.slice(0,4), L=D.L;
  let k=0; for(let n=dayNum(y+'-01-01');n<dayNum(date);n++) if(DAILY_WD[weekdayOf(dateOfNum(n))].L===L) k++;
  const pool=dailyPool(L,y); return {date,wd,L,binding:!!D.binding,tries:TRIES[L],ans:pool[k%pool.length],seed:'SSD1|'+date}; }
const dailyWord=date=>wordAt(dailySpec(date).L,dailySpec(date).ans);
