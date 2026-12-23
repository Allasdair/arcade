// ===================== Walls: structures, shape masks, the generator and the reachability test =====================
// Walls are text grids, 12 columns wide. A 6-letter row is the left half and is mirrored, so '^' in its last column becomes a
// two-brick keystone in the middle. Letters are in tune.js (SYM); lower case can be held by a keystone, upper case never is.
const mirror=row=>row.length===6?row+[...row].reverse().join(''):row;
const fullGrid=rows=>rows.map(mirror);
// hand-made structures for Classic and the Daily: 'c' is a brick the generator may swap for another material
const STRUCTS={
 arch:['..cccc','.ccccc','cccccc','ccccc^','ccc...','ccc...','ccc...'],
 towers:['ccc...','ccc...','ccc.CC','c*c.CC','ccc.CC','ccc...'],
 lintel:['cccccc','cccccc','ccccc^','.cc...','.cc...','.cc.CC','.cc.CC'],
 dome:['...ccc','..cccc','.ccccc','cccccc','cccc.^','ccc...'],
 gate:['cc..cc','cccccc','c*cccc','ccc..C','ccc..C','ccc...'],
 window:['cccccc','cc..cc','cc..cc','cccccc','ccccc^','cccccc'],
 bridge:['....cc','..cccc','cccccc','ccccc^','cc..cc','c...cc'],
 pagoda:['...ccc','.ccccc','...ccc','.ccccc','...cc^','cccccc'],
 steps:['c.....','cc....','ccc...','cccc..','c*ccc.','cccccc'],
 aqueduct:['cccccc','cccccc','c*c.cc','c.c.cc','c.c..c','c.c..c'],
 chapel:['.....c','....cc','...ccc','..cccc','.ccccc','.cccc^','.cc..c','.cc..c'],
 keepwall:['c.c.cc','cccccc','cccccc','cc*ccc','cc..cc','cc..cc'],
 twin:['.cccc.','cccccc','cc*ccc','cccccc','.cccc.'],
 fan:['ccc..c','.ccc.c','..cccc','...ccc','....c^']};
// shape masks: '#' becomes brick
const MASKS={
 heart:['.###..','######','######','.#####','..####','...###','....##','.....#'],
 ring:['..####','.#####','###...','##....','##....','###...','.#####','..####'],
 cross:['....##','....##','######','######','....##','....##','....##'],
 diamond:['.....#','....##','...###','..####','...###','....##','.....#'],
 crown:['#..#.#','##.###','######','######','######'],
 hourglass:['.#####','..####','...###','....##','...###','..####','.#####'],
 moon:['..####','.#####','.####.','.###..','.####.','.#####','..####'],
 castle:['##.##.','######','.#####','.###.#','.###.#','######'],
 checks:['#.#.#.','.#.#.#','#.#.#.','.#.#.#','#.#.#.','.#.#.#']};
// Can the ball get to every brick that has to go? The ball needs a cell-wide way in from below or over the top; Iron blocks it.
function reachable(grid){ const H=grid.length+2, open=(c,r)=>c>=0&&c<COLS&&r>=0&&r<H&&!(r>=1&&r<=grid.length&&grid[r-1][c]&&grid[r-1][c].toLowerCase()==='i');
  const seen=new Set(), q=[]; for(let c=0;c<COLS;c++){ seen.add(c+','+(H-1)); q.push([c,H-1]); }
  while(q.length){ const [c,r]=q.pop(); for(const [a,b] of [[1,0],[-1,0],[0,1],[0,-1]]) if(open(c+a,r+b)&&!seen.has((c+a)+','+(r+b))){ seen.add((c+a)+','+(r+b)); q.push([c+a,r+b]); } }
  for(let r=0;r<grid.length;r++) for(let c=0;c<COLS;c++){ const ch=grid[r][c]; if(ch!=='.'&&ch.toLowerCase()!=='i'&&!seen.has(c+','+(r+1))) return false; } return true; }
