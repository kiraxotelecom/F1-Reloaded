// Start-light gantries, one design per circuit (GANTRY below); a circuit without its own gets the plain truss in trackside.js.
//  - monza: bowed white lattice arch on tapered pylons, tricolour ribbon
//  - yas_marina: swept white portal under a diamond grid shell with light points, like the W Hotel
//  - bahrain: two sandstone wind towers carrying a red beam with the flag's white serrated edge (five points, five lights)
//  - marina_bay: double helix beam like the bridge on the bay, on two steel trees that light up at night
//  - mara_de_aris: two woven baskets that open into the crested crane's golden crown, a beam in black, yellow and red
//  - interlagos: white sails on leaning lattice masts like the pit roof, a beam in the black and white pavement pattern of Sao Paulo
//  - mexico: stepped pyramid feet, columns wound with marigolds, a beam hung with cut paper flags as on the Day of the Dead
//  - vegas: an old neon sign: marquee with running bulbs between two stepped pylons, the long diamond of the welcome sign and its red star on top
//  - spa: Ardennes timber framing on stone feet, a narrow slate roof along the top, black, yellow and red edge
// All share one light panel: five pods of four lamps with hoods; the lower two rows are the red start lights.
// Local axes: +x = left of travel, y up, -z faces the grid.
import{signText}from'../brand.js';
import * as THREE from 'three';
import{startU}from'../data/tracks.js';
import{mergeGeometries}from'../../lib/addons/utils/BufferGeometryUtils.js';

const V=(x,y,z)=>new THREE.Vector3(x,y,z),UP=V(0,1,0);
const std=(c,r=.5,m=0,o={})=>new THREE.MeshStandardMaterial({color:c,roughness:r,metalness:m,...o});
const lit=(c,k)=>std(new THREE.Color(c).multiplyScalar(.45),.4,0,{emissive:c,emissiveIntensity:k});

// collects geometry by material, one mesh each at the end
class Kit{
  constructor(){this.by=new Map()}
  add(mat,geo,x=0,y=0,z=0){if(x||y||z)geo.translate(x,y,z);geo=geo.index?geo.toNonIndexed():geo;(this.by.get(mat)||this.by.set(mat,[]).get(mat)).push(geo);return this}
  box(mat,w,h,d,x,y,z){return this.add(mat,new THREE.BoxGeometry(w,h,d),x,y,z)}
  rod(mat,a,b,r=.05,n=6){const d=b.clone().sub(a),L=d.length();const g=new THREE.CylinderGeometry(r,r,L,n);g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(UP,d.divideScalar(L)));return this.add(mat,g,(a.x+b.x)/2,(a.y+b.y)/2,(a.z+b.z)/2)}
  tube(mat,pts,r=.1,seg=40){return this.add(mat,new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts),seg,r,8,false))}
  // strip between two lines of points, text runs from the grid's left (+x) to right
  ribbon(mat,top,bot){const p=[],u=[],n=top.length-1;for(let i=0;i<n;i++){const A=top[i],B=top[i+1],C=bot[i],D=bot[i+1],a=i/n,b=(i+1)/n;for(const[q,s,t]of[[A,a,1],[C,a,0],[B,b,1],[B,b,1],[C,a,0],[D,b,0]]){p.push(q.x,q.y,q.z);u.push(s,t)}}
    const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(p,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(u,2));g.computeVertexNormals();return this.add(mat,g)}
  // a smooth body along a line in the x-y plane; size(t) = [half thickness, half depth]
  sweep(mat,pts,size,seg=72,n=18){const c=new THREE.CatmullRomCurve3(pts,false,'centripetal'),P=c.getSpacedPoints(seg),pos=[],uv=[],ix=[];
    P.forEach((p,i)=>{const a=P[Math.max(0,i-1)],b=P[Math.min(seg,i+1)],t=b.clone().sub(a).normalize(),nx=-t.y,ny=t.x,[h,d]=size(i/seg);
      for(let k=0;k<=n;k++){const q=k/n*Math.PI*2,s=Math.sign(Math.cos(q))*Math.abs(Math.cos(q))**.6*h,z=Math.sign(Math.sin(q))*Math.abs(Math.sin(q))**.6*d;pos.push(p.x+nx*s,p.y+ny*s,p.z+z);uv.push(i/seg,k/n)}});
    for(let i=0;i<seg;i++)for(let k=0;k<n;k++){const a=i*(n+1)+k,b=a+n+1;ix.push(a,b,a+1,b,b+1,a+1)}
    const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));g.setIndex(ix);g.computeVertexNormals();return this.add(mat,g)}
  build(g){for(const[m,L]of this.by){const q=new THREE.Mesh(mergeGeometries(L.map(x=>{for(const k of Object.keys(x.attributes))if(!/^(position|normal|uv)$/.test(k))x.deleteAttribute(k);return x})),m);q.castShadow=!m.transparent;q.receiveShadow=true;g.add(q)}}
}

function art(own,w,h,paint,o={}){const cv=document.createElement('canvas');cv.width=2048;cv.height=Math.max(64,Math.round(2048*h/w));paint(cv.getContext('2d'),cv.width,cv.height);
  const t=new THREE.CanvasTexture(cv);t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=8;own.push(t);return new THREE.MeshStandardMaterial({map:t,emissive:0xffffff,emissiveMap:t,emissiveIntensity:.35,roughness:.45,side:THREE.DoubleSide,...o})}
const words=(g,s,x,y,px,c,o='900',w=1e4)=>{g.font=`${o} ${Math.round(px)}px Arial,sans-serif`;g.fillStyle=c;g.textAlign='center';g.textBaseline='middle';signText(g,s,x,y,w)};

// ---------- the light panel ----------
const DX=1.02,ROW=.56;
function lights(K,own,g,cx,y,z,body,trim){
  const black=std(0x050506,.7),hood=std(0x0a0b0d,.5,.3,{side:THREE.DoubleSide});
  const cv=document.createElement('canvas');cv.width=cv.height=128;const c=cv.getContext('2d');c.fillStyle='#3a3a3a';c.fillRect(0,0,128,128);   // a lens made of small light points
  for(let r=0;r<8;r++)for(let k=0;k<Math.max(1,r*6);k++){const a=k/Math.max(1,r*6)*6.2832;c.fillStyle='#fff';c.beginPath();c.arc(64+Math.cos(a)*r*8,64+Math.sin(a)*r*8,3.1,0,7);c.fill()}
  const lt=new THREE.CanvasTexture(cv);lt.anisotropy=4;own.push(lt);
  const gc=document.createElement('canvas');gc.width=gc.height=64;const q=gc.getContext('2d'),gr=q.createRadialGradient(32,32,0,32,32,32);gr.addColorStop(0,'rgba(255,45,25,.9)');gr.addColorStop(1,'rgba(255,0,0,0)');q.fillStyle=gr;q.fillRect(0,0,64,64);const gt=new THREE.CanvasTexture(gc);own.push(gt);
  const H=ROW*4+.24;K.box(trim,DX*5+.34,.1,.5,cx,y+H/2+.1,z+.12);K.box(trim,DX*5+.34,.1,.5,cx,y-H/2-.1,z+.12);K.box(body,DX*5+.2,H*.62,.2,cx,y,z+.3);
  const off=std(0x17181a,.25,0,{map:lt}),lamps=[],glows=[],disc=()=>new THREE.CircleGeometry(.215,24).rotateY(Math.PI);
  for(let k=0;k<5;k++){const x=cx+(2-k)*DX;K.box(black,.8,H,.34,x,y,z+.1);K.box(body,.88,H+.04,.24,x,y,z+.2);
    const red=std(0x240404,.25,0,{map:lt,emissive:0xff0a04,emissiveMap:lt,emissiveIntensity:0}),two=[];
    for(let r=0;r<4;r++){const yy=y+(1.5-r)*ROW,ds=disc().translate(x,yy,z-.085);if(r<2)K.add(off,ds);else two.push(ds.toNonIndexed());
      K.add(hood,new THREE.CylinderGeometry(.245,.245,.3,20,1,true,Math.PI*.42,Math.PI*1.16).rotateX(-Math.PI/2).rotateZ(Math.PI/2),x,yy,z-.2);K.add(hood,new THREE.RingGeometry(.215,.255,24).rotateY(Math.PI),x,yy,z-.08)}
    g.add(new THREE.Mesh(mergeGeometries(two),red));lamps.push(red);
    const gm=new THREE.MeshBasicMaterial({map:gt,transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,opacity:0}),gl=new THREE.Mesh(new THREE.PlaneGeometry(1.5,1.9).rotateY(Math.PI),gm);gl.position.set(x,y-ROW,z-.4);g.add(gl);glows.push(gm)}
  return n=>{for(let i=0;i<5;i++){const on=i<n;lamps[i].emissiveIntensity=on?2.2:0;glows[i].opacity=on?.6:0}}}

