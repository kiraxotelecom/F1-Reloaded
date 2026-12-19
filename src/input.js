// Controls: keyboard, on-screen buttons, phone tilt (devicemotion).
import{cfg}from'./state.js';

export const keys={},touch={L:0,R:0,G:0,B:0},tilt={raw:null,steer:0};

addEventListener('keydown',e=>{keys[e.key.toLowerCase()]=1;if(e.key.startsWith('Arrow'))e.preventDefault()});
addEventListener('keyup',e=>{keys[e.key.toLowerCase()]=0});

for(const id of['L','R','G','B']){const el=document.getElementById(id);
  const on=e=>{e.preventDefault();touch[id]=1;el.classList.add('on')},off=e=>{e.preventDefault();touch[id]=0;el.classList.remove('on')};
  el.addEventListener('pointerdown',on);for(const ev of['pointerup','pointercancel','pointerleave'])el.addEventListener(ev,off);
  el.addEventListener('contextmenu',e=>e.preventDefault())}

const isIOS=/iP(hone|ad|od)/.test(navigator.userAgent)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1);
export async function askMotion(){
  try{if(typeof DeviceMotionEvent!=='undefined'&&DeviceMotionEvent.requestPermission){if(await DeviceMotionEvent.requestPermission()!=='granted')return false}}
  catch(e){return false}
  return true;
}
addEventListener('devicemotion',e=>{const g=e.accelerationIncludingGravity;if(!g||g.x==null)return;
  let a=(screen.orientation&&screen.orientation.angle!=null)?screen.orientation.angle:(window.orientation||0);
  if(matchMedia('(orientation:portrait) and (pointer:coarse)').matches&&(a===0||a===180))a=90; // portrait screen: game is CSS-rotated 90° clockwise = same as landscape 90
  let v=a===90?g.y:(a===270||a===-90)?-g.y:-g.x;if(isIOS)v=-v;
  tilt.raw=Math.asin(Math.max(-1,Math.min(1,v/9.81)))*180/Math.PI;
  let d=(tilt.raw-cfg.centre)*(cfg.inv?-1:1);d=Math.abs(d)<1.5?0:d-Math.sign(d)*1.5; // 1.5° dead zone
  tilt.steer=Math.max(-1,Math.min(1,d/cfg.lock))});

// gamepad (PC): standard mapping (XInput) and generic USB pads (DirectInput: L2/R2 = buttons 6/7, often digital).
// Left stick or d-pad steers, RT / R2 (or A / button 0) throttle, LT / L2 (or X / button 2) brake; triggers are analog where the pad reports it.
export const pad={connected:false,id:'',std:false,steer:0,gas:0,brake:0,cam:false,start:false};
export function readPad(){const gp=[...(navigator.getGamepads?navigator.getGamepads():[])].find(g=>g&&g.connected);
  if(!gp){pad.connected=false;pad.steer=pad.gas=pad.brake=0;pad.cam=pad.start=false;return}
  const b=i=>{const x=gp.buttons[i];return x?(x.value||(x.pressed?1:0)):0};
  pad.connected=true;pad.id=gp.id;pad.std=gp.mapping==='standard';
  let x=gp.axes[0]||0;const dz=0.12;x=Math.abs(x)<dz?0:Math.sign(x)*(Math.abs(x)-dz)/(1-dz);x=Math.sign(x)*Math.pow(Math.abs(x),1.4);   // dead zone + gentle curve
  if(b(14)>0.5)x=-1;if(b(15)>0.5)x=1;
  pad.steer=Math.max(-1,Math.min(1,x));pad.gas=Math.max(b(7),b(0));pad.brake=Math.max(b(6),b(2));
  pad.cam=b(3)>0.5;pad.start=b(9)>0.5}
export function readControls(){
  readPad();
  let steer=(keys.arrowright||keys.d||touch.R?1:0)-(keys.arrowleft||keys.a||touch.L?1:0);
  if(!steer&&pad.steer)steer=pad.steer;
  if(!steer&&cfg.steer==='tilt'&&tilt.raw!=null)steer=tilt.steer;
  const kGas=!!(keys.arrowup||keys.w||touch.G),kBrake=!!(keys.arrowdown||keys.s||touch.B);
  return{steer,gas:kGas?true:pad.gas>0.04?pad.gas:false,brake:kBrake?true:pad.brake>0.04?pad.brake:false};
}
