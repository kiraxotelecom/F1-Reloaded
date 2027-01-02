// Trackside life (PLAN Phase M stage 5): the start-light gantry over the grid and waving flags in the grandstands.
import{signText}from'../brand.js';
import * as THREE from 'three';
import{mergeGeometries}from'../../lib/addons/utils/BufferGeometryUtils.js';
import{startU}from'../data/tracks.js';
import{hasGantry,buildGantry}from'./gantries.js';

// ---------- start-light gantry ----------
// F1-style gantry over the painted start line: tapered steel columns on concrete plinths with red LED strips, a lattice
// truss beam with sponsor panels on both faces, and a central light cluster (5 columns x 4 lamps with black bezels;
// the top two rows are the red start lights, lit one column at a time with the HUD lights and all out at the start).
function banner(text,w,h,red=true){const cv=document.createElement('canvas');cv.width=2048;cv.height=Math.round(2048*h/w);const c=cv.getContext('2d');
  const g=c.createLinearGradient(0,0,0,cv.height);g.addColorStop(0,'#16181e');g.addColorStop(1,'#08090c');c.fillStyle=g;c.fillRect(0,0,cv.width,cv.height);
  if(red){c.fillStyle='#e10600';c.fillRect(0,0,cv.width,cv.height*0.07);c.fillRect(0,cv.height*0.93,cv.width,cv.height*0.07)}
  c.font=`italic 900 ${Math.round(cv.height*0.52)}px Arial`;c.fillStyle='#ffffff';c.textAlign='center';c.textBaseline='middle';signText(c,text,cv.width/2,cv.height*0.53);
  const t=new THREE.CanvasTexture(cv);t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=8;return t}
