// ===================== Gilded Crypt: drawing =====================
// Everything is drawn in code. Characters use a frame where 1 = one cell, the feet are at (0,0) and up is negative.
// Monster roles always carry their gear (lantern, horned helmet, shield, nightcap), whatever pack is worn.
const TAU=Math.PI*2;
const shade=(hex,a)=>{ const n=parseInt(hex.slice(1),16), f=v=>Math.round(a<0?v*(1+a):v+(255-v)*a); return '#'+((1<<24)|(f(n>>16&255)<<16)|(f(n>>8&255)<<8)|f(n&255)).toString(16).slice(1); };
const alpha=(hex,a)=>{ const n=parseInt(hex.slice(1),16); return `rgba(${n>>16&255},${n>>8&255},${n&255},${a})`; };
const hrand=(i,j)=>{ let h=(i*374761393+j*668265263)|0; h=Math.imul(h^(h>>>13),1274126177); return ((h^(h>>>16))>>>0)/4294967296; };

// floor/floor2: slabs · top: wall tops · face: wall fronts · edge: the lit rim of a wall · void: solid rock · print: footprints
const THEMES={
 stone:{floor:'#7d7468',floor2:'#746b60',line:'#5f574d',top:'#3b3742',face:'#565061',face2:'#4a4554',edge:'#7b7388',void:'#26232b',print:'#4d453b',light:'#ffb757',bg:'#1b191f',ink:'#f3ead9',flame:'#ffa53a'},
 moss:{floor:'#7c8064',floor2:'#73775c',line:'#5b6048',top:'#2f3f35',face:'#4b5f4c',face2:'#40533f',edge:'#7a9a68',void:'#1d2821',print:'#4c5138',light:'#ffcf6b',bg:'#151d18',ink:'#eef2de',flame:'#ffb347',moss:'#6f9a4a'},
 ice:{floor:'#93a9bc',floor2:'#89a0b4',line:'#7389a0',top:'#33506f',face:'#5580a6',face2:'#4a7297',edge:'#c9e6f7',void:'#1e3248',print:'#5f7891',light:'#e8f3ff',bg:'#14243a',ink:'#f0f8ff',flame:'#9fd8ff',ice:1},
 lava:{floor:'#6b5a58',floor2:'#62514f',line:'#4a3b3a',top:'#2c2023',face:'#4a3032',face2:'#3f282a',edge:'#8f4a35',void:'#1b1214',print:'#3c2e2d',light:'#ff8a3d',bg:'#150d0f',ink:'#ffe9da',flame:'#ff7a2a',lava:'#ff6a1f'},
 sand:{floor:'#b79a68',floor2:'#ae9160',line:'#94794c',top:'#6a4d2c',face:'#96703f',face2:'#876337',edge:'#d2ab6c',void:'#3f2d1a',print:'#7e6339',light:'#ffd27a',bg:'#2b1e11',ink:'#fff1d6',flame:'#ffb347',glyph:1},
 map:{floor:'#e8d6ac',floor2:'#e8d6ac',line:'#d8c394',top:'#a98a58',face:'#8f7145',face2:'#8f7145',edge:'#5d4526',void:'#cdb482',print:'#a98a58',light:'#fff3cf',bg:'#b99c68',ink:'#3a2a14',flame:'#c0572b',map:1}};
const CONTRAST_TH={floor:'#c9c9c9',floor2:'#c9c9c9',line:'#b5b5b5',top:'#161616',face:'#3a3a3a',face2:'#3a3a3a',edge:'#000000',void:'#000000',print:'#8d8d8d',light:'#ffffff',bg:'#000000',ink:'#ffffff',flame:'#ffffff',plain:1};

// ---------- path helpers ----------
function shp(c,col,fn,o){ c.beginPath(); fn(c); c.fillStyle=col; c.fill(); if(!o||o.ol!==0){ c.strokeStyle=(o&&o.oc)||OUT; c.lineWidth=(o&&o.ol)||.05; c.lineJoin='round'; c.stroke(); } }
const OUT='#1c1720';
const circ=(x,y,r,r2)=>c=>c.ellipse(x,y,r,r2||r,0,0,TAU);
const poly=(...p)=>c=>{ c.moveTo(p[0],p[1]); for(let i=2;i<p.length;i+=2) c.lineTo(p[i],p[i+1]); c.closePath(); };
const box=(x,y,w,h,r)=>c=>{ r=Math.min(r||0,w/2,h/2); c.moveTo(x+r,y); c.arcTo(x+w,y,x+w,y+h,r); c.arcTo(x+w,y+h,x,y+h,r); c.arcTo(x,y+h,x,y,r); c.arcTo(x,y,x+w,y,r); c.closePath(); };
const line=(c,col,w,...p)=>{ c.beginPath(); c.moveTo(p[0],p[1]); for(let i=2;i<p.length;i+=2) c.lineTo(p[i],p[i+1]); c.strokeStyle=col; c.lineWidth=w; c.lineCap='round'; c.lineJoin='round'; c.stroke(); };
const dot=(c,col,x,y,r,r2)=>{ c.beginPath(); c.ellipse(x,y,r,r2||r,0,0,TAU); c.fillStyle=col; c.fill(); };

