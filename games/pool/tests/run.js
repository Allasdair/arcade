// node tests/run.js   (QUICK=1 for a short run)
const {Physics:P,TUNE,rnd,reseed}=require('./lib.js'),{R}=P,Q=!!process.env.QUICK;
let ok=0,bad=0;const t=(n,c,x='')=>{c?ok++:bad++;console.log((c?'  ok  ':'FAIL  ')+n+(x!==''?'  ['+x+']':''))};
const big={...P.table('nine')},tb=P.table('bar'),UP=27000;
const deg=(x,y)=>Math.atan2(y,x)*180/Math.PI;
const powerFor=v=>{let p=0;while(P.speed(p)<v)p++;return p};
const shot=(a,p,x=0,y=0)=>({a,p,x,y});

// aim table
{let m=0;for(let a=0;a<36000;a+=7){const [c,s]=P.dir(a);m=Math.max(m,Math.abs(c-Math.cos(a*Math.PI/18000)),Math.abs(s-Math.sin(a*Math.PI/18000)))}t('aim table matches real sine and cosine',m<1e-9,m.toExponential(1))}

// stop, follow, draw at 0.5 m
{const go=y=>{const r=P.simulate(big,[{n:0,x:.635,y:1.9},{n:1,x:.635,y:1.4}],shot(UP,powerFor(2.6),0,y),{check:b=>{b[1].out=true}});return (1.4+2*R-r.balls[0].y)};
 const f=go(80);let best=[9];for(let y=-60;y<=0;y+=2){const d=Math.abs(go(y));if(d<best[0])best=[d,y]}const d=go(-90);
 t('follow carries the cue ball on',f>.4,f.toFixed(2)+' m');t('a stop shot stops dead (within 3 cm)',best[0]<.03,'spin '+best[1]+', '+(best[0]*100).toFixed(1)+' cm');t('draw brings it back',d<-.3,d.toFixed(2)+' m')}
// 90 degree rule: sliding ball, half-ball hit
{let w=0;for(const off of [.5,.7,.85]){const y0=1.4+Math.sqrt(4*R*R-(off*2*R)**2)+.02;let v;P.simulate(big,[{n:0,x:.635,y:y0},{n:1,x:.635+off*2*R,y:1.4}],shot(UP,powerFor(3),0,0),{after:0,check:b=>v=v||b.map(o=>[o.vx,o.vy])});
 const a=Math.abs(((deg(...v[0])-deg(...v[1])+540)%360)-180);w=Math.max(w,Math.abs(a-90))}t('90 degree rule within 3 degrees, half-ball and thinner',w<3,w.toFixed(2))}
// rolling distance v^2/(2 mu g)
{const v=1,r=P.simulate(big,[{n:0,x:.635,y:2.4}],null,{start:b=>{b[0].vy=b[0].wy=-.6}});const d=2.4-r.balls[0].y,e=.36/(2*TUNE.roll.normal*9.81);t('a rolling ball stops where it should',Math.abs(d-e)/e<.01,d.toFixed(3)+' vs '+e.toFixed(3))}
// side spin off a cushion
{const go=x=>{let r=P.simulate(big,[{n:0,x:.635,y:.6}],shot(UP,400,x,0),{max:.6});return r.balls[0].x-.635};const r=go(80),l=go(-80);
 t('right spin leaves the cushion to the right, left to the left, none straight',r>.05&&l<-.05&&Math.abs(go(0))<1e-9&&Math.abs(r+l)<1e-9,r.toFixed(2)+' / '+l.toFixed(2)+' m')}
// table lengths at full power (sanity of cushion bounce)
{const r=P.simulate(big,[{n:0,x:.4,y:2}],shot(UP,1000));t('hardest straight shot crosses the table 4 to 7 times',r.ev.filter(e=>e.k==='rail').length>=4&&r.ev.filter(e=>e.k==='rail').length<=7,r.ev.filter(e=>e.k==='rail').length+' cushions, '+r.t.toFixed(1)+' s')}

