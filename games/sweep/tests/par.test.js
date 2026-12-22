// Par times (v1.3): targets come from each board's work, calibrated for casual-to-competent touch players.
const {E,C,ok,section}=require('./lib');
const deal=(W,H,M,mask,opts)=>{ const g=new E.Classic(W,H,M,mask,opts||{}); let s; do{ s=Math.floor(Math.random()*W*H); }while(mask&&!mask[s]); g.click(s%W,Math.floor(s/W)); return g; };
const med=a=>{ a=[...a].sort((x,y)=>x-y); return a[a.length>>1]; };
section('parTime: rounds to 5 s, grows with work, never below 15 s',()=>{
  let prev=0; for(let w=0;w<=1200;w+=5){ const t=E.parTime(w); ok(t%5===0,`par ${t} is a multiple of 5`); ok(t>=prev,`par never shrinks as work grows (${w})`); ok(t>=15,'at least 15 s'); prev=t; }
  ok(E.parTime(100,1.6)>E.parTime(100),'a variant multiplier adds time');
});
section('Standard boards land in the casual-to-competent range',()=>{
  const want={beginner:[9,9,10,45,80],intermediate:[16,16,40,150,225],expert:[30,16,99,300,420]};
  for(const [d,[W,H,M,lo,hi]] of Object.entries(want)){ const p=[]; for(let i=0;i<24;i++) p.push(E.boardPar(deal(W,H,M))); const m=med(p);
    ok(m>=lo&&m<=hi,`${d} median par ${m}s within ${lo}–${hi}s`); }
});
section('Same board, same par (stable across calls and saves)',()=>{
  const g=deal(16,16,40), a=E.boardPar(g), h=new E.Classic(16,16,40); h.setMines(g.mines);
  ok(E.boardPar(g)===a,'repeat call'); ok(E.boardPar(h,null,g.genStats)===a,'rebuilt from the saved mines with the same stats');
});
section('Every campaign level has a stored par, rising through each campaign on average',()=>{
  C.CAMPS.forEach((Cp,ci)=>{ const ps=Cp.levels.map((L,li)=>C.levelSpec(ci,li,false).par);
    Cp.levels.forEach((L,li)=>ok(Number.isInteger(L.par)&&L.par>=15&&L.par%5===0,`${Cp.id} ${li+1} has par (${L.par})`));
    ok(ps.slice(10).reduce((a,b)=>a+b)>ps.slice(0,5).reduce((a,b)=>a+b),`${Cp.id}: late levels allow more time than early ones`); });
  ok(C.levelSpec(1,14).par===C.levelSpec(2,2).par||Math.abs(C.levelSpec(1,14).par-C.levelSpec(2,2).par)<=30,'Intermediate graduation and Full Expert (same board size) have close pars');
});
section('Stored campaign pars match a fresh measurement (within 20%)',()=>{
  for(const [ci,li] of [[0,5],[1,4],[2,2]]){ const sp=C.levelSpec(ci,li,false), p=[]; for(let i=0;i<16;i++) p.push(E.boardPar(deal(sp.W,sp.H,sp.M,sp.mask,{accept:sp.accept})));
    const m=med(p); ok(Math.abs(m-sp.par)<=sp.par*.2,`${C.CAMPS[ci].id} ${li+1}: stored ${sp.par}s vs measured ${m}s`); }
});
section('Puzzle par counts only what is left to solve',()=>{
  const sp=C.levelSpec(1,9,false), pz=E.makePuzzle(sp.W,sp.H,sp.M,{mask:sp.mask,accept:sp.accept}); ok(!!pz,'puzzle generated');
  if(pz){ const g=new E.Classic(sp.W,sp.H,sp.M,sp.mask); g.setMines(pz.mines); let fl=0; for(const v of pz.mk) fl+=v;
    const part=E.boardPar(g,pz.rev,{pair:1,count:0},sp.M-fl), whole=E.boardPar(g,null,pz.stats); ok(part<whole,`part-solved par ${part}s < whole-board ${whole}s`); }
});
