// Controls: keyboard, on-screen buttons, phone tilt (devicemotion).
import{cfg}from'./state.js';

export const keys={},touch={L:0,R:0,G:0,B:0},tilt={raw:null,steer:0};

addEventListener('keydown',e=>{keys[e.key.toLowerCase()]=1;if(e.key.startsWith('Arrow')&&e.target.type!=='range')e.preventDefault()});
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
// Buttons come from cfg.binds.pad (remappable in Settings); the left stick always steers; triggers are analog where the pad reports it.
export const pad={connected:false,id:'',std:false,steer:0,gas:0,brake:0,cam:false,start:false,restart:false,box:false,raw:null,btn:[]};
// is this key bound to an action? (KeyboardEvent.key)
export const isBound=(action,key)=>cfg.binds.key[action].includes(key.toLowerCase());
// pressed state of every button; pads without the standard layout often send the d-pad as a hat on axis 9 (8 steps from -1 = up,
// clockwise; outside -1..1 or 0 at rest), which is mapped to buttons 12-15 here
export function padButtons(gp){const a=gp.buttons.map(x=>x.pressed||x.value>0.5);
  if(gp.mapping!=='standard'&&gp.axes.length>9){const h=(gp.axes[9]+1)*3.5,k=Math.round(h);
    if(k>=0&&k<=7&&Math.abs(h-k)<0.1){a[12]=a[12]||k===7||k<=1;a[15]=a[15]||(k>=1&&k<=3);a[13]=a[13]||(k>=3&&k<=5);a[14]=a[14]||(k>=5&&k<=7)}}
  return a}
// with several controllers plugged in: the one used last
let lastPad=-1;
export function activePad(){const L=[...(navigator.getGamepads?navigator.getGamepads():[])].filter(g=>g&&g.connected);
  if(L.length>1){const u=L.find(g=>g.index!==lastPad&&(g.buttons.some(b=>b.pressed)||Math.hypot(g.axes[0]||0,g.axes[1]||0)>.7)),c=L.find(g=>g.index===lastPad);if(u&&!(c&&c.buttons.some(b=>b.pressed)))lastPad=u.index}
  return L.find(g=>g.index===lastPad)||L[0]}
// d-pad or left stick as one direction for the menus
export const DIR={u:[0,-1],d:[0,1],l:[-1,0],r:[1,0]};
export function padDir(gp,B){const x=gp.axes[0]||0,y=gp.axes[1]||0,v=Math.abs(y)>=Math.abs(x);return B[12]?'u':B[13]?'d':B[14]?'l':B[15]?'r':v&&y<-.55?'u':v&&y>.55?'d':!v&&x<-.55?'l':!v&&x>.55?'r':''}
export function readPad(){const gp=activePad();
  if(!gp){pad.connected=false;pad.steer=pad.gas=pad.brake=0;pad.cam=pad.start=pad.restart=pad.box=pad.boost=pad.overtake=false;pad.raw=null;pad.btn=[];return}
  const B=padButtons(gp);pad.btn=B;
  const b=i=>{const x=gp.buttons[i];return(x&&x.value)||(B[i]?1:0)};
  pad.connected=true;pad.id=gp.id;pad.std=gp.mapping==='standard';pad.raw=gp;
  const P=cfg.binds.pad,v=i=>i>=0?b(i):0;
  let x=gp.axes[0]||0;const dz=cfg.padDz;x=Math.abs(x)<dz?0:Math.sign(x)*(Math.abs(x)-dz)/(1-dz);x=Math.sign(x)*Math.pow(Math.abs(x),cfg.padCurve);   // dead zone + response curve
  if(v(P.left)>0.5)x=-1;if(v(P.right)>0.5)x=1;
  pad.steer=Math.max(-1,Math.min(1,x));pad.gas=v(P.gas);pad.brake=v(P.brake);
  pad.cam=v(P.cam)>0.5;pad.start=v(P.pause)>0.5;pad.restart=v(P.restart)>0.5;pad.box=v(P.box??-1)>0.5;pad.boost=v(P.boost??-1)>0.5;pad.overtake=v(P.overtake??-1)>0.5}
export function readControls(){
  readPad();
  const K=cfg.binds.key,on=a=>K[a].some(k=>k&&keys[k]);
  let steer=(on('right')||touch.R?1:0)-(on('left')||touch.L?1:0);
  if(!steer&&pad.steer)steer=pad.steer;
  if(!steer&&cfg.steer==='tilt'&&tilt.raw!=null)steer=tilt.steer;
  const kGas=!!(on('gas')||touch.G),kBrake=!!(on('brake')||touch.B);
  return{steer,gas:kGas?true:pad.gas>0.04?pad.gas:false,brake:kBrake?true:pad.brake>0.04?pad.brake:false,boost:!!(on('boost')||pad.boost),overtake:!!(on('overtake')||pad.overtake)};
}
