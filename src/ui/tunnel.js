// The wind tunnel of the setup screen: the car from the side (a studio picture) with air over it, drawn on one canvas.
// Every setting shows: the front wing lifts the air at the nose, the rear wing throws it up behind the car, a low car speeds up the
// air under the floor, springs move, brakes glow. The place is in stage units: 1 unit = 1 px of a 1920x1080 picture.
import{pressing}from'../physics.js';

const X0=700,Y0=84,W=1220,H=716;            // the part of the stage the canvas covers
const L=682,TP=270,IW=1318,IH=1318*774/1600,GR=719;   // the car picture, and the ground
const BLUE='47,155,255',CYAN='25,211,230',VIOLET='176,107,255',GREEN='47,208,90';
const RAMP=[[40,110,255],[25,211,230],[235,255,255],[255,210,60],[255,90,30]];   // slow air to fast air
const ramp=t=>{const q=Math.max(0,Math.min(3.999,t*4)),i=q|0,f=q-i;return RAMP[i].map((v,n)=>v+(RAMP[i+1][n]-v)*f|0).join()};
const TOP=15,NEAR=2,N=32;                   // lines behind the car, lines over its near side, colour steps along a line

export function createTunnel(cv,onReady){
  const g=cv.getContext('2d');let id='',img=null,K=null,wheels=[],raf=0,on=false,key=null,last=0,phase=0;
  const want={f:.5,r:.5,h:.5,s:.5,b:.3},now={...want},glow={fw:0,rw:0,rh:0,sus:0,bb:0};
  // height of the car above the ground along the stage, smoothed: the air follows it
  function outline(m){const w=200,h=Math.round(200*m.height/m.width),c=document.createElement('canvas');c.width=w;c.height=h;const q=c.getContext('2d',{willReadFrequently:true});q.drawImage(m,0,0,w,h);const d=q.getImageData(0,0,w,h).data,top=[];
    for(let x=0;x<w;x++){let y=0;while(y<h&&d[(y*w+x)*4+3]<=215)y++;top.push(y<h?y:-1)}
    const S=IW/w,A=new Float32Array(1921),M=new Float32Array(1921),o=new Float32Array(1921),at=(a,x)=>a[Math.max(0,Math.min(1920,x))];
    for(let x=0;x<=1920;x++){const j=Math.floor((x-L)/S),t=top[j];A[x]=t>=0?Math.max(0,GR-TP-t*S):0}
    for(let x=0;x<=1920;x++){let v=0;for(let e=-14;e<=14;e+=2)v=Math.max(v,at(A,x+e));M[x]=v}
    for(let x=0;x<=1920;x++){let a=0,n=0;for(let e=-102;e<=102;e+=3){const k=Math.exp(-e*e/2312);a+=k*at(M,x+e);n+=k}o[x]=a/n}
    for(let x=1700,v=o[1700];x<=1920;x++){v=Math.max(o[x],v*.9988);o[x]=v}
    return o}
  function set(team){if(team===id)return;id=team;img=null;K=null;const own=team,m=new Image();
    m.onload=()=>{if(own!==id)return;K=outline(m);img=m;onReady&&onReady();if(!on)draw()};m.onerror=()=>{if(own===id){cv.classList.add('none');onReady&&onReady()}};cv.classList.remove('none');m.src=`assets/ui/cars_spin/${team}/30.webp`}
  const lineY=(b,x)=>{const up=x>1735?1-Math.exp(-(x-1735)/110):0,k=K[x|0];
    return GR-Math.sqrt(b*b+k*k*1.06)-up*(20+290*now.r)*Math.exp(-(((b-40)/190)**2))-(now.f-.5)*96*Math.exp(-(((x-880)/105)**2)-b/150)-7};
  function air(b,w,al,ph){const X=744,E=1912,p=new Path2D();for(let x=X;x<=E;x+=12)x===X?p.moveTo(x,lineY(b,x)):p.lineTo(x,lineY(b,x));
    const G=g.createLinearGradient(X,0,E,0);
    for(let i=0;i<=N;i++){const x=X+(E-X)*i/N,gap=lineY(b,x)-lineY(b+12,x),sp=Math.min(1.6,12/Math.max(4,gap)),t=.3+(sp-.95)*.85+(x>1735?.06+.12*now.r:0),pulse=.42+.58*Math.pow(.5+.5*Math.sin(x*.012-ph-phase),3),f=Math.min(1,(x-X)/150)*Math.min(1,(E-x)/170);
      G.addColorStop(i/N,`rgba(${ramp(t)},${(al*f*pulse).toFixed(3)})`)}
    g.strokeStyle=G;for(const[k,o]of w){g.lineWidth=k;g.globalAlpha=o;g.stroke(p)}g.globalAlpha=1}
  function floor(){const v=1.7-1.1*now.h,al=.25+.75*(1-now.h),n=3+Math.round(6*(1-now.h));   // low car: faster, brighter air under the floor
    for(let i=0;i<n;i++){const X=790,E=1908,y=x=>GR+16-i*(3.6+4*now.h)-(x>1600?((x-1600)/300)**1.5*(38+i*26):0),p=new Path2D();for(let x=X;x<=E;x+=12)x===X?p.moveTo(x,y(x)):p.lineTo(x,y(x));
      const G=g.createLinearGradient(X,0,E,0);for(let q=0;q<=N;q++){const x=X+(E-X)*q/N;G.addColorStop(q/N,`rgba(${VIOLET},${(al*(.3+.7*Math.pow(.5+.5*Math.sin(x*.016-i*1.7-phase*v),2))*Math.min(1,(x-X)/160)*Math.min(1,(E-x)/200)).toFixed(3)})`)}
      g.strokeStyle=G;for(const[k,o]of[[13,.16+.2*glow.rh],[3.2,1]]){g.lineWidth=k;g.globalAlpha=o;g.stroke(p)}g.globalAlpha=1}}
  function arrow(x,tip,h,c,a){const y=tip-h,G=g.createLinearGradient(0,y,0,tip);G.addColorStop(0,`rgba(${c},0)`);G.addColorStop(.6,`rgb(${c})`);G.addColorStop(1,'#fff');g.fillStyle=G;g.beginPath();
    for(const[u,v]of[[-9,0],[9,0],[9,h-26],[25,h-26],[0,h],[-25,h-26],[-9,h-26]])g.lineTo(x+u,y+v);g.closePath();g.lineJoin='round';g.strokeStyle=G;for(const[w,o]of[[22,.08],[12,.13],[5,.2]]){g.globalAlpha=a*o;g.lineWidth=w;g.stroke()}g.globalAlpha=a;g.fill();g.globalAlpha=1}
  function draw(){const k=cv.width/W;g.setTransform(k,0,0,k,-X0*k,-Y0*k);g.clearRect(X0,Y0,W,H);if(!K)return;
    g.globalCompositeOperation='lighter';
    for(let i=0;i<TOP;i++){const z=1-i/17;air(30+i*24+i*i*.9,[[9,.17*z],[2.2+z,.95*z]],1,i*2.4+Math.sin(i*5)*2)}
    floor();g.globalCompositeOperation='source-over';
    g.drawImage(img,L,TP,IW,IH);
    // brakes glow with their share of the work, springs move behind the wheels
    for(const[x,q]of[[972,now.b],[1722,1-now.b]]){const y=641;
      if(glow.bb>.02){const G=g.createRadialGradient(x,y,14,x,y,60);G.addColorStop(0,'rgba(255,170,60,0)');G.addColorStop(.45,'rgba(255,138,31,.95)');G.addColorStop(1,'rgba(255,90,20,0)');g.globalCompositeOperation='lighter';g.globalAlpha=glow.bb*(.12+1.1*Math.max(0,q-.1))*(.92+.08*Math.sin(phase*4));g.fillStyle=G;g.beginPath();g.arc(x,y,60,0,7);g.fill();g.globalAlpha=1;g.globalCompositeOperation='source-over'}
      if(glow.sus>.02){const soft=1-now.s,t=76+26*soft*Math.sin(phase*(3.2-2*soft)*1.6+x),n=6,y0=y-84,p=new Path2D();p.moveTo(x,y0-t);for(let i=0;i<=n;i++)p.lineTo(x+(i%2?17:-17),y0-t+(i+.5)*t/(n+1));p.lineTo(x,y0);g.globalAlpha=glow.sus;g.strokeStyle=`rgb(${GREEN})`;g.lineJoin='round';g.lineWidth=16;g.globalAlpha=glow.sus*.22;g.stroke(p);g.globalAlpha=glow.sus;g.lineWidth=4+4*now.s;g.stroke(p);g.globalAlpha=1}}
    // the floor pulls the car down: shown while the ride height is in hand
    if(glow.rh>.02)for(const x of[1190,1330,1470])arrow(x,694+Math.sin(phase*1.7)*4,46+130*(1-now.h),VIOLET,glow.rh*.95);
    g.globalCompositeOperation='lighter';for(let i=0;i<NEAR;i++)air(8+i*13,[[10,.12],[2.4,.8]],1,i*2.3+1);g.globalCompositeOperation='source-over';
    const fh=62+118*now.f,rh=62+118*now.r,bob=Math.sin(phase*1.7)*4,any=key!=null;
    for(const[x,t]of[[806,542],[850,532],[894,522]])arrow(x,t+bob,fh,BLUE,any?.4+.6*glow.fw:1);
    for(const x of[1755,1800])arrow(x,450+bob,rh,CYAN,any?.4+.6*glow.rw:1)}
  function frame(t){raf=0;if(!on)return;raf=requestAnimationFrame(frame);const dt=Math.min(.05,(t-last)/1000||.016);last=t;if(!cv.offsetParent)return;
    const e=1-Math.exp(-dt*8);for(const q in want)now[q]+=(want[q]-now[q])*e;for(const q in glow)glow[q]+=((key===q?1:0)-glow[q])*e;phase+=dt*3;draw()}
  function fit(){const r=cv.getBoundingClientRect(),w=Math.round(Math.max(480,Math.min(1400,r.width*Math.min(devicePixelRatio||1,1.5))));if(cv.width!==w){cv.width=w;cv.height=Math.round(w*H/W)}}
  addEventListener('resize',()=>{if(on)fit()});
  return{set,
    // the setup, and the setting in hand (null: none)
    go(s,k){want.f=(s.fw-1)/10;want.r=(s.rw-1)/10;want.h=(s.rh-20)/32;want.s=(s.sus-1)/10;want.b=.25+(s.bb-50)/20*.6;key=k||null;return pressing(s)},
    light(k){key=k||null},
    start(){if(on)return;on=true;fit();last=performance.now();raf=requestAnimationFrame(frame)},
    stop(){on=false;cancelAnimationFrame(raf);raf=0}}}
