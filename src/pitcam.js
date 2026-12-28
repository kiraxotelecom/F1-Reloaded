// TV cameras for the player's own pit stop: the pit drives the car, so the view cuts between angles by itself.
// The player's driving camera comes back BACK metres before the pit hands the car over.
// The camera button steps through VIEWS (for this stop only, the saved driving camera is not changed).
import{boxPose,pitSide,pitLat}from'./pit.js';
import{setupFx}from'./setupfx.js';
const BACK=38,VIEWS=['auto','drive','side','high','wheel'];
let car=null,view=0;
export const pitCam={shot:null,next(p){if(!p||!p.pit)return false;view=(view+1)%VIEWS.length;return true}};

// fixed to the box: [camera x (forward), z (+ = garage side), height, target x, z, height, fov]
const BOX={arrive:[13,-5.2,2.3,-2,0,.7,46],side:[1.2,-6.3,2.5,0,.6,.6,54],wheel:[1.15,.75,2.35,1.80,-1.35,.42,50],rear:[-.45,.85,2.35,-1.85,-1.35,.42,52],high:[-7.5,-5.6,4.4,.8,.4,.5,50],
  front:[7.4,-1.2,2.7,-1,0,.3,46],go:[7.3,-3.75,.62,0,0,.55,46],crew:[5.6,-1.9,1.5,1.3,2.2,1.12,50],
  nose:[1.0,-.7,2.5,3.1,.4,.2,60],leave:[15,-3.0,1.1,0,0,.7,46]};
// how far each shot moves while it lasts (same order as BOX, per second), and how much the hand that holds it shakes
const MOVE={wheel:[.10,-.16,-.16,0,0,0,-3.2],rear:[.10,-.16,-.16,0,0,0,-3.2],crew:[-.55,.10,0,-.15,0,0,-1.5],front:[-.10,.03,-.05,0,0,0,-.7]},HAND={front:.5,nose:.8,wheel:1,rear:1,go:1.3,crew:1};
let was='',since=0,jolt=0;
// moving with the car, same order. Names of their own: one that BOX has too would stay at the box, far from the car
const RIDE={ahead:[7.6,-2.2,1.35,0,0,.6,46],exit:[8,3.2,1.3,0,0,.6,46],lane:[-9.5,-3.4,3.7,7,1.2,.5,56],tail:[-6.4,2.6,1.5,5,-.2,.8,56]};

// the garage (practice and qualifying), in its own frame: x along the lane, z inwards. [camera x, height, z, target x, height, z, fov]
const GAR={garage:[6.35,1.75,3.75,4.6,-.28,8.5,56],stop:[-3.4,1.7,-4.6,0,.5,0,46],back:[-2.6,1.55,-3.4,0,.5,0,50],leave:[-1.6,1.15,-1.4,0,.5,0,56]};
// each section of the garage screen looks at what it changes: the car, its tyres, the driver; 'q' leaves room for the times on the right
const VIEW={car:[6.35,1.75,3.75,4.6,-.28,8.5,56],ty:[5.25,1.15,4.2,4.45,.5,8.4,52],aid:[4.75,1.5,5.2,4.05,.78,8.2,46],q:[6.2,1.75,3.3,4.05,.2,8.6,57]};
let gT=0,gPh='',gC=null,gL=0;
function garageShot(p,P,T,camera){const G=[...GAR[P.phase]],s=pitSide(T),o=boxPose(T,P.boxU),h=o.h+(s<0?Math.PI:0),c=Math.cos(h),n=Math.sin(h),y=P.gz??T.elev[T.M(Math.round(P.boxU))],now=performance.now();if(gPh!==P.phase){gPh=P.phase;gT=now;gC=null}
  const at=(x,z)=>[o.x+c*x-n*z,o.y+n*x+c*z];
  if(P.phase==='garage'){const to=VIEW[setupFx.view]||VIEW.car,e=1-Math.exp(-Math.min(.1,(now-gL)/1000)*3.2);gL=now;gC=gC?gC.map((v,i)=>v+(to[i]-v)*e):[...to];for(let i=0;i<7;i++)G[i]=gC[i];const t=(now-gT)/1000,a=Math.sin(t*.16)*.10,b=Math.sin(t*.11+1)*.06,q=at(G[0]+a,G[2]-b*.5),l=at(G[3],G[5]);camera.position.set(q[0],y+G[1]+b*.5,q[1]);camera.lookAt(l[0],y+G[4],l[1])}
  else{const q=at(G[0],G[2]);camera.position.set(q[0],y+G[1],q[1]);camera.lookAt(p.x,(p.zVis??p.z)+G[4],p.y)}
  camera.fov=G[6];pitCam.shot=P.phase}