// the start line, the 22 boxes behind it and a chequered finish line, where the circuit's start and finish are apart
// (info.grid.line); mat: the circuit's white road paint
export function paintGrid(T,mat){const G=T.info.grid,pos=[],nor=[],uv=[],step=T.step;
  const pt=(m,o)=>{const u=m/step,i=Math.floor(u),f=u-i,a=T.M(i),b=T.M(i+1),p=T.pts[a],q=T.pts[b],n=T.nrm(a),x=p[0]+(q[0]-p[0])*f+n[0]*o,z=p[1]+(q[1]-p[1])*f+n[1]*o,e=T.elev[a];return[x,((T.__surfY&&T.__surfY(x,z,e))??e)+.018,z]};
  const quad=(m0,m1,o0,o1)=>{let A=pt(m0,o0),B=pt(m0,o1),C=pt(m1,o1),D=pt(m1,o0);if((B[2]-A[2])*(C[0]-A[0])-(B[0]-A[0])*(C[2]-A[2])<0)[B,D]=[D,B];for(const p of[A,B,C,A,C,D]){pos.push(...p);nor.push(0,1,0);uv.push(0,0)}};
  const s=startU(T),L=s*step;quad(L,L+.4,-T.wl[s],T.wr[s]);
  for(let k=0;k<22;k++){const m=G.line-(G.first+k*G.gap)+3,o=(k%2?-1:1)*G.side*G.lane;quad(m,m+.2,o-1.3,o+1.3);for(const w of[-1.45,1.3])quad(m-1.6,m+.2,o+w,o+w+.15)}   // the front of the box 3 m ahead of the car's middle
  const q=.5,n=Math.floor((T.wl[0]+T.wr[0])/q);for(let r=0;r<3;r++)for(let i=r%2;i<n;i+=2)quad(r*q,(r+1)*q,-T.wl[0]+i*q,-T.wl[0]+(i+1)*q);
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setAttribute('normal',new THREE.Float32BufferAttribute(nor,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
  const o=new THREE.Mesh(g,mat);o.name='grid-paint';o.receiveShadow=true;return{group:o,dispose(){g.dispose()}}}
// takes the portal at track sample u out of the model's merged portals (names starting with 'bridges')
export function dropPortal(root,T,u){const p=T.pts[u],a=T.ang(u),n=T.nrm(u),c=Math.cos(a),s=Math.sin(a),v=new THREE.Vector3();root.updateMatrixWorld(true);
  root.traverse(o=>{if(!o.isMesh||!/^bridges/.test(o.name))return;const g=o.geometry,P=g.attributes.position,I=g.index,N=I?I.count:P.count,keep=[];
    for(let t=0;t<N;t+=3){let x=0,z=0;const q=[0,1,2].map(j=>I?I.getX(t+j):t+j);for(const k of q){v.fromBufferAttribute(P,k).applyMatrix4(o.matrixWorld);x+=v.x/3;z+=v.z/3}
      if(Math.abs((x-p[0])*c+(z-p[1])*s)>6||Math.abs((x-p[0])*n[0]+(z-p[1])*n[1])>20)keep.push(...q)}
    if(keep.length<N){o.geometry=g.clone();o.geometry.setIndex(keep)}})}
export function buildStartGantry(T){
  if(hasGantry(T.info.id))return buildGantry(T);   // the circuit's own design
  const g=new THREE.Group();g.name='start-gantry';const own=[];
  const p=T.pts[0],a=T.ang(0),wl=T.wl[0]+2.6,wr=T.wr[0]+2.6,y0=(T.__surfY&&T.__surfY(p[0],p[1],T.elev[0]))??T.elev[0];
  const steel=new THREE.MeshStandardMaterial({color:0x30343c,roughness:0.35,metalness:0.85}),dark=new THREE.MeshStandardMaterial({color:0x0b0c0f,roughness:0.45,metalness:0.3});
  const concrete=new THREE.MeshStandardMaterial({color:0x8e8f8c,roughness:0.9}),led=new THREE.MeshStandardMaterial({color:0x200000,emissive:0xff1a10,emissiveIntensity:1.6});
  const span=wl+wr,cx=(wr-wl)/2,H=8.6,BH=1.7,BD=1.3;
  // columns: concrete plinth, tapered steel column, LED strip on the track-facing side
  for(const x of[-wl,wr]){
    const pl=new THREE.Mesh(new THREE.BoxGeometry(1.6,0.6,1.8),concrete);pl.position.set(x,0.3,0);g.add(pl);
    const col=new THREE.Mesh(new THREE.CylinderGeometry(0.42,0.6,H,4,1).rotateY(Math.PI/4),steel);col.position.set(x,0.6+H/2-0.3,0);g.add(col);
    const strip=new THREE.Mesh(new THREE.BoxGeometry(0.06,H-1.6,0.12),led);strip.position.set(x+(x<0?0.48:-0.48),0.6+H/2-0.6,-0.55);g.add(strip)}
  // lattice truss: four chords, verticals and diagonals on the front and back faces, and across the top
  const chord=new THREE.CylinderGeometry(0.11,0.11,span+0.8,8).rotateZ(Math.PI/2),rod=new THREE.CylinderGeometry(0.045,0.045,1,6);
  for(const yy of[H-BH/2,H+BH/2])for(const zz of[-BD/2,BD/2]){const c=new THREE.Mesh(chord,steel);c.position.set(cx,yy,zz);g.add(c)}
  const put=(x1,y1,z1,x2,y2,z2)=>{const m=new THREE.Mesh(rod,steel),d=new THREE.Vector3(x2-x1,y2-y1,z2-z1);m.scale.y=d.length();m.position.set((x1+x2)/2,(y1+y2)/2,(z1+z2)/2);
    m.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),d.normalize());g.add(m)};
  const bay=1.4,x0=cx-span/2-0.4;
  for(let x=x0;x<x0+span+0.8-0.01;x+=bay){const x2=Math.min(x+bay,x0+span+0.8);
    for(const zz of[-BD/2,BD/2]){put(x,H-BH/2,zz,x,H+BH/2,zz);put(x,H-BH/2,zz,x2,H+BH/2,zz)}
    put(x,H+BH/2,-BD/2,x,H+BH/2,BD/2);put(x,H+BH/2,-BD/2,x2,H+BH/2,BD/2)}
  // sponsor panels on both faces (own brands)
  const tFront=banner('RELOADED  ·  KIRAVAULT',span,1.5),tBack=banner('LA\u2019MARA  ·  IMAGE | MOTION',span,1.5);own.push(tFront,tBack);
  for(const[tex,zz,ry]of[[tFront,-BD/2-0.14,Math.PI],[tBack,BD/2+0.14,0]]){const pn=new THREE.Mesh(new THREE.PlaneGeometry(span-1.2,1.5),new THREE.MeshStandardMaterial({map:tex,roughness:0.35,metalness:0.1}));
    pn.position.set(cx,H,zz);pn.rotation.y=ry;g.add(pn)}
  // light cluster: housing, five columns of four lamps (bezel + lens), small amber light bar above
  const HY=H-BH/2-1.55;
  const hs=new THREE.Mesh(new THREE.BoxGeometry(5.1,2.5,0.55),dark);hs.position.set(cx,HY,-0.1);g.add(hs);
  for(const dx of[-1.6,1.6]){const hang=new THREE.Mesh(new THREE.BoxGeometry(0.12,1.0,0.12),steel);hang.position.set(cx+dx,H-BH/2-0.3,-0.1);g.add(hang)}
  const lensG=new THREE.CircleGeometry(0.19,28),bezG=new THREE.RingGeometry(0.19,0.27,28),bezel=new THREE.MeshStandardMaterial({color:0x1d2026,roughness:0.25,metalness:0.8});
  const lamps=[];
  for(let k=0;k<5;k++){const x=cx+(2-k)*0.92,colLamps=[];   // seen from the grid, column 0 is on the left
    const sh=new THREE.Mesh(new THREE.BoxGeometry(0.7,2.25,0.08),new THREE.MeshStandardMaterial({color:0x050506,roughness:0.6}));sh.position.set(x,HY,-0.4);g.add(sh);
    for(let r=0;r<4;r++){const y=HY+0.78-r*0.52,isRed=r<2;
      const m=new THREE.MeshStandardMaterial({color:isRed?0x1a0303:0x0c0c0c,emissive:isRed?0xff0000:0x000000,emissiveIntensity:0,roughness:0.15,metalness:0.0});
      const l=new THREE.Mesh(lensG,m);l.position.set(x,y,-0.45);l.rotation.y=Math.PI;g.add(l);
      const b=new THREE.Mesh(bezG,bezel);b.position.set(x,y,-0.445);b.rotation.y=Math.PI;g.add(b);
      if(isRed)colLamps.push(m)}
    lamps.push(colLamps)}
  // red glow card behind each lit column (reads from far away and blooms)
  const glowTex=(()=>{const cv=document.createElement('canvas');cv.width=cv.height=64;const c=cv.getContext('2d');const gr=c.createRadialGradient(32,32,0,32,32,32);
    gr.addColorStop(0,'rgba(255,40,20,0.9)');gr.addColorStop(1,'rgba(255,0,0,0)');c.fillStyle=gr;c.fillRect(0,0,64,64);const t=new THREE.CanvasTexture(cv);return t})();own.push(glowTex);
  const glows=lamps.map((_,k)=>{const sp=new THREE.Mesh(new THREE.PlaneGeometry(1.3,1.6),new THREE.MeshBasicMaterial({map:glowTex,transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,opacity:0}));
    sp.position.set(cx+(2-k)*0.92,HY+0.52,-0.5);sp.rotation.y=Math.PI;g.add(sp);return sp.material});
  // place it: local x across the track, local -z faces the grid
  g.position.set(p[0],y0,p[1]);g.rotation.y=-a+Math.PI/2;
  g.traverse(o=>{if(o.isMesh&&!o.material.transparent){o.castShadow=true;o.receiveShadow=true}});
  return{group:g,update(R){
    let n=0;if(R.state==='count'&&!(R.intro>0)){n=Math.max(0,Math.min(5,Math.ceil((3.2-R.cdown)/0.56)));if(R.cdown<=0.25)n=0}
    lamps.forEach((col,i)=>{const on=i<n;col.forEach(m=>{m.emissiveIntensity=on?1.25:0});glows[i].opacity=on?0.55:0})},
    dispose(){own.forEach(t=>t.dispose())}};
}

