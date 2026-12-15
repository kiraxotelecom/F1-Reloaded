// Trackside sponsor boards: KiraVault and MindStrike (logos from assets/sponsors/), alternating along straights.
import * as THREE from 'three';

export const SPONSORS=[
  {id:'kiravault',name:'KIRAVAULT',logo:'assets/sponsors/kiravault.png',bg:['#0b1e4d','#123a8c'],fg:'#ffffff',accent:'#8ee05a'},
  {id:'mindstrike',name:'MINDSTRIKE',logo:'assets/sponsors/mindstrike.png',bg:['#3a0d06','#8a1d0b'],fg:'#ffd35a',accent:'#ffffff'},
];

const cache=new Map();
// 1024x128 board: logo on the left, wordmark, repeated logo on the right
function boardTexture(sp){
  if(cache.has(sp.id))return cache.get(sp.id);
  const c=document.createElement('canvas');c.width=1024;c.height=128;const g=c.getContext('2d');
  const tex=new THREE.CanvasTexture(c);tex.colorSpace=THREE.SRGBColorSpace;tex.anisotropy=4;
  const draw=img=>{
    const gr=g.createLinearGradient(0,0,0,128);gr.addColorStop(0,sp.bg[1]);gr.addColorStop(1,sp.bg[0]);g.fillStyle=gr;g.fillRect(0,0,1024,128);
    g.fillStyle=sp.accent;g.fillRect(0,118,1024,10);
    if(img){g.drawImage(img,14,8,112,112);g.drawImage(img,898,8,112,112)}
    g.fillStyle=sp.fg;g.font='900 78px "Arial Black",Arial,sans-serif';g.textAlign='center';g.textBaseline='middle';
    g.fillText(sp.name,512,62);tex.needsUpdate=true};
  draw(null);
  const img=new Image();img.onload=()=>draw(img);img.src=sp.logo;
  cache.set(sp.id,tex);return tex;
}

// model: boards stand on the ground beside the road; generated tracks: mounted on the barrier line
export function sponsorBoards(T,{model,RUNOFF=12}){
  const{N,curv,wl,wr,elev,pts,nrm,ang}=T,group=new THREE.Group(),dm=new THREE.Object3D();
  const geo=new THREE.PlaneGeometry(10,1.25),meshes=SPONSORS.map(sp=>{
    const m=new THREE.InstancedMesh(geo,new THREE.MeshLambertMaterial({map:boardTexture(sp),side:THREE.DoubleSide}),300);m.count=0;group.add(m);return m});
  let n=0;
  for(let i=6;i<N;i+=18){
    if(Math.abs(curv[i])>1/500||elev[i]>1&&!model)continue;           // straights only
    const sd=(n%2)?1:-1,m=meshes[(n>>1)%meshes.length];n++;
    const off=sd*((sd<0?wl[i]:wr[i])+(model?4:RUNOFF-0.3)),p=pts[i],q=nrm(i);
    dm.position.set(p[0]+q[0]*off,elev[i]+(model?0.9:1.75),p[1]+q[1]*off);
    dm.rotation.set(0,-ang(i)+(sd>0?Math.PI:0),0);dm.updateMatrix();
    if(m.count<300)m.setMatrixAt(m.count++,dm.matrix);
  }
  for(const m of meshes)m.instanceMatrix.needsUpdate=true;
  return group;
}
