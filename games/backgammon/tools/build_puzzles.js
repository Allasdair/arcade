// Turns the lines of tools/rollout.c into src/puzzles.js, and picks the campaign's puzzle sets (tools/level_sets.json).
//   node tools/build_puzzles.js cube.jsonl plays.jsonl [more plays…]
// Grades come from the steps a player needs, not from how often a bot solves a puzzle. Each position gets a score:
//   how many wrong plays a simple rule of thumb (the hand-written evaluator) likes better than the right one,
//   whether the trained evaluator alone would go wrong (then it takes looking ahead), and how many natural plays are wrong.
// The score is cut into four grades inside each theme, so every grade has a healthy pool.
const fs=require('fs'), path=require('path'), {load}=require('../tests/lib.js'), B=load();
const files=process.argv.slice(2), lines=f=>fs.readFileSync(f,'utf8').split('\n').map(l=>{ try{ return JSON.parse(l); }catch(e){ return null; } }).filter(Boolean);
const b36=(n,w)=>n.toString(36).padStart(w,'0'), rnd=B.rngFor('BGPUZ1'), shuffle=a=>{ for(let i=a.length-1;i>0;i--){ const j=Math.floor(rnd()*(i+1)); [a[i],a[j]]=[a[j],a[i]]; } return a; };
const seen=new Set(), P=[];
for(const f of files.slice(1)) for(const o of lines(f)){ const p=B.posFrom(o.p), d=[Math.max(...o.d),Math.min(...o.d)], key=o.p+d; if(!p||seen.has(key)) continue; seen.add(key);
  const pl=B.sortedPlays(p,0,d), idx=id=>pl.findIndex(x=>B.posId(x.p)===id), best=o.c[0][1], ok=o.c.filter(c=>best-c[1]<=.02).map(c=>idx(c[0])); if(ok.includes(-1)||ok.length>3||!ok.length) continue;
  const wrong=o.c.filter(c=>best-c[1]>=.06).length; if(!wrong) continue;
  const hand=pl.map((x,i)=>[B.onBoard(x.p,0)?-B.handEval(x.p,1):9,i]).sort((a,b)=>b[0]-a[0]), hr=hand.findIndex(h=>ok.includes(h[1])), net=B.rankPlays(p,0,d,B.MONEY), nr=net.findIndex(x=>ok.includes(pl.findIndex(y=>B.samePos(y.p,x.p))));
  const gap=best-o.c.find(c=>best-c[1]>=.06)[1], score=Math.min(hr,8)+(nr>0?5+Math.min(nr,3):0)+Math.min(wrong,6)*.35-gap*6+(d[0]===d[1]?.8:0)+rnd()*.01;
  const x=pl[ok[0]], fx=B.playFacts(p,0,x); P.push({p,d,th:o.th,ply:o.ply,ok,score,fx,bar:p[24],wall0:B.longestWall(p,0),wall1:B.longestWall(x.p,0),their:B.homeMade(p,1),anch:[18,19,20,21,22,23].filter(i=>x.p[i]>=2).length,id:o.p,enc:g=>o.p+b36(B.ROLLS.findIndex(r=>r[0]===d[0]&&r[1]===d[1]),1)+o.th+g+ok.map(i=>b36(i,2)).join('')}); }
const swap=p=>{ const q=new Int8Array(50); q.set(p.slice(25),0); q.set(p.slice(0,25),25); return q; };
const C=[]; { const cseen=new Set(); for(const o of lines(files[0])){ if(cseen.has(o.p)) continue; cseen.add(o.p); const i=B.cubeInfo(o.y,Object.assign({},B.MONEY,{cubeOn:true})), best=Math.min(i.dt,i.dp), y=o.y; let act='', m=0;
    if(rnd()<.5){ m=i.nd-best; if(m<=-.06) act='D'; else if(m>=.06) act='W'; } else if(i.double){ m=i.dt-i.dp; if(m<=-.06) act='T'; else if(m>=.06) act='P'; }
    if(!act) continue; const p=B.posFrom(o.p), id=act==='T'||act==='P'?B.posId(swap(p)):o.p; C.push({th:'C',act,score:-Math.abs(m)+(act==='W'&&y[0]>.75?.1:0),enc:g=>id+'xC'+g+act+y.map(v=>b36(Math.round(v*1000),2)).join('')}); } }