// ---------- pit entry ----------
// white bollards with orange bands along the split between the track and the pit entry (info.pitEntry.path: [sample,
// lateral] points, + = right of travel; the track's width ends at the same line), plus a PIT IN board where it starts
export function buildPitEntry(T){
  const P=T.info.pitEntry&&T.info.pitEntry.path;if(!P)return null;
  const latAt=i=>{for(let q=0;q<P.length-1;q++)if(i>=P[q][0]&&i<=P[q+1][0])return P[q][1]+(P[q+1][1]-P[q][1])*(i-P[q][0])/(P[q+1][0]-P[q][0]);return null};
  const g=new THREE.Group();g.name='pit-entry';const white=new THREE.MeshStandardMaterial({color:0xf2f2f0,roughness:0.5}),orange=new THREE.MeshStandardMaterial({color:0xff6a00,roughness:0.5,emissive:0x331000});
  const body=new THREE.CylinderGeometry(0.11,0.13,0.9,12),band=new THREE.CylinderGeometry(0.115,0.115,0.16,12);
  // (no bollards along the split: the pit entry is open, cars turn in across the painted line)
  const cv=document.createElement('canvas');cv.width=256;cv.height=192;const c=cv.getContext('2d');c.fillStyle='#0e2a8a';c.fillRect(0,0,256,192);c.strokeStyle='#fff';c.lineWidth=10;c.strokeRect(8,8,240,176);
  c.fillStyle='#fff';c.font='900 64px Arial';c.textAlign='center';c.fillText('PIT',128,90);c.font='900 44px Arial';c.fillText('IN →',128,158);
  const tex=new THREE.CanvasTexture(cv);tex.colorSpace=THREE.SRGBColorSpace;
  const k=T.M(P[0][0]-4),p=T.pts[k],n=T.nrm(k),x=p[0]+n[0]*(P[0][1]+2.5),z=p[1]+n[1]*(P[0][1]+2.5),y=(T.__surfY&&T.__surfY(x,z,T.elev[k]))??T.elev[k];
  const post=new THREE.Mesh(new THREE.CylinderGeometry(0.06,0.06,2.4,8),white);post.position.set(x,y+1.2,z);
  const sign=new THREE.Mesh(new THREE.PlaneGeometry(1.3,0.98),new THREE.MeshStandardMaterial({map:tex,roughness:0.5,side:THREE.DoubleSide}));sign.position.set(x,y+2.6,z);sign.rotation.y=-T.ang(k)-Math.PI/2;
  if(T.id!=='monza')g.add(post,sign);g.traverse(o=>{if(o.isMesh)o.castShadow=true});
  return{group:g,dispose(){tex.dispose()}};
}