const countReq=grid=>grid.reduce((a,row)=>a+[...row].filter(ch=>ch!=='.'&&ch.toLowerCase()!=='i').length,0);
const countKeys=grid=>grid.reduce((a,row)=>a+(row.replace(/\^\^/g,'*').match(/\*/g)||[]).length,0);
// materials by heat (0-100): what a plain brick may turn into
const MATS=[['s',4,60,46],['g',12,45,22],['p',26,55,9],['n',36,100,22],['i',50,100,7],['m',68,100,5]]; // [letter, from, full at, share % at full]
function material(R,heat){ let x=rnd(R)*100; for(const [l,a,b,w] of MATS){ if(heat<a) continue; const p=w*Math.min(1,0.35+0.65*(heat-a)/(b-a)); if(x<p) return l; x-=p; } return 'c'; }
// a seeded wall. opts: {heat, chain (must have a chain of keystones)}
function genWall(seed,opts){ for(let tries=0;tries<40;tries++){ const w=genOnce(rngFrom(seed+'|'+tries),opts); if(w) return w; }
  return {grid:fullGrid(STRUCTS.arch),chain:null}; }
function genOnce(R,o){ const heat=o.heat, names=Object.keys(STRUCTS), rows=[]; let shape='';
  const useMask=!o.chain&&rnd(R)<0.35;
  if(useMask){ const ks=Object.keys(MASKS); shape=ks[rint(R,ks.length)]; const m=MASKS[shape].map(r=>r.replace(/#/g,'c')); const cand=[]; // a keystone somewhere in the upper part of the shape
    m.forEach((row,r)=>{ for(let c=0;c<6;c++) if(row[c]==='c'&&r>0&&r<m.length-1) cand.push([c,r]); }); const [kc,kr]=cand[rint(R,cand.length)]||[5,1];
    m[kr]=m[kr].slice(0,kc)+(kc===5?'^':'*')+m[kr].slice(kc+1); rows.push(...m); }
  else { shape=names[rint(R,names.length)]; rows.push(...STRUCTS[shape]); }
  if(o.chain||(heat>30&&rows.length<=7&&rnd(R)<0.55)){ let k2; do{ k2=names[rint(R,names.length)]; } while(STRUCTS[k2]===undefined||STRUCTS[k2].length+rows.length>14); rows.push('......',...STRUCTS[k2]); }
  else if(heat>18&&rnd(R)<0.5) rows.push('......',['CCCC..','.CC.CC','C.CC.C','..CCCC'][rint(R,4)]);
  // swap materials: whole rows often share one, so walls look built rather than sprinkled
  const half=rows.map(row=>{ const rowMat=rnd(R)<0.55?material(R,heat):null; return [...row].map(ch=>{ if(ch!=='c'&&ch!=='C') return ch; let m=rowMat&&rnd(R)<0.8?rowMat:material(R,heat); if((rowMat==='i'||rowMat==='p'||rowMat==='m')&&m===rowMat&&rnd(R)<0.6) m='c'; return ch==='C'?m.toUpperCase():m; }).join(''); });
  if(heat>42&&half.length<14&&rnd(R)<0.5) half.push('......','.r..r.');
  const grid=fullGrid(half); if(!reachable(grid)) return null; const n=countReq(grid), K=countKeys(grid); if(n<24||n>(o.max||110)||!K) return null;
  let chain=null; if(K>1&&(o.chain||rnd(R)<0.5)){ chain=[]; for(let i=K-1;i>0;i--) chain.push([i,i-1]); if(rnd(R)<0.4) chain=chain.map(([a,b])=>[b,a]); }
  if(o.chain&&!chain) return null; return {grid,chain,shape,n}; }
// Classic: heat rises with each wall. Every 5th wall is a Vault of Glass and Powder
const classicHeat=(n,diff)=>Math.min(100,({easy:0,normal:8,hard:24}[diff])+(n-1)*({easy:3,normal:4.2,hard:5}[diff]));
function vaultWall(seed){ const R=rngFrom(seed), ks=Object.keys(MASKS), m=MASKS[ks[rint(R,ks.length)]]; return fullGrid(m.map(r=>[...r].map(ch=>ch==='#'?(rnd(R)<0.24?'P':'G'):'.').join(''))); }
