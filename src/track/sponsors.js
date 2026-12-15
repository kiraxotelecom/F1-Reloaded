// Sponsors: KiraVault (dark + light), MindStrike, La' Mara Image | Motion. Board art is drawn on canvases at the
// aspect ratio needed, used for our trackside boards and to repaint the circuit models' own billboards.
import * as THREE from 'three';

const IMG={kiravault:'assets/sponsors/kiravault.png',mindstrike:'assets/sponsors/mindstrike.png',lamara:'assets/sponsors/lamara.png'};
const images={};
function img(id){if(!images[id]){const im=new Image();im.src=IMG[id];images[id]=im}return images[id]}

// each design draws itself into (g, w, h); logos appear once their image has loaded
const DESIGNS={
  kiravault_dark(g,w,h){const gr=g.createLinearGradient(0,0,0,h);gr.addColorStop(0,'#123a8c');gr.addColorStop(1,'#08183f');g.fillStyle=gr;g.fillRect(0,0,w,h);
    g.fillStyle='#8ee05a';g.fillRect(0,h*0.9,w,h*0.1);logoRow(g,w,h,'kiravault','KIRAVAULT','#ffffff')},
  kiravault_light(g,w,h){g.fillStyle='#f6f9ff';g.fillRect(0,0,w,h);g.fillStyle='#123a8c';g.fillRect(0,0,w,h*0.08);g.fillStyle='#8ee05a';g.fillRect(0,h*0.92,w,h*0.08);
    logoRow(g,w,h,'kiravault','KIRAVAULT','#0b1e4d')},
  mindstrike(g,w,h){const gr=g.createLinearGradient(0,0,0,h);gr.addColorStop(0,'#8a1d0b');gr.addColorStop(1,'#3a0d06');g.fillStyle=gr;g.fillRect(0,0,w,h);
    g.fillStyle='#ffd35a';g.fillRect(0,h*0.9,w,h*0.1);logoRow(g,w,h,'mindstrike','MINDSTRIKE','#ffd35a')},
  lamara(g,w,h){g.fillStyle='#fbfcf4';g.fillRect(0,0,w,h);g.fillStyle='#a9c08a';g.fillRect(0,h*0.93,w,h*0.07);
    const im=img('lamara');if(!im.complete||!im.naturalWidth)return;
    // the logo has a lot of white space: crop to the palm + wordmark lockup
    const sx=im.naturalWidth*0.18,sy=im.naturalHeight*0.14,sw=im.naturalWidth*0.66,sh=im.naturalHeight*0.47,dh=h*0.86,dw=dh*sw/sh,n=Math.max(1,Math.floor(w/(dw*1.25)));
    for(let k=0;k<n;k++)g.drawImage(im,sx,sy,sw,sh,(w/n)*(k+0.5)-dw/2,h*0.04,dw,dh)},
};
function logoRow(g,w,h,id,name,fg){
  const im=img(id),s=h*0.8,ok=im.complete&&im.naturalWidth;
  g.fillStyle=fg;g.textAlign='center';g.textBaseline='middle';
  let fs=h*0.58;g.font=`900 ${fs}px "Arial Black",Arial,sans-serif`;
  const room=w-(ok?2*(s+h*0.25):h*0.4);while(g.measureText(name).width>room&&fs>8){fs*=0.92;g.font=`900 ${fs}px "Arial Black",Arial,sans-serif`}
  g.fillText(name,w/2,h*0.48);
  if(ok){g.drawImage(im,h*0.12,h*0.06,s,s);g.drawImage(im,w-h*0.12-s,h*0.06,s,s)}
}

