// ===================== The Daily Pour =====================
// FRD1|YYYY-MM-DD picks the weekday's recipe. levels_daily.js lists, for two years of dates, a seed number that the
// solver has beaten, with its shot target and limit. After that the same proven levels come round again (104 whole
// weeks, so weekdays still line up): no player ever gets an unproven Daily.
const DAILY_LABELS=['Tall board, two goals','Clear, 4 flavours','Rescue, 4 flavours','Trick shots','Uncork, 5 flavours','Shaped board, 5 flavours','Rescue with specials, 6 flavours'];
const weekdayOf=date=>{ const [y,m,d]=date.split('-').map(Number); return new Date(Date.UTC(y,m-1,d)).getUTCDay(); };
const dayNum=date=>{ const [y,m,d]=date.split('-').map(Number); return Math.round(Date.UTC(y,m-1,d)/864e5); };
const dateOf=n=>new Date(n*864e5).toISOString().slice(0,10);
function dailyRecipe(date){ const r=rngFor('FRD1|'+date+'|recipe'), pick=a=>a[Math.floor(r()*a.length)], b=()=>2.5+r()*.8;
  switch(weekdayOf(date)){
    case 1: return {fl:4,rows:pick([6,7]),blob:b(),mirror:r()<.3,goals:['clear']};
    case 2: return {fl:4,rows:pick([7,8]),blob:b(),fruit:pick([3,4]),goals:['rescue']};
    case 3: return {trick:3,goals:['clear']};
    case 4: return {fl:5,rows:pick([7,8]),blob:b(),cork:pick([2,3]),goals:['uncork']};
    case 5: return {fl:5,rows:9,shape:pick(Object.keys(SHAPES)),mirror:r()<.7,blob:b(),goals:['clear']};
    case 6: { const R={fl:6,rows:8,blob:b(),fruit:pick([3,4]),goals:['rescue']}; for(const [k,n] of [['ice',5],['fizz',3],['cream',3],['cap',8],['swirl',7]]) if(r()<.45) R[k]=n; if(!R.ice&&!R.fizz&&!R.cream&&!R.cap&&!R.swirl) R.fizz=3; return R; }
    default: { const two=pick([['rescue','uncork'],['rescue','clear'],['uncork','clear']]), R={fl:5,rows:13,blob:b(),tall:true,goals:two}; if(two.includes('rescue')) R.fruit=3; if(two.includes('uncork')) R.cork=2; return R; } } }
const D64='0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz-_';
function dailyCfg(date){ const n=DAILY_LIST.length/3, i=((dayNum(date)-dayNum(DAILY_START))%n+n)%n, src=dateOf(dayNum(DAILY_START)+i), R=dailyRecipe(src); let [k,par,limit]=[0,1,2].map(j=>D64.indexOf(DAILY_LIST[i*3+j]));
  if(R.trick){ k=k*64+par; par=limit=R.trick; } // trick boards are rare, so their seed number has two characters
  return Object.assign(levelCfg(R,'FRD1|'+src+'|'+k,limit),{par,R,label:DAILY_LABELS[weekdayOf(date)],wd:weekdayOf(date)}); }
