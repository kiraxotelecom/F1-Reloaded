// Trackside life (PLAN Phase M stage 5): the start-light gantry over the grid and waving flags in the grandstands.
import * as THREE from 'three';

// ---------- start-light gantry ----------
// Truss beam on two posts across the start line; five light pods, two red lamps each (they light one pair at a time
// with the HUD's lights and all go out at the start). Lamps are emissive enough to bloom on High/Ultra.
export function buildStartGantry(T){
  const g=new THREE.Group();g.name='start-gantry';
  const p=T.pts[0],a=T.ang(0),n=T.nrm(0),wl=T.wl[0]+2.2,wr=T.wr[0]+2.2,y0=(T.__roadY&&T.__roadY(p[0],p[1]))??T.elev[0];
  const steel=new THREE.MeshStandardMaterial({color:0x2a2d33,roughness:0.45,metalness:0.7}),dark=new THREE.MeshStandardMaterial({color:0x0c0d10,roughness:0.6,metalness:0.2});
  const span=wl+wr,H=7.2;
  // posts and beam in local space: x across the track (left to right), y up, z along the track (forward)
  const post=new THREE.BoxGeometry(0.5,H+0.6,0.5),beam=new THREE.BoxGeometry(span+0.6,0.7,0.7);
  for(const x of[-wl,wr]){const m=new THREE.Mesh(post,steel);m.position.set(x,(H+0.6)/2,0);g.add(m)}
  const b=new THREE.Mesh(beam,steel);b.position.set((wr-wl)/2,H,0);g.add(b);
  // truss diagonals for a lighter, real-structure look
  const rod=new THREE.CylinderGeometry(0.05,0.05,1.05,6);
  for(let x=-wl+0.5;x<wr-0.4;x+=0.9){for(const s of[-1,1]){const r=new THREE.Mesh(rod,steel);r.position.set(x+0.45,H,s*0.36);r.rotation.z=s*0.85;g.add(r)}}
  // sponsor face under the beam (own brand), and the light panel in the middle
  const cv=document.createElement('canvas');cv.width=1024;cv.height=96;const c=cv.getContext('2d');
  c.fillStyle='#0d0f14';c.fillRect(0,0,1024,96);c.fillStyle='#e10600';c.fillRect(0,0,1024,8);c.fillRect(0,88,1024,8);
  c.font='italic 900 58px Arial';c.fillStyle='#fff';c.textAlign='center';c.textBaseline='middle';c.fillText('RELOADED  ·  KIRAVAULT  ·  LA\u2019MARA',512,50);
  const tex=new THREE.CanvasTexture(cv);tex.colorSpace=THREE.SRGBColorSpace;tex.anisotropy=8;
  const face=new THREE.Mesh(new THREE.PlaneGeometry(span,span/10.6),new THREE.MeshStandardMaterial({map:tex,roughness:0.6}));
  face.position.set((wr-wl)/2,H-0.7,-0.36);face.rotation.y=Math.PI;g.add(face);
  const lamps=[],lampG=new THREE.CircleGeometry(0.2,24),podG=new THREE.BoxGeometry(0.62,1.5,0.32),cx=(wr-wl)/2;
  for(let k=0;k<5;k++){const x=cx+(2-k)*0.85,pod=new THREE.Mesh(podG,dark);pod.position.set(x,H-2.75,-0.1);g.add(pod);
    const hang=new THREE.Mesh(new THREE.BoxGeometry(0.08,1.3,0.08),steel);hang.position.set(x,H-1.4,0.1);g.add(hang);   // hangs below the banner
    const pair=[];for(const dy of[0.32,-0.12]){const m=new THREE.MeshStandardMaterial({color:0x220404,emissive:0xff0500,emissiveIntensity:0,roughness:0.3});
      const l=new THREE.Mesh(lampG,m);l.position.set(x,H-2.75+dy,-0.27);l.rotation.y=Math.PI;g.add(l);pair.push(m)}
    lamps.push(pair)}
  // place it: local x across the track, local -z faces the grid (cars arrive from behind the line)
  g.position.set(p[0],y0,p[1]);g.rotation.y=-a+Math.PI/2;
  g.traverse(o=>{if(o.isMesh){o.castShadow=true;o.receiveShadow=true}});
  return{group:g,update(R){
    let n=0;if(R.state==='count'&&!(R.intro>0)){n=Math.max(0,Math.min(5,Math.ceil((3.2-R.cdown)/0.56)));if(R.cdown<=0.25)n=0}
    lamps.forEach((pair,i)=>pair.forEach(m=>{m.emissiveIntensity=i<n?2.2:0}))},
    dispose(){tex.dispose()}};
}

// ---------- crowd flags ----------
// Hand-held flags waved above the model's crowd cards: Italian tricolours mostly, some red and some in the sponsors'
// colours. One instanced, vertex-animated mesh.
export function plantFlags(root,names,T){
  const set=new Set(names),spots=[],v=new THREE.Vector3(),w=new THREE.Vector3();root.updateMatrixWorld(true);
  let seed=777;const rnd=()=>(seed=(seed*16807)%2147483647)/2147483647;
  root.traverse(o=>{if(!o.isMesh||!set.has(o.material.name))return;const pos=o.geometry.attributes.position,ix=o.geometry.index;const nt=(ix?ix.count:pos.count)/3;
    for(let t=0;t<nt;t+=2){if(rnd()>0.32)continue;   // one card in ~6 gets a flag
      const ids=[0,1,2].map(k=>ix?ix.getX(t*3+k):t*3+k);let mnY=1e9,mxY=-1e9;w.set(0,0,0);
      for(const id of ids){v.fromBufferAttribute(pos,id).applyMatrix4(o.matrixWorld);w.add(v);mnY=Math.min(mnY,v.y);mxY=Math.max(mxY,v.y)}
      w.multiplyScalar(1/3);spots.push([w.x+(rnd()-0.5)*1.5,mxY+0.2,w.z+(rnd()-0.5)*1.5])}});
  if(!spots.length)return null;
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
