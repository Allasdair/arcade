// Spellsight tests: node tests/run.js   (QUICK=1 for fewer random cases)
const fs=require('fs'), path=require('path');
const {load,ok,eq,res}=require('./lib.js');
const QUICK=!!process.env.QUICK;
const ROOT=path.join(__dirname,'..'), SRC=path.join(ROOT,'src');
const X=load();
const {mark,consistent,bindingCheck,LIT,GLIM,DARK,VEIL}=X;
const t0=Date.now();
const sec=n=>console.log(`- ${n}`);
const R=X.rngFor('tests');

// ---------- marks ----------
sec('marks');
const M=s=>[...s].map(c=>({L:LIT,G:GLIM,D:DARK})[c]);
const TABLE=[['SPEED','ABIDE','DDGDG'],['EERIE','THEME','GDDDL'],['LLAMA','HELLO','GGDDD'],['HELLO','LLAMA','DDGGD'],['ALLOT','LLAMA','GLGDD'],
 ['ROBOT','FLOOR','GGDLD'],['ABBEY','KEBAB','GGLGD'],['SASSY','ASSES','GGLGD'],['CRANE','CRANE','LLLLL'],['GEESE','EERIE','DLGDL'],['MAMMA','MAXIM','LLGDD'],
 ['LEVEL','EVENT','DGGGD'],['ERROR','RARER','GGLDL'],['BOOKS','OBOES','GGLDL'],['TOTTER','TATTOO','LGLLDD'],['BANANAS','ANANASB','GGGGGGG']];
for(const [g,a,want] of TABLE) eq(mark(g,a),M(want),`mark ${g} vs ${a}`);
// against an independent reference (count-based) on random pairs
function refMark(g,a){ const L=g.length, out=Array(L).fill(DARK), used=Array(L).fill(false);
  for(let i=0;i<L;i++) if(g[i]===a[i]){ out[i]=LIT; used[i]=true; }
  for(let i=0;i<L;i++){ if(out[i]===LIT) continue; for(let j=0;j<L;j++) if(!used[j]&&a[j]===g[i]){ used[j]=true; out[i]=GLIM; break; } } return out; }
for(let n=0;n<(QUICK?3000:30000);n++){ const L=4+Math.floor(R()*5), p=X.poolSize(L,3), g=X.wordAt(L,Math.floor(R()*p)), a=X.wordAt(L,Math.floor(R()*p));
  const m=mark(g,a), r=refMark(g,a); if(JSON.stringify(m)!==JSON.stringify(r)){ ok(false,`mark ${g} ${a}`); break; } }
// small alphabets make lots of repeats
for(let n=0;n<(QUICK?3000:20000);n++){ const L=5, w=()=>Array.from({length:L},()=>'AB C'[Math.floor(R()*3)].replace(' ','C')).join(''); const g=w(), a=w();
  if(JSON.stringify(mark(g,a))!==JSON.stringify(refMark(g,a))){ ok(false,`mark small ${g} ${a}`); break; } }
ok(true,'mark matches the reference');
eq(X.shown(mark('SALTER','LAMEST'),3),[GLIM,LIT,GLIM,VEIL,GLIM,DARK],'veil hides one place');
eq(X.shown(mark('LAMEST','LAMEST'),3),[LIT,LIT,LIT,LIT,LIT,LIT],'veil lifts when solved');

