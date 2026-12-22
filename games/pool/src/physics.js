// Pool physics. Pure: no DOM, no clock, no randomness. The logic uses only + - * / and Math.sqrt, which every browser
// computes identically, so the same five whole numbers give the same shot on every device.
//
// Table space: x across (0..W), y along (0..L), head (cue ball) end at large y. Ball state:
//   vx,vy  speed;  wx,wy  rolling spin as the speed it would roll at (equal to vx,vy when rolling);  s  side spin as surface speed
const Physics=(()=>{
const T=TUNE,R=T.R,D=2*R,D2=D*D,H=1/T.hz,PI=3.141592653589793;

// direction for an aim in hundredths of a degree (0 = +x, 9000 = +y). Own series, because Math.sin/cos may differ between browsers.
function dir(a){
  a=((a%36000)+36000)%36000;const q=Math.floor(a/9000);let r=a-q*9000;const swap=r>4500;if(swap)r=9000-r;
  const x=r*PI/18000,z=x*x;
  let c=1-z/2*(1-z/12*(1-z/30*(1-z/56*(1-z/90*(1-z/132))))),s=x*(1-z/6*(1-z/20*(1-z/42*(1-z/72*(1-z/110)))));
  if(swap){const t=c;c=s;s=t}
  return q===0?[c,s]:q===1?[-s,c]:q===2?[-c,-s]:[s,-c];
}

function table(size='bar',pockets='standard',cloth='normal'){
  const [W,L]=T.tables[size],[ci,si]=T.pockets[pockets],h=Math.sqrt(.5);
  const c=ci*.0254*h,s=si*.0254/2,mid=L/2;
  const cd=-(c*h-T.cornerShelf-T.cornerHole)*h; // corner hole centre sits this far outside both cushion lines
  const holes=[[-cd,-cd],[W+cd,-cd],[-T.sideShelf-T.sideHole,mid],[W+T.sideShelf+T.sideHole,mid],[-cd,L+cd],[W+cd,L+cd]]
    .map((p,i)=>({x:p[0],y:p[1],r:i===2||i===3?T.sideHole:T.cornerHole}));
  // jaw facings: 142 degrees at corners, 104 at sides. Each runs from a cushion's end (its nose point) back into the pocket.
  const [c1,s1]=dir(14200),[c2,s2]=dir(10400),q=T.cushion,k1=q/s1,k2=q/s2,jaws=[];
  const J=(p,x,y,dx,dy)=>jaws.push({p,x,y,ex:x+dx,ey:y+dy});
  for(const e of [0,1])for(const f of [0,1]){ // e: right side, f: far end
    const X=v=>e?W-v:v,Y=v=>f?L-v:v,sx=e?-1:1,sy=f?-1:1,p=f*4+e;
    J(p,X(c),Y(0),sx*c1*k1,-sy*q);J(p,X(0),Y(c),-sx*q,sy*c1*k1);
    J(2+e,X(0),f?mid+s:mid-s,-sx*q,(f?1:-1)*c2*k2);
  }
  return {size,pockets,W,L,c,s,mid,holes,jaws,mur:T.roll[cloth],q,headY:L*.75,footY:L*.25};
}

const speed=p=>{const x=p/1000;return T.vMin+(T.vMax-T.vMin)*x*(.3+.7*x)};

// ball meets a cushion or jaw whose outward normal (from the ball into the rubber) is n
function bounce(b,nx,ny,ef){
  const vn=b.vx*nx+b.vy*ny;if(vn<=0)return 0;
  const tx=-ny,ty=nx;let vt=b.vx*tx+b.vy*ty,wt=b.wx*tx+b.wy*ty,wn=b.wx*nx+b.wy*ny;
  let e=T.railE-T.railEv*vn;if(e<T.railMin)e=T.railMin;e*=ef;
  let d=-(vt+b.s)*2/7;const cap=T.railMu*(1+e)*vn;if(d>cap)d=cap;else if(d<-cap)d=-cap;
  vt+=d;b.s+=2.5*d;wn*=T.railKeep;
  b.vx=-e*vn*nx+vt*tx;b.vy=-e*vn*ny+vt*ty;b.wx=wn*nx+wt*tx;b.wy=wn*ny+wt*ty;
  return vn;
}
// earliest time a point moving from (px,py) relative to a circle's centre reaches distance sqrt(r2); -1 if it doesn't
function reach(px,py,vx,vy,r2){
  const B=px*vx+py*vy;if(B>=0)return -1;const C=px*px+py*py-r2;if(C<=0)return 0;
  const A=vx*vx+vy*vy,q=B*B-A*C;return q<0?-1:(-B-Math.sqrt(q))/A;
}

// shot: {a aim, p power 0..1000, x side spin -100..100 (right +), y follow + / draw - -100..100}
// opt.max: seconds of table time; opt.after: stop this long after the cue ball's first ball contact; opt.paths:false skips the recording
function simulate(tb,balls,shot,opt={}){
  const {W,L,c,s:sd,mid,holes,jaws}=tb,lo=mid-sd,hi=mid+sd,rec=opt.paths!==false;
  const b=balls.map(o=>({n:o.n,x:o.x,y:o.y,out:!!o.out,vx:0,vy:0,wx:0,wy:0,s:0}));
  const cue=b.find(o=>o.n===0),ev=[],paths=rec?b.map(o=>[0,o.x,o.y,0,0,0]):null;
  if(shot&&cue&&!cue.out){
    const [dx,dy]=dir(shot.a),v=speed(shot.p);let sx=shot.x/100,sy=shot.y/100;const m=sx*sx+sy*sy;if(m>1){const k=1/Math.sqrt(m);sx*=k;sy*=k}
    cue.vx=v*dx;cue.vy=v*dy;const w=2.5*T.tip*sy*v;cue.wx=w*dx;cue.wy=w*dy;cue.s=-2.5*T.tip*sx*v;
  }
  if(opt.start)opt.start(b);
  const fs=T.slide*T.g*H,fr=tb.mur*T.g*H,fz=T.spinDown*R*H,N=b.length,max=opt.max||60;
  const mark=(i,t)=>{if(rec){const o=b[i];paths[i].push(t,o.x,o.y,o.wx,o.wy,o.s)}};
  if(rec)b.forEach((o,i)=>{if(o.vx||o.vy)paths[i]=[0,o.x,o.y,o.wx,o.wy,o.s]});
  let step=0,end=1e9,t=0;
  while(t<max&&t<end){
    let moving=false;
    for(const o of b){if(o.out)continue;
      if(o.vx||o.vy||o.wx||o.wy){
        const ux=o.vx-o.wx,uy=o.vy-o.wy,u=Math.sqrt(ux*ux+uy*uy);
        if(u>3.5*fs){const k=fs/u;o.vx-=k*ux;o.vy-=k*uy;o.wx+=2.5*k*ux;o.wy+=2.5*k*uy}
        else{const rx=(5*o.vx+2*o.wx)/7,ry=(5*o.vy+2*o.wy)/7,v=Math.sqrt(rx*rx+ry*ry),k=v>fr?(v-fr)/v:0;o.vx=o.wx=rx*k;o.vy=o.wy=ry*k}
        if(o.vx||o.vy||o.wx||o.wy)moving=true;
      }
      if(o.s)o.s=o.s>fz?o.s-fz:o.s<-fz?o.s+fz:0;
    }
    if(!moving)break;
    let rem=H,guard=0;
    while(rem>0){
      if(guard++>400)break; // a jam of touching balls: give up the rest of this 1/480 s, so nothing ever moves unchecked
      let bt=rem,kind=0,A=0,B=0;
      for(let i=0;i<N;i++){const a=b[i];if(a.out)continue;
        const vx=a.vx,vy=a.vy,am=vx!==0||vy!==0;
        if(am){let q;
          // straight cushions, only where there is rubber
          if(vx<0&&a.x+vx*bt<R&&a.x>R-1e-6){q=(R-a.x)/vx;if(q<0)q=0;const y=a.y+vy*q;if(q<bt&&y>=c&&y<=L-c&&(y<=lo||y>=hi)){bt=q;kind=1;A=i;B=0}}
          else if(vx>0&&a.x+vx*bt>W-R&&a.x<W-R+1e-6){q=(W-R-a.x)/vx;if(q<0)q=0;const y=a.y+vy*q;if(q<bt&&y>=c&&y<=L-c&&(y<=lo||y>=hi)){bt=q;kind=1;A=i;B=1}}
          if(vy<0&&a.y+vy*bt<R&&a.y>R-1e-6){q=(R-a.y)/vy;if(q<0)q=0;const x=a.x+vx*q;if(q<bt&&x>=c&&x<=W-c){bt=q;kind=1;A=i;B=2}}
          else if(vy>0&&a.y+vy*bt>L-R&&a.y<L-R+1e-6){q=(L-R-a.y)/vy;if(q<0)q=0;const x=a.x+vx*q;if(q<bt&&x>=c&&x<=W-c){bt=q;kind=1;A=i;B=3}}
          // pockets and their jaws, only close to one
          const nx=a.x<.17||a.x>W-.17,ny=a.y<.17||a.y>L-.17;
          if(nx&&(ny||(a.y>mid-.17&&a.y<mid+.17))){
            for(let p=0;p<6;p++){const h=holes[p],px=a.x-h.x,py=a.y-h.y;if(px*px+py*py>.1)continue;
              q=px*px+py*py<=h.r*h.r?0:reach(px,py,vx,vy,h.r*h.r);if(q>=0&&(q<bt||q===0&&kind!==3)){bt=q;kind=3;A=i;B=p}}
            for(let j=0;j<12;j++){const w=jaws[j],px=a.x-w.x,py=a.y-w.y;if(px*px+py*py>.05)continue;
              q=reach(px,py,vx,vy,R*R);if(q>=0&&q<bt){bt=q;kind=4;A=i;B=j}           // the nose point
              const fx=w.ex-w.x,fy=w.ey-w.y,l=Math.sqrt(fx*fx+fy*fy);let mx=-fy/l,my=fx/l,ds=px*mx+py*my;if(ds<0){mx=-mx;my=-my;ds=-ds}
              const vn=vx*mx+vy*my;                                                   // the flat facing
              if(vn<0){q=(R-ds)/vn;if(q<0&&q>-1e-3)q=0;if(q>=0&&q<bt){const k=((px+vx*q)*fx+(py+vy*q)*fy)/l;if(k>=0&&k<=l+R){bt=q;kind=5;A=i;B=j}}}
            }
          }
        }
        for(let j=i+1;j<N;j++){const o=b[j];if(o.out||!(am||o.vx!==0||o.vy!==0))continue;
          const dx=o.x-a.x,dy=o.y-a.y;if(dx>.12||dx<-.12||dy>.12||dy<-.12)continue;
          const q=reach(dx,dy,o.vx-vx,o.vy-vy,D2);if(q>=0&&q<bt){bt=q;kind=2;A=i;B=j}}
      }
      for(const o of b)if(!o.out){o.x+=o.vx*bt;o.y+=o.vy*bt}
      rem-=bt;if(!kind)break;
      const now=t+H-rem,a=b[A];
      if(kind===1){const v=B===0?bounce(a,-1,0,1):B===1?bounce(a,1,0,1):B===2?bounce(a,0,-1,1):bounce(a,0,1,1);if(v)ev.push({t:now,k:'rail',a:a.n,v});mark(A,now)}
      else if(kind===2){const o=b[B];let nx=o.x-a.x,ny=o.y-a.y;const d=Math.sqrt(nx*nx+ny*ny);nx/=d;ny/=d;
        const v=(a.vx-o.vx)*nx+(a.vy-o.vy)*ny,k=v*(1+T.ballE)/2;a.vx-=k*nx;a.vy-=k*ny;o.vx+=k*nx;o.vy+=k*ny;
        ev.push({t:now,k:'hit',a:a.n,b:o.n,v});mark(A,now);mark(B,now);
        if(opt.after!==undefined&&end===1e9&&(a.n===0||o.n===0))end=now+opt.after}
      else if(kind===3){ev.push({t:now,k:'pot',a:a.n,p:B,v:Math.sqrt(a.vx*a.vx+a.vy*a.vy)});a.out=true;mark(A,now);a.vx=a.vy=a.wx=a.wy=a.s=0}
      else{const w=jaws[B];let nx,ny;
        if(kind===4){nx=w.x-a.x;ny=w.y-a.y;const d=Math.sqrt(nx*nx+ny*ny);nx/=d;ny/=d}
        else{const fx=w.ex-w.x,fy=w.ey-w.y,l=Math.sqrt(fx*fx+fy*fy);nx=-fy/l;ny=fx/l;if((a.x-w.x)*nx+(a.y-w.y)*ny>0){nx=-nx;ny=-ny}}
        const v=bounce(a,nx,ny,T.jawE);if(v)ev.push({t:now,k:'jaw',a:a.n,v});mark(A,now)}
      if(opt.check)opt.check(b,now);
    }
    step++;t=step*H;
    if(rec&&step%4===0)for(let i=0;i<N;i++){const o=b[i];if(!o.out&&(o.vx||o.vy||o.wx||o.wy))mark(i,t)}
  }
  if(rec)b.forEach((o,i)=>{const p=paths[i],l=p.length;if(!o.out&&(p[l-5]!==o.x||p[l-4]!==o.y))mark(i,t)});
  return {t,ev,paths,balls:b.map(o=>({n:o.n,x:o.x,y:o.y,out:o.out}))};
}

// can a ball sit here? (on the cloth and not on another ball)
function free(tb,balls,x,y,skip){
  return x>=R&&x<=tb.W-R&&y>=R&&y<=tb.L-R&&balls.every(o=>o.out||o.n===skip||(o.x-x)*(o.x-x)+(o.y-y)*(o.y-y)>=D2);
}
// 15 balls, 8 in the middle, a solid and a stripe in the back corners. rnd: 0..1 source for the hair-wide gaps a real rack has
function rack(tb,rnd){
  const order=[1,9,2,10,8,3,11,4,12,5,6,13,7,14,15],out=[{n:0,x:tb.W/2,y:tb.headY}],row=D*Math.sqrt(3)/2;let i=0;
  for(let r=0;r<5;r++)for(let j=0;j<=r;j++)out.push({n:order[i++],x:tb.W/2+(j-r/2)*(D+.0003)+(rnd()-.5)*.0002,y:tb.footY-r*(row+.0003)+(rnd()-.5)*.0002});
  return out;
}
return {R,dir,table,simulate,speed,free,rack};
})();
if(typeof module!=='undefined')module.exports={Physics,TUNE};
