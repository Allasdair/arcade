// node tools/build_puzzles.js [seconds per process]   → src/puzzles.js and tools/puzzles_report.json
// Self-play between mixed strengths; positions are kept only if the task is proven and a natural-looking move fails it.
// Grades come from the steps a puzzle needs (empty squares, moves that look right but fail, how few moves work), never
// from a bot's win rate. Daily puzzles are set aside first and never appear in Classic.
const fs=require('fs'), path=require('path'), cp=require('child_process'), {load}=require('../tests/lib.js'); const X=load(['engine.js','search.js','book.js','tasks.js']);
const SECS=+process.argv[2]||60, SEED=process.argv[3], PER=88, DAYS=156;
const NEED={e4:140,e5:330,e6:120,e7:320,e8:120,e9:330,e10:120,e11:330,c2:700,c3:420,p1:260,p2:330,p3:60,r:440}; // found in all shards together, then the best mix is chosen
if(SEED!=null){ const rnd=X.rngFor('puz'+SEED), t0=Date.now(), out=[], have={}, want=k=>(have[k]||0)<NEED[k]/4*1.5;
  const shallow=p=>X.think(p,{depth:2,all:true,fresh:true}).root.slice().sort((a,b)=>b.s-a.s).map(r=>r.m);
  const add=(key,k,n,p,score,right,legal)=>{ have[key]=(have[key]||0)+1; out.push({key,code:k+n.toString(36)+X.packPos(p),score:Math.round(score*100)/100,right,legal}); };
  // the task needs a real choice: something fails, and one of the two best-looking moves is among the failures
  const tempt=(p,right)=>{ const top=shallow(p); return right.includes(top[0])?(top[1]!=null&&!right.includes(top[1])?1:0):2; };
  while(Date.now()-t0<SECS*1000){ const p=X.startPos(8), lv=[1+Math.floor(rnd()*4),1+Math.floor(rnd()*4)], got={}; let ply=0, lastE=20;
    while(!X.gameStatus(p).over){ const e=X.empties(p), ms=X.legalMoves(p), me=p.side;
      if(e>=4&&e<=11&&ms.length>=3&&ms.length<=14){ const ek='e'+e; if(lastE-e>=4&&want(ek)&&rnd()<(e%2?.75:.35)){ const v=X.solveMoves(p,{win:1}), right=v.filter(x=>x.s>0).map(x=>x.m); if(right.length&&right.length<=Math.max(1,ms.length*.5)){ const t=tempt(p,right); if(t){
            // moves later in the line that look right but fail
            let q=X.clonePos(p), traps=t===2?1:0, forced=0; while(!X.gameStatus(q).over&&X.empties(q)>1){ if(q.side===me){ const l=X.legalMoves(q); if(l.length===1) forced++; else if(X.empties(q)<e){ const w=X.solveMoves(q,{win:1}).filter(x=>x.s>0).map(x=>x.m); if(w.length<l.length&&!w.includes(shallow(q)[0])) traps++; } } X.makeMove(q,X.solveMoves(q)[0].m); }
            add(ek,'e',e,p,e+1.6*traps+3*(1-right.length/ms.length)-.3*forced,right.length,ms.length); lastE=e; } } }
        if(!got.r&&lastE!==e&&want('r')&&e>=5){ const v=X.solveMoves(p,{win:1}), ok=v.filter(x=>x.s>=0); if(ok.length===1&&ms.length>=4&&v[1].s<0){ const t=tempt(p,[ok[0].m]); if(t){ add('r','r',1,p,e*.7+ms.length*.5+(t===2?3:0),1,ms.length); got.r=1; } } } }
      if(e>=14&&e<=46&&ms.length>=5&&ms.length<=16&&rnd()<.5){ const corner=ms.some(m=>X.isCorner(p,m)), theirs=X.movesFor(p,me^1).some(m=>X.isCorner(p,m));
        for(const k of ['cor','pas']){ if(got[k]||(k==='cor'&&corner)) continue; let n=0; for(let i=k==='cor'?2:1;i<=(e>40?2:3);i++) if(X.force(k,p,me,i)){ n=i; break; } if(!n) continue; const key=k[0]+n; if(!want(key)) continue;
          const pz={k,n}, right=ms.filter(m=>X.judge(pz,p,m,n).ok); if(right.length>ms.length*.45) continue; const t=tempt(p,right); if(!t) continue;
          add(key,k[0],n,p,n*4+(t===2?2:0)+ms.length*.25+4*(1-right.length/ms.length)+(theirs?1:0),right.length,ms.length); got[k]=1; } }
      const m=ply<6||rnd()<.08?ms[Math.floor(rnd()*ms.length)]:X.computerMove(p,lv[p.side],rnd).move; X.makeMove(p,m); ply++; } }
  process.stdout.write(JSON.stringify(out)); }