// ---------- consistency and Binding ----------
sec('consistency and Binding');
{ const P=X.poolWords(5,1); for(let n=0;n<(QUICK?200:1500);n++){ const a=P[Math.floor(R()*P.length)], h=[]; for(let k=0;k<3;k++){ const g=P[Math.floor(R()*P.length)]; h.push({g,m:mark(g,a)}); }
    if(!consistent(a,h)){ ok(false,'answer fits its own marks'); break; }
    const w=P[Math.floor(R()*P.length)], want=h.every(x=>JSON.stringify(mark(x.g,w))===JSON.stringify(x.m)); if(consistent(w,h)!==want){ ok(false,`consistent ${w}`); break; } }
  ok(true,'consistent() agrees with re-marking');
  const hv=[{g:'SALTE',m:[VEIL,LIT,DARK,DARK,DARK]}]; ok(consistent('BASIC',hv)&&consistent('MAJOR',hv),'a veiled place is ignored'); }
{ const h=[{g:'CRANE',m:mark('CRANE','TRAIN')}]; // R lit, A lit, N glimmers
  eq(bindingCheck('TRAIN',h),null,'binding: the answer is allowed');
  eq(bindingCheck('BRAND',h),null,'binding: keeps R and A, uses N');
  eq(bindingCheck('BEARD',h),{kind:'lit',pos:1,letter:'R'},'binding: Lit letter must stay');
  eq(bindingCheck('BRAVE',h),{kind:'need',letter:'N',count:1},'binding: Glimmer letter must appear');
  const h2=[{g:'EERIE',m:mark('EERIE','THEME')}]; eq(bindingCheck('THESE',h2),null,'binding: counts');
  const h3=[{g:'GEESE',m:mark('GEESE','EERIE')}]; eq(bindingCheck('EERIE',h3),null,'binding: answer always allowed (repeats)'); eq(bindingCheck('HENCE',h3),{kind:'need',letter:'E',count:3},'binding: three Es needed'); eq(bindingCheck('PEERS',h3),{kind:'lit',pos:4,letter:'E'},'binding: Lit E stays');
  // the answer is always allowed under Binding, over random games
  const P=X.poolWords(6,2); for(let n=0;n<(QUICK?150:1000);n++){ const a=P[Math.floor(R()*P.length)], h=[]; for(let k=0;k<4;k++){ const g=P[Math.floor(R()*P.length)]; h.push({g,m:mark(g,a)}); } if(bindingCheck(a,h)){ ok(false,`binding blocks the answer ${a}`); break; } }
  ok(true,'binding never blocks the answer'); }

// ---------- rounds ----------
sec('rounds');
{ const st=X.newRound({L:5,tries:6,tier:1,ans:[X.answerIndex('CRANE')],seed:'t1'});
  eq(X.answers(st),['CRANE'],'answer decodes'); ok(!JSON.stringify(st).includes('CRANE'),'the save has no answer text');
  let r=X.guess(st,'ZZZZZ'); ok(!r.ok&&r.why==='invalid'&&st.rows.length===0,'invalid guess uses no try');
  r=X.guess(st,'CRA'); ok(!r.ok&&r.why==='short'&&st.rows.length===0,'short guess uses no try');
  r=X.guess(st,'slate'); ok(r.ok&&st.rows.length===1,'lowercase guess accepted');
  r=X.guess(st,'CRANE'); ok(r.ok&&st.over&&st.won,'solve'); eq(X.triesUsed(st),2,'tries used'); }
{ const st=X.newRound({L:5,tries:2,tier:1,ans:[X.answerIndex('CRANE')],seed:'t2'}); X.guess(st,'SLATE'); X.guess(st,'BRINE'); ok(st.over&&!st.won,'out of tries is a loss');
  ok(!X.guess(st,'CRANE').ok,'no guess after the end'); }
{ const st=X.newRound({L:5,tries:6,tier:1,ans:[X.answerIndex('CRANE')],seed:'t3',binding:true}); X.guess(st,'TRAIN');
  const b=X.checkGuess(st,'SLOTH'); ok(b&&b.why==='binding','binding round refuses a guess'); ok(X.guess(st,'BRAND').ok,'binding round accepts a fitting guess'); }
