// Renderer, scene, lights and the chase/cockpit camera.
import * as THREE from 'three';
import{RoomEnvironment}from'../lib/addons/environments/RoomEnvironment.js';
import{MAXV,steerMax}from'./physics.js';
import{setLod,ghostStep,animateWheels,WHEEL_R,updateArms,loadGLB}from'./cars.js';
import{updateDash}from'./dash.js';
import{race,INTRO,cfg}from'./state.js';
import{dressWheels,dressFar,setTyre,wheelUniforms,liveryOf}from'./wheels.js';
import{initFx,updateFx,cameraShake,clearFx,addLooseWheel}from'./fx.js';
import{stepDamage,warmDamage}from'./damage.js';
import{createWeather}from'./weather.js';
import{createLens}from'./lens.js';
import{createNightSky}from'./nightsky.js';
import{fireworkSound}from'./sfx.js';
import{visWet}from'./conditions.js';
import{updatePitCrew,crewLoading,crewNodes}from'./pitcrew.js';
import{pitShot,pitCam}from'./pitcam.js';
import{formShot,airHaze}from'./formation.js';
import{drawFx}from'./setupfx.js';
import{startU}from'./data/tracks.js';
import{parkSafetyCar}from'./raceflags.js';
import{EffectComposer}from'../lib/addons/postprocessing/EffectComposer.js';
import{UnrealBloomPass}from'../lib/addons/postprocessing/UnrealBloomPass.js';
import{ShaderPass}from'../lib/addons/postprocessing/ShaderPass.js';
import{RGBELoader}from'../lib/addons/loaders/RGBELoader.js';

export const view={W:0,H:0,DPR:1};
// the canvas' own edge smoothing is only needed when the scene is drawn straight to it (Low / Medium); High smooths its own
// target. The choice is fixed when the page loads, so after High -> Medium the picture still goes through that target (raw: no grade)
const AA=/^(low|medium)$/.test(cfg.quality)||((cfg.quality==='auto'||!cfg.quality)&&matchMedia('(pointer:coarse)').matches);
export const renderer=new THREE.WebGLRenderer({canvas:document.getElementById('gl'),antialias:AA,powerPreference:'high-performance'});   // laptops with two graphics chips: the fast one
renderer.toneMapping=THREE.ACESFilmicToneMapping;
export const scene=new THREE.Scene();
const roomEnv=(()=>{const pm=new THREE.PMREMGenerator(renderer),t=pm.fromScene(new RoomEnvironment(),0.04).texture;pm.dispose();return t})();scene.environment=roomEnv;
renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;
scene.background=new THREE.Color(0x7fb2e0);scene.fog=new THREE.Fog(0x9cc4e8,250,1400);
export const camera=new THREE.PerspectiveCamera(70,1,0.2,1800);
initFx(scene);
const hemi=new THREE.HemisphereLight(0xffffff,0x3a5a35,1.0);scene.add(hemi);
const sun=new THREE.DirectionalLight(0xfff2d0,1.6);sun.position.set(300,600,200);scene.add(sun,sun.target);
// sun shadows only around the player (cars cast, the realism track receives): a small, sharp map that follows the car
sun.shadow.camera.left=sun.shadow.camera.bottom=-24;sun.shadow.camera.right=sun.shadow.camera.top=24;sun.shadow.camera.near=1;sun.shadow.camera.far=1400;
sun.shadow.mapSize.set(2048,2048);sun.shadow.bias=-0.0004;sun.shadow.normalBias=0.03;
const _fw=new THREE.Vector3();const sunDir=new THREE.Vector3(0.4,0.8,0.3).normalize();let skyTex=null,skyEnv=null,hasSky=false,mirrorFrame=0;
let sunShade=true;   // floodlights come from all sides: no single hard shadow at night (the contact shadows stay)
// night sky from a few colours by height (env.skyRamp: [sine of the elevation, r, g, b], linear); lamps: a ring of
// floodlights for the reflections on the cars, over a lit track
function rampSky(e,W,H,lamps){const D=new Uint16Array(W*H*4),Q=e.skyRamp,G=e.skyGlow,hf=THREE.DataUtils.toHalfFloat;
  for(let j=0;j<H;j++){const el=((j+.5)/H-.5)*Math.PI,s=Math.sin(el);let k=0;while(k<Q.length-2&&s>Q[k+1][0])k++;const a=Q[k],b=Q[k+1],f=Math.max(0,Math.min(1,(s-a[0])/(b[0]-a[0]))),g=f*f*(3-2*f);
    for(let i=0;i<W;i++){let c=[1,2,3].map(q=>a[q]+(b[q]-a[q])*g);if(G){let d=Math.abs((i+.5)/W-G[0]);d=Math.min(d,1-d)/G[1];const w=Math.exp(-d*d)*Math.exp(-Math.max(0,s)*7);c=c.map((v,q)=>v+G[2][q]*w)}if(lamps){if(s<-.03)c=G?[.10,.085,.085]:[.16,.165,.175];const x=(i/W*14)%1,l=el>.36&&el<.5&&x>.32&&x<.68?26:0;c=c.map(v=>v+.03+l)}
      const o=(j*W+i)*4;for(let q=0;q<3;q++)D[o+q]=hf(c[q]);D[o+3]=hf(1)}}
  const t=new THREE.DataTexture(D,W,H,THREE.RGBAFormat,THREE.HalfFloatType);t.mapping=THREE.EquirectangularReflectionMapping;t.magFilter=t.minFilter=THREE.LinearFilter;t.wrapS=THREE.RepeatWrapping;t.needsUpdate=true;return t}
// turn a sky picture (part of a full turn, to the right) so its sun stands where the circuit's sun is
// a circuit's own light from the sky picture: grey: takes blue out of the shade; bounce: the ground below the horizon (sunlit sand)
function toneSky(t,grey,bounce){if(!grey&&!bounce)return;const{data:D,width:W,height:H}=t.image,U=THREE.DataUtils,half=D instanceof Uint16Array,g=v=>half?U.fromHalfFloat(v):v,s=v=>half?U.toHalfFloat(Math.min(v,65000)):v;
  for(let y=0;y<H;y++){const low=bounce?Math.min(1,Math.max(0,(y/H-.5)*40)):0;for(let x=0;x<W;x++){const i=(y*W+x)*4,c=[g(D[i]),g(D[i+1]),g(D[i+2])],l=c[0]*.3+c[1]*.6+c[2]*.1;for(let k=0;k<3;k++)D[i+k]=s((c[k]+(l-c[k])*(grey||0))*(1-low)+(low?bounce[k]*low:0))}}}
function turnSky(t,k){if(!k)return;const{data:D,width:W,height:H}=t.image,q=Math.round(k*W)*4,n=W*4,row=new D.constructor(n);for(let y=0;y<H;y++){row.set(D.subarray(y*n,(y+1)*n));for(let i=0;i<n;i++)D[y*n+(i+q)%n]=row[i]}}
// per-venue light, white balance, sky and haze (data/tracks.js env)
let wxLook=null,lens=null,nightSky=null;
export function applyEnv(e){
  if(!e)return;if(wxLook){wxLook.dispose();wxLook=null}if(lens){lens.dispose();lens=null}
  if(nightSky){nightSky.dispose();nightSky=null}if(e.stars||e.fireworks){nightSky=createNightSky(scene,e);nightSky.onBurst=fireworkSound}
  const az=e.sun[0]*Math.PI/180,el=e.sun[1]*Math.PI/180;
  sun.position.set(Math.sin(az)*Math.cos(el)*1000,Math.sin(el)*1000,Math.cos(az)*Math.cos(el)*1000);
  // sky picture (Phase 4e): background + reflections from a real sky panorama; the sun is placed where it is in the picture
  if(skyTex){skyTex.dispose();skyTex=null}if(skyEnv){skyEnv.dispose();skyEnv=null}scene.environment=roomEnv;
  const sky=e.skyHdr||e.skyImg||e.skyRamp;
  if(sky){const[u,elv]=e.skySun,phi=(u-0.5)*2*Math.PI,ee=(e.sunEl??elv)*Math.PI/180;   // sunEl: light higher than the picture's sun (midday look)sun.position.set(Math.cos(ee)*Math.cos(phi)*1000,Math.sin(ee)*1000,Math.cos(ee)*Math.sin(phi)*1000);
    if(e.skyRamp){skyTex=rampSky(e,64,512,false);const t=rampSky(e,256,128,!!e.lamps),pm=new THREE.PMREMGenerator(renderer);skyEnv=pm.fromEquirectangular(t).texture;pm.dispose();t.dispose();scene.environment=skyEnv}
    else if(e.skyHdr){   // HDR sky (real brightness: the sun disk blooms); lighting from a small copy with the sun clamped
      const L=new RGBELoader();L.setDataType(THREE.HalfFloatType);
      L.load(e.skyHdr,t=>{turnSky(t,e.skyTurn);t.mapping=THREE.EquirectangularReflectionMapping;skyTex=t;scene.background=t});
      L.load(e.skyEnv||e.skyHdr,t=>{turnSky(t,e.skyTurn);toneSky(t,e.skyGrey,e.skyBounce);t.mapping=THREE.EquirectangularReflectionMapping;const pm=new THREE.PMREMGenerator(renderer);skyEnv=pm.fromEquirectangular(t).texture;pm.dispose();t.dispose();scene.environment=skyEnv})}
    else new THREE.TextureLoader().load(e.skyImg,t=>{t.mapping=THREE.EquirectangularReflectionMapping;t.colorSpace=THREE.SRGBColorSpace;skyTex=t;scene.background=t;
      const pm=new THREE.PMREMGenerator(renderer);skyEnv=pm.fromEquirectangular(t).texture;pm.dispose();scene.environment=skyEnv})}
  sunDir.copy(sun.position).normalize();hasSky=!!sky;sunShade=!e.night;applyShadow();
  sun.color.set(e.sunColor);sun.intensity=e.sunI;
  hemi.color.set(e.hemi[0]);hemi.groundColor.set(e.hemi[1]);hemi.intensity=e.hemi[2];
  scene.background=new THREE.Color(e.sky);scene.fog.color.set(e.fog);scene.fog.near=e.fogNear;scene.fog.far=e.fogFar;
  renderer.toneMappingExposure=e.exposure??1;
  // colour grade per venue (benchmark: bright, saturated midday broadcast look)
  {const g=e.grade||{};grade.uniforms.sat.value=g.sat??1.12;grade.uniforms.con.value=g.con??1.06;grade.uniforms.warm.value=g.warm??0.02;grade.uniforms.vig.value=g.vig??0.18}
  camera.far=Math.max(1800,e.fogFar+200);camera.updateProjectionMatrix();if(sky)scene.background=skyTex||scene.background;
}