else (async()=>{ const res=await Promise.all([0,1,2,3].map(i=>new Promise(r=>{ let o=''; const c=cp.spawn(process.execPath,[__filename,SECS,'v1-'+i]); c.stderr.pipe(process.stderr); c.stdout.on('data',d=>o+=d); c.on('close',()=>r(JSON.parse(o))); })));
  const seen=new Set(), all=[]; for(const x of res.flat()){ const c=X.canon(X.unpackPos(x.code.slice(2))).key; if(seen.has(c)) continue; seen.add(c); all.push(x); }
  const by={}; for(const x of all) (by[x.key]=by[x.key]||[]).push(x); console.log('found',Object.fromEntries(Object.entries(by).map(([k,v])=>[k,v.length])));
  const rnd=X.rngFor('RVBANK'), take=(key,n,f)=>{ const pool=X.shuffled((by[key]||[]).filter(f||(()=>true)),rnd).slice(0,n); if(pool.length<n) console.log('SHORT',key,pool.length,'of',n); const s=new Set(pool); by[key]=by[key].filter(x=>!s.has(x)); return pool; };
  const D=[take('e11',DAYS),take('c2',DAYS),take('e5',DAYS),X.shuffled([...take('p1',DAYS/2),...take('p2',DAYS/2)],rnd),take('e7',DAYS),take('c3',DAYS),take('e9',DAYS)]; // Sunday … Saturday
  const grade=(list,per)=>{ list=list.sort((a,b)=>a.score-b.score); const n=Math.min(per*4,list.length), step=list.length/n, pick=[]; for(let i=0;i<n;i++) pick.push(list[Math.floor(i*step)]); const q=Math.floor(n/4); return [0,1,2,3].map(g=>pick.slice(g*q,g===3?n:(g+1)*q)); };
  const C={end:grade(Object.keys(by).filter(k=>k[0]==='e').flatMap(k=>by[k].slice(0,90)),PER),cor:grade([...by.c2.slice(0,220),...by.c3],PER),pas:grade([...by.p1.slice(0,180),...by.p2,...(by.p3||[])],PER),res:grade(by.r,PER)};
  const enc=l=>l.map(x=>x.code.slice(1)).join(''), L={end:'e',cor:'c',pas:'p',res:'r'};
  fs.writeFileSync(path.join(__dirname,'..','src','puzzles.js'),`// Generated by tools/build_puzzles.js. Do not edit by hand.\n// Each puzzle is 18 characters: n (squares left, or moves allowed) and the packed position. Classic: by theme, then grade\n// (Easy, Normal, Hard, Expert). Daily: Sunday to Saturday, the kind first; a separate reserve, never used by Classic.\nconst PUZ_C={\n${Object.keys(C).map(k=>` ${k}:[${C[k].map(l=>`'${enc(l)}'`).join(',')}]`).join(',\n')}};\nconst PUZ_D=[\n${D.map((l,i)=>` ['${l[0].code[0]}','${enc(l)}']`).join(',\n')}];\n`);
  const rep={classic:Object.fromEntries(Object.entries(C).map(([k,g])=>[k,g.map(l=>({count:l.length,score:l.length?[l[0].score,l[l.length-1].score]:0,n:l.reduce((o,x)=>(o[x.code[1]]=(o[x.code[1]]||0)+1,o),{})}))])),daily:D.map(l=>l.length)};
  fs.writeFileSync(path.join(__dirname,'puzzles_report.json'),JSON.stringify(rep,null,1)); console.log(JSON.stringify(rep)); })();