// ---------- the designs: (kit, own, {L, R: x of the left and right foot, cx}) -> panel [y, z, body, trim] ----------
function monza(K,own,{L,R,cx}){
  const white=std(0xe9ebec,.38,.35),conc=std(0x8d8e8b,.9),green=std(0x0b7a3e,.45,.1),red=std(0xc4161c,.45,.1),W=L-R,H=8.1,rise=1.7,D=.75,hh=1.0;
  const y=u=>H+rise*(1-(2*u-1)**2),at=(u,dy,z)=>V(R+u*W,y(u)+dy,z),line=(dy,z,n=24)=>Array.from({length:n+1},(_,i)=>at(i/n,dy,z));
  for(const z of[-D,D])for(const dy of[0,hh*1.5])K.tube(white,line(dy,z),.1);
  const n=20;for(let i=0;i<=n;i++){const a=i/n,b=(i+1)/n;for(const z of[-D,D]){K.rod(white,at(a,0,z),at(a,hh*1.5,z),.045);if(i<n)K.rod(white,at(a,i%2?hh*1.5:0,z),at(b,i%2?0:hh*1.5,z),.045)}
    for(const dy of[0,hh*1.5]){K.rod(white,at(a,dy,-D),at(a,dy,D),.04);if(i<n)K.rod(white,at(a,dy,-D),at(b,dy,D),.035)}}
  // pylons: four legs drawn together at the foot
  for(const x of[R,L]){const s=x===L?-1:1,top=H+1.5,P=(q,t)=>V(x+(q[0]*(.16+.4*t)),.5+t*(top-.5),q[1]*(.2+.55*t)),Q=[[-1,-1],[1,-1],[1,1],[-1,1]];
    K.add(conc,new THREE.CylinderGeometry(.75,1,.7,8),x,.35,0);for(const q of Q)K.rod(white,P(q,0),P(q,1),.085,8);
    for(let i=0;i<8;i++)for(let k=0;k<4;k++)K.rod(white,P(Q[k],i/8),P(Q[(k+1)%4],(i+1)/8),.035);
    [green,white,red].forEach((m,i)=>K.box(m,.5,.42,1.0,x,1.3+i*.42,0));K.add(red,new THREE.SphereGeometry(.2,12,8),x,top+.25,0);K.rod(white,V(x,top-.2,0),V(x,top+.2,0),.06)}
  // the ribbon that follows the arch: name on dark blue-black, tricolour below
  const face=(name,c2)=>art(own,W-1.4,1.5,(g,w,h)=>{g.fillStyle='#0b1016';g.fillRect(0,0,w,h);const s=w/3;['#0b8a45','#f2f3f2','#d01a20'].forEach((c,i)=>{g.fillStyle=c;g.fillRect(i*s,h*.84,s+1,h*.16)});words(g,name,w/2,h*.43,h*.52,'#fff','italic 900');words(g,c2,w*.13,h*.43,h*.26,'#c9d0d6');words(g,c2,w*.87,h*.43,h*.26,'#c9d0d6')});
  const seg=(z,flip)=>{const T=[],B=[];for(let i=0;i<=30;i++){const u=.045+.91*(flip?i/30:1-i/30);T.push(at(u,hh*1.5-.02,z));B.push(at(u,.02,z))}return[T,B]};
  K.ribbon(face('KIRAVAULT','MONZA'),...seg(-D-.14,false));K.ribbon(face("LA' MARA",'MONZA'),...seg(D+.14,true));
  for(const s of[-1,1])K.rod(white,V(cx+s*1.9,H+1.5,0),V(cx+s*1.9,7.5,0),.07);
  return[6.25,-.15,std(0x1a1d21,.4,.5),white]}

function yas(K,own,{L,R,cx}){
  const white=std(0xe6e7ea,.28,.05),steel=std(0xaab0b8,.35,.6),glass=std(0x9fb4c0,.12,.2,{transparent:true,opacity:.22,side:THREE.DoubleSide,depthWrite:false}),dot=lit(0xe9d8ff,5),vio=lit(0x8a2cff,3.2),tq=lit(0x12d6d0,2.6);
  const W=L-R,top=9.5,pts=[V(R-.15,0,0),V(R-.45,3,0),V(R+.1,6.6,0),V(R+2.6,8.9,0),V(cx,top,0),V(L-2.6,8.9,0),V(L-.1,6.6,0),V(L+.45,3,0),V(L+.15,0,0)];
  const size=t=>{const m=Math.sin(Math.PI*t);return[.34+.24*(1-m),.55+.75*m]};K.sweep(white,pts,size,90);
  for(const x of[R-.15,L+.15])K.add(steel,new THREE.CylinderGeometry(.95,1.05,.22,20).scale(1,1,1.15),x,.11,0);
  // light line along the inside of the portal, front and back
  const crv=new THREE.CatmullRomCurve3(pts,false,'centripetal');for(const[z,m]of[[-1,vio],[1,tq]]){const Q=[];for(let i=2;i<=58;i++){const t=i/60,p=crv.getPointAt(t),d=crv.getTangentAt(t),[h,dd]=size(t);Q.push(V(p.x+d.y*(h*.93),p.y-d.x*(h*.93),z*dd*.62))}K.tube(m,Q,.045,110)}
  // grid shell above the beam
  const nx=16,nz=6,S=(i,k)=>{const u=i/nx,v=k/nz*2-1,b=Math.sin(Math.PI*u);return V(R-1.0+(W+2)*u,top-1.2+2.3*b**.7+.25*Math.sin(u*9)-v*1.15*b-.6*v*v*(.4+.6*b),v*(1.5+1.7*b))};
  for(let i=0;i<nx;i++)for(let k=0;k<nz;k++){if((i+k)%2===0){const c=[S(i,k),S(i+1,k+1)],e=[S(i+1,k),S(i,k+1)];K.rod(steel,...c,.04,5);if(i+1<nx||k)K.add(dot,new THREE.OctahedronGeometry(.11),c[0].x,c[0].y,c[0].z)}else{K.rod(steel,S(i+1,k),S(i,k+1),.04,5)}
    K.ribbon(glass,[S(i,k),S(i+1,k)],[S(i,k+1),S(i+1,k+1)])}
  for(const k of[0,nz]){const e=Array.from({length:nx+1},(_,i)=>S(i,k));K.tube(white,e,.08,60)}
  for(const u of[.22,.38,.62,.78]){const i=Math.round(u*nx),p=crv.getPointAt(u);for(const k of[1,5])K.rod(white,V(S(i,3).x,top-.35-(Math.abs(u-.5)>.2?.35:0),0),S(i,k),.055)}
  // screen under the beam
  const face=(a,b)=>art(own,W*.5,1.15,(g,w,h)=>{const q=g.createLinearGradient(0,0,w,0);q.addColorStop(0,b[0]);q.addColorStop(1,b[1]);g.fillStyle=q;g.fillRect(0,0,w,h);words(g,a,w/2,h*.54,h*.62,'#fff')},{emissiveIntensity:.55}),sw=W*.5;
  const f=face('KIRAVAULT',['#0b8f92','#0a9a5e']),bk=face('MINDSTRIKE',['#0b1f6e','#5a18b0']);K.box(white,sw+.24,1.38,.34,cx,8.22,0);K.add(f,new THREE.PlaneGeometry(sw,1.15).rotateY(Math.PI),cx,8.22,-.19);K.add(bk,new THREE.PlaneGeometry(sw,1.15),cx,8.22,.19);
  return[6.1,-.1,white,vio]}

