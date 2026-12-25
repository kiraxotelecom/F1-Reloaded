// TV cameras for the player's own pit stop: the pit drives the car, so the view cuts between angles by itself.
// The player's driving camera comes back BACK metres before the pit hands the car over.
// The camera button steps through VIEWS (for this stop only, the saved driving camera is not changed).
import{boxPose,pitSide}from'./pit.js';
const BACK=38,VIEWS=['auto','drive','side','high','wheel'];
let car=null,view=0;
export const pitCam={shot:null,next(p){if(!p||!p.pit)return false;view=(view+1)%VIEWS.length;return true}};

// fixed to the box: [camera x (forward), z (+ = garage side), height, target x, z, height, fov]
const BOX={arrive:[13,-5.2,2.3,-2,0,.7,46],side:[1.2,-6.3,2.5,0,.6,.6,54],wheel:[3.0,-3.1,2.0,1.45,-.75,.3,52],high:[-7.5,-5.6,4.4,.8,.4,.5,50],
  nose:[7.2,-2.4,1.5,1.6,.1,.5,46],leave:[15,-3.0,1.1,0,0,.7,46]};
// moving with the car, same order
const RIDE={front:[7.6,-2.2,1.35,0,0,.6,46],exit:[8,3.2,1.3,0,0,.6,46],lane:[-9.5,-3.4,3.7,7,1.2,.5,56],rear:[-6.4,2.6,1.5,5,-.2,.8,56]};

// places the camera for this frame; false = use the driving camera
export function pitShot(p,race,camera){
  const P=p&&p.pit,T=race.track,I=T&&T.info.pit;pitCam.shot=null;
  if(!P||!I||race.state!=='race'){car=null;return false}
  if(car!==P){car=P;view=0}
  let u=p.idx+(p.t||0);while(u<I.path[0][0]-T.N/2)u+=T.N;
  if(P.phase==='out'&&(I.limit[1]-u)*T.step<BACK)return false;
  const V=VIEWS[view],d=(P.boxU-u)*T.step;let s;
  if(V==='drive')return false;
  if(P.phase==='in')s=d>190?'front':d>55?'lane':'arrive';
  else if(P.phase==='park')s='arrive';
  else if(P.phase==='box'){const k=P.t/P.dur,long=P.dur>4;s=V!=='auto'?V:long?(k<.3?'side':k<.5?'wheel':k<.85?'nose':'high'):k<.5?'side':'wheel'}
  else if(P.phase==='pull')s='leave';
  else s=u<P.boxU?'lane':-d<75?'leave':-d<190?'exit':'rear';
  if(s==='leave'&&-d>34)s='exit';
  const B=BOX[s],q=B||RIDE[s],o=B?boxPose(T,P.boxU):p,y=B?T.elev[T.M(Math.round(P.boxU))]:(p.zVis??p.z),c=Math.cos(o.h),n=Math.sin(o.h)*pitSide(T),cz=c*pitSide(T),nx=Math.sin(o.h);
  camera.position.set(o.x+c*q[0]-n*q[1],y+q[2],o.y+nx*q[0]+cz*q[1]);
  // arriving and leaving: the fixed cameras follow the car
  if(s==='arrive'||s==='leave')camera.lookAt(p.x,(p.zVis??p.z)+q[5],p.y);else camera.lookAt(o.x+c*q[3]-n*q[4],y+q[5],o.y+nx*q[3]+cz*q[4]);
  // and zoom, so a far car still fills the picture
  camera.fov=s==='arrive'||s==='leave'?Math.max(17,Math.min(q[6],2*Math.atan(4.6/camera.position.distanceTo({x:p.x,y,z:p.y}))*57.3)):q[6];pitCam.shot=s;return true}