// behind the car, over the pit wall; along the teams' stands it slides in towards the car, clear of their roofs (they hid the car)
function pastStands(T,I,u){const L=RIDE.lane,k=Math.max(0,Math.min(1,((u-I.box.from)*T.step+L[0]+30)/24)),z=-Math.max(.8,Math.min(-L[1],Math.abs(pitLat(T,u))-Math.abs(I.stands??0)-1.5));return[L[0],L[1]+(z-L[1])*k*k*(3-2*k),...L.slice(2)]}
// in front of the car, beside it: where a wall or a guardrail comes between them the camera slides in to its own side of it, a little before it gets there
let slide=null,slideT=0;
function pastWalls(T,p,q){const g=pitSide(T),c=Math.cos(p.h),n=Math.sin(p.h),open=z=>{for(const a of[0,8,16]){const x=p.x+c*a,y=p.y+n*a,X=c*q[0]-n*g*z,Y=n*q[0]+c*g*z,d=Math.hypot(X,Y);
    if(T.walls.rayDist(x,y,X/d,Y/d,d+.6,p.z+.2)<d+.5)return false}return true};
  let z=q[1];const s=Math.sign(z);if(T.walls)while(Math.abs(z)>1&&!open(z))z-=s*.4;
  const now=performance.now();if(slide==null||now-slideT>300)slide=z;else slide+=(z-slide)*(1-Math.exp(-(now-slideT)/160));slideT=now;return[q[0],slide,...q.slice(2)]}
