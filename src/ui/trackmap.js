// The circuit map: the lap as a ribbon of light in the air at its real heights, tilted and slowly turning, with a curtain of
// light down to the floor, sector colours, the famous corners by name and a car lapping it at racing speeds. Plain 2D canvas.
export const SEC=['#ff3b3b','#38b6ff','#ffd21f'];
const RGB=['255,59,59','56,182,255','255,210,31'];
// famous corners: metres after the line (moved to the nearest bend)
const NAMES={spa:[[330,'La Source'],[1080,'Eau Rouge'],[2370,'Les Combes'],[3850,'Pouhon'],[4880,'Stavelot'],[5950,'Blanchimont'],[6700,'Bus Stop']],
  monza:[[680,'Rettifilo'],[1250,'Curva Grande'],[2050,'Roggia'],[2420,'Lesmo 1'],[4000,'Ascari'],[5080,'Parabolica']],
  bahrain:[[494,'Turn 1'],[1281,'Turn 4'],[2024,'Turn 8'],[2493,'Turn 10'],[3884,'Turn 13'],[4677,'Turn 14']],
  marina_bay:[[330,'Sheares'],[1750,'Memorial'],[2850,'Turn 10'],[3150,'Anderson Bridge'],[4600,'Turn 18']],
  yas_marina:[[400,'Turn 1'],[1470,'Turn 5'],[2690,'Chicane'],[3750,'Turn 9'],[4376,'Hotel'],[5121,'Turn 16']],
  mara_de_aris:[[320,'Namaganda'],[890,'Nanozi'],[1240,'Asante'],[1940,'Awregum'],[2340,'Mubiru',1],[2790,'Namuli',1],[3550,'Kirabo C II'],[4665,'Nakibuuka']],
  interlagos:[[375,'S do Senna'],[900,'Reta Oposta',1],[1470,'Descida do Lago'],[2300,'Ferradura'],[2627,'Pinheirinho'],[3231,'Junção']],
  mexico:[[1165,'Moisés Solana'],[1985,'Ricardo Rodríguez'],[2560,'Eses'],[3640,'Foro Sol'],[4020,'Nigel Mansell']],
  vegas:[[1000,'Koval Lane',1],[1906,'Sphere'],[2800,'Sands Avenue',1],[4050,'The Strip',1],[5600,'Harmon Avenue',1]]};   // 1: a straight, the name stays where it is
const ease=k=>1-Math.pow(1-k,3),cl=(v,a,b)=>Math.max(a,Math.min(b,v));

function prepare(d,T){
  const n=d.pts.length,step=d.length/n,E=d.elev&&d.elev.length===n?d.elev:new Array(n).fill(0);
  let a=1/0,b=1/0,A=-1/0,B=-1/0,lo=1/0,hi=-1/0;for(let i=0;i<n;i++){const[x,y]=d.pts[i];a=Math.min(a,x);A=Math.max(A,x);b=Math.min(b,y);B=Math.max(B,y);lo=Math.min(lo,E[i]);hi=Math.max(hi,E[i])}
  const cx=(a+A)/2,cy=(b+B)/2,R=Math.max(...d.pts.map(([x,y])=>Math.hypot(x-cx,y-cy))),rise=hi-lo,k=Math.min(7,.24*R/Math.max(rise,1))/R;   // heights stretched so that they can be seen
  const P=d.pts.map(([x,y],i)=>[(x-cx)/R,(y-cy)/R,.1+(E[i]-lo)*k]);
  const side=P.map((p,i)=>{const a=P[(i-2+n)%n],b=P[(i+2)%n],l=Math.hypot(b[0]-a[0],b[1]-a[1])||1;return[-(b[1]-a[1])/l,(b[0]-a[0])/l]});
  // speeds round the lap, for the moving car
  const v=new Float32Array(n),W=4,cv=i=>{const p=d.pts[(i-W+n)%n],q=d.pts[i],r=d.pts[(i+W)%n],h1=Math.atan2(q[1]-p[1],q[0]-p[0]),h2=Math.atan2(r[1]-q[1],r[0]-q[0]);let g=h2-h1;g=Math.atan2(Math.sin(g),Math.cos(g));return Math.abs(g)/(W*step)};
  const C=new Float32Array(n);for(let i=0;i<n;i++){C[i]=cv(i);v[i]=Math.min(90,Math.sqrt(26/Math.max(C[i]*(1-.0052/Math.max(C[i],.006)),.0004)))}
  for(let p=0;p<2;p++){for(let i=n-1;i>=0;i--)v[i]=Math.min(v[i],Math.sqrt(v[(i+1)%n]**2+2*38*step));for(let i=0;i<n;i++){const u=v[i];v[(i+1)%n]=Math.min(v[(i+1)%n],Math.sqrt(u*u+2*Math.min(12,900/Math.max(u,1)-.0012*u*u)*step))}}
  const tm=new Float32Array(n+1);for(let i=0;i<n;i++)tm[i+1]=tm[i]+step/Math.max(12,v[i]);
  const names=(NAMES[T.id]||[]).map(([m,t,st])=>{const j=Math.round(m/step);if(st)return{i:j%n,t};let q=j,m2=-1;for(let i=j-Math.round(110/step);i<=j+110/step;i++){const w=(i+n)%n;if(C[w]>m2){m2=C[w];q=w}}return{i:q,t}});
  const cut=[0,Math.round(T.sectors[0]*n),Math.round(T.sectors[1]*n),n],seg=Math.max(2,Math.round(n/380)),S=[];
  for(let i=0;i<n;i+=seg){const j=Math.min(n,i+seg);S.push({i,j:j%n,m:(i+j)/2,s:i<cut[1]?0:i<cut[2]?1:2,z:0})}
  return{n,P,side,v,tm,names,cut,S,seg,rise}}

