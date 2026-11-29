// ===================== Online Features: the pure parts (net_core.js) =====================
// Friend codes, friend QR payloads, base45, the compact connection payload (SDP compress and rebuild), the hello
// transcript and its signature, and message sequencing. No DOM: tests/net.test.js runs this file in Node.
// build.py joins it with the QR encoder and net_ui.js into /arcade/net.js.
const NetCore=(()=>{
  const subtle=()=>globalThis.crypto.subtle;
  const te=new TextEncoder(), td=new TextDecoder();

  // ---------- Crockford base32 friend codes: XXXX-XXXX-XXXX ----------
  // 11 characters = the first 55 bits of SHA-256(raw public key); the 12th is a check character (the 55 bits mod 37,
  // from Crockford's check-symbol set), so a typo is caught as it's typed.
  const B32='0123456789ABCDEFGHJKMNPQRSTVWXYZ', CHK=B32+'*~$=U';
  const bitsOf=hash=>{ let v=0n; for(let i=0;i<7;i++) v=(v<<8n)|BigInt(hash[i]); return v>>1n; }; // 55 bits
  function codeFromBits(v){ let s=''; for(let i=10;i>=0;i--) s+=B32[Number((v>>BigInt(i*5))&31n)]; return s+CHK[Number(v%37n)]; }
  const fmtCode=c=>c.slice(0,4)+'-'+c.slice(4,8)+'-'+c.slice(8,12);
  async function codeFromPub(raw){ const h=new Uint8Array(await subtle().digest('SHA-256',raw)); return fmtCode(codeFromBits(bitsOf(h))); }
  // what was typed, made canonical: case, spaces and dashes don't matter; O→0, I→1, L→1
  const normCode=s=>String(s||'').toUpperCase().replace(/[\s\-_.]/g,'').replace(/O/g,'0').replace(/[IL]/g,'1');
  // {ok, code} or {ok:false, why:'short'|'char'|'check'}
  function checkCode(s){ const c=normCode(s); if(c.length<12) return {ok:false,why:'short'}; if(c.length>12) return {ok:false,why:'long'};
    for(let i=0;i<11;i++) if(B32.indexOf(c[i])<0) return {ok:false,why:'char'};
    if(CHK.indexOf(c[11])<0) return {ok:false,why:'char'};
    let v=0n; for(let i=0;i<11;i++) v=(v<<5n)|BigInt(B32.indexOf(c[i]));
    if(CHK[Number(v%37n)]!==c[11]) return {ok:false,why:'check'};
    return {ok:true,code:fmtCode(c)}; }
  // as it's typed: canonical characters with dashes after every 4
  const typeCode=s=>{ const c=normCode(s).replace(/[^0-9A-Z*~$=]/g,'').slice(0,12); return c.replace(/(.{4})(?=.)/g,'$1-'); };

  // ---------- base45 (RFC 9285): QR codes' compact alphanumeric mode ----------
  const B45='0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ $%*+-./:';
  function b45enc(b){ let s=''; for(let i=0;i<b.length;i+=2){ if(i+1<b.length){ let n=b[i]*256+b[i+1]; const c=n%45; n=(n-c)/45; const d=n%45; s+=B45[c]+B45[d]+B45[(n-d)/45]; }
      else { const n=b[i]; s+=B45[n%45]+B45[Math.floor(n/45)]; } } return s; }
  function b45dec(s){ const out=[]; for(let i=0;i<s.length;i+=3){ const v=[...s.slice(i,i+3)].map(ch=>{ const k=B45.indexOf(ch); if(k<0) throw new Error('b45'); return k; });
      if(v.length===3){ const n=v[0]+v[1]*45+v[2]*2025; if(n>65535) throw new Error('b45'); out.push(n>>8,n&255); }
      else if(v.length===2){ const n=v[0]+v[1]*45; if(n>255) throw new Error('b45'); out.push(n); } else throw new Error('b45'); }
    return Uint8Array.from(out); }

  // QR content uses base45 as is (its alphabet includes a space). Sent as text, spaces become '_' so a messaging app
  // can't collapse or break them. Reading accepts both; a pasted message may have words after the code, so a spaced
  // match is also tried shorter, word by word.
  const textForm=s=>s.replace(/ /g,'_');
  function grab(prefix,text){ const m=String(text||'').match(new RegExp(prefix.replace('.','\\.')+'([0-9A-Z_ $%*+\\-./:]+)')); if(!m) return [];
    const s=m[1]; if(s.includes('_')) return [s.split(/\s/)[0].replace(/_/g,' ')];
    const out=[s.replace(/\s+$/,'')]; let t=out[0]; while(t.lastIndexOf(' ')>0){ t=t.slice(0,t.lastIndexOf(' ')); out.push(t); } return out; }
  function firstOk(list,fn){ let err=null; for(const x of list){ try{ return fn(x); }catch(e){ err=e; } } throw err||new Error('none'); }

  // ---------- small byte helpers ----------
  const b64=b=>{ let s=''; for(const v of b) s+=String.fromCharCode(v); return btoa(s); };
  const unb64=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0));
  const cat=(...a)=>{ const n=a.reduce((k,x)=>k+x.length,0), o=new Uint8Array(n); let i=0; for(const x of a){ o.set(x,i); i+=x.length; } return o; };
  const eq=(a,b)=>a&&b&&a.length===b.length&&a.every((v,i)=>v===b[i]);
  const rnd=n=>{ const b=new Uint8Array(n); globalThis.crypto.getRandomValues(b); return b; };
  // a name, cut to at most `max` UTF-8 bytes without splitting a character
  function utf8Cut(s,max){ let out=''; for(const ch of String(s||'')){ if(te.encode(out+ch).length>max) break; out+=ch; } return out; }

  // ---------- the friend QR: ARF1.<base45 of version, 65-byte key, name, avatar> ----------
  function packFriend(o){ const nm=te.encode(utf8Cut(o.name,24)); return 'ARF1.'+b45enc(cat([1],o.pub,[nm.length],nm,[o.av&255])); }
  // {pub, name, av, code} or throws; the code always comes from the key, so it can't be claimed falsely
  async function unpackFriend(text){ const list=grab('ARF1.',text); if(!list.length) throw new Error('nofriend');
    const o=firstOk(list,s=>{ const b=b45dec(s); if(b[0]!==1||b.length<68) throw new Error('bad');
      const pub=b.slice(1,66); if(pub[0]!==4) throw new Error('bad'); const n=b[66]; if(n>24||67+n+1!==b.length) throw new Error('bad');
      return {pub,name:cleanName(td.decode(b.slice(67,67+n)),24),av:cleanAv(b[67+n])}; });
    o.code=await codeFromPub(o.pub); return o; }

  // ---------- keys and signatures (ECDSA P-256: works in every browser, Samsung Internet included) ----------
  const ALG={name:'ECDSA',namedCurve:'P-256'}, SIG={name:'ECDSA',hash:'SHA-256'};
  async function newIdentity(){ const k=await subtle().generateKey(ALG,true,['sign','verify']);
    const jwk=await subtle().exportKey('jwk',k.privateKey), pub=new Uint8Array(await subtle().exportKey('raw',k.publicKey));
    return {jwk,pub:b64(pub),code:await codeFromPub(pub)}; }
  const importPriv=jwk=>subtle().importKey('jwk',jwk,ALG,false,['sign']);
  const importPub=raw=>subtle().importKey('raw',raw,ALG,false,['verify']);
  // the transcript ties a hello to this exact connection: both DTLS fingerprints and both nonces, and who is speaking
  const transcript=(fpOffer,fpAnswer,nOffer,nAnswer,role)=>cat(te.encode('ARCADE-NEARBY-1'),fpOffer,fpAnswer,nOffer,nAnswer,[role==='host'?1:2]);
  async function sign(jwk,data){ return new Uint8Array(await subtle().sign(SIG,await importPriv(jwk),data)); }
  // a peer's hello: {pub (b64), sig (b64), code}. Checks the signature over our view of the transcript, and that the
  // key hashes to the claimed code. Returns the code the key really has, or throws.
  async function verifyHello(h,data){ const pub=unb64(h.pub), sig=unb64(h.sig); if(pub.length!==65) throw new Error('key');
    const ok=await subtle().verify(SIG,await importPub(pub),sig,data); if(!ok) throw new Error('sig');
    const code=await codeFromPub(pub); if(h.code&&normCode(h.code)!==normCode(code)) throw new Error('code');
    return code; }

  // ---------- the connection payload: only what matters from an SDP, rebuilt on the other phone ----------
  // ARN1.<base45>. Fields: version, kind (offer/answer) and DTLS role, game id, an 8-byte session nonce, 7 bytes of the
  // sender's friend-code hash, ICE ufrag and password, the SHA-256 DTLS fingerprint, and up to 3 UDP host candidates
  // (an mDNS name as a 16-byte UUID, or an IPv4 / IPv6 address) with their ports.
  const ROLES=['actpass','active','passive'];
  function parseSdp(sdp){ const L=String(sdp).split(/\r?\n/), get=k=>{ const l=L.find(x=>x.startsWith('a='+k+':')); return l?l.slice(k.length+3).trim():null; };
    const fp=get('fingerprint'); if(!fp||!/^sha-256 /i.test(fp)) throw new Error('fingerprint');
    const fpb=Uint8Array.from(fp.split(' ')[1].split(':').map(h=>parseInt(h,16))); if(fpb.length!==32) throw new Error('fingerprint');
    const cands=[];
    for(const l of L){ if(!l.startsWith('a=candidate:')) continue; const f=l.slice(12).split(' '); // foundation comp proto prio addr port typ host
      if(f[1]!=='1'||f[2].toLowerCase()!=='udp'||f[6]!=='typ'||f[7]!=='host') continue;
      const a=f[4], port=+f[5]; let c=null;
      if(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.local$/i.test(a)) c={t:2,a:Uint8Array.from(a.slice(0,36).replace(/-/g,'').match(/../g).map(h=>parseInt(h,16)))};
      else if(/^\d+\.\d+\.\d+\.\d+$/.test(a)) c={t:1,a:Uint8Array.from(a.split('.').map(Number))};
      else if(a.includes(':')) c={t:3,a:ip6bytes(a)};
      if(c&&c.a&&port>0&&port<65536&&!cands.some(x=>x.t===c.t&&eq(x.a,c.a)&&x.port===port)){ c.port=port; c.rank=candRank(c); if(c.rank<9) cands.push(c); } }
    const setup=get('setup')||'actpass';
    // the best three: a real home-network address first, then .local names, then IPv6 (stable within a rank)
    const best=cands.map((c,i)=>[c,i]).sort((x,y)=>x[0].rank-y[0].rank||x[1]-y[1]).slice(0,3).map(x=>{ delete x[0].rank; return x[0]; });
    return {ufrag:get('ice-ufrag'),pwd:get('ice-pwd'),fp:fpb,setup:Math.max(0,ROLES.indexOf(setup)),cands:best}; }
  // 0 home networks (192.168, 172.16–31, 10), 1 other IPv4 (e.g. carrier 100.64), 2 .local names, 3 IPv6;
  // 9 = never useful between two phones: loopback, link-local, unspecified, multicast
  function candRank(c){ const a=c.a;
    if(c.t===1){ if(a[0]===127||a[0]===0||(a[0]===169&&a[1]===254)||a[0]>=224) return 9;
      if(a[0]===192&&a[1]===168) return 0; if(a[0]===172&&a[1]>=16&&a[1]<=31) return 0.1; if(a[0]===10) return 0.2; return 1; }
    if(c.t===2) return 2;
    if(a.every((v,i)=>i<15?v===0:v<=1)) return 9; if(a[0]===0xfe&&(a[1]&0xc0)===0x80) return 9; if(a[0]===0xff) return 9; return 3; }
  function ip6bytes(a){ let [h,t]=a.split('::'); const p=s=>s?s.split(':'):[]; let hp=p(h), tp=t===undefined?[]:p(t);
    if(t===undefined&&hp.length!==8) return null; const mid=new Array(8-hp.length-tp.length).fill('0'); const all=[...hp,...mid,...tp];
    if(all.length!==8) return null; const o=[]; for(const w of all){ const n=parseInt(w,16); if(isNaN(n)) return null; o.push(n>>8,n&255); } return Uint8Array.from(o); }
  const ip6str=b=>{ const w=[]; for(let i=0;i<16;i+=2) w.push(((b[i]<<8)|b[i+1]).toString(16)); return w.join(':'); };
  const uuidStr=b=>{ const h=[...b].map(v=>v.toString(16).padStart(2,'0')).join(''); return `${h.slice(0,8)}-${h.slice(8,12)}-${h.slice(12,16)}-${h.slice(16,20)}-${h.slice(20)}.local`; };
  // o: {kind:'offer'|'answer', sdp, game, nonce (8 bytes), codeHash (7 bytes)}
  function packConn(o){ const s=parseSdp(o.sdp), g=te.encode(o.game||''), u=te.encode(s.ufrag||''), p=te.encode(s.pwd||'');
    if(!s.ufrag||!s.pwd) throw new Error('ice'); if(g.length>16||u.length>64||p.length>128) throw new Error('long');
    const parts=[[1,(o.kind==='answer'?1:0)|(s.setup<<1)],[g.length],g,o.nonce,o.codeHash,[u.length],u,[p.length],p,s.fp,[s.cands.length]];
    for(const c of s.cands) parts.push([c.t],c.a,[c.port>>8,c.port&255]);
    return 'ARN1.'+b45enc(cat(...parts.map(x=>x instanceof Uint8Array?x:Uint8Array.from(x)))); }
  function unpackConn(text){ const list=grab('ARN1.',text); if(!list.length) throw new Error('noconn'); return firstOk(list,connFrom); }
  function connFrom(s){ const b=b45dec(s); let i=0; const need=n=>{ if(i+n>b.length) throw new Error('short'); const r=b.slice(i,i+n); i+=n; return r; };
    if(need(1)[0]!==1) throw new Error('version'); const fl=need(1)[0];
    const game=td.decode(need(need(1)[0])), nonce=need(8), codeHash=need(7), ufrag=td.decode(need(need(1)[0])), pwd=td.decode(need(need(1)[0])), fp=need(32);
    const n=need(1)[0]; if(n>3) throw new Error('cands'); const cands=[];
    for(let k=0;k<n;k++){ const t=need(1)[0]; if(t<1||t>3) throw new Error('cand'); const a=need(t===1?4:16), pt=need(2); cands.push({t,a,port:(pt[0]<<8)|pt[1]}); }
    if(i!==b.length) throw new Error('long');
    return {kind:fl&1?'answer':'offer',setup:ROLES[(fl>>1)&3]||'actpass',game,nonce,codeHash,ufrag,pwd,fp,cands}; }
  // a data-channel-only SDP, filled in from the payload; every browser accepts this shape
  function rebuildSdp(c){ const fp=[...c.fp].map(v=>v.toString(16).toUpperCase().padStart(2,'0')).join(':');
    const addr=x=>x.t===1?[...x.a].join('.'):x.t===2?uuidStr(x.a):ip6str(x.a);
    const lines=['v=0','o=- '+(1e15+Math.floor(Math.random()*8e15))+' 2 IN IP4 127.0.0.1','s=-','t=0 0','a=group:BUNDLE 0','a=msid-semantic: WMS',
      'm=application 9 UDP/DTLS/SCTP webrtc-datachannel','c=IN IP4 0.0.0.0',
      ...c.cands.map((x,k)=>`a=candidate:${k+1} 1 udp ${2113937151-k} ${addr(x)} ${x.port} typ host generation 0`),
      'a=ice-ufrag:'+c.ufrag,'a=ice-pwd:'+c.pwd,'a=fingerprint:sha-256 '+fp,'a=setup:'+c.setup,'a=mid:0','a=sctp-port:5000','a=max-message-size:262144'];
    if(c.cands.length) lines.push('a=end-of-candidates');
    return lines.join('\r\n')+'\r\n'; }
  // the first 7 bytes of SHA-256(raw key): enough to match a friend before the hello proves it
  async function codeHash(raw){ return new Uint8Array(await subtle().digest('SHA-256',raw)).slice(0,7); }
  const hashMatchesCode=(h,code)=>{ const c=checkCode(code); return c.ok&&codeFromBits(bitsOf(h))===c.code.replace(/-/g,''); };

  // ---------- message sequencing ----------
  // every message after hello carries s; an ordered channel can still repeat after a reconnect, so duplicates drop
  // every sequenced message must carry a whole-number s; anything else is dropped
  function seq(){ let out=0, last=0; return {stamp:o=>Object.assign({},o,{s:++out}), take:o=>{ if(!Number.isSafeInteger(o.s)||o.s<=last) return false; last=o.s; return true; }, reset(){ out=0; last=0; }}; }

  // ---------- what another phone sends is data, never markup ----------
  // names: no control or formatting characters (bidi overrides could disguise a name), no HTML specials, 16 characters
  const cleanName=(s,max)=>[...String(s==null?'':s).normalize('NFC').replace(/[\u0000-\u001f\u007f-\u009f<>&"'`\u200b-\u200f\u2028-\u202e\u2060-\u206f\ufeff]/g,'')].slice(0,max||16).join('').replace(/\s+/g,' ').trim();
  const cleanAv=n=>Number.isInteger(n)&&n>=0&&n<=255?n:0;

  // ---------- storage: arcade.net.v1, written only by net.js ----------
  const defNet=()=>({v:1,key:null,code:'',friends:[],seen:{}});
  function loadNet(raw){ let o=null; try{ o=raw?JSON.parse(raw):null; }catch(e){} o=Object.assign(defNet(),o&&typeof o==='object'?o:{});
    if(!Array.isArray(o.friends)) o.friends=[]; o.friends=o.friends.filter(f=>f&&typeof f.code==='string').map(f=>Object.assign({name:'',av:0,verified:false,added:0,lastPlayed:0,rec:{}},f));
    if(!o.seen||typeof o.seen!=='object') o.seen={}; return o; }
  // results from the caller's side: 'w' | 'd' | 'l' → rec[game] = [w, d, l]
  function addRecord(f,game,result){ const r=f.rec[game]||(f.rec[game]=[0,0,0]); const k={w:0,d:1,l:2}[result]; if(k!=null) r[k]++; f.lastPlayed=Date.now(); return f; }

  return {cleanName,cleanAv,candRank,textForm,grab,B32,CHK,codeFromPub,codeFromBits,bitsOf,fmtCode,normCode,checkCode,typeCode,b45enc,b45dec,b64,unb64,cat,eq,rnd,utf8Cut,
    packFriend,unpackFriend,newIdentity,importPriv,transcript,sign,verifyHello,parseSdp,packConn,unpackConn,rebuildSdp,codeHash,hashMatchesCode,
    seq,defNet,loadNet,addRecord}; })();
if(typeof module!=='undefined') module.exports=NetCore;