// ---------- heroes ----------
// Each hero has a male (m) and a female (f) version: different hair, outline and clothes, exactly the same rules.
const SKIN={a:'#f0c39a',b:'#c98d5f',c:'#8d5a3b',d:'#f6d3b3'};
const HEROES={
 adventurer:{m:{skin:'a',hair:'#6b3f22',top:'#2f7fc1',trim:'#e9d3a0',cape:'#c0392b',leg:'#4b3a2c',band:'#c0392b'},f:{skin:'b',hair:'#a63d1f',top:'#1f9d8b',trim:'#f0dca8',cape:'#d9822b',leg:'#4b3a2c',band:'#f0dca8',tail:'pony'}},
 rogue:{m:{skin:'c',hair:'#1e1a1a',top:'#4a4f63',trim:'#9aa3bd',cape:'#5b3a86',leg:'#2a2b36',hood:'#5b3a86'},f:{skin:'d',hair:'#2a2233',top:'#54405f',trim:'#d3a7e8',cape:'#7a2f5c',leg:'#2a2b36',hood:'#7a2f5c',tail:'side'}},
 knight:{m:{skin:'a',hair:'#5a4632',top:'#b9c3cf',trim:'#3a64b0',cape:'#3a64b0',leg:'#7d8793',helm:'#cfd8e2',plume:'#d23b3b'},f:{skin:'b',hair:'#e0b050',top:'#c3ccd6',trim:'#a63a78',cape:'#a63a78',leg:'#7d8793',helm:'#d9e1ea',plume:'#f2f2f2',tail:'braid'}},
 ranger:{m:{skin:'b',hair:'#3b2616',top:'#4d7a37',trim:'#c9a767',cape:'#355426',leg:'#5b4327',cap:'#3f652d',feather:'#e24a3b'},f:{skin:'c',hair:'#1d1512',top:'#6b8f3a',trim:'#e4c37d',cape:'#8a5a2b',leg:'#5b4327',cap:'#8a5a2b',feather:'#f4f0e4',tail:'braid'}},
 wizard:{m:{skin:'d',hair:'#e8e8ee',top:'#4a3fa8',trim:'#f2cf5b',cape:'#352c80',leg:'#352c80',hat:'#4a3fa8',beard:'#e8e8ee',robe:1},f:{skin:'c',hair:'#26304f',top:'#1f6fa8',trim:'#f2cf5b',cape:'#174f7a',leg:'#174f7a',hat:'#1f6fa8',tail:'long',robe:1}},
 viking:{m:{skin:'d',hair:'#d8742a',top:'#8a5b36',trim:'#d9c6a0',cape:'#9a8f80',leg:'#4c5a6b',iron:'#8d98a5',beard:'#d8742a'},f:{skin:'a',hair:'#f0cf6a',top:'#a03f36',trim:'#d9c6a0',cape:'#b7ab99',leg:'#4c5a6b',iron:'#8d98a5',tail:'twin'}},
 miner:{m:{skin:'b',hair:'#2e2420',top:'#e0a32c',trim:'#3d6ea5',cape:'',leg:'#3d6ea5',lamp:'#d8b13c',beard:'#2e2420',bib:1},f:{skin:'d',hair:'#7a2f1d',top:'#e8e2d2',trim:'#b5552d',cape:'',leg:'#b5552d',lamp:'#e0c04c',tail:'pony',bib:1}},
 royal:{m:{skin:'c',hair:'#241a16',top:'#a8232f',trim:'#f5d36a',cape:'#6b1f8a',leg:'#f1ead8',crown:1,fur:1},f:{skin:'a',hair:'#3a2016',top:'#6b1f8a',trim:'#f5d36a',cape:'#a8232f',leg:'#6b1f8a',crown:1,fur:1,tail:'long'}}};
