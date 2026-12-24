// 8-Ball and 9-Ball. Pure: reads only the list of events a shot produced, never the clock or the screen.
// A match is one plain object, so it can be saved as it is:
//   turn 0/1, phase 'break'|'play', groups null|['solid','stripe'] by player, hand ''|'any'|'line' (cue ball in hand),
//   fouls in a row by player, safe (shots in a row without a pot), push (a push out is allowed now),
//   choice null|{kind,by} (someone must decide before play goes on), rack null|{winner,why} (rack finished), winner null|0|1 (match)
const Rules=(()=>{
const R=TUNE.R;
const kind=n=>n===0?'cue':n<8?'solid':n===8?'eight':'stripe';
const on=(balls,f)=>balls.filter(b=>b.n&&!b.out&&(!f||f(b.n)));

function newMatch({game='8',racks=1,opts={},breaker=0}={}){
  return {v:1,game,racks,need:(racks+1)/2,opts:{callAll:false,line:false,push:false,...opts},score:[0,0],firstBreak:breaker,no:0,...rackState(breaker)};
}
// clearing a set table alone: any order, or lowest number first. There is only player 0, and a miss just costs a shot.
function newClear(order){return {...newMatch({game:'c'}),phase:'play',hand:'',order:!!order,shots:0,allFouls:0}}
function rackState(breaker){return {turn:breaker,breaker,phase:'break',groups:null,hand:'line',fouls:[0,0],safe:0,push:false,choice:null,rack:null,winner:null}}
function nextRack(m,breaker){const no=m.no+(breaker===undefined?1:0);return {...m,no,...rackState(breaker===undefined?(m.firstBreak+no)%2:breaker)}}

function rack(m,tb,rnd){
  if(m.game==='8')return Physics.rack(tb,rnd);
  // 9-ball: a diamond, 1 in front, 9 in the middle, the rest in any order
  const rest=[2,3,4,5,6,7,8];for(let i=6;i>0;i--){const j=Math.floor(rnd()*(i+1));[rest[i],rest[j]]=[rest[j],rest[i]]}
  const order=[1,rest[0],rest[1],rest[2],9,rest[3],rest[4],rest[5],rest[6]],rows=[1,2,3,2,1],g=2*R+.0003,h=g*Math.sqrt(3)/2,out=[{n:0,x:tb.W/2,y:tb.headY}];let i=0;
  rows.forEach((n,r)=>{for(let j=0;j<n;j++)out.push({n:order[i++],x:tb.W/2+(j-(n-1)/2)*g+(rnd()-.5)*.0002,y:tb.footY-r*h+(rnd()-.5)*.0002})});
  return out;
}

// the balls the player may hit first
function targets(m,balls,p=m.turn){
  if(m.game==='c'&&!m.order)return on(balls).map(b=>b.n);
  if(m.game!=='8'){const l=on(balls).map(b=>b.n);return l.length?[Math.min(...l)]:[]}
  if(!m.groups)return on(balls,n=>n!==8).map(b=>b.n);
  const mine=on(balls,n=>kind(n)===m.groups[p]).map(b=>b.n);return mine.length?mine:[8];
}
const onEight=(m,balls,p=m.turn)=>m.game==='8'&&!!m.groups&&targets(m,balls,p)[0]===8;
// must this shot name a pocket?
const mustCall=(m,balls)=>m.game==='8'&&m.phase==='play'&&(m.opts.callAll||onEight(m,balls));

// put a ball back on the foot spot, or as close behind it as it fits
function respot(tb,balls,n){
  const b=balls.find(b=>b.n===n);let y=tb.footY;while(y>R&&!Physics.free(tb,balls,tb.W/2,y,n))y-=.002;
  if(y<=R){y=tb.footY;while(y<tb.L-R&&!Physics.free(tb,balls,tb.W/2,y,n))y+=.002}
  b.x=tb.W/2;b.y=y;b.out=false;
}

// before: balls before the shot; res: what Physics.simulate returned; shot.call: pocket 0-5; shot.push: declared push out
// returns {m, balls, foul, notes, potted}: the match after the shot, the balls as they now lie, and what to tell the players
function apply(m0,tb,before,res,shot={}){
  const m=JSON.parse(JSON.stringify(m0)),balls=res.balls.map(b=>({...b})),me=m.turn,you=1-me,ev=res.ev,notes=[];
  const legal=targets(m0,before),eight=onEight(m0,before),first=ev.find(e=>e.k==='hit'&&(e.a===0||e.b===0)),hit=first?(first.a===0?first.b:first.a):0;
  const pots=ev.filter(e=>e.k==='pot'&&e.a!==0),potted=pots.map(e=>e.a),scratch=ev.some(e=>e.k==='pot'&&e.a===0);
  const railed=new Set(ev.filter(e=>(e.k==='rail'||e.k==='jaw')&&e.a!==0).map(e=>e.a));
  const railAfter=first&&ev.some(e=>(e.k==='rail'||e.k==='jaw')&&e.t>=first.t),brk=m.phase==='break',push=!!shot.push&&m.push;
  let foul=null;
  if(scratch)foul='scratch';
  else if(!push){
    if(!hit)foul='nohit';
    else if(!legal.includes(hit)&&!(brk&&m.game==='8'))foul=m.game!=='8'?'low':m0.groups?(eight?'need8':hit===8?'eightfirst':'group'):'eightfirst';
    else if(!brk&&!potted.length&&!railAfter)foul='norail';
  }
  const weak=brk&&!potted.length&&railed.size<4; // too soft a break
  if(weak&&m.game==='9'&&!foul)foul='weak';
  m.phase='play';m.hand='';m.push=false;
  const end=(winner,why)=>{m.rack={winner,why};m.score[winner]++;if(m.score[winner]>=m.need)m.winner=winner;return {m,balls,foul,notes,potted,win:winner===me}};
  const pass=()=>{m.turn=you};
  const fouled=()=>{m.fouls[me]++;m.safe=0;m.turn=you;m.hand=m.opts.line?'line':'any'};

  if(m.game==='c'){
    m.shots+=foul?2:1;
    if(foul){m.allFouls++;m.fouls[0]=0;m.hand=scratch?'any':'';for(const n of potted)respot(tb,balls,n)}
    else if(!on(balls).length)return end(0,'clear');
    return {m,balls,foul,notes,potted};
  }
  if(m.game==='9'){
    if(potted.includes(9)){if(!foul&&!push)return end(me,brk?'golden':'nine');respot(tb,balls,9);notes.push('spot9')}
    if(foul){fouled();if(m.fouls[me]>=3)return end(you,'three');if(m.fouls[me]===2)notes.push('two');return {m,balls,foul,notes,potted}}
    m.fouls[me]=0;
    if(push){notes.push('pushed');m.choice={kind:'push',by:you};m.turn=you;return {m,balls,foul,notes,potted}}
    m.push=brk&&m.opts.push;
    if(potted.length)m.safe=0;else{m.safe++;pass()}
  }else{
    if(potted.includes(8)){
      if(brk){respot(tb,balls,8);notes.push('spot8')}
      else if(foul)return end(you,'eightfoul');
      else if(!eight)return end(you,'eightearly');
      else if(pots.find(e=>e.a===8).p!==shot.call)return end(you,'eightpocket');
      else return end(me,'eight');
    }
    if(foul){fouled();return {m,balls,foul,notes,potted}}
    m.fouls[me]=0;
    if(weak){notes.push('weak');m.choice={kind:'break',by:you};m.turn=you;return {m,balls,foul,notes,potted}}
    const good=pots.filter(e=>e.a!==8&&(brk||!m.opts.callAll||e.p===shot.call));
    if(brk){if(!potted.length)pass()}
    else if(!m.groups){
      if(good.length){const k=kind(good[0].a);m.groups=[];m.groups[me]=k;m.groups[you]=k==='solid'?'stripe':'solid';notes.push('groups')}else pass();
    }else if(!good.some(e=>kind(e.a)===m.groups[me])){if(potted.length&&m.opts.callAll&&pots.some(e=>kind(e.a)===m.groups[me]))notes.push('uncalled');pass()}
    if(potted.length)m.safe=0;else m.safe++;
  }
  if(m.safe>=20){m.choice={kind:'stale',by:m.turn};m.safe=0}
  return {m,balls,foul,notes,potted};
}

// answer a choice. Returns the match; rerack is set when the balls must be racked again.
function choose(m0,yes){
  const c=m0.choice,m={...m0,choice:null};if(!c)return {m,rerack:false};
  if(c.kind==='push'){if(!yes)m.turn=1-c.by;return {m,rerack:false}}         // yes: I play it; no: you play it
  if(yes)return {m:nextRack(m,c.kind==='break'?c.by:m.breaker),rerack:true}; // yes: rack them again
  return {m,rerack:false};
}
// the shot clock ran out
function timeout(m0){const m=JSON.parse(JSON.stringify(m0)),me=m.turn,you=1-me;m.fouls[me]++;m.hand=m.opts.line||m.phase==='break'?'line':'any';m.turn=you;m.push=false;
  if(m.phase==='break')m.breaker=you;
  if(m.game==='9'&&m.fouls[me]>=3){m.rack={winner:you,why:'three'};m.score[you]++;if(m.score[you]>=m.need)m.winner=you}return m}
const canPlace=(m,tb,balls,x,y)=>Physics.free(tb,balls,x,y,0)&&(m.hand!=='line'||y>=tb.headY);
return {newMatch,newClear,nextRack,rack,targets,onEight,mustCall,apply,choose,timeout,canPlace,kind,respot};
})();
