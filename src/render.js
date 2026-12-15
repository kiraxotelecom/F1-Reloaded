// Renderer, scene, lights and the chase/cockpit camera.
import * as THREE from 'three';
import{RoomEnvironment}from'../lib/addons/environments/RoomEnvironment.js';
import{MAXV,steerMax}from'./physics.js';
import{setLod,animateWheels,WHEEL_R,LOD2_DIST}from'./cars.js';

export const view={W:0,H:0,DPR:1};
export const renderer=new THREE.WebGLRenderer({canvas:document.getElementById('gl'),antialias:true});
renderer.toneMapping=THREE.ACESFilmicToneMapping;
export const scene=new THREE.Scene();
{const pm=new THREE.PMREMGenerator(renderer);scene.environment=pm.fromScene(new RoomEnvironment(),0.04).texture;pm.dispose()}
scene.background=new THREE.Color(0x7fb2e0);scene.fog=new THREE.Fog(0x9cc4e8,250,1400);
export const camera=new THREE.PerspectiveCamera(70,1,0.2,1800);
const hemi=new THREE.HemisphereLight(0xffffff,0x3a5a35,1.0);scene.add(hemi);
const sun=new THREE.DirectionalLight(0xfff2d0,1.6);sun.position.set(300,600,200);scene.add(sun);
// per-venue light, white balance, sky and haze (data/tracks.js env)
export function applyEnv(e){
  if(!e)return;
  const az=e.sun[0]*Math.PI/180,el=e.sun[1]*Math.PI/180;
  sun.position.set(Math.sin(az)*Math.cos(el)*1000,Math.sin(el)*1000,Math.cos(az)*Math.cos(el)*1000);
  sun.color.set(e.sunColor);sun.intensity=e.sunI;
  hemi.color.set(e.hemi[0]);hemi.groundColor.set(e.hemi[1]);hemi.intensity=e.hemi[2];
  scene.background=new THREE.Color(e.sky);scene.fog.color.set(e.fog);scene.fog.near=e.fogNear;scene.fog.far=e.fogFar;
  renderer.toneMappingExposure=e.exposure??1;
  camera.far=Math.max(1800,e.fogFar+200);camera.updateProjectionMatrix();
}

const hud=document.getElementById('c');
export const hudCtx=hud.getContext('2d');
export function resize(){
  view.DPR=Math.min(devicePixelRatio||1,2);
  const rot=matchMedia('(orientation:portrait) and (pointer:coarse)').matches; // #game is rotated 90° on portrait touch screens (index.html)
  view.W=rot?innerHeight:innerWidth;view.H=rot?innerWidth:innerHeight;
  hud.width=view.W*view.DPR;hud.height=view.H*view.DPR;
  renderer.setPixelRatio(view.DPR);renderer.setSize(view.W,view.H,false);
  camera.aspect=view.W/view.H;camera.updateProjectionMatrix();
}
addEventListener('resize',resize);resize();

// camera modes: 0 chase (F1-game style, low and close), 1 far chase, 2 T-cam (on the airbox), 3 cockpit (driver's eyes)
export const CAM_NAMES=['Chase','Far chase','T-cam','Cockpit'];
const CHASE=[{dist:5.6,hgt:1.55,look:7,lookY:0.75,fov:58,follow:0.16},{dist:10,hgt:3.4,look:10,lookY:0.6,fov:62,follow:0.1}];
const ONBOARD=[null,null,{x:-0.5,y:1.34,look:30,lookY:0.35,fov:60},{x:-0.16,y:0.8,look:25,lookY:0.45,fov:62}];
let ch=null,camY=0,lastMode=-1,lastT=performance.now();
export function resetCamera(){ch=null}
export function renderFrame(cars,meshes,mode,p){
  const now=performance.now(),rdt=Math.min(0.1,(now-lastT)/1000);lastT=now;
  cars.forEach((c,i)=>{const m=meshes[i];if(!m)return;
    m.position.set(c.x,c.z,c.y);m.rotation.order='YZX';m.rotation.set(c.roll||0,-c.h,c.pitch||0);
    const u=m.userData;if(!u.nodes)return;
    const vf=c.vx*Math.cos(c.h)+c.vy*Math.sin(c.h);u.spin=(u.spin+vf*rdt/WHEEL_R)%(2*Math.PI);
    setLod(m,c===p||camera.position.distanceTo(m.position)<LOD2_DIST?1:2);
    if(u.lod===1)animateWheels(m,u.spin,c.steer*steerMax(Math.abs(vf))*2)});
  if(p){
    if(mode!==lastMode){lastMode=mode;document.body.classList.toggle('cockpit',mode===3);camera.near=mode>=2?0.05:0.2}
    const sp=Math.hypot(p.vx,p.vy),ob=ONBOARD[mode];
    if(ob){ // fixed to the car
      const fx=Math.cos(p.h),fz=Math.sin(p.h);ch=p.h;camY=p.z;
      camera.position.set(p.x+fx*ob.x,p.z+ob.y,p.y+fz*ob.x);
      camera.lookAt(p.x+fx*ob.look,p.z+ob.lookY,p.y+fz*ob.look);
      camera.fov=ob.fov+sp/MAXV*8;
    }else{
      const C=CHASE[mode]||CHASE[0];
      if(ch===null){ch=p.h;camY=p.z}
      let d=p.h-ch;while(d>Math.PI)d-=2*Math.PI;while(d<-Math.PI)d+=2*Math.PI;ch+=d*C.follow;
      const fx=Math.cos(ch),fz=Math.sin(ch);
      camY+=(p.z-camY)*Math.min(1,C.follow*3);
      camera.position.set(p.x-fx*C.dist,camY+C.hgt,p.y-fz*C.dist);
      camera.lookAt(p.x+fx*C.look,camY+C.lookY,p.y+fz*C.look);
      camera.fov=C.fov+sp/MAXV*12;
    }
    camera.updateProjectionMatrix();
  }
  renderer.render(scene,camera);
}