function bahrain(K,own,{L,R,cx}){
  const W=L-R,sand=std(0xc9a878,.92),pale=std(0xe2cfa8,.85),deep=std(0x5a4128,.95),red=std(0xb0101f,.5,.05),white=std(0xeeeae2,.55),gold=lit(0xffb052,2.4),TH=11.6;
  for(const x of[R,L]){K.box(pale,2.0,.7,2.4,x,.35,0);const w=t=>1.35-.35*t;
    K.add(sand,new THREE.CylinderGeometry(.62*1.4142,.86*1.4142,TH-3.1,4,1).rotateY(Math.PI/4).toNonIndexed(),x,.7+(TH-3.1)/2,0);
    // the wind catcher: tall slots on every side between corner piers, flared cap
    const y0=TH-2.4;K.box(pale,1.62,.22,1.62,x,y0,0);K.box(deep,1.02,2.0,1.02,x,y0+1.1,0);
    for(const s of[-1,1])for(const t of[-1,1])K.box(sand,.26,2.0,.26,x+s*.56,y0+1.1,t*.56);
    for(const q of[-.19,.19])for(const s of[-1,1]){K.box(sand,.1,2.0,.12,x+q,y0+1.1,s*.58);K.box(sand,.12,2.0,.1,x+s*.58,y0+1.1,q)}
    K.box(gold,.9,.06,.9,x,y0+.16,0);K.box(pale,1.7,.24,1.7,x,y0+2.2,0);K.box(sand,1.4,.2,1.4,x,y0+2.42,0);for(const s of[-1,1])for(const t of[-1,1])K.add(pale,new THREE.ConeGeometry(.17,.5,4).rotateY(Math.PI/4),x+s*.68,y0+2.56,t*.68);
    for(const y of[2.6,4.6,6.6])K.box(pale,1.72-(y-2.6)*.055,.12,1.72-(y-2.6)*.055,x,y,0);
    for(const s of[-1,1])K.box(gold,.07,5.2,.07,x+(x===L?-1:1)*.86,3.9,s*.5)}
  // beam: red, with the flag's five white points along the top, and a carved screen below
  const H=8.35,BH=1.7,D=.55,x0=R+.75,w=W-1.5;K.box(red,w,BH,D*2-.1,cx,H,0);K.box(white,w,.14,D*2+.12,cx,H-BH/2-.05,0);K.box(gold,w,.05,.1,cx,H-BH/2-.15,-D);
  const face=(a,c)=>art(own,w,BH,(g,W2,h)=>{g.fillStyle='#b3122a';g.fillRect(0,0,W2,h);g.fillStyle='#f4f1ea';g.beginPath();for(const s of[0,1]){const m=q=>s?W2-q:q,d=W2*.13,e=W2*.045;g.moveTo(m(0),0);g.lineTo(m(d),0);for(let i=0;i<5;i++){g.lineTo(m(d+e),h*(i+.5)/5);g.lineTo(m(d),h*(i+1)/5)}g.lineTo(m(0),h);g.closePath()}g.fill();words(g,a,W2/2,h*.53,h*.5,'#fff','900',W2*.6);words(g,c,W2*.068,h*.53,h*.2,'#a30f25','900',W2*.11);words(g,c,W2*.932,h*.53,h*.2,'#a30f25','900',W2*.11)});
  K.add(face('KIRAVAULT','BAHRAIN'),new THREE.PlaneGeometry(w,BH).rotateY(Math.PI),cx,H,-D);K.add(face('MINDSTRIKE','BAHRAIN'),new THREE.PlaneGeometry(w,BH),cx,H,D);
  // parapet of stepped merlons
  const n=Math.floor(w/1.25);for(let i=0;i<n;i++){const x=x0+w*(i+.5)/n;K.box(white,.8,.22,.5,x,H+BH/2+.11,0);K.box(white,.46,.22,.42,x,H+BH/2+.33,0);K.box(white,.2,.2,.34,x,H+BH/2+.53,0)}
  for(const s of[-1,1])K.box(red,.14,.7,.14,cx+s*2,7.3,.05);
  return[5.95,-.15,std(0x2a2320,.5,.3),white]}

function marina(K,own,{L,R,cx}){
  const steel=std(0xc4c9d0,.3,.7),white=std(0xeceef1,.35,.15),dark=std(0x23262c,.5,.4),conc=std(0x9a9a97,.9),leaf=std(0x1d4a24,.95),pink=lit(0xff2f8e,2.6),vio=lit(0x7a35ff,2.8),dot=lit(0xfff1d8,5);
  const W=L-R,Y=9.75,H0=.98,TU=3.25,at=(u,ph,r,s=1)=>{const a=s*u*TU*Math.PI*2+ph;return V(R+u*W,Y+Math.cos(a)*r,Math.sin(a)*r)},n=132;
  // the beam: two strands one way, one inside the other way round, tied together by struts and rings
  for(const[ph,r,s,m,q]of[[0,H0,1,steel,.1],[Math.PI,H0,1,steel,.1],[.8,H0*.66,-1,white,.06],[.8+Math.PI,H0*.66,-1,white,.06]])K.tube(m,Array.from({length:n+1},(_,i)=>at(i/n,ph,r,s)),q,n*2);
  for(let i=0;i<=52;i++){const u=i/52;K.rod(steel,at(u,0,H0),at(u,.8,H0*.66,-1),.028,5);K.rod(steel,at(u,Math.PI,H0),at(u,.8+Math.PI,H0*.66,-1),.028,5);if(i%2)for(const ph of[0,Math.PI]){const p=at(u,ph,H0+.11);K.add(dot,new THREE.OctahedronGeometry(.06),p.x,p.y,p.z)}}
  for(let i=1;i<14;i++)K.add(white,new THREE.TorusGeometry(H0*.83,.03,5,28).rotateY(Math.PI/2),R+W*i/14,Y,0);
  K.rod(dark,V(R,Y,0),V(L,Y,0),.09,8);
  // the trees: a slim trunk that opens into a crown of steel ribs
  for(const x of[R,L]){const top=12.1,rad=y=>.27+.16*Math.max(0,1-y/1.6)+1.75*Math.pow(Math.max(0,(y-7.2)/(top-7.2)),2.1),N=14,P=(k,y,g=0)=>{const a=k/N*Math.PI*2;return V(x+Math.cos(a)*(rad(y)+g),y,Math.sin(a)*(rad(y)+g))};
    K.add(conc,new THREE.CylinderGeometry(.52,.6,.5,16),x,.25,0);K.add(white,new THREE.CylinderGeometry(.2,.24,10.6,12),x,5.6,0);
    for(let k=0;k<N;k++){const pt=[];for(let i=0;i<=18;i++)pt.push(P(k,.45+(top-.45)*i/18));K.tube(k%2?pink:vio,pt,.027,30);
      const e=P(k,top),f=a=>V(x+Math.cos((k+a)/N*Math.PI*2)*(rad(top)+.42),top+.22,Math.sin((k+a)/N*Math.PI*2)*(rad(top)+.42));K.rod(steel,e,f(-.42),.022,5);K.rod(steel,e,f(.42),.022,5);K.add(dot,new THREE.OctahedronGeometry(.055),e.x,e.y,e.z)}
    for(const y of[2.4,4.4,6.4,8.4,9.8,10.9,11.7])K.add(steel,new THREE.TorusGeometry(rad(y)+.01,.03,5,32).rotateX(Math.PI/2),x,y,0);
    for(let i=0;i<46;i++){const a=i*2.4,y=.8+(i*.137%1)*5.6;K.add(leaf,new THREE.IcosahedronGeometry(.1+.05*(i%3),0).scale(1,1.5,1),x+Math.cos(a)*.25,y,Math.sin(a)*.25)}
    K.add(steel,new THREE.CylinderGeometry(H0+.12,H0+.12,.16,28).rotateZ(Math.PI/2),x+(x===L?-1:1)*.55,Y,0)}
  // the board under the beam, in the flag's red and white
  const bw=W*.56,BH=1.2,by=8.02,face=(a,b)=>art(own,bw,BH,(g,w,h)=>{g.fillStyle='#d3142b';g.fillRect(0,0,w,h);g.fillStyle='#f6f6f6';g.fillRect(0,h*.86,w,h*.14);
      const m=(x)=>{g.fillStyle='#fff';g.beginPath();g.arc(x,h*.43,h*.25,0,7);g.fill();g.fillStyle='#d3142b';g.beginPath();g.arc(x+h*.1,h*.43,h*.23,0,7);g.fill();g.fillStyle='#fff';for(let i=0;i<5;i++){const q=i*1.2566-1.5708,cx_=x+h*.2+Math.cos(q)*h*.12,cy=h*.43+Math.sin(q)*h*.12;g.beginPath();for(let j=0;j<10;j++){const r=h*(j%2?.018:.045),t=j*.6283-1.5708;g[j?'lineTo':'moveTo'](cx_+Math.cos(t)*r,cy+Math.sin(t)*r)}g.fill()}};
      m(h*.55);m(w-h*.75);words(g,a,w/2,h*.45,h*.56,'#fff','900',w*.5);words(g,b,w*.2,h*.45,h*.2,'#ffd9dc','900',w*.14);words(g,b,w*.8,h*.45,h*.2,'#ffd9dc','900',w*.14)},{emissiveIntensity:.5});
  K.box(dark,bw+.2,BH+.18,.3,cx,by,0);K.add(face('KIRAVAULT','SINGAPORE'),new THREE.PlaneGeometry(bw,BH).rotateY(Math.PI),cx,by,-.17);K.add(face('MINDSTRIKE','SINGAPORE'),new THREE.PlaneGeometry(bw,BH),cx,by,.17);
  for(const q of[-.42,-.14,.14,.42])K.rod(steel,V(cx+q*bw,by+BH/2,0),V(cx+q*bw,Y-.1,0),.05,6);
  return[5.98,-.1,dark,steel]}

