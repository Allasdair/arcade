// Small drawings for the game tiles, in the theme's colours.
function art(kind){ const a='var(--accent)', s='var(--sub)';
  if(kind==='sweep'){ const n=[['','1','',''],['1','2','⚑',''],['','2','3','1'],['','1','⚑','1']]; let c='';
    n.forEach((r,y)=>r.forEach((v,x)=>{ const X=4+x*15,Y=4+y*14, open=v!=='⚑'&&!(x===3&&y<2);
      c+=`<rect x="${X}" y="${Y}" width="13" height="12" rx="2.5" fill="${open?'var(--panel)':a}" opacity="${open?1:.85}"/>`;
      if(v&&v!=='⚑') c+=`<text x="${X+6.5}" y="${Y+9.3}" font-size="8.5" font-weight="800" text-anchor="middle" fill="${a}" font-family="Inter,sans-serif">${v}</text>`;
      if(v==='⚑') c+=`<path d="M${X+5} ${Y+9.5}V${Y+2.5}l4.5 2-4.5 2" fill="var(--accentInk)" stroke="var(--accentInk)" stroke-width="1"/>`; }));
    return `<svg viewBox="0 0 66 62" width="70" height="60">${c}</svg>`; }
  if(kind==='snake') return `<svg viewBox="0 0 70 50" width="74" height="54"><path d="M8 38h18V14h18v22h14" fill="none" stroke="${s}" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"/><circle cx="58" cy="36" r="2" fill="var(--bg)"/><circle cx="60" cy="14" r="4" fill="${s}"/></svg>`;
  if(kind==='tiles'){ const v=[['2','4','8'],['','16','32'],['','','64']]; let c='';
    v.forEach((r,y)=>r.forEach((n,x)=>{ const X=6+x*20,Y=2+y*18, on=n!=='', big=n.length>1;
      c+=`<rect x="${X}" y="${Y}" width="18" height="16" rx="3" fill="${on?a:'var(--panel)'}" opacity="${on?(0.45+n.length*.2):1}"/>`;
      if(on) c+=`<text x="${X+9}" y="${Y+11.3}" font-size="${big?7.5:9}" font-weight="800" text-anchor="middle" fill="var(--accentInk)" font-family="Inter,sans-serif">${n}</text>`; }));
    return `<svg viewBox="0 0 72 56" width="76" height="58">${c}</svg>`; }
  if(kind==='linefall'){ // a narrow well: a settled stack with one row about to clear, and a piece falling in
    const C=7, cell=7.2, X0=36-C*cell/2, Y0=4, rows=['.......','...##..','.......','.......','#..#...','##.####','#######'], on=new Set(['1,3','1,4','2,4']);
    let c=`<rect x="${X0-2}" y="${Y0-2}" width="${C*cell+4}" height="${rows.length*cell+4}" rx="3" fill="var(--panel)"/>`;
    rows.forEach((r,y)=>[...r].forEach((v,x)=>{ const fall=y<3; if(v!=='#'&&!(fall&&on.has(y+','+x))) return;
      c+=`<rect x="${X0+x*cell+.6}" y="${Y0+y*cell+.6}" width="${cell-1.2}" height="${cell-1.2}" rx="1.4" fill="${a}" opacity="${fall?1:y===6?.95:.55}"/>`; }));
    return `<svg viewBox="0 0 72 60" width="76" height="62">${c}</svg>`; }
  if(kind==='drift'){ // a ship with a thruster trail, firing at a cracked rock, with two small rocks drifting
    const rock=(cx,cy,r,o)=>{ let d=''; for(let i=0;i<9;i++){ const ang=i/9*6.283, k=r*(.78+.22*((i*7+3)%5)/4); d+=(i?'L':'M')+(cx+Math.cos(ang)*k).toFixed(1)+' '+(cy+Math.sin(ang)*k).toFixed(1); }
      return `<path d="${d}Z" fill="none" stroke="${s}" stroke-width="2" stroke-linejoin="round" opacity="${o}"/>`; };
    return `<svg viewBox="0 0 72 56" width="76" height="58">${rock(52,18,12,1)}<path d="M48 14l4 5-2 4" fill="none" stroke="${s}" stroke-width="1.3"/>${rock(60,42,5,.8)}${rock(36,8,4,.7)}
      <path d="M8 46l10-3" stroke="${s}" stroke-width="2" stroke-linecap="round" opacity=".35"/><path d="M12 49l7-2.5" stroke="${s}" stroke-width="1.5" stroke-linecap="round" opacity=".25"/>
      <path d="M30 36L17 40l4-6-4-7z" fill="${a}" transform="rotate(-8 24 36)"/>
      <circle cx="35" cy="31" r="1.6" fill="${a}"/><circle cx="40" cy="27.5" r="1.6" fill="${a}"/></svg>`; }
  if(kind==='tilecraft'){ // letter tiles crossing on a board, with their point values
    const T=(x,y,ch,v)=>`<rect x="${x}" y="${y}" width="13" height="13" rx="2.5" fill="${a}"/><text x="${x+6.2}" y="${y+10}" font-size="9" font-weight="800" text-anchor="middle" fill="var(--accentInk)" font-family="Inter,sans-serif">${ch}</text><text x="${x+11.2}" y="${y+11.6}" font-size="3.6" font-weight="700" text-anchor="end" fill="var(--accentInk)" font-family="Inter,sans-serif">${v}</text>`;
    let g=''; for(let y=0;y<4;y++) for(let x=0;x<5;x++) g+=`<rect x="${4+x*14}" y="${2+y*14}" width="13" height="13" rx="2" fill="var(--panel)"/>`;
    return `<svg viewBox="0 0 74 58" width="76" height="60">${g}<rect x="46" y="44" width="13" height="13" rx="2" fill="${s}" opacity=".35"/>${T(4,16,'W',5)}${T(18,16,'O',1)}${T(32,16,'R',1)}${T(46,16,'D',2)}${T(32,2,'A',1)}${T(32,30,'Y',4)}</svg>`; }
  if(kind==='solitaire'){ // a fanned column of cards
    const card=(x,y,r,lbl,red)=>`<g transform="rotate(${r} ${x+11} ${y+30})"><rect x="${x}" y="${y}" width="22" height="30" rx="3" fill="var(--panel)" stroke="${s}" stroke-width="1.2"/><text x="${x+4}" y="${y+10}" font-size="8" font-weight="800" fill="${red?'#c8463d':a}" font-family="Inter,sans-serif">${lbl}</text></g>`;
    return `<svg viewBox="0 0 74 58" width="76" height="60">${card(14,16,-14,'K',0)}${card(26,12,0,'Q',1)}${card(38,16,14,'A',0)}</svg>`; }
  if(kind==='mahjong'){ // stacked tiles with offset shadows
    const tile=(x,y,o,m)=>`<rect x="${x+2}" y="${y+2}" width="14" height="18" rx="2.5" fill="${s}" opacity=".35"/><rect x="${x}" y="${y}" width="14" height="18" rx="2.5" fill="var(--panel)" stroke="${s}" stroke-width="1"/>${m}`;
    const dots=(x,y,n)=>[...Array(n)].map((_,i)=>`<circle cx="${x+4+(i%2)*6}" cy="${y+5+Math.floor(i/2)*4.5}" r="1.6" fill="${a}"/>`).join('');
    const bars=(x,y)=>`<rect x="${x+4}" y="${y+4}" width="2" height="10" rx="1" fill="${a}"/><rect x="${x+8}" y="${y+4}" width="2" height="10" rx="1" fill="${a}"/>`;
    return `<svg viewBox="0 0 74 58" width="76" height="60">${tile(8,30,1,dots(8,30,4))}${tile(23,30,1,bars(23,30))}${tile(38,30,1,dots(38,30,2))}${tile(53,30,1,bars(53,30))}${tile(16,10,1,dots(16,10,6))}${tile(31,10,1,bars(31,10))}${tile(46,10,1,dots(46,10,3))}</svg>`; }
  if(kind==='sudoku'){ // a 3x3 box of a grid, part filled, with heavier box lines
    const v=['5','','8','','3','','1','','9']; let c='';
    v.forEach((n,i)=>{ const x=17+(i%3)*13, y=6+Math.floor(i/3)*15; c+=`<rect x="${x}" y="${y}" width="12" height="14" rx="1.5" fill="var(--panel)"/>`;
      if(n) c+=`<text x="${x+6}" y="${y+10.5}" font-size="9" font-weight="800" text-anchor="middle" fill="${i===4?a:s}" font-family="Inter,sans-serif">${n}</text>`; });
    return `<svg viewBox="0 0 74 58" width="76" height="60"><rect x="15" y="4" width="43" height="50" rx="3" fill="none" stroke="${a}" stroke-width="1.6"/>${c}</svg>`; }
  if(kind==='chess'){ // a corner of the board with a knight standing on it
    let c=''; for(let y=0;y<4;y++) for(let x=0;x<5;x++) c+=`<rect x="${4+x*13}" y="${4+y*12.5}" width="13" height="12.5" fill="${(x+y)%2?s:'var(--panel)'}" opacity="${(x+y)%2?.35:1}"/>`;
    return `<svg viewBox="0 0 74 58" width="76" height="60"><g>${c}</g><path d="M30 50h22l-1.5-5h-2.5c-1-6 1-10 4-15l-1-9c-1-3-4-6-9-7l-1.5-3-2 3.5-1.5-2-1 3.5c-4 3-6 7-7 12l3 2.5 3-2.5 4-1c-2 4-6 7-8 11v3h-2z" fill="${a}" stroke="var(--bg)" stroke-width="1.4" stroke-linejoin="round"/><circle cx="37" cy="21" r="1.3" fill="var(--accentInk)"/></svg>`; }
  if(kind==='quintessence'){ // a small board of element gems with a Prism star in the middle
    const g=(x,y,k)=>{ const o=[1,.55,.3][k]; return k===0?`<path d="M${x} ${y-6}l6 6-6 6-6-6z" fill="${a}" opacity="${o}"/>`:k===1?`<circle cx="${x}" cy="${y}" r="5.5" fill="${a}" opacity="${o}"/>`:`<rect x="${x-5}" y="${y-5}" width="10" height="10" rx="2.5" fill="${a}" opacity="${o+.15}"/>`; };
    let c=''; const pat=[[0,1,2,1,0],[2,0,-1,2,1],[1,2,0,1,2]];
    pat.forEach((r,y)=>r.forEach((k,x)=>{ if(k>=0) c+=g(9+x*14,10+y*15,k); }));
    return `<svg viewBox="0 0 74 48" width="80" height="52">${c}<path d="M37 16l2.6 5.3 5.9.9-4.3 4.1 1 5.8-5.2-2.7-5.2 2.7 1-5.8-4.3-4.1 5.9-.9z" fill="${a}" stroke="var(--bg)" stroke-width="1.2" stroke-linejoin="round"/></svg>`; }
  if(kind==='starling'){ // a swarm in formation above, a fighter firing up from below
    let c=''; for(let y=0;y<2;y++) for(let x=0;x<5;x++) c+=`<path d="M${11+x*13} ${8+y*11}l5 3-1.6 4.5h-6.8L${6+x*13} ${11+y*11}z" fill="${a}" opacity="${y?.45:.8}"/>`;
    return `<svg viewBox="0 0 74 58" width="76" height="60">${c}<rect x="36" y="30" width="2" height="6" rx="1" fill="${a}"/><path d="M37 38l3 5 5 4v4h-16v-4l5-4z" fill="${a}"/><circle cx="37" cy="45" r="1.3" fill="var(--accentInk)"/></svg>`; }
  if(kind==='spellsight'){ // a row of rune stones: lit (filled, star), glimmer (ring), dark (flat)
    const st=(x,k)=>k===0?`<rect x="${x}" y="19" width="12" height="14" rx="3.5" fill="${a}"/><path d="M${x+6} 22.5l1.2 2.6 2.7.4-2 1.9.5 2.7-2.4-1.3-2.4 1.3.5-2.7-2-1.9 2.7-.4z" fill="var(--accentInk)"/>`
      :k===1?`<rect x="${x+.8}" y="19.8" width="10.4" height="12.4" rx="3" fill="none" stroke="${a}" stroke-width="1.6"/><circle cx="${x+6}" cy="26" r="2.6" fill="none" stroke="${a}" stroke-width="1.3"/>`
      :`<rect x="${x}" y="19" width="12" height="14" rx="3.5" fill="${a}" opacity=".25"/>`;
    return `<svg viewBox="0 0 74 52" width="80" height="56">${[0,2,1,2,0].map((k,i)=>st(4+i*14,k)).join('')}<path d="M8 41h58" stroke="${a}" stroke-width="1.5" opacity=".3" stroke-linecap="round"/></svg>`; }
  if(kind==='forage'){ // a word traced through four stones: the trace runs behind them, lit stones solid, the rest dim
    const on=[0,4,5,7], X=i=>14+(i%3)*17, Y=i=>4+Math.floor(i/3)*16; let c='';
    for(let i=0;i<9;i++) c+=`<rect x="${X(i)}" y="${Y(i)}" width="12" height="12" rx="3.5" fill="${a}" opacity="${on.includes(i)?1:.22}"/>`;
    const path=`<path d="M${on.map(i=>`${X(i)+6} ${Y(i)+6}`).join(' L')}" fill="none" stroke="${a}" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round" opacity=".55"/>`;
    return `<svg viewBox="0 0 74 54" width="80" height="58">${path}${c}<circle cx="${X(0)+6}" cy="${Y(0)+6}" r="1.8" fill="var(--accentInk)"/></svg>`; }
  if(kind==='nonograms'){ let c=''; const g=['01110','11011','11111','01010','01110']; g.forEach((r,y)=>[...r].forEach((v,x)=>{ c+=`<rect x="${10+x*10}" y="${3+y*10}" width="9" height="9" rx="1.5" fill="${v==='1'?s:'var(--panel)'}"/>`; })); return `<svg viewBox="0 0 70 56" width="74" height="58">${c}</svg>`; }
  if(MORE_ART[kind]) return `<svg viewBox="0 0 74 58" width="76" height="60">${MORE_ART[kind](a,s)}</svg>`;
  return `<svg viewBox="0 0 70 50" width="74" height="54"><path d="M10 30h50l-7 10H17z" fill="${s}"/><path d="M26 30V16h16v14M33 16V8" fill="none" stroke="${s}" stroke-width="3"/><path d="M6 44q6-4 12 0t12 0 12 0 12 0 12 0" fill="none" stroke="${s}" stroke-width="2"/></svg>`; }
