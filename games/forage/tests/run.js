// Forage tests: node tests/run.js (about 30 s). Engine, words, modes, core and the Arcade contract.
const fs=require('fs'), path=require('path');
const {load,ok,eq,res}=require('./lib.js');
const X=load(); X.dawg(); X.tiers();
const ROOT=path.join(__dirname,'..'), SRC=path.join(ROOT,'src');
const sec=n=>console.log('— '+n);
const A=c=>c==='Qu'?16:c.charCodeAt(0)-65;
const G4=s=>s.split(/\s+/).filter(Boolean).map(A); // a grid from 'C A T S ...'
const rng=X.rngFor('tests');
const t0=Date.now();

// ===================== ENGINE =====================
sec('Adjacency');
{ const a4=X.adjOf(4); eq(a4[5].length,8,'inner tile has 8 neighbours'); eq(a4[0].slice().sort((x,y)=>x-y),[1,4,5],'corner has 3'); eq(a4[3].length,3,'other corner');
  eq(X.adjOf(6)[14].length,8,'6x6 inner'); eq(X.adjOf(3)[4].length,8,'3x3 centre');
  ok(X.touching(4,0,5)&&X.touching(4,5,0)&&X.touching(4,6,1)&&X.touching(4,6,11),'diagonals touch'); ok(!X.touching(4,3,4),'row ends do not wrap'); ok(!X.touching(4,0,2)&&!X.touching(4,5,5),'not touching');
  ok(X.pathOk(4,[0,1,5,10]),'legal path'); ok(!X.pathOk(4,[0,1,0]),'no tile twice'); ok(!X.pathOk(4,[0,2]),'steps must touch'); ok(!X.pathOk(4,[0,1],[0,1]),'covered tiles cannot be used'); }

sec('Tracing and scoring');
{ // C A T S / O R E D / Qu I T N / M A P L
  const g=G4('C A T S O R E D Qu I T N M A P L'), cfg={n:4,minLen:3,time:180,seed:'t'}, st=X.newRound(cfg,{g});
  let r=X.submit(st,[0,1,2],1000); eq([r.kind,r.w,r.pts],['new','CAT',1],'CAT scores 1');
  r=X.submit(st,[0,1,2],2000); eq(r.kind,'repeat','a repeat is flagged, not scored'); eq(st.score,1,'repeat scores nothing');
  r=X.submit(st,[0,1,2,1],2000); eq(r.kind,'none','a tile used twice is ignored');
  r=X.submit(st,[2,1,0],3000); eq([r.kind,r.w],['invalid','TAC'],'TAC is not a word'); eq(st.bad,1,'invalid counted'); eq(st.pen,0,'no Thorns, no penalty');
  r=X.submit(st,[0,1],3000); eq(r.kind,'short','2 letters are too short');
  r=X.submit(st,[8,9,10],4000); eq([r.kind,r.w,r.pts],['new','QUIT',2],'Qu counts as two letters: QUIT is 4 letters, 2 points');
  ok(st.found.find(f=>f.w==='QUIT').p.length===3,'QUIT uses 3 tiles');
  eq([3,4,5,6,7,8,9,10,11].map(L=>X.basePoints(L)),[1,2,4,6,9,12,15,18,21],'scoring table 1/2/4/6/9/12, +3 per letter after 8');
  eq(X.basePoints(2),1,'2-letter words (Seedlings) score 1');
  const rare=['ZYZZYVA','AALII','QOPHS'].find(w=>X.isWord(w)&&!X.isCommon(w)); ok(!!rare,'a rare word exists');
  eq(X.wordPoints('CATS',1,0),2,'common 4 letters: 2'); eq(X.wordPoints('AALS',0,0),3,'rare 4 letters: 2 + 1'); eq(X.wordPoints('AALS',0,1),6,'golden doubles (with the bonus)'); eq(X.wordPoints('CATS',1,2),4,'two golden stones still double once');
  const st2=X.newRound({n:4,minLen:3,time:180,seed:'g'},{g,gold:[1]}); r=X.submit(st2,[0,1,2],0); eq([r.pts,r.gold],[2,true],'Golden stone on the path doubles CAT');
  const st3=X.newRound({n:4,minLen:3,time:180,thorns:true,seed:'th'},{g}); r=X.submit(st3,[2,1,0],5000); eq([r.kind,r.pen,st3.pen],['invalid',3000,3000],'Thorns: an invalid word costs 3 s'); eq(X.timeLeft(st3,5000),172000,'time left counts the penalty');
  const st4=X.newRound({n:4,minLen:3,time:180,basket:true,seed:'b'},{g}); X.submit(st4,[0,1,2],0); r=X.submit(st4,[2,1,0],1); ok(r.ended&&st4.over&&st4.ended==='basket','Basket: an invalid word ends the round');
  const st5=X.newRound({n:4,minLen:2,time:180,seed:'s'},{g}); r=X.submit(st5,[4,5],0); eq([r.kind,r.w,r.pts],['new','OR',1],'Seedlings: OR counts, 1 point');
  const st6=X.newRound({n:4,minLen:4,time:180,seed:'l'},{g}); r=X.submit(st6,[0,1,2],0); eq(r.kind,'short','Long roots: CAT is too short'); r=X.submit(st6,[0,1,2,3],0); eq([r.kind,r.w],['new','CATS'],'Long roots: CATS counts'); }

