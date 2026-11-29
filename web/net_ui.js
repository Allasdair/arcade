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
