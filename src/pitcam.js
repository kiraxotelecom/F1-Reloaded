// TV cameras for the player's own pit stop: the pit drives the car, so the view cuts between angles by itself.
// The player's driving camera comes back BACK metres before the pit hands the car over.
// The camera button steps through VIEWS (for this stop only, the saved driving camera is not changed).
import{boxPose,pitSide}from'./pit.js';
import{setupFx}from'./setupfx.js';
const BACK=38,VIEWS=['auto','drive','side','high','wheel'];
let car=null,view=0;
export const pitCam={shot:null,next(p){if(!p||!p.pit)return false;view=(view+1)%VIEWS.length;return true}};

// fixed to the box: [camera x (forward), z (+ = garage side), height, target x, z, height, fov]
const BOX={arrive:[13,-5.2,2.3,-2,0,.7,46],side:[1.2,-6.3,2.5,0,.6,.6,54],wheel:[3.0,-3.1,2.0,1.45,-.75,.3,52],high:[-7.5,-5.6,4.4,.8,.4,.5,50],
  nose:[7.2,-2.4,1.5,1.6,.1,.5,46],leave:[15,-3.0,1.1,0,0,.7,46]};
// moving with the car, same order
const RIDE={front:[7.6,-2.2,1.35,0,0,.6,46],exit:[8,3.2,1.3,0,0,.6,46],lane:[-9.5,-3.4,3.7,7,1.2,.5,56],rear:[-6.4,2.6,1.5,5,-.2,.8,56]};

// the garage (practice and qualifying), in its own frame: x along the lane, z inwards. [camera x, height, z, target x, height, z, fov]
const GAR={garage:[.55,1.32,4.3,2.55,.62,8.6,54],stop:[-3.4,1.7,-4.6,0,.5,0,46],back:[-2.6,1.55,-3.4,0,.5,0,50],leave:[-1.6,1.15,-1.4,0,.5,0,56]};
// while the player changes the setup the camera moves to that part of the car
const PART={wing:[-.1,1.7,5.0,2.75,.62,8.4,56],bb:[1.0,1.0,5.2,2.75,.45,7.7,50],aero:[.3,1.55,4.9,2.8,.5,8.5,52]};
let gT=0,gPh='',gC=null,gL=0;
function garageShot(p,P,T,camera){const G=[...GAR[P.phase]],s=pitSide(T),o=boxPose(T,P.boxU),h=o.h+(s<0?Math.PI:0),c=Math.cos(h),n=Math.sin(h),y=P.gz??T.elev[T.M(Math.round(P.boxU))],now=performance.now();if(gPh!==P.phase){gPh=P.phase;gT=now;gC=null}
  const at=(x,z)=>[o.x+c*x-n*z,o.y+n*x+c*z];
  if(P.phase==='garage'){const to=PART[setupFx.on()]||GAR.garage,e=1-Math.exp(-Math.min(.1,(now-gL)/1000)*3.2);gL=now;gC=gC?gC.map((v,i)=>v+(to[i]-v)*e):[...to];for(let i=0;i<7;i++)G[i]=gC[i];const t=(now-gT)/1000,a=Math.sin(t*.16)*.28,b=Math.sin(t*.11+1)*.12,q=at(G[0]+a,G[2]-b*.5),l=at(G[3],G[5]);camera.position.set(q[0],y+G[1]+b*.5,q[1]);camera.lookAt(l[0],y+G[4],l[1])}
  else{const q=at(G[0],G[2]);camera.position.set(q[0],y+G[1],q[1]);camera.lookAt(p.x,(p.zVis??p.z)+G[4],p.y)}
  camera.fov=G[6];pitCam.shot=P.phase}

// places the camera for this frame; false = use the driving camera
export function pitShot(p,race,camera){
  const P=p&&p.pit,T=race.track,I=T&&T.info.pit;pitCam.shot=null;
  if(!P||!I||race.state!=='race'){car=null;return false}
  if(car!==P){car=P;view=0}
  if(race.sess&&GAR[P.phase]&&(P.phase!=='leave'||P.d<P.C.len-4)){garageShot(p,P,T,camera);return true}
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
