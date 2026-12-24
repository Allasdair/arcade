// node tools/trim_par.js   (after build_bank.js)
// The quick searches behind par sometimes find only a long, wandering win, which would set a silly par (up to 253 moves).
// Every par above HIGH gets more searches, from quick to thorough, stopping at the first that brings it to HIGH or below;
// otherwise the shortest win found is kept. Updates src/bank.js and tests/bank_solutions.json.gz.
const path=require('path'), fs=require('fs'), zlib=require('zlib'), os=require('os');
const {Worker,isMainThread,parentPort}=require('worker_threads');
const ROOT=path.join(__dirname,'..'), X=require(path.join(ROOT,'tests','lib.js')).load(['engine.js','solver.js','bank.js','core.js']);
const HIGH=90, RUNS=[[1,2,60000],[2,3,60000],[1,1,150000],[3,2,150000],[2,1,200000]];
if(!isMainThread) parentPort.on('message',({n,c,line,cost})=>{ for(const [wg,wh,limit] of RUNS){ const J=X.makeSolver(X.newGame(n,{cells:c}),{wg,wh,limit}); while(!J.done) J.step(1e5);
    if(J.status==='win'&&J.cost<cost){ cost=J.cost; line=J.solution.join(''); } if(X.parFrom(cost)<=HIGH) break; } parentPort.postMessage({n,c,line,cost}); });
else { const solF=path.join(ROOT,'tests','bank_solutions.json.gz'), bankF=path.join(ROOT,'src','bank.js'), sols=JSON.parse(zlib.gunzipSync(fs.readFileSync(solF))), list=X.bankList(), todo=[];
  for(const e of list) for(let c=e.need;c<=4;c++) if(e.par[c]>HIGH){ const st=X.newGame(e.n,{cells:c}); X.playActions(st,sols[e.n+'|'+c]); todo.push({n:e.n,c,line:sols[e.n+'|'+c],cost:st.moves}); }
  const by=new Map(list.map(e=>[e.n,e])), total=todo.length; let left=total, better=0; console.log(total,'pars above',HIGH);
  const finish=()=>{ let s=fs.readFileSync(bankF,'utf8'); const b36=(x,k)=>x.toString(36).padStart(k,'0'), raw={}; for(const k of [1,2,3,4]) raw[k]=list.filter(e=>e.need===k).map(e=>{ let r=b36(e.n,3); for(let c=k;c<=4;c++) r+=b36(e.par[c],2); return r; }).join('');
    s=s.slice(0,s.indexOf('const BANK_RAW='))+`const BANK_RAW=${JSON.stringify(raw).replace(/","/g,'",\n "')};\n`; fs.writeFileSync(bankF,s); fs.writeFileSync(solF,zlib.gzipSync(JSON.stringify(sols),{level:9}));
    const now=list.flatMap(e=>Object.values(e.par)).filter(p=>p>HIGH); console.log(better,'shortened;',now.length,'still above',HIGH,'· longest',Math.max(...now,0)); process.exit(0); };
  for(let i=0;i<Math.max(1,os.cpus().length-1);i++){ const w=new Worker(__filename), next=()=>{ if(todo.length) w.postMessage(todo.pop()); };
    w.on('message',r=>{ const e=by.get(r.n), par=X.parFrom(r.cost); if(par<e.par[r.c]){ better++; e.par[r.c]=par; sols[r.n+'|'+r.c]=r.line; } if(!--left) finish(); else next(); }); next(); } }