// Spa: glued oak beams with steel joints like the half-timbered houses of the Ardennes
function spa(K,own,{L,R,cx}){
  const oak=std(0x8b6a44,.8),oakD=std(0x5e4328,.85),steel=std(0x2b2f33,.45,.6),stone=std(0x7d7970,.95),stoneD=std(0x5d5a53,.95),slate=std(0x30343b,.7),white=std(0xe8e6df,.7),warm=lit(0xffc27a,2.2);
  const W=L-R,Y0=7.55,Y1=9.45,D=.62,n=12,X=i=>R+W*i/n;
  // truss: two sides, crossed braces in every bay as in a timber-framed wall
  for(const z of[-D,D]){for(const y of[Y0,Y1])K.box(oak,W+1.5,.3,.24,cx,y,z);
    for(let i=0;i<=n;i++){K.box(oak,.2,Y1-Y0,.2,X(i),(Y0+Y1)/2,z);for(const y of[Y0,Y1])K.box(steel,.42,.34,.03,X(i),y,z+Math.sign(z)*.125)}
    for(let i=0;i<n;i++){const d=.13;for(const[a,b]of[[Y0,Y1],[Y1,Y0]]){const p=V(X(i)+.08,a,z),q=V(X(i+1)-.08,b,z),v=q.clone().sub(p),L_=v.length();K.add(oakD,new THREE.BoxGeometry(L_,d,.1).rotateZ(Math.atan2(v.y,v.x)),(p.x+q.x)/2,(p.y+q.y)/2,z*.93)}}}
  for(let i=0;i<=n;i++)for(const y of[Y0,Y1])K.box(oakD,.14,.16,D*2,X(i),y,0);
  // slate roof: steep, with gables at the ends and rows of slates
  const HR=1.55,ov=.52,rw=D+ov,pitch=Math.atan2(HR,rw),sl=Math.hypot(HR,rw);for(const s of[-1,1])for(let k=0;k<5;k++){const t=(k+.5)/5;K.add(slate,new THREE.BoxGeometry(W+2.7,.07,sl/5+.09).rotateX(s*(pitch-.05)),cx,Y1+.12+HR*(1-t)+.03,s*rw*t)}
  K.box(steel,W+2.8,.1,.2,cx,Y1+HR+.18,0);
  for(const x of[R-1.12,L+1.12]){const g=new THREE.BufferGeometry(),y=Y1+.1,P=[[x,y,-rw+.1],[x,y,rw-.1],[x,y+HR-.12,0]],b=P.map(p=>[p[0]+(x<cx?.1:-.1),p[1],p[2]]),v=[...P,P[0],P[2],P[1],...b,b[0],b[2],b[1]].flat();g.setAttribute('position',new THREE.Float32BufferAttribute(v,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(new Array(24).fill(0),2));g.computeVertexNormals();K.add(white,g);
    const o=x+(x<cx?-.05:.05);K.box(oakD,.1,.16,rw*2-.2,o,y+.06,0);K.box(oakD,.1,HR-.15,.14,o,y+HR/2-.05,0);for(const s of[-1,1])K.rod(oakD,V(o,y+.05,s*(rw-.15)),V(o,y+HR-.12,0),.075,6)}
  // feet: rough stone, then two pairs of oak posts that lean together, with braces under the beam
  for(const[x,o]of[[R,-1],[L,1]]){K.box(stone,1.5,1.0,2.0,x,.4,0);K.box(stoneD,1.7,.14,2.2,x,.95,0);for(let r=0;r<3;r++)for(let k=0;k<4;k++)K.box((r+k)%3?stone:stoneD,.06,.24,.42,x-o*.76,.17+r*.3,-.72+k*.48+(r%2?.08:-.04));
    for(const z of[-1,1])for(const u of[-1,1]){const a=V(x+u*.42,1,z*.72),b=V(x+u*.30,Y0,z*D),v=b.clone().sub(a),g=new THREE.BoxGeometry(.24,v.length(),.24);g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(UP,v.clone().normalize()));K.add(oak,g,(a.x+b.x)/2,(a.y+b.y)/2,(a.z+b.z)/2);K.box(steel,.32,.4,.32,a.x,1.2,a.z)}
    for(let i=0;i<4;i++){const y0=1.4+i*1.5,y1=y0+1.35,s=i%2?1:-1;for(const u of[-1,1])K.rod(oakD,V(x+u*.38,y0,-s*.66),V(x+u*.36,y1,s*.62),.07,6);K.box(oakD,.8,.14,1.36,x,y1+.07,0)}
    for(const z of[-D,D])K.rod(oak,V(x-o*.35,5.7,z),V(x-o*2.0,Y0-.1,z),.12,8);
    K.box(warm,.12,.3,.12,x-o*.5,3.2,-.9);K.box(steel,.18,.06,.18,x-o*.5,3.4,-.9)}
  // the board on the truss
  const bw=W*.62,BH=1.5,by=(Y0+Y1)/2,face=(a,b)=>art(own,bw,BH,(g,w,h)=>{g.fillStyle='#0d3b2a';g.fillRect(0,0,w,h);['#0c0c0c','#fdda24','#ef3340'].forEach((c,i)=>{g.fillStyle=c;g.fillRect(i*w/3,h*.88,w/3+1,h*.12)});words(g,a,w/2,h*.36,h*.46,'#fff','900',w*.7);words(g,b,w/2,h*.73,h*.18,'#cfe3d6','700',w*.7)});
  K.box(steel,bw+.16,BH+.14,.1,cx,by,-D-.2);K.box(steel,bw+.16,BH+.14,.1,cx,by,D+.2);K.add(face('KIRAVAULT','SPA-FRANCORCHAMPS'),new THREE.PlaneGeometry(bw,BH).rotateY(Math.PI),cx,by,-D-.26);K.add(face("LA' MARA",'SPA-FRANCORCHAMPS'),new THREE.PlaneGeometry(bw,BH),cx,by,D+.26);
  for(const s of[-1,1])K.box(oak,.18,.75,.18,cx+s*1.9,7.25,0);
  return[5.85,-.1,steel,oak]}