// Post (High/Ultra on sky-lit circuits, PLAN Phase M): HDR render -> soft bloom on bright highlights -> tone map ->
// colour grade (saturation, contrast, white balance, light vignette): the "broadcast" look of the references
const composer=new EffectComposer(renderer,new THREE.WebGLRenderTarget(1,1,{type:THREE.HalfFloatType,depthBuffer:false}));
// the 3D picture gets its own target: only it needs edge smoothing (4x), the full-screen steps after it do not
const sceneRT=new THREE.WebGLRenderTarget(1,1,{type:THREE.HalfFloatType,samples:4});
const bloom=new UnrealBloomPass(new THREE.Vector2(256,256),0.14,0.35,1.6);   // only true highlights (sun glints, chrome), no haze on white paint
// tone map, sRGB (both as in OutputPass) and grade in one step, straight to the screen
export const grade=new ShaderPass({uniforms:{tDiffuse:{value:null},exposure:{value:1},raw:{value:0},sat:{value:1.12},con:{value:1.06},warm:{value:0.02},vig:{value:0.18}},
  vertexShader:'varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}',
  fragmentShader:`uniform sampler2D tDiffuse;uniform float sat,con,warm,vig,exposure,raw;varying vec2 vUv;
  vec3 fit(vec3 v){return (v*(v+.0245786)-.000090537)/(v*(.983729*v+.4329510)+.238081);}
  void main(){vec4 c=texture2D(tDiffuse,vUv);
    c.rgb=mat3(.59719,.07600,.02840,.35458,.90834,.13383,.04823,.01566,.83777)*(c.rgb*exposure/.6);
    c.rgb=clamp(mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602)*fit(c.rgb),0.,1.);
    c.rgb=mix(pow(c.rgb,vec3(.41666))*1.055-vec3(.055),c.rgb*12.92,vec3(lessThanEqual(c.rgb,vec3(.0031308))));
    if(raw>.5){gl_FragColor=vec4(c.rgb,1.);return;}
    float l=dot(c.rgb,vec3(0.2126,0.7152,0.0722));
    c.rgb=mix(vec3(l),c.rgb,sat);c.rgb=(c.rgb-0.5)*con+0.5;c.rgb*=vec3(1.0+warm,1.0,1.0-warm);
    vec2 d=vUv-0.5;c.rgb*=1.0-vig*dot(d,d)*1.6;gl_FragColor=vec4(clamp(c.rgb,0.0,1.0),c.a);}`});
// guard before bloom: a single invalid (NaN/Inf) or extreme pixel would be smeared over the screen by the blur
const sane=new ShaderPass({uniforms:{tDiffuse:{value:null}},vertexShader:'varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}',
  fragmentShader:'uniform sampler2D tDiffuse;varying vec2 vUv;void main(){vec4 c=texture2D(tDiffuse,vUv);bvec3 bad=bvec3(!(c.r==c.r)||c.r>6e4,!(c.g==c.g)||c.g>6e4,!(c.b==c.b)||c.b>6e4);if(any(bad))c.rgb=vec3(0.0);gl_FragColor=vec4(min(c.rgb,vec3(48.0)),1.0);}'});
{const quad=sane.render.bind(sane);sane.render=(r,w)=>{r.setRenderTarget(sceneRT);r.clear();r.render(scene,camera);quad(r,w,sceneRT)}}
{const quad=grade.render.bind(grade);grade.render=(r,w,b)=>{grade.uniforms.exposure.value=r.toneMappingExposure;grade.uniforms.raw.value=bloom.enabled?0:1;quad(r,w,b)}}
composer.addPass(sane);composer.addPass(bloom);composer.addPass(grade);
const fine=()=>hasSky&&(quality.level==='high'||quality.level==='ultra'),usePost=()=>fine()||(!AA&&quality.level!=='low');

const hud=document.getElementById('c');
export const hudCtx=hud.getContext('2d');
// Quality: render resolution (pixel ratio cap) and how near AI cars switch to their simple model.
// auto = Medium on touch devices (phones/tablets), High on computers.
// shadow: map size and half-width (m) of the sun-shadow area that follows the camera (0 = off)
// cost is mostly pixels (measured on an Intel UHD 630): High renders at 1x with post + shadows, Ultra at 1.5x
// lodHi: AI cars use the full-detail model inside this distance (m); lod2: merged distant model beyond this
export const QUALITY={low:{dpr:0.75,lod2:18,lodHi:0,shadow:0,shR:0},medium:{dpr:1,lod2:30,lodHi:30,shadow:1024,shR:30},high:{dpr:1.5,lod2:60,lodHi:55,shadow:2048,shR:60},ultra:{dpr:2,lod2:140,lodHi:110,shadow:4096,shR:95}};
export const quality={level:'high',...QUALITY.high};
export function setQuality(q){
  const lv=q==='auto'||!QUALITY[q]?(matchMedia('(pointer:coarse)').matches?'medium':'high'):q;
  Object.assign(quality,{level:lv},QUALITY[lv]);applyShadow();resize();return lv;
}
// sun shadows (sky-lit circuits): map size and area by Quality; the area follows the camera
function applyShadow(){
  sun.castShadow=hasSky&&sunShade&&quality.shadow>0;if(!sun.castShadow)return;
  const c=sun.shadow.camera,r=quality.shR;c.left=c.bottom=-r;c.right=c.top=r;c.updateProjectionMatrix();
  if(sun.shadow.mapSize.x!==quality.shadow){sun.shadow.mapSize.set(quality.shadow,quality.shadow);if(sun.shadow.map){sun.shadow.map.dispose();sun.shadow.map=null}}
}
export function resize(){
  view.DPR=Math.min(devicePixelRatio||1,quality.dpr);
  const rot=matchMedia('(orientation:portrait) and (pointer:coarse)').matches; // #game is rotated 90° on portrait touch screens (index.html)
  view.W=rot?innerHeight:innerWidth;view.H=rot?innerWidth:innerHeight;
  hud.width=view.W*view.DPR;hud.height=view.H*view.DPR;
  renderer.setPixelRatio(view.DPR);renderer.setSize(view.W,view.H,false);composer.setPixelRatio(view.DPR);composer.setSize(view.W,view.H);sceneRT.setSize(composer._width*view.DPR,composer._height*view.DPR);
  camera.aspect=view.W/view.H;camera.updateProjectionMatrix();
  // mirror strip (CSS px): top centre, about a third of the width; the HUD frames the same rect
  const u=Math.max(0.62,Math.min(view.H*0.00093,view.W*0.00052,1.4)),mw=Math.round(Math.min(MW*u,view.W*0.36)),mh=Math.round(mw*MH/MW);
  mirror.rect={x:Math.round((view.W-mw)/2),y:Math.round(Math.max(12,view.H*0.022)),w:mw,h:mh};
  mirrorCam.aspect=mw/mh;mirrorCam.updateProjectionMatrix();mirrorRT.setSize(Math.round(mw*Math.min(view.DPR,1)),Math.round(mh*Math.min(view.DPR,1)));
}
// rear-view mirror: the scene seen backwards from just behind the cockpit, rendered small into a target, then drawn
// mirrored (flipped quad) into the top-centre strip of the main canvas. Off on Low quality.
export const mirror={on:true,rect:null};
export const photo={cam:null};
// turn a wing about the axis across the car, round its own middle
const _tb=new THREE.Box3(),_tv=new THREE.Vector3(),_tq=new THREE.Quaternion();
function tilt(car,w,a){if(!w)return;let T=w.userData.tilt;if(!T){w.updateWorldMatrix(true,true);w.parent.updateWorldMatrix(true,false);T=w.userData.tilt={q:w.quaternion.clone(),p:w.position.clone(),c:w.parent.worldToLocal(_tb.setFromObject(w).getCenter(new THREE.Vector3())),ax:new THREE.Vector3(0,0,1).applyQuaternion(car.getWorldQuaternion(_tq)).applyQuaternion(w.parent.getWorldQuaternion(new THREE.Quaternion()).invert()).normalize()}}
  _tq.setFromAxisAngle(T.ax,a);w.quaternion.copy(T.q).premultiply(_tq);w.position.copy(_tv.copy(T.p).sub(T.c).applyQuaternion(_tq).add(T.c))}
