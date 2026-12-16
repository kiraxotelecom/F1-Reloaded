// Renderer, scene, lights and the chase/cockpit camera.
import * as THREE from 'three';
import{RoomEnvironment}from'../lib/addons/environments/RoomEnvironment.js';
import{MAXV,steerMax}from'./physics.js';
import{setLod,animateWheels,WHEEL_R}from'./cars.js';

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
// Quality: render resolution (pixel ratio cap) and how near AI cars switch to their simple model.
// auto = Medium on touch devices (phones/tablets), High on computers.
export const QUALITY={low:{dpr:0.85,lod2:18},medium:{dpr:1.15,lod2:30},high:{dpr:1.5,lod2:60}};
export const quality={level:'high',...QUALITY.high};
export function setQuality(q){
  const lv=q==='auto'||!QUALITY[q]?(matchMedia('(pointer:coarse)').matches?'medium':'high'):q;
  Object.assign(quality,{level:lv},QUALITY[lv]);resize();return lv;
}
export function resize(){
  view.DPR=Math.min(devicePixelRatio||1,quality.dpr);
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
const ONBOARD=[null,null,{x:-0.5,y:1.34,look:30,lookY:0.35,fov:60},{x:-0.18,y:0.95,look:25,lookY:0.4,fov:62}]
// cockpit eye height (Settings): low = real driver's eye, mid = default, high = sees more of the track
export const COCKPIT={low:{x:-0.16,y:0.8,lookY:0.45},mid:{x:-0.18,y:0.95,lookY:0.4},high:{x:-0.24,y:1.1,lookY:0.33}};;
let ch=null,camY=0,lastMode=-1,lastT=performance.now(),headsOff=null;const _t=new THREE.Vector3();
// suspension feel: k = stiffness, d = damping (critical ~ 2*sqrt(k)), tilt = max pitch/roll (rad), tiltRate = how fast tilt follows
export const SUSP={k:90,d:16,tilt:0.07,tiltRate:6};
export function resetCamera(){ch=null}
export function renderFrame(cars,meshes,mode,p,ck='mid'){
  const now=performance.now(),rdt=Math.min(0.1,(now-lastT)/1000);lastT=now;
  cars.forEach((c,i)=>{const m=meshes[i];if(!m)return;
    // suspension: the body follows the ground through a spring-damper (no jolts on kerbs/steps), tilt limited
    const u0=m.userData;if(u0.zs===undefined){u0.zs=c.z;u0.vz=0;u0.zp=c.z;u0.ps=0;u0.rs=0}
    const k=SUSP.k,dmp=SUSP.d,dtc=Math.min(rdt,0.05);
    const gv=dtc>0?(c.z-u0.zp)/dtc:0;u0.zp=c.z;                            // ground vertical speed (slopes at speed)
    if(Math.abs(c.z-u0.zs)>1.5){u0.zs=c.z;u0.vz=gv}                       // teleports / big drops: snap
    u0.vz+=((c.z-u0.zs)*k-(u0.vz-gv)*dmp)*dtc;u0.zs+=u0.vz*dtc;            // damp relative to the ground: no lag on climbs
    if(u0.zs<c.z-0.03){u0.zs=c.z-0.03;if(u0.vz<gv)u0.vz=gv}               // never sink into the ground
    else if(u0.zs>c.z+0.12){u0.zs=c.z+0.12;if(u0.vz>gv)u0.vz=gv}
    const lim=SUSP.tilt,tp=Math.max(-lim,Math.min(lim,c.pitch||0)),tr=Math.max(-lim,Math.min(lim,c.roll||0));
    u0.ps+=(tp-u0.ps)*Math.min(1,dtc*SUSP.tiltRate);u0.rs+=(tr-u0.rs)*Math.min(1,dtc*SUSP.tiltRate);
    c.zVis=u0.zs;
    m.position.set(c.x,u0.zs,c.y);m.rotation.order='YZX';m.rotation.set(u0.rs,-c.h,u0.ps);
    const u=m.userData;if(!u.nodes)return;
    const vf=c.vx*Math.cos(c.h)+c.vy*Math.sin(c.h);u.spin=(u.spin+vf*rdt/WHEEL_R)%(2*Math.PI);
    setLod(m,c===p||camera.position.distanceTo(m.position)<quality.lod2?1:2);
    if(u.lod===1)animateWheels(m,u.spin,c.steer*steerMax(Math.abs(vf))*2)});
  if(p){
    if(mode!==lastMode){lastMode=mode;document.body.classList.toggle('cockpit',mode===3);camera.near=mode>=2?0.05:0.2}
    const sp=Math.hypot(p.vx,p.vy),ob=mode===3?{...ONBOARD[3],...(COCKPIT[ck]||COCKPIT.mid)}:ONBOARD[mode];
    // cockpit: the eye is inside the player's helmet, so hide the head (else its shell slides across the view when the car tilts)
    const pm=meshes[cars.indexOf(p)],hide=mode===3?pm:null;
    if(hide!==headsOff){if(headsOff)headsOff.traverse(o=>{if(o.userData.head)o.visible=true});if(hide)hide.traverse(o=>{if(o.userData.head)o.visible=false});headsOff=hide}
    if(ob){ // fixed to the car body (follows its pitch and roll from the suspension)
      const pz=p.zVis??p.z;ch=p.h;camY=pz;
      if(pm){pm.updateMatrixWorld();camera.position.set(ob.x,ob.y,0).applyMatrix4(pm.matrixWorld);camera.lookAt(_t.set(ob.look,ob.lookY,0).applyMatrix4(pm.matrixWorld))}
      else{const fx=Math.cos(p.h),fz=Math.sin(p.h);camera.position.set(p.x+fx*ob.x,pz+ob.y,p.y+fz*ob.x);camera.lookAt(p.x+fx*ob.look,pz+ob.lookY,p.y+fz*ob.look)}
      camera.fov=ob.fov+sp/MAXV*8;
    }else{
      const C=CHASE[mode]||CHASE[0];
      if(ch===null){ch=p.h;camY=p.zVis??p.z}
      let d=p.h-ch;while(d>Math.PI)d-=2*Math.PI;while(d<-Math.PI)d+=2*Math.PI;ch+=d*C.follow;
      const fx=Math.cos(ch),fz=Math.sin(ch);
      camY+=((p.zVis??p.z)-camY)*Math.min(1,C.follow*3);
      camera.position.set(p.x-fx*C.dist,camY+C.hgt,p.y-fz*C.dist);
      camera.lookAt(p.x+fx*C.look,camY+C.lookY,p.y+fz*C.look);
      camera.fov=C.fov+sp/MAXV*12;
    }
    camera.updateProjectionMatrix();
  }
  renderer.render(scene,camera);
}