// dir: 0 back · 1 side (3 is its mirror) · 2 front; f: 0..3, the walking frame (0 = standing)
function drawHero(c,id,sex,dir,f){ const h=(HEROES[id]||HEROES.adventurer)[sex==='m'?'m':'f'], fem=sex!=='m', side=dir===1||dir===3, back=dir===0, skin=SKIN[h.skin]; c.save(); if(dir===3) c.scale(-1,1);
  const sw=f===1?1:f===3?-1:0, bob=f&1?-.03:0;
  // cape behind (or, seen from the back, over everything)
  const cape=()=>{ if(!h.cape) return; if(back) shp(c,h.cape,poly(-.2,-.64+bob,.2,-.64+bob,.31+sw*.03,-.1,-.31+sw*.03,-.1)); else if(side) shp(c,h.cape,c=>{ c.moveTo(-.04,-.64+bob); c.quadraticCurveTo(-.34,-.5,-.42-Math.abs(sw)*.08,-.12); c.lineTo(-.1,-.14); c.closePath(); }); else shp(c,h.cape,poly(-.22,-.62+bob,.22,-.62+bob,.3,-.12,-.3,-.12)); };
  if(!back) cape();
  // legs
  if(side){ shp(c,h.leg,box(-.09-sw*.14,-.24,.17,.25,.06)); shp(c,h.leg,box(-.07+sw*.14,-.24,.17,.25,.06)); } else { shp(c,h.leg,box(-.19,-.24-(sw>0?.05:0),.17,.24,.06)); shp(c,h.leg,box(.02,-.24-(sw<0?.05:0),.17,.24,.06)); }
  // long hair behind the shoulders
  const tail=k=>{ if(!h.tail) return; const H=h.hair, y=bob; if(h.tail==='long') shp(c,H,side?box(-.32,-1.02+y,.3,.6,.13):box(-.33,-1+y,.66,.56,.16)); else if(h.tail==='pony') { if(side) shp(c,H,c=>{ c.moveTo(-.2,-1.08+y); c.quadraticCurveTo(-.56,-1.06,-.5-sw*.03,-.58); c.quadraticCurveTo(-.38,-.74,-.2,-.82+y); c.closePath(); }); else if(back) shp(c,H,box(-.1,-1+y,.2,.52,.1)); else shp(c,H,c=>{ c.moveTo(.2,-1.05+y); c.quadraticCurveTo(.5,-1,.42,-.6); c.quadraticCurveTo(.32,-.7,.2,-.8+y); c.closePath(); }); }
    else if(h.tail==='braid'){ const x=side?-.26:back?0:.27; for(let i=0;i<3;i++) shp(c,H,circ(x,-.74+i*.14+y,.09-.012*i)); } else if(h.tail==='twin'){ for(const x of side?[-.12]:[-.31,.31]) for(let i=0;i<3;i++) shp(c,H,circ(x,-.74+i*.14+y,.085-.01*i)); } else shp(c,H,side?circ(.1,-.66+y,.12,.2):circ(.26,-.7+y,.1,.2)); };
  if(!back) tail();
  // body: broad shoulders, or a narrow waist and a flared hem
  const y=bob; if(h.robe) shp(c,h.top,side?poly(-.15,-.64+y,.15,-.64+y,.24,-.06,-.24,-.06):poly(-.2,-.64+y,.2,-.64+y,.31,-.06,-.31,-.06));
  else if(fem) shp(c,h.top,side?c=>{ c.moveTo(-.13,-.64+y); c.lineTo(.13,-.64+y); c.lineTo(.09,-.42+y); c.lineTo(.23,-.17); c.lineTo(-.23,-.17); c.lineTo(-.09,-.42+y); c.closePath(); }:c=>{ c.moveTo(-.18,-.64+y); c.lineTo(.18,-.64+y); c.lineTo(.13,-.42+y); c.lineTo(.31,-.17); c.lineTo(-.31,-.17); c.lineTo(-.13,-.42+y); c.closePath(); });
  else shp(c,h.top,side?box(-.17,-.65+y,.34,.47,.08):poly(-.27,-.65+y,.27,-.65+y,.22,-.18,-.22,-.18));
  if(h.bib&&!back) shp(c,h.leg,side?box(-.02,-.52+y,.17,.34,.03):box(-.14,-.52+y,.28,.35,.04),{ol:.03}); line(c,h.trim,.07,side?-.13:-.17,-.38+y,side?.13:.17,-.38+y);
  // arms
  const arm=(x,s)=>{ shp(c,h.top,box(x-.065,-.6+y+s*.03,.13,.27,.06)); dot(c,skin,x+s*.02,-.32+y+s*.03,.065); };
  if(side) arm(.02-sw*.1,-sw); else { arm(fem?-.24:-.3,sw); arm(fem?.24:.3,-sw); }
  if(h.fur&&!back) shp(c,'#f7f3ea',side?box(-.16,-.69+y,.32,.11,.05):box(-.25,-.69+y,.5,.12,.06),{ol:.035});
  if(back) cape(); if(back) tail();
  // head
  const hy=-.88+y; shp(c,skin,circ(side?.02:0,hy,.285,.275));
  if(h.beard&&!back) shp(c,h.beard,side?c=>{ c.moveTo(-.02,hy+.05); c.lineTo(.29,hy+.06); c.quadraticCurveTo(.3,hy+.38,.1,hy+.4); c.quadraticCurveTo(-.06,hy+.3,-.02,hy+.05); }:c=>{ c.moveTo(-.25,hy+.05); c.quadraticCurveTo(0,hy+.14,.25,hy+.05); c.quadraticCurveTo(.24,hy+.36,0,hy+.44); c.quadraticCurveTo(-.24,hy+.36,-.25,hy+.05); },{ol:.035});
  // hair
  const hr=h.hair; if(back) shp(c,hr,circ(0,hy-.01,.295,.28)); else if(side) shp(c,hr,c=>{ c.arc(0,hy,.3,Math.PI*.72,Math.PI*1.78); c.quadraticCurveTo(.1,hy-.12,-.02,hy-.05); c.closePath(); }); else shp(c,hr,c=>{ c.arc(0,hy,.3,Math.PI*.98,TAU+.02*Math.PI); if(fem){ c.quadraticCurveTo(.2,hy-.2,.02,hy-.19); c.quadraticCurveTo(-.2,hy-.15,-.3,hy+.02); } else { c.lineTo(.18,hy-.12); c.lineTo(.06,hy-.06); c.lineTo(-.05,hy-.14); c.lineTo(-.17,hy-.07); } c.closePath(); });
  // face
  if(!back){ const ex=side?[.16]:[-.105,.105]; for(const x of ex){ dot(c,OUT,x,hy+.045,.042,.058); dot(c,'#fff',x+.014,hy+.025,.014); if(fem) line(c,OUT,.028,x<0?x-.075:x+.075,hy+.0,x<0?x-.01:x+.01,hy-.03); } if(!h.beard) line(c,shade(skin,-.45),.025,side?.17:-.04,hy+.155,side?.23:.04,hy+.155); }
  // headgear
  if(h.band) line(c,h.band,.075,side?-.27:-.275,hy-.1,side?.25:.275,hy-.1);
  if(h.hood) shp(c,h.hood,back?circ(0,hy-.01,.34,.33):side?c=>{ c.moveTo(.2,hy-.2); c.quadraticCurveTo(-.02,hy-.42,-.26,hy-.24); c.quadraticCurveTo(-.42,hy+.1,-.2,hy+.3); c.quadraticCurveTo(-.02,hy+.2,.02,hy); c.closePath(); }:c=>{ c.moveTo(-.28,hy+.26); c.quadraticCurveTo(-.42,hy-.28,0,hy-.4); c.quadraticCurveTo(.42,hy-.28,.28,hy+.26); c.quadraticCurveTo(.27,hy-.12,0,hy-.16); c.quadraticCurveTo(-.27,hy-.12,-.28,hy+.26); });
  if(h.helm){ shp(c,h.plume,c=>{ c.moveTo(side?.04:0,hy-.28); c.quadraticCurveTo(-.05,hy-.56,side?-.36:-.2,hy-.42); c.quadraticCurveTo(-.2,hy-.34,side?-.18:-.04,hy-.24); c.closePath(); }); shp(c,h.helm,c=>{ c.arc(side?.01:0,hy-.02,.325,Math.PI,TAU); if(back){ c.lineTo(.3,hy+.2); c.lineTo(-.3,hy+.2); } else if(side){ c.lineTo(.06,hy-.02); c.lineTo(.03,hy+.22); c.lineTo(-.28,hy+.2); } else { c.lineTo(.33,hy+.2); c.lineTo(.22,hy+.2); c.lineTo(.2,hy-.06); c.lineTo(-.2,hy-.06); c.lineTo(-.22,hy+.2); c.lineTo(-.33,hy+.2); } c.closePath(); }); }
  if(h.iron){ shp(c,h.iron,c=>{ c.arc(side?.01:0,hy-.06,.32,Math.PI,TAU); c.closePath(); }); line(c,shade(h.iron,-.35),.05,-.3,hy-.07,.31,hy-.07); if(!back) line(c,h.iron,.07,side?.24:0,hy-.06,side?.26:0,hy+.07); dot(c,'#f0d070',side?0:0,hy-.36,.05); }
  if(h.cap){ shp(c,h.feather,c=>{ c.moveTo(-.12,hy-.24); c.quadraticCurveTo(-.4,hy-.62,-.46,hy-.5); c.quadraticCurveTo(-.36,hy-.3,-.12,hy-.16); c.closePath(); },{ol:.035}); shp(c,h.cap,side?poly(-.31,hy-.1,-.2,hy-.36,.12,hy-.36,.46,hy-.09):c=>{ c.moveTo(-.38,hy-.09); c.lineTo(-.18,hy-.38); c.lineTo(.18,hy-.38); c.lineTo(.38,hy-.09); c.closePath(); }); }
  if(h.hat){ shp(c,h.hat,c=>{ c.moveTo(-.22,hy-.14); c.lineTo(side?-.16:.1,hy-.74); c.lineTo(.22,hy-.14); c.closePath(); }); shp(c,h.hat,circ(side?.02:0,hy-.14,.42,.09)); line(c,h.trim,.06,-.2,hy-.21,.19,hy-.21); }
  if(h.lamp){ shp(c,h.lamp,c=>{ c.arc(side?.01:0,hy-.08,.32,Math.PI,TAU); c.closePath(); }); if(!back){ dot(c,'rgba(255,240,170,.45)',side?.3:0,hy-.2,.15); shp(c,'#fff6c8',circ(side?.29:0,hy-.2,.075),{ol:.035}); } line(c,shade(h.lamp,-.3),.05,side?-.3:-.34,hy-.08,side?.4:.34,hy-.08); }
  if(h.crown) shp(c,'#f5c93a',poly(-.22,hy-.2,-.25,hy-.46,-.11,hy-.34,0,hy-.52,.11,hy-.34,.25,hy-.46,.22,hy-.2),{ol:.04});
  c.restore(); }

