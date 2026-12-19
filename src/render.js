// Renderer, scene, lights and the chase/cockpit camera.
import * as THREE from 'three';
import{RoomEnvironment}from'../lib/addons/environments/RoomEnvironment.js';
import{MAXV,steerMax}from'./physics.js';
import{setLod,animateWheels,WHEEL_R}from'./cars.js';
import{updateDash}from'./dash.js';

export const view={W:0,H:0,DPR:1};
export const renderer=new THREE.WebGLRenderer({canvas:document.getElementById('gl'),antialias:true});
renderer.toneMapping=THREE.ACESFilmicToneMapping;
export const scene=new THREE.Scene();
const roomEnv=(()=>{const pm=new THREE.PMREMGenerator(renderer),t=pm.fromScene(new RoomEnvironment(),0.04).texture;pm.dispose();return t})();scene.environment=roomEnv;
renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;
scene.background=new THREE.Color(0x7fb2e0);scene.fog=new THREE.Fog(0x9cc4e8,250,1400);
export const camera=new THREE.PerspectiveCamera(70,1,0.2,1800);
const hemi=new THREE.HemisphereLight(0xffffff,0x3a5a35,1.0);scene.add(hemi);
const sun=new THREE.DirectionalLight(0xfff2d0,1.6);sun.position.set(300,600,200);scene.add(sun,sun.target);
// sun shadows only around the player (cars cast, the realism track receives): a small, sharp map that follows the car
sun.shadow.camera.left=sun.shadow.camera.bottom=-24;sun.shadow.camera.right=sun.shadow.camera.top=24;sun.shadow.camera.near=1;sun.shadow.camera.far=1400;
sun.shadow.mapSize.set(1024,1024);sun.shadow.bias=-0.0004;sun.shadow.normalBias=0.03;
const sunDir=new THREE.Vector3(0.4,0.8,0.3).normalize();let skyTex=null,skyEnv=null,hasSky=false,mirrorFrame=0;
// per-venue light, white balance, sky and haze (data/tracks.js env)
export function applyEnv(e){
  if(!e)return;
  const az=e.sun[0]*Math.PI/180,el=e.sun[1]*Math.PI/180;
  sun.position.set(Math.sin(az)*Math.cos(el)*1000,Math.sin(el)*1000,Math.cos(az)*Math.cos(el)*1000);
  // sky picture (Phase 4e): background + reflections from a real sky panorama; the sun is placed where it is in the picture
  if(skyTex){skyTex.dispose();skyTex=null}if(skyEnv){skyEnv.dispose();skyEnv=null}scene.environment=roomEnv;
  if(e.skyImg){const[u,elv]=e.skySun,phi=(u-0.5)*2*Math.PI,ee=elv*Math.PI/180;sun.position.set(Math.cos(ee)*Math.cos(phi)*1000,Math.sin(ee)*1000,Math.cos(ee)*Math.sin(phi)*1000);
    new THREE.TextureLoader().load(e.skyImg,t=>{t.mapping=THREE.EquirectangularReflectionMapping;t.colorSpace=THREE.SRGBColorSpace;skyTex=t;scene.background=t;
      const pm=new THREE.PMREMGenerator(renderer);skyEnv=pm.fromEquirectangular(t).texture;pm.dispose();scene.environment=skyEnv})}
  sunDir.copy(sun.position).normalize();hasSky=!!e.skyImg;sun.castShadow=hasSky&&quality.level==='high';   // shadows: High quality only
  sun.color.set(e.sunColor);sun.intensity=e.sunI;
  hemi.color.set(e.hemi[0]);hemi.groundColor.set(e.hemi[1]);hemi.intensity=e.hemi[2];
  scene.background=new THREE.Color(e.sky);scene.fog.color.set(e.fog);scene.fog.near=e.fogNear;scene.fog.far=e.fogFar;
  renderer.toneMappingExposure=e.exposure??1;
  camera.far=Math.max(1800,e.fogFar+200);camera.updateProjectionMatrix();if(e.skyImg)scene.background=skyTex||scene.background;
}