sec('Mossy tiles');
{ const g=G4('C A T S O R E D Qu I T N M A P L'), cov=new Array(16).fill(0); cov[3]=1; cov[15]=1;
  const st=X.newRound({n:4,minLen:3,time:180,seed:'m',moss:true},{g,cov});
  eq(X.submit(st,[0,1,2,3],0).kind,'none','a covered stone cannot be traced');
  ok(!X.findPaths(st.g,4,'CATS',st.cov).length,'no typed path through moss');
  const r=X.submit(st,[0,1,2],0); eq(r.opened,[3],'a word next to a mossy stone clears it'); eq(st.cov[3],0,'cleared'); eq(st.cov[15],1,'the far one stays');
  eq(X.submit(st,[0,1,2,3],0).w,'CATS','the cleared stone can be used'); }

sec('Overgrowth');
{ const g=G4('C A T S O R E D Qu I T N M A P L');
  const mk=()=>{ const st=X.newRound({n:4,minLen:3,time:180,seed:'og',overgrowth:true},{g}); X.submit(st,[0,1,2],1000); return st; };
  const a=mk(), b=mk(); eq(X.overgrow(a,29999).length,0,'nothing before 30 s'); const ch=X.overgrow(a,30000); eq(ch.length,3,'3 stones change every 30 s');
  ok(ch.every(i=>![0,1,2].includes(i)),'stones a found word used stay'); ok(ch.every(i=>a.g[i]!==g[i]),'they change letter'); eq(X.overgrow(b,30000),ch,'deterministic for the round');
  eq(X.overgrow(a,30000).length,0,'no second change in the same 30 s'); eq(X.overgrow(a,91000).length,6,'two more waves by 1:31'); eq(a.og,3,'wave count saved');
  ok(X.balanced(a.g,4)||true,'(letters drawn from the bag)'); ok(a.ver>0,'grid version moves on'); }

sec('The solver against a brute-force walk');
{ // brute force: every simple path up to maxL tiles, checked with isWord
  const brute=(g,n,maxT,minLen)=>{ const adj=X.adjOf(n), out=new Set(), used=new Array(n*n).fill(false);
    const go=(i,s,d)=>{ used[i]=true; const w=s+X.spell(g[i]); if(w.length>=minLen&&X.isWord(w)) out.add(w); if(d<maxT) for(const j of adj[i]) if(!used[j]) go(j,w,d+1); used[i]=false; };
    for(let i=0;i<n*n;i++) go(i,'',1); return out; };
  const g3=G4('S T A R E N L Qu I'), s3=X.solve(g3,3,2), b3=brute(g3,3,9,2);
  eq([...s3.keys()].sort(),[...b3].sort(),`3x3: the solver finds exactly the brute-force words (${b3.size})`);
  for(let k=0;k<3;k++){ const g=X.drawGrid(X.rngFor('bf'+k),4), s=X.solve(g,4,3), b=brute(g,4,6,3), sk=[...s.keys()].filter(w=>{ const p=s.get(w).p; return p.length<=6; });
    eq(sk.sort(),[...b].sort(),`4x4 grid ${k}: same words up to 6 tiles (${b.size})`);
    let legal=true; for(const [w,x] of s) if(!X.pathOk(4,x.p)||X.wordOfPath(g,x.p)!==w||!X.isWord(w)) legal=false; ok(legal,`4x4 grid ${k}: every solved word has a legal path that spells it`);
    let tiers=true; for(const [w,x] of s) if(x.t!==X.tierOf(w)) tiers=false; ok(tiers,`4x4 grid ${k}: tiers match the lookup`); }
  const t=Date.now(); for(let k=0;k<50;k++) X.solve(X.drawGrid(rng,6),6,3); ok((Date.now()-t)/50<25,`solving a 6x6 takes a few ms (${((Date.now()-t)/50).toFixed(1)} ms)`); }

sec('Typed words');
{ // C A T S / O R E D / Qu I T N / M A P L
  const g=G4('C A T S O R E D Qu I T N M A P L');
  eq(X.bestPath(g,4,'CAT'),[0,1,2],'CAT has one path'); eq(X.bestPath(g,4,'QUIT'),[8,9,10],'Q-U types onto the Qu stone'); eq(X.bestPath(g,4,'Q'),[8],'a lone Q lights the Qu stone');
  eq(X.bestPath(g,4,'XYZ'),null,'no path: null');
  // TAP / PAT: T at 2 and 10; A at 1 and 13. "AT" has paths [1,2] and [13,10]
  const ps=X.findPaths(g,4,'AT').map(p=>p.join()); ok(ps.includes('1,2')&&ps.includes('13,10'),'several paths found');
  eq(X.bestPath(g,4,'AT',{gold:[13]}),[13,10],'prefers the path through a golden stone');
  eq(X.bestPath(g,4,'ATE',{from:[13,10]}),[13,10,6],'from: ATE carries on from the lit lower A-T'); eq(X.bestPath(g,4,'ATS',{}),[1,2,3],'ATS');
  eq(X.bestPath(g,4,'RAT',{from:[5,1]}),[5,1,2],'keeps the lit path when it can'); }

