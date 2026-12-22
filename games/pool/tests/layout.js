// node tests/layout.js  (after python3 build.py): every way of playing, layout at several sizes, same shots as Node, speed on a slowed-down CPU
// PART=sizes, touch or mouse runs one section, so they can run side by side
const {chromium}=require('playwright'),http=require('http'),fs=require('fs'),path=require('path');
const {Physics:P,rnd,reseed}=require('./lib.js');
let ok=0,bad=0;const t=(n,c,x='')=>{c?ok++:bad++;console.log((c?'  ok  ':'FAIL  ')+n+(x!==''?'  ['+x+']':''))};
const shots=()=>{reseed(3);const o=[];for(let i=0;i<1000;i++){const b=[];while(b.length<9){const x=.03+rnd()*.93,y=.03+rnd()*1.92;if(b.every(q=>(q.x-x)**2+(q.y-y)**2>.0034))b.push({n:b.length,x,y})}o.push([b,{a:rnd()*36000|0,p:rnd()*1001|0,x:(rnd()*201|0)-100,y:(rnd()*201|0)-100}])}return o};
(async()=>{
const srv=http.createServer((q,r)=>{r.setHeader('content-type','text/html');r.end(fs.readFileSync(path.join(__dirname,'../dist/standalone.html')))}).listen(0);const url='http://localhost:'+srv.address().port+'/';
const br=await chromium.launch();const open=async(o,run)=>{const c=await br.newContext(o),p=await c.newPage(),errs=[];p.on('pageerror',e=>errs.push(e.message));p.on('console',m=>m.type()==='error'&&!/favicon/.test(m.text()+m.location().url)&&errs.push(m.text()));await p.goto(url);await p.click('#gotit');await run(p,c);t((o.viewport.width+'x'+o.viewport.height)+': no page errors',!errs.length,errs[0]||'');await c.close()};
const S=(p,f)=>p.evaluate(f),rest=p=>p.waitForFunction(()=>!__pool.s.play&&!__pool.s.strike,null,{timeout:60000});
const phone=(w,h)=>({viewport:{width:w,height:h},deviceScaleFactor:2.6,isMobile:true,hasTouch:true});

const part=n=>!process.env.PART||process.env.PART===n;
if(part('sizes'))for(const [w,h] of [[320,560],[360,560],[360,640],[412,780],[740,340],[820,1180],[1280,760]])await open(w>1000?{viewport:{width:w,height:h}}:phone(w,h),async p=>{
  for(const hand of ['right','left']){
   await p.click('#settingsBtn');await p.click(`[data-k=hand][data-v=${hand}]`);await p.click('#sheet header button');await p.waitForTimeout(80);
   const r=await p.evaluate(()=>{const B=i=>document.getElementById(i).getBoundingClientRect(),ids=['pow','spin','aL','wheel','aR','undo','move','setup','helpBtn','settingsBtn'],s=__pool.s,a=__pool.toS(-.05,-.05),b=__pool.toS(s.tb.W+.05,s.tb.L+.05),st=B('stage');
     const T={left:Math.min(a[0],b[0])+st.left,right:Math.max(a[0],b[0])+st.left,top:Math.min(a[1],b[1])+st.top,bottom:Math.max(a[1],b[1])+st.top};
     const R=ids.map(i=>[i,B(i)]),out=R.filter(([i,r])=>r.left<-.5||r.top<-.5||r.right>innerWidth+.5||r.bottom>innerHeight+.5).map(x=>x[0]),hit=[];
     const over=(a,b)=>a.left<b.right-1&&b.left<a.right-1&&a.top<b.bottom-1&&b.top<a.bottom-1;for(let i=0;i<R.length;i++){if(over(R[i][1],T))hit.push(R[i][0]+'/table');for(let j=i+1;j<R.length;j++)if(over(R[i][1],R[j][1]))hit.push(R[i][0]+'/'+R[j][0])}
     return{out,hit,sw:document.documentElement.scrollWidth-innerWidth,ball:2*.028575*s.V.k/s.dpr}});
   t(`${w}x${h} ${hand}-handed: everything on screen, nothing covered`,!r.out.length&&!r.hit.length&&r.sw<=0,[...r.out,...r.hit].join(' ')||'ball '+r.ball.toFixed(1)+' px');
  }
});

if(part('touch'))await open(phone(412,780),async(p,c)=>{
  const cdp=await c.newCDPSession(p),T=(type,x,y)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:type==='touchEnd'?[]:[{x,y}]});
  const drag=async(x,y,X,Y,n=12,hold=0)=>{await T('touchStart',x,y);for(let i=1;i<=n;i++){await T('touchMove',x+(X-x)*i/n,y+(Y-y)*i/n);await p.waitForTimeout(12)}if(hold)await hold();await T('touchEnd')};
  const mid=async s=>{const b=await p.locator(s).boundingBox();return[b.x+b.width/2,b.y+b.height/2,b]};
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
  await p.tap('#undo');t('retake puts every ball back',await S(p,()=>JSON.stringify(__pool.s.balls.map(b=>[b.n,b.x,b.y])))===before);
  await p.tap('#move');const b0=await p.evaluate(()=>__pool.toS(__pool.s.balls[1].x,__pool.s.balls[1].y));await drag(b0[0]+st.x+8,b0[1]+st.y+8,b0[0]+st.x+88,b0[1]+st.y+68);
  const b1=await p.evaluate(()=>__pool.toS(__pool.s.balls[1].x,__pool.s.balls[1].y));t('move balls: the ball follows the finger',Math.abs(b1[0]-b0[0]-80)<2&&Math.abs(b1[1]-b0[1]-60)<2);
  const c0=await p.evaluate(()=>__pool.toS(__pool.s.balls[0].x,__pool.s.balls[0].y));await drag(b1[0]+st.x,b1[1]+st.y,c0[0]+st.x,c0[1]+st.y);t('move balls: never on top of another',await S(p,()=>{const b=__pool.s.balls;return Math.hypot(b[0].x-b[1].x,b[0].y-b[1].y)>=.05715-1e-9}));await p.tap('#move');
  t('the page never scrolled or zoomed',await S(p,()=>scrollX===0&&scrollY===0&&visualViewport.scale===1));
  // what the guide promises is what happens
  const g=await p.evaluate(async()=>{let worst=0;for(const id of ['cut','straight','rail','bank'])for(const pw of [250,600]){__pool.setUp(id);__pool.setSpin(20,-30);__pool.power(pw);await new Promise(r=>setTimeout(r,60));const s=__pool.s,gh=s.guide.ghost,tb=s.tb;let at=null;Physics.simulate(tb,s.balls,s.shot,{after:0,check:b=>at=at||(Math.hypot(b[0].x-b[1].x,b[0].y-b[1].y)<.0572?[b[0].x,b[0].y]:null)});worst=Math.max(worst,gh&&at?Math.hypot(gh[0]-at[0],gh[1]-at[1]):9)}return worst});t('the ghost ball is exactly where the cue ball ends up',g<1e-6,(g*1000).toFixed(4)+' mm');
  // potting the cue ball puts it back; saving
  await S(p,()=>{__pool.setUp('straight');__pool.s.balls[1].out=true;__pool.power(500);__pool.shoot()});await rest(p);t('a potted cue ball comes back',await S(p,()=>{const b=__pool.s.balls[0];return !b.out&&b.y===__pool.s.tb.headY}));
  await S(p,()=>__pool.setUp('five'));const sv=await S(p,()=>JSON.stringify(__pool.s.balls));await p.reload();t('the table is still there after a reload',await S(p,()=>JSON.stringify(__pool.s.balls))===sv);
  // same result as Node
  const hash=o=>JSON.stringify(o);const here=shots().map(([b,s])=>hash(P.simulate(P.table('bar'),b,s,{paths:false}).balls));
  const there=await p.evaluate(l=>{const T=Physics.table('bar');return l.map(([b,s])=>JSON.stringify(Physics.simulate(T,b,s,{paths:false}).balls))},shots());t('1,000 shots end identically in Node and Chrome',here.every((x,i)=>x===there[i]),here.filter((x,i)=>x===there[i]).length);
  // speed with the CPU slowed 4 and 6 times
  for(const rate of [4,6]){await cdp.send('Emulation.setCPUThrottlingRate',{rate});await S(p,()=>{__pool.setUp('rack');for(const k in __pool.s.perf)__pool.s.perf[k].length=0;__pool.power(1000);__pool.shoot()});await rest(p);
   const m=await S(p,()=>{const q=(a,f)=>[...a].sort((x,y)=>x-y)[Math.min(a.length-1,a.length*f|0)],P=__pool.s.perf;return[P.calc[0],q(P.draw,.5),q(P.draw,.9)]});t(`CPU slowed ${rate}x: full break under 100 ms to work out, 90% of frames drawn in 10 ms`,m[0]<100&&(rate>4||m[2]<10),`break ${m[0].toFixed(0)} ms, frame ${m[1].toFixed(1)} / ${m[2].toFixed(1)} ms`);
   const gd=await S(p,async()=>{__pool.setUp('rack');const s=performance.now();for(let i=0;i<10;i++){Physics.simulate(__pool.s.tb,__pool.s.balls,{...__pool.s.shot,p:600},{after:.2,max:3})}return(performance.now()-s)/10});t(`CPU slowed ${rate}x: aiming at a full rack stays smooth`,gd<12,gd.toFixed(1)+' ms')}
});