const hud=document.getElementById('c');
export const hudCtx=hud.getContext('2d');
// Quality: render resolution (pixel ratio cap) and how near AI cars switch to their simple model.
// auto = Medium on touch devices (phones/tablets), High on computers.
export const QUALITY={low:{dpr:0.85,lod2:18},medium:{dpr:1.15,lod2:30},high:{dpr:1.5,lod2:60}};
export const quality={level:'high',...QUALITY.high};
export function setQuality(q){
  const lv=q==='auto'||!QUALITY[q]?(matchMedia('(pointer:coarse)').matches?'medium':'high'):q;
  Object.assign(quality,{level:lv},QUALITY[lv]);sun.castShadow=hasSky&&lv==='high';resize();return lv;
}
export function resize(){
  view.DPR=Math.min(devicePixelRatio||1,quality.dpr);
  const rot=matchMedia('(orientation:portrait) and (pointer:coarse)').matches; // #game is rotated 90° on portrait touch screens (index.html)
  view.W=rot?innerHeight:innerWidth;view.H=rot?innerWidth:innerHeight;
  hud.width=view.W*view.DPR;hud.height=view.H*view.DPR;
  renderer.setPixelRatio(view.DPR);renderer.setSize(view.W,view.H,false);
  camera.aspect=view.W/view.H;camera.updateProjectionMatrix();
  // mirror strip (CSS px): top centre, about 30% of the width; the HUD frames the same rect
  const u=Math.max(0.62,Math.min(view.H*0.00093,view.W*0.00052,1.4)),mw=Math.round(Math.min(560*u,view.W*0.34)),mh=Math.round(mw*0.2);
  mirror.rect={x:Math.round((view.W-mw)/2),y:Math.round(Math.max(12,view.H*0.022)),w:mw,h:mh};
  mirrorCam.aspect=mw/mh;mirrorCam.updateProjectionMatrix();mirrorRT.setSize(Math.round(mw*Math.min(view.DPR,1)),Math.round(mh*Math.min(view.DPR,1)));
}
// rear-view mirror: the scene seen backwards from just behind the cockpit, rendered small into a target, then drawn
// mirrored (flipped quad) into the top-centre strip of the main canvas. Off on Low quality.
export const mirror={on:true,rect:null};
const mirrorRT=new THREE.WebGLRenderTarget(512,104,{type:THREE.HalfFloatType});
const mirrorCam=new THREE.PerspectiveCamera(20,5,0.3,700);
const mScene=new THREE.Scene(),mCam=new THREE.OrthographicCamera(-1,1,1,-1,0,1);
// mirror shape: chamfered hexagon (same points as the HUD frame, MIRROR_SHAPE), as an alpha mask so the corners show the race view
export const MIRROR_SHAPE=[[0.045,0],[0.955,0],[1,0.42],[0.962,1],[0.038,1],[0,0.42]];
const mirrorMask=(()=>{const c=document.createElement('canvas');c.width=1024;c.height=205;const g=c.getContext('2d');g.fillStyle='#000';g.fillRect(0,0,c.width,c.height);
  g.fillStyle='#fff';g.strokeStyle='#fff';g.lineJoin='round';g.lineWidth=18;g.beginPath();MIRROR_SHAPE.forEach(([x,y],i)=>{const X=9+x*(c.width-18),Y=9+y*(c.height-18);i?g.lineTo(X,Y):g.moveTo(X,Y)});g.closePath();g.fill();g.stroke();
  return new THREE.CanvasTexture(c)})();
{const q=new THREE.Mesh(new THREE.PlaneGeometry(2,2),new THREE.MeshBasicMaterial({map:mirrorRT.texture,alphaMap:mirrorMask,transparent:true,depthTest:false,depthWrite:false}));q.scale.x=-1;mScene.add(q)}
addEventListener('resize',resize);resize();


