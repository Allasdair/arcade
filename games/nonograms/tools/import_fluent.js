// Turns emoji from Microsoft's Fluent Emoji (flat style, MIT licence) into small colour grids for the picture library.
//   npm i --prefix /tmp/fl @resvg/resvg-js @iconify-json/fluent-emoji-flat   (only needed to import, never to build or play)
//   node tools/import_fluent.js <node_modules folder> [key …]     reads pictures/fluent.txt, writes pictures/fluent_<size>.txt
// pictures/fluent.txt: one per line, "emoji-id  WxH  Name  [mode]". mode: which cells are filled (see MODES); auto if left out.
const fs=require('fs'), path=require('path'), L=require('./lib.js');
const NM=path.resolve(process.argv[2]||''), only=process.argv.slice(3);
const {Resvg}=require(path.join(NM,'@resvg/resvg-js')), J=JSON.parse(fs.readFileSync(path.join(NM,'@iconify-json/fluent-emoji-flat/icons.json'),'utf8'));
const SRC='Fluent Emoji (MIT)';
// s: silhouette. A number: cells lighter than it (0 … 1) stay empty. dN: cells darker than N stay empty. e: edges between colours stay empty
const MODES=['s','.9','.78','.66','.52','.4','d.3','d.45'];
const lum=([r,g,b])=>(.299*r+.587*g+.114*b)/255, dist=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1],a[2]-b[2]);
const hex=c=>c.map(v=>Math.round(v).toString(16).padStart(2,'0')).join('');
function render(id){ const ic=J.icons[id]||(J.aliases&&J.aliases[id]&&J.icons[J.aliases[id].parent]); if(!ic) throw new Error('no emoji '+id);
  const r=new Resvg(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32">${ic.body}</svg>`,{fitTo:{mode:'width',value:480}}).render(); return {px:r.pixels,W:r.width,H:r.height}; }
function grid(id,C,R){ const {px,W,H}=render(id); let x0=W,x1=0,y0=H,y1=0;
  for(let y=0;y<H;y++) for(let x=0;x<W;x++) if(px[(y*W+x)*4+3]>100){ if(x<x0) x0=x; if(x>x1) x1=x; if(y<y0) y0=y; if(y>y1) y1=y; }
  const w=x1-x0+1, h=y1-y0+1; let k=Math.min(C/w,R/h), kx=Math.min(C/w,k*1.18), ky=Math.min(R/h,k*1.18); // up to 18% stretch to use the grid
  let gw=Math.max(1,Math.round(w*kx)), gh=Math.max(1,Math.round(h*ky)); const ox=(C-gw)>>1, oy=R-gh-((R-gh)>>1), cells=[];
  for(let r=0;r<R;r++) for(let c=0;c<C;c++){ const gx=c-ox, gy=r-oy; if(gx<0||gy<0||gx>=gw||gy>=gh){ cells.push({a:0}); continue; }
    const bins={}; let a=0, n=0; const xa=x0+w*gx/gw, xb=x0+w*(gx+1)/gw, ya=y0+h*gy/gh, yb=y0+h*(gy+1)/gh;
    for(let y=Math.floor(ya);y<yb;y+=1) for(let x=Math.floor(xa);x<xb;x+=1){ n++; const o=(y*W+x)*4; if(px[o+3]<128) continue; a++; const key=(px[o]>>4)+','+(px[o+1]>>4)+','+(px[o+2]>>4), b=bins[key]||(bins[key]=[0,0,0,0]); b[0]++; b[1]+=px[o]; b[2]+=px[o+1]; b[3]+=px[o+2]; }
    const top=Object.values(bins).sort((p,q)=>q[0]-p[0])[0]; cells.push(top?{a:a/n,col:[top[1]/top[0],top[2]/top[0],top[3]/top[0]],share:top[0]/n}:{a:0}); }
  return cells; }
// up to 6 colours, merging the closest
function palette(cells){ let P=[]; for(const c of cells) if(c.a>=.5){ const q=P.find(p=>dist(p.col,c.col)<30); if(q){ q.col=q.col.map((v,i)=>(v*q.n+c.col[i])/(q.n+1)); q.n++; } else P.push({col:c.col.slice(),n:1}); }
  while(P.length>6){ let b=null; for(let i=0;i<P.length;i++) for(let j=i+1;j<P.length;j++){ const d=dist(P[i].col,P[j].col)*Math.min(P[i].n,P[j].n)**.5; if(!b||d<b.d) b={d,i,j}; } const p=P[b.i], q=P[b.j], big=p.n>=q.n?p:q; big.n=p.n+q.n; P.splice(P.indexOf(big===p?q:p),1); }
  return P.sort((a,b)=>b.n-a.n).map(p=>p.col); }
function build(id,C,R,name,mode){ const cells=grid(id,C,R), pal=palette(cells), near=c=>pal.reduce((b,p,i)=>dist(p,c.col)<dist(pal[b],c.col)?i:b,0);
  const ci=cells.map(c=>c.a>=.5?near(c):-1), out=[];
  for(const m of mode?[mode]:MODES){ const on=ci.map((k,i)=>{ if(k<0) return 0; const l=lum(pal[k]); return m==='s'?1:m[0]==='d'?(l>+m.slice(1)?1:0):(l<+m?1:0); });
    const share=on.reduce((a,b)=>a+b,0)/on.length; if(share<.22||share>.86) continue; const sig=on.join(''); if(out.some(o=>o.sig===sig)) continue;
    const sure=cells.map(c=>Math.min(1,Math.abs(c.a-.5)*2)), f=L.fixPicture(sig,R,C,sure); if(!f){ if(mode) out.push({mode:m,sig,fail:1}); continue; }
    let edges=0, lone=0; for(let r=0;r<R;r++) for(let c=0;c<C;c++){ const i=r*C+c; if(ci[i]<0) continue; const nb=[r&&i-C,r<R-1&&i+C,c&&i-1,c<C-1&&i+1].filter(x=>x!==false&&x!==0||(x===0&&(i===C||i===1))); const diff=nb.filter(j=>ci[j]>=0&&f.sol[j]!==f.sol[i]).length; edges+=diff; if(diff===nb.length) lone++; }
    out.push({mode:m,sig,sol:f.sol,flips:f.flips.length,score:Math.min(edges/2/(R+C),1.6)-lone*.12-f.flips.length*.12-Math.abs(share-.58)*1.2}); }
  const good=out.filter(o=>!o.fail).sort((a,b)=>b.score-a.score);
  const make=o=>{ // a filled cell outside the shape takes its neighbour's colour; an empty one inside keeps its own
    const rows=[]; const cc=ci.slice(); for(let i=0;i<cc.length;i++) if(cc[i]<0&&o.sol[i]==='1'){ const r=(i/C)|0, c=i%C; cc[i]=Math.max(0,...[r&&i-C,r<R-1&&i+C,c&&i-1,c<C-1&&i+1].filter(x=>x!==false).map(j=>ci[j])); }
    for(let r=0;r<R;r++) rows.push(cc.slice(r*C,r*C+C).map((k,c)=>k<0?'.':String.fromCharCode((o.sol[r*C+c]==='1'?65:97)+k)).join('')); 
    const an=L.analyse(o.sol,R,C); return {key:id+(C===R&&C===20?'':'')+'-'+C+'x'+R,name,C,R,src:SRC,pal:pal.map(hex),rows,mode:o.mode,flips:o.flips,grade:an.grade,effort:an.effort,par:an.par}; };
  return good.map(make); }
module.exports={build};
if(require.main===module){ const list=fs.readFileSync(path.join(L.PICS,'fluent.txt'),'utf8').split('\n').filter(l=>l.trim()&&!l.startsWith('//')).map(l=>l.split(/\s{2,}|\t/).map(s=>s.trim()));
  const by={}; let miss=0; const all=[]; for(const [id,size,name,mode] of list){ if(only.length&&!only.includes(id)) continue; const [C,R]=size.split('x').map(Number); const v=build(id,C,R,name,mode); if(!v.length){ console.log('not solvable within 4%: '+id+' '+size+(mode?' '+mode:'')); miss++; continue; } (by[size]=by[size]||[]).push(v[0]); all.push(v); }
  if(process.env.CAND) fs.writeFileSync(process.env.CAND,JSON.stringify(all)); else for(const s in by) fs.writeFileSync(path.join(L.PICS,`fluent_${s}.txt`),`// From Microsoft's Fluent Emoji (flat), MIT licence: see LICENSE-FluentEmoji.txt. Made by tools/import_fluent.js.\n`+by[s].map(L.picText).join('\n'));
  console.log(Object.entries(by).map(([s,a])=>s+': '+a.length).join('  ')+(miss?`  (${miss} missing)`:'')); }
