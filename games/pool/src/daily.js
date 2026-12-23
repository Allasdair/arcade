// The Daily Table. Two years of layouts were built and checked by tools/build_dailies.js; later dates reuse them, mirrored.
const DAILY_START='2026-12-21', DAILY_N=728; // a Monday; 104 weeks
const DAILY_BALLS=[7,3,4,0,5,5,6], DAILY_ORDER=[1,0,0,0,0,1,0]; // Sunday first; Wednesday is one trick shot
const dayNum=d=>{ const [y,m,dd]=d.split('-').map(Number); return Math.round(Date.UTC(y,m-1,dd)/864e5); };
const dayStr=n=>new Date(n*864e5).toISOString().slice(0,10);
const weekdayOf=d=>new Date(dayNum(d)*864e5).getUTCDay();
function dailyLayout(tb,base,salt){ const wd=weekdayOf(base), n=DAILY_BALLS[wd]; return Tasks.scatter(tb,Tasks.rng('PLD1|'+base+'|'+salt),Array.from({length:n+1},(_,i)=>i),.1); }
// {date, kind:'clear'|'set', wd, par, l, order, goal, sol}
function dailyCfg(date){ const k=dayNum(date)-dayNum(DAILY_START), i=((k%DAILY_N)+DAILY_N)%DAILY_N, flip=Math.floor(k/DAILY_N)%2!==0, base=dayStr(dayNum(DAILY_START)+i), wd=weekdayOf(date), tb=Physics.table('bar'), w=Math.floor(i/7);
  if(wd===3){ const t=DAILY_TRICKS[w], W=tb.W, o={date,wd,kind:'set',par:t.par,l:t.l,goal:t.goal,sol:t.sol}; if(!flip) return o;
    const m=Object.assign(o,{l:Tasks.mirror(tb,t.l),goal:t.goal.zone?{...t.goal,zone:{...t.goal.zone,x:W-t.goal.zone.x}}:t.goal,sol:[(54000-t.sol[0])%36000,t.sol[1],-t.sol[2],t.sol[3]]});
    // a very fine shot can come out differently in the mirror: turn the stored aim by a hair until it works again
    const b=Tasks.toBalls(m.l), a0=m.sol[0]; for(let k=0;k<60;k++){ m.sol[0]=(a0+(k%2?1:-1)*((k+1)>>1)+36000)%36000; if(Tasks.check(m.goal,tb,b,Physics.simulate(tb,b,{a:m.sol[0],p:m.sol[1],x:m.sol[2],y:m.sol[3]},{paths:false}))) break; }
    return m; }
  const j=(w*6+[5,0,1,-1,2,3,4][wd])*2, l=dailyLayout(tb,base,DAILY_SETS[j]);
  return {date,wd,kind:'clear',order:!!DAILY_ORDER[wd],par:DAILY_SETS[j+1],l:flip?Tasks.mirror(tb,l):l}; }