// Mara de Aris: baskets as they are woven in Uganda, the crane's crown on top
function crane(g,x,y,r,f=1){   // head of a grey crowned crane, looking left (f 1) or right (-1)
  g.save();g.translate(x,y);g.scale(f,1);g.lineCap='round';g.strokeStyle='#f3b91c';g.lineWidth=r*.045;for(let i=0;i<15;i++){const a=-2.55+i*.135,q=r*(.92+.08*(i%2));g.beginPath();g.moveTo(r*.12,-r*.2);g.lineTo(r*.12+Math.cos(a+.75)*q,-r*.2+Math.sin(a+.75)*q);g.stroke();g.fillStyle='#ffe08a';g.beginPath();g.arc(r*.12+Math.cos(a+.75)*q,-r*.2+Math.sin(a+.75)*q,r*.035,0,7);g.fill()}
  g.fillStyle='#8f979f';g.beginPath();g.moveTo(r*.05,r*.1);g.quadraticCurveTo(r*.62,r*.3,r*.34,r*1.05);g.lineTo(r*.86,r*1.05);g.quadraticCurveTo(r*.92,r*.2,r*.3,-r*.18);g.fill();
  g.fillStyle='#0b0c0e';g.beginPath();g.ellipse(-r*.04,-r*.12,r*.34,r*.22,-.12,0,7);g.fill();g.fillStyle='#f7f7f5';g.beginPath();g.ellipse(r*.12,-r*.02,r*.19,r*.17,0,0,7);g.fill();g.fillStyle='#d01a1a';g.beginPath();g.ellipse(r*.2,-r*.13,r*.1,r*.05,-.3,0,7);g.fill();g.beginPath();g.ellipse(-r*.02,r*.2,r*.07,r*.12,.2,0,7);g.fill();
  g.fillStyle='#2b2e33';g.beginPath();g.moveTo(-r*.3,-r*.18);g.lineTo(-r*.82,r*.02);g.lineTo(-r*.26,r*.04);g.fill();g.fillStyle='#e9f3fb';g.beginPath();g.arc(-r*.02,-r*.13,r*.055,0,7);g.fill();g.fillStyle='#000';g.beginPath();g.arc(-r*.02,-r*.13,r*.026,0,7);g.fill();g.restore()}
