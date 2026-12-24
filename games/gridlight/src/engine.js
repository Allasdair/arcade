// ===================== Gridlight engine =====================
// Pure: no DOM, no timers. The game state is plain JSON, so saves resume exactly.
// A board is W columns by H rows, numbered row by row. Cells hold 0 (off), 1 (lit; red in Colour) or 2 (green, Colour only).

// ---------- seeded RNG (as in Sweep): cyrb128 → sfc32 ----------
function cyrb128(str){ let h1=1779033703,h2=3144134277,h3=1013904242,h4=2773480762;
  for(let i=0,k;i<str.length;i++){ k=str.charCodeAt(i); h1=h2^Math.imul(h1^k,597399067); h2=h3^Math.imul(h2^k,2869860233); h3=h4^Math.imul(h3^k,951274213); h4=h1^Math.imul(h4^k,2716044179); }
  h1=Math.imul(h3^(h1>>>18),597399067); h2=Math.imul(h4^(h2>>>22),2869860233); h3=Math.imul(h1^(h3>>>17),951274213); h4=Math.imul(h2^(h4>>>19),2716044179);
  return [(h1^h2^h3^h4)>>>0,(h2^h1)>>>0,(h3^h1)>>>0,(h4^h1)>>>0]; }
function sfc32(a,b,c,d){ return function(){ a>>>=0;b>>>=0;c>>>=0;d>>>=0; let t=(a+b)|0; a=b^(b>>>9); b=(c+(c<<3))|0; c=(c<<21)|(c>>>11); d=(d+1)|0; t=(t+d)|0; c=(c+t)|0; return (t>>>0)/4294967296; }; }
const rngFor=str=>{ const s=cyrb128(String(str)); return sfc32(s[0],s[1],s[2],s[3]); };

// ---------- boards: plain sizes ('5x5') and Sweep's shapes with their size ('heart9') ----------
const SHAPE_NAMES={ring:'Ring',heart:'Heart',diamond:'Diamond',cross:'Cross',hourglass:'Hourglass',swiss:'Swiss Cheese',islands:'Twin Islands'};
function shapeMask(name,W,H,rng){ const m=new Uint8Array(W*H);
  for(let y=0;y<H;y++) for(let x=0;x<W;x++){ const u=(x+.5)/W*2-1, v=(y+.5)/H*2-1; let on=1;
    if(name==='ring'){ const r=Math.hypot(u,v); on=r<=1.02&&r>=.5; }
    else if(name==='heart'){ const X=u*1.22, Y=-v*1.25+.22, a=X*X+Y*Y-1; on=a*a*a-X*X*Y*Y*Y<=0; }
    else if(name==='diamond') on=Math.abs(u)+Math.abs(v)<=1.04;
    else if(name==='cross') on=Math.abs(u)<=.37||Math.abs(v)<=.37;
    else if(name==='hourglass') on=Math.abs(u)<=Math.abs(v)*.95+.24;
    else if(name==='islands'){ const r1=Math.hypot((u+.5)*1.05,v), r2=Math.hypot((u-.5)*1.05,v); on=r1<=.52||r2<=.52||(Math.abs(v)<=.16&&Math.abs(u)<=.55); }
    m[y*W+x]=on?1:0; }
  if(name==='swiss'){ const holes=Math.max(3,Math.round(W*H/9)); // Sweep's holes, smaller and closer together for a 9×9
    for(let h=0;h<holes;h++){ const cx=1+Math.floor(rng()*(W-2)), cy=1+Math.floor(rng()*(H-2)); m[cy*W+cx]=0; if(rng()<.35) m[cy*W+Math.min(W-2,cx+1)]=0; } }
  // cut away empty rows and columns, so the shape fills its frame
  const xs=[], ys=[]; m.forEach((v,i)=>{ if(v){ xs.push(i%W); ys.push((i/W)|0); } }); const x0=Math.min(...xs), y0=Math.min(...ys), w=Math.max(...xs)-x0+1, h=Math.max(...ys)-y0+1, o=new Uint8Array(w*h);
  for(let y=0;y<h;y++) for(let x=0;x<w;x++) o[y*w+x]=m[(y+y0)*W+x+x0]; return {W:w,H:h,mask:o}; }
const BOARDS={};
function boardOf(key){ if(BOARDS[key]) return BOARDS[key]; const sq=/^(\d)x(\d)$/.exec(key); let b;
  if(sq) b={key,W:+sq[1],H:+sq[2],mask:null,shape:null};
  else { const m=/^([a-z]+)(\d)$/.exec(key), n=+m[2]; b=Object.assign({key,shape:m[1]},shapeMask(m[1],n,n,rngFor('gridlight '+key))); }
  b.cells=[]; for(let i=0;i<b.W*b.H;i++) if(!b.mask||b.mask[i]) b.cells.push(i); return BOARDS[key]=b; }
