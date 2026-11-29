/* Arcade Online Features (ArcadeNet). */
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

/* QR Code Generator for JavaScript. Copyright (c) 2009 Kazuhiko Arase. Licensed under the MIT license.
   The word "QR Code" is a registered trademark of DENSO WAVE INCORPORATED. */
var qrcode=function(){var t=function(t,r){var e=t,n=g[r],o=null,i=0,a=null,u=[],f={},c=function(t,r){o=function(t){for(var r=new Array(t),e=0;e<t;e+=1){r[e]=new Array(t);for(var n=0;n<t;n+=1)r[e][n]=null}return r}(i=4*e+17),l(0,0),l(i-7,0),l(0,i-7),s(),h(),d(t,r),e>=7&&v(t),null==a&&(a=p(e,n,u)),w(a,r)},l=function(t,r){for(var e=-1;e<=7;e+=1)if(!(t+e<=-1||i<=t+e))for(var n=-1;n<=7;n+=1)r+n<=-1||i<=r+n||(o[t+e][r+n]=0<=e&&e<=6&&(0==n||6==n)||0<=n&&n<=6&&(0==e||6==e)||2<=e&&e<=4&&2<=n&&n<=4)},h=function(){for(var t=8;t<i-8;t+=1)null==o[t][6]&&(o[t][6]=t%2==0);for(var r=8;r<i-8;r+=1)null==o[6][r]&&(o[6][r]=r%2==0)},s=function(){for(var t=B.getPatternPosition(e),r=0;r<t.length;r+=1)for(var n=0;n<t.length;n+=1){var i=t[r],a=t[n];if(null==o[i][a])for(var u=-2;u<=2;u+=1)for(var f=-2;f<=2;f+=1)o[i+u][a+f]=-2==u||2==u||-2==f||2==f||0==u&&0==f}},v=function(t){for(var r=B.getBCHTypeNumber(e),n=0;n<18;n+=1){var a=!t&&1==(r>>n&1);o[Math.floor(n/3)][n%3+i-8-3]=a}for(n=0;n<18;n+=1){a=!t&&1==(r>>n&1);o[n%3+i-8-3][Math.floor(n/3)]=a}},d=function(t,r){for(var e=n<<3|r,a=B.getBCHTypeInfo(e),u=0;u<15;u+=1){var f=!t&&1==(a>>u&1);u<6?o[u][8]=f:u<8?o[u+1][8]=f:o[i-15+u][8]=f}for(u=0;u<15;u+=1){f=!t&&1==(a>>u&1);u<8?o[8][i-u-1]=f:u<9?o[8][15-u-1+1]=f:o[8][15-u-1]=f}o[i-8][8]=!t},w=function(t,r){for(var e=-1,n=i-1,a=7,u=0,f=B.getMaskFunction(r),c=i-1;c>0;c-=2)for(6==c&&(c-=1);;){for(var g=0;g<2;g+=1)if(null==o[n][c-g]){var l=!1;u<t.length&&(l=1==(t[u]>>>a&1)),f(n,c-g)&&(l=!l),o[n][c-g]=l,-1==(a-=1)&&(u+=1,a=7)}if((n+=e)<0||i<=n){n-=e,e=-e;break}}},p=function(t,r,e){for(var n=A.getRSBlocks(t,r),o=b(),i=0;i<e.length;i+=1){var a=e[i];o.put(a.getMode(),4),o.put(a.getLength(),B.getLengthInBits(a.getMode(),t)),a.write(o)}var u=0;for(i=0;i<n.length;i+=1)u+=n[i].dataCount;if(o.getLengthInBits()>8*u)throw"code length overflow. ("+o.getLengthInBits()+">"+8*u+")";for(o.getLengthInBits()+4<=8*u&&o.put(0,4);o.getLengthInBits()%8!=0;)o.putBit(!1);for(;!(o.getLengthInBits()>=8*u||(o.put(236,8),o.getLengthInBits()>=8*u));)o.put(17,8);return function(t,r){for(var e=0,n=0,o=0,i=new Array(r.length),a=new Array(r.length),u=0;u<r.length;u+=1){var f=r[u].dataCount,c=r[u].totalCount-f;n=Math.max(n,f),o=Math.max(o,c),i[u]=new Array(f);for(var g=0;g<i[u].length;g+=1)i[u][g]=255&t.getBuffer()[g+e];e+=f;var l=B.getErrorCorrectPolynomial(c),h=k(i[u],l.getLength()-1).mod(l);for(a[u]=new Array(l.getLength()-1),g=0;g<a[u].length;g+=1){var s=g+h.getLength()-a[u].length;a[u][g]=s>=0?h.getAt(s):0}}var v=0;for(g=0;g<r.length;g+=1)v+=r[g].totalCount;var d=new Array(v),w=0;for(g=0;g<n;g+=1)for(u=0;u<r.length;u+=1)g<i[u].length&&(d[w]=i[u][g],w+=1);for(g=0;g<o;g+=1)for(u=0;u<r.length;u+=1)g<a[u].length&&(d[w]=a[u][g],w+=1);return d}(o,n)};f.addData=function(t,r){var e=null;switch(r=r||"Byte"){case"Numeric":e=M(t);break;case"Alphanumeric":e=x(t);break;case"Byte":e=m(t);break;case"Kanji":e=L(t);break;default:throw"mode:"+r}u.push(e),a=null},f.isDark=function(t,r){if(t<0||i<=t||r<0||i<=r)throw t+","+r;return o[t][r]},f.getModuleCount=function(){return i},f.make=function(){if(e<1){for(var t=1;t<40;t++){for(var r=A.getRSBlocks(t,n),o=b(),i=0;i<u.length;i++){var a=u[i];o.put(a.getMode(),4),o.put(a.getLength(),B.getLengthInBits(a.getMode(),t)),a.write(o)}var g=0;for(i=0;i<r.length;i++)g+=r[i].dataCount;if(o.getLengthInBits()<=8*g)break}e=t}c(!1,function(){for(var t=0,r=0,e=0;e<8;e+=1){c(!0,e);var n=B.getLostPoint(f);(0==e||t>n)&&(t=n,r=e)}return r}())},f.createTableTag=function(t,r){t=t||2;var e="";e+='<table style="',e+=" border-width: 0px; border-style: none;",e+=" border-collapse: collapse;",e+=" padding: 0px; margin: "+(r=void 0===r?4*t:r)+"px;",e+='">',e+="<tbody>";for(var n=0;n<f.getModuleCount();n+=1){e+="<tr>";for(var o=0;o<f.getModuleCount();o+=1)e+='<td style="',e+=" border-width: 0px; border-style: none;",e+=" border-collapse: collapse;",e+=" padding: 0px; margin: 0px;",e+=" width: "+t+"px;",e+=" height: "+t+"px;",e+=" background-color: ",e+=f.isDark(n,o)?"#000000":"#ffffff",e+=";",e+='"/>';e+="</tr>"}return e+="</tbody>",e+="</table>"},f.createSvgTag=function(t,r,e,n){var o={};"object"==typeof arguments[0]&&(t=(o=arguments[0]).cellSize,r=o.margin,e=o.alt,n=o.title),t=t||2,r=void 0===r?4*t:r,(e="string"==typeof e?{text:e}:e||{}).text=e.text||null,e.id=e.text?e.id||"qrcode-description":null,(n="string"==typeof n?{text:n}:n||{}).text=n.text||null,n.id=n.text?n.id||"qrcode-title":null;var i,a,u,c,g=f.getModuleCount()*t+2*r,l="";for(c="l"+t+",0 0,"+t+" -"+t+",0 0,-"+t+"z ",l+='<svg version="1.1" xmlns="http://www.w3.org/2000/svg"',l+=o.scalable?"":' width="'+g+'px" height="'+g+'px"',l+=' viewBox="0 0 '+g+" "+g+'" ',l+=' preserveAspectRatio="xMinYMin meet"',l+=n.text||e.text?' role="img" aria-labelledby="'+y([n.id,e.id].join(" ").trim())+'"':"",l+=">",l+=n.text?'<title id="'+y(n.id)+'">'+y(n.text)+"</title>":"",l+=e.text?'<description id="'+y(e.id)+'">'+y(e.text)+"</description>":"",l+='<rect width="100%" height="100%" fill="white" cx="0" cy="0"/>',l+='<path d="',a=0;a<f.getModuleCount();a+=1)for(u=a*t+r,i=0;i<f.getModuleCount();i+=1)f.isDark(a,i)&&(l+="M"+(i*t+r)+","+u+c);return l+='" stroke="transparent" fill="black"/>',l+="</svg>"},f.createDataURL=function(t,r){t=t||2,r=void 0===r?4*t:r;var e=f.getModuleCount()*t+2*r,n=r,o=e-r;return I(e,e,function(r,e){if(n<=r&&r<o&&n<=e&&e<o){var i=Math.floor((r-n)/t),a=Math.floor((e-n)/t);return f.isDark(a,i)?0:1}return 1})},f.createImgTag=function(t,r,e){t=t||2,r=void 0===r?4*t:r;var n=f.getModuleCount()*t+2*r,o="";return o+="<img",o+=' src="',o+=f.createDataURL(t,r),o+='"',o+=' width="',o+=n,o+='"',o+=' height="',o+=n,o+='"',e&&(o+=' alt="',o+=y(e),o+='"'),o+="/>"};var y=function(t){for(var r="",e=0;e<t.length;e+=1){var n=t.charAt(e);switch(n){case"<":r+="&lt;";break;case">":r+="&gt;";break;case"&":r+="&amp;";break;case'"':r+="&quot;";break;default:r+=n}}return r};return f.createASCII=function(t,r){if((t=t||1)<2)return function(t){t=void 0===t?2:t;var r,e,n,o,i,a=1*f.getModuleCount()+2*t,u=t,c=a-t,g={"██":"█","█ ":"▀"," █":"▄","  ":" "},l={"██":"▀","█ ":"▀"," █":" ","  ":" "},h="";for(r=0;r<a;r+=2){for(n=Math.floor((r-u)/1),o=Math.floor((r+1-u)/1),e=0;e<a;e+=1)i="█",u<=e&&e<c&&u<=r&&r<c&&f.isDark(n,Math.floor((e-u)/1))&&(i=" "),u<=e&&e<c&&u<=r+1&&r+1<c&&f.isDark(o,Math.floor((e-u)/1))?i+=" ":i+="█",h+=t<1&&r+1>=c?l[i]:g[i];h+="\n"}return a%2&&t>0?h.substring(0,h.length-a-1)+Array(a+1).join("▀"):h.substring(0,h.length-1)}(r);t-=1,r=void 0===r?2*t:r;var e,n,o,i,a=f.getModuleCount()*t+2*r,u=r,c=a-r,g=Array(t+1).join("██"),l=Array(t+1).join("  "),h="",s="";for(e=0;e<a;e+=1){for(o=Math.floor((e-u)/t),s="",n=0;n<a;n+=1)i=1,u<=n&&n<c&&u<=e&&e<c&&f.isDark(o,Math.floor((n-u)/t))&&(i=0),s+=i?g:l;for(o=0;o<t;o+=1)h+=s+"\n"}return h.substring(0,h.length-1)},f.renderTo2dContext=function(t,r){r=r||2;for(var e=f.getModuleCount(),n=0;n<e;n++)for(var o=0;o<e;o++)t.fillStyle=f.isDark(n,o)?"black":"white",t.fillRect(o*r,n*r,r,r)},f};t.stringToBytes=(t.stringToBytesFuncs={default:function(t){for(var r=[],e=0;e<t.length;e+=1){var n=t.charCodeAt(e);r.push(255&n)}return r}}).default,t.createStringToBytes=function(t,r){var e=function(){for(var e=S(t),n=function(){var t=e.read();if(-1==t)throw"eof";return t},o=0,i={};;){var a=e.read();if(-1==a)break;var u=n(),f=n()<<8|n();i[String.fromCharCode(a<<8|u)]=f,o+=1}if(o!=r)throw o+" != "+r;return i}(),n="?".charCodeAt(0);return function(t){for(var r=[],o=0;o<t.length;o+=1){var i=t.charCodeAt(o);if(i<128)r.push(i);else{var a=e[t.charAt(o)];"number"==typeof a?(255&a)==a?r.push(a):(r.push(a>>>8),r.push(255&a)):r.push(n)}}return r}};var r,e,n,o,i,a=1,u=2,f=4,c=8,g={L:1,M:0,Q:3,H:2},l=0,h=1,s=2,v=3,d=4,w=5,p=6,y=7,B=(r=[[],[6,18],[6,22],[6,26],[6,30],[6,34],[6,22,38],[6,24,42],[6,26,46],[6,28,50],[6,30,54],[6,32,58],[6,34,62],[6,26,46,66],[6,26,48,70],[6,26,50,74],[6,30,54,78],[6,30,56,82],[6,30,58,86],[6,34,62,90],[6,28,50,72,94],[6,26,50,74,98],[6,30,54,78,102],[6,28,54,80,106],[6,32,58,84,110],[6,30,58,86,114],[6,34,62,90,118],[6,26,50,74,98,122],[6,30,54,78,102,126],[6,26,52,78,104,130],[6,30,56,82,108,134],[6,34,60,86,112,138],[6,30,58,86,114,142],[6,34,62,90,118,146],[6,30,54,78,102,126,150],[6,24,50,76,102,128,154],[6,28,54,80,106,132,158],[6,32,58,84,110,136,162],[6,26,54,82,110,138,166],[6,30,58,86,114,142,170]],e=1335,n=7973,i=function(t){for(var r=0;0!=t;)r+=1,t>>>=1;return r},(o={}).getBCHTypeInfo=function(t){for(var r=t<<10;i(r)-i(e)>=0;)r^=e<<i(r)-i(e);return 21522^(t<<10|r)},o.getBCHTypeNumber=function(t){for(var r=t<<12;i(r)-i(n)>=0;)r^=n<<i(r)-i(n);return t<<12|r},o.getPatternPosition=function(t){return r[t-1]},o.getMaskFunction=function(t){switch(t){case l:return function(t,r){return(t+r)%2==0};case h:return function(t,r){return t%2==0};case s:return function(t,r){return r%3==0};case v:return function(t,r){return(t+r)%3==0};case d:return function(t,r){return(Math.floor(t/2)+Math.floor(r/3))%2==0};case w:return function(t,r){return t*r%2+t*r%3==0};case p:return function(t,r){return(t*r%2+t*r%3)%2==0};case y:return function(t,r){return(t*r%3+(t+r)%2)%2==0};default:throw"bad maskPattern:"+t}},o.getErrorCorrectPolynomial=function(t){for(var r=k([1],0),e=0;e<t;e+=1)r=r.multiply(k([1,C.gexp(e)],0));return r},o.getLengthInBits=function(t,r){if(1<=r&&r<10)switch(t){case a:return 10;case u:return 9;case f:case c:return 8;default:throw"mode:"+t}else if(r<27)switch(t){case a:return 12;case u:return 11;case f:return 16;case c:return 10;default:throw"mode:"+t}else{if(!(r<41))throw"type:"+r;switch(t){case a:return 14;case u:return 13;case f:return 16;case c:return 12;default:throw"mode:"+t}}},o.getLostPoint=function(t){for(var r=t.getModuleCount(),e=0,n=0;n<r;n+=1)for(var o=0;o<r;o+=1){for(var i=0,a=t.isDark(n,o),u=-1;u<=1;u+=1)if(!(n+u<0||r<=n+u))for(var f=-1;f<=1;f+=1)o+f<0||r<=o+f||0==u&&0==f||a==t.isDark(n+u,o+f)&&(i+=1);i>5&&(e+=3+i-5)}for(n=0;n<r-1;n+=1)for(o=0;o<r-1;o+=1){var c=0;t.isDark(n,o)&&(c+=1),t.isDark(n+1,o)&&(c+=1),t.isDark(n,o+1)&&(c+=1),t.isDark(n+1,o+1)&&(c+=1),0!=c&&4!=c||(e+=3)}for(n=0;n<r;n+=1)for(o=0;o<r-6;o+=1)t.isDark(n,o)&&!t.isDark(n,o+1)&&t.isDark(n,o+2)&&t.isDark(n,o+3)&&t.isDark(n,o+4)&&!t.isDark(n,o+5)&&t.isDark(n,o+6)&&(e+=40);for(o=0;o<r;o+=1)for(n=0;n<r-6;n+=1)t.isDark(n,o)&&!t.isDark(n+1,o)&&t.isDark(n+2,o)&&t.isDark(n+3,o)&&t.isDark(n+4,o)&&!t.isDark(n+5,o)&&t.isDark(n+6,o)&&(e+=40);var g=0;for(o=0;o<r;o+=1)for(n=0;n<r;n+=1)t.isDark(n,o)&&(g+=1);return e+=Math.abs(100*g/r/r-50)/5*10},o),C=function(){for(var t=new Array(256),r=new Array(256),e=0;e<8;e+=1)t[e]=1<<e;for(e=8;e<256;e+=1)t[e]=t[e-4]^t[e-5]^t[e-6]^t[e-8];for(e=0;e<255;e+=1)r[t[e]]=e;var n={glog:function(t){if(t<1)throw"glog("+t+")";return r[t]},gexp:function(r){for(;r<0;)r+=255;for(;r>=256;)r-=255;return t[r]}};return n}();function k(t,r){if(void 0===t.length)throw t.length+"/"+r;var e=function(){for(var e=0;e<t.length&&0==t[e];)e+=1;for(var n=new Array(t.length-e+r),o=0;o<t.length-e;o+=1)n[o]=t[o+e];return n}(),n={getAt:function(t){return e[t]},getLength:function(){return e.length},multiply:function(t){for(var r=new Array(n.getLength()+t.getLength()-1),e=0;e<n.getLength();e+=1)for(var o=0;o<t.getLength();o+=1)r[e+o]^=C.gexp(C.glog(n.getAt(e))+C.glog(t.getAt(o)));return k(r,0)},mod:function(t){if(n.getLength()-t.getLength()<0)return n;for(var r=C.glog(n.getAt(0))-C.glog(t.getAt(0)),e=new Array(n.getLength()),o=0;o<n.getLength();o+=1)e[o]=n.getAt(o);for(o=0;o<t.getLength();o+=1)e[o]^=C.gexp(C.glog(t.getAt(o))+r);return k(e,0).mod(t)}};return n}var A=function(){var t=[[1,26,19],[1,26,16],[1,26,13],[1,26,9],[1,44,34],[1,44,28],[1,44,22],[1,44,16],[1,70,55],[1,70,44],[2,35,17],[2,35,13],[1,100,80],[2,50,32],[2,50,24],[4,25,9],[1,134,108],[2,67,43],[2,33,15,2,34,16],[2,33,11,2,34,12],[2,86,68],[4,43,27],[4,43,19],[4,43,15],[2,98,78],[4,49,31],[2,32,14,4,33,15],[4,39,13,1,40,14],[2,121,97],[2,60,38,2,61,39],[4,40,18,2,41,19],[4,40,14,2,41,15],[2,146,116],[3,58,36,2,59,37],[4,36,16,4,37,17],[4,36,12,4,37,13],[2,86,68,2,87,69],[4,69,43,1,70,44],[6,43,19,2,44,20],[6,43,15,2,44,16],[4,101,81],[1,80,50,4,81,51],[4,50,22,4,51,23],[3,36,12,8,37,13],[2,116,92,2,117,93],[6,58,36,2,59,37],[4,46,20,6,47,21],[7,42,14,4,43,15],[4,133,107],[8,59,37,1,60,38],[8,44,20,4,45,21],[12,33,11,4,34,12],[3,145,115,1,146,116],[4,64,40,5,65,41],[11,36,16,5,37,17],[11,36,12,5,37,13],[5,109,87,1,110,88],[5,65,41,5,66,42],[5,54,24,7,55,25],[11,36,12,7,37,13],[5,122,98,1,123,99],[7,73,45,3,74,46],[15,43,19,2,44,20],[3,45,15,13,46,16],[1,135,107,5,136,108],[10,74,46,1,75,47],[1,50,22,15,51,23],[2,42,14,17,43,15],[5,150,120,1,151,121],[9,69,43,4,70,44],[17,50,22,1,51,23],[2,42,14,19,43,15],[3,141,113,4,142,114],[3,70,44,11,71,45],[17,47,21,4,48,22],[9,39,13,16,40,14],[3,135,107,5,136,108],[3,67,41,13,68,42],[15,54,24,5,55,25],[15,43,15,10,44,16],[4,144,116,4,145,117],[17,68,42],[17,50,22,6,51,23],[19,46,16,6,47,17],[2,139,111,7,140,112],[17,74,46],[7,54,24,16,55,25],[34,37,13],[4,151,121,5,152,122],[4,75,47,14,76,48],[11,54,24,14,55,25],[16,45,15,14,46,16],[6,147,117,4,148,118],[6,73,45,14,74,46],[11,54,24,16,55,25],[30,46,16,2,47,17],[8,132,106,4,133,107],[8,75,47,13,76,48],[7,54,24,22,55,25],[22,45,15,13,46,16],[10,142,114,2,143,115],[19,74,46,4,75,47],[28,50,22,6,51,23],[33,46,16,4,47,17],[8,152,122,4,153,123],[22,73,45,3,74,46],[8,53,23,26,54,24],[12,45,15,28,46,16],[3,147,117,10,148,118],[3,73,45,23,74,46],[4,54,24,31,55,25],[11,45,15,31,46,16],[7,146,116,7,147,117],[21,73,45,7,74,46],[1,53,23,37,54,24],[19,45,15,26,46,16],[5,145,115,10,146,116],[19,75,47,10,76,48],[15,54,24,25,55,25],[23,45,15,25,46,16],[13,145,115,3,146,116],[2,74,46,29,75,47],[42,54,24,1,55,25],[23,45,15,28,46,16],[17,145,115],[10,74,46,23,75,47],[10,54,24,35,55,25],[19,45,15,35,46,16],[17,145,115,1,146,116],[14,74,46,21,75,47],[29,54,24,19,55,25],[11,45,15,46,46,16],[13,145,115,6,146,116],[14,74,46,23,75,47],[44,54,24,7,55,25],[59,46,16,1,47,17],[12,151,121,7,152,122],[12,75,47,26,76,48],[39,54,24,14,55,25],[22,45,15,41,46,16],[6,151,121,14,152,122],[6,75,47,34,76,48],[46,54,24,10,55,25],[2,45,15,64,46,16],[17,152,122,4,153,123],[29,74,46,14,75,47],[49,54,24,10,55,25],[24,45,15,46,46,16],[4,152,122,18,153,123],[13,74,46,32,75,47],[48,54,24,14,55,25],[42,45,15,32,46,16],[20,147,117,4,148,118],[40,75,47,7,76,48],[43,54,24,22,55,25],[10,45,15,67,46,16],[19,148,118,6,149,119],[18,75,47,31,76,48],[34,54,24,34,55,25],[20,45,15,61,46,16]],r=function(t,r){var e={};return e.totalCount=t,e.dataCount=r,e},e={};return e.getRSBlocks=function(e,n){var o=function(r,e){switch(e){case g.L:return t[4*(r-1)+0];case g.M:return t[4*(r-1)+1];case g.Q:return t[4*(r-1)+2];case g.H:return t[4*(r-1)+3];default:return}}(e,n);if(void 0===o)throw"bad rs block @ typeNumber:"+e+"/errorCorrectionLevel:"+n;for(var i=o.length/3,a=[],u=0;u<i;u+=1)for(var f=o[3*u+0],c=o[3*u+1],l=o[3*u+2],h=0;h<f;h+=1)a.push(r(c,l));return a},e}(),b=function(){var t=[],r=0,e={getBuffer:function(){return t},getAt:function(r){var e=Math.floor(r/8);return 1==(t[e]>>>7-r%8&1)},put:function(t,r){for(var n=0;n<r;n+=1)e.putBit(1==(t>>>r-n-1&1))},getLengthInBits:function(){return r},putBit:function(e){var n=Math.floor(r/8);t.length<=n&&t.push(0),e&&(t[n]|=128>>>r%8),r+=1}};return e},M=function(t){var r=a,e=t,n={getMode:function(){return r},getLength:function(t){return e.length},write:function(t){for(var r=e,n=0;n+2<r.length;)t.put(o(r.substring(n,n+3)),10),n+=3;n<r.length&&(r.length-n==1?t.put(o(r.substring(n,n+1)),4):r.length-n==2&&t.put(o(r.substring(n,n+2)),7))}},o=function(t){for(var r=0,e=0;e<t.length;e+=1)r=10*r+i(t.charAt(e));return r},i=function(t){if("0"<=t&&t<="9")return t.charCodeAt(0)-"0".charCodeAt(0);throw"illegal char :"+t};return n},x=function(t){var r=u,e=t,n={getMode:function(){return r},getLength:function(t){return e.length},write:function(t){for(var r=e,n=0;n+1<r.length;)t.put(45*o(r.charAt(n))+o(r.charAt(n+1)),11),n+=2;n<r.length&&t.put(o(r.charAt(n)),6)}},o=function(t){if("0"<=t&&t<="9")return t.charCodeAt(0)-"0".charCodeAt(0);if("A"<=t&&t<="Z")return t.charCodeAt(0)-"A".charCodeAt(0)+10;switch(t){case" ":return 36;case"$":return 37;case"%":return 38;case"*":return 39;case"+":return 40;case"-":return 41;case".":return 42;case"/":return 43;case":":return 44;default:throw"illegal char :"+t}};return n},m=function(r){var e=f,n=t.stringToBytes(r),o={getMode:function(){return e},getLength:function(t){return n.length},write:function(t){for(var r=0;r<n.length;r+=1)t.put(n[r],8)}};return o},L=function(r){var e=c,n=t.stringToBytesFuncs.SJIS;if(!n)throw"sjis not supported.";!function(){var t=n("友");if(2!=t.length||38726!=(t[0]<<8|t[1]))throw"sjis not supported."}();var o=n(r),i={getMode:function(){return e},getLength:function(t){return~~(o.length/2)},write:function(t){for(var r=o,e=0;e+1<r.length;){var n=(255&r[e])<<8|255&r[e+1];if(33088<=n&&n<=40956)n-=33088;else{if(!(57408<=n&&n<=60351))throw"illegal char at "+(e+1)+"/"+n;n-=49472}n=192*(n>>>8&255)+(255&n),t.put(n,13),e+=2}if(e<r.length)throw"illegal char at "+(e+1)}};return i},D=function(){var t=[],r={writeByte:function(r){t.push(255&r)},writeShort:function(t){r.writeByte(t),r.writeByte(t>>>8)},writeBytes:function(t,e,n){e=e||0,n=n||t.length;for(var o=0;o<n;o+=1)r.writeByte(t[o+e])},writeString:function(t){for(var e=0;e<t.length;e+=1)r.writeByte(t.charCodeAt(e))},toByteArray:function(){return t},toString:function(){var r="";r+="[";for(var e=0;e<t.length;e+=1)e>0&&(r+=","),r+=t[e];return r+="]"}};return r},S=function(t){var r=t,e=0,n=0,o=0,i={read:function(){for(;o<8;){if(e>=r.length){if(0==o)return-1;throw"unexpected end of file./"+o}var t=r.charAt(e);if(e+=1,"="==t)return o=0,-1;t.match(/^\s$/)||(n=n<<6|a(t.charCodeAt(0)),o+=6)}var i=n>>>o-8&255;return o-=8,i}},a=function(t){if(65<=t&&t<=90)return t-65;if(97<=t&&t<=122)return t-97+26;if(48<=t&&t<=57)return t-48+52;if(43==t)return 62;if(47==t)return 63;throw"c:"+t};return i},I=function(t,r,e){for(var n=function(t,r){var e=t,n=r,o=new Array(t*r),i={setPixel:function(t,r,n){o[r*e+t]=n},write:function(t){t.writeString("GIF87a"),t.writeShort(e),t.writeShort(n),t.writeByte(128),t.writeByte(0),t.writeByte(0),t.writeByte(0),t.writeByte(0),t.writeByte(0),t.writeByte(255),t.writeByte(255),t.writeByte(255),t.writeString(","),t.writeShort(0),t.writeShort(0),t.writeShort(e),t.writeShort(n),t.writeByte(0);var r=a(2);t.writeByte(2);for(var o=0;r.length-o>255;)t.writeByte(255),t.writeBytes(r,o,255),o+=255;t.writeByte(r.length-o),t.writeBytes(r,o,r.length-o),t.writeByte(0),t.writeString(";")}},a=function(t){for(var r=1<<t,e=1+(1<<t),n=t+1,i=u(),a=0;a<r;a+=1)i.add(String.fromCharCode(a));i.add(String.fromCharCode(r)),i.add(String.fromCharCode(e));var f,c,g,l=D(),h=(f=l,c=0,g=0,{write:function(t,r){if(t>>>r!=0)throw"length over";for(;c+r>=8;)f.writeByte(255&(t<<c|g)),r-=8-c,t>>>=8-c,g=0,c=0;g|=t<<c,c+=r},flush:function(){c>0&&f.writeByte(g)}});h.write(r,n);var s=0,v=String.fromCharCode(o[s]);for(s+=1;s<o.length;){var d=String.fromCharCode(o[s]);s+=1,i.contains(v+d)?v+=d:(h.write(i.indexOf(v),n),i.size()<4095&&(i.size()==1<<n&&(n+=1),i.add(v+d)),v=d)}return h.write(i.indexOf(v),n),h.write(e,n),h.flush(),l.toByteArray()},u=function(){var t={},r=0,e={add:function(n){if(e.contains(n))throw"dup key:"+n;t[n]=r,r+=1},size:function(){return r},indexOf:function(r){return t[r]},contains:function(r){return void 0!==t[r]}};return e};return i}(t,r),o=0;o<r;o+=1)for(var i=0;i<t;i+=1)n.setPixel(i,o,e(i,o));var a=D();n.write(a);for(var u=function(){var t=0,r=0,e=0,n="",o={},i=function(t){n+=String.fromCharCode(a(63&t))},a=function(t){if(t<0);else{if(t<26)return 65+t;if(t<52)return t-26+97;if(t<62)return t-52+48;if(62==t)return 43;if(63==t)return 47}throw"n:"+t};return o.writeByte=function(n){for(t=t<<8|255&n,r+=8,e+=1;r>=6;)i(t>>>r-6),r-=6},o.flush=function(){if(r>0&&(i(t<<6-r),t=0,r=0),e%3!=0)for(var o=3-e%3,a=0;a<o;a+=1)n+="="},o.toString=function(){return n},o}(),f=a.toByteArray(),c=0;c<f.length;c+=1)u.writeByte(f[c]);return u.flush(),"data:image/gif;base64,"+u};return t}();qrcode.stringToBytesFuncs["UTF-8"]=function(t){return function(t){for(var r=[],e=0;e<t.length;e++){var n=t.charCodeAt(e);n<128?r.push(n):n<2048?r.push(192|n>>6,128|63&n):n<55296||n>=57344?r.push(224|n>>12,128|n>>6&63,128|63&n):(e++,n=65536+((1023&n)<<10|1023&t.charCodeAt(e)),r.push(240|n>>18,128|n>>12&63,128|n>>6&63,128|63&n))}return r}(t)},function(t){"function"==typeof define&&define.amd?define([],t):"object"==typeof exports&&(module.exports=t())}(function(){return qrcode});
// ===================== Online Features: ArcadeNet (net_ui.js) =====================
// The browser side: the player's identity and friends (arcade.net.v1, written only here), the Nearby link between
// two phones (a WebRTC data channel with no ICE servers: nothing goes to the internet), the signed hello that proves
// who is on the other end, and the shared sheets every game uses (show a QR, scan one, connecting, errors).
// Joined after net_core.js and the QR encoder into /arcade/net.js. Games call it only as `ARCADE && window.ArcadeNet`.
(()=>{ if(window.ArcadeNet) return;
const N=NetCore, KEY='arcade.net.v1', VER='0.1';
const SCRIPT=document.currentScript&&document.currentScript.src||location.href;
const readJ=k=>{ try{ return JSON.parse(localStorage.getItem(k)); }catch(e){ return null; } };
let NET=N.loadNet(localStorage.getItem(KEY));
const reload=()=>{ NET=N.loadNet(localStorage.getItem(KEY)); };
const save=()=>{ try{ localStorage.setItem(KEY,JSON.stringify(NET)); }catch(e){} };
const arc=()=>readJ('arcade.v1')||{};
const sets=()=>{ const s=arc().set||{}; return {nearby:s.nearby!==false,awake:s.awake!==false,motion:s.motion!==false,appearance:s.appearance||'system',lang:s.lang||'auto'}; };

// ---------- language: the Arcade's setting; English is the key ----------
const TR={
 'Invite':['Invitar','Inviter','Einladen','Convidar'],
 'Join':['Unirse','Rejoindre','Beitreten','Entrar'],
 'Let them scan this with Join.':['Que lo escaneen con Unirse.','Faites-le scanner avec Rejoindre.','Lass es mit „Beitreten“ scannen.','Peça para escanearem com Entrar.'],
 'Next: scan theirs':['Siguiente: escanea el suyo','Ensuite : scannez le sien','Weiter: ihren scannen','Próximo: escanear o deles'],
 'Scan their code':['Escanea su código','Scannez son code','Ihren Code scannen','Escaneie o código deles'],
 'Scan the invite on their screen.':['Escanea la invitación de su pantalla.','Scannez l\'invitation sur son écran.','Scanne die Einladung auf ihrem Bildschirm.','Escaneie o convite na tela deles.'],
 'Scan the code on their screen.':['Escanea el código de su pantalla.','Scannez le code sur son écran.','Scanne den Code auf ihrem Bildschirm.','Escaneie o código na tela deles.'],
 'Now let them scan yours':['Ahora que escaneen el tuyo','Maintenant, faites scanner le vôtre','Jetzt deinen scannen lassen','Agora deixe escanearem o seu'],
 'Keep this open until you\'re connected.':['Déjalo abierto hasta que estéis conectados.','Laissez ceci ouvert jusqu\'à la connexion.','Lass das offen, bis ihr verbunden seid.','Deixe isto aberto até conectar.'],
 'Expires in {0}':['Caduca en {0}','Expire dans {0}','Läuft ab in {0}','Expira em {0}'],
 'This code expired.':['Este código ha caducado.','Ce code a expiré.','Dieser Code ist abgelaufen.','Este código expirou.'],
 'Make a new one':['Crear otro','En créer un autre','Neuen erstellen','Criar outro'],
 'Show as text':['Mostrar como texto','Afficher en texte','Als Text zeigen','Mostrar como texto'],
 'Hide text':['Ocultar texto','Masquer le texte','Text ausblenden','Ocultar texto'],
 'Send this text by any app if a camera can\'t be used.':['Envía este texto por cualquier app si no se puede usar la cámara.','Envoyez ce texte par n\'importe quelle appli si la caméra est indisponible.','Schick diesen Text über eine beliebige App, wenn keine Kamera geht.','Envie este texto por qualquer app se a câmera não puder ser usada.'],
 'Copy':['Copiar','Copier','Kopieren','Copiar'],
 'Share':['Compartir','Partager','Teilen','Compartilhar'],
 'Copied':['Copiado','Copié','Kopiert','Copiado'],
 'Cancel':['Cancelar','Annuler','Abbrechen','Cancelar'],
 'Close':['Cerrar','Fermer','Schließen','Fechar'],
 'Continue':['Continuar','Continuer','Weiter','Continuar'],
 'Paste text instead':['Pegar texto','Coller du texte','Stattdessen Text einfügen','Colar texto'],
 'Paste the text they sent':['Pega el texto que te enviaron','Collez le texte reçu','Füge den gesendeten Text ein','Cole o texto que enviaram'],
 'Use this':['Usar esto','Utiliser','Verwenden','Usar'],
 'Turn on camera':['Activar cámara','Activer la caméra','Kamera einschalten','Ligar câmera'],
 'Scanning uses your camera. Nothing is recorded or sent anywhere.':['Escanear usa tu cámara. No se graba ni se envía nada.','Le scan utilise votre caméra. Rien n\'est enregistré ni envoyé.','Zum Scannen wird die Kamera benutzt. Nichts wird aufgezeichnet oder gesendet.','Escanear usa sua câmera. Nada é gravado nem enviado.'],
 'The camera is blocked. Paste the text instead, or allow the camera for this site in your browser\'s site settings.':['La cámara está bloqueada. Pega el texto, o permite la cámara para este sitio en los ajustes del navegador.','La caméra est bloquée. Collez le texte, ou autorisez la caméra pour ce site dans les réglages du navigateur.','Die Kamera ist blockiert. Füge den Text ein oder erlaube die Kamera für diese Seite in den Website-Einstellungen.','A câmera está bloqueada. Cole o texto ou permita a câmera para este site nas configurações do navegador.'],
 'No camera here. Paste the text instead.':['No hay cámara. Pega el texto.','Pas de caméra ici. Collez le texte.','Keine Kamera. Füge den Text ein.','Sem câmera aqui. Cole o texto.'],
 'Torch':['Linterna','Lampe','Licht','Lanterna'],
 'That isn\'t an invite for this game.':['Esa no es una invitación para este juego.','Ce n\'est pas une invitation pour ce jeu.','Das ist keine Einladung für dieses Spiel.','Isso não é um convite para este jogo.'],
 'That isn\'t a reply to your invite.':['Esa no es una respuesta a tu invitación.','Ce n\'est pas une réponse à votre invitation.','Das ist keine Antwort auf deine Einladung.','Isso não é uma resposta ao seu convite.'],
 'That isn\'t a friend code QR.':['Ese no es un QR de código de amigo.','Ce n\'est pas un QR de code ami.','Das ist kein Freundescode-QR.','Isso não é um QR de código de amigo.'],
 'Connecting':['Conectando','Connexion','Verbinden','Conectando'],
 'Scanned':['Escaneado','Scanné','Gescannt','Escaneado'],
 'Confirming who it is':['Confirmando quién es','Vérification de l\'identité','Bestätigen, wer es ist','Confirmando quem é'],
 'Ready':['Listo','Prêt','Bereit','Pronto'],
 'Your browser will ask to use the camera (for scanning) and may ask to find devices on your network. Allow both so your phones can connect.':['Tu navegador pedirá usar la cámara (para escanear) y puede pedir buscar dispositivos en tu red. Permite ambas cosas para que los teléfonos se conecten.','Votre navigateur va demander la caméra (pour scanner) et peut demander à trouver des appareils sur votre réseau. Autorisez les deux pour que vos téléphones se connectent.','Dein Browser fragt nach der Kamera (zum Scannen) und eventuell, ob er Geräte im Netzwerk finden darf. Erlaube beides, damit sich eure Handys verbinden.','Seu navegador vai pedir a câmera (para escanear) e pode pedir para encontrar dispositivos na rede. Permita os dois para os celulares se conectarem.'],
 'That\'s your own invite.':['Esa es tu propia invitación.','C\'est votre propre invitation.','Das ist deine eigene Einladung.','Esse é o seu próprio convite.'],
 'Your browser may ask to find devices on your network. Allow it so your phones can connect.':['Tu navegador puede pedir permiso para buscar dispositivos en tu red. Permítelo para que los teléfonos se conecten.','Votre navigateur peut demander à trouver des appareils sur votre réseau. Autorisez-le pour que vos téléphones se connectent.','Dein Browser fragt eventuell, ob er Geräte in deinem Netzwerk finden darf. Erlaube es, damit sich eure Handys verbinden.','Seu navegador pode pedir para encontrar dispositivos na sua rede. Permita para que os celulares se conectem.'],
 'Same Wi-Fi':['Misma Wi-Fi','Même Wi-Fi','Gleiches WLAN','Mesmo Wi-Fi'],
 'Both phones need to be on the same Wi-Fi (or one phone\'s hotspot). Nothing goes to the internet.':['Los dos teléfonos deben estar en la misma Wi-Fi (o el punto de acceso de uno). Nada va a internet.','Les deux téléphones doivent être sur le même Wi-Fi (ou le partage de connexion de l\'un). Rien ne passe par internet.','Beide Handys müssen im gleichen WLAN sein (oder im Hotspot eines Handys). Nichts geht ins Internet.','Os dois celulares precisam estar no mesmo Wi-Fi (ou no hotspot de um). Nada vai para a internet.'],
 'Couldn\'t connect':['No se pudo conectar','Connexion impossible','Keine Verbindung','Não foi possível conectar'],
 'Are you both on the same Wi-Fi? Guest, hotel, school and office networks often block this. Try one phone\'s hotspot.':['¿Estáis en la misma Wi-Fi? Las redes de invitados, hoteles, escuelas y oficinas suelen bloquearlo. Prueba el punto de acceso de un teléfono.','Êtes-vous sur le même Wi-Fi ? Les réseaux invités, d\'hôtel, d\'école et de bureau le bloquent souvent. Essayez le partage de connexion d\'un téléphone.','Seid ihr im gleichen WLAN? Gast-, Hotel-, Schul- und Büronetze blockieren das oft. Versucht den Hotspot eines Handys.','Vocês estão no mesmo Wi-Fi? Redes de convidados, hotéis, escolas e escritórios costumam bloquear isso. Tente o hotspot de um celular.'],
 'Try again':['Reintentar','Réessayer','Nochmal versuchen','Tentar de novo'],
 'Play by code instead':['Jugar por código','Jouer par code','Stattdessen per Code spielen','Jogar por código'],
 'Couldn\'t confirm who this is.':['No se pudo confirmar quién es.','Impossible de confirmer l\'identité.','Konnte nicht bestätigen, wer das ist.','Não foi possível confirmar quem é.'],
 'This isn\'t the code you added.':['Este no es el código que añadiste.','Ce n\'est pas le code que vous avez ajouté.','Das ist nicht der Code, den du hinzugefügt hast.','Este não é o código que você adicionou.'],
 'Connection lost':['Conexión perdida','Connexion perdue','Verbindung verloren','Conexão perdida'],
 'The link to {0} dropped. Your game is saved on both phones.':['Se cortó el enlace con {0}. La partida está guardada en los dos teléfonos.','Le lien avec {0} a été coupé. La partie est enregistrée sur les deux téléphones.','Die Verbindung zu {0} ist abgebrochen. Die Partie ist auf beiden Handys gespeichert.','A conexão com {0} caiu. A partida está salva nos dois celulares.'],
 'Reconnect':['Reconectar','Se reconnecter','Neu verbinden','Reconectar'],
 'Continue by code':['Seguir por código','Continuer par code','Per Code weiterspielen','Continuar por código'],
 'Later':['Más tarde','Plus tard','Später','Depois'],
 'Not in your friends':['No está en tus amigos','Pas dans vos amis','Nicht in deinen Freunden','Não está nos seus amigos'],
 'Friend':['Amigo','Ami','Freund','Amigo'],
 'Your friend code':['Tu código de amigo','Votre code ami','Dein Freundescode','Seu código de amigo'],
 'Let a friend scan this to add you.':['Que un amigo lo escanee para añadirte.','Faites-le scanner par un ami pour qu\'il vous ajoute.','Lass es von Freunden scannen, um dich hinzuzufügen.','Peça a um amigo para escanear e te adicionar.'],
 'Scan a friend\'s QR':['Escanea el QR de un amigo','Scannez le QR d\'un ami','QR eines Freundes scannen','Escaneie o QR de um amigo'],
 'Their QR is in Arcade → Profile → Friends.':['Su QR está en Arcade → Perfil → Amigos.','Son QR est dans Arcade → Profil → Amis.','Ihr QR ist unter Arcade → Profil → Freunde.','O QR deles está em Arcade → Perfil → Amigos.'],
};
const LIDX={es:0,fr:1,de:2,pt:3};
const lang=()=>{ let l=sets().lang; if(!l||l==='auto') l=(navigator.language||'en').slice(0,2).toLowerCase(); return l in LIDX?l:'en'; };
function T(s,...a){ const r=TR[s], l=lang(); let o=r&&l!=='en'?r[LIDX[l]]:s; a.forEach((v,i)=>{ o=o.split('{'+i+'}').join(v); }); return o; }
const esc=s=>String(s==null?'':s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));

// ---------- identity ----------
const myAv=()=>{ const A=window.ArcadeAvatars; try{ return A?A.mine():0; }catch(e){ return 0; } };
const myName=()=>N.cleanName(arc().name);
async function ready(){ reload(); if(!NET.key){ const k=await N.newIdentity(); NET.key={jwk:k.jwk,pub:k.pub}; NET.code=k.code; save(); } return me(); }
const me=()=>({code:NET.code,name:myName(),av:myAv()});
const pubBytes=()=>N.unb64(NET.key.pub);
const pubFriend=f=>({code:f.code,name:f.name,av:f.av,verified:!!f.verified,added:f.added,lastPlayed:f.lastPlayed||0,rec:JSON.parse(JSON.stringify(f.rec||{}))});
const friends=()=>{ reload(); return NET.friends.map(pubFriend); };
const friend=code=>{ reload(); const c=N.checkCode(code); const f=c.ok&&NET.friends.find(x=>x.code===c.code); return f?pubFriend(f):null; };
// typed: Unverified until the first match. {ok, friend} or {ok:false, why:'short'|'char'|'check'|'self'|'have'}
function addFriend(o){ reload(); const c=N.checkCode(o.code); if(!c.ok) return c; if(c.code===NET.code) return {ok:false,why:'self'};
  const have=NET.friends.find(x=>x.code===c.code); if(have) return {ok:false,why:'have',friend:pubFriend(have)};
  const f={code:c.code,name:N.cleanName(o.name,24),av:0,verified:false,added:Date.now(),lastPlayed:0,rec:{}};
  NET.friends.push(f); save(); return {ok:true,friend:pubFriend(f)}; }
// scanned: Verified at once (the key is in the QR and its hash is the code)
async function addFromQr(text){ let q; try{ q=await N.unpackFriend(text); }catch(e){ return {ok:false,why:'noqr'}; }
  reload(); if(q.code===NET.code) return {ok:false,why:'self'};
  let f=NET.friends.find(x=>x.code===q.code), was=!!f;
  if(!f){ f={code:q.code,added:Date.now(),lastPlayed:0,rec:{}}; NET.friends.push(f); }
  Object.assign(f,{pub:N.b64(q.pub),name:q.name,av:q.av,verified:true}); save(); return {ok:true,friend:pubFriend(f),was}; }
function removeFriend(code){ reload(); NET.friends=NET.friends.filter(x=>x.code!==code); save(); }
function record(game,code,result){ reload(); const f=NET.friends.find(x=>x.code===code); if(!f) return false; N.addRecord(f,game,result); save(); return true; }
async function myQr(){ await ready(); return N.packFriend({pub:pubBytes(),name:myName(),av:myAv()}); }

// ---------- the shared sheets ----------
let OV=null;
function dark(){ const a=sets().appearance; return a==='dark'||(a==='system'&&matchMedia&&matchMedia('(prefers-color-scheme: dark)').matches); }
function mount(){ if(OV) return; const st=document.createElement('style'); st.textContent=`
.anet-ov{position:fixed;inset:0;z-index:2147483000;background:rgba(0,0,0,.45);display:flex;align-items:flex-end;justify-content:center;opacity:0;pointer-events:none;transition:opacity .2s;font-family:Inter,system-ui,-apple-system,sans-serif;-webkit-user-select:none;user-select:none}
.anet-ov.on{opacity:1;pointer-events:auto}.anet-ov.nm,.anet-ov.nm *{transition:none!important;animation:none!important}
.anet-ov{--p:#fff;--b:#f4f4f1;--i:#1c1c1e;--s:#6e6e73;--a:#1c1c1e;--ai:#fff;--l:rgba(0,0,0,.1);--g:#2f9e6b;--r:#c8372d}
.anet-ov.dk{--p:#1c1d22;--b:#111214;--i:#f2f2f4;--s:#9a9ca5;--a:#f2f2f4;--ai:#111214;--l:rgba(255,255,255,.12);--g:#4cc38a;--r:#ff6b5e}
.anet-sh{background:var(--p);color:var(--i);width:100%;max-width:520px;border-radius:24px 24px 0 0;padding:22px 20px calc(18px + env(safe-area-inset-bottom));max-height:92vh;overflow-y:auto;transform:translateY(24px);transition:transform .22s}
.anet-ov.on .anet-sh{transform:none}
.anet-sh h2{font-size:22px;font-weight:800;letter-spacing:-.03em;margin:0 0 6px;overflow-wrap:break-word}
.anet-sh .sub{color:var(--s);font-size:14px;line-height:1.4;margin:0 0 12px}
.anet-sh button{font:inherit;color:inherit;background:none;border:0;cursor:pointer}
.anet-sh .btns{display:flex;flex-direction:column;gap:6px;margin-top:14px}
.anet-sh .pri{background:var(--a);color:var(--ai);border-radius:14px;padding:14px 16px;font-weight:700;font-size:15px;width:100%}
.anet-sh .gho{border-radius:14px;padding:12px 16px;font-weight:700;font-size:15px;width:100%;color:var(--s)}
.anet-sh .lnk{color:var(--i);font-weight:700;font-size:14px;text-decoration:underline;padding:8px 2px}
.anet-qr{background:#fff;border-radius:18px;padding:14px;margin:4px auto 8px;width:min(300px,82vw);aspect-ratio:1;display:grid;place-items:center}
.anet-qr svg{width:100%;height:100%;display:block}
.anet-row{display:flex;align-items:center;justify-content:center;gap:10px;margin:6px 0 4px;color:var(--s);font-size:13px;font-weight:700}
.anet-row .av{border-radius:12px;overflow:hidden;display:block;flex:none}
.anet-cd{text-align:center;color:var(--s);font-size:13px;font-weight:600;font-variant-numeric:tabular-nums;margin-top:2px}
.anet-txt{width:100%;box-sizing:border-box;border:1.5px solid var(--l);background:var(--b);color:var(--i);border-radius:14px;padding:11px 12px;font:600 12px "JetBrains Mono",ui-monospace,monospace;height:84px;resize:none;word-break:break-all;-webkit-user-select:text;user-select:text;outline:none}
.anet-two{display:flex;gap:8px;margin-top:8px}.anet-two>*{flex:1}
.anet-cam{position:relative;width:min(300px,82vw);aspect-ratio:1;margin:4px auto 8px;border-radius:18px;overflow:hidden;background:#000;display:grid;place-items:center}
.anet-cam video{width:100%;height:100%;object-fit:cover;display:block}
.anet-cam i{position:absolute;inset:16%;border:3px solid rgba(255,255,255,.9);border-radius:16px;box-shadow:0 0 0 999px rgba(0,0,0,.28);pointer-events:none}
.anet-cam .m{position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:12px;padding:18px;text-align:center;color:#fff;font-size:14px;line-height:1.4;background:#1c1d22}
.anet-cam .m button{background:#fff;color:#111;border-radius:12px;padding:10px 14px;font-weight:700}
.anet-cam .tor{position:absolute;right:10px;bottom:10px;background:rgba(0,0,0,.55);color:#fff;border-radius:10px;padding:7px 10px;font-size:13px;font-weight:700}
.anet-err{color:var(--r);font-size:13.5px;font-weight:600;min-height:18px;margin:4px 2px}
.anet-steps{display:flex;flex-direction:column;gap:10px;margin:8px 0 4px}
.anet-steps div{display:flex;align-items:center;gap:10px;font-weight:600;font-size:15px;color:var(--s)}
.anet-steps div b{width:24px;height:24px;border-radius:50%;display:grid;place-items:center;background:var(--b);font-size:13px;flex:none}
.anet-steps div.on{color:var(--i)}.anet-steps div.ok{color:var(--i)}.anet-steps div.ok b{background:var(--g);color:#fff}
.anet-steps div.on b::after{content:'';width:10px;height:10px;border-radius:50%;background:var(--a);animation:anetp 1s infinite alternate}
@keyframes anetp{from{opacity:.25}to{opacity:1}}
.anet-badge{display:inline-flex;align-items:center;gap:5px;font-size:12px;font-weight:700;border-radius:8px;padding:3px 8px;background:var(--b);color:var(--s)}
`; document.head.appendChild(st);
  OV=document.createElement('div'); OV.className='anet-ov'; OV.innerHTML='<div class="anet-sh" role="dialog" aria-modal="true"></div>'; document.body.appendChild(OV); }
let onClose=null;
function sheet(html,close){ mount(); OV.classList.toggle('dk',dark()); OV.classList.toggle('nm',!sets().motion);
  OV.firstChild.innerHTML=html; OV.classList.add('on'); onClose=close||null; return OV.firstChild; }
function unsheet(){ if(OV) OV.classList.remove('on'); onClose=null; }
const isOpen=()=>!!OV&&OV.classList.contains('on');
const $s=q=>OV&&OV.querySelector(q);
const avHtml=(n,name,size)=>window.ArcadeAvatars?window.ArcadeAvatars.html(n||0,name||'?',size||40):'';
function qrSvg(text){ const q=qrcode(0,'M'); q.addData(text,'Alphanumeric'); q.make(); const n=q.getModuleCount();
  let d=''; for(let y=0;y<n;y++) for(let x=0;x<n;x++) if(q.isDark(y,x)) d+=`M${x+2} ${y+2}h1v1h-1z`;
  return `<svg viewBox="0 0 ${n+4} ${n+4}" shape-rendering="crispEdges" aria-label="QR code"><rect width="${n+4}" height="${n+4}" fill="#fff"/><path d="${d}" fill="#000"/></svg>`; }
const mmss=ms=>{ const s=Math.max(0,Math.ceil(ms/1000)); return Math.floor(s/60)+':'+String(s%60).padStart(2,'0'); };
async function copyText(txt){ try{ await navigator.clipboard.writeText(txt); return true; }catch(e){ return false; } }
async function shareText(txt){ if(navigator.share){ try{ await navigator.share({text:txt}); return true; }catch(e){ if(e&&e.name==='AbortError') return true; } } return copyText(txt); }

// showQr: resolves 'next' (the next button) or 'expired'; rejects 'cancel'. o: {title, sub, payload, ttl, next, people:[[av,name],…], wait}
function showQr(o){ return new Promise((res,rej)=>{ const txt=N.textForm(o.payload), until=o.ttl?Date.now()+o.ttl:0; let tm=0, showTxt=false;
  const finish=(fn,v)=>{ clearInterval(tm); fn(v); };
  const draw=()=>{ sheet(`<h2>${esc(o.title)}</h2>${o.sub?`<div class="sub">${esc(o.sub)}</div>`:''}
    ${o.people?`<div class="anet-row">${o.people.map(p=>p?avHtml(p[0],p[1],36):'').join('<span>→</span>')}</div>`:''}
    <div class="anet-qr">${qrSvg(o.payload)}</div>${until?`<div class="anet-cd" data-cd></div>`:''}
    ${showTxt?`<div class="sub" style="margin:10px 0 6px">${esc(T('Send this text by any app if a camera can\'t be used.'))}</div><textarea class="anet-txt" readonly data-txt>${esc(txt)}</textarea>
      <div class="anet-two"><button class="gho" data-copy style="color:var(--i)">${esc(T('Copy'))}</button><button class="gho" data-share style="color:var(--i)">${esc(T('Share'))}</button></div>`:''}
    <div style="text-align:center"><button class="lnk" data-tt>${esc(T(showTxt?'Hide text':'Show as text'))}</button></div>
    <div class="btns">${o.next?`<button class="pri" data-next>${esc(o.next)}</button>`:''}<button class="gho" data-x>${esc(T('Cancel'))}</button></div>`,()=>finish(rej,new Error('cancel')));
    $s('[data-tt]').onclick=()=>{ showTxt=!showTxt; draw(); };
    if($s('[data-copy]')) $s('[data-copy]').onclick=async()=>{ if(await copyText(txt)) $s('[data-copy]').textContent=T('Copied'); else { const a=$s('[data-txt]'); a.focus(); a.select(); } };
    if($s('[data-share]')) $s('[data-share]').onclick=()=>shareText(txt);
    if($s('[data-next]')) $s('[data-next]').onclick=()=>finish(res,'next');
    $s('[data-x]').onclick=()=>{ unsheet(); finish(rej,new Error('cancel')); }; tick(); };
  const tick=()=>{ if(!until) return; const el=$s('[data-cd]'), left=until-Date.now(); if(el) el.textContent=T('Expires in {0}',mmss(left)); if(left<=0) finish(res,'expired'); };
  draw(); if(until) tm=setInterval(tick,500); if(o.hook) o.hook({close:v=>finish(res,v),fail:e=>finish(rej,e)}); }); }

// scan: resolves with check(text)'s result for the first code that passes; rejects 'cancel'.
// o: {title, sub, check(text) → value (throws with a message to show)}
let detector=null;
async function getDetector(){ if(detector) return detector;
  if('BarcodeDetector' in window){ try{ const f=await BarcodeDetector.getSupportedFormats(); if(f.includes('qr_code')){ const d=new BarcodeDetector({formats:['qr_code']}); return detector=async c=>{ const r=await d.detect(c); return r.length?r[0].rawValue:null; }; } }catch(e){} }
  if(!window.jsQR) await new Promise((ok,no)=>{ const s=document.createElement('script'); s.src=new URL('qrscan.js',SCRIPT).href; s.onload=ok; s.onerror=no; document.head.appendChild(s); });
  return detector=async c=>{ const x=c.getContext('2d',{willReadFrequently:true}), im=x.getImageData(0,0,c.width,c.height), r=window.jsQR(im.data,c.width,c.height,{inversionAttempts:'attemptBoth'}); return r?r.data:null; }; }
function scan(o){ return new Promise((res,rej)=>{ let stream=null, timer=0, done=false, paste=false, torch=false, lastErr=0;
  const stop=()=>{ clearInterval(timer); if(stream){ stream.getTracks().forEach(t=>t.stop()); stream=null; } };
  const finish=(fn,v)=>{ if(done) return; done=true; stop(); fn(v); };
  const tryText=async txt=>{ try{ const v=await o.check(String(txt||'')); finish(res,v); return true; }catch(e){ const el=$s('[data-err]'); if(el&&Date.now()-lastErr>900){ lastErr=Date.now(); el.textContent=e&&e.show?e.show:T('That isn\'t an invite for this game.'); } return false; } };
  const camMsg=(msg,btn)=>{ const m=$s('[data-cm]'); if(!m) return; m.hidden=false; m.innerHTML=`<div>${esc(msg)}</div>${btn?`<button data-cam>${esc(btn)}</button>`:''}`; if(btn) m.querySelector('[data-cam]').onclick=startCam; };
  async function startCam(){ NET.seen.cam=1; save();
    if(!navigator.mediaDevices||!navigator.mediaDevices.getUserMedia){ camMsg(T('No camera here. Paste the text instead.')); openPaste(); return; }
    try{ stream=await navigator.mediaDevices.getUserMedia({video:{facingMode:'environment',width:{ideal:1280},height:{ideal:1280}},audio:false}); }
    catch(e){ camMsg(e&&e.name==='NotFoundError'?T('No camera here. Paste the text instead.'):T('The camera is blocked. Paste the text instead, or allow the camera for this site in your browser\'s site settings.')); openPaste(); return; }
    if(done){ stop(); return; } const v=$s('video'); if(!v){ stop(); return; } v.srcObject=stream; $s('[data-cm]').hidden=true; try{ await v.play(); }catch(e){}
    const tr=stream.getVideoTracks()[0], cap=tr&&tr.getCapabilities?tr.getCapabilities():{};
    if(cap&&cap.torch){ const b=$s('[data-tor]'); b.hidden=false; b.onclick=async()=>{ torch=!torch; try{ await tr.applyConstraints({advanced:[{torch}]}); }catch(e){} }; }
    const det=await getDetector().catch(()=>null); if(!det){ openPaste(); return; }
    const cv=document.createElement('canvas'); let busy=false;
    timer=setInterval(async()=>{ if(busy||done||!v.videoWidth) return; busy=true; try{ const s=Math.min(1,640/Math.max(v.videoWidth,v.videoHeight)); cv.width=Math.round(v.videoWidth*s); cv.height=Math.round(v.videoHeight*s);
        cv.getContext('2d',{willReadFrequently:true}).drawImage(v,0,0,cv.width,cv.height); const txt=await det(cv); if(txt) await tryText(txt); }catch(e){} busy=false; },180); }
  const openPaste=()=>{ paste=true; const p=$s('[data-paste]'); if(p) p.hidden=false; };
  sheet(`<h2>${esc(o.title)}</h2>${o.sub?`<div class="sub">${esc(o.sub)}</div>`:''}
    <div class="anet-cam"><video playsinline muted></video><i></i><button class="tor" data-tor hidden>${esc(T('Torch'))}</button><div class="m" data-cm></div></div>
    <div class="anet-err" data-err></div>
    <div style="text-align:center"><button class="lnk" data-pl>${esc(T('Paste text instead'))}</button></div>
    <div data-paste hidden><textarea class="anet-txt" data-pin placeholder="${esc(T('Paste the text they sent'))}" spellcheck="false"></textarea><div class="btns" style="margin-top:8px"><button class="pri" data-use>${esc(T('Use this'))}</button></div></div>
    <div class="btns"><button class="gho" data-x>${esc(T('Cancel'))}</button></div>`,()=>finish(rej,new Error('cancel')));
  $s('[data-pl]').onclick=()=>{ openPaste(); const a=$s('[data-pin]'); if(a) a.focus(); };
  $s('[data-use]').onclick=()=>tryText($s('[data-pin]').value);
  $s('[data-x]').onclick=()=>{ unsheet(); finish(rej,new Error('cancel')); };
  if(NET.seen.cam) startCam(); else camMsg(T('Scanning uses your camera. Nothing is recorded or sent anywhere.'),T('Turn on camera')); }); }

function steps(title,list,at){ sheet(`<h2>${esc(title)}</h2><div class="anet-steps">${list.map((s,i)=>`<div class="${i<at?'ok':i===at?'on':''}"><b>${i<at?'✓':''}</b>${esc(s)}</div>`).join('')}</div>`); }
function ask(o){ return new Promise(res=>{ sheet(`<h2>${esc(o.title)}</h2>${o.sub?`<div class="sub">${esc(o.sub)}</div>`:''}${o.html||''}<div class="btns">${o.buttons.map((b,i)=>`<button class="${i===0?'pri':'gho'}" data-b="${i}">${esc(b[1])}</button>`).join('')}</div>`,()=>res(o.dismiss||null));
  OV.querySelectorAll('[data-b]').forEach(b=>b.onclick=()=>{ unsheet(); res(o.buttons[+b.dataset.b][0]); }); }); }
// before the first Invite or Join: what the browser may ask, and what's needed
async function lnaNote(){ reload(); if(NET.seen.lna) return; await ask({title:T('Same Wi-Fi'),sub:T('Both phones need to be on the same Wi-Fi (or one phone\'s hotspot). Nothing goes to the internet.'),html:`<div class="sub">${esc(T('Your browser will ask to use the camera (for scanning) and may ask to find devices on your network. Allow both so your phones can connect.'))}</div><div class="sub">${esc(T('Scanning uses your camera. Nothing is recorded or sent anywhere.'))}</div>`,buttons:[['ok',T('Continue')]],dismiss:'ok'});
  NET.seen.lna=1; NET.seen.cam=1; save(); }
// Browsers hide a phone's address behind a random ".local" name, which the other phone can only look up if the router
// passes local broadcasts. While the page is using the camera, Chrome and Safari give the real home-network address
// instead, so the link no longer depends on the router. The camera runs only while the connection details are made
// (well under a second) and nothing is captured. Without the camera (refused, or none), it works as before.
async function withCapture(fn){ let s=null;
  if(NET.seen.cam&&navigator.mediaDevices&&navigator.mediaDevices.getUserMedia){ try{ s=await navigator.mediaDevices.getUserMedia({video:{facingMode:'environment'},audio:false}); }catch(e){ s=null; } }
  try{ return await fn(); } finally{ if(s) s.getTracks().forEach(t=>t.stop()); } }

// ---------- the Nearby link ----------
const pcNew=()=>new RTCPeerConnection({iceServers:[]}); // no STUN or TURN: local-network addresses only
function gathered(pc,ms){ return new Promise(res=>{ if(pc.iceGatheringState==='complete') return res(); const t=setTimeout(res,ms||4000);
  pc.addEventListener('icegatheringstatechange',()=>{ if(pc.iceGatheringState==='complete'){ clearTimeout(t); res(); } }); }); }
function opened(dc,ms){ return new Promise((res,rej)=>{ if(dc.readyState==='open') return res(); const t=setTimeout(()=>rej(Object.assign(new Error('nolink'),{nolink:true})),ms);
  dc.addEventListener('open',()=>{ clearTimeout(t); res(); }); dc.addEventListener('close',()=>{ clearTimeout(t); rej(Object.assign(new Error('nolink'),{nolink:true})); }); }); }
const MAX_MSG=65536, MAX_Q=64;
// every message is caught from the moment the channel exists: the other phone's hello can arrive before we ask for it
function wire(dc){ const q=[], w=[]; let h=null; dc._last=Date.now();
  dc.onmessage=e=>{ if(typeof e.data!=='string'||e.data.length>MAX_MSG) return; // no binary, nothing huge
    let m; try{ m=JSON.parse(e.data); }catch(x){ return; } if(!m||typeof m!=='object'||Array.isArray(m)||typeof m.t!=='string') return;
    dc._last=Date.now(); if(h) return h(m);
    const i=w.findIndex(x=>x.t===m.t); if(i>=0) w.splice(i,1)[0].res(m); else if(q.length<MAX_Q) q.push(m); };
  dc._next=(t,ms)=>new Promise((res,rej)=>{ const i=q.findIndex(m=>m.t===t); if(i>=0) return res(q.splice(i,1)[0]);
    const x={t,res}; w.push(x); setTimeout(()=>{ const k=w.indexOf(x); if(k>=0){ w.splice(k,1); rej(new Error('timeout')); } },ms); });
  dc._handle=f=>{ h=f; q.splice(0).forEach(f); }; return dc; }
const fpOf=sdp=>N.parseSdp(sdp).fp;
const fail=(msg,extra)=>Object.assign(new Error(msg),{show:msg},extra||{});

// the signed hello, both ways. x: {pc, dc, role, fpOffer, fpAnswer, nOffer, nAnswer, peerHash, meta, expect}
async function hello(x){ const mine=N.transcript(x.fpOffer,x.fpAnswer,x.nOffer,x.nAnswer,x.role), theirs=N.transcript(x.fpOffer,x.fpAnswer,x.nOffer,x.nAnswer,x.role==='host'?'guest':'host');
  const sig=await N.sign(NET.key.jwk,mine), m=me(), wait=x.dc._next('hello',10000);
  x.dc.send(JSON.stringify({t:'hello',v:1,pub:NET.key.pub,code:m.code,name:m.name,av:m.av,ver:VER,sig:N.b64(sig),meta:x.role==='host'?(x.meta||null):undefined}));
  const h=await wait; let code;
  try{ code=await N.verifyHello(h,theirs); }catch(e){ throw fail(T('Couldn\'t confirm who this is.'),{bad:true}); }
  if(!N.hashMatchesCode(x.peerHash,code)) throw fail(T('Couldn\'t confirm who this is.'),{bad:true}); // the scanned code came from this key
  if(code===NET.code||h.pub===NET.key.pub) throw fail(T('That\'s your own invite.'),{bad:true}); // the same identity on both ends (a restored backup)
  reload(); const f=NET.friends.find(y=>y.code===code);
  if(f&&f.pub&&f.pub!==h.pub) throw fail(T('Couldn\'t confirm who this is.'),{bad:true});
  const name=N.cleanName(h.name), av=N.cleanAv(h.av);
  if(f){ Object.assign(f,{pub:h.pub,verified:true,name:name||f.name,av}); }
  let mismatch=false; if(x.expect){ const e=N.checkCode(x.expect); if(e.ok&&e.code!==code) mismatch=true; }
  save();
  const peer={code,name,av,verified:!!f,friend:!!f,ver:N.cleanName(h.ver,12),hasMe:false,mismatch};
  const meta=x.role==='host'?(x.meta||null):(h.meta&&typeof h.meta==='object'&&!Array.isArray(h.meta)?h.meta:null); // games validate every field
  return {peer,pub:h.pub,meta}; }

// a live connection, as games see it
function makeConn(pc,dc,info,role){ const S=N.seq(), L={msg:[],lost:[],close:[],friend:[]}; let ended=false;
  const emit=(k,v)=>L[k].slice().forEach(f=>{ try{ f(v); }catch(e){ console.error(e); } });
  const end=k=>{ if(ended) return; ended=true; clearInterval(ping); try{ dc.close(); }catch(e){} try{ pc.close(); }catch(e){} conn.state=k; emit(k); };
  const raw=o=>{ if(dc.readyState!=='open') return false; try{ dc.send(JSON.stringify(o)); return true; }catch(e){ return false; } };
  const onMsg=m=>{ if(m.t==='ping'||m.t==='hello') return; if(!S.take(m)) return;
    if(m.t==='game'){ if(m.d&&typeof m.d==='object'&&!Array.isArray(m.d)) emit('msg',m.d); }
    else if(m.t==='fr'){ conn.peer.hasMe=!!m.has; if(m.add) emit('friend',{added:true}); }
    else if(m.t==='bye') end('close'); };
  dc.onclose=()=>end('lost');
  pc.addEventListener('connectionstatechange',()=>{ if(pc.connectionState==='failed'||pc.connectionState==='closed') end('lost'); });
  const ping=setInterval(()=>{ if(Date.now()-dc._last>15000){ end('lost'); return; } raw({t:'ping'}); },5000);
  const conn={peer:info.peer,meta:info.meta,role,state:'open',
    send:o=>raw(S.stamp({t:'game',d:o})),
    on(k,f){ (L[k]||(L[k]=[])).push(f); return conn; },
    off(k,f){ if(L[k]) L[k]=L[k].filter(x=>x!==f); return conn; },
    close(){ raw(S.stamp({t:'bye'})); setTimeout(()=>end('close'),60); },
    // "Add each other": saves them as a Verified friend and tells their phone
    addFriend(){ reload(); let f=NET.friends.find(x=>x.code===conn.peer.code); if(!f){ f={code:conn.peer.code,added:Date.now(),lastPlayed:0,rec:{}}; NET.friends.push(f); }
      Object.assign(f,{name:conn.peer.name,av:conn.peer.av,verified:true,pub:info.pub}); save(); conn.peer.friend=conn.peer.verified=true; raw(S.stamp({t:'fr',has:true,add:1})); return pubFriend(f); },
    _drop(){ try{ dc.close(); }catch(e){} try{ pc.close(); }catch(e){} }, // tests: a link that drops without a goodbye
    _raw(text){ try{ dc.send(text); }catch(e){} } }; // tests: send anything, as a misbehaving phone could
  setTimeout(()=>dc._handle(onMsg),0); // after the game has had a chance to subscribe
  raw(S.stamp({t:'fr',has:info.peer.friend}));
  return conn; }

const STEPS=()=>[T('Scanned'),T('Connecting'),T('Confirming who it is'),T('Ready')];
// host: show an offer → scan their answer → connect → hello
async function host(o){ await ready(); await lnaNote();
  for(;;){ try{ return await hostOnce(o); }
    catch(e){ unsheet(); if(e.message==='cancel') throw e; if(e.again) continue;
      const k=await ask({title:T(e.bad?'Couldn\'t confirm who this is.':'Couldn\'t connect'),sub:e.bad?'':T('Are you both on the same Wi-Fi? Guest, hotel, school and office networks often block this. Try one phone\'s hotspot.'),buttons:[['again',T('Try again')],['code',T('Play by code instead')],['cancel',T('Cancel')]],dismiss:'cancel'});
      if(k==='again') continue; throw new Error(k==='code'?'code':'cancel'); } } }
async function hostOnce(o){ const pc=pcNew(), dc=wire(pc.createDataChannel('arcade',{ordered:true})); let ok=false;
  try{ await withCapture(async()=>{ await pc.setLocalDescription(await pc.createOffer()); await gathered(pc); });
    const nonce=N.rnd(8), payload=N.packConn({kind:'offer',sdp:pc.localDescription.sdp,game:o.game,nonce,codeHash:await N.codeHash(pubBytes())});
    const r=await showQr({title:T('Invite')+' · '+o.title,sub:T('Let them scan this with Join.'),payload,ttl:120000,next:T('Next: scan theirs'),people:[[myAv(),myName()]]});
    if(r==='expired'){ const k=await ask({title:T('This code expired.'),buttons:[['new',T('Make a new one')],['cancel',T('Cancel')]],dismiss:'cancel'}); if(k==='new') throw Object.assign(new Error('again'),{again:true}); throw new Error('cancel'); }
    const ans=await scan({title:T('Scan their code'),sub:T('Scan the code on their screen.'),check:txt=>{ let u; try{ u=N.unpackConn(txt); }catch(e){ throw fail(T('That isn\'t a reply to your invite.')); } if(u.kind!=='answer'||u.game!==o.game) throw fail(T('That isn\'t a reply to your invite.')); if(N.hashMatchesCode(u.codeHash,NET.code)) throw fail(T('That\'s your own invite.')); return u; }});
    steps(T('Connecting'),STEPS(),1);
    await pc.setRemoteDescription({type:'answer',sdp:N.rebuildSdp(ans)});
    await opened(dc,15000); steps(T('Connecting'),STEPS(),2);
    const info=await hello({pc,dc,role:'host',fpOffer:fpOf(pc.localDescription.sdp),fpAnswer:fpOf(pc.remoteDescription.sdp),nOffer:nonce,nAnswer:ans.nonce,peerHash:ans.codeHash,meta:o.meta,expect:o.expect});
    steps(T('Connecting'),STEPS(),4); ok=true; setTimeout(unsheet,500);
    return makeConn(pc,dc,info,'host'); }
  finally{ if(!ok){ try{ pc.close(); }catch(e){} } } }
// guest: scan an offer → show an answer → connect → hello
async function join(o){ await ready(); await lnaNote();
  for(;;){ try{ return await joinOnce(o); }
    catch(e){ unsheet(); if(e.message==='cancel') throw e; if(e.again) continue;
      const k=await ask({title:T(e.bad?'Couldn\'t confirm who this is.':'Couldn\'t connect'),sub:e.bad?'':T('Are you both on the same Wi-Fi? Guest, hotel, school and office networks often block this. Try one phone\'s hotspot.'),buttons:[['again',T('Try again')],['code',T('Play by code instead')],['cancel',T('Cancel')]],dismiss:'cancel'});
      if(k==='again') continue; throw new Error(k==='code'?'code':'cancel'); } } }
async function joinOnce(o){ const off=await scan({title:T('Join')+' · '+o.title,sub:T('Scan the invite on their screen.'),check:txt=>{ let u; try{ u=N.unpackConn(txt); }catch(e){ throw fail(T('That isn\'t an invite for this game.')); } if(u.kind!=='offer'||u.game!==o.game) throw fail(T('That isn\'t an invite for this game.')); if(N.hashMatchesCode(u.codeHash,NET.code)) throw fail(T('That\'s your own invite.')); return u; }});
  const pc=pcNew(); let ok=false;
  try{ const dcP=new Promise(res=>{ pc.ondatachannel=e=>res(wire(e.channel)); });
    await withCapture(async()=>{ await pc.setRemoteDescription({type:'offer',sdp:N.rebuildSdp(off)}); await pc.setLocalDescription(await pc.createAnswer()); await gathered(pc); });
    const nonce=N.rnd(8), payload=N.packConn({kind:'answer',sdp:pc.localDescription.sdp,game:o.game,nonce,codeHash:await N.codeHash(pubBytes())});
    let ctl=null; const qr=showQr({title:T('Now let them scan yours'),sub:T('Keep this open until you\'re connected.'),payload,ttl:120000,people:[[myAv(),myName()]],hook:c=>{ ctl=c; }});
    // the QR sheet ends the wait if it's cancelled or expires; once linked it just closes
    const qrEnd=qr.then(r=>{ if(r==='linked') return new Promise(()=>{}); throw Object.assign(new Error('nolink'),{nolink:true}); }); qrEnd.catch(()=>{});
    const dc=await Promise.race([dcP,qrEnd]);
    await Promise.race([opened(dc,15000),qrEnd]);
    ctl&&ctl.close('linked'); steps(T('Connecting'),STEPS(),2);
    const info=await hello({pc,dc,role:'guest',fpOffer:fpOf(pc.remoteDescription.sdp),fpAnswer:fpOf(pc.localDescription.sdp),nOffer:off.nonce,nAnswer:nonce,peerHash:off.codeHash,expect:o.expect});
    steps(T('Connecting'),STEPS(),4); ok=true; setTimeout(unsheet,500);
    return makeConn(pc,dc,info,'guest'); }
  finally{ if(!ok){ try{ pc.close(); }catch(e){} } } }

// the lost sheet games show: resolves 'reconnect' | 'code' | 'later'
const lost=o=>ask({title:T('Connection lost'),sub:T('The link to {0} dropped. Your game is saved on both phones.',o.name||'?'),buttons:[['reconnect',T('Reconnect')],...(o.code===false?[]:[['code',T('Continue by code')]]),['later',T('Later')]],dismiss:'later'});

window.ArcadeNet={ver:VER,ready,me,friends,friend,addFriend,addFromQr,removeFriend,record,myQr,host,join,settings:sets,
  ui:{showQr,scan,ask,lost,close:unsheet,isOpen,qrSvg,T},
  checkCode:N.checkCode,typeCode:N.typeCode,textForm:N.textForm};
})();