function mara(K,own,{L,R,cx}){
  const cv=document.createElement('canvas');cv.width=1024;cv.height=1024;{const g=cv.getContext('2d'),C=['#dcc08a','#2a1a12','#b9521d','#e4cb98','#8c1d16','#e2a126'];const n=8,bh=1024/12;
    for(let k=-2;k<14;k++){g.fillStyle=C[((k%6)+6)%6];g.beginPath();for(let i=0;i<=n*2;i++)g.lineTo(i*1024/(n*2),k*bh+(i%2?bh*.95:0));for(let i=n*2;i>=0;i--)g.lineTo(i*1024/(n*2),(k+1)*bh+1+(i%2?bh*.95:0));g.fill()}
    for(let y=0;y<1024;y+=13){g.fillStyle='rgba(0,0,0,.28)';g.fillRect(0,y,1024,3);g.fillStyle='rgba(255,240,210,.10)';g.fillRect(0,y+5,1024,3);for(let x=(y/13%2)*6;x<1024;x+=12){g.fillStyle='rgba(0,0,0,.13)';g.fillRect(x,y+3,2,10)}}}
  const wt=new THREE.CanvasTexture(cv);wt.colorSpace=THREE.SRGBColorSpace;wt.wrapS=wt.wrapT=THREE.RepeatWrapping;wt.anisotropy=8;own.push(wt);
  const weave=std(0xffffff,.82,0,{map:wt}),gold=std(0xd9a11e,.32,.65),dark=std(0x17181b,.5,.4),conc=std(0x8f8a80,.92),blk=std(0x0d0d0f,.5),yel=std(0xf4c80a,.5),red=std(0xc51316,.5),W=L-R,Y=8.75,BH=1.75,D=.62;
  for(const x of[R,L]){const o=x===L?1:-1,X=x+o*.35;
    K.add(conc,new THREE.CylinderGeometry(1.05,1.2,.6,24),X,.3,0);
    const pr=[[.80,.6],[.66,2],[.60,3.6],[.64,5.4],[.80,7.2],[1.05,8.7],[1.34,9.9]].map(p=>new THREE.Vector2(...p)),lt=new THREE.LatheGeometry(new THREE.SplineCurve(pr).getPoints(28),32);{const u=lt.attributes.uv;for(let i=0;i<u.count;i++)u.setXY(i,u.getX(i)*2,u.getY(i)*3)}K.add(weave,lt,X,0,0);
    for(const[r,y]of[[.83,.66],[1.37,9.9]])K.add(gold,new THREE.TorusGeometry(r,.06,8,36).rotateX(Math.PI/2),X,y,0);K.add(dark,new THREE.CircleGeometry(1.33,32).rotateX(-Math.PI/2),X,9.86,0);
    // the crown: fine golden feathers that spread, each with a bright tip
    for(let i=0;i<44;i++){const a=i*2.39996,q=Math.sqrt((i+.5)/44),e=1.45-q*.95,l=2.5+.25*(i%3),A=V(X+Math.cos(a)*.28*q,9.85,Math.sin(a)*.28*q),B=V(X+Math.cos(a)*Math.cos(e)*l,9.85+Math.sin(e)*l,Math.sin(a)*Math.cos(e)*l);K.rod(gold,A,B,.022,5);K.add(gold,new THREE.IcosahedronGeometry(.065,1),B.x,B.y,B.z)}}
  // the beam: a slim box, the flag's colours above and below the name
  const x0=R+.2,w=W-.4;K.box(dark,w,BH,D*2-.06,cx,Y,0);for(const[m,y,h]of[[blk,BH/2+.27,.18],[yel,BH/2+.09,.18],[red,-BH/2-.09,.18]])K.box(m,w,h,D*2+.1,cx,Y+y,0);
  const n=Math.floor(w/.62);for(let i=0;i<n;i++)for(const z of[-D-.02,D+.02]){const a=x0+w*i/n,b=x0+w*(i+1)/n,g=new THREE.BufferGeometry(),y=Y-BH/2-.18,P=[a,y,z,b,y,z,(a+b)/2,y-.42,z],q=[...P,...P.slice(0,3),...P.slice(6),...P.slice(3,6)];g.setAttribute('position',new THREE.Float32BufferAttribute(q,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(new Array(12).fill(0),2));g.computeVertexNormals();K.add([blk,yel,red][i%3],g)}
  const face=a=>art(own,w,BH,(g,W2,h)=>{g.fillStyle='#0c0d10';g.fillRect(0,0,W2,h);for(const s of[0,1]){const x=q=>s?W2-q:q;['#0c0c0c','#fcdc04','#d90000'].forEach((c,i)=>{g.fillStyle=c;g.beginPath();g.moveTo(x(W2*.17+i*h*.3),0);g.lineTo(x(W2*.17+i*h*.3+h*.3),0);g.lineTo(x(W2*.17+i*h*.3-h*.15),h);g.lineTo(x(W2*.17+i*h*.3-h*.45),h);g.fill()});crane(g,x(W2*.085),h*.62,h*.4,s?-1:1)}
    words(g,a,W2/2,h*.43,h*.5,'#fff','900',W2*.44);words(g,'MARA DE ARIS  ·  KAMPALA',W2/2,h*.82,h*.17,'#f6cf2b','700',W2*.44)});
  K.add(face('KIRAVAULT'),new THREE.PlaneGeometry(w,BH).rotateY(Math.PI),cx,Y,-D-.02);K.add(face("LA' MARA"),new THREE.PlaneGeometry(w,BH),cx,Y,D+.02);
  for(const s of[-1,1])K.box(dark,.12,.9,.12,cx+s*2,7.45,0);
  return[5.95,-.15,dark,gold]}

// Interlagos: the white sails and leaning masts of the pit roof, the pavement of Sao Paulo on the beam
function paulista(g,x0,w,h){   // black and white paving stones in stepped shapes
  g.fillStyle='#f1f0ea';g.fillRect(x0,0,w,h);const s=h/2,n=Math.ceil(w/s)+1;g.save();g.beginPath();g.rect(x0,0,w,h);g.clip();g.fillStyle='#121316';
  for(let r=0;r<2;r++)for(let i=-1;i<n;i++){const x=x0+i*s+(r?s/2:0),y=r*s;g.beginPath();g.moveTo(x,y);g.lineTo(x+s*.5,y);g.lineTo(x+s*.5,y+s*.25);g.lineTo(x+s*.75,y+s*.5);g.lineTo(x+s*.5,y+s*.75);g.lineTo(x+s*.5,y+s);g.lineTo(x,y+s);g.lineTo(x,y+s*.75);g.lineTo(x+s*.25,y+s*.5);g.lineTo(x,y+s*.25);g.fill()}
  g.strokeStyle='rgba(120,118,110,.22)';g.lineWidth=1;for(let q=0;q<w/9;q++){g.beginPath();g.moveTo(x0+q*9,0);g.lineTo(x0+q*9,h);g.stroke()}for(let q=0;q<h/9;q++){g.beginPath();g.moveTo(x0,q*9);g.lineTo(x0+w,q*9);g.stroke()}g.restore()}
function interlagos(K,own,{L,R,cx}){
  const white=std(0xf1f1ee,.5,.1),steel=std(0x9aa0a6,.4,.6),dark=std(0x17191c,.5,.4),conc=std(0x9a978f,.92),gr=std(0x009c3b,.5),ye=std(0xffcf00,.5),bl=std(0x0b2f8a,.5),sail=std(0xf6f6f2,.7,0,{side:THREE.DoubleSide}),W=L-R,Y=8.7,BH=1.7,D=.6;
  // masts: three-sided lattice, leaning out, held back by cables
  const T_=[];for(const[x,o]of[[R,-1],[L,1]]){
    K.add(conc,new THREE.CylinderGeometry(.95,1.1,.55,20),x+o*.1,.27,0);const A=V(x+o*.1,.5,0),B=V(x+o*.95,13.1,0),rd=t=>.62-.5*t,P=(k,t)=>{const a=k*2.0944+(o>0?0:Math.PI);return A.clone().lerp(B,t).add(V(Math.cos(a)*rd(t),0,Math.sin(a)*rd(t)))},n=13;
    for(let k=0;k<3;k++){K.rod(white,P(k,0),P(k,1),.075,8);for(let i=0;i<n;i++){K.rod(white,P(k,i/n),P((k+1)%3,(i+1)/n),.032,5);K.rod(white,P(k,i/n),P((k+1)%3,i/n),.028,5)}}
    K.add(ye,new THREE.SphereGeometry(.17,14,10),B.x,B.y+.08,0);T_.push(B);
    for(const z of[-1.75,1.75])K.rod(steel,B,V(x+o*1.7,.3,z),.022,5)}
  // the beam
  K.box(dark,W+.7,BH,D*2-.08,cx,Y,0);for(const[m,y,h]of[[gr,BH/2+.08,.16],[ye,-BH/2-.06,.12],[bl,-BH/2-.17,.10]])K.box(m,W+.7,h,D*2+.08,cx,Y+y,0);
  const face=(a,b)=>art(own,W+.7,BH,(g,w,h)=>{g.fillStyle='#0b0d10';g.fillRect(0,0,w,h);const p=w*.215;paulista(g,0,p,h);paulista(g,w-p,p,h);for(const s of[0,1]){const X=q=>s?w-q:q;['#009c3b','#ffcf00'].forEach((c,i)=>{g.fillStyle=c;g.beginPath();g.moveTo(X(p-h*.05+i*h*.2),0);g.lineTo(X(p+h*.18+i*h*.2),0);g.lineTo(X(p-h*.12+i*h*.2),h);g.lineTo(X(p-h*.35+i*h*.2),h);g.fill()})}
    words(g,a,w/2,h*.42,h*.5,'#fff','900',w*.42);words(g,b,w/2,h*.82,h*.17,'#ffcf00','700',w*.42)});
  K.add(face('KIRAVAULT','INTERLAGOS  ·  S\u00c3O PAULO'),new THREE.PlaneGeometry(W+.7,BH).rotateY(Math.PI),cx,Y,-D-.01);K.add(face("LA' MARA",'INTERLAGOS  ·  S\u00c3O PAULO'),new THREE.PlaneGeometry(W+.7,BH),cx,Y,D+.01);
  // four sails over the beam: high at the masts, scalloped along both edges
  const N=4,nu=12,nv=12,X0=R-.35,bw=(W+.7)/N,top=Y+BH/2,pos=[],uv=[],idx=[],pt=(u,v)=>{const q=u*N,f=q-Math.floor(q),w=Math.pow(Math.abs(2*f-1),2.1),z=v*2-1,az=Math.abs(z),lip=1.55+.3*(1-w)*0-.35*(1-w);return[X0+u*(W+.7),top+.55+(1.55+1.05*w)*(1-Math.pow(az,1.35))+(.42*(1-w))*az,z*(lip+.25*w)]};
  for(let i=0;i<=N*nu;i++)for(let j=0;j<=nv;j++){pos.push(...pt(i/(N*nu),j/nv));uv.push(i/nu,j/nv)}for(let i=0;i<N*nu;i++)for(let j=0;j<nv;j++){const a=i*(nv+1)+j;idx.push(a,a+1,a+nv+1,a+1,a+nv+2,a+nv+1)}
  const sg=new THREE.BufferGeometry();sg.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));sg.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));sg.setIndex(idx);sg.computeVertexNormals();K.add(sail,sg);
  for(let i=0;i<=N;i++){const x=X0+bw*i,h=top+3.35;K.rod(white,V(x,top,0),V(x,h,0),.07,8);for(const z of[-1.75,1.75]){K.rod(steel,V(x,h,0),V(x,top+.6,z),.018,4);K.rod(white,V(x,top-.05,z*.35),V(x,top+.56,z),.04,6)}if(i<N)K.rod(steel,V(x,h,0),V(x+bw,h,0),.018,4)}
  K.rod(steel,T_[0],V(X0,top+3.35,0),.022,4);K.rod(steel,T_[1],V(X0+bw*N,top+3.35,0),.022,4);
  for(const s of[-1,1])K.box(dark,.12,.95,.12,cx+s*2,7.35,0);
  return[5.92,-.12,dark,gr]}

