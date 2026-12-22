// node tools/build_shapes.js → pictures/shapes.txt: Sweep's board shapes as pictures (campaign levels 4, 8 and 12), and the
// Mural finale that puts them together. The shape formulas are Sweep's shapeMask() (games/sweep/src/engine.js).
const fs=require('fs'), path=require('path'), L=require('./lib.js'), {X}=L;
function mask(name,W,H,rng){ const m=[]; for(let y=0;y<H;y++) for(let x=0;x<W;x++){ const u=(x+.5)/W*2-1, v=(y+.5)/H*2-1; let on=true;
    if(name==='ring'){ const r=Math.hypot(u,v); on=r<=1.02&&r>=.5; } else if(name==='heart'){ const a=u*1.22, b=-v*1.25+.22, q=a*a+b*b-1; on=q*q*q-a*a*b*b*b<=0; }
    else if(name==='diamond') on=Math.abs(u)+Math.abs(v)<=1.04; else if(name==='cross') on=Math.abs(u)<=.37||Math.abs(v)<=.37; else if(name==='hourglass') on=Math.abs(u)<=Math.abs(v)*.95+.24;
    else if(name==='islands'){ const p=Math.hypot((u+.5)*1.05,v), q=Math.hypot((u-.5)*1.05,v); on=p<=.52||q<=.52||(Math.abs(v)<=.16&&Math.abs(u)<=.55); } m.push(on?1:0); }
  if(name==='swiss') for(let h=0;h<Math.max(3,Math.round(W*H/42));h++){ const cx=1+rng()*(W-2), cy=1+rng()*(H-2), r=.9+rng()*.9; for(let y=0;y<H;y++) for(let x=0;x<W;x++) if(Math.hypot(x+.5-cx,y+.5-cy)<=r) m[y*W+x]=0; }
  return m; }
const out=[]; function add(key,name,C,R,m,pal,src,col){ const f=L.fixPicture(m.map(v=>v?1:0).join(''),R,C); if(!f) return false; if(f.flips.length) console.log(key,'flips',f.flips.length);
  const rows=[]; for(let r=0;r<R;r++) rows.push(Array.from({length:C},(_,c)=>{ const i=r*C+c, k=col?col[i]:1; return f.sol[i]==='1'?String.fromCharCode(64+(k||1)):name==='Swiss Cheese'?'b':'.'; }).join('')); out.push({key:`${key}-${C}x${R}`,name,C,R,src:src||'Arcade (Sweep shape)',pal,rows}); return true; }
for(const [s,n,C,R,p] of [['heart','Heart',9,9,'e23b3b'],['diamond','Diamond',9,9,'36a9e0'],['cross','Cross',10,10,'3fa34d'],['ring','Ring',13,13,'f5b52e'],['hourglass','Hourglass',13,15,'8d5fd3'],['islands','Twin Islands',15,13,'36b58c'],['heart','Heart',19,17,'e23b3b'],['ring','Ring',19,19,'f5b52e']]) if(!add('shape-'+s,n,C,R,mask(s,C,R),[p])) throw new Error(s+' not solvable');
let k=0; while(!add('shape-swiss','Swiss Cheese',15,15,mask('swiss',15,15,X.rngFor('swiss'+k)),['f5c542','d9a21e'])||X.gradeOf(L.analyse(out[out.length-1].rows.join('').replace(/[A-Z]/g,'1').replace(/[^1]/g,'0'),15,15).n,15,15)==='expert'){ if(out[out.length-1].name==='Swiss Cheese') out.pop(); k++; }
// the finale: a window frame with a Sweep shape in each pane
const m=new Array(400).fill(0), col=new Array(400).fill(0), put=(s,r0,c0,k)=>mask(s,8,8).forEach((v,i)=>{ if(v){ const j=(r0+(i>>3))*20+c0+(i&7); m[j]=1; col[j]=k; } });
put('heart',0,0,1); put('diamond',0,12,2); put('hourglass',12,0,3); put('ring',12,12,4); for(let i=0;i<20;i++) for(const q of [9,10]){ m[q*20+i]=1; col[q*20+i]=5; m[i*20+q]=1; col[i*20+q]=5; }
if(!add('masterpiece','Masterpiece',20,20,m,['e23b3b','36a9e0','8d5fd3','f5b52e','8a5a34'],'Arcade',col)) throw new Error('masterpiece');
fs.writeFileSync(path.join(L.PICS,'shapes.txt'),"// Sweep's board shapes (MIT, from this Arcade) as pictures. Made by tools/build_shapes.js.\n"+out.map(L.picText).join('\n'));
for(const p of L.readPics(path.join(L.PICS,'shapes.txt'))){ const a=L.analyse(p.sol,p.R,p.C); console.log(p.key,a.solved,a.grade,a.effort.toFixed(2),a.par/60); }