// a balance of the four answers
{ const by={}; for(const c of C) (by[c.act]=by[c.act]||[]).push(c); const n=Math.min(110,...Object.values(by).map(a=>a.length)); console.log('cube answers',Object.fromEntries(Object.entries(by).map(([k,a])=>[k,a.length])),'kept',n,'each'); C.length=0; for(const a of Object.values(by)) C.push(...shuffle(a).slice(0,n)); }
const all=[...P,...C], pool={}; for(const [th] of B.PUZ_THEMES){ const L=all.filter(x=>x.th===th).sort((a,b)=>a.score-b.score); L.forEach((x,i)=>{ x.g=Math.min(3,Math.floor(i/L.length*4)); (pool[th+x.g]=pool[th+x.g]||[]).push(x); }); }
for(const k in pool) shuffle(pool[k]); console.log('found',P.length,'plays',C.length,'cube; per theme and grade',Object.fromEntries(Object.entries(pool).sort().map(([k,a])=>[k,a.length])));
// ---------- the campaign's sets come first ----------
const used=new Set(), take=(n,f,ex)=>{ const out=[], roll=new Set(); for(const strict of [true,false]) for(const x of shuffle(all.slice())){ if(out.length>=n) break; if(used.has(x)||out.includes(x)||!f(x)) continue; if(strict&&ex&&roll.has(ex(x))) continue; roll.add(ex?ex(x):0); out.push(x); } if(out.length<n) console.log('  short set:',out.length,'of',n,f.toString()); out.forEach(x=>used.add(x)); return out.sort((a,b)=>a.score-b.score).map(x=>x.enc(x.g)); };
const g=(a,b)=>x=>x.g>=a&&x.g<=b, and=(...f)=>x=>f.every(h=>h(x)), th=t=>x=>x.th===t, play=x=>x.th!=='C', dd=x=>''+x.d;
const count=(kind,n)=>shuffle(P.filter(x=>kind==='P'?B.inContact(x.p)&&x.ply>14:(h=>h>5&&h<30)(B.shotsExact(x.p,1)))).slice(0,n).map(x=>x.id+kind);
const sets={point1:[...take(1,and(th('O'),g(0,0))),...take(1,and(th('E'),g(0,0))),...count('P',1)], point2:take(3,and(play,g(0,0),x=>x.fx.hits>0&&x.ply>3)), point3:take(3,and(th('B'),g(0,0))), point5:take(3,and(play,g(0,1),x=>x.bar>0)), point9:take(4,and(th('H'),g(0,1),x=>x.fx.away>0||x.fx.race)), point10:count('P',4), point13:['O','H','B','S','E'].flatMap(t=>take(1,and(th(t),g(0,1)))),
 block1:take(4,and(th('O'),x=>x.ply<2,g(0,2)),dd), block3:take(4,and(play,x=>x.wall1>x.wall0&&x.wall1>=4,g(0,2))), block5:take(4,and(play,g(0,2),x=>x.ply>3&&x.fx.made.some(i=>i>18))), block9:take(4,and(play,g(0,2),x=>x.fx.hits>0&&x.fx.home>=3)), block10:count('S',4), block13:['O','H','B','S','E'].flatMap(t=>take(1,and(th(t),g(1,2)))),
 prime1:take(4,and(th('O'),x=>x.ply>0,g(2,3)),dd), prime3:take(4,and(play,g(1,3),x=>x.wall0>=4&&x.wall1>=4)), prime5:take(3,and(play,x=>x.anch>=2&&x.ply>5)), prime9:take(4,and(th('C'),x=>'DW'.includes(x.act))), prime10:['D','W','T','P'].flatMap(a=>take(1,and(th('C'),x=>x.act===a))), prime13:['H','B','S','E','C'].flatMap(t=>take(1,and(th(t),g(2,3))))};
fs.writeFileSync(path.join(__dirname,'level_sets.json'),JSON.stringify(sets,null,1)+'\n');
// ---------- the Daily's own lists, then Classic ----------
const left={}; for(const k in pool) left[k]=pool[k].filter(x=>!used.has(x)); const need={}; B.DAILY_PLAN.forEach(d=>d.forEach(([t,gr])=>need[t+gr]=(need[t+gr]||0)+1)); const CLASSIC=.4;
let weeks=52; for(const k in need) weeks=Math.min(weeks,Math.floor((left[k]||[]).length*(1-CLASSIC)/need[k])); console.log('weeks of Dailies',weeks,'(the tightest groups decide)');
const daily=B.DAILY_PLAN.map(()=>[]); for(let w=0;w<weeks;w++) B.DAILY_PLAN.forEach((d,i)=>d.forEach(([t,gr])=>daily[i].push(left[t+gr].pop().enc(gr))));
const classic=[]; for(const k in left) classic.push(...left[k].slice(0,40).map(x=>x.enc(x.g))); shuffle(classic);
const per=[0,1,2,3].map(gr=>classic.filter(e=>+e[16]===gr).length); console.log('Classic',classic.length,'by grade',per,'Daily',weeks*21);
fs.writeFileSync(path.join(__dirname,'..','src','puzzles.js'),`// Generated by tools/build_puzzles.js from our own self-play and rollouts. Don't edit.\n// ${classic.length} Classic puzzles (by grade ${per.join(', ')}) and ${weeks*21} Daily positions (${weeks} weeks; one list per weekday, Sunday first).\nconst PUZ_C='${classic.join(',')}';\nconst PUZ_D=[\n${daily.map(a=>`'${a.join(',')}'`).join(',\n')}];\n`);
