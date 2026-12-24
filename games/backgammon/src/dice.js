// ===================== Dice =====================
// A roll comes only from a seed and the roll's number, so closing the game, undoing or taking back never changes one.
// SHA-256 (FIPS 180-4), written out so it also works where the browser's own version isn't available.
const SHK=(()=>{ const k=[], pr=[]; for(let n=2;pr.length<64;n++) if(pr.every(q=>n%q)) pr.push(n); for(const q of pr) k.push(((Math.cbrt(q)%1)*4294967296)|0); return {k,h:pr.slice(0,8).map(q=>((Math.sqrt(q)%1)*4294967296)|0)}; })();
function sha256(bytes){ const L=bytes.length, n=((L+8>>6)+1)*64, m=new Uint8Array(n); m.set(bytes); m[L]=0x80; const dv=new DataView(m.buffer); dv.setUint32(n-4,L*8); const h=SHK.h.slice(), w=new Int32Array(64);
  const R=(x,c)=>(x>>>c)|(x<<(32-c));
  for(let o=0;o<n;o+=64){ for(let i=0;i<16;i++) w[i]=dv.getInt32(o+i*4); for(let i=16;i<64;i++){ const a=w[i-15], b=w[i-2]; w[i]=(w[i-16]+(R(a,7)^R(a,18)^(a>>>3))+w[i-7]+(R(b,17)^R(b,19)^(b>>>10)))|0; }
    let [a,b,c,d,e,f,g,q]=h; for(let i=0;i<64;i++){ const t1=(q+(R(e,6)^R(e,11)^R(e,25))+((e&f)^(~e&g))+SHK.k[i]+w[i])|0, t2=((R(a,2)^R(a,13)^R(a,22))+((a&b)^(a&c)^(b&c)))|0; q=g; g=f; f=e; e=(d+t1)|0; d=c; c=b; b=a; a=(t1+t2)|0; }
    [a,b,c,d,e,f,g,q].forEach((v,i)=>h[i]=(h[i]+v)|0); }
  const out=new Uint8Array(32), od=new DataView(out.buffer); h.forEach((v,i)=>od.setInt32(i*4,v)); return out; }
const strBytes=s=>new TextEncoder().encode(s);
const hexOf=b=>[...b].map(v=>v.toString(16).padStart(2,'0')).join('');
const bytesOf=h=>Uint8Array.from((h.match(/../g)||[]).map(x=>parseInt(x,16)));
const randHex=n=>{ const b=new Uint8Array(n); crypto.getRandomValues(b); return hexOf(b); };
// two fair dice from a text: bytes of 252 and over are skipped, so each face is exactly as likely
function diceFrom(text){ for(let k=0;;k++){ const b=sha256(strBytes(text+(k?'#'+k:''))), d=[]; for(const v of b) if(v<252){ d.push(v%6+1); if(d.length===2) return d; } } }
const rollAt=(seed,n)=>diceFrom(`BG|${seed}|${n}`);
function openingAt(seed,n){ for(let k=0;;k++){ const d=diceFrom(`BG|${seed}|${n}|open${k}`); if(d[0]!==d[1]) return d; } }

// ---------- 2-Player: neither phone can choose or foresee a roll ----------
// The roller locks in a secret by sending its fingerprint, the other phone answers with its own random number, and only
// then is the secret shown. The roll comes from both.
const lockOf=secret=>hexOf(sha256(bytesOf(secret)).slice(0,16));
const newSecret=()=>randHex(16), newNonce=()=>randHex(8);
const sharedSeed=(id,secret,nonce)=>`${id}|${secret}|${nonce}`;
const lockOk=(lock,secret)=>typeof secret==='string'&&/^[0-9a-f]{32}$/.test(secret)&&lockOf(secret)===lock;

// ---------- "Are the dice fair?": counts from your own games ----------
// per side (0 you, 1 the computer): rolls, doubles, sixes (dice showing 6), entry tries from the bar, entries, expected entries ×36
const newFair=()=>({r:[0,0],dbl:[0,0],six:[0,0],bar:[0,0],ent:[0,0],exp:[0,0],face:[0,0,0,0,0,0]});
function countRoll(F,who,d,p,s){ F.r[who]++; if(d[0]===d[1]) F.dbl[who]++; for(const x of d){ if(x===6) F.six[who]++; F.face[x-1]++; }
  if(p&&p[s*25+BAR]){ const op=25-s*25, open=x=>p[op+x-1]<2; let k=0; for(let x=1;x<=6;x++) if(open(x)) k++; F.bar[who]++; if(open(d[0])||open(d[1])) F.ent[who]++; F.exp[who]+=36-(6-k)*(6-k); } }
