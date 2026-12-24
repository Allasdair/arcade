// node tools/par.js   Target times from the person bot (never the strong one). Writes PARS, DPAR and REROLL into src/levels.js.
// PARS: each campaign level's median winning time + 10%, rounded up to 5 s. DPAR: a least-squares fit of the Daily's times to
// its bricks. REROLL: days in the next 120 that the person bot can hardly clear, or that run long, get a new seed.
const {load}=require('../tests/lib.js'), fs=require('fs'), path=require('path'), {fork}=require('child_process'), F=path.join(__dirname,'..','src','levels.js');
const med=a=>{ a.sort((x,y)=>x-y); return a.length?a[a.length>>1]:0; }, K=4, START='2026-12-22', DAYS=120;
if(process.argv[2]==='w'){ const X=load(), k=+process.argv[3], out={pars:{},days:[],boss:{}};
  X.LEVELS.forEach((L,i)=>{ if(i%K!==k) return; const t=[]; for(let s=0;s<40;s++){ const st=X.botPlay(X.levelCfg(L),'person',60*900,null,s); if(st.result&&st.result.ok) t.push(st.time/60); } out.pars[L.id]=Math.ceil(med(t)*1.1/5)*5; });
  const n0=X.dayNum(START); for(let i=k;i<DAYS;i+=K){ const date=X.dayDate(n0+i); let m,t,rr=0; for(;rr<8;rr++){ X.REROLL[date]=rr; delete X.DAILY_CACHE[date]; m=X.dailyWall(date); t=[]; for(let s=0;s<10;s++){ const st=X.botPlay(X.dailyCfg(date),'person',60*900,null,s); if(st.result&&st.result.ok) t.push(st.time/60); } if(m.boss?t.length>=5:t.length>=7&&med(t)<=190) break; }
    let n=0,h=0; for(const r of m.grid) for(const c of r){ const q=X.SYM[c.toLowerCase()]; if(q&&q!=='iron'){ n++; h+=X.KINDS[q].hp-1; } }
    out.days.push({date,rr,boss:m.boss?m.boss.id:'',n,h,keys:X.countKeys(m.grid),sp:X.DIFFS[m.diff].v0*(m.mods.includes('fast')?1.12:1)/440,t:med(t)}); }
  process.send(out); }
else { let left=K; const all={pars:{},days:[]}; for(let k=0;k<K;k++) fork(__filename,['w',k]).on('message',o=>{ Object.assign(all.pars,o.pars); all.days.push(...o.days); if(--left===0) write(all); }); }
function solve(A,b){ const n=b.length; for(let i=0;i<n;i++){ let p=i; for(let r=i;r<n;r++) if(Math.abs(A[r][i])>Math.abs(A[p][i])) p=r; [A[i],A[p]]=[A[p],A[i]]; [b[i],b[p]]=[b[p],b[i]]; for(let r=0;r<n;r++) if(r!==i){ const f=A[r][i]/A[i][i]; for(let c=i;c<n;c++) A[r][c]-=f*A[i][c]; b[r]-=f*b[i]; } } return b.map((v,i)=>v/A[i][i]); }
function write(o){ const D=o.days.filter(d=>!d.boss), rows=D.map(d=>[1,d.n,d.h,d.keys]), y=D.map(d=>d.t*d.sp), A=[0,1,2,3].map(i=>[0,1,2,3].map(j=>rows.reduce((a,r)=>a+r[i]*r[j],i===j?2:0))), b=[0,1,2,3].map(i=>rows.reduce((a,r,k)=>a+r[i]*y[k],0)), w=solve(A,b).map(v=>Math.round(v*100)/100);
  const boss={}; for(const id of ['gatehouse','rose','keep']) boss[id]=Math.ceil(med(o.days.filter(d=>d.boss===id).map(d=>d.t))*1.15/5)*5;
  const rr={}; o.days.sort((a,b)=>a.date<b.date?-1:1).forEach(d=>{ if(d.rr) rr[d.date]=d.rr; });
  const sort=Object.fromEntries(Object.entries(o.pars).sort((a,b)=>'vac'.indexOf(a[0][0])-'vac'.indexOf(b[0][0])||a[0].slice(1)-b[0].slice(1)));
  let s=fs.readFileSync(F,'utf8'); const put=(tag,name,v)=>{ s=s.replace(new RegExp(`^const ${name}=.*$`,'m'),`const ${name}=${JSON.stringify(v).replace(/"([a-z]\w*)":/g,'$1:')}; /*${tag}*/`); };
  put('PARS','PARS',sort); put('REROLL','REROLL',rr); put('DPAR','DPAR',{base:w[0],brick:w[1],hit:w[2],key:w[3],boss}); fs.writeFileSync(F,s); console.log(sort,w,boss,rr); }