// camera modes: 0 chase (F1-game style, low and close), 1 far chase, 2 T-cam (on the airbox), 3 cockpit (driver's eyes)
export const CAM_NAMES=['Chase','Far chase','T-cam','Cockpit'];
const CHASE=[{dist:5.6,hgt:1.55,look:7,lookY:0.75,fov:58,follow:0.16},{dist:10,hgt:3.4,look:10,lookY:0.6,fov:62,follow:0.1}];
const ONBOARD=[null,null,{x:-0.5,y:1.34,look:30,lookY:0.35,fov:60},{x:-0.18,y:0.95,look:25,lookY:0.4,fov:62}]
// cockpit eye height (Settings): low = real driver's eye, mid = default, high = sees more of the track
export const COCKPIT={low:{x:-0.16,y:0.8,lookY:0.45},mid:{x:-0.18,y:0.95,lookY:0.4},high:{x:-0.24,y:1.1,lookY:0.33}};;
let ch=null,camY=0,lastMode=-1,lastT=performance.now(),headsOff=null;const _t=new THREE.Vector3();
const COCKPIT_TILT=0.3;   // the cockpit view follows 30% of the body's pitch/roll: the car leans, the view stays planted
const _o=new THREE.Object3D();_o.rotation.order='YZX';
export function resetCamera(){ch=null}
export function renderFrame(cars,meshes,mode,p,ck='mid'){
  const now=performance.now(),rdt=Math.min(0.1,(now-lastT)/1000);lastT=now;
  cars.forEach((c,i)=>{const m=meshes[i];if(!m)return;
    // body height and tilt come from the fixed-step suspension (physics.js suspStep)
    const zb=c.zs??c.z;c.zVis=zb;
    m.position.set(c.x,zb,c.y);m.rotation.order='YZX';m.rotation.set(c.rs||0,-c.h,c.ps||0);
    const u=m.userData;if(!u.nodes)return;
    const vf=c.vx*Math.cos(c.h)+c.vy*Math.sin(c.h);u.spin=(u.spin+vf*rdt/WHEEL_R)%(2*Math.PI);
    setLod(m,c===p||camera.position.distanceTo(m.position)<quality.lod2?1:2);
    if(u.lod===1)animateWheels(m,u.spin,c.steer*steerMax(Math.abs(vf))*2);
    if(u.sw){u.sw.rotation.x=(c.steer||0)*1.4;if(u.sw.userData.dash)updateDash(u.sw.userData.dash,c,now)}});   // wheel + hands: ~80 deg at full lock
  if(p&&sun.castShadow){sun.target.position.set(p.x,p.zVis??p.z??0,p.y);sun.position.copy(sun.target.position).addScaledVector(sunDir,600);sun.target.updateMatrixWorld()}
  for(const m of meshes)if(m&&!m.userData.shadowSet){m.userData.shadowSet=true;m.traverse(o=>{if(o.isMesh)o.castShadow=true})}
  if(p){
    if(mode!==lastMode){lastMode=mode;document.body.classList.toggle('cockpit',mode===3);camera.near=mode>=2?0.05:0.2}
    const sp=Math.hypot(p.vx,p.vy),ob=mode===3?{...ONBOARD[3],...(COCKPIT[ck]||COCKPIT.mid)}:ONBOARD[mode];
    // cockpit: the eye is inside the player's helmet, so hide the head (else its shell slides across the view when the car tilts)
    const pm=meshes[cars.indexOf(p)],hide=mode===3?pm:null;
    if(hide!==headsOff){if(headsOff)headsOff.traverse(o=>{if(o.userData.head)o.visible=true});if(hide)hide.traverse(o=>{if(o.userData.head)o.visible=false});headsOff=hide}
    if(ob){ // fixed to the car body (follows its pitch and roll from the suspension)
      const pz=p.zVis??p.z;ch=p.h;camY=pz;
      if(pm){const f=mode===3?COCKPIT_TILT:1;_o.position.copy(pm.position);_o.rotation.set((p.rs||0)*f,-p.h,(p.ps||0)*f);_o.updateMatrix();
        camera.position.set(ob.x,ob.y,0).applyMatrix4(_o.matrix);camera.lookAt(_t.set(ob.look,ob.lookY,0).applyMatrix4(_o.matrix))}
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
  // mirror pass
  const pm=p&&meshes[cars.indexOf(p)];
  if(pm&&mirror.on&&mirror.rect&&quality.level!=='low'){const fresh=quality.level==='high'||(mirrorFrame++&1)===0;   // medium: re-render the mirror every other frame, show the last image in between
    _o.position.copy(pm.position);_o.rotation.set(0,-p.h,0);_o.updateMatrix();
    mirrorCam.position.set(-0.55,1.3,0).applyMatrix4(_o.matrix);mirrorCam.lookAt(_t.set(-40,0.95,0).applyMatrix4(_o.matrix));
    if(fresh){renderer.setRenderTarget(mirrorRT);renderer.render(scene,mirrorCam);renderer.setRenderTarget(null)}
    const r=mirror.rect;renderer.autoClear=false;renderer.setScissorTest(true);
    renderer.setViewport(r.x,view.H-r.y-r.h,r.w,r.h);renderer.setScissor(r.x,view.H-r.y-r.h,r.w,r.h);renderer.render(mScene,mCam);
    renderer.setScissorTest(false);renderer.setViewport(0,0,view.W,view.H);renderer.autoClear=true}
}
