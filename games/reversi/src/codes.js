// ===================== 2-Player share codes (RVF1.) =====================
// RVF1.<base64url>: version, a random 6-byte game id, flags, options, both names and the full move list (one byte a move:
// its square; passes aren't stored because the rules decide them). Then 0xA1 + both players' Arcade avatar numbers
// (0 = none), then a 16-bit checksum. A code without the avatar bytes reads as 0, 0. Every device rebuilds the game by
// replaying every move, so an illegal move is caught.
// Seats: 0 = the player who made the game, 1 = the player who joined. Flags: bit 0 seat 0 plays Light; bits 1–2 the end
// (0 playing, 1 Dark resigned, 2 Light resigned, 3 draw agreed); bit 3 the last mover offers a draw. Options: bit 0 6×6,
// bit 1 fewest discs, bit 2 shuffled opening (the first 8 moves in the list).
const B64U='ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';
const toB64U=b=>{ let s=''; for(let i=0;i<b.length;i+=3){ const n=(b[i]<<16)|((b[i+1]||0)<<8)|(b[i+2]||0);
  s+=B64U[n>>18&63]+B64U[n>>12&63]+(i+1<b.length?B64U[n>>6&63]:'')+(i+2<b.length?B64U[n&63]:''); } return s; };
const fromB64U=s=>{ const out=[]; let buf=0,bits=0; for(const ch of s){ const v=B64U.indexOf(ch); if(v<0) throw new Error('char'); buf=(buf<<6)|v; bits+=6; if(bits>=8){ bits-=8; out.push((buf>>bits)&255); } } return Uint8Array.from(out); };
const cleanName=t=>[...String(t||'').replace(/[\u0000-\u001f\u007f<>&"'`]/g,'')].slice(0,16).join('').trim();
const fnv16=b=>{ let h=2166136261; for(const v of b){ h^=v; h=Math.imul(h,16777619); } return (h^(h>>>16))&0xffff; };
const AV_MARK=0xA1;
const specOf=g=>({n:g.n,few:g.few,start:'',pre:g.pre||0,moves:g.moves}); // a 2-Player game as a plain game
const optsByte=g=>(g.n===6?1:0)|(g.few?2:0)|(g.pre?4:0);
function encodeGame(g){ // g: {id:[6 bytes], n, few, pre, p0light, names:[a,b], avs:[a,b], moves:[squares], end, offer}
  const b=[1,...g.id,(g.p0light?1:0)|((g.end||0)<<1)|(g.offer?8:0),optsByte(g)];
  for(const nm of g.names){ const u=new TextEncoder().encode(cleanName(nm)); b.push(u.length,...u); }
  const p=startPos(g.n,g.few); b.push(g.moves.length); for(const m of g.moves){ if(!isLegal(p,m)) throw new Error('illegal'); b.push(m); makeMove(p,m); }
  const av=g.avs||[0,0]; if(av[0]||av[1]) b.push(AV_MARK,av[0]&255,av[1]&255);
  const ck=fnv16(b); b.push(ck>>8,ck&255); return 'RVF1.'+toB64U(b); }
function decodeGame(text){ const m=/RVF1\.([A-Za-z0-9_-]{16,})/.exec(String(text||'')); if(!m) throw new Error('nocode');
  const b=fromB64U(m[1]); if(b.length<14||fnv16(b.slice(0,-2))!==((b[b.length-2]<<8)|b[b.length-1])) throw new Error('bad'); if(b[0]!==1) throw new Error('bad');
  const g={idBytes:[...b.slice(1,7)],p0light:!!(b[7]&1),end:b[7]>>1&3,offer:!!(b[7]&8),n:b[8]&1?6:8,few:!!(b[8]&2),pre:b[8]&4?8:0,names:[],avs:[0,0],moves:[]}; g.id=idHex(g.idBytes);
  let i=9; const lim=b.length-2; for(let k=0;k<2;k++){ const n=b[i++]; if(i+n>lim) throw new Error('bad'); g.names.push(cleanName(new TextDecoder().decode(b.slice(i,i+n)))); i+=n; }
  const cnt=b[i++]; if(i+cnt>lim||cnt<g.pre) throw new Error('invalid'); const p=startPos(g.n,g.few);
  for(let k=0;k<cnt;k++){ const x=b[i++]; if(!isLegal(p,x)) throw new Error('invalid'); g.moves.push(x); makeMove(p,x); }
  if(i<lim&&b[i]===AV_MARK) g.avs=[b[i+1]|0,b[i+2]|0];
  return g; }
const idHex=b=>b.map(v=>v.toString(16).padStart(2,'0')).join('');
const newGameId=()=>{ const b=new Uint8Array(6); try{ crypto.getRandomValues(b); }catch(e){ for(let i=0;i<6;i++) b[i]=Math.floor(Math.random()*256); } return [...b]; };
// seat of a colour: seat 0 plays Dark unless p0light
const seatOf=(g,colour)=>(colour===DARK)!==!!g.p0light?0:1;
const colourOf=(g,seat)=>(seat===0)!==!!g.p0light?DARK:LIGHT;
// a finished position as a result: '1-0' Dark won, '0-1' Light won
function resultOf(p){ const st=gameStatus(p); if(!st.over) return {over:false}; return {over:true,winner:st.winner,result:st.winner==null?'1/2-1/2':st.winner===DARK?'1-0':'0-1',reason:st.wiped?'wiped':'discs',margin:st.margin}; }
// a game's result, from its moves and end flag: {over, result, reason, winner (colour), p}
function codeStatus(g){ const p=posAt(specOf(g));
  if(g.end===1) return {over:true,result:'0-1',reason:'resign',winner:LIGHT,p};
  if(g.end===2) return {over:true,result:'1-0',reason:'resign',winner:DARK,p};
  if(g.end===3) return {over:true,result:'1/2-1/2',reason:'agreed',winner:null,p};
  return Object.assign(resultOf(p),{p}); }
// importing: replays every move; refused if damaged, deleted, illegal, older than the saved game, the same, or not this
// device's turn yet
function importCheck(text,local){ let g; try{ g=decodeGame(text); }catch(e){ return {ok:false,why:e.message==='nocode'?'nocode':e.message==='invalid'?'invalid':'bad'}; }
  if(local&&local.deleted&&local.deleted.includes(g.id)) return {ok:false,why:'deleted',g};
  const have=local&&local.games?local.games.find(x=>x.id===g.id):null, st=codeStatus(g);
  const me=have?have.me:1, len=n=>n+(g.end?1:0);
  if(have){ const hn=have.moves.length+(have.end?1:0), gn=len(g.moves.length); if(gn<hn) return {ok:false,why:'older',g}; if(gn===hn&&!!g.offer===!!have.offer) return {ok:false,why:'same',g}; }
  if(!st.over&&seatOf(g,st.p.side)!==me) return {ok:false,why:'notyours',g};
  return {ok:true,g,st,me,isNew:!have}; }
