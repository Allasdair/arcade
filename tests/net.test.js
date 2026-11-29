// node tests/net.test.js — the pure parts of Online Features (web/net_core.js)
const fs=require('fs'), path=require('path'), N=require('../web/net_core.js');
let pass=0, fail=0; const ok=(c,m)=>{ if(c) pass++; else { fail++; console.log('✗ '+m); } };
const FIX=path.join(__dirname,'fixtures','sdp');

(async()=>{
  // ---------- friend codes ----------
  const a=await N.newIdentity(), b=await N.newIdentity();
  ok(/^[0-9A-Z]{4}-[0-9A-Z]{4}-[0-9A-Z]{3}[0-9A-Z*~$=]$/.test(a.code),'code format '+a.code);
  ok(a.code!==b.code,'two keys give two codes');
  ok(await N.codeFromPub(N.unb64(a.pub))===a.code,'the same key always gives the same code');
  ok(N.checkCode(a.code).ok,'a code passes its own check');
  // every single-character typo and every swap of neighbouring characters is caught, over 300 random codes
  let typo=0, typoMiss=0, swap=0, swapMiss=0;
  for(let n=0;n<300;n++){ const v=BigInt.asUintN(55,BigInt(Math.floor(Math.random()*2**30))<<25n|BigInt(Math.floor(Math.random()*2**25))), c=N.codeFromBits(v);
    for(let i=0;i<12;i++) for(const ch of (i<11?N.B32:N.CHK)){ if(ch===c[i]) continue; typo++; if(N.checkCode(c.slice(0,i)+ch+c.slice(i+1)).ok) typoMiss++; }
    for(let i=0;i<11;i++){ if(c[i]===c[i+1]) continue; swap++; const s=c.slice(0,i)+c[i+1]+c[i]+c.slice(i+2); if(N.checkCode(s).ok) swapMiss++; } }
  ok(typoMiss===0,`single-character typos caught (${typo-typoMiss}/${typo})`);
  ok(swapMiss===0,`neighbour swaps caught (${swap-swapMiss}/${swap})`);
  // typing: case, spaces, missing dashes, O/0, I/1, L/1
  const raw=a.code.replace(/-/g,'');
  ok(N.checkCode(raw.toLowerCase()).code===a.code,'lowercase');
  ok(N.checkCode(raw.slice(0,4)+'  '+raw.slice(4,8)+' '+raw.slice(8)).code===a.code,'spaces');
  ok(N.checkCode(raw).code===a.code,'no dashes');
  const mixed=raw.replace(/0/g,'O').replace(/1/g,'l'); ok(N.checkCode(mixed).code===a.code,'O for 0, l for 1');
  ok(N.checkCode('1111-1111-111').why==='short','too short refused');
  ok(N.typeCode('abcd efgh')==='ABCD-EFGH','formats as you type');

  // ---------- base45 ----------
  for(let n=0;n<200;n++){ const x=N.rnd(1+Math.floor(Math.random()*90)); ok(N.eq(N.b45dec(N.b45enc(x)),x),'base45 round trip'); }
  ok(N.b45enc(new TextEncoder().encode('AB'))==='BB8','base45 RFC 9285 example');

  // ---------- friend QR ----------
  const pubA=N.unb64(a.pub), fq=N.packFriend({pub:pubA,name:'Alasdair 🎮',av:13});
  ok(/^ARF1\.[0-9A-Z $%*+\-./:]+$/.test(fq),'friend QR is QR alphanumeric');
  const fr=await N.unpackFriend('Add me: '+fq+' thanks');
  ok((await N.unpackFriend('Add me: '+N.textForm(fq)+' OK')).code===a.code,'friend code read back from its text form');
  ok(fr.name==='Alasdair 🎮'&&fr.av===13&&fr.code===a.code&&N.eq(fr.pub,pubA),'friend QR round trip (emoji name, avatar, code from the key)');
  const long=N.packFriend({pub:pubA,name:'Ü'.repeat(30),av:1}); ok((await N.unpackFriend(long)).name==='Ü'.repeat(12),'names cut to 24 bytes on a character boundary');
  const bad=N.b45dec(fq.slice(5)); bad[1]=7; let refused=false; try{ await N.unpackFriend('ARF1.'+N.b45enc(bad)); }catch(e){ refused=true; } ok(refused,'a QR with a damaged key is refused');
  // the code always comes from the key: swapping in another key changes the code, so a QR can't claim someone's code
  const sw=N.b45dec(fq.slice(5)); sw.set(N.unb64(b.pub),1); ok((await N.unpackFriend('ARF1.'+N.b45enc(sw))).code===b.code,'a QR\'s code is the key\'s, never claimed');

  // ---------- SDP compress and rebuild ----------
  const files=fs.readdirSync(FIX).filter(f=>f.endsWith('.sdp'));
  for(const f of files){ const sdp=fs.readFileSync(path.join(FIX,f),'utf8'), s=N.parseSdp(sdp);
    const pk=N.packConn({kind:f.includes('answer')?'answer':'offer',sdp,game:'chess',nonce:N.rnd(8),codeHash:N.rnd(7)});
    const bytes=N.b45dec(pk.slice(5)).length; ok(bytes<200,`${f}: payload ${bytes} bytes (< 200)`);
    ok(/^ARN1\.[0-9A-Z $%*+\-./:]+$/.test(pk),`${f}: QR alphanumeric`);
    const u=N.unpackConn(pk), re=N.rebuildSdp(u), s2=N.parseSdp(re);
    const viaText=N.unpackConn('Join me: '+N.textForm(pk)+' SEE YOU SOON'), viaRaw=N.unpackConn(pk+' OK THEN');
    ok(N.eq(viaText.nonce,u.nonce)&&N.eq(viaRaw.fp,u.fp),`${f}: read back from a pasted message (text form and raw)`);
    ok(u.game==='chess'&&u.kind===(f.includes('answer')?'answer':'offer'),`${f}: game and kind`);
    ok(s2.ufrag===s.ufrag&&s2.pwd===s.pwd&&N.eq(s2.fp,s.fp)&&s2.setup===s.setup,`${f}: ICE credentials, fingerprint and role survive`);
    ok(s2.cands.length===s.cands.length&&s2.cands.every((c,i)=>c.t===s.cands[i].t&&N.eq(c.a,s.cands[i].a)&&c.port===s.cands[i].port),`${f}: candidates survive (${s.cands.length})`);
    ok(s.cands.length>=1&&s.cands.length<=3,`${f}: 1–3 UDP host candidates kept`); }
  ok(N.parseSdp(fs.readFileSync(path.join(FIX,'firefox-shaped-offer.sdp'),'utf8')).cands.some(c=>c.t===3),'IPv6 candidates kept, TCP dropped');

  // ---------- hello signatures ----------
  const fpO=N.rnd(32), fpA=N.rnd(32), nO=N.rnd(8), nA=N.rnd(8);
  const tHost=N.transcript(fpO,fpA,nO,nA,'host'), sig=await N.sign(a.jwk,tHost);
  const hello={pub:a.pub,sig:N.b64(sig),code:a.code};
  ok(await N.verifyHello(hello,tHost)===a.code,'a hello verifies');
  const fails=async(h,t)=>{ try{ await N.verifyHello(h,t); return false; }catch(e){ return true; } };
  ok(await fails({pub:b.pub,sig:hello.sig,code:b.code},tHost),'a wrong key is refused');
  ok(await fails(hello,N.transcript(fpO,fpA,N.rnd(8),nA,'host')),'a replayed hello (another connection) is refused');
  ok(await fails(hello,N.transcript(fpO,fpA,nO,nA,'guest')),'a hello reflected back as the other role is refused');
  ok(await fails(hello,N.transcript(N.rnd(32),fpA,nO,nA,'host')),'a relayed hello (other DTLS fingerprint) is refused');
  ok(await fails({pub:a.pub,sig:hello.sig,code:b.code},tHost),'a key that doesn\'t match the claimed code is refused');
  const h7=await N.codeHash(pubA); ok(N.hashMatchesCode(h7,a.code)&&!N.hashMatchesCode(h7,b.code),'the payload\'s code hash matches only its own code');

  // ---------- sequencing ----------
  const tx=N.seq(), rx=N.seq(); const m1=tx.stamp({t:'game'}), m2=tx.stamp({t:'game'});
  ok(rx.take(m1)&&rx.take(m2)&&!rx.take(m2)&&!rx.take(m1),'duplicates are dropped');
  ok(!rx.take({t:'game'})&&!rx.take({t:'game',s:'9'})&&!rx.take({t:'game',s:2.5}),'a message without a whole-number sequence is dropped');

  // ---------- candidates: the best addresses first ----------
  const mk=(lines)=>['v=0','a=fingerprint:sha-256 '+Array(32).fill('AB').join(':'),'a=ice-ufrag:abcd','a=ice-pwd:0123456789012345678901','a=setup:actpass',...lines].join('\r\n');
  const pc=N.parseSdp(mk(['a=candidate:1 1 udp 1 fe80::1 5000 typ host','a=candidate:2 1 udp 1 2a9d6e8c-b3f4-4051-ac7d-4e8f9a0b1c23.local 5001 typ host','a=candidate:3 1 udp 1 100.72.1.9 5002 typ host',
    'a=candidate:4 1 udp 1 127.0.0.1 5003 typ host','a=candidate:5 1 udp 1 169.254.3.3 5004 typ host','a=candidate:6 1 udp 1 192.168.1.23 5005 typ host','a=candidate:7 1 udp 1 2001:db8::7 5006 typ host','a=candidate:8 1 udp 1 10.0.0.5 5007 typ host']));
  ok(pc.cands.map(c=>c.port).join()==='5005,5007,5002','home addresses first, then other IPv4; loopback and link-local dropped',pc.cands.map(c=>c.port).join());
  ok(N.parseSdp(mk(['a=candidate:1 1 udp 1 2a9d6e8c-b3f4-4051-ac7d-4e8f9a0b1c23.local 5001 typ host','a=candidate:2 1 udp 1 fd00::5 5002 typ host'])).cands.map(c=>c.t).join()==='2,3','a .local name before IPv6');
  ok(N.parseSdp(mk(['a=candidate:1 1 udp 1 192.168.1.2 0 typ host','a=candidate:2 1 udp 1 192.168.1.2 70000 typ host'])).cands.length===0,'impossible ports are dropped');

  // ---------- names and avatars from another phone ----------
  ok(N.cleanName('<img src=x onerror=alert(1)>Kai')==='img src=x onerror=alert(1)Kai'.slice(0,16),'HTML special characters are removed');
  ok(N.cleanName('Ka\u202Eiamoz')==='Kaiamoz'&&N.cleanName('A\u0000B\u200dC')==='ABC','control, zero-width and direction-override characters are removed');
  ok(N.cleanName('x'.repeat(40)).length===16&&N.cleanName('   ')==='','names are trimmed and capped');
  ok(N.cleanAv(13)===13&&N.cleanAv(-1)===0&&N.cleanAv(999)===0&&N.cleanAv('5')===0&&N.cleanAv(1.5)===0,'avatar numbers must be 0–255');
  const evil=N.packFriend({pub:pubA,name:'<b>"x\u202E',av:3}); ok((await N.unpackFriend(evil)).name==='bx','a friend QR\'s name is cleaned');

  // ---------- storage ----------
  const d=N.loadNet(null); ok(d.v===1&&d.friends.length===0&&!d.key,'no arcade.net.v1 yet: empty, no key');
  ok(N.loadNet('{broken').friends.length===0,'a damaged value starts fresh');
  const st=N.loadNet(JSON.stringify({v:1,key:{jwk:a.jwk,pub:a.pub},code:a.code,friends:[{code:b.code,name:'Kai',verified:true}]}));
  ok(st.friends[0].rec&&st.friends[0].av===0,'old friend entries gain defaults');
  N.addRecord(st.friends[0],'chess','w'); N.addRecord(st.friends[0],'chess','d'); ok(st.friends[0].rec.chess.join()==='1,1,0'&&st.friends[0].lastPlayed>0,'records W–D–L per game');
  const round=N.loadNet(JSON.stringify(st)); ok(round.code===a.code&&round.key.pub===a.pub&&round.friends[0].rec.chess[0]===1,'identity and friends survive a backup round trip');

  console.log(`${pass} passed, ${fail} failed`); process.exit(fail?1:0);
})().catch(e=>{ console.error(e); process.exit(1); });