const cache=new Map();
// texture for a design at aspect w:h (glTF models need flipY = false)
// region [top, bottom] (0..1): draw the design into that band only (for model signs that fill part of their texture)
export function sponsorTexture(design,aspect=8,flipY=true,tag='',region=null){
  const key=design+'|'+aspect.toFixed(2)+'|'+flipY+'|'+tag;if(cache.has(key))return cache.get(key);
  const W=1024,H=Math.max(32,Math.round(W/aspect)),c=document.createElement('canvas');c.width=W;c.height=H;
  const g=c.getContext('2d'),tex=new THREE.CanvasTexture(c);tex.colorSpace=THREE.SRGBColorSpace;tex.anisotropy=4;tex.flipY=flipY;
  const draw=()=>{g.clearRect(0,0,W,H);
    if(region){g.fillStyle='#1b1e22';g.fillRect(0,0,W,H);const y0=region[0]*H,h=(region[1]-region[0])*H;g.save();g.translate(0,y0);DESIGNS[design](g,W,h);g.restore()}
    else DESIGNS[design](g,W,H);tex.needsUpdate=true};draw();
  for(const id of Object.keys(IMG)){const im=img(id);if(!im.complete)im.addEventListener('load',draw)}
  cache.set(key,tex);return tex;
}

// circuit models: their own billboard materials -> our sponsors (material name -> design)
export const MODEL_BILLBOARDS={
  suzuka:{'282_55':'kiravault_dark','282_88':'kiravault_light','282_52':'lamara','282_26':{d:'mindstrike',region:[0.55,0.97]}},
};
export function repaintBillboards(trackId,root){
  const map=MODEL_BILLBOARDS[trackId];if(!map)return 0;let n=0;
  root.traverse(o=>{if(!o.isMesh)return;for(const m of Array.isArray(o.material)?o.material:[o.material]){
    let d=map[m.name];if(!d)continue;const region=d.region||null;d=d.d||d;const old=m.map,asp=old&&old.image?old.image.width/old.image.height:4;
    const t=sponsorTexture(d,asp,false,m.name,region);
    if(old){t.wrapS=old.wrapS;t.wrapT=old.wrapT;t.offset.copy(old.offset);t.repeat.copy(old.repeat);t.rotation=old.rotation;t.center.copy(old.center);t.channel=old.channel}
    m.map=t;m.color.set(0xffffff);
    // signs are single planes seen from both sides: show the artwork on the front only, a plain panel on the back
    m.onBeforeCompile=sh=>{sh.fragmentShader=sh.fragmentShader.replace('#include <map_fragment>','#include <map_fragment>\n if(!gl_FrontFacing) diffuseColor.rgb=vec3(0.62,0.64,0.66);')};
    m.customProgramCacheKey=()=>'signback';m.needsUpdate=true;n++}});
  return n;
}

// our own boards along the straights; KiraVault appears most
const ROTATION=['kiravault_dark','lamara','kiravault_light','mindstrike','kiravault_dark','kiravault_light'];
export function sponsorBoards(T,{model,RUNOFF=12}){
  const{N,curv,wl,wr,elev,pts,nrm,ang}=T,group=new THREE.Group(),dm=new THREE.Object3D();
  const geo=new THREE.PlaneGeometry(10,1.25),meshes={};
  for(const d of new Set(ROTATION)){const m=new THREE.InstancedMesh(geo,new THREE.MeshLambertMaterial({map:sponsorTexture(d,8),side:THREE.DoubleSide}),300);m.count=0;meshes[d]=m;group.add(m)}
  let n=0;
  for(let i=6;i<N;i+=18){
    if(Math.abs(curv[i])>1/500||elev[i]>1&&!model)continue;           // straights only
    const sd=(n%2)?1:-1,m=meshes[ROTATION[n%ROTATION.length]];n++;
    const off=sd*((sd<0?wl[i]:wr[i])+(model?4:RUNOFF-0.3)),p=pts[i],q=nrm(i);
    dm.position.set(p[0]+q[0]*off,elev[i]+(model?0.9:1.75),p[1]+q[1]*off);
    dm.rotation.set(0,-ang(i)+(sd>0?Math.PI:0),0);dm.updateMatrix();
    if(m.count<300)m.setMatrixAt(m.count++,dm.matrix);
  }
  for(const m of Object.values(meshes))m.instanceMatrix.needsUpdate=true;
  return group;
}