// ---------- crowd flags ----------
// Hand-held flags waved above the model's crowd cards: Italian tricolours mostly, some red and some in the sponsors'
// colours. One instanced, vertex-animated mesh.
export function plantFlags(root,names,T,kind){
  if(kind)return standFlags(root,names,T,FLAGS[kind]);
  const set=new Set(names),spots=[],v=new THREE.Vector3(),w=new THREE.Vector3();root.updateMatrixWorld(true);
  let seed=777;const rnd=()=>(seed=(seed*16807)%2147483647)/2147483647;
  root.traverse(o=>{if(!o.isMesh||!set.has(o.material.name))return;const pos=o.geometry.attributes.position,ix=o.geometry.index;const nt=(ix?ix.count:pos.count)/3;
    for(let t=0;t<nt;t+=2){if(rnd()>0.32)continue;   // one card in ~6 gets a flag
      const ids=[0,1,2].map(k=>ix?ix.getX(t*3+k):t*3+k);let mnY=1e9,mxY=-1e9;w.set(0,0,0);
      for(const id of ids){v.fromBufferAttribute(pos,id).applyMatrix4(o.matrixWorld);w.add(v);mnY=Math.min(mnY,v.y);mxY=Math.max(mxY,v.y)}
      w.multiplyScalar(1/3);spots.push([w.x+(rnd()-0.5)*1.5,mxY+0.2,w.z+(rnd()-0.5)*1.5])}});
  if(!spots.length)return null;
  // where the crowd is, for the sound (sfx.js crowdNear): the spots binned on a 25 m grid, [x, z, count]
  {const bins=new Map();for(const s of spots){const k=Math.round(s[0]/25)+','+Math.round(s[2]/25),b=bins.get(k);if(b){b[0]+=s[0];b[1]+=s[2];b[2]++}else bins.set(k,[s[0],s[2],1])}
   T.crowd=[...bins.values()].map(b=>[b[0]/b[2],b[1]/b[2],b[2]])}
  // flag designs in a 4-cell atlas
  const cv=document.createElement('canvas');cv.width=512;cv.height=128;const c=cv.getContext('2d');
  const cell=(i,f)=>{c.save();c.translate(i*128,0);f();c.restore()};
  cell(0,()=>{c.fillStyle='#009246';c.fillRect(0,0,43,128);c.fillStyle='#f1f2f1';c.fillRect(43,0,42,128);c.fillStyle='#ce2b37';c.fillRect(85,0,43,128)});
  cell(1,()=>{c.fillStyle='#d40000';c.fillRect(0,0,128,128);c.fillStyle='#ffd400';c.fillRect(0,100,128,10)});
  cell(2,()=>{c.fillStyle='#0e2a6b';c.fillRect(0,0,128,128);c.fillStyle='#3fd0c9';c.fillRect(0,46,128,36)});
  cell(3,()=>{for(let y=0;y<4;y++)for(let x=0;x<4;x++){c.fillStyle=(x+y)%2?'#111':'#f4f4f4';c.fillRect(x*32,y*32,32,32)}});
  const tex=new THREE.CanvasTexture(cv);tex.colorSpace=THREE.SRGBColorSpace;
  const geo=new THREE.PlaneGeometry(1.8,1.15,8,2).translate(0.9,0,0);   // the pole edge at x=0
  const des=new Float32Array(spots.length),ph=new Float32Array(spots.length);
  const mat=new THREE.MeshStandardMaterial({map:tex,side:THREE.DoubleSide,roughness:0.8});
  const U={uT:{value:0}};
  mat.onBeforeCompile=sh=>{Object.assign(sh.uniforms,U);
    sh.vertexShader=sh.vertexShader.replace('#include <common>','#include <common>\nuniform float uT;attribute float des;attribute float ph;')
      .replace('#include <uv_vertex>','#include <uv_vertex>\nvMapUv=vec2((uv.x+des)/4.0,uv.y);')
      .replace('#include <begin_vertex>',`#include <begin_vertex>
  {float k=position.x/1.8;transformed.z+=sin(uT*5.5+ph+position.x*3.2)*0.22*k;transformed.y+=sin(uT*4.1+ph)*0.08*k;   // cloth wave from the pole
   float sw=sin(uT*2.3+ph*1.7)*0.55;float cs=cos(sw),sn=sin(sw);transformed.xz=mat2(cs,-sn,sn,cs)*transformed.xz;}  // the fan waves it`)};
  mat.customProgramCacheKey=()=>'crowd-flag';
  const mesh=new THREE.InstancedMesh(geo,mat,spots.length),m4=new THREE.Matrix4(),q=new THREE.Quaternion(),up=new THREE.Vector3(0,1,0);
  spots.forEach((s,i)=>{const r=rnd();des[i]=r<0.6?0:r<0.8?1:r<0.93?2:3;ph[i]=rnd()*6.28;
    // face the track (nearest centreline point)
    let bi=0,bd=1e18;for(let k=0;k<T.N;k+=3){const p=T.pts[k],d=(p[0]-s[0])**2+(p[1]-s[2])**2;if(d<bd){bd=d;bi=k}}
    const yaw=Math.atan2(T.pts[bi][0]-s[0],T.pts[bi][1]-s[2]);q.setFromAxisAngle(up,yaw+Math.PI/2);
    m4.compose(new THREE.Vector3(...s),q,new THREE.Vector3(1,1,1));mesh.setMatrixAt(i,m4)});
  geo.setAttribute('des',new THREE.InstancedBufferAttribute(des,1));geo.setAttribute('ph',new THREE.InstancedBufferAttribute(ph,1));
  mesh.computeBoundingSphere();mesh.onBeforeRender=()=>{U.uT.value=performance.now()/1000};mesh.name='crowd-flags';
  return{group:mesh,count:spots.length,dispose(){tex.dispose()}};
}