// ---------- monsters ----------
const PACKS={skeletons:{a:'#efe8d6',b:'#cfc6b0',eye:'#2a1f26'},goblins:{a:'#7fae45',b:'#7a5230',eye:'#ffe14a'},mummies:{a:'#d9c29a',b:'#b99f72',eye:'#8cf0c0'},ghosts:{a:'#8b8fae',b:'#6c7092',eye:'#eef0ff'},slimes:{a:'#8a63c9',b:'#6d47ab',eye:'#ffffff'},gargoyles:{a:'#6f8794',b:'#546974',eye:'#ffd23f'},minotaurs:{a:'#9a6a45',b:'#6f4427',eye:'#ffefb0'}};
function lantern(c,x,y,on){ line(c,'#5a4632',.05,x,y-.5,x,y-.02); const ly=y+.02; if(on!==0){ dot(c,'rgba(255,214,110,.35)',x,ly+.08,.24); } shp(c,'#ffd75e',box(x-.085,ly,.17,.19,.04),{ol:.045}); line(c,'#4a3a2a',.045,x-.08,ly,x+.08,ly); }
function hornHelm(c,hy,side,back){ for(const s of [-1,1]) shp(c,'#f7efdc',c=>{ const x=side?.1:.2, k=side?.6:1; c.moveTo(s*x,hy-.24); c.quadraticCurveTo(s*(x+.16*k),hy-.36,s*(x+.1*k),hy-.72); c.quadraticCurveTo(s*(x+.36*k),hy-.36,s*(x+.14),hy-.1); c.closePath(); }); shp(c,'#a33b32',c=>{ c.arc(0,hy-.06,.32,Math.PI,TAU); c.closePath(); }); line(c,'#e2b04a',.065,-.3,hy-.08,.3,hy-.08); }
function shieldG(c,x,y,side){ const w=side?.2:.31; shp(c,'#3f6db5',c=>{ c.moveTo(x-w,y-.36); c.quadraticCurveTo(x,y-.44,x+w,y-.36); c.lineTo(x+w,y-.02); c.quadraticCurveTo(x+w*.8,y+.22,x,y+.32); c.quadraticCurveTo(x-w*.8,y+.22,x-w,y-.02); c.closePath(); },{ol:.06}); line(c,'#f1cf63',.06,x,y-.36,x,y+.24); line(c,'#f1cf63',.06,x-w+.03,y-.1,x+w-.03,y-.1); }
function nightcap(c,hy,side){ shp(c,'#4f7fd0',c=>{ c.moveTo(-.29,hy-.1); c.quadraticCurveTo(-.2,hy-.46,.06,hy-.46); c.quadraticCurveTo(.44,hy-.42,.47,hy-.08); c.quadraticCurveTo(.34,hy-.24,.27,hy-.1); c.closePath(); }); line(c,'#f4f4f4',.09,-.27,hy-.1,.27,hy-.1); shp(c,'#f4f4f4',circ(.47,hy-.03,.075),{ol:.035}); }
function drawMonster(c,pack,role,dir,f,o){ o=o||{}; const K=PACKS[pack]||PACKS.skeletons, side=dir===1||dir===3, back=dir===0, a=K.a, b=K.b, eye=o.angry?'#ff5a3c':K.eye; c.save(); if(dir===3) c.scale(-1,1); const sw=f===1?1:f===3?-1:0, y=f&1?-.03:0, hy=-.84+y;
  if(o.asleep){ heap(c,pack,K); c.restore(); return; }
  if(role==='guardian'&&back) shieldG(c,0,-.38+y,false);
  if(role==='tracker'&&back) lantern(c,.36,-.42+y);
  const legs=(col,w)=>{ if(side){ shp(c,col,box(-w/2-sw*.13,-.24,w,.25,.05)); shp(c,col,box(-w/2+.02+sw*.13,-.24,w,.25,.05)); } else { shp(c,col,box(-.17,-.24-(sw>0?.05:0),w,.24,.05)); shp(c,col,box(.17-w,-.24-(sw<0?.05:0),w,.24,.05)); } };
  const arms=(col,w,hand)=>{ const A=(x,s)=>shp(c,hand||col,box(x-w/2,-.58+y+s*.03,w,.32,.05)); if(side) A(.05-sw*.1,-sw); else { A(-.27,sw); A(.27,-sw); } };
  const eyes=(dy,r,col)=>{ if(back) return; for(const x of side?[.14]:[-.11,.11]) dot(c,col||eye,x,hy+dy,r,r*1.15); };
  if(pack==='skeletons'){ legs(a,.1); shp(c,a,box(-.05,-.6+y,.1,.4,.03),{ol:.04}); for(const [ry,rw] of [[-.54,.2],[-.44,.18],[-.34,.14]]) { line(c,OUT,.105,-rw*(side?.6:1),ry+y,rw*(side?.6:1),ry+y); line(c,a,.06,-rw*(side?.6:1),ry+y,rw*(side?.6:1),ry+y); } shp(c,b,box(-.14,-.27+y,.28,.09,.04),{ol:.04}); arms(a,.085);
    shp(c,a,c=>{ c.arc(0,hy-.02,.28,Math.PI*.85,Math.PI*.15); c.lineTo(.16,hy+.26); c.lineTo(-.16,hy+.26); c.closePath(); }); if(!back){ for(const x of side?[.13]:[-.115,.115]){ dot(c,K.eye,x,hy+.01,.085,.095); if(o.angry) dot(c,'#ff5a3c',x,hy+.01,.045); } line(c,K.eye,.03,side?.08:-.1,hy+.19,side?.2:.1,hy+.19); if(!side) dot(c,K.eye,0,hy+.115,.028,.035); } }
  else if(pack==='goblins'){ legs('#5b8030',.14); shp(c,b,side?box(-.17,-.6+y,.34,.42,.08):box(-.23,-.6+y,.46,.42,.1)); line(c,'#e2c27a',.05,-.18,-.34+y,.18,-.34+y); arms(a,.12); for(const s of side?[-1]:[-1,1]) shp(c,a,side?poly(-.1,hy-.08,-.56,hy-.22,-.12,hy+.12):poly(s*.2,hy-.1,s*.62,hy-.2,s*.2,hy+.12)); shp(c,a,circ(0,hy,.28,.26)); eyes(-.01,.062); if(!back){ dot(c,OUT,side?.16:-.11,hy,.024); if(!side) dot(c,OUT,.11,hy,.024); shp(c,shade(a,-.15),side?poly(.24,hy+.02,.42,hy+.09,.22,hy+.12):poly(-.045,hy+.03,.045,hy+.03,0,hy+.14),{ol:.03}); line(c,OUT,.03,side?.06:-.1,hy+.17,side?.2:.1,hy+.17); } }
  else if(pack==='mummies'){ legs(a,.15); if(!back) shp(c,b,c=>{ c.moveTo(-.18,-.36+y); c.quadraticCurveTo(-.42,-.28,-.46-sw*.04,-.06); c.lineTo(-.36,-.05); c.quadraticCurveTo(-.32,-.2,-.16,-.26+y); c.closePath(); },{ol:.035}); shp(c,a,side?box(-.17,-.62+y,.34,.44,.1):box(-.24,-.62+y,.48,.44,.1)); arms(a,.13); shp(c,a,circ(0,hy,.28,.275)); const w=side?.16:.22; for(const [u,v] of [[-.54,-.49],[-.42,-.45],[-.3,-.27]]) line(c,b,.035,-w,u+y,w,v+y); for(const [u,v] of [[-.18,-.12],[-.1,-.16],[.13,.1],[.2,.18]]) line(c,b,.035,-.22,hy+u,.22,hy+v); if(!back){ line(c,'#3a2d22',.14,side?.04:-.16,hy+.01,side?.24:.16,hy+.01); eyes(.01,.05); } }
  else if(pack==='ghosts'){ // a tall hooded wraith: a robe that trails behind it, a pointed hood and an empty dark face
    const t=sw*.05; if(side) shp(c,a,c=>{ c.moveTo(.12,-.66+y); c.quadraticCurveTo(.22,-.3,.17,-.04); c.quadraticCurveTo(-.16,-.1,-.6-t,.02); c.quadraticCurveTo(-.24,-.3,-.18,-.66+y); c.closePath(); }); else shp(c,a,c=>{ c.moveTo(-.2,-.68+y); c.lineTo(.2,-.68+y); c.quadraticCurveTo(.24,-.3,.4+t,-.02); c.lineTo(.12+t,-.1); c.lineTo(-.06+t,.02); c.lineTo(-.2+t,-.1); c.lineTo(-.34+t,-.04); c.quadraticCurveTo(-.22,-.3,-.2,-.68+y); }); line(c,b,.05,side?.03:-.08,-.5+y,side?-.05:-.14,-.14); if(!side) line(c,b,.05,.08,-.5+y,.14,-.14);
    shp(c,b,c=>{ c.moveTo(side?-.12:0,hy-.44); c.quadraticCurveTo(.34,hy-.24,side?.26:.29,hy+.2); c.quadraticCurveTo(0,hy+.32,-.29,hy+.2); c.quadraticCurveTo(side?-.4:-.34,hy-.24,side?-.12:0,hy-.44); }); if(!back){ dot(c,'#191726',side?.1:0,hy+.03,side?.13:.18,.17); for(const x of side?[.13]:[-.075,.075]) line(c,eye,.035,x-.03,hy+.04,x+.035,hy+.02); } }
  else if(pack==='slimes'){ const q=f&1?.04:0; shp(c,a,c=>{ c.moveTo(-.4-q,0); c.quadraticCurveTo(-.44,-.5,-.26,-.86+q); c.quadraticCurveTo(0,-1.24+q,.26,-.86+q); c.quadraticCurveTo(.44,-.5,.4+q,0); c.quadraticCurveTo(0,.07,-.4-q,0); }); dot(c,shade(a,.35),-.14,-.92+q,.07,.11); dot(c,b,.16,-.34,.08); dot(c,b,-.2,-.22,.055); dot(c,b,.02,-.14,.04); if(!back){ for(const x of side?[.16]:[-.11,.11]){ dot(c,'#fff',x,hy+.02,.075,.09); dot(c,o.angry?'#c22':OUT,x+(side?.025:0),hy+.03,.038); } line(c,OUT,.035,side?.08:-.09,hy+.2,side?.24:.09,hy+.2); } }
  else if(pack==='gargoyles'){ const wing=s=>shp(c,b,c=>{ c.moveTo(s*.12,-.6+y); c.lineTo(s*.58,-.86+y-sw*.06); c.lineTo(s*.52,-.58+y); c.lineTo(s*.6,-.42+y); c.lineTo(s*.38,-.44+y); c.lineTo(s*.14,-.34+y); c.closePath(); }); if(!back){ if(!side) wing(1); wing(-1); } legs(b,.16); shp(c,a,side?box(-.18,-.62+y,.36,.44,.1):box(-.24,-.62+y,.48,.44,.12)); arms(a,.13); if(back){ wing(1); wing(-1); } for(const s of side?[-1]:[-1,1]) shp(c,a,poly(s*.12,hy-.16,s*.3,hy-.46,s*.28,hy-.02)); shp(c,a,circ(0,hy,.28,.25)); eyes(-.01,.055); if(!back){ line(c,OUT,.035,side?.06:-.12,hy+.13,side?.24:.12,hy+.13); for(const x of side?[.18]:[-.07,.07]) shp(c,'#fff',poly(x-.03,hy+.13,x+.03,hy+.13,x,hy+.21),{ol:.02}); } }
  else { // minotaurs: a broad chest, floppy ears, a pale snout with a ring, and short curled horns
    legs(b,.17); shp(c,a,side?box(-.21,-.64+y,.42,.44,.12):box(-.3,-.64+y,.6,.42,.14)); line(c,'#7b2f28',.09,side?-.18:-.24,-.26+y,side?.18:.24,-.26+y); arms(a,.15); for(const s of side?[-1]:[-1,1]) shp(c,b,circ(s*.32,hy+.02,.13,.07)); if(role!=='flanker'||o.boss) for(const s of side?[-1,1]:[-1,1]) shp(c,'#f1e6cc',c=>{ const x=side?s*.1+.0:s*.18, k=o.boss?1.7:1; c.moveTo(x-.06,hy-.18); c.quadraticCurveTo(x+s*.24*k,hy-.24,x+s*.2*k,hy-.24-.2*k); c.quadraticCurveTo(x+s*.36*k,hy-.12,x+.06,hy-.08); c.closePath(); }); shp(c,a,circ(0,hy,.27,.26)); eyes(-.05,.05,o.angry?'#ff5a3c':eye); if(!back){ const sx=side?.2:0; shp(c,'#dcb48c',circ(sx,hy+.14,side?.14:.18,.11)); dot(c,OUT,sx-.05,hy+.12,.022); dot(c,OUT,sx+.05,hy+.12,.022); c.beginPath(); c.arc(sx,hy+.23,.05,0,TAU); c.strokeStyle='#f1cf63'; c.lineWidth=.035; c.stroke(); } }
  // the gear that tells the roles apart
  if(role==='flanker') hornHelm(c,hy,side,back); if(role==='sleeper') nightcap(c,hy,side);
  if(role==='tracker'&&!back) lantern(c,side?.36:.36,-.42+y); if(role==='guardian'&&!back) shieldG(c,side?.24:0,-.36+y,side);
  c.restore(); }