// Mexico City: stepped stone feet, marigolds round the columns, cut paper flags along the beam
export function picado(g,x,y,w,h,c,k){   // one flag of cut paper: scalloped foot, a flower or a smiling skull, small holes
  g.save();g.beginPath();g.moveTo(x,y);g.lineTo(x+w,y);g.lineTo(x+w,y+h*.86);const n=6;for(let i=n;i>0;i--)g.quadraticCurveTo(x+w*(i-.5)/n,y+h*1.12,x+w*(i-1)/n,y+h*.86);g.closePath();g.fillStyle=c;g.fill();g.globalCompositeOperation='destination-out';
  const X=x+w/2,Y=y+h*.43,r=Math.min(w,h)*.27,dot=(a,b,q)=>{g.beginPath();g.arc(a,b,q,0,7);g.fill()};
  if(k%2){for(let i=0;i<8;i++){const a=i*Math.PI/4;g.beginPath();g.ellipse(X+Math.cos(a)*r*.68,Y+Math.sin(a)*r*.68,r*.36,r*.17,a,0,7);g.fill()}dot(X,Y,r*.16)}
  else{for(const s of[-1,1])dot(X+s*r*.38,Y-r*.12,r*.25);g.beginPath();g.moveTo(X,Y+r*.14);g.lineTo(X-r*.11,Y+r*.4);g.lineTo(X+r*.11,Y+r*.4);g.fill();for(let i=-3;i<4;i++)g.fillRect(X+i*r*.19-r*.05,Y+r*.62-Math.abs(i)*r*.05,r*.1,r*.27);g.lineWidth=r*.09;g.beginPath();g.arc(X,Y,r*1.22,.95,2.2,true);g.stroke()}
  for(let i=0;i<9;i++){const a=x+w*(i+.5)/9;dot(a,y+h*.075,w*.02);dot(a,y+h*.80,w*.024)}for(let i=0;i<5;i++)for(const s of[.07,.93])dot(x+w*s,y+h*(.2+i*.12),w*.022);g.restore()}
export const PAPER=['#e4007c','#ff8a00','#00a19a','#7b2d8b','#ffc400','#0a8f4a'];
function mexico(K,own,{L,R,cx}){
  const stone=std(0x4b4844,.94),stone2=std(0x5d5952,.92),dark=std(0x141417,.55,.35),pink=std(0xe4007c,.55),gold=std(0xf2a900,.4,.4),leaf=std(0x1d5a2a,.8),mar=[std(0xff8a00,.85),std(0xffa416,.85),std(0xf26a00,.85)],W=L-R,Y=8.7,BH=1.65,D=.62;
  for(const x of[R,L]){const o=x===L?1:-1,X=x+o*.35;
    [[2.5,.5],[2.06,.5],[1.64,.5],[1.24,.5]].forEach(([w,h],i)=>{const y=.25+i*.5;K.box(i%2?stone2:stone,w,h,w,X,y,0);K.box(i===3?gold:pink,w+.02,.05,w+.02,X,y+.235,0)});   // steps, each with a painted edge
    for(const z of[-1,1])for(let i=0;i<3;i++)K.box(gold,.2,.2,.03,X+(i-1)*.52,.26,z*1.26);
    K.add(dark,new THREE.CylinderGeometry(.30,.36,7.9,20),X,5.9,0);
    // garlands of marigolds wound round the column, thick at the foot and the head
    const N=230;for(let i=0;i<N;i++){const t=i/N,a=t*Math.PI*2*6.5,y=2.15+t*7.5,r=.40+.05*Math.sin(i*1.7),q=.125+.03*((i*7)%3)/2;K.add(mar[i%3],new THREE.DodecahedronGeometry(q,0).rotateY(i),X+Math.cos(a)*r,y,Math.sin(a)*r);if(i%6===0)K.add(leaf,new THREE.ConeGeometry(.08,.3,4).rotateZ(1.3).rotateY(-a),X+Math.cos(a)*(r+.08),y-.1,Math.sin(a)*(r+.08))}
    for(const[y,r,n]of[[2.12,.62,26],[9.95,.66,30]])for(let i=0;i<n;i++){const a=i*2.39996,q=Math.sqrt((i+.5)/n)*r;K.add(mar[i%3],new THREE.DodecahedronGeometry(.17,0).rotateY(i),X+Math.cos(a)*q,y+(r-q)*.55,Math.sin(a)*q)}}
  // the beam
  const w=W-.2;K.box(dark,w,BH,D*2-.06,cx,Y,0);K.box(pink,w,.12,D*2+.08,cx,Y+BH/2+.06,0);K.box(gold,w,.08,D*2+.08,cx,Y-BH/2-.04,0);
  for(let i=0,n=Math.floor(w/.3);i<n;i++)for(const z of[-D,D])K.add(mar[i%3],new THREE.DodecahedronGeometry(.115,0).rotateY(i),R+.1+w*(i+.5)/n,Y+BH/2+.18+.05*Math.sin(i*.9),z);
  const face=a=>art(own,w,BH,(g,W2,h)=>{const q=g.createLinearGradient(0,0,W2,0);q.addColorStop(0,'#3a0a3c');q.addColorStop(.3,'#140f16');q.addColorStop(.7,'#140f16');q.addColorStop(1,'#3a0a3c');g.fillStyle=q;g.fillRect(0,0,W2,h);
    for(const s of[0,1])for(let i=0;i<3;i++){const x=W2*(.045+i*.062),X=s?W2-x:x,r=h*(.30-.035*i),y=h*.5;for(const[k,c,m]of[[1,'#f26a00',18],[.76,'#ff9a10',14],[.5,'#ffc23c',10]]){g.fillStyle=c;for(let j=0;j<m;j++){const a=j*Math.PI*2/m+i;g.beginPath();g.ellipse(X+Math.cos(a)*r*k*.72,y+Math.sin(a)*r*k*.72,r*k*.36,r*k*.2,a,0,7);g.fill()}}g.fillStyle='#8a3c00';g.beginPath();g.arc(X,y,r*.14,0,7);g.fill()}
    words(g,a,W2/2,h*.42,h*.52,'#fff','900',W2*.46);words(g,'CIUDAD DE M\u00c9XICO',W2/2,h*.82,h*.18,'#ffb52e','700',W2*.46)});
  K.add(face('KIRAVAULT'),new THREE.PlaneGeometry(w,BH).rotateY(Math.PI),cx,Y,-D-.02);K.add(face("LA' MARA"),new THREE.PlaneGeometry(w,BH),cx,Y,D+.02);
  // cut paper under the beam, on both sides of the lights
  const side=(w-6.4)/2;if(side>1){const FH=1.05,n=Math.max(3,Math.round(side/.95)),mk=off=>{const cv=document.createElement('canvas');cv.width=1024;cv.height=Math.round(1024*FH/side);const g=cv.getContext('2d');for(let i=0;i<n;i++)picado(g,i*1024/n+6,3,1024/n-12,cv.height*.9,PAPER[(i+off)%6],i+off);const t=new THREE.CanvasTexture(cv);t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=8;own.push(t);return std(0xffffff,.85,0,{map:t,emissive:0xffffff,emissiveMap:t,emissiveIntensity:.22,alphaTest:.5,side:THREE.DoubleSide})};
    [[R+.1+side/2+.35,0],[L-.1-side/2-.35,3]].forEach(([x,o])=>{const m=mk(o);for(const z of[-D+.05,D-.05]){const G=new THREE.PlaneGeometry(side-.7,FH,24,3).rotateY(Math.PI),p=G.attributes.position;for(let i=0;i<p.count;i++)p.setZ(i,Math.sin(p.getX(i)*3.1+z)*.05*(.5-p.getY(i)));K.add(m,G,x,Y-BH/2-.1-FH/2,z)}})}
  for(const s of[-1,1])K.box(dark,.12,.9,.12,cx+s*2,7.4,0);
  return[5.95,-.15,dark,pink]}