const mirrorRT=new THREE.WebGLRenderTarget(512,104,{type:THREE.HalfFloatType});
const mirrorCam=new THREE.PerspectiveCamera(20,5,0.3,700);
const mirrorRain={value:0};
const mScene=new THREE.Scene(),mCam=new THREE.OrthographicCamera(-1,1,1,-1,0,1);
// mirror shape: wide, a gently arched top, nearly upright sides and round corners; the HUD frame uses the same points, and an
// alpha mask lets the corners show the race view
const MW=640,MH=136,roundShape=()=>{const S=[[34,7],[320,-5,606,7],[636,9,637,36],[631,106],[628,131,602,132],[320,137,38,132],[12,131,9,106],[3,36],[4,9,34,7]],P=[S[0]];   // in 640 x 136: points, or control point + end point of a curve
  for(const q of S.slice(1)){const a=P[P.length-1];if(q.length===2)P.push(q);else for(let i=1;i<=16;i++){const t=i/16,u=1-t;P.push([u*u*a[0]+2*u*t*q[0]+t*t*q[2],u*u*a[1]+2*u*t*q[1]+t*t*q[3]])}}
  return P.map(([x,y])=>[x/MW,y/MH])};
export const MIRROR_SHAPE=roundShape();
const mirrorMask=(()=>{const c=document.createElement('canvas');c.width=1024;c.height=218;const g=c.getContext('2d');g.fillStyle='#000';g.fillRect(0,0,c.width,c.height);
  g.fillStyle='#fff';g.strokeStyle='#fff';g.lineJoin='round';g.lineWidth=18;g.beginPath();MIRROR_SHAPE.forEach(([x,y],i)=>{const X=9+x*(c.width-18),Y=9+y*(c.height-18);i?g.lineTo(X,Y):g.moveTo(X,Y)});g.closePath();g.fill();g.stroke();
  return new THREE.CanvasTexture(c)})();
{const q=new THREE.Mesh(new THREE.PlaneGeometry(2,2),new THREE.MeshBasicMaterial({map:mirrorRT.texture,alphaMap:mirrorMask,transparent:true,depthTest:false,depthWrite:false}));q.scale.x=-1;mScene.add(q);
  // slightly domed, cool-tinted glass, shaded at the rim; beads of water on it in the rain
  q.material.onBeforeCompile=sh=>{sh.uniforms.uRain=mirrorRain;sh.fragmentShader=sh.fragmentShader.replace('#include <common>',`#include <common>
uniform float uRain;vec2 h22(vec2 p){vec3 a=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));a+=dot(a,a.yzx+33.33);return fract((a.xx+a.yz)*a.zy);}
vec3 bead(vec2 uv,float n,float k){vec2 g=uv*vec2(5.,1.)*n,c=floor(g),h=h22(c+k*17.),o=fract(g)-.25-.5*h;float r=.10+.16*h22(c+k*31.).x,d=length(o)/r;return step(1.-.55*uRain,h22(c+k*7.).y)*vec3(o/r,1.)*step(d,1.)*(1.-d*d*.3);}`)
    .replace('#include <map_fragment>',`vec2 mq=vMapUv-.5;vec2 mu=.5+mq*(.955+.18*dot(mq,mq));vec3 bd=vec3(0.);
  if(uRain>.01){bd=bead(vMapUv,5.,1.);if(bd.z<.01)bd=bead(vMapUv,9.,2.);mu-=bd.xy*vec2(.03,.13);}
  vec4 mc=texture2D(map,clamp(mu,.004,.996));float rim=smoothstep(.5,.30,abs(mq.x))*smoothstep(.5,.24,abs(mq.y));
  mc.rgb=mix(mc.rgb,vec3(dot(mc.rgb,vec3(.33))),.06*uRain)*vec3(.90,.97,1.)*mix(.72,1.,rim);
  mc.rgb*=1.-.28*bd.z*smoothstep(.5,1.,length(bd.xy));mc.rgb+=.22*bd.z*smoothstep(.35,.0,length(bd.xy-vec2(-.35,.4)));
  diffuseColor*=mc;`)};}
addEventListener('resize',resize);resize();


// camera modes: 0 chase (F1-game style, low and close), 1 far chase, 2 T-cam (on the airbox), 3 cockpit (driver's eyes)
export const CAM_NAMES=['Chase','Far chase','T-cam','Cockpit','Wheel cam'];
const CHASE=[{dist:5.6,hgt:1.55,look:7,lookY:0.75,fov:58,follow:0.16},{dist:10,hgt:3.4,look:10,lookY:0.6,fov:62,follow:0.1}];
// 2 T-cam: on the front edge of the T-cam pod just behind the helmet, tilted ~25 degrees down so the top half of the
// helmet sits at the bottom of the frame with the halo and wheel above it (Monoposto / broadcast style)
const ONBOARD=[null,null,{x:-0.4,y:1.3,look:30,lookY:-12.69,fov:74},{x:-0.03,y:0.86,look:25,lookY:-2.9,fov:52},{wheel:true,fov:66}]   // 4: low beside the front-left tyre (PLAN Phase M stage 10)
// cockpit eye height (Settings): low = real driver's eye, mid = default, high = sees more of the track
// eye heights match the seated driver's helmet (tools/pose_incar_driver.py: helmet centre 0.78 m, eyes ~0.82 m)
// a soft fill light over the cockpit (the tub is otherwise nearly black): always in the scene so the light count never
// changes (no shader recompiles), zero intensity outside the cockpit view
const cockpitFill=new THREE.PointLight(0xfff2e4,0,1.8,2);scene.add(cockpitFill);
const COCKPIT_FILL=0.85,LOOK_INTO=0.3;let lookSteer=0,camSurge=0;
export const COCKPIT={low:{x:-0.03,y:0.82,lookY:-2.6},mid:{x:-0.03,y:0.86,lookY:-2.9},high:{x:-0.05,y:0.9,lookY:-3.0}};   // under the halo bar with a tighter view (Monoposto-like): halo at the top edge, wheel at the bottom, road between
const angD=(a,b)=>{let d=a-b;while(d>Math.PI)d-=2*Math.PI;while(d<-Math.PI)d+=2*Math.PI;return d};
let tvAt=null,camHill=0,camOff=0,camRoll=0,ch=null,camY=0,lastMode=-1,lastT=performance.now(),headsOff=null;const _t=new THREE.Vector3();
// wheel cam: the front-left wheel's centre in the car's own frame (measured once per car model, cars differ a little)
const _wv=new THREE.Vector3();
// T-cam: the airbox reaches further forward on some cars (the Haas hid the driver and the front wheels behind its own top).
// A long airbox: the camera keeps the usual spot and does not draw what is right under its lens (near), so the helmet stays in
// the picture. A slightly long one: it moves the few cm to the front edge
function tcamPos(pm,ob){const u=pm.userData;if(u.tcam)return u.tcam;let f=-1;const v=new THREE.Vector3(),b=u.nodes&&u.nodes.body;
  if(b){pm.updateMatrixWorld(true);const inv=pm.matrixWorld.clone().invert(),m=new THREE.Matrix4();
    b.traverse(o=>{if(!o.isMesh||!o.visible)return;const p=o.geometry.attributes.position,I=o.geometry.index,n=I?I.count:p.count;m.multiplyMatrices(inv,o.matrixWorld);
      for(let i=0;i<n;i++){v.fromBufferAttribute(p,I?I.getX(i):i).applyMatrix4(m);if(v.y>1.12&&Math.abs(v.z)<.14&&v.x<.2&&v.x>f)f=v.x}})}
  if(f>-.3)return u.tcam={x:ob.x,y:ob.y,near:.32};
  const x=Math.max(ob.x,f-.03);return u.tcam={x,y:ob.y+(x-ob.x)*.35,near:.05}}
function wheelCamPos(pm){const u=pm.userData;if(u.wheelCam)return u.wheelCam;const n=u.nodes&&u.nodes.wheel_FL;
  if(!n)return u.wheelCam=new THREE.Vector3(1.75,0.36,-0.8);
  pm.updateMatrixWorld(true);const b=new THREE.Box3().setFromObject(n);b.getCenter(_wv);u.wheelCam=pm.worldToLocal(_wv.clone());
  if(u.wheelCam.z>0)u.wheelCam.z*=-1;   // left side of the car (-z)
  return u.wheelCam}