// flags over whole grandstands (one seating slope per stand, no crowd cards): held up on short poles among the seats.
// designs: [share, painter(g, w, h)]
const bars=(...c)=>(g,w,h)=>c.forEach((k,i)=>{g.fillStyle=k;g.fillRect(0,i*h/c.length,w,h/c.length+1)}),
  word=(bg,fg,t)=>(g,w,h)=>{g.fillStyle=bg;g.fillRect(0,0,w,h);g.fillStyle=fg;g.font=`900 ${Math.round(h*.3)}px Arial,sans-serif`;g.textAlign='center';g.textBaseline='middle';signText(g,t,w/2,h/2,w*.86)};
const FLAGS={uae:[[.5,(g,w,h)=>{bars('#00732f','#f4f4f4','#101010')(g,w,h);g.fillStyle='#d8000f';g.fillRect(0,0,w*.27,h)}],[.1,word('#0a9a9c','#fff','KIRAVAULT')],[.1,word('#0b1f6e','#fff','MINDSTRIKE')],
  [.09,(g,w,h)=>{g.fillStyle='#d40000';g.fillRect(0,0,w,h);g.fillStyle='#ffd400';g.fillRect(0,h*.78,w,h*.09)}],[.08,(g,w,h)=>{g.fillStyle='#ff8000';g.fillRect(0,0,w,h)}],[.05,(g,w,h)=>{g.fillStyle='#e9e9e9';g.fillRect(0,0,w,h);g.fillStyle='#10a59b';g.fillRect(0,h*.4,w,h*.2)}],
  [.04,bars('#1e41ff','#0a1440')],[.04,(g,w,h)=>{for(let y=0;y<4;y++)for(let x=0;x<6;x++){g.fillStyle=(x+y)%2?'#111':'#f4f4f4';g.fillRect(x*w/6,y*h/4,w/6+1,h/4+1)}}]]};
