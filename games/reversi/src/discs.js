// ===================== Disc sets (our own drawings) =====================
// Every set draws a dark and a light disc in a 100×100 box. The two always differ in brightness as well as colour, and
// each has a rim that stands out from every board. Marked adds a ring on dark and a dot on light (in place of the
// set's own emblem), and is always free.
const DISC_SETS={
 ink:{d:['#3a4150','#171b24','#0b0e14'],l:['#fffdf6','#ece5d3','#b9ae93']},
 pebble:{d:['#5d5a58','#353230','#1d1b1a'],l:['#f4f1ec','#d6d0c6','#a29a8d'],shape:'pebble'},
 glass:{d:['#5273a8','#152848','#0a162b'],l:['#ffffff','#cfe6f2','#8db4c8'],shape:'glass'},
 coin:{d:['#8a5a3a','#4d2d1a','#2b170b'],l:['#ffedb0','#e6bd55','#a87f22'],shape:'coin'},
 sun:{d:['#46518f','#1f2654','#0f1430'],l:['#fff3b8','#ffc93c','#c78a0c'],shape:'sun'},
 pearl:{d:['#4a4453','#141118','#000000'],l:['#ffffff','#efe6ee','#b9a5b8'],shape:'pearl'}};
let DISC_UID=0;
// one disc as SVG. c: DARK or LIGHT; marked: the free accessibility marks
function discSvg(set,c,marked,size){ const D=DISC_SETS[set]||DISC_SETS.ink, [hi,mid,rim]=c===DARK?D.d:D.l, id='dg'+(DISC_UID++), sh=D.shape, dk=c===DARK; let x='';
  if(sh==='pebble') x+=`<path d="M50 6C78 5 95 24 94 51C93 79 74 95 48 94C22 93 5 74 6 48C7 23 24 7 50 6Z" fill="url(#${id})" stroke="${rim}" stroke-width="3"/><path d="M28 34Q40 22 58 24" stroke="${dk?'#8b8784':'#fff'}" stroke-width="4" fill="none" stroke-linecap="round" opacity=".6"/>`;
  else { x+=`<circle cx="50" cy="50" r="44" fill="url(#${id})" stroke="${rim}" stroke-width="3.5"/>`;
    if(sh==='glass') x+=`<ellipse cx="42" cy="28" rx="24" ry="12" fill="#fff" opacity="${dk?.35:.85}"/><path d="M22 68Q48 92 78 66" stroke="#fff" stroke-width="4" fill="none" opacity="${dk?.25:.6}" stroke-linecap="round"/>`;
    else if(sh==='coin'&&!marked) x+=`<circle cx="50" cy="50" r="34" fill="none" stroke="${rim}" stroke-width="3"/><path d="M50 32L55 45L69 46L58 55L62 68L50 60L38 68L42 55L31 46L45 45Z" fill="${dk?hi:rim}" opacity=".8"/>`;
    else if(sh==='sun'&&!marked) x+=dk?`<path d="M55 33A18.5 18.5 0 1 0 67 58A16 16 0 0 1 55 33Z" fill="#dfe6ff"/>`:`<circle cx="50" cy="50" r="15" fill="${rim}"/>${[0,45,90,135,180,225,270,315].map(a=>`<path d="M50 28L50 20" stroke="${rim}" stroke-width="6" stroke-linecap="round" transform="rotate(${a} 50 50)"/>`).join('')}`;
    else if(sh==='pearl') x+=`<circle cx="37" cy="34" r="${dk?7:11}" fill="#fff" opacity="${dk?.55:.95}"/><path d="M24 62A30 30 0 0 0 74 68" stroke="${dk?'#8a6fb0':'#f3c9e2'}" stroke-width="5" fill="none" stroke-linecap="round" opacity=".7"/>`;
    else x+=`<circle cx="50" cy="50" r="35" fill="none" stroke="${dk?'#4b5466':'#fff'}" stroke-width="2.5" opacity=".7"/>`; }
  if(marked) x+=dk?'<circle cx="50" cy="50" r="22" fill="none" stroke="#fff" stroke-width="7"/>':'<circle cx="50" cy="50" r="12" fill="#111"/>';
  return `<svg viewBox="0 0 100 100"${size?` width="${size}" height="${size}"`:''}><defs><radialGradient id="${id}" cx=".38" cy=".32" r=".8"><stop offset="0" stop-color="${hi}"/><stop offset=".75" stop-color="${mid}"/><stop offset="1" stop-color="${mid}"/></radialGradient></defs>${x}</svg>`; }