const COCKPIT_TILT=0.3;   // the cockpit view follows 30% of the body's pitch/roll: the car leans, the view stays planted
const _o=new THREE.Object3D();_o.rotation.order='YZX';
let pitLift=0;
export function resetCamera(){ch=null;pitLift=0}
// grid fly-over (PLAN Phase M stage 5): from high in front of the start line, back over the grid, down into the
// normal camera behind the player; a smooth spline for position and for the look-at point
const _ip=[0,1,2,3,4].map(()=>new THREE.Vector3()),_il=[0,1,2,3,4].map(()=>new THREE.Vector3()),_cp=new THREE.CatmullRomCurve3(_ip),_cl=new THREE.CatmullRomCurve3(_il),_d=new THREE.Vector3();
function introCam(T,p){
  const t=Math.min(1,Math.max(0,1-race.intro/INTRO)),e=t*t*(3-2*t),s0=startU(T),s=T.pts[s0],a=T.ang(s0),f=[Math.cos(a),Math.sin(a)],n=T.nrm(s0),y=T.elev[s0];
  const P=(al,lat,h,v)=>v.set(s[0]+f[0]*al+n[0]*lat,y+h,s[1]+f[1]*al+n[1]*lat);
  camera.getWorldDirection(_d);_il[4].copy(camera.position).addScaledVector(_d,30);_ip[4].copy(camera.position);
  const q=T.info.flyIn??1;   // how far to the sides it swings (less between grandstand roofs)
  P(70,-22*q,26,_ip[0]);P(10,16*q,14,_ip[1]);P(-30,-10,6,_ip[2]);_ip[3].set(p.x-Math.cos(p.h)*16,(p.zVis??p.z)+3.2,p.y-Math.sin(p.h)*16);
  P(-30,0,0,_il[0]);P(-40,0,1,_il[1]);_il[2].set(p.x,(p.zVis??p.z)+1,p.y);_il[3].set(p.x+Math.cos(p.h)*20,(p.zVis??p.z)+1,p.y+Math.sin(p.h)*20);
  camera.position.copy(_cp.getPoint(e));camera.lookAt(_cl.getPoint(e));camera.fov=48+t*14;
}
// contact shadow under every car (soft ambient occlusion where the car meets the road, darkest under the tyres): keeps
// cars grounded in shade, where the sun shadow disappears
const contactTex=(()=>{const c=document.createElement('canvas');c.width=128;c.height=256;const g=c.getContext('2d');
  const blob=(x,y,rx,ry,a)=>{const gr=g.createRadialGradient(0,0,0,0,0,1);gr.addColorStop(0,`rgba(0,0,0,${a})`);gr.addColorStop(1,'rgba(0,0,0,0)');g.save();g.translate(x,y);g.scale(rx,ry);g.fillStyle=gr;g.beginPath();g.arc(0,0,1,0,7);g.fill();g.restore()};
  blob(64,128,60,126,0.5);blob(64,128,40,110,0.45);for(const[x,y]of[[22,50],[106,50],[22,206],[106,206]]){blob(x,y,24,38,0.7);blob(x,y,13,22,0.85)}   // floor (soft + core), then the four tyres (wide + tight contact patch)
  const t=new THREE.CanvasTexture(c);return t})();
const contactMat=new THREE.MeshBasicMaterial({map:contactTex,transparent:true,depthWrite:false,color:0x000000,polygonOffset:true,polygonOffsetFactor:-4,polygonOffsetUnits:-4});
contactMat.onBeforeCompile=sh=>{sh.fragmentShader=sh.fragmentShader.replace('#include <map_fragment>','vec4 sampledDiffuseColor=texture2D(map,vMapUv);diffuseColor=vec4(0.0,0.0,0.0,sampledDiffuseColor.a);')};
const contactGeo=new THREE.PlaneGeometry(2.5,5.9).rotateX(-Math.PI/2).rotateY(Math.PI/2);   // 5.9 m along the car (local x), 2.5 m across
// safety car ('Mercedes SLS Safety Car' by Dave Love, CC BY 4.0): loaded with the first race, shown while race.sc is out;
// wheels spin, the roof light bar flashes amber
let scCar=null,scLoad=null;const scMats=[];
function loadSafetyCar(){if(scLoad)return;scLoad=loadGLB('assets/cars/safety_car.glb').then(g=>{scCar=g.clone(true);scCar.visible=false;
  scCar.traverse(o=>{if(o.isMesh){o.castShadow=true;if(o.material&&/safety_light/.test(o.material.name)){o.material=o.material.clone();o.material.emissive=new THREE.Color(0xff9a10);scMats.push(o.material)}}});
  scCar.userData.wheels=['wheel_FL','wheel_FR','wheel_RL','wheel_RR'].map(n=>scCar.getObjectByName(n)).filter(Boolean);joinRims(scCar);scene.add(scCar)}).catch(()=>{})}
// in the model the rims, nuts and badges are parts of the body: each goes to the wheel it lies in, or only the tyres turn (calipers stay)
function joinRims(car){car.updateMatrixWorld(true);const W=car.userData.wheels,L=[],b=new THREE.Box3(),c=new THREE.Vector3();
  car.traverse(o=>{if(o.isMesh&&!W.includes(o.parent)&&/^(material|chrome|details)$/.test(o.material.name))L.push(o)});
  for(const o of L){b.setFromObject(o);for(const w of W){w.getWorldPosition(c);const r=.33,s=Math.sign(c.z);
    if(b.min.x>c.x-r&&b.max.x<c.x+r&&b.min.y>c.y-r&&b.max.y<c.y+r&&Math.min(b.min.z*s,b.max.z*s)>.6){w.attach(o);break}}}}
const scParked={T:null};
function updateSafetyCar(dt,now){
  if(race.track&&!scLoad)loadSafetyCar();
  if(!scCar)return;const T=race.track,on=!!(race.sc&&!race.sc.gone&&race.sc.x!=null);   // not out: it stands at the end of the pit lane, lights off
  if(!on&&!(T&&T.info.pit)){scCar.visible=false;return}
  if(!on&&scParked.T!==T){scParked.T=T;parkSafetyCar(T,scParked)}const S=on?race.sc:scParked;scCar.visible=on||!!race.form||Math.hypot(camera.position.x-S.x,camera.position.z-S.y)<350;if(!scCar.visible)return;
  const y=S.z??(T.__surfY&&T.__surfY(S.x,S.y,T.elev[S.idx]))??(T.ground?(q=>T.ground.at(q.i,q.t,q.s,T.step).z)(T.project(S.x,S.y,S.idx)):T.elev[S.idx]);   // the surface the cars stand on
  // it stands on its four wheels like the cars do: on a slope one height and no tilt left it hanging in the air
  let h=y,tp=0,tr=0;if(T.__surfY){const fx=Math.cos(S.h),fz=Math.sin(S.h),Y=[];for(const[a,b]of[[1.39,.83],[1.39,-.83],[-1.31,.83],[-1.31,-.83]]){const q=T.__surfY(S.x+fx*a-fz*b,S.y+fz*a+fx*b,y);if(q!=null&&Math.abs(q-y)<.8)Y.push(q)}
    if(Y.length===4){h=(Y[0]+Y[1]+Y[2]+Y[3])/4;tp=Math.atan((Y[0]+Y[1]-Y[2]-Y[3])/2/2.7);tr=-Math.atan((Y[0]+Y[2]-Y[1]-Y[3])/2/1.66)}}
  {const k=S._ty==null||Math.hypot(S.x-S._tx,S.y-S._tz)>8?1:1-Math.exp(-dt/.06);S._to=k===1?h-y:S._to+(h-y-S._to)*k;S._tp=k===1?tp:S._tp+(tp-S._tp)*k;S._tr=k===1?tr:S._tr+(tr-S._tr)*k;S._tx=S.x;S._tz=S.y;S._ty=1}
  scCar.position.set(S.x,y+S._to,S.y);scCar.rotation.set(S._tr,-S.h,S._tp,'YZX');
  S.spin=(S.spin||0)-Math.min(0.3,S.v*dt/0.35);for(const w of scCar.userData.wheels)w.rotation.z=S.spin;
  const ph=(now/1000*2.6)%1,flash=!on?0:ph<0.12||(ph>0.24&&ph<0.36)?6:0.15;for(const m of scMats)m.emissiveIntensity=flash}
// a torn-off wheel: a copy of the car's own wheel (tyre, rim, brake) thrown clear, bouncing and rolling (fx.js)
function throwWheel(w,c,k){w.updateMatrixWorld(true);const cl=w.clone(true);cl.visible=true;w.matrixWorld.decompose(cl.position,cl.quaternion,cl.scale);scene.add(cl);
  const fx=Math.cos(c.h),fz=Math.sin(c.h),side=k%2?1:-1;
  addLooseWheel(cl,c.vx*0.8-fz*side*6+(Math.random()-0.5)*4,3+Math.random()*3,c.vy*0.8+fx*side*6+(Math.random()-0.5)*4,(c.zSurf??c.z),c.h)}
const contacts=new Map();let fxCars=null;
// Behind the loading screen: everything the race will show (both car models, the crews, the safety car) goes to the graphics
// card before the grid appears: shaders built side by side, pictures sent a few at a time, then one hidden full draw.
// Doing this as things came into view froze the picture for up to 2.7 s before lights out.
let noDraw=false,formOn=false,cutF=null,cutN=0;
// The sun shadow draws everything with one shared material, and three.js notices only by chance that it needs another variant of
// it (with or without a picture, one or two sides): that shader was then built in the middle of the race, often at the pit entry,
// a long freeze on Windows. Every variant the scene can ask for is built here instead, and kept.
let depthKeep=[];
function shadowShaders(){if(!sun.castShadow||!sun.shadow.map)return null;const g=new THREE.Scene(),seen=new Set(),keep=[],SIDE={[THREE.FrontSide]:THREE.BackSide,[THREE.BackSide]:THREE.FrontSide,[THREE.DoubleSide]:THREE.DoubleSide};let pic=null;
  scene.traverse(o=>{if(!pic&&o.isMesh&&o.material&&o.material.map&&o.material.map.image)pic=o.material.map});if(!pic)return null;
  scene.traverse(o=>{if(!o.isMesh||!o.castShadow||o.customDepthMaterial||!o.geometry)return;for(const m of[].concat(o.material)){const side=m.shadowSide??SIDE[m.side],k=[side,!!o.isInstancedMesh,!!o.instanceColor,!!o.isSkinnedMesh,o.geometry.morphAttributes.position?.length||0].join();if(seen.has(k))continue;seen.add(k);
    for(const map of[null,pic]){const d=new THREE.MeshDepthMaterial({depthPacking:THREE.RGBADepthPacking,map,side});let c;
      if(o.isInstancedMesh){c=new THREE.InstancedMesh(o.geometry,d,1);if(o.instanceColor)c.instanceColor=o.instanceColor}else if(o.isSkinnedMesh){c=new THREE.SkinnedMesh(o.geometry,d);c.skeleton=o.skeleton}else c=new THREE.Mesh(o.geometry,d);
      if(o.morphTargetInfluences)c.morphTargetInfluences=o.morphTargetInfluences;g.add(c);keep.push(d)}}});
  const fog=scene.fog;scene.fog=null;renderer.setRenderTarget(sun.shadow.map);let p;try{p=renderer.compileAsync(g,camera,scene)}finally{scene.fog=fog;renderer.setRenderTarget(null)}const old=depthKeep;depthKeep=keep;return p.finally(()=>old.forEach(m=>m.dispose()))}
