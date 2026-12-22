// ===================== 2-Player share codes (FWF1.) =====================
// FWF1.<base64url>: version, a random 6-byte game id, flags, both names, the full move list (half a byte per disc), then
// 0xA1 + both players' Arcade avatar numbers (0 = none), then a 16-bit checksum. A code without the avatar bytes reads
// as 0, 0. Every device rebuilds the game by replaying every move, so an impossible move is caught.
// Seats: 0 = the player who made the game (Coral), 1 = the player who joined (Cream). Flags: bits 0–1 the grid, bit 2
// seat 1 starts, bits 3–4 the end (0 playing, 1 seat 0 resigned, 2 seat 1 resigned).
const toB64U=b=>{ let s=''; for(let i=0;i<b.length;i+=3){ const n=(b[i]<<16)|((b[i+1]||0)<<8)|(b[i+2]||0);
  s+=P64[n>>18&63]+P64[n>>12&63]+(i+1<b.length?P64[n>>6&63]:'')+(i+2<b.length?P64[n&63]:''); } return s; };
const fromB64U=s=>{ const out=[]; let buf=0,bits=0; for(const ch of s){ const v=P64.indexOf(ch); if(v<0) throw new Error('char'); buf=(buf<<6)|v; bits+=6; if(bits>=8){ bits-=8; out.push((buf>>bits)&255); buf&=(1<<bits)-1; } } return Uint8Array.from(out); };
const cleanName=t=>[...String(t||'').replace(/[\u0000-\u001f\u007f<>&"'`]/g,'')].slice(0,16).join('').trim();
const fnv16=b=>{ let h=2166136261; for(const v of b){ h^=v; h=Math.imul(h,16777619); } return (h^(h>>>16))&0xffff; };
const AV_MARK=0xA1;
function encodeGame(g){ // g: {id:[6 bytes], grid, p1first, names:[a,b], avs:[a,b], moves:[columns], end}
  const b=[1,...g.id]; b.push(GRID_IDS.indexOf(g.grid)|(g.p1first?4:0)|((g.end||0)<<3));
  for(const nm of g.names){ const u=new TextEncoder().encode(cleanName(nm)); b.push(u.length,...u); }
  if(!validMoves({grid:g.grid,start:'',moves:g.moves})) throw new Error('illegal');
  b.push(g.moves.length); for(let i=0;i<g.moves.length;i+=2) b.push(g.moves[i]<<4|(i+1<g.moves.length?g.moves[i+1]:15));
  const av=g.avs||[0,0]; if(av[0]||av[1]) b.push(AV_MARK,av[0]&255,av[1]&255);
  const ck=fnv16(b); b.push(ck>>8,ck&255); return 'FWF1.'+toB64U(Uint8Array.from(b)); }
const findCode=text=>{ const m=String(text||'').match(/FWF1\.([A-Za-z0-9_-]{16,})/); return m?m[0]:null; };
const idHex=b=>b.map(v=>v.toString(16).padStart(2,'0')).join('');
function decodeGame(text){ const code=findCode(text); if(!code) throw new Error('nocode');
  const all=fromB64U(code.slice(5)); if(all.length<13) throw new Error('short');
  const b=all.slice(0,-2); if(fnv16(b)!==((all[all.length-2]<<8)|all[all.length-1])) throw new Error('checksum');
  let i=0; if(b[i++]!==1) throw new Error('version'); const id=[...b.slice(i,i+6)]; i+=6; const fl=b[i++]; if((fl&3)>2||fl>23) throw new Error('bad');
  const names=[]; for(let k=0;k<2;k++){ const l=b[i++]; if(l===undefined||l>64||i+l>b.length) throw new Error('names'); names.push(cleanName(new TextDecoder().decode(b.slice(i,i+l)))); i+=l; }
  const cnt=b[i++], nb=(cnt+1)>>1; if(cnt===undefined||i+nb>b.length) throw new Error('short'); const moves=[]; for(let k=0;k<cnt;k++) moves.push(k&1?b[i+(k>>1)]&15:b[i+(k>>1)]>>4); i+=nb;
  const g={id:idHex(id),idBytes:id,grid:GRID_IDS[fl&3],p1first:!!(fl&4),end:fl>>3&3,names,moves,avs:[0,0]};
  if(!validMoves({grid:g.grid,start:'',moves})) throw new Error('invalid');
  if(b[i]===AV_MARK) g.avs=[b[i+1]|0,b[i+2]|0]; return g; }
const newGameId=()=>{ const b=new Uint8Array(6); try{ crypto.getRandomValues(b); }catch(e){ for(let i=0;i<6;i++) b[i]=Math.floor(Math.random()*256); } return [...b]; };
// which seat plays a side (0 = moves first), and the other way round: the same sum either way
const seatOf=(g,side)=>g.p1first?1-side:side;
const tpPos=g=>posAt({grid:g.grid,start:'',moves:g.moves});
// {over, reason, winner: seat | null, p}
function codeStatus(g){ const p=tpPos(g); if(g.end===1||g.end===2) return {over:true,reason:'resign',winner:2-g.end,lines:[],p};
  const s=gameStatus(p); return {over:s.over,reason:s.reason,winner:s.winner==null?null:seatOf(g,s.winner),lines:s.lines,p}; }
// importing: replays every move; refused if damaged, deleted, impossible, older than the saved game, the same, different
// from the moves already played, or not this device's turn yet
function importCheck(text,local){ let g; try{ g=decodeGame(text); }catch(e){ return {ok:false,why:e.message==='nocode'?'nocode':e.message==='invalid'?'invalid':'bad'}; }
  if(local&&local.deleted&&local.deleted.includes(g.id)) return {ok:false,why:'deleted',g};
  const have=local&&local.games?local.games.find(x=>x.id===g.id):null, st=codeStatus(g), me=have?have.me:1;
  if(have){ const hn=have.moves.length+(have.end?1:0), gn=g.moves.length+(g.end?1:0); if(gn<hn) return {ok:false,why:'older',g}; if(gn===hn) return {ok:false,why:'same',g};
    if(have.grid!==g.grid||!!have.p1first!==g.p1first||have.moves.some((c,i)=>g.moves[i]!==c)) return {ok:false,why:'differs',g}; }
  if(!st.over&&seatOf(g,sideOf(st.p))!==me) return {ok:false,why:'notyours',g};
  return {ok:true,g,st,me,isNew:!have}; }