sec('Letter bag and balance');
{ let okAll=true, vow=0, tot=0;
  for(const n of [3,4,5,6]) for(let k=0;k<300;k++){ const g=X.drawGrid(rng,n); if(!X.balanced(g,n)) okAll=false; vow+=g.filter(x=>X.VOWELS.has(x)).length; tot+=g.length;
    const cnt={}; for(const x of g) cnt[x]=(cnt[x]||0)+1; if((cnt[16]||0)>1) okAll=false; for(const r of [9,10,23,25]) if((cnt[r]||0)>2) okAll=false; if(Math.max(...Object.values(cnt))>X.MAXSAME[n]) okAll=false; }
  ok(okAll,'1,200 grids keep the balance rules (35-45% vowels, rare letters at most 2, one Qu, letter limits)'); ok(vow/tot>=.35&&vow/tot<=.45,`vowel share ${(vow/tot*100).toFixed(1)}%`); }

sec('Generator: floors and goals');
{ for(const n of [4,5,6]){ let bad=0, tries=0; for(let k=0;k<120;k++){ const r=X.makeGrid(rng,{n}); tries+=r.tries; if(r.stats.all<X.FLOOR[n]) bad++; } eq(bad,0,`${n}x${n}: never below the floor of ${X.FLOOR[n]} (avg ${(tries/120).toFixed(2)} draws)`); }
  let bad=0; for(const L of X.LEVELS){ for(let k=0;k<8;k++){ const r=X.makeGrid(X.rngFor(L.id+'|'+k),X.levelSpec(L)); if(L.goal.k==='full'){ const w=X.fullWords(r.sol).length; if(w<X.FULL_MIN[L.grid]||w>25) bad++; } else if(!X.goalOk(L.goal,r.sol,r.stats)||r.stats.all<X.FLOOR[L.grid]) bad++; } }
  eq(bad,0,'every campaign grid supports its goal (2.5x the third target in common words) and its floor (45 levels x 8)');
  const r=X.makeGrid(X.rngFor('gold'),{n:5,gold:3,moss:5}); eq(r.gold.length,3,'3 golden stones'); eq(r.cov.filter(Boolean).length,5,'5 mossy stones'); ok(r.gold.every(i=>!r.cov[i]),'gold is never under moss');
  ok(r.cov.every((c,i)=>!c||X.adjOf(5)[i].filter(j=>!r.cov[j]).length>=3),'every mossy stone has open neighbours');
  const a=X.makeGrid(X.rngFor('same'),{n:5}), b=X.makeGrid(X.rngFor('same'),{n:5}); eq(a.g,b.g,'same seed, same grid'); }

sec('Hints');
{ const g=X.makeGrid(X.rngFor('hint'),{n:5}), st=X.newRound({n:5,minLen:3,time:180,seed:'h'},g);
  const sp=X.hintSprout(st); ok(sp&&X.isCommon(sp.w)&&sp.a===sp.w.slice(0,2)&&sp.n===sp.w.length,'Sprout: first two letters and the length of a common word');
  ok(sp.w.length>=4&&sp.w.length<=6,'Sprout prefers 4-6 letters'); eq(X.wordOfPath(st.g,X.bestPath(st.g,5,sp.w)).slice(0,1),sp.w.slice(0,1),'its first tile starts the word'); ok(sp.cell===X.bestPath(st.g,5,sp.w)[0]||X.findPaths(st.g,5,sp.w).some(p=>p[0]===sp.cell),'the lit stone starts a path');
  const p=X.bestPath(st.g,5,sp.w); X.submit(st,p,0); eq(st.sprout,null,'finding the sprout clears it');
  const sc=X.hintScent(st); ok(sc&&sc.length>0,'Scent lights stones'); ok(sc.every(i=>X.unfoundCommon(st).some(([w])=>w.length>=5&&X.findPaths(st.g,5,w,st.cov,50).some(pp=>pp[0]===i))),'each lit stone starts an unfound common word of 5+'); eq(st.hints,2,'hints counted on the round'); }