// a Sleeper lying in a heap
function heap(c,pack,K){ const a=K.a,b=K.b; if(pack==='skeletons'){ for(const [x1,y1,x2,y2] of [[-.36,-.04,.1,-.14],[-.1,-.03,.4,-.1],[-.28,-.2,.2,-.04],[.02,-.2,.34,-.22]]){ line(c,OUT,.15,x1,y1,x2,y2); line(c,a,.085,x1,y1,x2,y2); } }
  else shp(c,pack==='goblins'?b:a,c=>{ c.moveTo(-.46,0); c.quadraticCurveTo(-.44,-.3,-.1,-.32); c.quadraticCurveTo(.36,-.34,.46,0); c.closePath(); });
  c.save(); c.translate(-.02,.42); shp(c,a,circ(0,-.72,.25,.23)); if(pack==='goblins') for(const s of [-1,1]) shp(c,a,poly(s*.18,-.78,s*.5,-.72,s*.18,-.62)); for(const x of [-.1,.1]) line(c,pack==='ghosts'||pack==='mummies'?'#191726':OUT,.035,x-.05,-.68,x+.05,-.68); c.translate(0,.1); nightcap(c,-.82,false); c.restore(); }
function drawJailer(c,dir,f){ const side=dir===1||dir===3, back=dir===0; c.save(); if(dir===3) c.scale(-1,1); const sw=f===1?1:f===3?-1:0, y=f&1?-.03:0, hy=-.92+y; shp(c,'#22283a',box(-.17-(side?sw*.1:0),-.2,.15,.21,.05)); shp(c,'#22283a',box(.03+(side?sw*.1:0),-.2,.15,.21,.05));
  shp(c,'#39507d',side?poly(-.2,-.72+y,.2,-.72+y,.32,-.14,-.28,-.14):poly(-.27,-.72+y,.27,-.72+y,.38,-.14,-.38,-.14)); line(c,'#e2b04a',.07,-.26,-.38+y,.26,-.38+y); if(!back) for(let k=0;k<3;k++) dot(c,'#f4d77a',side?.12:0,-.62+k*.11+y,.03); shp(c,'#e8b48e',circ(0,hy,.24,.23)); if(!back){ for(const x of side?[.12]:[-.09,.09]) dot(c,OUT,x,hy+.02,.035); shp(c,'#5b4636',side?poly(.04,hy+.08,.28,hy+.1,.06,hy+.17):poly(-.16,hy+.14,0,hy+.06,.16,hy+.14,0,hy+.13),{ol:.025}); }
  shp(c,'#22283a',box(-.21,hy-.44,.42,.3,.05)); shp(c,'#22283a',circ(0,hy-.13,.32,.07)); line(c,'#e2b04a',.05,-.19,hy-.19,.19,hy-.19); if(!back){ shp(c,'#e9c04b',c=>{ const x=side?.34:-.38, Y=-.4+y; c.moveTo(x-.1,Y+.12); c.quadraticCurveTo(x-.08,Y-.12,x,Y-.13); c.quadraticCurveTo(x+.08,Y-.12,x+.1,Y+.12); c.closePath(); },{ol:.04}); } if(!side||!back) lantern(c,side?-.3:.4,-.4+y); c.restore(); }
