// ===================== Backgammon rules =====================
// Our own code. Side 0 is Light, side 1 is Dark. A position is an Int8Array(50): 25 counts for each side, each side
// counting from its own end of the board: index 0 is its ace point, 23 its far point, 24 its bar. Point i of one side
// is point 23−i of the other. Checkers borne off are the ones missing from 15.
const LIGHT=0, DARK=1, BAR=24, OFF=-1;
const rngFor=seed=>{ // cyrb128 → sfc32, as in Sweep
  let h1=1779033703,h2=3144134277,h3=1013904242,h4=2773480762; for(let i=0;i<seed.length;i++){ const k=seed.charCodeAt(i); h1=h2^Math.imul(h1^k,597399067); h2=h3^Math.imul(h2^k,2869860233); h3=h4^Math.imul(h3^k,951274213); h4=h1^Math.imul(h4^k,2716044179); }
  h1=Math.imul(h3^(h1>>>18),597399067); h2=Math.imul(h4^(h2>>>22),2869860233); h3=Math.imul(h1^(h3>>>17),951274213); h4=Math.imul(h2^(h4>>>19),2716044179);
  let a=(h1^h2^h3^h4)>>>0,b=(h2^h1)>>>0,c=(h3^h1)>>>0,d=(h4^h1)>>>0;
  const f=()=>{ const t=(a+b|0)+d|0; d=d+1|0; a=b^b>>>9; b=c+(c<<3)|0; c=(c<<21|c>>>11); c=c+t|0; return (t>>>0)/4294967296; }; for(let i=0;i<12;i++) f(); return f; };
const START_SIDE=[[5,5],[7,3],[12,5],[23,2]];
const startPos=()=>{ const p=new Int8Array(50); for(const [i,n] of START_SIDE){ p[i]=n; p[25+i]=n; } return p; };
const clonePos=p=>p.slice();
const samePos=(a,b)=>{ for(let i=0;i<50;i++) if(a[i]!==b[i]) return false; return true; };
const onBoard=(p,s)=>{ let n=0; for(let i=s*25,e=i+25;i<e;i++) n+=p[i]; return n; };
const borneOff=(p,s)=>15-onBoard(p,s);
const pips=(p,s)=>{ let n=0; for(let i=0,k=s*25;i<25;i++) n+=p[k+i]*(i+1); return n; };
const rearOf=(p,s)=>{ for(let i=24,k=s*25;i>=0;i--) if(p[k+i]) return i; return -1; };
const inContact=p=>rearOf(p,0)+rearOf(p,1)>23;
// a position as 14 characters: for each side and point, that many 1 bits and then a 0
const B64U='ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';
function posId(p){ const b=[]; for(let i=0;i<50;i++){ for(let n=0;n<p[i];n++) b.push(1); b.push(0); } while(b.length<84) b.push(0);
  let s=''; for(let i=0;i<84;i+=6) s+=B64U[b[i]<<5|b[i+1]<<4|b[i+2]<<3|b[i+3]<<2|b[i+4]<<1|b[i+5]]; return s; }
function posFrom(id){ if(typeof id!=='string'||!/^[A-Za-z0-9_-]{14}$/.test(id)) return null; const p=new Int8Array(50); let k=0;
  for(const ch of id){ const v=B64U.indexOf(ch); for(let j=5;j>=0&&k<50;j--){ if(v>>j&1) p[k]++; else k++; } }
  if(k<50||onBoard(p,0)>15||onBoard(p,1)>15) return null;
  for(let i=0;i<24;i++) if(p[i]&&p[25+23-i]) return null; return p; }

// ---------- moving one checker ----------
// Returns {p, hit} or null. from: 0–24 in the mover's own numbering.
function step(p,s,from,d){ const me=s*25, op=25-me; if(!p[me+from]||(p[me+BAR]&&from!==BAR)) return null; const to=from-d;
  if(to>=0){ const o=op+23-to; if(p[o]>1) return null; const q=p.slice(); q[me+from]--; q[me+to]++; let hit=false; if(q[o]===1){ q[o]=0; q[op+BAR]++; hit=true; } return {p:q,hit,to}; }
  const r=rearOf(p,s); if(r>5||(to<-1&&from!==r)) return null; const q=p.slice(); q[me+from]--; return {p:q,hit:false,to:OFF}; }