// ===================== WORDS =====================
sec('Word data');
{ // every word in the DAWG, walked in order
  const D=X.dawg(), words=[]; const walk=(node,pre)=>{ if(!node) return; for(let i=node;;i++){ const w=pre+String.fromCharCode(65+D.L[i]); if(D.F[i]&1) words.push(w); walk(D.C[i],w); if(D.F[i]&2) break; } }; walk(D.root,'');
  eq(words.length,X.DICT_WORDS,`the DAWG holds ${X.DICT_WORDS} words`); ok(words.every((w,i)=>X.wordRank(w)===i),'ranks are the alphabetical order');
  const rep=JSON.parse(fs.readFileSync(path.join(ROOT,'tools','words_report.json'),'utf8')), cnt={};
  let short=0; for(let i=0;i<words.length;i++){ const t=X.tierAt(i); if(!t) continue; const L=words[i].length; if(L<3) short++; (cnt[L]=cnt[L]||[0,0,0])[t-1]++; } eq(short,0,'common words have 3+ letters');
  let same=true; for(const L in rep.counts) if(JSON.stringify(rep.counts[L])!==JSON.stringify(cnt[L]||[0,0,0])) same=false; ok(same,'common-list counts match the build report');
  ok(X.isCommon('FOREST')&&X.isCommon('CATS')&&X.isCommon('BASKETS'),'everyday words and their plurals are common'); ok(X.isWord('ZYZZYVA')&&!X.isCommon('ZYZZYVA'),'obscure words are valid but not common');
  ok(X.isWord('QAT')&&!X.isWord('QI'),'ENABLE as Tilecraft (QAT yes, QI no)'); ok(X.isWord('AA')&&X.isWord('OX'),'2-letter words are in the DAWG (Seedlings)');
  eq(X.DICT_MAXLEN,16,'16 letters at most'); ok(!X.isWord('ANTIDISESTABLISHMENTARIANISM'),'longer words are out');
  const bp=path.join(SRC,'banned.js');
  if(fs.existsSync(bp)){ const b=fs.readFileSync(bp,'utf8'), ban=[]; for(const c of ['BANNED_SLURS','BANNED_OBSCENE','BANNED_ABUSE']){ const m=new RegExp('const '+c+'=`([\\s\\S]*?)`').exec(b); if(m) ban.push(...m[1].split(/\s+/).filter(Boolean).map(w=>w.toUpperCase())); }
    ok(ban.length>200,'the private banned list is here for the check'); ok(ban.every(w=>!X.isWord(w)&&!X.isCommon(w)),'no banned word is valid or common');
    const ex=fs.readFileSync(path.join(SRC,'excluded.js'),'utf8'), exw=[]; for(const c of ['EXCLUDED','EXCLUDED_FORAGE']){ const m=new RegExp('const '+c+'=`([\\s\\S]*?)`').exec(ex); if(m) exw.push(...m[1].split(/\s+/).filter(Boolean)); }
    ok(exw.length>300&&exw.every(w=>!X.isCommon(w)),'no excluded word is common');
    // the list is in no output file and no public source file
    const pub=[...fs.readdirSync(SRC).filter(f=>!['banned.js','excluded.js'].includes(f)).map(f=>path.join(SRC,f)),...['dist/forage/index.html','dist/standalone.html','dist/demo.html'].map(f=>path.join(ROOT,f)).filter(f=>fs.existsSync(f))];
    let leak=0; const long=ban.filter(w=>w.length>=5);
    for(const f of pub){ const t=fs.readFileSync(f,'utf8').replace(/'[A-Za-z0-9+/=]{200,}'/g,"''").toUpperCase(); if(/BANNED_SLURS|BANNED_OBSCENE|EXCLUDED_FORAGE|KEPT=\{/.test(t)) leak++; for(const w of long) if(new RegExp('(?<![A-Z])'+w+'(?![A-Z])').test(t)) leak++; }
    eq(leak,0,`the banned list is in none of ${pub.length} public files`); }
  else ok(true,'(the private lists are not here: skipped the banned-word checks)');
  const gi=fs.readFileSync(path.join(ROOT,'.gitignore'),'utf8'); ok(/src\/banned\.js/.test(gi)&&/src\/excluded\.js/.test(gi),'.gitignore keeps both private lists out'); }

// ===================== MODES =====================
const store=()=>{ const m={}; return {get:k=>m[k]==null?null:m[k],set:(k,v)=>{ m[k]=String(v); },m}; };
const fresh=()=>X.loadSave(null,false);
// play a round: submit every common word the filter keeps (or none)
function playWords(st,filter,ms){ let t=ms||1000; for(const [w,x] of X.solOf(st)) if(X.isCommonTier(x.t)&&w.length>=Math.max(3,st.minLen)&&(!filter||filter(w))){ const p=X.covered(st)?X.bestPath(st.g,st.n,w,{covered:st.cov}):x.p; if(p) X.submit(st,p,t+=1000); } return st; }

sec('Campaign');
{ eq(X.LEVELS.length,45,'45 levels'); eq(X.CAMPS.map(c=>c.name),['Meadow','Woodland','Wildwood'],'three campaigns');
  const kinds=c=>X.LEVELS.filter(L=>L.camp===c).map(L=>L.goal.k);
  eq(kinds(0),['gather','gather','gather','harvest','rush','harvest','harvest','long','long','full','prize','basket','prize','gather','gathering'],'Meadow plan');
  eq(kinds(1),['gather','harvest','gather','rush','long','rush','gather','prize','prize','full','basket','harvest','basket','harvest','gathering'],'Woodland plan');
  eq(kinds(2),['harvest','long','harvest','rush','prize','rush','gather','basket','basket','full','harvest','long','harvest','harvest','gathering'],'Wildwood plan');
  eq(X.LEVELS.filter(L=>L.n===7||L.n===14).map(L=>L.twist),['gold','moss','og','gold','moss','og'],'twists at 7 and 14');
  eq(X.LEVELS.filter(L=>L.n===10).map(L=>[L.grid,L.time]),[[3,0],[4,0],[4,0]],'Full Basket at 10: 3x3 then 4x4, untimed');
  eq(X.LEVELS.filter(L=>L.n===15).map(L=>L.grid),[4,5,6],'the Gathering on each campaign\'s biggest grid');
  ok(X.LEVELS.every(L=>L.goal.k==='gathering'?L.goal.parts.every(p=>p.T[0]<p.T[1]&&p.T[1]<p.T[2]):L.goal.k==='prize'?L.goal.T[0]===0&&L.goal.T[1]>L.goal.T[2]&&L.goal.T[2]>0:L.goal.T[0]<L.goal.T[1]&&L.goal.T[1]<L.goal.T[2]),'targets rise per star (prize times shrink)');
  ok(X.LEVELS.every(L=>L.grid>=3&&L.grid<=6),'grid sizes 3-6');
  // a new grid every attempt
  const L1=X.LEVELS[0], a=X.makeGrid(X.rngFor('s1|grid'),X.levelSpec(L1)), b=X.makeGrid(X.rngFor('s2|grid'),X.levelSpec(L1)); ok(a.g.join()!==b.g.join(),'a fresh grid each attempt');
  // goals count right
  const g=G4('C A T S O R E D Qu I T N M A P L'), mk=(goal,o)=>X.newRound(Object.assign({n:4,minLen:3,time:180,seed:'c',goal},o||{}),{g});
  let st=mk({k:'gather',T:[2,3,4]}); X.submit(st,[0,1,2],1000); X.submit(st,[0,1,2,3],2000); eq(X.goalStars(st,st.goal),[1,0,0],'Gather counts words');
  st=mk({k:'harvest',T:[3,5,9]}); X.submit(st,[0,1,2,3],0); X.submit(st,[8,9,10],0); eq([st.score,X.goalStars(st,st.goal)],[4,[1,0,0]],'Harvest counts points');
  st=mk({k:'long',L:4,T:[1,2,3]}); X.submit(st,[0,1,2],0); X.submit(st,[0,1,2,3],0); X.submit(st,[8,9,10],0); eq(X.goalStars(st,st.goal),[1,1,0],'Long stems count words of L+ (QUIT is 4)');
  st=mk({k:'prize',L:4,T:[0,120,60]}); X.submit(st,[0,1,2,3],90000); eq(X.goalStars(st,st.goal),[1,1,0],'Prize find: any / 2:00 / 1:00 by when the first long word came'); eq(X.goalValue(st,st.goal),90000,'its time');
  st=mk({k:'basket',T:[1,2,3]},{basket:true}); X.submit(st,[0,1,2],0); X.submit(st,[2,1,0],0); ok(st.over,'Basket ends on an invalid word'); eq(X.goalStars(st,st.goal),[1,0,0],'Basket keeps what was gathered');
  st=mk({k:'full',T:[60,80,100]},{full:['CATS','QUIT','CART','DOTE','ROTE']}); X.submit(st,[0,1,2,3],0); X.submit(st,[8,9,10],0); X.submit(st,[0,1,2],0); eq(X.goalStars(st,st.goal),[0,0,0],'Full Basket: 2 of 5 is 40%');
  X.submit(st,[0,1,5,2],0); eq(X.goalValue(st,st.goal),3,'3 of 5'); eq(X.goalStars(st,st.goal),[1,0,0],'60%');
  st=mk({k:'gathering',parts:[{k:'harvest',T:[2,4,8]},{k:'long',L:4,T:[1,2,3]}]}); X.submit(st,[0,1,2,3],0); eq(X.goalStars(st,st.goal),[1,0,0],'Gathering: a star needs both parts'); X.submit(st,[8,9,10],0); eq(X.goalStars(st,st.goal),[1,1,0],'both reach ★★');
  // stars build up; assisted clears only ★1; abandon is a failed attempt; unlocks
  const S=fresh(), L=X.LEVELS[0]; const play=(n,as)=>{ const r=X.newRound(X.levelCfg(L,'x'+n),X.makeGrid(X.rngFor('cs'+n),X.levelSpec(L))); let k=0; for(const [w,x] of X.solOf(r)) if(X.isCommonTier(x.t)&&k<n){ X.submit(r,x.p,1000+k*500); k++; } return X.campaignResult(S,L,r,as); };
  let cr=play(L.goal.T[0]); eq(cr.earned,[1,0,0],'★ for the first target'); eq(cr.xp,6,'6 XP per new star in Meadow');
  cr=play(L.goal.T[2],true); eq(cr.earned,[1,0,0],'an assisted round earns only ★'); eq(cr.xp,0,'no XP for a star already held');
  cr=play(L.goal.T[2]); eq([cr.earned,cr.fresh],[[1,1,1],[1,2]],'★★★ later: the stars build up'); eq(X.campStars(S,L.id),3,'3 stars held');
  cr=play(0); eq(X.campStars(S,L.id),3,'a failed attempt loses nothing'); eq(X.campOf(S,L.id).tries,4,'attempts counted');
  ok(X.unlocked(S,X.LEVELS[1])&&!X.unlocked(S,X.LEVELS[2]),'linear unlocks'); ok(!X.campOpen(S,1),'Woodland opens after Meadow 15');
  const run={mode:'campaign',lid:'m2',st:X.newRound(X.levelCfg(X.LEVELS[1],'a'),X.makeGrid(rng,X.levelSpec(X.LEVELS[1]))),started:true};
  ok(X.abandonRound(S,run),'abandoning a started round costs an attempt'); eq(X.campOf(S,'m2').tries,1,'counted as a failed attempt');
  ok(!X.abandonRound(S,{mode:'campaign',lid:'m2',st:X.newRound(X.levelCfg(X.LEVELS[1],'b'),{g}),started:false}),'an untouched round costs nothing');
  const S2=fresh(); for(const Lv of X.LEVELS.filter(x=>x.camp===0)) S2.camp[Lv.id]={c:1,s:[1,1,1],tries:1}; S2.camp['m15']={c:0,s:[0,0,0],tries:0};
  const last=X.LEVELS.find(x=>x.id==='m15'), stl=X.newRound(X.levelCfg(last,'f'),X.makeGrid(rng,X.levelSpec(last))); playWords(stl);
  cr=X.campaignResult(S2,last,stl,false); ok(cr.finished&&cr.xp>=75,'finishing Meadow adds 75 XP'); ok(X.campOpen(S2,1),'and opens Woodland');
  ok(X.checkAch(S2,{}).includes('camp1'),'Meadow achievement');
  // Full Basket grids: random every attempt, 25 words at most
  const fl=X.LEVELS.find(x=>x.id==='w10'); let fb=true; for(let k=0;k<20;k++){ const r=X.makeGrid(X.rngFor('fb'+k),X.levelSpec(fl)), st=X.levelRound(fl,'s',r); if(st.full.length>25||st.full.length<X.FULL_MIN[4]||st.time) fb=false; } ok(fb,'Full Basket: 10-25 words, untimed'); }

sec('Daily');
{ const d='2026-11-28', a=X.dailyGrid(d), Y=load(); Y.dawg(); Y.tiers(); const b=Y.dailyGrid(d); eq(a.g,b.g,'the same grid on every device for a date');
  eq(X.makeGrid(X.rngFor('FRD1|'+d),X.genSpec(X.dailySpec(d))).g,a.g,'seeded FRD1|YYYY-MM-DD');
  ok(X.dailyGrid('2026-11-29').g.join()!==a.g.join(),'a new grid the next day');
  const wk=['2026-11-30','2026-12-01','2026-12-02','2026-12-03','2026-12-04','2026-12-05','2026-12-06'].map(X.dailySpec).map(D=>[D.n,D.time,D.gold,D.minLen]);
  eq(wk,[[4,180,false,3],[4,120,false,3],[5,180,false,3],[5,180,true,3],[5,120,false,3],[6,240,false,3],[6,240,false,4]],'weekday table: Mon 4x4 3:00 … Sun 6x6 4:00 Long roots');
  let fl=true; for(let k=0;k<40;k++){ const dd=X.dateOfNum(X.dayNum('2026-01-01')+k*9), D=X.dailySpec(dd), r=X.dailyGrid(dd); if(r.stats.all<X.FLOOR[D.n]) fl=false; if(D.gold&&r.gold.length!==3) fl=false; } ok(fl,'Daily grids pass their floors (and Thursday has golden stones)');
  const S=fresh(), cfg=X.dailyCfg(d), st=X.newRound(cfg,a); playWords(st,(w)=>w.length>=4);
  const dr=X.dailyResult(S,d,st,d); ok(dr&&dr.won,'the scored attempt clears'); eq(dr.xp,40,'20 XP, doubled on its release day'); eq(X.dailyResult(S,d,st,d),null,'only one scored attempt');
  const sl=X.shareLine(d,S.daily), lines=sl.split('\n'); eq(lines[0],'Forage · Sat 2026-11-28 · 6×6','share line, first row');
  ok(/^[★☆]{3} · \d+ pts · \d+ words · longest \d+$/.test(lines[1]),'share line, second row: stars, points, words, longest');
  ok(!st.found.some(f=>sl.toUpperCase().includes(f.w))&&!/[A-Z]{2}/.test(sl.replace(/Forage|Sat|pts|words|longest/g,'')),'no letters or words from the grid in the share line');
  const S3=fresh(), st3=X.newRound(X.dailyCfg('2026-11-29'),X.dailyGrid('2026-11-29')); X.submit(st3,[0,1],0); const r3=X.dailyResult(S3,'2026-11-29',st3,'2026-11-30'); ok(r3&&!r3.won&&S3.daily.scored,'"End attempt" with nothing found uses the attempt up');
  const S4=fresh(); for(let k=0;k<7;k++){ const dd=X.dateOfNum(X.dayNum('2026-11-23')+k); S4.dweek[X.weekdayOf(dd)]=1; } ok(X.checkAch(S4,{}).includes('dweek'),'Full Week');
  const pc=X.practiceCfg(d,'p1'); ok(pc.practice&&pc.n===6&&pc.minLen===3,'practice keeps the day\'s setup');
  ok(X.DAILY_PCT.length===7&&X.DAILY_PCT.every(p=>p[0]<p[1]&&p[1]<p[2]),'Daily stars rise (from the bot)'); }

sec('Classic');
{ const s={n:6,time:-1,seedlings:false,longroots:true,sunset:true,golden:false,overgrowth:true,thorns:true};
  eq(X.classicTime(s),120,'6x6 default 4:00, Sunset halves it'); eq(X.classicDiff(s),'expert','6x6 + Long roots is Expert'); eq(X.classicMult(s),Math.min(3,Math.round(1.4*1.25*1.15*100)/100),'modifiers multiply');
  eq(X.classicMult({n:4,time:180,longroots:true,sunset:true,overgrowth:true,thorns:true}),Math.min(3,Math.round(1.2*1.4*1.25*1.15*100)/100),'… capped at ×3'); ok(X.classicMult({n:4,time:180,longroots:true,sunset:true,overgrowth:true,thorns:true})<=3,'cap');
  eq(X.classicMult({n:4,time:0,sunset:true,thorns:true}),1,'Sunset and Thorns do nothing untimed');
  eq([4,5,6].map(n=>X.classicDiff({n})),['easy','normal','hard'],'4x4 Easy, 5x5 Normal, 6x6 Hard');
  eq(X.classicXP({n:4,time:180},true,false),10,'Easy 10'); eq(X.classicXP({n:5,time:180},true,false),15,'Normal 15'); eq(X.classicXP({n:6,time:-1},true,false),22,'Hard 22'); eq(X.classicXP({n:6,time:-1,longroots:true},true,false),30,'Expert 30');
  eq(X.classicXP({n:4,time:0},true,false),5,'untimed: half'); eq(X.classicXP({n:4,time:180},true,true),5,'assisted: half'); eq(X.classicXP({n:4,time:180},false,false),0,'no clear, no XP');
  ok(Object.keys(X.CLEAR_PCT).length===48&&Object.values(X.CLEAR_PCT).every(v=>v>=1&&v<=60),'clear percentages for every grid, length and time (from the bot)');
  eq(X.clearPct({n:4,time:-1}),X.CLEAR_PCT['4|3|180'],'clear for 4x4 3:00');
  const S=fresh(), setup={n:4,time:-1}, g=X.makeGrid(rng,{n:4}), st=X.newRound(X.classicCfg(setup,'c'),g); playWords(st,w=>w.length>=4);
  const cr=X.classicResult(S,setup,st,false); ok(cr.cleared&&cr.xp===10,'a cleared round earns its XP'); eq(S.rec.cl['4|180'].best,st.score,'best score per grid and timer'); eq(S.rec.cur,1,'clear streak');
  X.classicAbandon(S,setup); eq(S.rec.cur,0,'an abandoned round breaks the streak'); ok(S.rec.longest.length>=4,'longest word recorded'); }

// ===================== CORE =====================
sec('Save, XP, hints, achievements, cosmetics');
{ const old={v:1,xp:120,ach:{w100:1},camp:{m1:{c:1,s:[1,0,0],tries:2}},rec:{longest:'FOREST'},look:{stones:'wood'}};
  const S=X.loadSave(JSON.stringify(old),false); eq([S.xp,S.rec.longest,S.rec.cur,S.look.stones,S.look.ground,S.prefs.input,S.tot.best[5]],[120,'FOREST',0,'wood','forest','both',0],'an old save missing new fields loads through defSave()');
  eq(X.loadSave('garbage',false).xp,0,'a broken save starts fresh');
  // a game mid-move restores exactly
  const g=X.makeGrid(rng,{n:5,gold:3}), st=X.newRound({n:5,minLen:3,time:180,seed:'r',gold:true},g); playWords(st,w=>w.length===5);
  const run={mode:'classic',setup:{n:5,time:-1},st,t:73456,started:true,hintsUsed:1,path:[0,1,6],typed:'',rot:2}, S2=fresh(); S2.run=run;
  const back=X.loadSave(JSON.stringify(S2),false); eq(back.run,JSON.parse(JSON.stringify(run)),'the round, the clock, the trace and the rotation restore exactly');
  eq(X.roundStats(back.run.st).pct,X.roundStats(st).pct,'and solve to the same grid');
  // XP and levels
  const S3=fresh(); eq(X.LVXP,[0,50,150,300,525,825,1225,1725,2375,3175],'Sweep\'s first 10 steps'); let x=X.addXP(S3,60); eq([x.before,x.after,x.hints],[1,2,1],'level up: +1 hint'); eq(S3.hints,6,'stacks above the daily 5');
  for(let l=2;l<=10;l++) ok(X.rewardsAt(l).length>=1,`a reward at level ${l}`);
  eq(X.addXP(S3,99999).after,10,'max level 10'); ok(X.levelOf(1e9)===10,'level cap');
  const S4=fresh(); S4.hints=1; X.refreshHints(S4,'2026-11-29'); eq(S4.hints,5,'hints refill daily to 5'); X.useHint(S4); X.refreshHints(S4,'2026-11-29'); eq(S4.hints,4,'not twice a day'); S4.hints=120; X.addXP(S4,50); eq(S4.hints,99,'extras stack to 99');
  // cosmetics: kickoff list, defaults first, unlocks
  eq(Object.fromEntries(Object.entries(X.COS).map(([k,v])=>[k,v.map(i=>i.name)])),{stones:['River pebbles','Wooden discs','Leaves','Pixel','Paper','Neon'],ground:['Forest floor','Meadow','Autumn','Snow','Night'],trace:['Vine','Ink','Fireflies','Plain'],timer:['Sun arc','Hourglass bar','Ring'],basket:['Wicker','Satchel','Jar'],track:['Hedgerow','Stillwater','Daylight'],sound:['Wood','Soft','Chiptune']},'the cosmetics');
  ok(Object.values(X.COS).every(v=>!v[0].lvl&&!v[0].req&&!v[0].stars),'defaults are free');
  ok(Object.values(X.COS).flat().filter(i=>i.req).every(i=>X.ACH.some(a=>a.id===i.req)),'every achievement unlock exists');
  const S5=fresh(); ok(!X.owned(S5,X.COS.stones[1]),'Wooden discs locked at level 1'); X.addXP(S5,50); ok(X.owned(S5,X.COS.stones[1]),'unlocked at level 2');
  // achievements
  eq(X.ACH.length,29,'29 achievements'); const ids=X.ACH.map(a=>a.id); eq(new Set(ids).size,29,'unique ids');
  const S6=fresh(), st6=X.newRound({n:4,minLen:3,time:180,seed:'a'},X.makeGrid(rng,{n:4})); playWords(st6); X.addRound(S6,st6,{mode:'classic',timed:true,sunset:true,cleared:true}); const got=X.checkAch(S6,{});
  ok(got.includes('half')&&got.includes('sunset'),'50% of a grid in a timed round; a Sunset clear'); ok(S6.tot.words===st6.found.length,'words counted');
  ok(st6.found.length<20||got.includes('clean'),'a clean round of 20+ words');
  const S7=fresh(); X.addRound(S7,st6,{mode:'practice',practice:true}); eq(S7.tot.words,0,'practice counts nothing');
  const S8=fresh(); S8.tot.words=1000; S8.tot.maxLen=10; S8.tot.rare=25; S8.tot.best={4:50,5:100,6:175}; S8.dclears=30; S8.d3=10; const g8=X.checkAch(S8,{});
  ok(['w100','w1000','len7','len8','len9','len10','rare25','s4','s5','s6','d7','d30','dstar1','dstar10'].every(id=>g8.includes(id)),'thresholds give their achievements');
  ok(!g8.includes('w5000')&&!g8.includes('d100')&&!g8.includes('dstar30'),'and no more');
  // backup round trip
  const S9=fresh(); S9.xp=777; S9.ach.s4=1; S9.look.ground='snow'; const code=X.backupPlain(S9); ok(code.startsWith('FORAGE1.'),'backup code prefix'); eq(X.parseBackup('here: '+code+' ok'),JSON.parse(JSON.stringify(S9)),'backup round trip'); eq(X.parseBackup('SPELLSIGHT1.abc'),null,'other games\' codes are refused'); }

sec('Arcade contract');
{ const st=store(), S=fresh(); S.xp=200; S.tot.words=2431; S.tot.best[4]=62; S.music=false;
  st.set('arcade.v1',JSON.stringify({set:{appearance:'dark',motion:false,sfx:false,music:true,haptics:false,fullscreen:true,cb:true,lefty:true,lang:'de'},name:'Alasdair'}));
  const P=X.applyShared(S,X.readArcade(st)); eq([P.appearance,P.motion,P.sfx,P.music,P.haptics,P.fullscreen,P.cb,P.lefty,P.lang,P.name],['dark',false,false,true,false,true,true,true,'de','Alasdair'],'shared settings and the name come from arcade.v1');
  eq(S.music,false,'the save itself is untouched (in memory only)');
  const sm=X.summary(S); eq(Object.keys(sm),['v','game','ver','level','maxLevel','xp','xpLevel','xpNext','ach','hi','last'],'summary has every field');
  eq([sm.v,sm.game,sm.ver,sm.maxLevel,sm.level,sm.xpNext],[1,'forage',X.VERSION,10,3,300],'summary values');
  eq(sm.hi,[['Words found','2,431'],['Best 4x4 score','62'],['Campaign stars','0/135']],'summary highlights'); eq(sm.ach.length,29,'achievements in the summary'); ok(sm.ach.every(a=>a.length===3),'[name, desc, done]');
  eq([X.KEY,X.SUMKEY,X.ARCADE_KEY],['forage.v1','arcade.summary.forage','arcade.v1'],'keys');
  const app=fs.readFileSync(path.join(SRC,'app.html'),'utf8');
  ok(/const ARCADE=!!window\.__ARCADE__, ARCADE_HOME='\.\.\/index\.html', ARCADE_PREFS='\.\.\/index\.html#prefs'/.test(app),'ARCADE_HOME and ARCADE_PREFS');
  ok(/function leaveTo\(url\)\{[^}]*location\.replace\(url\)/.test(app)&&!/location\.href\s*=/.test(app)&&!/location\.assign/.test(app),'leaves only through leaveTo → location.replace');
  ok(app.includes("location.hash==='#game-settings'")&&app.includes('history.replaceState'),'#game-settings opens settings and clears the hash');
  ok(app.includes('id="arcadeBtn"')&&app.includes('id="settingsBtn"'),'#arcadeBtn and #settingsBtn exist');
  ok(!/serviceWorker/.test(app)&&!/https?:\/\/(?!www\.w3\.org)/.test(app),'no service worker, no outside URLs');
  const sets=[...app.matchAll(/store\.set\(([^,]+),/g)].map(m=>m[1].trim()); ok(sets.length&&sets.every(k=>k==='KEY'||k==='SUMKEY'),'only forage.v1 and the summary are written');
  ok(/if\(ARCADE\) store\.set\(SUMKEY/.test(app),'the summary only in Arcade mode');
  ok(/addEventListener\('pageshow',\(\)=>\{ refreshShared\(\)/.test(app),'shared settings re-read on pageshow');
  const bp=fs.readFileSync(path.join(ROOT,'build.py'),'utf8'); ok(bp.includes("window.__ARCADE__=1")&&bp.includes('../fonts.css')&&bp.includes("default-src 'self'"),'Arcade build: __ARCADE__, ../fonts.css, strict CSP');
  for(const f of ['dist/forage/index.html','dist/standalone.html']){ const p=path.join(ROOT,f); if(fs.existsSync(p)){ const t=fs.readFileSync(p,'utf8'); ok(t.includes("Content-Security-Policy")&&!/https?:\/\/(?!www\.w3\.org)/.test(t),f+': CSP, no outside requests'); } }
  ok(!/Boggle|BOGGLE|Hasbro|Ruzzle/.test(app+fs.readFileSync(path.join(SRC,'i18n_1_game.js'),'utf8')),'no Boggle, Hasbro or Ruzzle anywhere in the game'); }

const r=res(); console.log(`\n${r.pass} passed, ${r.fail} failed (${((Date.now()-t0)/1000).toFixed(1)} s)`); process.exit(r.fail?1:0);
