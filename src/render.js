// Renderer, scene, lights and the chase/cockpit camera.
import * as THREE from 'three';
import{RoomEnvironment}from'../lib/addons/environments/RoomEnvironment.js';
import{MAXV}from'./physics.js';

export const view={W:0,H:0,DPR:1};
export const renderer=new THREE.WebGLRenderer({canvas:document.getElementById('gl'),antialias:true});
renderer.toneMapping=THREE.ACESFilmicToneMapping;
export const scene=new THREE.Scene();
{const pm=new THREE.PMREMGenerator(renderer);scene.environment=pm.fromScene(new RoomEnvironment(),0.04).texture;pm.dispose()}
scene.background=new THREE.Color(0x7fb2e0);scene.fog=new THREE.Fog(0x9cc4e8,250,1400);
export const camera=new THREE.PerspectiveCamera(70,1,0.2,1800);
scene.add(new THREE.HemisphereLight(0xffffff,0x3a5a35,1.0));
const sun=new THREE.DirectionalLight(0xfff2d0,1.6);sun.position.set(300,600,200);scene.add(sun);

const hud=document.getElementById('c');
export const hudCtx=hud.getContext('2d');
export function resize(){
  view.DPR=Math.min(devicePixelRatio||1,2);view.W=innerWidth;view.H=innerHeight;
  hud.width=view.W*view.DPR;hud.height=view.H*view.DPR;
  renderer.setPixelRatio(view.DPR);renderer.setSize(view.W,view.H,false);
  camera.aspect=view.W/view.H;camera.updateProjectionMatrix();
}
addEventListener('resize',resize);resize();

// camera modes: 0 chase, 1 far chase, 2 cockpit
const CAM={dist:[7.8,13,-0.3],hgt:[3,6,1.15],look:[9,11,20],lookY:[0.4,0.4,1.0],fov:[68,68,85],follow:[0.12,0.12,0.35]};
let ch=null,camY=0;
export function resetCamera(){ch=null}
export function renderFrame(cars,meshes,mode){
  cars.forEach((c,i)=>{const m=meshes[i];if(m){m.position.set(c.x,c.z,c.y);m.rotation.y=-c.h}});
  const p=cars[0];
  if(p){
    if(ch===null){ch=p.h;camY=p.z}
    let d=p.h-ch;while(d>Math.PI)d-=2*Math.PI;while(d<-Math.PI)d+=2*Math.PI;ch+=d*CAM.follow[mode];
    const sp=Math.hypot(p.vx,p.vy),fx=Math.cos(ch),fz=Math.sin(ch);
    camY+=(p.z-camY)*Math.min(1,CAM.follow[mode]*3);
    camera.position.set(p.x-fx*CAM.dist[mode],camY+CAM.hgt[mode],p.y-fz*CAM.dist[mode]);
    camera.lookAt(p.x+fx*CAM.look[mode],camY+CAM.lookY[mode],p.y+fz*CAM.look[mode]);
    camera.fov=CAM.fov[mode]+sp/MAXV*14;camera.updateProjectionMatrix();
  }
  renderer.render(scene,camera);
}