// why a checker can't use a die (for the message on screen): 'bar', 'blocked', 'home', 'higher' or ''
function stepWhy(p,s,from,d){ const me=s*25, op=25-me; if(step(p,s,from,d)) return ''; if(p[me+BAR]&&from!==BAR) return 'bar'; const to=from-d; if(to>=0) return 'blocked'; return rearOf(p,s)>5?'home':'higher'; }
// the most dice that can still be used
function maxUse(p,s,dice){ if(!dice.length||!onBoard(p,s)) return 0; let best=0; const seen=new Set();
  for(let k=0;k<dice.length;k++){ const d=dice[k]; if(seen.has(d)) continue; seen.add(d); const rest=dice.slice(); rest.splice(k,1);
    for(let f=rearOf(p,s);f>=0;f--){ const r=step(p,s,f,d); if(!r) continue; const u=1+maxUse(r.p,s,rest); if(u>best) best=u; if(best===dice.length) return best; } }
  return best; }
// may this checker use this die now? Both dice must be used if any play allows it; if only one can be, the larger.
// Returns {ok:true, p, hit, to} or {ok:false, why}
function stepLegal(p,s,dice,from,d){ const r=step(p,s,from,d); if(!r) return {ok:false,why:stepWhy(p,s,from,d)};
  const rest=dice.slice(); rest.splice(rest.indexOf(d),1); const most=maxUse(p,s,dice); if(1+maxUse(r.p,s,rest)<most) return {ok:false,why:'both'};
  if(most===1&&dice.length===2&&dice[0]!==dice[1]&&d===Math.min(...dice)){ const hi=Math.max(...dice); for(let f=24;f>=0;f--) if(step(p,s,f,hi)) return {ok:false,why:'larger'}; }
  return {ok:true,p:r.p,hit:r.hit,to:r.to}; }
const diceOf=d=>d[0]===d[1]?[d[0],d[0],d[0],d[0]]:[Math.max(d[0],d[1]),Math.min(d[0],d[1])];
// every way to continue from here with one checker: [{from, to, dice used, steps}], for "Choose where" and dragging
function targetsFrom(p,s,dice,from){ const out=new Map(); const go=(q,rest,f,steps)=>{ const seen=new Set();
    for(const d of rest){ if(seen.has(d)) continue; seen.add(d); const r=stepLegal(q,s,rest,f,d); if(!r.ok) continue; const st=steps.concat([[f,d]]), old=out.get(r.to); if(!old||old.length>st.length) out.set(r.to,st);
      if(r.to>=0){ const left=rest.slice(); left.splice(left.indexOf(d),1); if(left.length) go(r.p,left,r.to,st); } } };
  go(p,dice,from,[]); return out; }

// ---------- all legal plays: one entry for each different resulting position ----------
const plKey=p=>String.fromCharCode.apply(null,PK.map((_,i)=>(p[i*3]|0)<<8|(p[i*3+1]|0)<<4|(p[i*3+2]|0))); const PK=new Array(17).fill(0);
function genPlays(p,s,d1,d2){ const out=new Map(); let depth=0;
  const add=(q,mv,n,d)=>{ if(n<depth) return; if(n>depth){ depth=n; out.clear(); } const k=plKey(q); if(!out.has(k)) out.set(k,{p:q,m:mv,d}); };
  if(d1===d2){ const rec=(q,from,n,mv)=>{ let any=false; if(n<4) for(let f=Math.min(from,rearOf(q,s));f>=0;f--){ const r=step(q,s,f,d1); if(r){ any=true; rec(r.p,f,n+1,mv.concat([[f,r.to,r.hit?1:0]])); } } if(!any) add(q,mv,n,d1); }; rec(p,24,0,[]); }
  else { const hi=Math.max(d1,d2), lo=Math.min(d1,d2);
    for(const [a,b] of [[hi,lo],[lo,hi]]) for(let f=rearOf(p,s);f>=0;f--){ const r=step(p,s,f,a); if(!r) continue; let any=false;
        for(let g=rearOf(r.p,s);g>=0;g--){ const t=step(r.p,s,g,b); if(t){ any=true; add(t.p,[[f,r.to,r.hit?1:0],[g,t.to,t.hit?1:0]],2,0); } } if(!any) add(r.p,[[f,r.to,r.hit?1:0]],1,a); }
    if(depth===1){ const v=[...out.values()]; if(v.some(x=>x.d===hi)) return v.filter(x=>x.d===hi); } }
  if(!out.size) return [{p,m:[],d:0}]; return [...out.values()]; }