for(const w of ['CRANE','TRAIN']) ok(X.isWord(w),'valid '+w);
{ // every pool word is a valid guess
  let bad=0; for(const L of [4,5,6,7,8]) for(let i=0;i<X.poolSize(L,3);i++) if(!X.isWord(X.wordAt(L,i))) bad++; eq(bad,0,'every answer is a valid guess'); }
{ // keyboard marks: best mark wins
  const st=X.newRound({L:5,tries:6,tier:1,ans:[X.answerIndex('CRANE')],seed:'t4'}); X.guess(st,'NACRE'); X.guess(st,'CANOE'); const k=X.keyMarks(st,0);
  eq([k.C,k.A,k.N,k.R,k.E,k.O],[LIT,GLIM,GLIM,GLIM,LIT,DARK],'keyboard best marks'); }
{ // Twin spell
  const st=X.newRound({L:5,tries:7,tier:1,ans:[X.answerIndex('CRANE'),X.answerIndex('MONEY')],seed:'t5'});
  let r=X.guess(st,'STONE'); ok(r.marks.length===2&&r.marks[0]&&r.marks[1],'a guess marks both words');
  r=X.guess(st,'CRANE'); ok(r.solvedNow.length===1&&!st.over,'solving one leaves the other going'); eq(st.rows[st.rows.length-1].m[0],[LIT,LIT,LIT,LIT,LIT],'first solved');
  r=X.guess(st,'MONEY'); ok(r.ok&&st.rows[2].m[0]===null&&st.over&&st.won,'both solved'); }
{ // hints
  const st=X.newRound({L:5,tries:6,tier:1,ans:[X.answerIndex('CRANE')],seed:'t6'}); X.guess(st,'CRONY');
  const rv=X.hintReveal(st); ok(rv&&rv.p>=2&&'CRANE'[rv.p]===rv.c,'reveal shows a rune not yet Lit');
  const ds=X.hintDispel(st); ok(ds&&ds.length===5&&ds.every(c=>!'CRANE'.includes(c)&&!'CRONY'.includes(c)),'dispel marks five unused letters');
  const k=X.keyMarks(st,0); ok(ds.every(c=>k[c]===DARK),'dispelled letters show Dark'); }
{ // veil: the keyboard learns nothing from the veiled place
  const st=X.newRound({L:5,tries:6,tier:1,ans:[X.answerIndex('CRANE')],seed:'t7',veil:0}); X.guess(st,'CHOIR'); const k=X.keyMarks(st,0); ok(k.C==null,'veiled place adds no key mark'); }
{ // Omen: the first try is made for you
  const st=X.newRound({L:5,tries:6,tier:1,ans:[X.answerIndex('CRANE')],seed:'t8',omen:'SLOTH'}); ok(st.rows.length===1&&st.rows[0].omen&&X.triesLeft(st)===5,'omen uses the first try'); }

// ---------- the Prophecy ----------
sec('Prophecy');
for(const [L,tier] of [[5,1],[6,2],[7,3]]){ const P=X.poolWords(L,tier); let good=0, rows3=0; const N=QUICK?6:30;
  for(let n=0;n<N;n++){ const a=Math.floor(R()*P.length), g=X.prophecy(R,L,tier,a); if(!g) continue; const h=g.map(w=>({g:w,m:mark(w,P[a])}));
    const fit=P.filter(w=>consistent(w,h)); if(fit.length===1&&fit[0]===P[a]&&!g.includes(P[a])&&h.every(x=>x.m.filter(v=>v===LIT).length<=L-2)) good++; if(g.length===3) rows3++; }
  ok(good>=N-1,`prophecy ${L}/${tier}: exactly one word fits (${good}/${N}, ${rows3} with three rows)`); }

