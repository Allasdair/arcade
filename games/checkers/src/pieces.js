// ===================== Checkers pieces: our own SVG drawings =====================
// Every set draws a dark and a light man and king in a 100×100 box. The rule for every set: the sides differ in
// brightness as well as colour, and a king is obvious at a glance (a crown shape, not just a thicker piece). The crown
// is a separate cosmetic, drawn on top of any set. Marked is the free accessibility set: a K on kings, a ring on Dark.
const PSETS=['classic','flat','cap','pixel','glass','marble','marked'];
const PIECE_DEFS=`<radialGradient id="glD" cx=".35" cy=".28" r=".9"><stop offset="0" stop-color="#e2685f"/><stop offset=".45" stop-color="#a11f26"/><stop offset="1" stop-color="#4c0a12"/></radialGradient>
<radialGradient id="glL" cx=".35" cy=".28" r=".9"><stop offset="0" stop-color="#ffffff"/><stop offset=".5" stop-color="#e6f0f6"/><stop offset="1" stop-color="#a9c2d2"/></radialGradient>
<linearGradient id="mbD" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#4d5a55"/><stop offset=".5" stop-color="#26302c"/><stop offset="1" stop-color="#141a18"/></linearGradient>
<linearGradient id="mbL" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ffffff"/><stop offset=".55" stop-color="#eeeae2"/><stop offset="1" stop-color="#d4cec2"/></linearGradient>
<linearGradient id="wdD" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#7c2f1f"/><stop offset="1" stop-color="#531a10"/></linearGradient>
<linearGradient id="wdL" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fbe9c4"/><stop offset="1" stop-color="#e6c78f"/></linearGradient>`;
// base disc of a set, without the crown. l = light side
function discBody(set,l){ const c=(r,f,s,w,y)=>`<circle cx="50" cy="${y||50}" r="${r}" fill="${f}"${s?` stroke="${s}" stroke-width="${w||2}"`:''}/>`;
  if(set==='flat') return c(41,l?'#f7f3ea':'#c0392b',l?'#8d8577':'#5f150e',4);
  if(set==='marked') return c(41,l?'#ffffff':'#1d1d22',l?'#111':'#fff',4)+(l?'':c(29,'none','#ffffff',5));
  if(set==='glass') return `<ellipse cx="50" cy="55" rx="41" ry="40" fill="rgba(0,0,0,.28)"/>`+c(41,`url(#gl${l?'L':'D'})`,l?'#7f9aab':'#33060c',2)+c(28,'none',l?'rgba(120,150,170,.45)':'rgba(255,190,180,.28)',3)+`<ellipse cx="38" cy="27" rx="17" ry="8" fill="#fff" opacity="${l?.95:.55}" transform="rotate(-24 38 27)"/>`;
  if(set==='marble') return `<ellipse cx="50" cy="55" rx="41" ry="40" fill="rgba(0,0,0,.3)"/>`+c(41,`url(#mb${l?'L':'D'})`,l?'#9a9488':'#0b0f0d',2)+`<path d="M16 38q18 8 26-6t30-10M22 66q20-10 30 2t30-8" fill="none" stroke="${l?'#b9b2a4':'#7f938b'}" stroke-width="2.2" opacity="${l?.8:.65}"/>`+c(30,'none',l?'#c9b27a':'#c9a95a',2.4);
  if(set==='cap'){ let d=''; const n=21; for(let i=0;i<n*2;i++){ const a=i/(n*2)*Math.PI*2, r=i&1?38.5:43.5; d+=(i?'L':'M')+(50+Math.cos(a)*r).toFixed(1)+' '+(50+Math.sin(a)*r).toFixed(1); }
    return `<path d="${d}Z" fill="${l?'#e9e4d6':'#1f5f86'}" stroke="${l?'#857d69':'#0c2c40'}" stroke-width="2.4" stroke-linejoin="round"/>`+c(32,l?'#fffdf6':'#2a7bab',l?'#b8ae95':'#134764',2)+`<path d="M27 40a26 26 0 0 1 24-16" fill="none" stroke="#fff" stroke-width="4" stroke-linecap="round" opacity="${l?.9:.45}"/>`; }
  if(set==='pixel'){ const o=l?'#8b7a4e':'#20123a', f=l?'#fff0b8':'#6b3fb5', h=l?'#ffffff':'#9a71dd', s=l?'#dcc47a':'#4a2688', px=(x,y,w,h2,col)=>`<rect x="${x*10}" y="${y*10}" width="${w*10+.4}" height="${h2*10+.4}" fill="${col}"/>`;
    return px(3,1,4,8,o)+px(1,3,8,4,o)+px(2,2,6,6,o)+px(3,2,4,6,f)+px(2,3,6,4,f)+px(3,2,3,1,h)+px(2,3,1,2,h)+px(4,7,3,1,s)+px(7,4,1,3,s); }
  // Classic: turned wood with ridges
  let rg=''; for(let i=0;i<24;i++){ const a=i/24*Math.PI*2; rg+=`M${(50+Math.cos(a)*34.5).toFixed(1)} ${(50+Math.sin(a)*34.5).toFixed(1)}L${(50+Math.cos(a)*40.5).toFixed(1)} ${(50+Math.sin(a)*40.5).toFixed(1)}`; }
  return `<ellipse cx="50" cy="55" rx="41.5" ry="40" fill="rgba(0,0,0,.32)"/>`+c(41.5,`url(#wd${l?'L':'D'})`,l?'#8a6534':'#2c0b06',2.2)+`<path d="${rg}" stroke="${l?'#b78d50':'#33100a'}" stroke-width="2.6" stroke-linecap="round"/>`+c(32,'none',l?'#b78d50':'#34110a',2.2)+c(24,'none',l?'#c9a164':'#a24f3a',2.2)+`<path d="M24 38a30 30 0 0 1 22-15" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round" opacity="${l?.8:.3}"/>`; }
