// ===================== What a puzzle asks for, and why a move is best, in plain words =====================
// Only facts that were checked on the position: what must be taken, what is given up, what can be taken back after every
// reply, a new king, a blocked side. The English text is here; translations are in i18n_2_why.js. {0} is a number.
const GOAL_KINDS=['shot','crown','trap','end','save'];
const puzzleGoal=pz=>({k:pz.k,g:pz.g,n:pz.n,side:pz.side});
function goalText(g,tf){ if(g.k==='shot') return g.g>1?tf('Win {0} pieces in {1} moves',g.g,g.n):tf('Win a piece in {0} moves',g.n);
  if(g.k==='crown') return tf('Make a king in {0} moves',g.n); if(g.k==='trap') return tf('Leave them no move, in {0} moves',g.n);
  if(g.k==='end') return tf('Win the game in {0} moves',g.n); return g.n>1?tf('Save the draw: find the only move, {0} times',g.n):tf('Save the draw: find the only move'); }
const GOAL_HOW={shot:'Come out ahead: take at least that many more than you give up.',crown:'Bring a man to the far row without giving up more than you take.',
 trap:'A side that can\'t move loses, even with pieces left on the board.',end:'Take or block their last pieces.',save:'Every other move loses. Yours keeps the game level.'};
const FACT={only:'It\'s the only legal move.',must:'You must jump, and this is the only jump.',pick:'You must jump, but you can choose which jump. This is the right one.',
 take1:'It takes a piece.',take:'It takes {0} pieces in one move.',crown:'It reaches the far row and becomes a king.',
 offer1:'It gives up a piece. They must take it, so you know their reply.',offer:'It gives up {0} pieces. They must take, so you know their reply.',
 back1:'After their jump you can take a piece back.',back:'After their jump you can take {0} pieces.',lose1:'Whatever they play, you can take a piece next.',lose:'Whatever they play, you can take {0} pieces next.',
 crownNext:'Whatever they play, you can make a king next.',row:'It pulls a man off their back row.',
 block:'They still have pieces, but none of them can move, so you win.',last:'It takes their last piece.',
 uniq:'No other move reaches the goal in time.',hold:'Every other move loses.',level:'It keeps the position a draw.',calm:'It keeps the goal within reach whatever they reply.',engine:'Our engine rates it best here.'};
// the facts about move m in position p (nothing about a goal): [{k, a, ar: arrows}]
function moveFacts(p,m,legal){ const ms=legal||legalMoves(p), out=[], s=p.side, hop=m.path.slice(1).map((t,i)=>[m.path[i],t]), add=(k,a,ar)=>out.push({k,a:a||[],ar:ar||[]});
  if(m.c){ if(ms.length===1) add('must',[],hop); else add('pick',[],hop); add(m.n>1?'take':'take1',m.n>1?[m.n]:[],hop); } else if(ms.length===1) add('only',[],hop);
  if(m.crown) add('crown',[],hop);
  const q=clonePos(p); makeMove(q,m); const rs=legalMoves(q);
  if(!rs.length&&!p.give){ add(q.b[q.side]?'block':'last'); return out; } if(!rs.length) return out;
  const forced=rs[0].c!==0; let min=99, cr=true; for(const r of rs){ makeMove(q,r); const ns=legalMoves(q); let t=0, c=false; for(const x of ns){ if(x.n>t) t=x.n; if(x.crown) c=true; } if(t<min) min=t; if(!c) cr=false; unmakeMove(q); }
  if(forced){ const g=Math.max(...rs.map(r=>r.n)); add(g>1?'offer':'offer1',g>1?[g]:[],rs.slice(0,2).map(r=>[r.f,r.t]));
    const home=s===DARK?i=>i>27:i=>i<4; if(rs.every(r=>home(r.f)&&!(q.k&(1<<r.f)))) add('row'); }
  if(min>0&&min<99) add(forced?(min>1?'back':'back1'):(min>1?'lose':'lose1'),min>1?[min]:[]); else if(cr) add('crownNext');
  return out; }
// every move of the player's side in a finished puzzle line: {steps: [{ply, id, note, facts}], given, taken}
function explainLine(pz,moves){ const p=fromFEN(pz.fen), base=clonePos(p), s=p.side, steps=[], goal={k:pz.k,g:pz.g}; let given=0,taken=0,left=pz.n;
  moves.forEach((id,ply)=>{ const ms=legalMoves(p), m=byId(p,id,ms); if(!m) return;
    if(p.side!==s){ given+=m.n; makeMove(p,m); return; }
    taken+=m.n; let f=moveFacts(p,m,ms);
    if(ms.length>1){ if(pz.k==='save'){ const others=ms.filter(x=>x!==m).every(x=>{ makeMove(p,x); const e=egLook(p); unmakeMove(p); return e&&e.win===true; }); if(others) f.push({k:'hold',a:[],ar:[]}); makeMove(p,m); const e=egLook(p); unmakeMove(p); if(e&&e.win===null) f.push({k:'level',a:[],ar:[]}); }
      else if(left<=4||ply===0){ const w=workingMoves(p,goal,left,base); if(w.length===1&&w[0].id===m.id) f.push({k:'uniq',a:[],ar:[]}); else if(!f.length&&w.some(x=>x.id===m.id)) f.push({k:'calm',a:[],ar:[]}); } }
    if(!f.length) f.push({k:'calm',a:[],ar:[[m.f,m.t]]}); if(!f.some(x=>x.ar.length)) f[0].ar=[[m.f,m.t]];
    if(f.length>4) f=f.filter(x=>x.k!=='take1').slice(0,4);
    steps.push({ply,id,note:toNote(p,m,ms),facts:f}); makeMove(p,m); left--; });
  return {steps,given,taken,k:pz.k}; }
const stepText=(st,tf)=>st.facts.map(f=>tf(FACT[f.k],...f.a)).join(' ');
function lineSummary(e,tf){ if(e.k==='save') return tf('The position is a draw: with careful play neither side can win.');
  const c=tf('In all, you gave up {0} and took {1}.',e.given,e.taken); return e.k==='crown'?tf('You have a new king.')+' '+c:e.k==='shot'?c:tf('They can\'t move, so the game is won.'); }