function drawBoss(c,dir,f,o){ c.save(); c.scale(1.35,1.35); drawMonster(c,'minotaurs','boss',dir,f,Object.assign({boss:1},o)); c.restore(); }

// ---------- treasure and other things (centred on 0,0; 1 = one cell) ----------
function drawGold(c,k){ if(k==='gems'){ shp(c,'#35c08a',poly(-.17,-.05,-.09,-.17,.09,-.17,.17,-.05,0,.17),{ol:.045}); line(c,'#c9ffe6',.035,-.08,-.1,.04,-.1); return; }
  if(k==='goblets'){ shp(c,'#ffd34d',c=>{ c.moveTo(-.15,-.19); c.lineTo(.15,-.19); c.quadraticCurveTo(.13,.03,.03,.05); c.lineTo(.03,.12); c.lineTo(.11,.18); c.lineTo(-.11,.18); c.lineTo(-.03,.12); c.lineTo(-.03,.05); c.quadraticCurveTo(-.13,.03,-.15,-.19); },{ol:.045}); line(c,'#fff6cf',.035,-.08,-.12,-.06,-.02); return; }
  if(k==='pearls'){ shp(c,'#f6f1ff',circ(0,0,.145),{ol:.045}); dot(c,'#ffffff',-.05,-.05,.045); dot(c,'#cfc3ea',.05,.06,.04); return; }
  shp(c,'#ffc93c',circ(0,0,.175),{ol:.05,oc:'#6b4300'}); shp(c,'#ffe07a',circ(0,0,.098),{ol:.025,oc:'#c98a10'}); }