// Las Vegas: marquee with running bulbs, the diamond of the welcome sign on top, a star over each pylon
function star8(r,q,n=8){const s=new THREE.Shape();for(let i=0;i<n*2;i++){const a=i*Math.PI/n+Math.PI/2,k=i%2?q:i%4?r*.62:r;s[i?'lineTo':'moveTo'](Math.cos(a)*k,Math.sin(a)*k)}s.closePath();return s}
function vegas(K,own,{L,R,cx}){
  const dark=std(0x0c0d16,.5,.35),navy=std(0x151a3c,.5,.3),chrome=std(0x9a9fae,.3,.8),pink=lit(0xff1478,2.1),cyan=lit(0x12c8ff,1.9),red=lit(0xff1a14,2.0),gold=lit(0xffb02e,1.9),A=lit(0xffd38a,2.4),B=lit(0xffd38a,.5),W=L-R,Y=8.7,BH=1.65,D=.62,w=W-.2;
  let k=0;const run=setInterval(()=>{k^=1;A.emissiveIntensity=k?.5:2.4;B.emissiveIntensity=k?2.4:.5},380);own.push({dispose(){clearInterval(run)}});
  const bulb=(x,y,z,i,r=.062)=>K.add(i%2?A:B,new THREE.SphereGeometry(r,7,5),x,y,z);
  for(const x of[R,L]){const o=x===L?1:-1,X=x+o*.3;
    K.box(navy,1.7,.5,1.7,X,.25,0);K.box(chrome,1.74,.07,1.74,X,.52,0);
    K.box(dark,1.05,10.4,1.05,X,5.7,0);                                             // the pylon, a fin of light on each edge
    for(const z of[-1,1]){K.box(pink,.07,9.6,.07,X-o*.47,5.7,z*.545);K.box(cyan,.07,8.6,.07,X+o*.47,5.2,z*.545);for(let i=0;i<24;i++)bulb(X,1.2+i*.39,z*.56,i)}
    [[1.5,10.9,.22],[1.15,11.22,.2],[.8,11.5,.18]].forEach(([a,y,h],i)=>K.box(i%2?gold:chrome,a,h,a,X,y,0));
    for(const z of[-.10,.10])K.add(z<0?red:gold,new THREE.ExtrudeGeometry(star8(1.0,.24),{depth:.07,bevelEnabled:false}),X,12.6,z-.035);K.rod(chrome,V(X,11.5,0),V(X,12.1,0),.05)}
  K.box(dark,w,BH,D*2-.06,cx,Y,0);K.box(pink,w,.09,D*2+.10,cx,Y+BH/2+.07,0);K.box(cyan,w,.09,D*2+.10,cx,Y-BH/2-.05,0);
  const face=a=>art(own,w,BH,(g,Q,h)=>{const q=g.createLinearGradient(0,0,Q,0);q.addColorStop(0,'#3a0636');q.addColorStop(.28,'#0a0b1c');q.addColorStop(.72,'#0a0b1c');q.addColorStop(1,'#07304a');g.fillStyle=q;g.fillRect(0,0,Q,h);
    // the four suits at the ends
    const S=h*.25;['\u2665','\u2660','\u2666','\u2663'].forEach((c,i)=>{for(const s of[0,1]){const x=Q*(.05+i*.052);g.font=`700 ${h*.52}px Arial,sans-serif`;g.textAlign='center';g.textBaseline='middle';g.fillStyle=i%2?'#f4f1ff':'#ff2a50';g.fillText(c,s?Q-x:x,h*.53)}});
    words(g,a,Q/2,h*.44,h*.52,'#fff','900',Q*.42);words(g,'LAS VEGAS  \u00b7  NEVADA',Q/2,h*.83,h*.17,'#ffc64a','700',Q*.42)});
  K.add(face('KIRAVAULT'),new THREE.PlaneGeometry(w,BH).rotateY(Math.PI),cx,Y,-D-.02);K.add(face("LA' MARA"),new THREE.PlaneGeometry(w,BH),cx,Y,D+.02);
  for(let i=0,n=Math.floor(w/.36);i<n;i++)for(const z of[-D-.03,D+.03])for(const y of[BH/2-.09,-BH/2+.09])bulb(R+.1+w*(i+.5)/n,Y+y,z,i,.055);
  // the long diamond
  const DW=5.2,DH=1.75,DY=Y+BH/2+DH+.25,dm=(a,b)=>{const s=new THREE.Shape();s.moveTo(-a,0);s.quadraticCurveTo(-a*.35,b*.92,0,b);s.quadraticCurveTo(a*.35,b*.92,a,0);s.quadraticCurveTo(a*.35,-b*.92,0,-b);s.quadraticCurveTo(-a*.35,-b*.92,-a,0);return s};
  K.add(gold,new THREE.ExtrudeGeometry(dm(DW,DH),{depth:.34,bevelEnabled:false,curveSegments:16}),cx,DY,-.17);
  const sign=()=>art(own,DW*2,DH*2,(g,Q,h)=>{const X=Q/2,y=h/2;g.fillStyle='#ffb02e';g.fillRect(0,0,Q,h);g.fillStyle='#fbf7ec';g.beginPath();g.moveTo(Q*.045,y);g.quadraticCurveTo(Q*.34,h*.10,X,h*.055);g.quadraticCurveTo(Q*.66,h*.10,Q*.955,y);g.quadraticCurveTo(Q*.66,h*.90,X,h*.945);g.quadraticCurveTo(Q*.34,h*.90,Q*.045,y);g.fill();
    words(g,'WELCOME TO',X,h*.27,h*.105,'#1746b8','700',Q*.3);words(g,'LAS VEGAS',X,h*.52,h*.27,'#e01824','900',Q*.6);words(g,'NEVADA',X,h*.755,h*.105,'#1746b8','700',Q*.3)});
  const sh=dm(DW,DH),fl=(ry)=>{const G=new THREE.ShapeGeometry(sh,16),p=G.attributes.position,u=G.attributes.uv;for(let i=0;i<p.count;i++)u.setXY(i,p.getX(i)/(2*DW)+.5,p.getY(i)/(2*DH)+.5);return ry?G.rotateY(Math.PI):G};
  K.add(sign(),fl(true),cx,DY,-.19);K.add(sign(),fl(false),cx,DY,.19);
  for(let i=0;i<46;i++){const P=sh.getPointAt(i/46);for(const z of[-.21,.21])bulb(cx+P.x*.975,DY+P.y*.965,z,i,.06)}
  for(const x of[-1.9,1.9])K.rod(chrome,V(cx+x,Y+BH/2,0),V(cx+x,DY-DH*.72,0),.09);
  K.rod(chrome,V(cx,DY+DH,0),V(cx,DY+DH+.5,0),.05);K.add(red,new THREE.ExtrudeGeometry(star8(.95,.22),{depth:.16,bevelEnabled:false}),cx,DY+DH+.95,-.08);
  for(const s of[-1,1])K.box(dark,.12,.9,.12,cx+s*2,7.4,0);
  return[5.95,-.15,dark,pink]}
const GANTRY={vegas,mexico,monza,yas_marina:yas,bahrain,marina_bay:marina,spa,mara_de_aris:mara,interlagos};
export const hasGantry=id=>!!GANTRY[id];
export function buildGantry(T,id=T.info.id){
  const g=new THREE.Group(),K=new Kit(),own=[];g.name='start-gantry';const s=startU(T),p=T.pts[s],a=T.ang(s),y0=(T.__surfY&&T.__surfY(p[0],p[1],T.elev[s]))??T.elev[s];
  const q=T.info.grid&&T.info.grid.foot||2.6,L=T.wl[s]+q,R=-(T.wr[s]+(T.info.grid&&T.info.grid.footR||q)),cx=(L+R)/2,[y,z,body,trim]=GANTRY[id](K,own,{L,R,cx}),set=lights(K,own,g,cx,y,z,body,trim);K.build(g);
  g.position.set(p[0],y0,p[1]);g.rotation.y=-a+Math.PI/2;
  return{group:g,update(R){let n=0;if(R.state==='count'&&!(R.intro>0)){n=Math.max(0,Math.min(5,Math.ceil((3.2-R.cdown)/.56)));if(R.cdown<=.25)n=0}set(n)},set,
    dispose(){own.forEach(t=>t.dispose())}}}