const ROLLS=[]; for(let a=1;a<=6;a++) for(let b=1;b<=a;b++) ROLLS.push([a,b]);

// ---------- notation: 13/7 8/7, bar/20, 6/off, * for a hit, (2) for repeats ----------
const ptName=i=>i===BAR?'bar':i===OFF?'off':String(i+1);
function playText(mv){ if(!mv.length) return '—'; const ch=mv.map(m=>({f:m[0],t:[[m[1],m[2]]]}));
  // join steps of the same checker (13/8 8/5 → 13/5) unless the stop in between was a hit
  for(let i=0;i<ch.length;i++) for(let j=0;j<ch.length;j++){ if(i===j||!ch[i]||!ch[j]) continue; const e=ch[i].t[ch[i].t.length-1]; if(e[0]===ch[j].f&&e[0]>=0){ ch[i].t.push(...ch[j].t); ch.splice(j,1); i=-1; break; } }
  const txt=ch.sort((a,b)=>b.f-a.f||b.t[b.t.length-1][0]-a.t[a.t.length-1][0]).map(c=>ptName(c.f)+c.t.filter((x,i)=>x[1]||i===c.t.length-1).map(x=>'/'+ptName(x[0])+(x[1]?'*':'')).join(''));
  const out=[]; for(const t of txt){ const l=out[out.length-1]; if(l&&l[0]===t) l[1]++; else out.push([t,1]); }
  return out.map(([t,n])=>n>1?`${t}(${n})`:t).join(' '); }
// plays in a fixed order, the same on every device (used by share codes, Nearby and the puzzle bank)
const sortedPlays=(p,s,d)=>genPlays(p,s,d[0],d[1]).map(x=>[posId(x.p),x]).sort((a,b)=>a[0]<b[0]?-1:1).map(x=>x[1]);

// ---------- a game or match as a list of events ----------
// g: {len (0 = a single game, or 3, 5, 7), cube, start (position id, optional), side, dice (with start), ev:[…]}
//  o31  opening roll: Light 3, Dark 1 (never equal; the higher starts and plays both)
//  r52  a roll      m<position id>  the play, stored as the position it leads to
//  D T P  double, take, pass        R0:2  Light resigns two points (times the cube)
const winType=(p,w)=>{ const l=1-w; if(borneOff(p,l)) return 1; let b=p[l*25+BAR]; for(let i=18;i<24;i++) b+=p[l*25+i]; return b?3:2; };
function stateNew(g){ const st={len:g.len||0,cubeOn:!!g.cube,score:[0,0],game:1,crawford:false,crawfordDone:false,n:0,rolls:0,turns:[],over:false,winner:-1,last:null}; gameReset(st,g);
  if(g.start){ st.pos=posFrom(g.start); st.side=g.side||0; st.phase=g.dice?'move':'roll'; st.dice=g.dice?g.dice.slice():null; if(g.score){ st.score=g.score.slice(); } if(g.cv) st.cube=g.cv; if(g.owner!=null) st.owner=g.owner; } return st; }