// ---------- words ----------
sec('words');
{ const E=new Set(fs.readFileSync(path.join(ROOT,'data','enable1.txt'),'utf8').split(/\s+/).filter(Boolean).map(w=>w.toUpperCase()));
  let plur=0, notE=0, sorted=true;
  for(const L of [4,5,6,7,8]){ const p=X.POOLS[L]; ok(p.s.length===p.n[2]*L,`pool ${L} packing`); ok(p.n[0]<=p.n[1]&&p.n[1]<=p.n[2],`pool ${L} tiers`);
    let seg=0; for(let i=0;i<p.n[2];i++){ const w=X.wordAt(L,i); if(!E.has(w)) notE++; if(/S$/.test(w)&&!/SS$/.test(w)&&(E.has(w.slice(0,-1))||(/ES$/.test(w)&&E.has(w.slice(0,-2))))) plur++;
      if(i>0&&i!==p.n[0]&&i!==p.n[1]&&X.wordAt(L,i-1)>=w) sorted=false; if(X.answerIndex(w)!==i){ ok(false,'answerIndex '+w); break; } } }
  eq(plur,0,'no simple plurals among answers'); eq(notE,0,'every answer is in ENABLE'); ok(sorted,'tiers sorted');
  ok(X.poolSize(5,1)>2000&&X.poolSize(8,3)>8000,'pools are large'); eq(X.poolSize(4,3),X.poolSize(4,1),'4-letter answers are Common only');
  for(const L of [5,6,7,8]) for(const t of [1,2,3]) ok(X.poolSize(L,t)>1000,`${L} letters, tier ${t}: over 1,000 answers`);
  // words from the private lists are never answers or valid guesses
  const bp=path.join(SRC,'banned.js');
  if(fs.existsSync(bp)){ const src=fs.readFileSync(bp,'utf8'), ban=[]; for(const c of ['BANNED_SLURS','BANNED_OBSCENE','BANNED_ABUSE']){ const m=new RegExp('const '+c+'=`([^`]*)`').exec(src); ban.push(...m[1].split(/\s+/).filter(Boolean)); }
    eq(ban.filter(w=>w.length>=4&&w.length<=8&&X.isWord(w)),[],'no banned word is a valid guess');
    eq(ban.filter(w=>X.answerIndex(w)>=0),[],'no banned word is an answer'); }
  else console.log('  (src/banned.js not present: banned-word checks skipped)');
  const ep=path.join(SRC,'excluded.js'); if(fs.existsSync(ep)){ const ex=/const EXCLUDED=`([^`]*)`/.exec(fs.readFileSync(ep,'utf8'))[1].split(/\s+/).filter(Boolean); eq(ex.filter(w=>X.answerIndex(w)>=0),[],'no excluded word is an answer'); }
  // the private lists are not in any output file
  const dist=path.join(ROOT,'dist'); if(fs.existsSync(dist)) for(const f of ['standalone.html','demo.html','spellsight/index.html']){ const p=path.join(dist,f); if(!fs.existsSync(p)) continue; const t=fs.readFileSync(p,'utf8');
    ok(!/BANNED_|EXCLUDED=`|KEPT=\{/.test(t),`no private list in dist/${f}`); }
  for(const f of fs.readdirSync(SRC)) if(!['banned.js','excluded.js'].includes(f)) ok(!/BANNED_SLURS|BANNED_OBSCENE|EXCLUDED=`/.test(fs.readFileSync(path.join(SRC,f),'utf8')),`no private list in src/${f}`);
  const gi=path.join(ROOT,'.gitignore'); ok(fs.existsSync(gi)&&/src\/banned\.js/.test(fs.readFileSync(gi,'utf8'))&&/src\/excluded\.js/.test(fs.readFileSync(gi,'utf8')),'.gitignore keeps the private lists out of git'); }

// ---------- answer draws ----------
sec('draws');
{ const S=X.defSave(false); const seen=new Set(); let rep=0;
  for(let n=0;n<300;n++){ const cfg=X.classicCfg(S,{L:5,diff:'easy'},'d'+n); const st=X.newRound(cfg), a=X.answerIdx(st)[0]; if(seen.has(a)) rep++; seen.add(a); X.noteRound(S,st); }
  eq(rep,0,'300 Classic rounds: no repeat within the recent list'); eq(S.recent[5].length,300,'recent list holds 300');
  const cfg=X.classicCfg(S,{L:5,diff:'easy'},'d300'); ok(!S.recent[5].slice(-299).includes(cfg.ans[0]),'the next draw skips the recent words');
  // the hard guard: early levels skip the hardest 10%
  const L1=X.levelById('a5'); let hard=0; for(let n=0;n<300;n++){ const c=X.levelCfg(X.defSave(false),L1,'g'+n); if(X.isHard(5,1,c.ans[0])) hard++; } eq(hard,0,'guarded levels never draw a hard word');
  let cnt=0; for(let i=0;i<X.poolSize(5,1);i++) if(X.isHard(5,1,i)) cnt++; ok(Math.abs(cnt-X.poolSize(5,1)*.1)<=2,`hardest 10% marked (${cnt})`); }

// ---------- campaign ----------
sec('campaign');
{ eq(X.LEVELS.length,45,'45 levels'); const LV=X.LEVELS;
  for(let c=0;c<3;c++){ const ls=LV.filter(L=>L.camp===c); eq(ls.map(L=>L.n),[...Array(15)].map((_,i)=>i+1),`campaign ${c} has 15 levels`);
    eq(ls[9].type,'prophecy','level 10 is the Prophecy'); eq(ls[13].type,'binding','level 14 is Binding'); eq(ls[14].type,'twin','level 15 is a Twin spell'); ok(ls[6].type===(c===0?'omen':'veil'),'level 7 twist');
    ok(ls.every(L=>L.par>=1&&L.par<L.tries&&L.time>=60),`campaign ${c}: targets in range`); }
  eq(LV.filter(L=>L.L===4).map(L=>L.id),['a1','a2','a3','a4'],'4 letters only in Apprentice 1–4');
  eq(LV.filter(L=>L.camp===2&&L.n>=11&&L.n<=14).map(L=>L.L),[8,8,8,8],'Archmage 11–14 are 8 letters');
  ok(LV.filter(L=>L.type==='twin').every(L=>L.tries===X.TRIES[L.L]+1),'Twin spells get an extra try');
  ok(LV.filter(L=>L.type==='prophecy').every(L=>L.tries===2&&L.par===1),'Prophecy: 2 tries');
  // a fresh word every attempt
  const S=X.defSave(false), L5=X.levelById('a5'), seen=new Set(); for(let n=0;n<40;n++){ const c=X.levelCfg(S,L5,'f'+n); const st=X.newRound(c); seen.add(X.answers(st)[0]); X.noteRound(S,st); } eq(seen.size,40,'a new word every attempt');
  for(const L of LV){ const c=X.levelCfg(X.defSave(false),L,'x'+L.id), st=X.newRound(c); ok(st.L===L.L&&st.tries===L.tries&&st.a.length===(L.type==='twin'?2:1)&&(L.type!=='prophecy'||st.given.length>=2)&&(L.type!=='veil'||st.veil>=0)&&(L.type!=='omen'||st.rows.length===1)&&(L.type==='binding')===st.binding,`level ${L.id} sets up`); }
  // stars build up; an assisted solve gives only the Cast star
  const L=X.levelById('a1'); let r=X.campaignResult(S,L,true,L.par+1,999999,false); eq(r.earned,[1,0,0],'slow solve: Cast only');
  r=X.campaignResult(S,L,true,1,1000,true); eq(r.earned,[1,0,0],'assisted: Cast only'); eq(X.campStars(S,'a1'),1,'still 1 star');
  r=X.campaignResult(S,L,true,L.par,L.time*1000+1,false); eq(r.earned,[1,1,0],'par tries'); r=X.campaignResult(S,L,true,L.tries,L.time*1000,false); eq(r.earned,[1,0,1],'in time');
  eq(X.campStars(S,'a1'),3,'stars build up across attempts'); ok(X.unlocked(S,X.levelById('a2'))&&!X.unlocked(S,X.levelById('a3')),'linear unlocks');
  // Restart / abandon counts as a failed attempt
  const S2=X.defSave(false), Lv=X.levelById('a2'), st=X.newRound(X.levelCfg(S2,Lv,'ab')); X.guess(st,X.wordAt(4,0)===X.answers(st)[0]?X.wordAt(4,1):X.wordAt(4,0));
  ok(X.abandonRound(S2,{mode:'campaign',lid:'a2',st,started:true}),'abandoning a started level is a loss'); eq(X.campOf(S2,'a2').tries,1,'counts as a failed attempt'); eq(X.campStars(S2,'a2'),0,'no stars');
  ok(S2.recent[4].includes(X.answerIdx(st)[0]),'its word joins the recent list');
  const S3=X.defSave(false), st3=X.newRound(X.levelCfg(S3,Lv,'ab2')); ok(!X.abandonRound(S3,{mode:'campaign',lid:'a2',st:st3,started:false}),'an untouched round costs nothing');
  // finishing a campaign
  const S4=X.defSave(false); let xp=0, fin=false; for(const Lv of LV.filter(L=>L.camp===0)){ const r=X.campaignResult(S4,Lv,true,1,1000,false); xp+=r.xp; if(r.finished) fin=true; }
  ok(fin&&X.campDone(S4,0)&&X.campOpen(S4,1),'finishing Apprentice opens Adept'); eq(xp,45*6+75,'campaign XP: 6 per star + 75');
  const got=X.checkAch(S4,{}); ok(got.includes('camp1')&&got.includes('perf1'),'campaign achievements'); }

// ---------- Classic ----------
sec('Classic');
{ const S=X.defSave(false), s={L:5,diff:'normal',binding:false,hourglass:0,tight:false,blind:false,twin:false,generous:false};
  eq(X.classicTries(s),6,'5 letters: 6 tries'); eq(X.classicTries(Object.assign({},s,{L:8})),8,'8 letters: 8 tries'); eq(X.classicTries(Object.assign({},s,{tight:true,twin:true,generous:true})),8,'tight −1, twin +1, generous +2');
  eq(X.classicMult(Object.assign({},s,{binding:true,hourglass:60,tight:true,blind:true,twin:true})),3,'multiplier capped at ×3');
  eq(X.classicMult(Object.assign({},s,{diff:'expert',binding:true})),1,'Expert already includes Binding');
  ok(X.classicBinding({diff:'expert'}),'Expert means Binding'); eq(X.classicCfg(S,Object.assign({},s,{twin:true}),'tw').ans.length,2,'twin draws two words');
  let r=X.classicResult(S,s,true,3,3,40000,false); eq(r.xp,15+6,'Normal win: 15 + 2 per unused try');
  r=X.classicResult(S,Object.assign({},s,{diff:'expert'}),true,2,4,30000,true); eq(r.xp,Math.round((30+8)/2),'assisted: half');
  r=X.classicResult(S,s,false,6,0,40000,false); eq(r.xp,0,'loss: no XP'); eq(S.rec.cur,0,'loss breaks the streak');
  const S2=X.defSave(false); for(let i=0;i<5;i++) X.classicResult(S2,s,true,4,2,1000*(10-i),false); eq(S2.rec.bestStreak,5,'win streak'); eq(S2.rec.fast[5],6000,'fastest solve');
  X.classicAbandon(S2,s); eq(S2.rec.cur,0,'abandoned round breaks the streak'); eq(S2.rec.cl['5|normal'].dist[4],5,'tries chart');
  const st=X.newRound(X.classicCfg(S2,s,'ab')); X.guess(st,'SLATE'); ok(X.abandonRound(S2,{mode:'classic',setup:s,st,started:true}),'abandon a Classic round');
  eq(X.classicResult(X.defSave(false),Object.assign({},s,{generous:true}),true,3,5,1000,false).xp,Math.round((15+10)/2),'Generous: half XP'); }

// ---------- Daily ----------
sec('Daily');
{ const X2=load(); const days=[]; for(let n=X.dayNum('2026-11-01');n<X.dayNum('2026-11-01')+(QUICK?40:120);n++) days.push(X.dateOfNum(n));
  let same=true; for(const d of days) if(X.dailyWord(d)!==X2.dailyWord(d)) same=false; ok(same,'the same word on every load for a date');
  const wdL={0:8,1:5,2:5,3:6,4:6,5:7,6:7}; ok(days.every(d=>{ const s=X.dailySpec(d); return s.L===wdL[s.wd]&&s.binding===(s.wd===6)&&s.tries===X.TRIES[s.L]; }),'weekday table');
  for(const y of [2026,2027]){ const seen={}; let rep=0, hard=0; for(let n=X.dayNum(y+'-01-01');n<X.dayNum((y+1)+'-01-01');n++){ const d=X.dateOfNum(n), s=X.dailySpec(d), w=s.L+':'+s.ans; if(seen[w]) rep++; seen[w]=1; if(X.isHard(s.L,1,s.ans)) hard++; }
    eq(rep,0,`no Daily word repeats in ${y}`); eq(hard,0,`no hard words in the ${y} Daily`); }
  eq(X.dailyWord('2026-11-26'),X.dailyWord('2026-11-26'),'stable');
  const pin=JSON.parse(fs.readFileSync(path.join(__dirname,'daily_pins.json'),'utf8')); for(const d in pin) eq(require('crypto').createHash('sha1').update(X.dailyWord(d)).digest('hex').slice(0,8),pin[d],'pinned Daily '+d);
  const S=X.defSave(false), date='2026-11-26', cfg=X.dailyCfg(date), st=X.newRound(cfg), a=X.answers(st)[0];
  X.guess(st,X.poolWords(cfg.L,1).find(w=>w!==a)); X.guess(st,a); const rows=st.rows.map(r=>r.m[0]);
  const r=X.dailyResult(S,date,true,2,60000,rows,date); eq(r.xp,40,'Daily XP doubled on its day'); eq(r.stars,[1,1,1],'Daily stars');
  eq(X.dailyResult(S,date,true,2,1,rows,date),null,'one scored attempt');
  const line=X.shareLine(date,rows,true,cfg.tries,60000,3,false); ok(!line.includes(a)&&line.split('\n').slice(2).every(l=>/^[●○·]+$/.test(l)),'share line has no letters'); ok(/^Spellsight · Thu 2026-11-26 · 6 letters\n2\/7 · 1:00 · ★★★/.test(line),'share line format');
  ok(!/[🟩🟨⬛⬜]/u.test(line),'no coloured squares');
  const S2=X.defSave(false); X.dailyResult(S2,'2026-11-25',false,7,9e5,[],'2026-11-26'); eq(S2.dclears,0,'an ended attempt is used up without a clear');
  const p=X.practiceCfg(date,'p1'); ok(p.ans[0]!==cfg.ans[0]&&p.L===cfg.L,'practice: same setup, never today\'s word'); }

// ---------- core ----------
sec('core');
{ const old=JSON.stringify({v:1,xp:120,ach:{c10:1},camp:{a1:{c:1,s:[1,1,0]}}}); const S=X.loadSave(old,false);
  ok(S.xp===120&&S.prefs&&S.look&&S.recent&&S.tot.len&&S.rec.fast,'an old save loads through defSave()'); eq(X.loadSave('{bad',false).xp,0,'a broken save starts fresh');
  // a round mid-play restores exactly
  const st=X.newRound({L:6,tries:7,tier:2,ans:[X.answerIndex('PLANET')],seed:'rs'}); X.guess(st,'SALTER'); const copy=JSON.parse(JSON.stringify(st));
  X.guess(st,'PLANET'); X.guess(copy,'PLANET'); eq(JSON.stringify(copy),JSON.stringify(st),'a saved round resumes exactly');
  // XP and levels: a reward at every level 2–10, +1 hint per level-up
  for(let l=2;l<=10;l++) ok(X.rewardsAt(l).length>=1,`a reward at level ${l}`);
  const S2=X.defSave(false); S2.hints=2; const r=X.addXP(S2,160); eq([r.before,r.after,S2.hints],[1,3,4],'level-ups give hints');
  eq(X.levelOf(3175),10,'max level 10'); eq(X.xpNext(Object.assign(X.defSave(false),{xp:4000})),null,'no next at max');
  const S3=X.defSave(false); S3.hints=0; X.refreshHints(S3,'2026-11-28'); eq(S3.hints,5,'hints refill to 5'); S3.hints=12; X.refreshHints(S3,'2026-11-29'); eq(S3.hints,12,'earned extras stack');
  ok(X.useHint(S3)&&S3.hints===11,'use a hint');
  // cosmetics: 28 items, default first, each with a way to unlock
  const all=X.COS_KINDS.flatMap(([k])=>X.COS[k]); eq(all.length,28,'28 cosmetics'); ok(X.COS_KINDS.every(([k])=>!X.COS[k][0].lvl&&!X.COS[k][0].req&&!X.COS[k][0].stars),'defaults are free');
  ok(all.every(it=>!it.req||X.ACH.some(a=>a.id===it.req)),'achievement unlocks exist');
  // achievements
  eq(X.ACH.length,34,'34 achievements'); const S4=X.defSave(false);
  for(let i=0;i<10;i++) X.addSolve(S4,{won:true,used:2,tries:6,L:5}); X.addSolve(S4,{won:true,used:1,tries:6,L:8}); X.addSolve(S4,{won:true,used:7,tries:7,L:6,binding:true,twin:true});
  X.addSolve(S4,{won:true,used:3,tries:6,L:5,practice:true}); eq(S4.tot.cast,12,'practice doesn\'t count');
  const got=X.checkAch(S4,{}); for(const id of ['c10','first','two10','long8']) ok(got.includes(id),'achievement '+id); ok(!got.includes('c50'),'not c50');
  // backup round trip
  const b=X.backupPlain(S4); eq(X.parseBackup('my code: '+b).tot.cast,12,'backup round trip'); eq(X.parseBackup('nope'),null,'not a backup');
  // Arcade contract
  const store={get:k=>k==='arcade.v1'?JSON.stringify({set:{appearance:'dark',sfx:false,lefty:true,lang:'de',cb:true},name:'Ali'}):null};
  const P=X.applyShared(X.defSave(false),X.readArcade(store)); ok(P.appearance==='dark'&&P.sfx===false&&P.lefty===true&&P.lang==='de'&&P.cb===true&&P.name==='Ali','shared settings from arcade.v1');
  const sm=X.summary(S4); for(const k of ['v','game','ver','level','maxLevel','xp','xpLevel','xpNext','ach','hi','last']) ok(k in sm,'summary has '+k);
  eq(sm.game,'spellsight','summary game id'); eq(sm.hi.map(h=>h[0]),['Spells cast','Best streak','Campaign stars'],'summary highlights'); eq(sm.ach.length,34,'summary achievements'); }

// ---------- sources and the Arcade contract ----------
sec('sources');
{ const app=fs.readFileSync(path.join(SRC,'app.html'),'utf8'), all=fs.readdirSync(SRC).filter(f=>!['banned.js','excluded.js'].includes(f)).map(f=>fs.readFileSync(path.join(SRC,f),'utf8')).join('\n');
  ok(/ARCADE_HOME='\.\.\/index\.html', ARCADE_PREFS='\.\.\/index\.html#prefs'/.test(app),'ARCADE_HOME and ARCADE_PREFS');
  ok(/function leaveTo\(url\)\{[^}]*location\.replace\(url\)/.test(app),'leaveTo uses location.replace'); ok(!/location\.href\s*=|location\.assign\(/.test(app),'never location.href= or assign');
  ok(/location\.hash==='#game-settings'/.test(app)&&/history\.replaceState/.test(app),'#game-settings opens settings and clears the hash');
  ok(/id="arcadeBtn"/.test(app)&&/id="settingsBtn"/.test(app),'#arcadeBtn and #settingsBtn');
  ok(!/serviceWorker/.test(all),'no service worker'); ok(!/https?:\/\/(?!www\.w3\.org)/.test(app),'no outside URLs');
  const keys=[...all.matchAll(/store\.set\(([^,]+),/g)].map(m=>m[1].trim()); ok(keys.every(k=>k==='KEY'||k==='SUMKEY'),'writes only spellsight.v1 and its summary'); ok(/KEY='spellsight\.v1', SUMKEY='arcade\.summary\.spellsight'/.test(all),'storage keys');
  ok(!/localStorage\.setItem\((?!k)/.test(all),'no other storage writes');
  const lower=fs.readdirSync(SRC).filter(f=>!['banned.js','excluded.js','words.js','dict.js'].includes(f)).map(f=>fs.readFileSync(path.join(SRC,f),'utf8')).join('\n').toLowerCase(); for(const w of ['wordle','splendid','phew','hard mode']) ok(!lower.includes(w),`none of the Times' wording: ${w}`);
  ok(!/#6aaa64|#c9b458|#787c7e|#538d4e|#b59f3b|#3a3a3c/i.test(all),'none of the Times\' tile colours');
  ok(!/\/\/[^\n]*\}\s*$/m.test(app.split('\n').filter(l=>/^\s*function .*\{.*\/\/.*\}\s*;?\s*$/.test(l)).join('\n')),'no // comment inside a one-line function'); }

const r=res(); console.log(`\n${r.pass} passed, ${r.fail} failed  (${((Date.now()-t0)/1000).toFixed(1)} s)`); if(r.fail) process.exit(1);