// Bahrain: white, five white points, red
FLAGS.bahrain=[[.56,(g,w,h)=>{g.fillStyle='#c8102e';g.fillRect(0,0,w,h);g.fillStyle='#f6f6f6';g.fillRect(0,0,w*.27,h);g.beginPath();for(let i=0;i<5;i++){g.moveTo(w*.265,h*i/5);g.lineTo(w*.43,h*(i+.5)/5);g.lineTo(w*.265,h*(i+1)/5)}g.fill()}],[.1,word('#b3122a','#fff','KIRAVAULT')],[.09,word('#0b1f6e','#fff','MINDSTRIKE')],...FLAGS.uae.slice(3)];
// Singapore: red over white, crescent and five stars
FLAGS.marina_bay=[[.5,(g,w,h)=>{bars('#e8112d','#f6f6f6')(g,w,h);g.fillStyle='#f6f6f6';g.beginPath();g.arc(w*.16,h*.25,h*.17,0,7);g.fill();g.fillStyle='#e8112d';g.beginPath();g.arc(w*.195,h*.25,h*.165,0,7);g.fill();g.fillStyle='#f6f6f6';for(let i=0;i<5;i++){const a=i*1.2566-1.5708;g.beginPath();g.arc(w*.24+Math.cos(a)*h*.1,h*.26+Math.sin(a)*h*.1,h*.028,0,7);g.fill()}}],[.1,word('#0a9a9c','#fff','KIRAVAULT')],[.1,word('#0b1f6e','#fff','MINDSTRIKE')],...FLAGS.uae.slice(3)];
// Spa: black, yellow, red
FLAGS.spa=[[.5,(g,w,h)=>['#0c0c0c','#fdda24','#ef3340'].forEach((k,i)=>{g.fillStyle=k;g.fillRect(i*w/3,0,w/3+1,h)})],[.1,word('#0a9a9c','#fff','KIRAVAULT')],[.1,word('#f2c200','#111','MINDSTRIKE')],...FLAGS.uae.slice(3)];
// Kampala: black, yellow and red twice over, the crested crane on a white disc
FLAGS.mara_de_aris=[[.62,(g,w,h)=>{bars('#0c0c0c','#fcdc04','#d90000','#0c0c0c','#fcdc04','#d90000')(g,w,h);g.fillStyle='#f6f6f6';g.beginPath();g.arc(w/2,h/2,h*.215,0,7);g.fill();g.strokeStyle='#3a3d42';g.lineWidth=h*.05;g.lineCap='round';g.beginPath();g.moveTo(w*.475,h*.62);g.quadraticCurveTo(w*.54,h*.5,w*.5,h*.4);g.stroke();g.strokeStyle='#d9a514';g.lineWidth=h*.02;for(let i=-2;i<3;i++){g.beginPath();g.moveTo(w*.5,h*.39);g.lineTo(w*.5+i*h*.035,h*.32);g.stroke()}g.fillStyle='#d90000';g.fillRect(w*.505,h*.41,h*.04,h*.06)}],[.1,word('#0a9a9c','#fff','KIRAVAULT')],[.1,word('#f2c200','#111','MINDSTRIKE')],...FLAGS.uae.slice(3)];
FLAGS.mara_de_aris.room=11;   // m2 to a moving fan: big stands, painted rows fill up the rest
// Brazil
FLAGS.interlagos=[[.62,(g,w,h)=>{g.fillStyle='#009c3b';g.fillRect(0,0,w,h);g.fillStyle='#ffdf00';g.beginPath();g.moveTo(w/2,h*.09);g.lineTo(w*.93,h/2);g.lineTo(w/2,h*.91);g.lineTo(w*.07,h/2);g.fill();g.fillStyle='#002776';g.beginPath();g.arc(w/2,h/2,h*.23,0,7);g.fill();g.strokeStyle='#f6f6f6';g.lineWidth=h*.04;g.beginPath();g.arc(w*.44,h*.82,h*.37,-1.95,-.72);g.stroke()}],...FLAGS.spa.slice(1)];
FLAGS.interlagos.room=20;
// Mexico: green, white, red, the eagle on its cactus drawn small
FLAGS.vegas=[[.52,(g,w,h)=>{for(let i=0;i<13;i++){g.fillStyle=i%2?'#f6f6f4':'#b31942';g.fillRect(0,i*h/13,w,h/13+1)}g.fillStyle='#0a3161';g.fillRect(0,0,w*.42,h*7/13);g.fillStyle='#fff';for(let r=0;r<9;r++)for(let c=0;c<(r%2?5:6);c++){g.beginPath();g.arc(w*.42*(c*2+1+(r%2))/12,h*7/13*(r+1)/10,h*.018,0,7);g.fill()}}],[.10,(g,w,h)=>{const n=8,m=5;for(let i=0;i<n;i++)for(let j=0;j<m;j++){g.fillStyle=(i+j)%2?'#111':'#f4f4f4';g.fillRect(i*w/n,j*h/m,w/n+1,h/m+1)}}],[.12,word('#e0116e','#fff','LAS VEGAS')],[.10,word('#0a9a9c','#fff','KIRAVAULT')],...FLAGS.spa.slice(3)];
FLAGS.mexico=[[.62,(g,w,h)=>{['#006341','#f6f6f4','#c8102e'].forEach((k,i)=>{g.fillStyle=k;g.fillRect(i*w/3,0,w/3+1,h)});const x=w/2,y=h/2,s=h*.15;g.strokeStyle='#3f6b2f';g.lineWidth=s*.22;g.beginPath();g.arc(x,y+s*.1,s*1.05,.25,Math.PI-.25);g.stroke();g.fillStyle='#6b4423';g.beginPath();g.ellipse(x,y-s*.1,s*.42,s*.72,.35,0,7);g.fill();g.beginPath();g.moveTo(x-s*.1,y-s*.4);g.quadraticCurveTo(x+s*1.3,y-s*1.3,x+s*.95,y+s*.35);g.lineTo(x+s*.1,y+s*.3);g.fill();g.beginPath();g.arc(x-s*.35,y-s*.75,s*.24,0,7);g.fill();g.fillStyle='#d9a520';g.fillRect(x-s*.75,y-s*.78,s*.25,s*.12);g.fillStyle='#3f7d3a';g.fillRect(x-s*.22,y+s*.5,s*.44,s*.5)}],...FLAGS.spa.slice(1)];
FLAGS.mexico.room=20;
function standFlags(root,names,T,D){
  const set=new Set(names),A=new THREE.Vector3(),B=new THREE.Vector3(),C=new THREE.Vector3(),n=new THREE.Vector3(),spots=[],people=[];root.updateMatrixWorld(true);let seed=4242;const rnd=()=>(seed=(seed*16807)%2147483647)/2147483647;
  root.traverse(o=>{if(!o.isMesh||!set.has(o.material.name))return;const P=o.geometry.attributes.position,ix=o.geometry.index,nt=(ix?ix.count:P.count)/3;
    for(let t=0;t<nt;t++){const id=k=>ix?ix.getX(t*3+k):t*3+k;A.fromBufferAttribute(P,id(0)).applyMatrix4(o.matrixWorld);B.fromBufferAttribute(P,id(1)).applyMatrix4(o.matrixWorld);C.fromBufferAttribute(P,id(2)).applyMatrix4(o.matrixWorld);
      const ar=n.crossVectors(B.clone().sub(A),C.clone().sub(A)).length()/2;n.normalize();if(n.y<0)n.negate();for(const[L,m2]of[[spots,34],[people,D.room||4.4]]){let k=ar/m2;k=Math.floor(k)+(rnd()<k%1?1:0);
      while(k-->0){let u=rnd(),v=rnd();if(u+v>1){u=1-u;v=1-v}L.push([A.x+(B.x-A.x)*u+(C.x-A.x)*v,A.y+(B.y-A.y)*u+(C.y-A.y)*v,A.z+(B.z-A.z)*u+(C.z-A.z)*v,Math.atan2(n.x,n.z)])}}}});
  if(!spots.length)return null;
  const N=D.length,cv=document.createElement('canvas');cv.width=N*192;cv.height=128;const g=cv.getContext('2d');D.forEach(([,f],i)=>{g.save();g.beginPath();g.rect(i*192,0,192,128);g.clip();g.translate(i*192,0);f(g,192,128);g.restore()});
  const tex=new THREE.CanvasTexture(cv);tex.colorSpace=THREE.SRGBColorSpace;tex.anisotropy=4;
  // cloth from the pole at x=0, and the pole itself (uv.x < 0: grey)
  const cloth=new THREE.PlaneGeometry(1.5,1,8,2).translate(.75,.9,0),pole=new THREE.PlaneGeometry(.05,2).translate(0,.4,0);{const u=pole.attributes.uv;for(let i=0;i<u.count;i++)u.setXY(i,-1,.5)}
  const geo=mergeGeometries([cloth,pole]),U={uT:{value:0}};
  const mat=new THREE.MeshStandardMaterial({map:tex,side:THREE.DoubleSide,roughness:.8});
  mat.onBeforeCompile=sh=>{Object.assign(sh.uniforms,U);
    sh.vertexShader=sh.vertexShader.replace('#include <common>','#include <common>\nuniform float uT;attribute float des;attribute float ph;varying float vPole;')
      .replace('#include <uv_vertex>',`#include <uv_vertex>\nvMapUv=vec2((clamp(uv.x,.02,.98)+des)/${N}.0,uv.y);vPole=step(uv.x,-.5);`)
      .replace('#include <begin_vertex>',`#include <begin_vertex>
  {float k=max(0.,transformed.x/1.5);transformed.z+=sin(uT*6.5+ph-transformed.x*4.2)*.17*k;transformed.y+=sin(uT*5.1+ph-transformed.x*3.)*.07*k;   // cloth
   float sw=sin(uT*(1.9+.35*sin(ph*3.))+ph*1.7)*.6,cs=cos(sw),sn=sin(sw);transformed.y+=.6;transformed.xy=mat2(cs,-sn,sn,cs)*transformed.xy;transformed.y-=.25;}   // the arms swing the pole from side to side`);
    sh.fragmentShader=sh.fragmentShader.replace('#include <common>','#include <common>\nvarying float vPole;').replace('#include <map_fragment>','#include <map_fragment>\nif(vPole>.5)diffuseColor.rgb=vec3(.35);')};
  mat.customProgramCacheKey=()=>'stand-flag'+N;
  // the fans: a flag bearer under every flag, the others on their feet or in their seats (body, head, two arms; uv.x says which part)
  const part=(g,k)=>{const u=g.attributes.uv;for(let i=0;i<u.count;i++)u.setXY(i,k,.5);return g},arm=z=>part(new THREE.CylinderGeometry(.045,.055,.62,4,1,true).translate(0,.31,0).rotateX(z*.32).translate(0,1.28,z*.2),2);
  const fan=mergeGeometries([part(new THREE.CylinderGeometry(.21,.16,.95,6,1).scale(.72,1,1).translate(0,.9,0),0),part(new THREE.IcosahedronGeometry(.135,0),1)].map(g=>g.index?g.toNonIndexed():g).map((g,i)=>i?g.translate(0,1.54,0):g).concat([arm(1).toNonIndexed(),arm(-1).toNonIndexed()]));
  const fmat=new THREE.MeshStandardMaterial({roughness:.9});
  fmat.onBeforeCompile=sh=>{Object.assign(sh.uniforms,U);
    sh.vertexShader=sh.vertexShader.replace('#include <common>','#include <common>\nuniform float uT;attribute vec2 fan;varying float vPart;varying float vTone;')
      .replace('#include <begin_vertex>',`#include <begin_vertex>
  {vPart=uv.x;vTone=fract(fan.x*7.31);float hop=fan.y*max(0.,sin(uT*(4.2+fan.x*.25)+fan.x*5.))*.14;
   if(uv.x>1.5){float s=sign(transformed.z),y=transformed.y-1.28,w=sin(uT*(3.6+fan.x*.3)+fan.x*4.+s)*.28*fan.y;float up=mix(-1.,1.,step(.35,fan.y));transformed.y=1.28+y*up*.92;transformed.z+=w*max(0.,y)*step(.35,fan.y);}   // arms up and waving, or hanging
   transformed.y+=hop;}`);
    sh.fragmentShader=sh.fragmentShader.replace('#include <common>','#include <common>\nvarying float vPart;varying float vTone;')
      .replace('#include <color_fragment>','vec3 skin=mix(vec3(.50,.29,.18),vec3(.16,.08,.045),vTone);\n#include <color_fragment>\nif(vPart>.5)diffuseColor.rgb=skin;')};
  fmat.customProgramCacheKey=()=>'stand-fan';
  const M=new THREE.Matrix4(),q=new THREE.Quaternion(),up=new THREE.Vector3(0,1,0),group=new THREE.Group(),blocks=new Map(),SH=[0xe8e6e0,0xe8e6e0,0x101218,0x0a4a9a,0xc01818,0xff7a10,0x0e8f86,0x10603c,0x24304a,0xd9b26a].map(c=>new THREE.Color(c));group.name='crowd-flags';
  // in blocks of ground, so the stands out of view are skipped
  const sort=(L,j)=>L.forEach(s=>{const k=Math.floor(s[0]/170)+','+Math.floor(s[2]/170);(blocks.get(k)||blocks.set(k,[[],[]]).get(k))[j].push(s)});sort(spots,0);sort(people,1);
  const inst=(g,m,n)=>{const I=new THREE.InstancedMesh(g,m,n);group.add(I);I.onBeforeRender=()=>{U.uT.value=performance.now()/1000};return I};
  for(const[L,Q]of blocks.values()){
    if(L.length){const n=L.length,F=inst(geo.clone(),mat,n),des=new Float32Array(n),ph=new Float32Array(n);
      L.forEach((s,i)=>{let r=rnd(),d=0;while(d<N-1&&r>D[d][0])r-=D[d++][0];des[i]=d;ph[i]=rnd()*6.28;const k=rnd()<.12?1.6:.75+rnd()*.35;q.setFromAxisAngle(up,s[3]+(rnd()-.5)*.7);F.setMatrixAt(i,M.compose(new THREE.Vector3(s[0],s[1]+1.35,s[2]),q,new THREE.Vector3(k,k,k)))});
      F.geometry.setAttribute('des',new THREE.InstancedBufferAttribute(des,1));F.geometry.setAttribute('ph',new THREE.InstancedBufferAttribute(ph,1));F.computeBoundingSphere()}
    const P=[...L.map(s=>[s,.8]),...Q.map(s=>[s,rnd()<.42?.45+rnd()*.55:0])],W=inst(fan.clone(),fmat,P.length),fa=new Float32Array(P.length*2);
    P.forEach(([s,j],i)=>{const z=.92+rnd()*.14;q.setFromAxisAngle(up,s[3]-Math.PI/2+(rnd()-.5)*.5);W.setMatrixAt(i,M.compose(new THREE.Vector3(s[0],s[1]-(j?.15:.5),s[2]),q,new THREE.Vector3(z,z,z)));W.setColorAt(i,SH[Math.floor(rnd()*SH.length)]);fa[i*2]=rnd()*6.28;fa[i*2+1]=j});
    W.geometry.setAttribute('fan',new THREE.InstancedBufferAttribute(fa,2));W.computeBoundingSphere()}
  return{group,count:spots.length,dispose(){tex.dispose()}};
}