export async function prepareRace(cars,meshes,p,ck,onStep=()=>{},later=[]){
  const rest=()=>new Promise(r=>setTimeout(r,0)),limit=(pr,ms)=>Promise.race([Promise.resolve(pr).catch(()=>{}),new Promise(r=>setTimeout(r,ms))]);
  noDraw=true;try{renderFrame(cars,meshes,0,p,ck);await limit(Promise.all([scLoad,crewLoading()]),20000);renderFrame(cars,meshes,0,p,ck)}finally{noDraw=false}onStep(.15);await rest();
  meshes.forEach((m,i)=>{const u=m&&m.userData;if(!u||!u.wu)return;dressWheels(u.lo||u.nodes,u.wu,cars[i]===p&&!u.hiNodes);if(u.hiNodes)dressWheels(u.hiNodes,u.wu,true)});
  const outs=[usePost()?sceneRT:null];if(quality.level!=='low')outs.push(mirrorRT);   // the main picture and the mirror need their own shaders
  try{const jobs=outs.map(t=>{renderer.setRenderTarget(t);return renderer.compileAsync(scene,camera)});renderer.setRenderTarget(null);await limit(Promise.all(jobs),20000)}finally{renderer.setRenderTarget(null)}
  onStep(.55);const W=warmStart(meshes,outs);
  const tex=new Set(),drawn=o=>{for(let q=o;q;q=q.parent)if(q.isMesh&&!q.visible)return false;return true};
  scene.traverse(o=>{if(o.material&&drawn(o))for(const mt of[].concat(o.material))for(const k in mt){const t=mt[k];if(t&&t.isTexture&&t.image&&!t.isRenderTargetTexture)tex.add(t)}});
  let t0=performance.now(),n=0;for(const t of tex){renderer.initTexture(t);n++;if(performance.now()-t0>30){onStep(.55+.35*n/tex.size);await rest();t0=performance.now()}}
  onStep(.9);await rest();
  const back=[],show=o=>{if(o){back.push([o,'visible',o.visible]);o.visible=true}};
  for(const m of meshes){const u=m&&m.userData;if(u&&u.nodes)for(const o of[u.hiRoot,u.hiDriver,u.driver,...Object.values(u.lo||u.nodes),...Object.values(u.ghost||{})])show(o)}
  show(scCar);crewNodes().forEach(show);later.forEach(show);   // later: what only appears once the race is on
  scene.traverse(o=>{if(o.isInstancedMesh){show(o);if(!o.count){back.push([o,'count',0]);o.count=1}}
    const g=o.geometry;if(g&&g.isInstancedBufferGeometry&&!g.instanceCount){show(o);back.push([g,'instanceCount',0]);g.instanceCount=1}if(g&&g.drawRange.count===0){back.push([g.drawRange,'count',0]);g.drawRange.count=3}});
scene.traverse(o=>{if(o.frustumCulled&&(o.isMesh||o.isPoints||o.isSprite)){back.push([o,'frustumCulled',true]);o.frustumCulled=false}});
  try{for(const t of outs){renderer.setRenderTarget(t);renderer.render(scene,t===mirrorRT?mirrorCam:camera)}}finally{renderer.setRenderTarget(null);for(let i=back.length;i--;){const[o,k,v]=back[i];o[k]=v}}
  const sh=shadowShaders();if(sh)await limit(sh,8000);
  {let t=performance.now();for(const q of renderer.info.programs.slice()){q.getUniforms();if(performance.now()-t>30){await rest();t=performance.now()}}}   // a shader's first use costs time too: not in the race
  await warmNow(W,outs,k=>onStep(.9+.1*k));warmLater(W);onStep(1)}
// What damaged and dissolving cars need, so that a crash doesn't freeze the picture: about 110 materials, each frozen for 0.1-0.3 s the
// first time it is drawn. Their shaders are built together while the pictures load and drawn behind the loading screen, for up to WARM_MS;
// what is left over (a new computer, or the first time after an update) waits for the garage or the formation lap, never while you drive
const WARM_MS=7000;let warmId=0,frameN=0;export const warm={left:0};
const driving=()=>{const p=race.player;return!!p&&!race.form&&(race.state==='race'||race.state==='count')&&!p.done&&!p.dnf&&!(p.pit&&p.pit.phase==='garage')};
function warmBuild(x,outs){const L=[],back=renderer.getRenderTarget(),fog=scene.fog,m=x.material,d=x.userData.depth;
  try{for(const t of d?[sun.shadow.map]:outs){if(d&&!t)continue;renderer.setRenderTarget(t);if(d){scene.fog=null;x.material=x.customDepthMaterial}L.push(renderer.compileAsync(x,camera,scene))}}catch(e){console.warn('warm',e)}finally{x.material=m;scene.fog=fog;renderer.setRenderTarget(back)}
  Promise.all(L).catch(()=>{}).then(()=>x.userData.built=true)}
function warmStart(meshes,outs){let pic=null;scene.traverse(o=>{if(!pic&&o.isMesh&&o.material&&o.material.map&&o.material.map.image)pic=o.material.map});
  const W={id:++warmId,jobs:warmDamage(meshes,pic)};warm.left=W.jobs.length;for(const x of W.jobs)if(!x.userData.depth)warmBuild(x,outs);return W}
async function warmNow(W,outs,step){const t0=performance.now(),n=W.jobs.length,wait=ms=>new Promise(r=>setTimeout(r,ms)),gl=renderer.getContext();for(const x of W.jobs)if(x.userData.depth)warmBuild(x,outs);
  while(W.jobs.length&&performance.now()-t0<WARM_MS&&W.id===warmId){const set=W.jobs.filter(x=>x.userData.built).slice(0,6);if(!set.length){await wait(40);continue}
    for(const x of set)scene.add(x);try{for(const t of outs){renderer.setRenderTarget(t);renderer.render(scene,t===mirrorRT?mirrorCam:camera)}}finally{renderer.setRenderTarget(null);for(const x of set)scene.remove(x)}
    const f=gl.fenceSync&&gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE,0);gl.flush();   // until the graphics card is really done with them
    for(let k=0;k<400;k++){await wait(5);if(!f||gl.clientWaitSync(f,0,0)!==gl.TIMEOUT_EXPIRED)break}if(f)gl.deleteSync(f);
    W.jobs=W.jobs.filter(x=>!set.includes(x));warm.left=W.jobs.length;step(1-W.jobs.length/n)}}
async function warmLater(W){const wait=ms=>new Promise(r=>setTimeout(r,ms));
  while(W.jobs.length){await wait(30);if(W.id!==warmId)return;if(driving()){await wait(300);continue}
    const x=W.jobs[0];for(let k=0;k<100&&!x.userData.built;k++)await wait(40);if(W.id!==warmId)return;if(driving())continue;
    W.jobs.shift();scene.add(x);const n=frameN;for(let k=0;k<100&&frameN<n+2;k++)await wait(16);scene.remove(x);warm.left=W.jobs.length}}