const boardName=key=>{ const b=boardOf(key); return b.shape?SHAPE_NAMES[b.shape]:b.W+'×'+b.H; };

// ---------- patterns: what a press changes ----------
// Hex and Knight are Sweep's lists. Plus, X and Wrap have their own short lists (Sweep's square lists hold all 8 neighbours).
const OFF_PLUS=[[0,-1],[-1,0],[1,0],[0,1]], OFF_X=[[-1,-1],[1,-1],[-1,1],[1,1]], OFF_KN=[[1,2],[2,1],[2,-1],[1,-2],[-1,-2],[-2,-1],[-2,1],[-1,2]];
const OFF_HEX=[[[-1,0],[1,0],[-1,-1],[0,-1],[-1,1],[0,1]],[[-1,0],[1,0],[0,-1],[1,-1],[0,1],[1,1]]]; // even rows, odd rows (shifted right)
const PATTERNS=['plus','x','hex','wrap','knight'], PAT_NAMES={plus:'Plus',x:'X',hex:'Hex',wrap:'Wrap',knight:'Knight'};
const TOGGLES={};
// toggles[i]: the cell itself first, then the cells of its pattern
function togglesOf(key,pat){ const k=key+'|'+pat; if(TOGGLES[k]) return TOGGLES[k]; const {W,H,mask}=boardOf(key), out=new Array(W*H);
  for(let y=0;y<H;y++) for(let x=0;x<W;x++){ const i=y*W+x, a=[]; if(!mask||mask[i]){ a.push(i);
      for(const [dx,dy] of pat==='hex'?OFF_HEX[y&1]:pat==='knight'?OFF_KN:pat==='x'?OFF_X:OFF_PLUS){ let nx=x+dx, ny=y+dy; if(pat==='wrap'){ nx=(nx+W)%W; ny=(ny+H)%H; }
        if(nx<0||ny<0||nx>=W||ny>=H) continue; const j=ny*W+nx; if((!mask||mask[j])&&!a.includes(j)) a.push(j); } } out[i]=a; }
  return TOGGLES[k]=out; }

// ---------- a game ----------
// p: {board, pat, col (0 or 1: Colour), grade, start (one digit per cell), min, par}
// cfg: limit (presses allowed), noundo, dark (the lights hide after a moment)
const statesOf=p=>p.col?3:2;
function newGame(p,cfg){ return {v:1,cells:[...p.start].map(Number),hist:[],presses:0,undos:0,hints:0,shown:false,time:0,won:false,lost:false,cfg:Object.assign({limit:0,noundo:false,dark:false},cfg||{}),
  chase:true}; } // chase: every press so far followed the light-chasing method
const litCount=st=>st.cells.reduce((a,v)=>a+(v?1:0),0);
const presses0=(cells,p,i,n)=>{ const k=statesOf(p); for(const j of togglesOf(p.board,p.pat)[i]) cells[j]=(cells[j]+n)%k; };
function endTurn(st){ st.presses++; st.won=st.cells.every(v=>!v); if(!st.won&&st.cfg.limit&&st.presses>=st.cfg.limit) st.lost=true; }
// Returns the cells that changed, or null
function press(st,p,i){ if(st.won||st.lost) return null; const t=togglesOf(p.board,p.pat)[i]; if(!t||!t.length) return null; const {W}=boardOf(p.board);
  if(i>=W&&!st.cells[i-W]) st.chase=false;
  presses0(st.cells,p,i,1); st.hist.push(i); endTurn(st); return {cell:i,changed:t,won:st.won,lost:st.lost}; }
const canUndo=st=>!st.won&&!st.lost&&!st.cfg.noundo&&st.hist.length>0;
// Unlimited, and every undo counts as a press
function undo(st,p){ if(!canUndo(st)) return null; const i=st.hist.pop(); presses0(st.cells,p,i,statesOf(p)-1); st.undos++; st.chase=false; endTurn(st); return {cell:i,changed:togglesOf(p.board,p.pat)[i],won:st.won,lost:st.lost}; }
// how often each cell has been pressed, less the presses that cancel out
function pressMarks(st,p){ const k=statesOf(p), o=st.cells.map(()=>0); for(const i of st.hist) o[i]=(o[i]+1)%k; return o; }