function gameReset(st,g){ st.pos=startPos(); st.side=-1; st.phase='open'; st.dice=null; st.cube=1; st.owner=-1; st.minBehind=[0,0]; }
const canDouble=st=>st.cubeOn&&st.phase==='roll'&&!st.crawford&&(st.owner===-1||st.owner===st.side)&&(st.len?st.score[st.side]+st.cube<st.len:st.cube<64);
function gameEnds(st,w,mult,how){ const pts=mult*st.cube; st.score[w]+=pts; st.last={w,mult,pts,how,cube:st.cube,game:st.game}; st.turns.push({end:1,w,pts,mult,how,game:st.game,n:st.n});
  if(!st.len||st.score[w]>=st.len){ st.phase='over'; st.over=true; st.winner=w; return; }
  st.phase='end'; if(st.crawford){ st.crawford=false; st.crawfordDone=true; } else if(!st.crawfordDone&&st.cubeOn&&(st.score[w]===st.len-1)) st.crawford=true; }
// apply one event; throws on anything not allowed when `check` is set
function applyEv(st,e,check){ const bad=()=>{ throw new Error('invalid'); }; const k=e[0]; if(st.over) bad();
  if(k==='o'){ const a=+e[1], b=+e[2]; if(check&&!/^o[1-6][1-6]$/.test(e)||a===b||(st.phase!=='open'&&st.phase!=='end')) bad(); if(st.phase==='end'){ st.game++; gameReset(st); } st.side=a>b?0:1; st.dice=a>b?[a,b]:[b,a]; st.phase='move'; st.rolls++; st.opening=[a,b]; }
  else if(k==='r'){ if(check&&!/^r[1-6][1-6]$/.test(e)||st.phase!=='roll') bad(); st.dice=[+e[1],+e[2]]; st.phase='move'; st.rolls++; }
  else if(k==='m'){ if(st.phase!=='move') bad(); const before=st.pos, s=st.side, pl=genPlays(before,s,st.dice[0],st.dice[1]); const q=posFrom(e.slice(1)), hit=q&&pl.find(x=>samePos(x.p,q)); if(!hit) bad();
    st.turns.push({s,d:st.dice,m:hit.m,before,n:st.n,game:st.game,plays:pl.length,cube:st.cube,owner:st.owner,score:st.score.slice(),crawford:st.crawford}); st.pos=hit.p; st.dice=null;
    for(const w of [0,1]) st.minBehind[w]=Math.max(st.minBehind[w],pips(st.pos,w)-pips(st.pos,1-w));
    if(!onBoard(st.pos,s)) gameEnds(st,s,winType(st.pos,s),'off'); else { st.side=1-s; st.phase='roll'; } }
  else if(k==='D'){ if(e!=='D'||!canDouble(st)) bad(); st.phase='dbl'; st.turns.push({s:st.side,cubeAct:'D',before:st.pos,n:st.n,game:st.game,cube:st.cube,owner:st.owner,score:st.score.slice(),crawford:st.crawford}); }
  else if(k==='T'){ if(e!=='T'||st.phase!=='dbl') bad(); st.turns.push({s:1-st.side,cubeAct:'T',before:st.pos,n:st.n,game:st.game,cube:st.cube,owner:st.owner,score:st.score.slice(),crawford:st.crawford}); st.cube*=2; st.owner=1-st.side; st.phase='roll'; st.taken=true; }
  else if(k==='P'){ if(e!=='P'||st.phase!=='dbl') bad(); st.turns.push({s:1-st.side,cubeAct:'P',before:st.pos,n:st.n,game:st.game,cube:st.cube,owner:st.owner,score:st.score.slice(),crawford:st.crawford}); gameEnds(st,st.side,1,'drop'); }
  else if(k==='R'){ if(!/^R[01]:[123]$/.test(e)||st.phase==='open'||st.phase==='end') bad(); gameEnds(st,1-(+e[1]),+e[3],'resign'); }
  else bad();
  st.n++; return st; }
// after taking a double, the doubler rolls (no second double): the owner is the other side, so canDouble is false
function stateOf(g,upto,check){ const st=stateNew(g), n=upto==null?g.ev.length:upto; for(let i=0;i<n;i++) applyEv(st,g.ev[i],check); return st; }
// who has to act now: −1 when the game is over or waiting for an opening roll
const actor=st=>st.phase==='dbl'?1-st.side:st.phase==='roll'||st.phase==='move'?st.side:-1;