if(part('mouse'))await open({viewport:{width:1280,height:760}},async p=>{
  await S(p,()=>__pool.setUp('cut'));const aim=()=>S(p,()=>__pool.s.shot.a);
  await p.mouse.move(300,300);await p.waitForTimeout(30);const a=await aim();await p.mouse.move(500,500);t('mouse: moving aims',await aim()!==a);
  await p.mouse.down();await p.mouse.up();const l=await aim();await p.mouse.move(600,200);t('mouse: a click locks the aim',await aim()===l);
  await p.mouse.wheel(0,100);await p.waitForTimeout(30);t('mouse: scrolling fine-tunes',await aim()===l+5);
  const d=await p.evaluate(()=>{const s=__pool.s,[x,y]=Physics.dir(s.shot.a),a=__pool.toS(0,0),b=__pool.toS(x,y),n=Math.hypot(b[0]-a[0],b[1]-a[1]);return[(b[0]-a[0])/n,(b[1]-a[1])/n]});
  await p.mouse.down();await p.mouse.move(600-d[0]*130,200-d[1]*130,{steps:8});const pw=await S(p,()=>__pool.s.shot.p);await p.mouse.up();t('mouse: pull back and let go shoots',pw>400&&pw<600&&await S(p,()=>!!(__pool.s.strike||__pool.s.play)),pw/10+'%');
  await rest(p);await S(p,()=>__pool.setUp('cut'));const k=await aim();await p.keyboard.press('ArrowRight');await p.keyboard.press('Shift+ArrowLeft');t('keys: arrows aim, Shift is fine',await aim()===k+45);
  await p.keyboard.press('w');await p.keyboard.press('d');for(let i=0;i<10;i++)await p.keyboard.press('ArrowUp');const s=await S(p,()=>({...__pool.s.shot}));t('keys: spin and power',s.x===10&&s.y===10&&s.p===300);await p.keyboard.press('Space');t('keys: Space shoots',await S(p,()=>!!(__pool.s.strike||__pool.s.play)));await rest(p);
});
await br.close();srv.close();console.log(`\n${ok} passed, ${bad} failed`);process.exit(bad?1:0)})();