function drawRelic(c){ dot(c,'rgba(190,140,255,.28)',0,-.1,.44); shp(c,'#4a3b66',box(-.2,.14,.4,.13,.03)); shp(c,'#b98cff',poly(0,-.5,.19,-.2,.12,.14,-.12,.14,-.19,-.2)); shp(c,'#e9d8ff',poly(0,-.5,.05,-.18,0,.14,-.08,-.18),{ol:0}); }
function drawBoots(c){ shp(c,'#6fb7d6',c=>{ c.moveTo(-.24,-.24); c.lineTo(-.03,-.24); c.lineTo(-.03,.02); c.quadraticCurveTo(.16,.04,.16,.18); c.lineTo(-.24,.18); c.closePath(); }); line(c,'#fff',.06,-.23,-.18,-.04,-.18); shp(c,'#fff',poly(-.24,-.04,-.44,-.18,-.4,-.02,-.24,.08),{ol:.035}); }
function drawCrown(c){ dot(c,'rgba(255,220,100,.3)',0,-.05,.42); shp(c,'#ffd34d',poly(-.28,.17,-.32,-.18,-.14,-.02,0,-.28,.14,-.02,.32,-.18,.28,.17)); line(c,'#c9333f',.07,-.22,.1,.22,.1); for(const [x,Y] of [[-.32,-.2],[0,-.3],[.32,-.2]]) shp(c,'#ff6b6b',circ(x,Y,.05),{ol:.03}); }
function drawGem(c){ shp(c,'#ff4f6d',poly(0,-.16,.15,-.02,0,.16,-.15,-.02),{ol:.05}); line(c,'#ffd5dc',.035,-.05,-.03,0,-.09); }