export function renderFrame(cars,meshes,mode,p,ck='mid'){
  const now=performance.now(),rdt=Math.min(0.1,(now-lastT)/1000);lastT=now;
  frameN++;
  for(const[m,cs]of contacts)if(!meshes.includes(m)){scene.remove(cs);contacts.delete(m)}   // cars gone (new race / menu)
  if(cars!==fxCars){fxCars=cars;clearFx()}
  // formation lap (formation.js): TV cameras. Through a long lens a car far away is big: the detail follows its size in the
  // picture, the full model only for the few cars round the one in shot
  const form=p&&race.form||null,air=!!form&&form.shot.cam!=='onboard';
  // a cut: the camera goes to its new place before the cars and shadows are chosen for it. They used to follow one frame late: the first
  // picture after the drone had the crude far cars and no shadows, and a slow computer stood still on it
  if(air&&(cutF!==form||cutN!==form.cut)){cutF=form;cutN=form.cut;tvAt=formShot(race,camera,0);form.aim=null;form.fov=0}
  const lens0=air?Math.tan(camera.fov*Math.PI/360)/.55:1;let hiCars=null;
  if(formOn!==air){formOn=air;ch=null;lastMode=-1}
  if(air){const f=form.focus||(form.sc&&race.sc)||cars[0];hiCars=new Set(form.shot.cam==='air'?[]:cars.map(c=>[c,(c.x-f.x)**2+(c.y-f.y)**2]).sort((a,b)=>a[1]-b[1]).slice(0,6).map(q=>q[0]))}
  cars.forEach((c,i)=>{const m=meshes[i];if(!m)return;
    // body height and tilt come from the fixed-step suspension (physics.js suspStep)
    // body height: on the visible road under the four tyres (exact surface where known), plus a small, damped part of the
    // suspension heave; the physics ground's few-cm bumps no longer show as bouncing or lifting
    let zb=c.zs??c.z;const T=race.track;
    let roadP=null,roadR=null;   // from the four tyre points; when a point misses the road mesh, keep the last tilt
    if(c.floor!=null){zb=c.zSurf=c._rb=c.floor;c._ro=0;c._rs=null;roadP=roadR=0}   // in the garage
    else if(T&&T.__surfY){const SY=c.inPit&&T.__pitY||T.__surfY;const fx=Math.cos(c.h),fz=Math.sin(c.h);let sum=0,n=0;const Y=[];
      for(const[a,b]of[[1.7,0.8],[1.7,-0.8],[-1.8,0.8],[-1.8,-0.8]]){let y=SY(c.x+fx*a-fz*b,c.y+fz*a+fx*b,c.z);if(y!=null&&Math.abs(y-c.z)>1)y=null;Y.push(y);if(y!=null){sum+=y;n++}}   // another road far above / below (an underpass, a bridge) is not this one
      // road height under the tyres, lightly smoothed (~0.06 s): the circuit mesh is stepped, and snapping to it every frame
      // bobbed the car ~1 cm a frame on smooth tarmac; the suspension heave (kerbs, bumps) is added on top, unsmoothed
      // when fewer than 3 points hit the road mesh: the physics ground plus the last known offset to the visible road (it
      // used to fall back to the physics height alone, a few cm off - switching between the two was the car's bounce)
      {const heave=Math.max(-0.012,Math.min(0.02,((c.zs??c.z)-c.z)*0.35));let base;
        if(n>=3){base=sum/n;c._ro=base-c.z}else base=c.z+(c._ro||0);
        if(T.info.hills){const o=base-c.z;c._rs=c._rs==null||Math.abs(o-c._rs)>.6||(SY!==T.__surfY&&n>=3)?o:c._rs+(o-c._rs)*(1-Math.exp(-rdt/.06));c._rb=c.z+c._rs}   // climbing 12 m a second, the height itself must not lag: only its offset from the ground is smoothed
        else c._rb=c._rb==null||Math.abs(base-c._rb)>0.6?base:c._rb+(base-c._rb)*(1-Math.exp(-rdt/0.06));c.zSurf=c._rb;zb=c._rb+heave}
      // body tilt from the same four tyre points on the visible road (the physics ground's bumps rocked the car)
      if(n===4){const md=[...Y].sort((a,b)=>a-b),med=(md[1]+md[2])/2,sl=T.info.hills?(Y[0]+Y[1]-Y[2]-Y[3])/4:0;if(SY===T.__surfY)for(let j=0;j<4;j++){const e=med+(j<2?sl:-sl);if(Math.abs(Y[j]-e)>0.035)Y[j]=e}   // a point on a kerb / raised marking (the pit lane has none, and Spa's is banked)
        roadR=Math.atan(((Y[1]+Y[3])-(Y[0]+Y[2]))/2/1.6);
        // (info.hills: a steep lap on a smooth own-built road, where the tilt has to keep up with the slope)
        // pitch over 16 m: the circuit mesh is terraced (flat steps and short ramps), so a wheelbase-long baseline rocked the car
        const pb=T.info.hills?3:8;let yf=SY(c.x+fx*pb,c.y+fz*pb,c.z),yr=SY(c.x-fx*pb,c.y-fz*pb,c.z);const mx=T.info.hills?2.6:1.5;if(yf!=null&&Math.abs(yf-c.z)>mx)yf=null;if(yr!=null&&Math.abs(yr-c.z)>mx)yr=null;
        roadP=yf!=null&&yr!=null?Math.atan((yf-yr)/(2*pb)):Math.atan(((Y[0]+Y[1])-(Y[2]+Y[3]))/2/3.5)}}
    {if(roadP==null&&c._rp==null){roadP=c.pitch||0;roadR=c.roll||0}
     const k=1-Math.exp(-rdt*(T&&T.info.hills?16:3.2));if(roadP!=null){c._rp=c._rp==null?roadP:c._rp+(roadP-c._rp)*k;c._rr=c._rr==null?roadR:c._rr+(roadR-c._rr)*k}roadP=c._rp;roadR=c._rr}
    // plus the stiff suspension's dive / squat / roll (physics.js suspStep)
    c.pv=roadP+(c.dp||0);c.rv=roadR+(c.dr||0);
    // kerbs: each tyre rides up its kerb and its ribs, the body follows stiffly (c.kerb: tyre heights, c.kerbSaus: on a sausage)
    if(T&&T.__kerb&&!c.inPit&&!c.air){const fx=Math.cos(c.h),fz=Math.sin(c.h),K=c.kerb||(c.kerb=[0,0,0,0]),B=c._kb||(c._kb=[0,0,0]);let on=0,sa=0;
      for(let j=0;j<4;j++){const a=j<2?1.7:-1.8,b=j%2?.8:-.8;K[j]=0;const q=T.__kerb(c.x+fx*a-fz*b,c.y+fz*a+fx*b);if(q){K[j]=q.h;on|=1<<j;if(q.s)sa=1}}
      c.kerbOn=on;c.kerbSaus=sa;const f=1-Math.exp(-rdt/.022),lim=v=>Math.max(-.05,Math.min(.05,v));
      B[0]+=((K[0]+K[1]+K[2]+K[3])/4-B[0])*f;B[1]+=(lim((K[1]+K[3]-K[0]-K[2])/2/1.6)-B[1])*f;B[2]+=(lim((K[0]+K[1]-K[2]-K[3])/2/3.5)-B[2])*f;
      zb+=B[0]*.9;c.rv+=B[1]*-1;c.pv+=B[2]}else if(c.kerbOn){c.kerbOn=c.kerbSaus=0;c._kb=null}
    // each wheel stays on its own piece of road while the body moves on its springs above it (suspension travel)
    {const O=c._wo||(c._wo=[0,0,0,0]),still=c.inPit||c.air||c.launch||(c.lost&&c.lost.some(Boolean)),B=c._kb,f=1-Math.exp(-rdt/.014),
      up=zb-(c._rb??zb),dp=(c.dp||0)+(B?B[2]:0),dr=(c.dr||0)-(B?B[1]:0);
      for(let j=0;j<4;j++){const t=still?0:Math.max(-.05,Math.min(.05,(c.kerbOn&&c.kerb?c.kerb[j]:0)-(up+(j<2?1.7:-1.8)*dp-(j%2?.8:-.8)*dr)));O[j]+=(t-O[j])*f}}
    // a missing wheel: that corner sits on the ground (nose / tail down, rolled to that side)
    if(c.lost&&c.lost.some(Boolean)){let dp=0,dr=0;for(let k=0;k<4;k++)if(c.lost[k]){dp+=k<2?-0.05:0.05;dr+=k%2?0.06:-0.06}c.pv+=dp;c.rv+=dr;zb-=0.12}
    // airborne (physics.js launch): a ballistic hop with a spin; bounces, then settles upright or upside down
    if(c.launch){const L=c.launch;c.launch=null;const s=Math.random()<0.5?1:-1;
      c.air={y:0,vy:L.v,p:0,r:0,wp:(Math.random()-0.5)*(L.flip?5:2.4),wr:s*(L.flip?5+Math.random()*4:0.8+Math.random()*1.4),b:0}}
    if(c.inPit&&(c.air||c.launch)){c.air=null;c.launch=null}   // the pit lane drives the car: never airborne / on its back there
    if(c.air){const A=c.air;
      if(!A.rest){A.vy-=9.8*rdt;A.y+=A.vy*rdt;A.p+=A.wp*rdt;A.r+=A.wr*rdt;
        if(A.y<=0&&A.vy<0){A.y=0;A.b++;c.hitFx={imp:10+Math.abs(A.vy)*1.6,lon:0,lat:0};
          if(Math.abs(A.vy)<2.6||A.b>=3){const r=((A.r%(2*Math.PI))+2*Math.PI)%(2*Math.PI);A.r=Math.abs(r-Math.PI)<Math.PI/2?Math.PI:0;A.p=0;A.rest=true;
            if(A.r)Object.assign(c,{dnf:c.dnf||true,dnfWhy:c.dnfWhy||'impact'})}   // on its back: out of the race
          else{A.vy=-A.vy*0.35;A.wr*=0.6;A.wp*=0.6}}}
      zb+=A.y+Math.abs(Math.sin(A.r))*0.55+(A.rest&&A.r?0.95:0);c.pv+=A.p;c.rv+=A.r}
    if(c.jackF||c.jackR){zb+=(c.jackF+c.jackR)/2;c.pv=(c.pv||0)+(c.jackF-c.jackR)/5}   // on the jacks in the pits (pitcrew.js)
    c.zVis=zb;
    let cs=contacts.get(m);if(!cs){cs=new THREE.Mesh(contactGeo,contactMat);cs.renderOrder=1;contacts.set(m,cs)}
    if(cs.parent!==scene)scene.add(cs);cs.position.set(c.x,(c.zSurf??c.z)+0.03,c.y);cs.rotation.set(0,-c.h,0);if(T&&T.info.hills){cs.position.x-=Math.cos(c.h)*.27;cs.position.z-=Math.sin(c.h)*.27;cs.position.y-=.27*roadP;cs.rotation.order='YZX';cs.rotation.set(roadR,-c.h,roadP)}cs.visible=!c.gone&&!((c.fade||0)>0.25)&&!(c.pit&&c.pit.phase==='garage');
    m.position.set(c.x,zb,c.y);m.rotation.order='YZX';m.rotation.set(c.rv||0,-c.h,c.pv||0);
    const u=m.userData;if(!u.nodes)return;
    if(c.hitFx&&c.paintOf!==m){c.paintOf=m;c.paint=liveryOf(u.lo||u.nodes)}
    const vf=c.vx*Math.cos(c.h)+c.vy*Math.sin(c.h);// visible spin capped at ~17 degrees a frame: real spin at speed (200+ degrees a frame) aliases into a slow backwards warble
    {const st=vf*rdt/WHEEL_R;u.spin=(u.spin+Math.sign(st)*Math.min(Math.abs(st),0.3))%(2*Math.PI)}
    {const dd=camera.position.distanceTo(m.position)*lens0;setLod(m,c===p?1:dd<quality.lodHi&&(!hiCars||hiCars.has(c))?0:dd<quality.lod2||u.dv&&dd<260?1:2)}   // a damaged car keeps its parts further away
    // recovered retired car: off the circuit
    if(m.visible===!!c.gone)m.visible=!c.gone;if(c.gone)return;
    // dissolving (retired / finished AI): its own copies of the materials fade to nothing, no shadow
    if(c.fade>0){if(!u.fadeMats){u.fadeMats=[];u.fadeOld=[];m.traverse(o=>{if(!o.isMesh)return;u.fadeOld.push([o,o.material,o.castShadow]);o.castShadow=false;const ms=Array.isArray(o.material)?o.material:[o.material];
        const cl=ms.map(x=>{const y=x.clone();y.onBeforeCompile=x.onBeforeCompile;y.customProgramCacheKey=x.customProgramCacheKey;y.transparent=true;y.depthWrite=false;u.fadeMats.push(y);return y});o.material=Array.isArray(o.material)?cl:cl[0]})}
      const op=Math.max(0,1-c.fade);for(const x of u.fadeMats)x.opacity=op}
    else if(u.fadeMats){for(const[o,t,sh]of u.fadeOld){o.material=t;o.castShadow=sh}for(const x of u.fadeMats)x.dispose();u.fadeMats=u.fadeOld=null}   // back from the garage (practice, qualifying): solid again
    // lost wheels disappear from the car (both detail levels); a flat tyre sags a little
    // the baked wheels and wings show only while the baked car does (not under the full-detail or the merged one)
    const loOn=u.lod!==0&&!(u.lod===2&&u.lo&&u.lo.lod2);
    if(c.lost){const W=['wheel_FL','wheel_FR','wheel_RL','wheel_RR'];for(const set of[u.lo,u.hiNodes])if(set)for(let k=0;k<4;k++){const w=set[W[k]];if(!w)continue;
      const vis=!c.lost[k],T=c._tw||(c._tw=[]);if(vis)T[k]=false;else if(set===u.nodes&&!T[k]){T[k]=true;throwWheel(w,c,k)}
      const on=vis&&(set!==u.lo||loOn);if(w.visible!==on)w.visible=on;
      // flat: the corner sits a few cm lower (no squash: a scaled wheel would wobble as it spins)
      const drop=c.flat[k]&&!c.lost[k]?0.045:0;w.userData.y0??=w.position.y;const py=w.userData.y0+((c._wo?c._wo[k]:0)-drop)/(m.scale.y||1);if(w.position.y!==py)w.position.y=py}}
    stepDamage(c,m);   // bent, torn and scratched bodywork; pieces and whole wings that break off are thrown from here (damage.js)
    // a wing that broken comes off, and the car loses it
    if(c.dmg)for(const[nm,d]of[['wing_front',c.dmg.fw],['wing_rear',c.dmg.rw]]){const gone=d>=0.85;   // until a new wing is fitted in the pits
      for(const set of[u.lo||u.nodes,u.hiNodes]){const w=set&&set[nm];if(!w)continue;
        const on=!gone&&(set!==u.lo||loOn);if(w.visible!==on)w.visible=on}}
    // the player's wings stand as steep as the setup says (more than in reality, so that it shows)
    if(c.wg!=null){const W=c._wg||(c._wg={...c.wg}),e=1-Math.exp(-rdt*5);W.f+=(c.wg.f-W.f)*e;W.r+=(c.wg.r-W.r)*e;if(Math.abs(W.f)+Math.abs(W.r)>.01||u.tilted){u.tilted=true;for(const set of[u.lo||u.nodes,u.hiNodes])if(set){tilt(m,set.wing_front,-W.f*.011);tilt(m,set.wing_rear,-W.r*.026)}}}
    // front wheels: eased a touch (the AI's corrections are quick), rubber dusty after a trip off the road, lettering smeared by speed
    c._sv=(c._sv||0)+((c.steer||0)-(c._sv||0))*(1-Math.exp(-rdt/.045));
    {const U=u.wu||(u.wu=wheelUniforms()),P=c.pit;   // sidewall colour: the compound on the car (in the box: the new set, once the old wheels are off)
      setTyre(U,P&&P.phase==='box'&&c.nextComp&&P.t>.8*Math.min(1.12,(c.dmg&&c.dmg.fw>=.25?2.3:P.dur)/2.3)?c.nextComp:P&&P.phase==='garage'&&c.onCar||c.comp);dressFar(u.lo||u.nodes,U)}
    if(u.lod<=1){const U=u.wu;dressWheels(u.lo||u.nodes,U,c===p&&!u.hiNodes);if(u.hiNodes)dressWheels(u.hiNodes,U,true);
      const av=Math.abs(vf),t=Math.min(1,Math.max(0,(av-9)/26));U.spin.value=t*t*(3-2*t)*.88;
      const off=(c.surf==='s'||c.surf==='g')&&!c.inPit&&av>3;U.dustA.value+=((off?1:0)-U.dustA.value)*(1-Math.exp(-rdt*(off?2.5:av*.006)));
      if(off)U.dust.value.set(...(c.surf==='s'?[.36,.29,.19]:[.13,.115,.06]));
      animateWheels(m,u.spin,c._sv*steerMax(av)*2);ghostStep(u)}
    if(u.sw){u.sw.rotation.x=(c.steer||0)*0.95;if(u.sw.userData.dash)updateDash(u.sw.userData.dash,c,now);if(u.driver&&u.driver.userData.arms)updateArms(u.driver)}});   // wheel + hands: ~80 deg at full lock
  if(p&&sun.castShadow){   // shadow area: centred a little ahead of the camera, snapped to whole shadow texels (no shimmer)
    camera.getWorldDirection(_fw);_fw.y=0;_fw.normalize();const r=quality.shR,tx=2*r/quality.shadow*4;
    const gx=air&&tvAt?tvAt.x:camera.position.x+_fw.x*r*0.55,gz=air&&tvAt?tvAt.y:camera.position.z+_fw.z*r*0.55;
    sun.target.position.set(Math.round(gx/tx)*tx,air&&tvAt?tvAt.z:p.zVis??p.z??0,Math.round(gz/tx)*tx);sun.position.copy(sun.target.position).addScaledVector(sunDir,600);sun.target.updateMatrixWorld()}
  for(const m of meshes)if(m&&!m.userData.shadowSet){m.userData.shadowSet=true;m.traverse(o=>{if(o.isMesh)o.castShadow=true})}
  if(p){
    const won=!air&&nightSky&&nightSky.winner(race,rdt),tv=air||won||pitShot(p,race,camera);if(won)pitCam.shot='win';if(tv)mode=0;else if(form)mode=2;   // TV cameras while the pit has the car, and on the formation lap
    if(mode!==lastMode){lastMode=mode;document.body.classList.toggle('cockpit',mode===3);camera.near=mode>=2?0.05:0.2}
    const sp=Math.hypot(p.vx,p.vy),ob=mode===3?{...ONBOARD[3],...(COCKPIT[ck]||COCKPIT.mid)}:ONBOARD[mode];
    // cockpit: the eye is inside the player's helmet, so hide the head (else its shell slides across the view when the car tilts)
    const pm=meshes[cars.indexOf(p)],hide=mode===3?pm:null;
    if(hide!==headsOff){if(headsOff)headsOff.traverse(o=>{if(o.userData.head)o.visible=true});if(hide)hide.traverse(o=>{if(o.userData.head)o.visible=false});headsOff=hide}
    if(mode!==3){const g=race.sess&&p.pit&&(p.pit.phase==='garage'||p.pit.phase==='back'||p.pit.phase==='leave')&&p.floor!=null;cockpitFill.intensity=g?30:0;cockpitFill.distance=g?9:1.8;cockpitFill.decay=g?1.5:2;if(g)cockpitFill.position.set(p.x+Math.cos(p.h)*2,p.floor+2.6,p.y+Math.sin(p.h)*2)}   // in its garage the player's car stands under a bright lamp
    else{cockpitFill.distance=1.8;cockpitFill.decay=2}
    const hillP=race.track&&race.track.info.hills?p._rp||0:0;   // the slope of the road itself: the head and the cameras go up and down the hill with the car
    if(ob){ // fixed to the car body (follows its pitch and roll from the suspension)
      const pz=p.zVis??p.z;ch=p.h;camY=pz;
      if(pm&&ob.wheel){const f=0.7;_o.position.copy(pm.position);_o.rotation.set((p.rv||0)*f,-p.h,(p.pv||0)*f+hillP*(1-f));_o.updateMatrix();
        const wl=wheelCamPos(pm);camera.position.set(wl.x-0.95,wl.y+0.1,wl.z-0.42).applyMatrix4(_o.matrix);camera.lookAt(_t.set(wl.x+30,wl.y-0.15,wl.z*0.35).applyMatrix4(_o.matrix))}
      else if(pm){const f=mode===3?COCKPIT_TILT:1;_o.position.copy(pm.position);_o.rotation.set((p.rv||0)*f,-p.h,(p.pv||0)*f+hillP*(1-f));_o.updateMatrix();
        // cockpit: the head looks into the turn (up to ~22 degrees at full lock), like a driver eyeing the apex
        lookSteer+=((mode===3?(p.steer||0):0)-lookSteer)*(1-Math.pow(.9,rdt*60));
        const tc=mode===2?tcamPos(pm,ob):ob;if(mode===2)camera.near=tc.near;camera.position.set(tc.x,tc.y,0).applyMatrix4(_o.matrix);camera.lookAt(_t.set(ob.look,ob.lookY,lookSteer*LOOK_INTO*ob.look).applyMatrix4(_o.matrix));
        if(mode===3){cockpitFill.position.set(0.55,0.95,0).applyMatrix4(_o.matrix);cockpitFill.intensity=COCKPIT_FILL}}
      else{const fx=Math.cos(p.h),fz=Math.sin(p.h);camera.position.set(p.x+fx*ob.x,pz+ob.y,p.y+fz*ob.x);camera.lookAt(p.x+fx*ob.look,pz+ob.lookY,p.y+fz*ob.look)}
      camera.fov=ob.fov+sp/MAXV*8;
    }else{
      const C=CHASE[mode]||CHASE[0];
      if(ch===null){ch=p.h;camY=p.zVis??p.z;camRoll=0}
      // follow where the car is going (its velocity, blended with where it points) with a little lag: the car turns in the
      // frame through a corner, as on TV / in Monoposto
      const vh=Math.atan2(p.vy,p.vx),vw=Math.min(1,Math.max(0,(sp-4)/20));let tg=p.h+angD(vh,p.h)*vw*0.6;
      let d=angD(tg,ch);const k=1-Math.exp(-rdt*C.follow*60*0.55);ch+=d*k;
      const yr=d*k/Math.max(rdt,1e-3);camRoll+=(Math.max(-0.045,Math.min(0.045,-yr*0.035))-camRoll)*(1-Math.exp(-rdt*4));
      const fx=Math.cos(ch),fz=Math.sin(ch);
      // on a steep lap a height that lags behind made the player's own car bob in the picture: only its offset from the road is smoothed
      if(race.track&&race.track.info.hills){const o=(p.zVis??p.z)-p.z;camOff+=(o-camOff)*(1-Math.exp(-rdt*8));camY=p.z+camOff}
      else camY+=((p.zVis??p.z)-camY)*(1-Math.pow(1-Math.min(.95,C.follow*3),rdt*60));
      camSurge+=(Math.max(-.3,Math.min(.22,(p.ax||0)*.011))-camSurge)*(1-Math.exp(-rdt*2.6));   // the car pulls away a little on the throttle and comes closer on the brakes
      // stopped in the pit box: a little higher and further back, to see over the rear jack man
      pitLift+=((p.pit&&p.pit.phase==='box'&&mode===0?1:0)-pitLift)*(1-Math.exp(-rdt*4));
      const cd=C.dist+1.6*pitLift+(p.inPit?0:camSurge);camHill+=(hillP*.75-camHill)*(1-Math.exp(-rdt*5));const th=Math.tan(camHill);camera.position.set(p.x-fx*cd,camY+C.hgt+1.75*pitLift-th*cd,p.y-fz*cd);
      // never behind a barrier: with the car against a wall the camera stayed inside it (a blurred wall filled the screen)
      {const T=race.track;if(T&&T.ground&&T.project&&!p.inPit){const pr=T.project(camera.position.x,camera.position.z,p.idx);
        if(pr&&pr.i!=null){const hi=T.ground.wallR[pr.i]-0.5,lo=T.ground.wallL[pr.i]+0.5,cl=Math.max(lo,Math.min(hi,pr.s));
          if(cl!==pr.s){const n=T.nrm(pr.i);camera.position.x+=n[0]*(cl-pr.s);camera.position.z+=n[1]*(cl-pr.s)}}}}
      camera.lookAt(p.x+fx*C.look,camY+C.lookY+th*C.look,p.y+fz*C.look);camera.rotateZ(camRoll);
      camera.fov=C.fov+sp/MAXV*12;
    }
    if(form){if(air)tvAt=formShot(race,camera,rdt)}else if(race.state==='count'&&race.intro>0&&race.track)introCam(race.track,p);else if(!tv)cameraShake(camera,p,rdt,mode);
    if(tv&&!air){if(won)nightSky.winShot(p,camera);else pitShot(p,race,camera);pitLift=0}   // after the chase camera, which keeps following underneath
    // capture tools (circuit card, camera thumbnails) can take the camera for a still: photo.cam(camera)
    if(photo.cam)photo.cam(camera);
    camera.updateProjectionMatrix();
  }
  if(p&&race.sess)drawFx(scene,p,cfg.setup,rdt);   // the garage: what the setup does, shown on the car
  updateSafetyCar(rdt,now);
  updatePitCrew(race,cars,meshes,camera,scene,now);
  {const W=race.wx,on=W&&W.mode!=='dry'&&p;if(on&&!wxLook)wxLook=createWeather(scene,renderer,sun,hemi,grade,!!race.track.info.env.night,race.track.info.env.wetHaze,race.track.info.env.rain);   // clouds, rain, spray (weather.js)
   if(wxLook)wxLook.update(rdt,on?{rain:W.rain,cloud:W.cloud,wet:visWet(W.line)*.75+visWet(W.wet)*.25}:{rain:0,cloud:0,wet:0},cars,camera,quality.level)}
  if(nightSky)nightSky.update(rdt,race,camera,race.wx&&race.wx.mode!=='dry'?race.wx.cloud:0,view.H*view.DPR);
  updateFx(rdt,cars,race,camera,0.75+0.25*Math.min(1,sun.intensity/4),sunDir);
  if(noDraw)return;
  bloom.enabled=fine();{const back=air&&form.shot.cam==='air'?airHaze(race,scene.fog,camera):null;if(usePost())composer.render();else renderer.render(scene,camera);if(back)back()}
  // water on the lens (lens.js): the rain, and the spray of a car close ahead; none under the garage roof (p.floor)
  {const W=race.wx;if(W&&W.mode!=='dry'&&p&&p.floor==null){const v=air?0:Math.hypot(p.vx,p.vy);let near=0;if(W.line>.2&&v>25)for(const c of cars){if(c===p||c.gone)continue;const dx=c.x-p.x,dy=c.y-p.y,f=dx*Math.cos(p.h)+dy*Math.sin(p.h),l=Math.abs(-dx*Math.sin(p.h)+dy*Math.cos(p.h));if(f>3&&f<45&&l<5)near=Math.max(near,1-f/45)}
    (lens||=createLens(renderer)).draw(rdt,W.rain*(air?.35:1),v,near*Math.min(1,W.line*1.4))}}
  // mirror pass
  const pm=p&&meshes[cars.indexOf(p)];
  mirror.tv=!!pitCam.shot||!!form;if(pm&&mirror.on&&!mirror.tv&&mirror.rect&&quality.level!=='low'){const fresh=quality.level!=='medium'||(mirrorFrame++&1)===0;   // medium: re-render the mirror every other frame, show the last image in between
    _o.position.copy(pm.position);_o.rotation.set(0,-p.h,0);_o.updateMatrix();
    mirrorCam.position.set(-0.55,1.3,0).applyMatrix4(_o.matrix);mirrorCam.lookAt(_t.set(-40,0.95,0).applyMatrix4(_o.matrix));
    // the sun shadows of the main picture still hold; cars further back use their simple model in this small picture
    if(fresh){const far=[];cars.forEach((c,i)=>{const m=meshes[i],u=m&&m.userData;if(u&&u.lod===0&&!c.lost&&!c.pit&&!c.fade&&!(c.dmg&&(c.dmg.fw>=.85||c.dmg.rw>=.85))&&m.position.distanceTo(pm.position)>14)far.push(m)});
      for(const m of far)setLod(m,1);renderer.shadowMap.autoUpdate=scene.matrixWorldAutoUpdate=false;
      renderer.setRenderTarget(mirrorRT);renderer.render(scene,mirrorCam);renderer.setRenderTarget(null);
      renderer.shadowMap.autoUpdate=scene.matrixWorldAutoUpdate=true;for(const m of far){setLod(m,0);ghostStep(m.userData)}}
    mirrorRain.value=race.wx&&race.wx.mode!=='dry'?Math.min(1,race.wx.rain):0;
    const r=mirror.rect;renderer.autoClear=false;renderer.setScissorTest(true);
    renderer.setViewport(r.x,view.H-r.y-r.h,r.w,r.h);renderer.setScissor(r.x,view.H-r.y-r.h,r.w,r.h);renderer.render(mScene,mCam);
    renderer.setScissorTest(false);renderer.setViewport(0,0,view.W,view.H);renderer.autoClear=true}
}
