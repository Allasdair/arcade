// ===================== 2-Player: share codes (BGF1.) and fair rolls between two phones =====================
// Seat 0 made the game and plays Light; seat 1 joined and plays Dark. A code carries the whole game: every roll and play
// (each play as its number among the sorted legal plays), so the other phone replays and checks all of it.
// Fair rolls. Each player's next roll is locked in before the other's random number is known:
//   lock   the fingerprint of the sender's secret for their next roll
//   nonce  the sender's random number for the other player's next roll
//   shown  the secret behind the roll the sender has just used
// Layout: version, id (6 bytes), names, events, what follows (bits: 1 lock, 2 nonce, 4 shown), 0xA1 + avatars, checksum.
const toB64U=b=>{ let s=''; for(let i=0;i<b.length;i+=3){ const n=(b[i]<<16)|((b[i+1]||0)<<8)|(b[i+2]||0); s+=B64U[n>>18&63]+B64U[n>>12&63]+(i+1<b.length?B64U[n>>6&63]:'')+(i+2<b.length?B64U[n&63]:''); } return s; };
const fromB64U=s=>{ const out=[]; let buf=0,bits=0; for(const ch of s){ const v=B64U.indexOf(ch); if(v<0) throw new Error('bad'); buf=(buf<<6)|v; bits+=6; if(bits>=8){ bits-=8; out.push((buf>>bits)&255); } } return Uint8Array.from(out); };
const cleanName=t=>[...String(t||'').replace(/[\u0000-\u001f\u007f<>&"'`]/g,'')].slice(0,16).join('').trim();
const fnv16=b=>{ let h=2166136261; for(const v of b){ h^=v; h=Math.imul(h,16777619); } return (h^(h>>>16))&0xffff; };
const AV_MARK=0xA1, EV_BIG=250, EV_RES=240;
const idHex=b=>b.map(v=>v.toString(16).padStart(2,'0')).join('');
const newGameId=()=>[...bytesOf(randHex(6))];
function encodeCode(o){ // o: {idb, names, ev, lock, nonce, shown, avs}
  const b=[1,...o.idb]; for(const nm of o.names){ const u=strBytes(cleanName(nm)); b.push(u.length,...u); }
  b.push(o.ev.length>>8,o.ev.length&255); const st=stateNew({len:0,cube:false});
  for(const e of o.ev){ if(e[0]==='R') b.push(EV_RES+(+e[1])*3+(+e[3])-1); else if(e[0]==='m'){ const q=posFrom(e.slice(1)), k=sortedPlays(st.pos,st.side,st.dice).findIndex(x=>samePos(x.p,q)); if(k<0) throw new Error('invalid'); if(k<EV_RES) b.push(k); else b.push(EV_BIG,k>>8,k&255); } else b.push((+e[1]-1)*6+(+e[2])-1); applyEv(st,e); }
  b.push((o.lock?1:0)|(o.nonce?2:0)|(o.shown?4:0)); for(const h of [o.lock,o.nonce,o.shown]) if(h) b.push(...bytesOf(h));
  const av=o.avs||[0,0]; if(av[0]||av[1]) b.push(AV_MARK,av[0]&255,av[1]&255); const ck=fnv16(b); b.push(ck>>8,ck&255); return 'BGF1.'+toB64U(Uint8Array.from(b)); }
const findCode=text=>{ const m=String(text||'').match(/BGF1\.([A-Za-z0-9_-]{16,})/); return m?m[0]:null; };
function decodeCode(text){ const code=findCode(text); if(!code) throw new Error('nocode'); const all=fromB64U(code.slice(5)); if(all.length<16) throw new Error('bad');
  const b=all.slice(0,-2); if(fnv16(b)!==((all[all.length-2]<<8)|all[all.length-1])) throw new Error('bad'); let i=0; const get=()=>{ if(i>=b.length) throw new Error('bad'); return b[i++]; };
  if(get()!==1) throw new Error('bad'); const idb=[]; for(let k=0;k<6;k++) idb.push(get()); const names=[]; for(let k=0;k<2;k++){ const l=get(); if(l>64||i+l>b.length) throw new Error('bad'); names.push(cleanName(new TextDecoder().decode(b.slice(i,i+l)))); i+=l; }
  const n=get()*256+get(), ev=[]; if(n>4000) throw new Error('bad'); const st=stateNew({len:0,cube:false});
  for(let k=0;k<n;k++){ const v=get(); let e; if(st.over) throw new Error('invalid'); if(v>=EV_RES&&v<EV_RES+6&&st.phase!=='open') e=`R${v-EV_RES>=3?1:0}:${(v-EV_RES)%3+1}`;
    else if(st.phase==='move'){ const x=v===EV_BIG?get()*256+get():v, L=sortedPlays(st.pos,st.side,st.dice); if(x>=L.length) throw new Error('invalid'); e='m'+posId(L[x].p); } else { if(v>35) throw new Error('invalid'); e=(st.phase==='open'?'o':'r')+(Math.floor(v/6)+1)+(v%6+1); }
    applyEv(st,e,true); ev.push(e); }
  const f=get(), hx=l=>{ const a=[]; for(let k=0;k<l;k++) a.push(get()); return hexOf(a); }; const o={id:idHex(idb),idb,names,ev,st,lock:f&1?hx(16):null,nonce:f&2?hx(8):null,shown:f&4?hx(16):null,avs:[0,0]};
  if(b[i]===AV_MARK) o.avs=[b[i+1]|0,b[i+2]|0]; return o; }

// ---------- a share-code game on this phone ----------
// g.f: {my (secret for my next roll), lock (the other's), gave (my number for their next roll), got (theirs for mine), shown, code (last sent)}
function codeNew(idb,name,av){ return {id:idHex(idb),idb,mode:'code',me:0,len:0,cube:false,names:[name,''],avs:[av||0,0],ev:[],f:{my:newSecret(),lock:null,gave:null,got:null,shown:null}}; }
const rollsIn=ev=>ev.reduce((n,e)=>n+(e[0]==='r'||e[0]==='o'?1:0),0);
// my roll, once the other player's number is here: the event, or null
function codeRoll(g){ const st=stateOf(g); if(!g.f.got||!g.f.my) return null; if(st.phase==='open'&&g.me===0){ const d=openingAt(sharedSeed(g.id,g.f.my,g.f.got),0); return `o${d[0]}${d[1]}`; } if(st.phase==='roll'&&st.side===g.me){ const d=rollAt(sharedSeed(g.id,g.f.my,g.f.got),st.rolls); return `r${d[0]}${d[1]}`; } return null; }
// after rolling, the secret is spent: it goes into the next code, and a new one is locked in
function codeRolled(g,e){ g.ev.push(e); g.f.shown=g.f.my; g.f.my=newSecret(); g.f.got=null; }
// the code to send now
function codeSend(g){ const st=stateOf(g); if(!st.over&&!g.f.gave&&(g.me===1||g.ev.length)) g.f.gave=newNonce(); g.f.code=encodeCode({idb:g.idb,names:g.names,ev:g.ev,lock:lockOf(g.f.my),nonce:g.f.gave,shown:g.f.shown,avs:g.avs}); return g.f.code; }
// reading a code: {ok, o, isNew} or {ok:false, why}. Everything is checked against what this phone already knows.
function codeCheck(text,local){ let o; try{ o=decodeCode(text); }catch(e){ return {ok:false,why:e.message==='nocode'?'nocode':e.message==='invalid'?'invalid':'bad'}; }
  if(local.deleted.includes(o.id)) return {ok:false,why:'deleted'}; const g=local.games.find(x=>x.id===o.id);
  if(!g){ if(o.ev.length||!o.lock||o.nonce) return {ok:false,why:'unknown'}; return {ok:true,isNew:true,o}; }
  const n=g.ev.length; if(o.ev.length<n) return {ok:false,why:'older'}; for(let i=0;i<n;i++) if(o.ev[i]!==g.ev[i]) return {ok:false,why:'differs'};
  const add=o.ev.slice(n), st=stateOf(g), them=1-g.me; if(st.over) return {ok:false,why:'same'};
  if(!add.length){ if(st.phase==='open'&&g.me===0&&!g.f.got&&o.nonce&&o.lock) return {ok:true,g,o}; return {ok:false,why:'same'}; } // the friend has joined
  let rolled=0; for(const e of add){ if(e[0]==='o'||e[0]==='r'){ if(e[0]==='o'?g.me===0:st.side!==them) return {ok:false,why:'notyours'}; rolled++;
      if(rolled>1||!lockOk(g.f.lock,o.shown)||!g.f.gave) return {ok:false,why:'dice'}; const seed=sharedSeed(g.id,o.shown,g.f.gave), d=e[0]==='o'?openingAt(seed,0):rollAt(seed,st.rolls); if(e!==`${e[0]}${d[0]}${d[1]}`) return {ok:false,why:'dice'}; }
    else if(e[0]==='R'?+e[1]!==them:st.side!==them) return {ok:false,why:'notyours'}; applyEv(st,e,true); }
  if(!rolled&&o.lock!==g.f.lock) return {ok:false,why:'dice'}; // a locked-in secret can't be swapped before it's used
  if(!st.over&&(!o.lock||(st.phase==='roll'&&!o.nonce))) return {ok:false,why:'bad'};
  if(!st.over&&actor(st)!==g.me) return {ok:false,why:'notyours'}; return {ok:true,g,o,rolled}; }
function codeTake(g,r){ const o=r.o; if(r.rolled) g.f.gave=null; g.ev=o.ev.slice(); g.f.lock=o.lock; if(o.nonce) g.f.got=o.nonce; g.f.shown=null; g.names=[o.names[0]||g.names[0],g.me===1?g.names[1]:o.names[1]||g.names[1]]; g.avs=[g.me===0?g.avs[0]:o.avs[0]||g.avs[0],g.me===1?g.avs[1]:o.avs[1]||g.avs[1]]; }
function codeJoin(r,name,av){ const o=r.o; return {id:o.id,idb:o.idb,mode:'code',me:1,len:0,cube:false,names:[o.names[0]||'Player 1',name],avs:[o.avs[0],av||0],ev:[],f:{my:newSecret(),lock:o.lock,gave:newNonce(),got:null,shown:null}}; }

// ---------- Nearby: the same fair rolls, with live messages ----------
// The roller sends lk {n, lock}; the other phone answers nn {n, x}; the roller then sends the roll with its secret.
// Both sides keep what they sent until the roll is done, so a dropped link can't be used to roll again.
const HEX32=/^[0-9a-f]{32}$/, HEX16=/^[0-9a-f]{16}$/;
const nearRoller=(g,st)=>st.phase==='open'||st.phase==='end'?0:st.phase==='roll'?st.side:-1; // openings: the host's phone
function nearLock(g,st){ if(!g.rs||g.rs.n!==st.rolls||g.rs.done) g.rs={n:st.rolls,s:newSecret()}; return {k:'lk',n:g.rs.n,lock:lockOf(g.rs.s)}; }
// the other phone's lock: my number for it (the same one if it asks twice), or null if it isn't allowed
function nearNonce(g,st,m){ if(!Number.isInteger(m.n)||m.n!==st.rolls||!HEX32.test(m.lock)||nearRoller(g,st)!==1-g.me) return null; if(g.ro&&g.ro.n===m.n){ if(g.ro.lock!==m.lock) return {cheat:true}; } else g.ro={n:m.n,lock:m.lock,x:newNonce()}; return {k:'nn',n:m.n,x:g.ro.x}; }
const nearDice=(g,st,secret,x)=>{ const seed=sharedSeed(g.id,secret,x), op=st.phase==='open'||st.phase==='end', d=op?openingAt(seed,st.rolls):rollAt(seed,st.rolls); return `${op?'o':'r'}${d[0]}${d[1]}`; };
function nearRoll(g,st,m){ if(!g.rs||g.rs.done||m.n!==g.rs.n||m.n!==st.rolls||!HEX16.test(m.x)||nearRoller(g,st)!==g.me) return null; g.rs.done=true; return nearDice(g,st,g.rs.s,m.x); }
// one event from the other phone: is it theirs to make, and is a roll the one the two numbers give?
function nearEventOk(g,st,e,secret){ const them=1-g.me; if(typeof e!=='string'||e.length>16||st.over) return false;
  if(e[0]==='o'||e[0]==='r') return nearRoller(g,st)===them&&!!g.ro&&g.ro.n===st.rolls&&lockOk(g.ro.lock,secret)&&nearDice(g,st,secret,g.ro.x)===e;
  if(e[0]==='R') return +e[1]===them; if(e[0]==='m') return st.phase==='move'&&st.side===them; if(e==='D') return st.side===them&&canDouble(st); if(e==='T'||e==='P') return st.phase==='dbl'&&st.side===g.me; return false; }
// after a reconnect: take the other phone's extra events only if each one was theirs to make
function nearMerge(g,ev,secret){ if(!Array.isArray(ev)||ev.length>9000) return {ok:false}; const n=Math.min(ev.length,g.ev.length); for(let i=0;i<n;i++) if(ev[i]!==g.ev[i]) return {ok:false,differs:true};
  if(ev.length<=g.ev.length) return {ok:true,added:0}; const st=stateOf(g), add=ev.slice(g.ev.length); try{ for(const e of add){ if(!nearEventOk(g,st,e,secret)) return {ok:false}; applyEv(st,e,true); } }catch(x){ return {ok:false}; } g.ev=g.ev.concat(add); return {ok:true,added:add.length}; }