// ---------- the dungeon floor and walls ----------
// s: pixels per cell. Walls show a front below their top wherever the cell under them is open.
const FACE=.44;
function drawDungeon(c,D,th,s,seed){ const W=D.W,H=D.H, op=(x,y)=>x>=0&&y>=0&&x<W&&y<H&&D.open[y*W+x]>0, arch=new Set(D.pass.flat().map(e=>e.a)); c.fillStyle=th.void; c.fillRect(0,0,W*s,H*s);
  for(let y=0;y<H;y++) for(let x=0;x<W;x++){ const X=x*s, Y=y*s, r=hrand(x+seed,y*7+3); if(op(x,y)){ c.fillStyle=(x+y)&1?th.floor:th.floor2; c.fillRect(X,Y,s+.5,s+.5); if(!th.plain&&!th.map){ c.fillStyle=alpha(r>.5?'#ffffff':'#000000',.045*Math.abs(r-.5)*2); c.fillRect(X,Y,s,s); c.strokeStyle=th.line; c.lineWidth=Math.max(1,s*.035); c.strokeRect(X+.5,Y+.5,s,s); if(r>.82) lineP(c,th.line,s*.04,X+s*.2,Y+s*.3,X+s*.45,Y+s*.5,X+s*.4,Y+s*.8); if(th.moss&&r<.2){ c.fillStyle=alpha(th.moss,.5); for(let k=0;k<4;k++) c.fillRect(X+hrand(x+k,y)*s*.8,Y+hrand(x,y+k)*s*.8,s*.13,s*.1); } if(th.lava&&r<.1) lineP(c,alpha(th.lava,.7),s*.045,X+s*.1,Y+s*.6,X+s*.4,Y+s*.45,X+s*.7,Y+s*.75); if(th.ice&&r<.25) lineP(c,'rgba(255,255,255,.4)',s*.04,X+s*.25,Y+s*.7,X+s*.7,Y+s*.25); }
        if(!op(x,y-1)&&!th.map){ const g=c.createLinearGradient(0,Y,0,Y+s*.4); g.addColorStop(0,'rgba(0,0,0,.38)'); g.addColorStop(1,'rgba(0,0,0,0)'); c.fillStyle=g; c.fillRect(X,Y,s,s*.4); } continue; }
      let near=false; for(let j=-1;j<=1;j++) for(let i=-1;i<=1;i++) if(op(x+i,y+j)) near=true; if(!near) { if(th.map&&r>.6) lineP(c,alpha(th.edge,.35),s*.05,X+s*.3,Y+s*.7,X+s*.5,Y+s*.35,X+s*.7,Y+s*.7); continue; }
      const below=op(x,y+1), fh=below?s*FACE:0; c.fillStyle=th.top; c.fillRect(X,Y,s+.5,s-fh+.5); if(!th.plain){ c.fillStyle=alpha('#ffffff',.05*r); c.fillRect(X,Y,s,s-fh); if(th.map&&r>.35) lineP(c,alpha(th.edge,.4),s*.045,X+s*.25,Y+s*.5,X+s*.55,Y+s*.2); }
      if(below){ c.fillStyle=th.face; c.fillRect(X,Y+s-fh,s+.5,fh); if(!th.plain){ c.fillStyle=th.face2; const h=fh/2; c.fillRect(X+(x&1?0:s*.5),Y+s-fh,s*.5,h); c.fillRect(X+(x&1?s*.5:0),Y+s-h,s*.5,h); if(th.glyph&&r>.6) lineP(c,alpha('#5c3f1c',.75),s*.05,X+s*.35,Y+s*.65,X+s*.5,Y+s*.88,X+s*.65,Y+s*.65); if(th.moss&&r>.45){ c.fillStyle=th.moss; for(let k=0;k<3;k++) c.fillRect(X+s*(.1+k*.28),Y+s-fh,s*.14,fh*(.3+.5*hrand(x*3+k,y))); } if(th.ice){ c.fillStyle='rgba(235,248,255,.75)'; for(let k=0;k<3;k++){ c.beginPath(); c.moveTo(X+s*(.06+k*.32),Y+s-fh); c.lineTo(X+s*(.26+k*.32),Y+s-fh); c.lineTo(X+s*(.16+k*.32),Y+s-fh+fh*(.3+.5*hrand(x+k,y))); c.fill(); } } if(th.lava&&r>.6) lineP(c,th.lava,s*.05,X+s*.2,Y+s*.62,X+s*.45,Y+s*.78,X+s*.4,Y+s*.96); } }
      c.fillStyle=th.edge; const e=Math.max(1,s*.07); if(below) c.fillRect(X,Y+s-fh-e*.5,s+.5,e); if(op(x,y-1)) c.fillRect(X,Y,s+.5,e); if(op(x-1,y)) c.fillRect(X,Y,e,s-fh); if(op(x+1,y)) c.fillRect(X+s-e,Y,e,s-fh);
      // a closed-in corner still gets its rim
    }
  for(const a of arch){ const X=a%W*s, Y=((a/W)|0)*s; c.fillStyle=th.edge; roundTop(c,X+s*.1,Y+s*.02,s*.8,s*.98); c.fill(); c.fillStyle='#07060a'; roundTop(c,X+s*.21,Y+s*.14,s*.58,s*.86); c.fill(); } }
function roundTop(c,x,y,w,h){ c.beginPath(); c.moveTo(x,y+h); c.lineTo(x,y+w/2); c.arc(x+w/2,y+w/2,w/2,Math.PI,TAU); c.lineTo(x+w,y+h); c.closePath(); }
function lineP(c,col,w,...p){ c.beginPath(); c.moveTo(p[0],p[1]); for(let i=2;i<p.length;i+=2) c.lineTo(p[i],p[i+1]); c.strokeStyle=col; c.lineWidth=Math.max(.7,w); c.lineCap='round'; c.stroke(); }
// the stairs up: a grate lies over them until the last coin is taken
function drawStairs(c,th,open,t){ c.save(); shp(c,'#15121a',box(-.44,-.44,.88,.88,.05),{ol:.05}); for(let k=0;k<4;k++){ c.fillStyle=open?shade('#c99a3a',.12+.17*k):shade('#6b6472',-.45+.12*k); c.fillRect(-.36+.045*k,.36-.2*(k+1),.72-.09*k,.17); }
  if(open){ const g=c.createLinearGradient(0,-1.1,0,.4); g.addColorStop(0,'rgba(255,232,150,0)'); g.addColorStop(1,`rgba(255,232,150,${.38+.14*Math.sin(t/260)})`); c.fillStyle=g; c.beginPath(); c.moveTo(-.38,.4); c.lineTo(-.55,-1.1); c.lineTo(.55,-1.1); c.lineTo(.38,.4); c.fill(); } else { for(const x of [-.25,0,.25]) line(c,'#a9a3b4',.07,x,-.38,x,.38); line(c,'#a9a3b4',.07,-.38,-.14,.38,-.14); line(c,'#a9a3b4',.07,-.38,.16,.38,.16); } c.restore(); }