// pockets
for(const pk of ['generous','standard','tight'])for(const size of ['bar','nine']){const T=P.table(size,pk);let miss=0,n=0;
 for(const p of [160,300,600,1000]){ // straight into each corner and side from the open table
  for(let i=0;i<6;i++){const h=T.holes[i],mx=i%2?T.W:0,my=i===2||i===3?T.mid:i<2?0:T.L;const fx=T.W/2,fy=i===2||i===3?T.mid:i<2?my+T.W/2:my-T.W/2;
   const a=Math.round(deg(mx-fx,my-fy)*100);const r=P.simulate(T,[{n:0,x:fx,y:fy}],shot(a,p));n++;if(!r.balls[0].out)miss++}}
 t(`${size}/${pk}: straight pots drop at every speed`,miss===0,n-miss+'/'+n);
 let rail=0;for(const p of [150,300,500]){const r=P.simulate(T,[{n:0,x:R,y:T.L*.3}],shot(UP,p));if(r.balls[0].out&&r.ev[r.ev.length-1].p===0)rail++}
 t(`${size}/${pk}: a ball rolling along the rail drops`,rail===3,rail+'/3');
}
{// widening error: how far off centre can each corner shot be, soft and hard
 const T=tb,win=p=>{let n=0;for(let a=-400;a<=400;a+=5){const r=P.simulate(T,[{n:0,x:.5,y:.5}],shot(22500+a,p),{max:3});if(r.ev.some(e=>e.k==='pot'&&e.p===0&&!r.ev.some(q=>q.k==='rail'&&q.t<e.t)))n++}return n*.05};
 const s=win(150),h=win(900);t('hard shots need more accuracy than soft ones',h<s&&h>1.5,`soft ${s.toFixed(1)} deg, hard ${h.toFixed(1)} deg`)}

// random shots: energy, overlap, escape, termination
const layout=(T,n)=>{const a=[];while(a.length<n){const x=R+rnd()*(T.W-2*R),y=R+rnd()*(T.L-2*R);if(P.free(T,a,x,y))a.push({n:a.length,x,y})}return a};
{reseed(11);let eUp=0,ov=0,esc=0,long=0,n=Q?1000:10000;
 for(let i=0;i<n;i++){const T=i%2?tb:big;let last=1e9,b0;const s=shot(rnd()*36000|0,rnd()*1001|0,(rnd()*201|0)-100,(rnd()*201|0)-100);
  const r=P.simulate(T,layout(T,9),s,{paths:false,check:b=>{let e=0;for(let j=0;j<b.length;j++){const o=b[j];if(o.out)continue;e+=o.vx**2+o.vy**2+.4*(o.wx**2+o.wy**2+o.s**2);
    if(o.x<-.09||o.x>T.W+.09||o.y<-.09||o.y>T.L+.09||o.x!==o.x)esc++;for(let k=j+1;k<b.length;k++){const q=b[k];if(!q.out&&Math.hypot(o.x-q.x,o.y-q.y)<2*R-1e-6)ov++}}
    if(e>last+1e-9)eUp++;last=e}});
  if(r.t>40)long++;for(const o of r.balls)if(!o.out&&(o.x<R-1e-3||o.y<R-1e-3||o.x>T.W-R+1e-3||o.y>T.L-R+1e-3)){const near=T.holes.some(h=>Math.hypot(o.x-h.x,o.y-h.y)<.14);if(!near)esc++}}
 t(n+' random shots: energy never rises',eUp===0,eUp);t('balls never overlap',ov===0,ov);t('balls never escape',esc===0,esc);t('every shot ends',long===0,long)}
{reseed(5);let ov=0,esc=0,pot=0,mx=0,n=Q?300:10000;for(let i=0;i<n;i++){const T=i%2?tb:big,b=P.rack(T,rnd);const r=P.simulate(T,b,shot(UP+(rnd()*200-100|0),1000),{paths:false});mx=Math.max(mx,r.t);
  r.balls.forEach((o,j)=>{if(o.out){pot++;return}if(o.x<-.09||o.x>T.W+.09||o.y<-.09||o.y>T.L+.09)esc++;for(let k=j+1;k<16;k++){const q=r.balls[k];if(!q.out&&Math.hypot(o.x-q.x,o.y-q.y)<2*R-1e-6)ov++}})}
 t(n+' full-power breaks: no overlap, none lost',ov===0&&esc===0,`${ov}/${esc}, ${(pot/n).toFixed(2)} potted a break, longest ${mx.toFixed(0)} s`)}
{reseed(9);const T=tb,ts=[],br=[];for(let i=0;i<400;i++){const b=layout(T,9),s=shot(rnd()*36000|0,150+rnd()*500|0,0,0),q=performance.now();P.simulate(T,b,s);ts.push(performance.now()-q)}
 for(let i=0;i<60;i++){const b=P.rack(T,rnd),q=performance.now();P.simulate(T,b,shot(UP,1000));br.push(performance.now()-q)}
 ts.sort((a,b)=>a-b);br.sort((a,b)=>a-b);t('speed here: typical shot under 8 ms',ts[200]<8,`shot ${ts[200].toFixed(1)} ms (95% ${ts[380].toFixed(1)}), break ${br[30].toFixed(1)} ms`)}
console.log(`\n${ok} passed, ${bad} failed`);process.exit(bad?1:0);