// ---------- braking boards ----------
// 150 / 100 / 50 m boards before every corner that ends a straight, on the outside, facing the cars.
export function buildBrakeBoards(T){
  const g=new THREE.Group(),own=[];g.name='brake-boards';const at=[];let calm=0;
  for(let k=-40;k<T.N;k++){const c=T.curv[T.M(k)];if(Math.abs(c)<.006)calm++;else if(Math.abs(c)>.0105){if(calm>=30&&k>=0)at.push([k,Math.sign(c)]);calm=0}}
  const mats=[150,100,50].map((n,q)=>{const c=document.createElement('canvas');c.width=512;c.height=384;const x=c.getContext('2d');x.fillStyle='#f4f4f0';x.fillRect(0,0,512,384);x.fillStyle='#101114';x.font='900 236px "Arial Black",Arial';x.textAlign='center';x.textBaseline='middle';x.fillText(String(n),256,176,470);
    x.fillStyle='#d3121a';for(let i=0;i<3-q;i++)x.fillRect(40+i*150,318,132,38);x.strokeStyle='#101114';x.lineWidth=12;x.strokeRect(6,6,500,372);const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=8;const m=new THREE.MeshStandardMaterial({map:t,roughness:.6});own.push(t,m);return m});
  const dark=new THREE.MeshStandardMaterial({color:0x1b1d21,roughness:.6}),panel=new THREE.PlaneGeometry(1.5,1.12),back=new THREE.BoxGeometry(1.54,1.16,.05),leg=new THREE.BoxGeometry(.06,.8,.06);own.push(dark,panel,back,leg);
  for(const[k,s]of at)[30,20,10].forEach((d,q)=>{const i=T.M(k-d),sd=-s,w=sd<0?T.wl[i]:T.wr[i],wall=T.ground?Math.abs(sd<0?T.ground.wallL[i]:T.ground.wallR[i]):99,off=sd*Math.max(w+1.6,Math.min(w+3.6,wall-1.1)),n=T.nrm(i),p=T.pts[i],a=T.ang(i),y=T.ground?T.ground.at(i,0,off,T.step).z:T.elev[i];
    const b=new THREE.Group();b.position.set(p[0]+n[0]*off,y,p[1]+n[1]*off);b.rotation.y=Math.atan2(-Math.cos(a),-Math.sin(a))+sd*.16;
    const f=new THREE.Mesh(panel,mats[q]),h=new THREE.Mesh(back,dark);f.position.set(0,1.25,.028);h.position.set(0,1.25,0);b.add(f,h);for(const x of[-.55,.55]){const l=new THREE.Mesh(leg,dark);l.position.set(x,.3,-.01);b.add(l)}
    b.traverse(o=>{if(o.isMesh)o.castShadow=o.receiveShadow=true;o.userData.shadowSet=true});g.add(b)});
  return{group:g,at,dispose(){own.forEach(o=>o.dispose())}}}