// height of the ground beside the box, metres ahead and towards the garage: at Spa and Mara the pit lane lies up to 1 m above or below the track, and slopes
function floorAt(T,bu,x,z){const L=T.info.pit.box.lat,u=bu+x/T.step,i=Math.floor(u);return T.ground?T.ground.at(T.M(i),u-i,L+Math.sign(L)*z,T.step).z:T.elev[T.M(i)]}
// places the camera for this frame; false = use the driving camera
export function pitShot(p,race,camera){
  const P=p&&p.pit,T=race.track,I=T&&T.info.pit;pitCam.shot=null;
  if(!P||!I||race.state!=='race'){car=null;return false}
  if(car!==P){car=P;view=0}
  if(race.sess&&GAR[P.phase]&&(P.phase!=='leave'||P.d<P.C.len-4)){garageShot(p,P,T,camera);return true}
  let u=p.idx+(p.t||0);while(u<I.path[0][0]-T.N/2)u+=T.N;
  if(P.phase==='tunnel'||P.phase==='out'&&(I.limit[1]-u)*T.step<BACK)return false;   // tunnel: an exit road of its own (Spa, Mara, Yas), after the driving camera is back
  const V=VIEWS[view],d=(P.boxU-u)*T.step;let s;
  if(V==='drive')return false;
  if(P.phase==='in')s=d>190?'ahead':d>55?'lane':'arrive';
  else if(P.phase==='park')s=P.C.len-P.d>13?'arrive':'front';
  else if(P.phase==='box'){const k=P.t/P.dur,long=P.dur>4;s=V!=='auto'?V:long?(k<.12?'front':k<.3?'wheel':k<.85?'nose':'go'):P.t<.30?'front':P.t<P.dur-.62?((p.stops||0)%2?'rear':'wheel'):'go'}
  else if(P.phase==='pull'){   // the car fires past the camera; cut to the crew just before it would touch it
    if(!P.past){const g=pitSide(T),b=boxPose(T,P.boxU),q=BOX.go,bc=Math.cos(b.h),bn=Math.sin(b.h),X=b.x+bc*q[0]-bn*q[1]*g-p.x,Z=b.y+bn*q[0]+bc*q[1]*g-p.y,h=p.h,lx=X*Math.cos(h)+Z*Math.sin(h),lz=-X*Math.sin(h)+Z*Math.cos(h);if(P.d>8.5||lx<3.6&&lx>-3.4&&Math.abs(lz)<1.5)P.past=true}
    s=P.past?'crew':'go'}
  else s=u<P.boxU?'lane':-d<(P.dur<4?24:0)?'crew':-d<75?'leave':-d<190?'exit':'tail';
  if(s==='leave'&&-d>34)s='exit';
  const now=performance.now();if(s!==was){was=s;since=now}const age=Math.min(4,(now-since)/1000),mv=MOVE[s];if(p.pitJolt){jolt=Math.min(1,jolt+p.pitJolt);p.pitJolt=0}
  const B=BOX[s],q=B?(mv?BOX[s].map((v,i)=>v+mv[i]*age):BOX[s]):s==='lane'?pastStands(T,I,u):s==='exit'?pastWalls(T,p,RIDE.exit):RIDE[s],o=B?boxPose(T,P.boxU):p,y=B?floorAt(T,P.boxU,q[3],q[4]):(p.zVis??p.z),yc=B?floorAt(T,P.boxU,q[0],q[1]):y,c=Math.cos(o.h),n=Math.sin(o.h)*pitSide(T),cz=c*pitSide(T),nx=Math.sin(o.h);
  camera.position.set(o.x+c*q[0]-n*q[1],yc+q[2],o.y+nx*q[0]+cz*q[1]);
  // arriving and leaving: the fixed cameras follow the car
  if(s==='arrive'||s==='leave'||s==='go')camera.lookAt(p.x,(p.zVis??p.z)+q[5],p.y);
  else if(s==='front'){const tx=o.x+c*q[3]-n*q[4],tz=o.y+nx*q[3]+cz*q[4];camera.lookAt(tx+(p.x-tx)*.45,y+q[5],tz+(p.y-tz)*.45)}   // half on the box, half on the car: it comes to him
  else camera.lookAt(o.x+c*q[3]-n*q[4],y+q[5],o.y+nx*q[3]+cz*q[4]);
  // and zoom, so a far car still fills the picture
  camera.fov=s==='arrive'||s==='leave'?Math.max(17,Math.min(q[6],2*Math.atan(4.6/camera.position.distanceTo({x:p.x,y,z:p.y}))*57.3)):q[6];
  // held by hand: it breathes, and jumps when the car drops off the jacks or fires past
  const hd=HAND[s];if(hd){const t=now/1000;jolt*=Math.exp(-Math.min(.1,(now-(pitShot.t||now))/1000)*9);const near=s==='go'&&P.phase==='pull'?Math.max(0,1-camera.position.distanceTo({x:p.x,y,z:p.y})/6)*.5:0,j=jolt+near;camera.rotateX((Math.sin(t*1.7)+.5*Math.sin(t*4.1+1))*.0035*hd+Math.sin(t*71)*.008*j);camera.rotateY((Math.sin(t*1.3+2)+.5*Math.sin(t*3.7))*.004*hd+Math.sin(t*63+1)*.006*j);camera.rotateZ(Math.sin(t*1.1+4)*.006*hd+Math.sin(t*57)*.006*j)}pitShot.t=now;
  pitCam.shot=s;return true}
