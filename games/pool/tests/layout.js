// node tests/layout.js  (after python3 build.py): every screen in every size, every way of playing, whole games, the Arcade contract, speed
// PART=screens|sizes|touch|mouse|flow|two|arcade runs one part, so they can run side by side. LANGS=de limits the screens part.
const {chromium}=require('playwright'),http=require('http'),fs=require('fs'),path=require('path');
const {Physics:P,rnd,reseed}=require('./lib.js');
let ok=0,bad=0;const t=(n,c,x='')=>{c?ok++:bad++;console.log((c?'  ok  ':'FAIL  ')+n+(x!==''?'  ['+x+']':''))};
const shots=()=>{reseed(3);const o=[];for(let i=0;i<1000;i++){const b=[];while(b.length<9){const x=.03+rnd()*.93,y=.03+rnd()*1.92;if(b.every(q=>(q.x-x)**2+(q.y-y)**2>.0034))b.push({n:b.length,x,y})}o.push([b,{a:rnd()*36000|0,p:rnd()*1001|0,x:(rnd()*201|0)-100,y:(rnd()*201|0)-100}])}return o};
(async()=>{
const DIST=path.join(__dirname,'../dist'),srv=http.createServer((q,r)=>{const f=path.join(DIST,decodeURIComponent(q.url.split(/[?#]/)[0]));fs.readFile(f,(e,d)=>{if(e){r.writeHead(404);return r.end()}r.setHeader('content-type','text/html; charset=utf-8');r.end(d)})}).listen(0);const BASE='http://localhost:'+srv.address().port+'/';
const br=await chromium.launch();
const open=async(o,run,{lang='en',save={},file='standalone.html',arcade}={})=>{const c=await br.newContext(o);
  await c.addInitScript(([l,s,a])=>{window.__i18nMiss=new Set();if(!localStorage.getItem('pool.v1')&&!localStorage.getItem('stop'))localStorage.setItem('pool.v1',JSON.stringify({v:1,xp:0,lang:l,seenVer:'0.1.0',music:false,...s}));if(a&&!localStorage.getItem('arcade.v1'))localStorage.setItem('arcade.v1',JSON.stringify(a))},[lang,save,arcade]);
  const p=await c.newPage(),errs=[],reqs=[];p.on('pageerror',e=>errs.push(e.message));p.on('console',m=>m.type()==='error'&&!/favicon|fonts\.css|404/.test(m.text()+m.location().url)&&errs.push(m.text()));p.on('request',r=>{if(!r.url().startsWith(BASE)&&!/^(data|blob):/.test(r.url()))reqs.push(r.url())});
  await p.goto(BASE+file);await p.waitForTimeout(200);
  await p.evaluate(()=>{window.__pool={get s(){return{balls,shot,play,strike,V,dpr,perf,guide,tb,moveMode,locked}},setUp:id=>startTable(id),power,shoot,setSpin,set aim(a){shot.a=a;dirty();lensOn()},toS:(x,y)=>toS(V,x,y).map(v=>v/dpr)}});
  try{await run(p,c)}catch(e){t('crashed: '+e.message.split('\n').slice(0,2).join(' '),false)}
  t('no errors on the page, nothing fetched from outside',!errs.length&&!reqs.length,[...errs,...reqs].slice(0,3).join(' | '));await c.close()};
const S=(p,f,a)=>p.evaluate(f,a),rest=p=>p.waitForFunction(()=>!play&&!strike,null,{timeout:60000});
const phone=(w,h)=>({viewport:{width:w,height:h},deviceScaleFactor:2.6,isMobile:true,hasTouch:true});
const part=n=>!process.env.PART||process.env.PART===n;

// ---------- every screen, sheet and game state: nothing cut off, nothing sideways, nothing untranslated ----------
const SCREENS=[['home',()=>goHome()],['setup',()=>openSetup()],['setup, all options',()=>{closeSheet();moreOpts=true;S.setup.game='9';openSetup()}],['2-player setup',()=>{closeSheet();openTwo()}],...[0,1,2].map(i=>['campaign '+i,`()=>{closeSheet();S.campTab=${i};renderCamp();show('camp')}`]),
 ...[0,3,4,6,13,38,39].map(i=>['level '+i,`()=>{closeSheet();openLevel(LEVELS[${i}])}`]),['daily',()=>{closeSheet();openDaily()}],['daily done',()=>{closeSheet();const d=todayStr();S.dhist[d]={won:true,stars:2,shots:12,assisted:true};Object.assign(dailyFor(S,d),{scored:true,cleared:true,stars:2,shots:12,assisted:true});openDaily()}],
 ...['levels','ach','rec'].map(k=>['progress '+k,`()=>{closeSheet();openProgress('${k}')}`]),['records full',()=>{for(let i=0;i<6;i++){S.rec.vs['8-'+i]={p:120,w:80,cur:3,best:12};S.rec.vs['9-'+i]={p:12,w:8,cur:3,best:5}}S.tot={pots:12345,racks:456,two:3,shots:23456};renderProgress()}],
 ...[0,1,2,3].map(i=>['style '+i,`()=>{styleTab=STABS[${i}][0];openStyle()}`]),['settings',()=>openSettings()],['language',()=>openLang()],['backup',async()=>{closeSheet();await openBackup()}],['how to play',()=>{closeSheet();openHowto()}],['what is new',()=>{closeSheet();openNews()}],
 ['match',()=>{closeSheet();S.rec.vs={};S.setup={...S.setup,game:'8',racks:3,opp:5};startClassic()}],['match, groups',()=>{G.m.groups=['stripe','solid'];G.m.phase='play';G.m.hand='any';beginTurn()}],['match, on the 8',()=>{for(const b of balls)if(b.n>8)b.out=true;G.m.hand='';beginTurn()}],['match, foul',()=>{say(T(FOULT.norail)+'. '+handText(),true);status()}],['pause',()=>openPause()],
 ['choice: break',()=>{resume();G.m.choice={kind:'break',by:0};beginTurn()}],['choice: push',()=>{sheetClose=null;closeSheet();G.m.choice={kind:'push',by:0};beginTurn()}],['choice: stale',()=>{sheetClose=null;closeSheet();G.m.choice={kind:'stale',by:0};beginTurn()}],['rack won',async()=>{sheetClose=null;closeSheet();G.m.choice=null;G.m.rack={winner:0,why:'eight'};G.m.score=[1,0];G.rackXP={xp:32};rackSheet();await new Promise(r=>setTimeout(r,800))}],
 ['match won',()=>{sheetClose=null;closeSheet();G.over=true;G.m.score=[2,1];G.m.rack={winner:0,why:'eightpocket'};showResults({won:true,stars:[1,1,0],fresh:[],ach:['two1','opp5'],xp:{xp:32,before:4,after:5,rewards:rewardsAt(5),hints:1}})}],
 ['9-ball push out',()=>{sheetClose=null;closeSheet();S.setup={...S.setup,game:'9',push:'on',clock:'30'};startClassic();G.m.phase='play';G.m.hand='';G.m.push=true;beginTurn()}],['9-ball their turn',()=>{G.m.turn=1;G.m.fouls=[2,0];G.m.push=false;beginTurn();G.ai=null;status()}],
 ['2-player',()=>{S.two={n1:'Wolfeschlegel',n2:'Maximiliane W',game:'8',racks:5};startTwo();G.m.groups=['solid','stripe'];G.m.phase='play';G.m.hand='';beginTurn()}],['2-player won',()=>{G.over=true;G.m.winner=1;G.m.score=[2,3];G.m.rack={winner:1,why:'eightfoul'};showResults({won:false,fresh:[],ach:[]})}],
 ['set shot',()=>{sheetClose=null;closeSheet();startLevel(LEVELS[33])}],['set shot hint',()=>doHint()],['set shot missed',()=>{say(T('It didn’t drop')+'. '+T('Try it again.'),true);status()}],['level pause',()=>openPause()],['strict table',()=>{resume();startLevel(LEVELS[43])}],['level lost',()=>{G.over=true;G.failed=true;showResults({won:false,stars:[0,0,0],fresh:[],ach:[]})}],
 ['level won',()=>{sheetClose=null;closeSheet();G.failed=false;startLevel(LEVELS[2]);G.over=true;showResults({won:true,stars:[1,1,1],fresh:[0,1],ach:[],xp:{xp:87,before:1,after:3,rewards:[...rewardsAt(2),...rewardsAt(3)],hints:2},camp:{finished:true}})}],
 ['daily game',()=>{sheetClose=null;closeSheet();startDaily('2026-12-27','daily')}],['daily pause',()=>openPause()],['daily won',()=>{resume();G.over=true;showResults({won:true,stars:[1,1,1],fresh:[],ach:['dperf'],xp:{xp:40,before:1,after:1,rewards:[],hints:0}})}],['daily practice won',()=>{sheetClose=null;closeSheet();startDaily('2026-12-23','dprac');G.over=true;showResults({won:true,stars:[1,0,1],fresh:[],ach:[]})}],
 ['practice table',()=>{sheetClose=null;closeSheet();S.layouts=[{id:1,size:'bar',b:[{n:0,x:.5,y:1.5},{n:1,x:.3,y:.5}]}];startTable('rack')}],['table sheet',()=>openTableSheet()],['one hand',()=>{closeSheet();S.prefs.onehand=true;applyLook();buildActs();layoutTable()}],['settings from a game',()=>{S.prefs.onehand=false;openSettingsFromGame()}],['home with a run',()=>{backFromSettings();leaveGame();startLevel(LEVELS[0]);leaveGame()}]];
const fits=p=>S(p,()=>{const bad=[],chk=el=>{if(el&&el.scrollWidth>el.clientWidth+1)bad.push('sideways '+(el.id||el.className||el.tagName)+' '+el.scrollWidth+'>'+el.clientWidth)};
  chk(document.documentElement);$$('.screen.on .scroll').forEach(chk);if(sheetOn)chk($('#sheet'));if(coverOn())chk($('#cover'));
  $$('.screen.on .card,.screen.on .tcard,#sheet .srow,#sheet .goal,#sheet button,#sheet .kv div,.screen.on .kv div,.screen.on .tabs button,.screen.on .topseg button,#cover.on button,#game.on .b,#game.on #spintx,.screen.on .week div,.tk .t,.tk .c').forEach(e=>{if(e.offsetParent&&(e.scrollWidth>e.clientWidth+1||e.classList.contains('b')&&e.scrollHeight>e.clientHeight+1))bad.push('cut '+(e.textContent.trim()||e.id).slice(0,30))});
  if(cur==='game'&&!sheetOn&&!coverOn()){const s=$('#stat');if(s.scrollWidth>s.clientWidth+1)bad.push('status cut: '+s.textContent+' '+s.scrollWidth+'>'+s.clientWidth);const q=$('.tk .q');if(q&&q.scrollHeight>q.clientHeight+2)bad.push('task cut: '+q.textContent)}
  return [...new Set(bad)]});
if(part('screens'))await Promise.all((process.env.LANGS||'en,de,es,fr,pt').split(',').map(async lang=>{for(const [w,h] of lang==='en'||lang==='de'?[[320,560],[360,640],[740,340],[1280,760]]:[[320,560],[360,740]])await open(w>1000?{viewport:{width:w,height:h}}:{...phone(w,h),deviceScaleFactor:1},async p=>{
  let n=0,fail=[];for(const [name,fn] of SCREENS){try{await p.evaluate(`(${fn.toString()})()`)}catch(e){fail.push(name+': '+e.message.split('\n')[0]);continue}await p.waitForTimeout(60);const f=await fits(p);n++;if(f.length)fail.push(name+': '+f.join(', '))}
  t(`${w}x${h} ${lang}: ${n} screens fit`,!fail.length,fail.join('\n        '));
  if(lang!=='en'){const miss=await S(p,()=>{const out=[],chk=s=>{if(s&&tr(s)==null)out.push(s)};LEVELS.forEach(l=>chk(l.tip));ACH.forEach(a=>{chk(a.desc);chk(a.reward)});for(let l=2;l<=10;l++)rewardsAt(l).forEach(chk);starUnlocks().forEach(u=>chk(u.text));Object.values(COS_DESC).forEach(chk);Object.values(FOULT).forEach(chk);Object.values(RACKT).forEach(chk);SETUPS.forEach(s=>{chk(s[1]);chk(s[2])});for(const L of LEVELS)if(L.kind==='set')for(const s of L.stages){G={kind:'set'};balls=Tasks.toBalls(s.l);const g=goalText(s.goal);G=null;if(!known(g))out.push(g)}return[...new Set([...window.__i18nMiss,...out])]});t(`${lang}: nothing left in English`,!miss.length,miss.slice(0,25).join(' | '))}
},{lang})}));

// ---------- the controls never overlap or leave the screen ----------
if(part('sizes'))await Promise.all([[320,560],[360,560],[360,640],[360,780],[412,780],[740,340],[820,1180],[1280,760]].map(([w,h])=>open(w>1000?{viewport:{width:w,height:h}}:phone(w,h),async p=>{
  for(const lefty of [false,true])for(const one of [false,true])for(const mode of ['match','set','table']){
   const r=await S(p,async([lefty,one,mode])=>{S.lefty=lefty;S.prefs.onehand=one;applyLook();if(mode==='match'){S.setup.game='9';S.setup.push='on';startClassic();G.m.push=true;beginTurn()}else if(mode==='set')startLevel(LEVELS[33]);else startTable('rack');await new Promise(r=>setTimeout(r,120));
     const B=e=>e.getBoundingClientRect(),els=['#spin','#aL','#wheel','#aR','#bPause','#stat',...(one?['#bShoot']:['#pow'])].map(q=>[q,$(q)]).concat($$('#acts .b').map(b=>['#'+b.id,b])),a=__pool.toS(-.05,-.05),b=__pool.toS(tb.W+.05,tb.L+.05),st=B($('#stage'));
     const T={left:Math.min(a[0],b[0])+st.left,right:Math.max(a[0],b[0])+st.left,top:Math.min(a[1],b[1])+st.top,bottom:Math.max(a[1],b[1])+st.top};const seen=new Set(),R=els.filter(e=>!seen.has(e[0])&&seen.add(e[0])).map(([n,e])=>[n,B(e)]);
     const out=R.filter(([i,r])=>r.left<-.5||r.top<-.5||r.right>innerWidth+.5||r.bottom>innerHeight+.5||(/^#(b|a[LR])/.test(i)&&(r.height<34||r.width<34))).map(x=>x[0]),hit=[],over=(a,b)=>a.left<b.right-1&&b.left<a.right-1&&a.top<b.bottom-1&&b.top<a.bottom-1;
     for(let i=0;i<R.length;i++){if(over(R[i][1],T))hit.push(R[i][0]+'/table');for(let j=i+1;j<R.length;j++)if(over(R[i][1],R[j][1]))hit.push(R[i][0]+'/'+R[j][0])}return{out,hit,ball:2*Physics.R*V.k/dpr}},[lefty,one,mode]);
   t(`${w}x${h} ${mode}${lefty?' left-handed':''}${one?' one-hand':''}`,!r.out.length&&!r.hit.length,[...r.out,...r.hit].join(' ')||'ball '+r.ball.toFixed(1)+' px')}
})));

if(part('touch'))await open(phone(412,780),async(p,c)=>{
  const cdp=await c.newCDPSession(p),T=(type,x,y)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:type==='touchEnd'?[]:[{x,y}]});
  const drag=async(x,y,X,Y,n=12,hold=0)=>{await T('touchStart',x,y);for(let i=1;i<=n;i++){await T('touchMove',x+(X-x)*i/n,y+(Y-y)*i/n);await p.waitForTimeout(12)}if(hold)await hold();await T('touchEnd')};
  const mid=async s=>{const b=await p.locator(s).boundingBox();return[b.x+b.width/2,b.y+b.height/2,b]};
  await S(p,()=>startTable('rack'));await p.waitForTimeout(200);
  const aim=()=>S(p,()=>__pool.s.shot.a),st=(await mid('#stage'))[2];
  let a0=await aim();await drag(120,300,190,300);let a1=await aim();t('touch: dragging right above the cue ball turns the aim right',a1>a0+200,(a1-a0)/100+' deg');
  a0=await aim();await T('touchStart',100,500);await T('touchEnd');t('touch: tapping empty cloth leaves the aim alone',await aim()===a0);
  await S(p,()=>__pool.setUp('cut'));await S(p,()=>__pool.aim=28000);const q=await p.evaluate(()=>{const b=__pool.s.balls[1];return __pool.toS(b.x,b.y)});await T('touchStart',q[0]+st.x,q[1]+st.y);await T('touchEnd');
  t('touch: tapping a ball points the cue at it',await p.evaluate(()=>{const s=__pool.s,b=s.balls;return Math.abs(((Math.atan2(b[1].y-b[0].y,b[1].x-b[0].x)*18000/Math.PI+36000)%36000)-s.shot.a)<1}));
  a0=await aim();const w=await mid('#wheel');await drag(w[0],w[1],w[0]+50,w[1]);t('wheel: 50 px is a half degree',Math.abs(await aim()-a0-50)<=5,await aim()-a0);
  a0=await aim();await p.tap('#aR');t('arrow: one tap is 0.05 degrees',await aim()-a0===5);
  const sp=await mid('#spin');await drag(sp[0],sp[1],sp[0]+14,sp[1]-20);const s1=await S(p,()=>[__pool.s.shot.x,__pool.s.shot.y]);t('spin pad: up and right is follow and right',s1[0]>20&&s1[1]>40,s1+'');
  const pw=(await mid('#pow'))[2],px=pw.x+pw.width/2;await drag(px,pw.y+20,px,pw.y+22);t('slider: a tiny pull cancels',await S(p,()=>!__pool.s.strike&&!__pool.s.play&&__pool.s.shot.p===0));
  await T('touchStart',px,pw.y+20);await T('touchMove',px,pw.y+200);await T('touchMove',px,pw.y+20);await T('touchEnd');t('slider: sliding back to the top cancels',await S(p,()=>!__pool.s.strike&&!__pool.s.play));
  const before=await S(p,()=>JSON.stringify(__pool.s.balls.map(b=>[b.n,b.x,b.y])));let pull;await drag(px,pw.y+20,px,pw.y+200,12,async()=>{pull=await S(p,()=>__pool.s.shot.p)});
  t('slider: pull and let go shoots',pull>300&&await S(p,()=>!!(__pool.s.strike||__pool.s.play)),pull/10+'%');await p.waitForTimeout(400);await T('touchStart',200,400);await T('touchEnd');t('tapping hurries rolling balls',await S(p,()=>!__pool.s.play||__pool.s.play.rate===4));await rest(p);
  await p.tap('#bUndo');t('retake puts every ball back',await S(p,()=>JSON.stringify(__pool.s.balls.map(b=>[b.n,b.x,b.y])))===before);
  await p.tap('#bMove');const b0=await p.evaluate(()=>__pool.toS(__pool.s.balls[1].x,__pool.s.balls[1].y));await drag(b0[0]+st.x+8,b0[1]+st.y+8,b0[0]+st.x+88,b0[1]+st.y+68);
  const b1=await p.evaluate(()=>__pool.toS(__pool.s.balls[1].x,__pool.s.balls[1].y));t('move balls: the ball follows the finger',Math.abs(b1[0]-b0[0]-80)<2&&Math.abs(b1[1]-b0[1]-60)<2);
  const c0=await p.evaluate(()=>__pool.toS(__pool.s.balls[0].x,__pool.s.balls[0].y));await drag(b1[0]+st.x,b1[1]+st.y,c0[0]+st.x,c0[1]+st.y);t('move balls: never on top of another',await S(p,()=>{const b=__pool.s.balls;return Math.hypot(b[0].x-b[1].x,b[0].y-b[1].y)>=.05715-1e-9}));await p.tap('#bMove');
  t('the page never scrolled or zoomed',await S(p,()=>scrollX===0&&scrollY===0&&visualViewport.scale===1));
  // what the guide promises is what happens
  const g=await p.evaluate(async()=>{let worst=0;for(const id of ['cut','straight','rail','bank'])for(const pw of [250,600]){__pool.setUp(id);__pool.setSpin(20,-30);__pool.power(pw);await new Promise(r=>setTimeout(r,60));const s=__pool.s,gh=s.guide.ghost,tb=s.tb;let at=null;Physics.simulate(tb,s.balls,s.shot,{after:0,check:b=>at=at||(Math.hypot(b[0].x-b[1].x,b[0].y-b[1].y)<.0572?[b[0].x,b[0].y]:null)});worst=Math.max(worst,gh&&at?Math.hypot(gh[0]-at[0],gh[1]-at[1]):9)}return worst});t('the ghost ball is exactly where the cue ball ends up',g<1e-6,(g*1000).toFixed(4)+' mm');
  // potting the cue ball puts it back; saving
  await S(p,()=>{__pool.setUp('straight');__pool.s.balls[1].out=true;__pool.power(500);__pool.shoot()});await rest(p);t('a potted cue ball comes back',await S(p,()=>{const b=__pool.s.balls[0];return !b.out&&b.y===__pool.s.tb.headY}));
  await S(p,()=>__pool.setUp('five'));const sv=await S(p,()=>JSON.stringify(__pool.s.balls));await p.evaluate(()=>saveGame());await p.reload();await p.waitForTimeout(200);await p.tap('#hTable');await p.waitForTimeout(150);t('the table is still there after a reload',await S(p,()=>JSON.stringify(__pool.s.balls))===sv);
  // same result as Node
  const hash=o=>JSON.stringify(o);const here=shots().map(([b,s])=>hash(P.simulate(P.table('bar'),b,s,{paths:false}).balls));
  const there=await p.evaluate(l=>{const T=Physics.table('bar');return l.map(([b,s])=>JSON.stringify(Physics.simulate(T,b,s,{paths:false}).balls))},shots());t('1,000 shots end identically in Node and Chrome',here.every((x,i)=>x===there[i]),here.filter((x,i)=>x===there[i]).length);
  // speed with the CPU slowed 4 and 6 times
  for(const rate of [4,6]){await cdp.send('Emulation.setCPUThrottlingRate',{rate});await S(p,()=>{__pool.setUp('rack');for(const k in __pool.s.perf)__pool.s.perf[k].length=0;__pool.power(1000);__pool.shoot()});await rest(p);
   const m=await S(p,()=>{const q=(a,f)=>[...a].sort((x,y)=>x-y)[Math.min(a.length-1,a.length*f|0)],P=__pool.s.perf;return[P.calc[0],q(P.draw,.5),q(P.draw,.9)]});t(`CPU slowed ${rate}x: full break under 100 ms to work out, 90% of frames drawn in 10 ms`,m[0]<100&&(rate>4||m[2]<10),`break ${m[0].toFixed(0)} ms, frame ${m[1].toFixed(1)} / ${m[2].toFixed(1)} ms`);
   const gd=await S(p,async()=>{__pool.setUp('rack');const s=performance.now();for(let i=0;i<10;i++){Physics.simulate(__pool.s.tb,__pool.s.balls,{...__pool.s.shot,p:600},{after:.2,max:3})}return(performance.now()-s)/10});t(`CPU slowed ${rate}x: aiming at a full rack stays smooth`,gd<12,gd.toFixed(1)+' ms')}
});

if(part('mouse'))await open({viewport:{width:1280,height:760}},async p=>{
  await S(p,()=>startTable('rack'));await p.waitForTimeout(150);
  await S(p,()=>__pool.setUp('cut'));const aim=()=>S(p,()=>__pool.s.shot.a);
  await p.mouse.move(300,300);await p.waitForTimeout(30);const a=await aim();await p.mouse.move(500,500);t('mouse: moving aims',await aim()!==a);
  await p.mouse.down();await p.mouse.up();const l=await aim();await p.mouse.move(600,200);t('mouse: a click locks the aim',await aim()===l);
  await p.mouse.wheel(0,100);await p.waitForTimeout(30);t('mouse: scrolling fine-tunes',await aim()===l+5);
  const d=await p.evaluate(()=>{const s=__pool.s,[x,y]=Physics.dir(s.shot.a),a=__pool.toS(0,0),b=__pool.toS(x,y),n=Math.hypot(b[0]-a[0],b[1]-a[1]);return[(b[0]-a[0])/n,(b[1]-a[1])/n]});
  await p.mouse.down();await p.mouse.move(600-d[0]*130,200-d[1]*130,{steps:8});const pw=await S(p,()=>__pool.s.shot.p);await p.mouse.up();t('mouse: pull back and let go shoots',pw>400&&pw<600&&await S(p,()=>!!(__pool.s.strike||__pool.s.play)),pw/10+'%');
  await rest(p);await S(p,()=>__pool.setUp('cut'));const k=await aim();await p.keyboard.press('ArrowRight');await p.keyboard.press('Shift+ArrowLeft');t('keys: arrows aim, Shift is fine',await aim()===k+45);
  await p.keyboard.press('w');await p.keyboard.press('d');for(let i=0;i<10;i++)await p.keyboard.press('ArrowUp');const s=await S(p,()=>({...__pool.s.shot}));t('keys: spin and power',s.x===10&&s.y===10&&s.p===300);await p.keyboard.press('Space');t('keys: Space shoots',await S(p,()=>!!(__pool.s.strike||__pool.s.play)));await rest(p);
});

// ---------- whole games, played through the real page with the balls rolling 60 times faster ----------
// auto() plays the person's side with a chosen strength, through the same functions the controls call
const AUTO=()=>{const f=stepPlay;stepPlay=(dt,gap)=>{if(play)play.rate=60;f(dt,gap)};window.sleep=ms=>new Promise(r=>setTimeout(r,ms));
  window.auto=async(level,max=400,stop=()=>false)=>{for(let i=0;i<max&&G&&!G.over&&!stop();){if(sheetOn){const b=$('#rNx')||$('#cNo');if(b)b.click();await sleep(60);continue}if(!mine()){await sleep(12);continue}
    if(G.kind==='set'){const s=G.stages[G.stage].sol;setSpin(s[2],s[3]);shot.a=s[0];power(s[1])}else{const L=lvOf(),lim={};if(L&&L.pmax)lim.p=L.pmax;if(L&&L.nospin)lim.spin=false;const r=AI.all(AI.think({tb,balls,m:G.m,level,rnd:Math.random,lim})),e=AI.err(r.shot,AI.LEVELS[level],Math.random);if(G.m.hand){const c=cue();c.x=r.x;c.y=r.y}setSpin(e.x,e.y);shot.a=e.a;if(Rules.mustCall(G.m,balls)){G.call=r.shot.call;G.called=true}power(Math.min(e.p,pMax()))}
    if(shoot())i++;else await sleep(20)}await sleep(200)};
  window.done=async()=>{for(let i=0;i<400&&!(sheetOn&&$('#rHome'));i++)await sleep(20);return!!$('#rHome')}};
if(part('flow'))await Promise.all([
 open(phone(360,740),async p=>{await S(p,AUTO);
  for(const [game,opts] of [['8',{}],['9',{push:'on'}],['8',{call:'on',foul:'line'}]]){const r=await S(p,async([game,o])=>{S.setup={...S.setup,game,opp:1,racks:3,call:'off',push:'off',foul:'any',...o};const v={...vsOf(S,game,1)},xp=S.xp;startClassic();await auto(5);const end=await done(),w=vsOf(S,game,1),out={end,played:w.p-v.p,won:w.w-v.w,score:G.m.score,winner:G.m.winner,xp:S.xp-xp,run:S.run};$('#rHome').click();await sleep(60);return{...out,cur}},[game,opts]);
   t(`${game}-Ball ${JSON.stringify(opts)}: best of 3 against Casual runs to the end`,r.end&&r.played===1&&r.won===(r.winner===0?1:0)&&Math.max(...r.score)===2&&r.run===null&&r.cur==='home'&&(r.score[0]===0||r.xp>=12),`${r.score.join('–')}, ${r.xp} XP`)}
 }),
 open(phone(360,740),async p=>{await S(p,AUTO);
  // set shots with the stored solutions, then a table to clear, then stars, unlocking and the next level
  const a=await S(p,async()=>{const o=[];for(const i of [0,1]){startLevel(LEVELS[i]);await auto(5,12);await done();o.push([G.shots,campStars(S,LEVELS[i].id),!!$('#rNext')]);$('#rHome').click();await sleep(60)}return o});t('two levels of set shots, solved as stored: 3 stars, next level offered',a.every(x=>x[0]===3&&x[1]===3&&x[2]),JSON.stringify(a));
  const b=await S(p,async()=>{startLevel(LEVELS[2]);await auto(5,30);await done();const r=[campCleared(S,'1-3'),unlocked(S,LEVELS[3]),S.xp];$('#rHome').click();await sleep(60);return r});t('a table to clear ends, saves and opens the next level',b[0]&&b[1],JSON.stringify(b));
  const m=await S(p,async()=>{startLevel(LEVELS[0]);shot.a=UP+9000;power(300);shoot();await sleep(700);for(let i=0;i<200&&(!mine());i++)await sleep(15);return{stage:G.stage,shots:G.shots,n:balls.length,same:JSON.stringify(balls.map(b=>[b.x,b.y]))===JSON.stringify(Tasks.toBalls(LEVELS[0].stages[0].l).map(b=>[b.x,b.y]))}});t('a missed set shot counts and starts again from the same layout',m.stage===0&&m.shots===1&&m.same,JSON.stringify(m));
  const st=await S(p,async()=>{startLevel(LEVELS[43]);shot.a=UP+9000;power(200);shoot();await done();const r=[G.failed,$('#sheet h2').textContent];$('#rHome').click();await sleep(60);return r});t('Sudden Death ends on the first miss',st[0]===true,st[1]);
  const h=await S(p,async()=>{startLevel(LEVELS[0]);const n=S.hints;doHint();const a=shot.a,s=LEVELS[0].stages[0].sol;power(G.hintP);const same=a===s[0]&&shot.p===s[1];power(0);const c=S.hints;startLevel(LEVELS[2]);const n2=S.hints;doHint();for(let i=0;i<300&&!G.hintP;i++)await sleep(20);return[n-c,same,n2-S.hints,G.hintP>0,G.hints]});t('hints: aim and spin are set, the power is marked, one hint each',h[0]===1&&h[1]&&h[2]===1&&h[3]&&h[4]===1,JSON.stringify(h));
  // Daily: one scored attempt, then practice
  const d=await S(p,async()=>{leaveGame();const day='2026-12-24',real=todayStr;startDaily(day,'daily');await auto(5,40);await done();const r={sc:S.daily.scored,cl:S.daily.cleared,share:!!$('#rShare'),xp:S.xp};$('#rPrac').click();await sleep(80);const x=S.xp;r.prac=G.mode;await auto(5,40);await done();r.noxp=S.xp===x;return r});t('the Daily is scored once, and practice gives nothing',d.sc&&d.share&&d.prac==='dprac'&&d.noxp,JSON.stringify(d));
 }),
 open(phone(360,740),async p=>{ // closing the game mid-shot must not give the shot back
  const a=await S(p,()=>{S.setup={...S.setup,game:'8',opp:0,racks:1};startClassic();power(900);shoot();return JSON.stringify([S.run.m.phase,S.run.balls.map(b=>[b.n,b.x,b.y,b.out])])});await p.reload();await p.waitForTimeout(250);await p.tap('#hCont');await p.waitForTimeout(100);const b=await S(p,()=>JSON.stringify([G.m.phase,balls.map(b=>[b.n,b.x,b.y,!!b.out])]));t('leaving in the middle of a shot keeps its result',a===b);
  const ai=await S(p,async()=>{G.m={...G.m,turn:1,choice:null,hand:'',phase:'play'};G.ai=null;beginTurn();const t0=performance.now();while(!strike&&!play&&performance.now()-t0<15000)await new Promise(r=>setTimeout(r,10));return Math.round(performance.now()-t0)});t('the opponent shoots within a few seconds',ai<6000,ai+' ms');
  await p.goBack().catch(()=>{});await p.waitForTimeout(150);t('Android back opens the pause menu',await S(p,()=>coverOn()));await p.goBack().catch(()=>{});await p.waitForTimeout(150);t('back again returns to the game',await S(p,()=>!coverOn()&&cur==='game'));
  const l=await S(p,async()=>{leaveGame();const p0=vsOf(S,'8',0).p;openSetup();$('#goPlay').click();const armed=cur==='home';$('#goPlay').click();return[armed,vsOf(S,'8',0).p-p0,cur]});t('replacing a match that has begun asks first and counts as a loss',l[0]&&l[1]===1&&l[2]==='game',JSON.stringify(l));
  const ph=await S(p,()=>{G.m.phase='play';G.m.groups=['solid','stripe'];for(const b of balls)if(b.n&&b.n<8)b.out=true;G.m.hand='';beginTurn();need=true;return new Promise(r=>setTimeout(()=>r(G.call),120))});const q=await S(p,()=>{const h=tb.holes[(G.call+3)%6],s=__pool.toS(h.x,h.y),b=cv.getBoundingClientRect();return[Math.max(4,Math.min(b.width-4,s[0]))+b.left,Math.max(4,Math.min(b.height-4,s[1]))+b.top,(G.call+3)%6]});await p.touchscreen.tap(q[0],q[1]);await p.waitForTimeout(80);t('on the 8 a pocket is marked, and tapping another changes it',ph>=0&&await S(p,()=>G.call)===q[2],ph+' to '+q[2]);
 })]);

if(part('two'))await Promise.all([
 open(phone(360,740),async p=>{await S(p,AUTO);const r=await S(p,async()=>{S.two={n1:'Ann',n2:'Bo',game:'9',racks:3};S.setup.push='on';startTwo();const xp=S.xp;await auto(4);await done();const o=[S.tot.two,S.xp-xp,G.m.score,$('#sheet h2').textContent,!!$('#bHint')];$('#rNew').click();await sleep(80);return[...o,G.mode,G.m.score.join()]});t('2-Player 9-Ball runs to the end: no XP, no hints, a rematch',r[0]===1&&r[1]===0&&/^(Ann|Bo) wins!$/.test(r[3])&&!r[4]&&r[5]==='two'&&r[6]==='0,0',JSON.stringify(r))}),
 open(phone(360,740),async(p,c)=>{ // one hand, clock, cue ball in hand
  await S(p,()=>{S.prefs.onehand=true;applyLook();startTable('rack')});await p.waitForTimeout(150);const cdp=await c.newCDPSession(p),T=(type,x,y)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:type==='touchEnd'?[]:[{x,y}]}),b=await p.locator('#bShoot').boundingBox(),x=b.x+b.width/2,y=b.y+b.height/2;
  await T('touchStart',x,y);await p.waitForTimeout(500);await T('touchMove',x,y-200);await T('touchEnd');t('one hand: sliding off the button cancels',await S(p,()=>!strike&&!play&&shot.p===0));await T('touchStart',x,y);await p.waitForTimeout(700);const pw=await S(p,()=>shot.p);await T('touchEnd');t('one hand: hold and let go shoots',pw>200&&await S(p,()=>!!(strike||play)),pw/10+'%');await rest(p);
  await S(p,()=>{S.prefs.onehand=false;applyLook();S.setup.clock='30';S.setup.game='9';startTwo();G.m.phase='play';G.m.hand='any';G.left=500;beginTurn();G.left=400});await p.waitForTimeout(900);t('the shot clock passes the turn with ball in hand',await S(p,()=>G.m.turn===1&&G.m.hand==='any'&&G.left>25000),await S(p,()=>$('#stat').textContent));
  const h=await S(p,()=>{const c=cue(),s=__pool.toS(c.x,c.y),e=__pool.toS(.3,1.2),b=cv.getBoundingClientRect();return[s[0]+b.left,s[1]+b.top,e[0]+b.left,e[1]+b.top]});await T('touchStart',h[0],h[1]);for(let i=1;i<=8;i++){await T('touchMove',h[0]+(h[2]-h[0])*i/8,h[1]+(h[3]-h[1])*i/8);await p.waitForTimeout(15)}await T('touchEnd');t('ball in hand: the cue ball goes where it is dragged',await S(p,()=>Math.hypot(cue().x-.3,cue().y-1.2)<.01));
  await S(p,()=>{G.m.hand='line';const c=cue();c.x=.3;c.y=1.8;dirty()});const k=await S(p,()=>{const s=__pool.toS(.3,1.8),e=__pool.toS(.3,.9),b=cv.getBoundingClientRect();return[s[0]+b.left,s[1]+b.top,e[0]+b.left,e[1]+b.top]});await T('touchStart',k[0],k[1]);for(let i=1;i<=8;i++){await T('touchMove',k[0],k[1]+(k[3]-k[1])*i/8);await p.waitForTimeout(15)}await T('touchEnd');t('behind the line: it cannot be dragged past it',await S(p,()=>cue().y>=tb.headY));
 }),
 open(phone(360,740),async p=>{ // every look draws, backup round trip
  const r=await S(p,async()=>{S.xp=9999;for(const a of ACH)S.ach[a.id]=1;for(const L of LEVELS)S.camp[L.id]={c:1,s:[1,1,1],best:1,tries:1};startTable('rack');let n=0;for(const [k] of COS_KINDS)for(const it of COS[k]){S.look[k]=it.id;applyLook();need=true;await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));if(look(k)===it.id)n++}for(const w of ['confetti','lights'])playWin(w);await new Promise(r=>setTimeout(r,300));return n});t('all 29 looks can be used',r===29,r);
  const b=await S(p,async()=>{const c=await backupCode(),o=await readBackup(c),bad=await readBackup('nonsense');return[c.slice(0,7),o.xp,Object.keys(o.camp).length,bad]});t('backup and restore',b[0]==='POOL1Z.'&&b[1]===9999&&b[2]===45&&b[3]===null,JSON.stringify(b));
  const a=await S(p,async()=>{S.sfx=true;refreshShared();audio();for(const n of ['click','tick','lamp','bad','hint','win','lose','level','star'])sfx(n,1);snd.ball(2);snd.rail(2);snd.cue(.5);snd.pot(2);let n=0;for(const id of ['corner','chalk','daylight']){SG=SONGS[id];for(let i=0;i<SG.len*8;i++){musicStep(i,AU.ctx.currentTime+.05,.1);n++}}return n});t('every sound and three whole tunes play without errors',a===384,a);
 })]);

if(part('arcade'))await open(phone(360,740),async p=>{
  const a0=await S(p,()=>localStorage.getItem('arcade.v1'));t('#game-settings opens Settings and clears the hash',await S(p,()=>cur==='set'&&!location.hash));t('inside the Arcade: an Arcade settings row, shared settings hidden',await S(p,()=>!!$('#arcSet')&&!$('#langBtn')&&!$('[data-sw=sfx]')));
  t('shared settings and name apply',await S(p,()=>document.documentElement.classList.contains('dark')&&document.documentElement.classList.contains('lefty')&&P.name==='Tester'&&bigNum()));await S(p,()=>goHome());t('the Arcade button shows',await S(p,()=>!$('#arcadeBtn').hidden));
  await S(p,()=>{startClassic();power(700);shoot();persist();writeSummary()});const k=await S(p,()=>Object.keys(localStorage));t('only its own keys are written',k.every(x=>x.startsWith('pool.')||x==='arcade.v1'||x==='arcade.summary.pool'),k.join());
  const s=await S(p,()=>[JSON.parse(localStorage.getItem('arcade.summary.pool')),localStorage.getItem('arcade.v1')]);t('summary written, the Arcade save untouched',s[0].game==='pool'&&s[0].ach.length===35&&s[1]===a0);t('no service worker, strict security policy',await S(p,()=>!!document.querySelector('meta[http-equiv=Content-Security-Policy]')&&!document.documentElement.outerHTML.includes('serviceWorker')));
},{file:'pool/index.html#game-settings',arcade:{set:{appearance:'dark',motion:true,sfx:false,music:false,haptics:false,fullscreen:false,cb:true,lefty:true,lang:'en'},name:'Tester'}});
await br.close();srv.close();console.log(`\n${ok} passed, ${bad} failed`);process.exit(bad?1:0)})();