export function createTrackMap(canvas,{active=()=>true}={}){
  const g=canvas.getContext('2d');let M=null,raf=0,w=0,h=0,dpr=1,t0=0,cam=null;
  const proj=(p,yaw,o)=>{const c=Math.cos(yaw),s=Math.sin(yaw),x=p[0]*c-p[1]*s,y=p[0]*s+p[1]*c,cp=cam.cp,sp=cam.sp,d=3.1-(y*cp+p[2]*sp),f=3.1/d;o[0]=x*f;o[1]=(y*sp-p[2]*cp)*f;o[2]=f;return o};
  function fit(){w=canvas.clientWidth;h=canvas.clientHeight;if(!w||!h||!M)return;dpr=Math.min(devicePixelRatio||1,2);canvas.width=w*dpr;canvas.height=h*dpr;
    cam={cp:Math.cos(.72),sp:Math.sin(.72)};let best=null;const o=[0,0,0],px=w*.09+18,pt=h*.13+12,pb=h*.07+8;
    for(let q=0;q<36;q++){const yaw=q*Math.PI/18;let a=1/0,b=1/0,A=-1/0,B=-1/0;for(const e of[-.2,0,.2])for(let i=0;i<M.n;i+=6){for(const z of[M.P[i][2],0]){proj([M.P[i][0],M.P[i][1],z],yaw+e,o);a=Math.min(a,o[0]);A=Math.max(A,o[0]);b=Math.min(b,o[1]);B=Math.max(B,o[1])}}
      const s=Math.min((w-2*px)/(A-a),(h-pt-pb)/(B-b));if(!best||s>best.s*1.02)best={s,yaw,ox:w/2-(a+A)/2*s,oy:pt+(h-pt-pb)/2-(b+B)/2*s}}
    Object.assign(cam,best)}
  const X=o=>cam.ox+o[0]*cam.s,Y=o=>cam.oy+o[1]*cam.s;
  function draw(now){
    const t=(now-t0)/1000,grow=ease(cl(t/1.5,0,1)),yaw=cam.yaw+.2*Math.sin(t*.23)-.5*(1-ease(cl(t/1.9,0,1))),{P,n,S,cut}=M,o=[0,0,0],U=Math.max(.75,h/420);
    g.setTransform(dpr,0,0,dpr,0,0);g.clearRect(0,0,w,h);g.lineCap='round';g.lineJoin='round';
    const q=new Array(n);for(let i=0;i<n;i+=1)q[i]=null;const at=i=>q[i]||(q[i]=(()=>{const a=proj(P[i],yaw,[0,0,0]),b=proj([P[i][0],P[i][1],0],yaw,[0,0,0]);return{x:X(a),y:Y(a),f:a[2],gx:X(b),gy:Y(b)}})());
    // the floor: rings and spokes fading outwards, and a scan running out over it
    for(let r=1;r<=4;r++){g.beginPath();for(let k=0;k<=48;k++){const a=k/48*Math.PI*2;proj([Math.cos(a)*r*.36,Math.sin(a)*r*.36,0],yaw,o);k?g.lineTo(X(o),Y(o)):g.moveTo(X(o),Y(o))}g.strokeStyle=`rgba(170,195,235,${.13-.022*r})`;g.lineWidth=1;g.stroke()}
    g.beginPath();for(let k=0;k<12;k++){const a=k/12*Math.PI*2;proj([Math.cos(a)*.1,Math.sin(a)*.1,0],yaw,o);g.moveTo(X(o),Y(o));proj([Math.cos(a)*1.44,Math.sin(a)*1.44,0],yaw,o);g.lineTo(X(o),Y(o))}g.strokeStyle='rgba(170,195,235,.05)';g.stroke();
    {const r=(t*.32%1)*1.5;g.beginPath();for(let k=0;k<=48;k++){const a=k/48*Math.PI*2;proj([Math.cos(a)*r,Math.sin(a)*r,0],yaw,o);k?g.lineTo(X(o),Y(o)):g.moveTo(X(o),Y(o))}g.strokeStyle=`rgba(200,220,255,${.2*(1-r/1.5)})`;g.lineWidth=1.5;g.stroke()}
    const upto=n*grow,vis=S.filter(s=>s.i<upto);for(const s of vis){const a=at(s.i);s.z=a.f}
    vis.sort((a,b)=>a.z-b.z);
    // the car: where it is now, and how long ago it passed each point
    const lapT=M.tm[n],ct=Math.max(0,t-1.5)*1.9%lapT;let ci=0;{let a=0,b=n;while(b-a>1){const m=(a+b)>>1;M.tm[m]<=ct?a=m:b=m}ci=a}const cf=cl((ct-M.tm[ci])/(M.tm[ci+1]-M.tm[ci]),0,1),run=t>1.5;
    // the shadow of the road on the floor
    g.beginPath();for(let i=0;i<upto;i+=2){const a=at(i);i?g.lineTo(a.gx,a.gy):g.moveTo(a.gx,a.gy)}if(grow>=1)g.closePath();g.strokeStyle='rgba(0,0,0,.55)';g.lineWidth=9*U;g.stroke();
    // far to near: curtain, then the road above it
    for(const s of vis){const a=at(s.i),b=at(s.j),c=RGB[s.s],near=cl((s.z-.75)/.6,0,1);let ago=ct-M.tm[s.i];if(ago<0)ago+=lapT;const hot=run?Math.exp(-ago/2.2):0;
      g.globalCompositeOperation='lighter';
      const band=(k0,k1,al)=>{g.fillStyle=`rgba(${c},${al*grow})`;g.beginPath();g.moveTo(a.x+(a.gx-a.x)*k0,a.y+(a.gy-a.y)*k0);g.lineTo(b.x+(b.gx-b.x)*k0,b.y+(b.gy-b.y)*k0);g.lineTo(b.x+(b.gx-b.x)*k1,b.y+(b.gy-b.y)*k1);g.lineTo(a.x+(a.gx-a.x)*k1,a.y+(a.gy-a.y)*k1);g.fill()};
      band(0,.25,.34+.2*near+.45*hot);band(.25,.55,.19+.13*near+.25*hot);band(.55,1,.08+.06*near+.1*hot)}
    // the glow (whole paths, so that it never beads), then the road itself: a flat ribbon with a white line of light along it
    for(let s=0;s<3;s++){const i1=Math.min(cut[s+1],Math.floor(upto));if(i1<=cut[s])continue;g.beginPath();for(let i=cut[s];i<=i1;i++){const a=at(i%n);i===cut[s]?g.moveTo(a.x,a.y):g.lineTo(a.x,a.y)}
      g.lineCap='butt';for(const[lw,al]of[[30,.05],[20,.08],[12,.16]]){g.strokeStyle=`rgba(${RGB[s]},${al})`;g.lineWidth=lw*U;g.stroke()}}
    g.globalCompositeOperation='source-over';
    const strip=(i0,i1,half,fill)=>{const L=[],Rr=[];for(let i=i0;i<=i1;i++){const p=P[i%n],e=M.side[i%n];proj([p[0]+e[0]*half,p[1]+e[1]*half,p[2]],yaw,o);L.push(X(o),Y(o));proj([p[0]-e[0]*half,p[1]-e[1]*half,p[2]],yaw,o);Rr.push(X(o),Y(o))}
      g.beginPath();g.moveTo(L[0],L[1]);for(let i=2;i<L.length;i+=2)g.lineTo(L[i],L[i+1]);for(let i=Rr.length-2;i>=0;i-=2)g.lineTo(Rr[i],Rr[i+1]);g.closePath();g.fillStyle=fill;g.fill()};
    for(let s=0;s<3;s++){const i1=Math.min(cut[s+1],Math.floor(upto));if(i1>cut[s])strip(cut[s],i1,.0155,SEC[s])}
    if(upto>4)strip(0,Math.floor(upto),.0048,'rgba(255,255,255,.95)');
    if(grow<1){const a=at(Math.min(n-1,Math.floor(upto)));spark(a.x,a.y,15*U)}
    else{
      // start line
      {const a=at(0),b=at(3),l=Math.hypot(b.x-a.x,b.y-a.y)||1,ux=(b.x-a.x)/l,uy=(b.y-a.y)/l;for(let k=-3;k<3;k++){g.fillStyle=k&1?'#101216':'#fff';g.save();g.translate(a.x,a.y);g.transform(ux,uy,-uy,ux,0,0);g.fillRect(-2.6*U,k*3.4*U,5.2*U,3.4*U);g.restore()}}
      labels(at,U,cl((t-1.5)/.5,0,1));
      if(run){// the tail, then the car
        g.globalCompositeOperation='lighter';let px=null;for(let k=30;k>=0;k--){let tt=ct-k*.055;if(tt<0)tt+=lapT;let a=0,b=n;while(b-a>1){const m=(a+b)>>1;M.tm[m]<=tt?a=m:b=m}const f=cl((tt-M.tm[a])/(M.tm[a+1]-M.tm[a]),0,1),A=at(a),B=at((a+1)%n),x=A.x+(B.x-A.x)*f,y=A.y+(B.y-A.y)*f;
          if(px){const q2=1-k/30;g.strokeStyle=`rgba(255,255,255,${q2*q2})`;g.lineWidth=(1+6*q2)*U;g.beginPath();g.moveTo(px[0],px[1]);g.lineTo(x,y);g.stroke()}px=[x,y]}
        spark(px[0],px[1],24*U);g.globalCompositeOperation='source-over';
        const kmh=Math.round((M.v[ci]+(M.v[(ci+1)%n]-M.v[ci])*cf)*3.6);tag(px[0],px[1]+38*U,kmh+' km/h',U,1,'#e10600')}}
    g.globalCompositeOperation='source-over'}
  function spark(x,y,r){g.globalCompositeOperation='lighter';const G=g.createRadialGradient(x,y,0,x,y,r);G.addColorStop(0,'rgba(255,255,255,1)');G.addColorStop(.22,'rgba(255,255,255,.9)');G.addColorStop(.4,'rgba(255,120,90,.5)');G.addColorStop(1,'rgba(255,40,20,0)');g.fillStyle=G;g.beginPath();g.arc(x,y,r,0,7);g.fill();g.globalCompositeOperation='source-over'}
  function tag(x,y,text,U,al,bg){const fs=Math.max(11,12.5*U);g.globalAlpha=al;g.font=`800 ${fs}px -apple-system,"Reloaded UI","Segoe UI",Arial,sans-serif`;const tw=g.measureText(text).width,W=tw+fs*1.3,H=fs*1.75,l=cl(x-W/2,4,w-W-4),tp=cl(y-H,4,h-H-4);
    g.fillStyle=bg;g.beginPath();g.roundRect(l,tp,W,H,3);g.fill();g.fillStyle='#fff';g.textAlign='center';g.textBaseline='middle';g.fillText(text,l+W/2,tp+H/2+.5);g.globalAlpha=1;return[l,tp,W,H]}
  function labels(at,U,al){const used=[],hit=(l,t,W,H)=>used.some(r=>l<r[0]+r[2]+5&&l+W+5>r[0]&&t<r[1]+r[3]+4&&t+H+4>r[1]),fs=Math.max(11,12.5*U);g.font=`800 ${fs}px -apple-system,"Reloaded UI","Segoe UI",Arial,sans-serif`;
    for(const N of M.names){const a=at(N.i),W=g.measureText(N.t).width+fs*1.3,H=fs*1.75,l=cl(a.x-W/2,4,w-W-4);let up=24*U;while(up<120*U&&hit(l,a.y-up-H,W,H))up+=10*U;const t=Math.max(4,a.y-up-H);if(hit(l,t,W,H))continue;used.push([l,t,W,H]);
      g.globalAlpha=al;g.strokeStyle='rgba(255,255,255,.6)';g.lineWidth=1.2;g.beginPath();g.moveTo(a.x,a.y-4*U);g.lineTo(a.x,t+H);g.stroke();g.fillStyle='#fff';g.beginPath();g.arc(a.x,a.y,3*U,0,7);g.fill();tag(a.x,t+H,N.t,U,al,'rgba(10,12,17,.86)')}
    g.globalAlpha=1}
  function frame(now){raf=active()&&M?requestAnimationFrame(frame):0;if(M&&cam&&w)draw(now)}
  new ResizeObserver(()=>{if(M)fit()}).observe(canvas);
  return{set(d,T){M=d&&T?prepare(d,T):null;t0=performance.now();if(!M){g.setTransform(1,0,0,1,0,0);g.clearRect(0,0,canvas.width,canvas.height);return}fit();if(!raf)raf=requestAnimationFrame(frame)},
    wake(){if(M&&!raf)raf=requestAnimationFrame(frame)},at(sec){t0=performance.now()-sec*1000},stop(){cancelAnimationFrame(raf);raf=0},get model(){return M}}}