// The 13 games added in 0.23, on a 74 x 58 canvas. Names are kept local so they can't clash with the rest of the script.
const MORE_ART=(()=>{ const R=(x,y,w,h,r,f,o=1)=>`<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${f}" opacity="${o}"/>`, Ci=(x,y,r,f,o=1)=>`<circle cx="${x}" cy="${y}" r="${r}" fill="${f}" opacity="${o}"/>`;
return {
  gridlight(a,s){ let c=''; ['0100','1110','0101','0010'].forEach((r,y)=>[...r].forEach((v,x)=>c+=R(11+x*13.4,2+y*13.4,12,12,3.5,v==='1'?a:'var(--panel)'))); return c; },
  froth(a,s){ let c=''; ['012010','10212','020101'].forEach((r,y)=>[...r].forEach((v,x)=>c+=Ci(12+x*10+(y%2?5:0),8+y*9,4.6,a,[1,.55,.25][v]))); return c+Ci(37,51,4.6,a)+`<path d="M37 43l6-8" stroke="${s}" stroke-width="1.6" stroke-dasharray="2 2.6" stroke-linecap="round"/>`; },
  gildedcrypt(a,s){ return `<path d="M6 6h62v46H6zM6 20h16M34 6v16h14M22 34v18M22 34h14M50 34h18M50 34v8" fill="none" stroke="${s}" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" opacity=".7"/>`+[12,20,28].map(x=>Ci(x,27,1.7,a)).join('')+Ci(58,27,5,a)+Ci(58,27,2.2,'var(--accentInk)')+`<path d="M36 39a6 6 0 0 1 12 0v4h-2.5v3h-7v-3H36z" fill="${a}"/>`+Ci(39.8,40,1.4,'var(--accentInk)')+Ci(44.2,40,1.4,'var(--accentInk)'); },
  keystone(a,s){ let c=''; for(let y=0;y<3;y++) for(let x=0;x<5;x++) if(!(y===1&&x===2)) c+=R(6+x*12.6,4+y*8,11.4,6.8,1.6,a,[.75,.5,.3][y]); return c+`<path d="M30 11.5h14l-2.5 8.5h-9z" fill="${a}"/>`+Ci(46,38,3,a)+R(27,49,22,4.6,2.3,a); },
  safeacross(a,s){ return R(4,4,66,11,3,s,.2)+R(4,31,66,11,3,s,.2)+R(12,17.5,17,10,3,s,.75)+R(46,17.5,17,10,3,s,.75)+[14,32,50].map(x=>R(x,35.7,9,1.6,.8,'var(--panel)')).join('')+`<path d="M26 53c0-11 6-15 12-15 7 0 10 5 11 9l4 3.5-4 2.5z" fill="${a}"/><path d="M27 46l-4-2 5-2-2-4 5 1 0-4 4 3 3-4 2 4" fill="${a}"/>`+Ci(46.5,47.5,1.2,'var(--accentInk)'); },
  rankfile(a,s){ const m=(x,y,o)=>`<g opacity="${o}">${Ci(x,y,2.6,a)}<path d="M${x-3.2} ${y+3.4}h6.4v7h-6.4z" fill="${a}"/></g>`; let c=''; for(let y=0;y<2;y++) for(let x=0;x<5;x++) c+=m(13+x*12,6+y*14,y?.5:.9); return c+R(36,34,2,6,1,a)+`<path d="M24 54v-5h9v-6h8v6h9v5z" fill="${a}"/>`; },
  freecell(a,s){ let c=''; for(let i=0;i<4;i++) c+=`<rect x="${9+i*14.5}" y="3" width="12" height="16" rx="2" fill="${i===1?'var(--panel)':'none'}" stroke="${s}" stroke-width="1.2"${i===1?'':' stroke-dasharray="2 2"'}/>`; c+=`<path d="M29.5 7.5l2.7 3.5-2.7 3.5-2.7-3.5z" fill="#c8463d"/>`; for(let i=0;i<4;i++) for(let j=0;j<=1+i%3;j++) c+=`<rect x="${9+i*14.5}" y="${24+j*6}" width="12" height="16" rx="2" fill="var(--panel)" stroke="${(i+j)%2?s:a}" stroke-width="1.2"/>`; return c; },
  spider(a,s){ let c=''; for(let j=0;j<5;j++) c+=`<rect x="${10+j*9}" y="${20-j*3.5}" width="19" height="28" rx="3" fill="var(--panel)" stroke="${s}" stroke-width="1.2"/><text x="${12.5+j*9}" y="${29-j*3.5}" font-size="7.5" font-weight="800" fill="${a}" font-family="Inter,sans-serif">${'KQJ98'[j]}</text>`; return c+`<path d="M56 15c4 4 5 5 5 7.5a2.6 2.6 0 0 1-4 2l.8 3h-3.6l.8-3a2.6 2.6 0 0 1-4-2c0-2.5 1-3.5 5-7.5z" fill="${a}"/>`; },
  reversi(a,s){ let c=''; for(let y=0;y<4;y++) for(let x=0;x<4;x++) c+=R(11+x*13.4,2+y*13.4,12.6,12.6,1.5,s,.22); const d=(x,y,b)=>`<circle cx="${17.3+x*13.4}" cy="${8.3+y*13.4}" r="4.8" fill="${b?a:'var(--panel)'}" stroke="${a}" stroke-width="1.2"/>`; return c+d(1,1,0)+d(2,1,1)+d(1,2,1)+d(2,2,1)+d(3,1,1)+d(1,3,0)+d(0,1,1); },
  checkers(a,s){ let c=''; for(let y=0;y<4;y++) for(let x=0;x<5;x++) if((x+y)%2) c+=R(4+x*13,3+y*13,13,13,0,s,.35); const d=(x,y,b)=>`<circle cx="${10.5+x*13}" cy="${9.5+y*13}" r="5" fill="${b?a:'var(--panel)'}" stroke="${a}" stroke-width="1.3"/><circle cx="${10.5+x*13}" cy="${9.5+y*13}" r="2.4" fill="none" stroke="${b?'var(--accentInk)':a}" stroke-width="1" opacity=".7"/>`; return c+d(1,0,0)+d(3,0,0)+d(2,1,0)+d(1,2,1)+d(4,1,0)+d(0,3,1)+d(2,3,1); },
  backgammon(a,s){ let c=''; for(let i=0;i<6;i++){ const x=6+i*10.4; c+=`<path d="M${x} 3h10l-5 21z" fill="${i%2?a:s}" opacity="${i%2?.55:.35}"/><path d="M${x} 55h10l-5-21z" fill="${i%2?s:a}" opacity="${i%2?.35:.55}"/>`; } return c+[7.5,15.5].map(y=>Ci(11,y,4,a)).join('')+[50.5,42.5,34.5].map(y=>`<circle cx="52.6" cy="${y}" r="4" fill="var(--panel)" stroke="${a}" stroke-width="1.3"/>`).join(''); },
  fourinarow(a,s){ let c=R(7,3,60,52,5,s,.28); const g=['....1','..212','.1122','12121']; g.forEach((r,y)=>[...r].forEach((v,x)=>c+=v==='1'?Ci(15+x*11,10.5+y*12.4,4.4,a):v==='2'?`<circle cx="${15+x*11}" cy="${10.5+y*12.4}" r="3.8" fill="var(--panel)" stroke="${a}" stroke-width="1.2"/>`:Ci(15+x*11,10.5+y*12.4,4.4,'var(--bg)'))); return c; },
  pool(a,s){ let c=`<rect x="4" y="7" width="66" height="44" rx="6" fill="none" stroke="${s}" stroke-width="3.5"/>`+[[8,11],[37,9],[66,11],[8,47],[37,49],[66,47]].map(p=>Ci(p[0],p[1],3.4,a)).join(''); [[0],[-1,1],[-2,0,2]].forEach((r,i)=>r.forEach(k=>c+=Ci(45+i*6,29+k*3.5,3.2,a,i===1?.55:.9))); return c+`<circle cx="22" cy="29" r="3.2" fill="var(--panel)" stroke="${a}" stroke-width="1.2"/><path d="M10 29h7" stroke="${s}" stroke-width="2" stroke-linecap="round"/>`; },
}; })();