// the crowns: a bold shape with a contrasting outline, so a king reads at 40 px on every set
function crownBody(id,l){ const f=l?'#c0392b':'#ffd34d', o=l?'#5a0f08':'#4a2c00', st=`fill="${f}" stroke="${o}" stroke-width="3.4" stroke-linejoin="round"`;
  if(id==='star') return `<path d="M50 20l8.6 18.4 20.2 2.5-14.9 13.8 3.9 20L50 64.9 32.2 74.7l3.9-20-14.9-13.8 20.2-2.5z" ${st}/>`;
  if(id==='laurel') return `<path d="M50 74C30 72 21 57 25 36M50 74c20-2 29-17 25-38" fill="none" stroke="${o}" stroke-width="7" stroke-linecap="round"/><path d="M50 74C30 72 21 57 25 36M50 74c20-2 29-17 25-38" fill="none" stroke="${f}" stroke-width="3" stroke-linecap="round"/>${[[25,40,-20],[26,54,-50],[35,67,-75],[75,40,20],[74,54,50],[65,67,75]].map(([x,y,r])=>`<ellipse cx="${x}" cy="${y}" rx="5.4" ry="10" ${st.replace('3.4','2.4')} transform="rotate(${r} ${x} ${y})"/>`).join('')}<path d="M37 56l-3-21 9 8 7-12 7 12 9-8-3 21z" ${st.replace('3.4','3')}/>`;
  if(id==='flame') return `<path d="M50 17c3 12 16 17 17 32 1 6-1 9-3 11 1-6-2-10-5-12 1 9-4 11-3 20h-12c1-9-5-12-3-20-4 3-6 7-5 12-3-2-5-6-4-12 1-13 15-17 18-31z" ${st}/><path d="M31 70h38v9H31z" ${st}/>`;
  return `<path d="M27 68l-5-32 15 12 13-22 13 22 15-12-5 32z" ${st}/><path d="M28 73h44" stroke="${o}" stroke-width="8" stroke-linecap="round"/><path d="M29 73h42" stroke="${f}" stroke-width="3.6" stroke-linecap="round"/>`; }
const markK=l=>`<path d="M37 28v44M65 28L40 52M48 45l18 27" fill="none" stroke="${l?'#000':'#fff'}" stroke-width="10" stroke-linecap="round" stroke-linejoin="round"/>`;
// Marked: the K replaces the crown, on a plain centre
const pieceBody=(set,crown,l,king)=>set==='marked'&&king?`<circle cx="50" cy="50" r="41" fill="${l?'#fff':'#1d1d22'}" stroke="${l?'#111':'#fff'}" stroke-width="4"/>`+markK(l)+(l?'':'<circle cx="50" cy="50" r="36" fill="none" stroke="#fff" stroke-width="3"/>'):discBody(set,l)+(king?crownBody(crown,l):'');
const pieceSymbols=(set,crown)=>`<defs>${PIECE_DEFS}</defs>`+[0,1].map(l=>[0,1].map(k=>`<symbol id="pc-${l?'l':'d'}${k?'k':'m'}" viewBox="0 0 100 100">${pieceBody(set,crown,!!l,!!k)}</symbol>`).join('')).join('');
// a single piece as an inline SVG (menus, previews); the gradients live in the page's shared defs
const pieceSvg=(set,crown,l,king,size)=>`<svg viewBox="0 0 100 100" width="${size||40}" height="${size||40}" aria-hidden="true">${pieceBody(set,crown,!!l,!!king)}</svg>`;
