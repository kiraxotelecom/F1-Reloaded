// Pit lane life (circuits with a pit lane): each team's garage with its people in it, and the pit stop.
//  - waiting: the stop crew sits and stands in the garage, engineers work at the screens
//  - a car of the team on its way in: the crew runs out to its marks (guns, new wheels, jacks)
//  - the stop, played along the car's own stop time (pit.js decides it, nothing here changes it): front and rear jack lift
//    the car, four guns undo the nuts, the old wheels come off and the new ones go on, the jacks drop, lights go green;
//    with a broken front wing two men take it off and two bring the new one
//  - afterwards they stand up, step back, watch the car leave and walk home with the old wheels
import * as THREE from 'three';
import{TEAMS}from'./data/teams.js';
import{KITS}from'./data/looks.js';
import{boxOf,boxPose,pitSide}from'./pit.js';
import{loadCrew,Person,pose,stepPerson,solve,drawCrew,MAX_PEOPLE}from'./crew.js';
import{garageKit,buildGarage,buildStand,clearWall,gearMaterial,clearBays,cutFloor,liveScreens,STYLE}from'./garage.js';
import{wheelUniforms,ownTyre,setTyre}from'./wheels.js';
import{pitFx}from'./fx.js';
import{gunSound}from'./sfx.js';
import{crewWings}from'./damage.js';
import{floorPlan,parkedCars,nextStep}from'./crewnav.js';

export const KIT={kiraxo:'kiraxo',red_bull:'redbull',racing_bulls:'vcarb',mercedes:'mercedes',ferrari:'ferrari',mclaren:'mclaren',aston_martin:'aston',alpine:'alpine',williams:'williams',haas:'haas',audi:'audi',cadillac:'cadillac'};
// gloves, boots, helmet, helmet stripe, cap, spare
const HELMET={kiraxo:['#0b8f86','#7b3fd0'],red_bull:['#16224a','#e0202c'],racing_bulls:['#f2f3f6','#1f46c4'],mercedes:['#0c0e13','#00b8a0'],ferrari:['#b00a18','#f3f1ec'],mclaren:['#f0680c','#101216'],aston_martin:['#02514b','#b4d62a'],alpine:['#ee86b9','#0f6fbe'],williams:['#12284f','#e8ebf0'],haas:['#f0f0ee','#c01020'],audi:['#24262b','#c4190f'],cadillac:['#1a1c21','#dfe2e6']};
export const palette=id=>{const K=KITS[KIT[id]]||KITS.cadillac,h=HELMET[id],own=id==='kiraxo'&&'#0b5f66';return[own||K.gloves[0],own||K.boots[0],h[0],h[1],own||K.cap[0],own||K.c[0]]};
const WHEELS=[['wheel_FL',1.72,-1],['wheel_FR',1.72,1],['wheel_RL',-1.8,-1],['wheel_RR',-1.8,1]],RW=.36;   // car frame: x forward, z right
const HP=Math.PI/2,PI=Math.PI,ez=(a,b,t)=>{t=Math.max(0,Math.min(1,(t-a)/(b-a)));return t*t*(3-2*t)},mix=(a,b,k)=>a+(b-a)*k;

let gs=1;   // side of the pit lane: 1 right, -1 left
let S=null,loading=null,root=null,forTrack=null,teams=[],last=0,failed=0;
function frame(T,u,lat){const i0=Math.floor(u),f=u-i0,i=T.M(i0),a=T.pts[i],b=T.pts[T.M(i0+1)],n=T.nrm(i);
  const x=a[0]+(b[0]-a[0])*f+n[0]*lat,z=a[1]+(b[1]-a[1])*f+n[1]*lat,y=(T.__surfY&&T.__surfY(x,z,T.elev[i]))??(T.ground?T.ground.at(i,f,lat,T.step).z:T.elev[i]);return{x,y,z,h:T.ang(i)}}   // the same surface the cars stand on (pit.js)
// box frame -> world
const wx=(F,x,z)=>F.x+Math.cos(F.h)*x-Math.sin(F.h)*z,wz=(F,x,z)=>F.z+Math.sin(F.h)*x+Math.cos(F.h)*z,wy=(F,x)=>F.y+(F.slope||0)*x;

// places in the garage: [x, z, facing, pose]
const HOME=[];for(let i=0;i<6;i++)HOME.push([-5.72,5.5+i*.72,0,i%3===1?'slump':'sit'],[5.72,5.5+i*.72,PI,i%3===2?'slump':'sit']);
HOME.push([-1.55,5.3,-HP,'fold'],[1.35,5.4,-HP-.3,'hips'],[-.7,6.6,HP,'back'],[.75,6.7,HP,'stand'],[-3.0,8.5,HP+.3,'hips'],[1.75,7.6,1.9,'fold'],[-5.3,10.3,.2,'stand'],[5.2,10.4,PI,'back']);
const ENG=[[1.0,9.0,PI,'desk'],[1.0,10.9,PI,'desk'],[-1.0,9.4,0,'desk'],[-1.0,11.3,0,'hold'],[-3.35,4.75,-HP-.25,'radio'],[3.25,4.8,-HP+.3,'hold']];
// on the pit wall: race engineers at the desk facing the track (stand frame: x along the lane, z to the pit lane), one standing
const WALL=[[-2.4,-.10,-HP,'type'],[-1.2,-.06,-HP,'watch'],[0,-.10,-HP,'call'],[1.2,-.08,-HP,'type'],[2.4,-.06,-HP,'watch'],[-.62,.52,-HP+.35,'fold']],WLAT=17.5;
const ROLES=['g0','f0','n0','g1','f1','n1','g2','f2','n2','g3','f3','n3','jf','jr','sl','sr','wl','wr','rel','ext'];

// soft shadow under every pair of feet
function blobs(){const c=document.createElement('canvas');c.width=c.height=64;const g=c.getContext('2d'),q=g.createRadialGradient(32,32,3,32,32,31);q.addColorStop(0,'rgba(0,0,0,.62)');q.addColorStop(.5,'rgba(0,0,0,.30)');q.addColorStop(1,'rgba(0,0,0,0)');g.fillStyle=q;g.fillRect(0,0,64,64);
  const G=new THREE.PlaneGeometry(1,1);G.rotateX(-Math.PI/2);const m=new THREE.InstancedMesh(G,new THREE.MeshBasicMaterial({map:new THREE.CanvasTexture(c),transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-4,polygonOffsetUnits:-4}),MAX_PEOPLE);m.frustumCulled=false;m.renderOrder=2;m.castShadow=false;m.userData.shadowSet=true;m.count=0;return m}
function drawBlobs(cam){const a=S.blob.instanceMatrix.array;let n=0;for(const m of S.people){if(!m.vis||(m.x-cam.x)**2+(m.z-cam.z)**2>6400)continue;const o=n++*16,c=Math.cos(m.h),s=Math.sin(m.h),f=m.c[14]*.5+m.c[17]*.5,L=.62+Math.abs(m.c[14]-m.c[17])*.9,w=.66;a.fill(0,o,o+16);a[o]=c*L;a[o+2]=s*L;a[o+5]=1;a[o+8]=-s*w;a[o+10]=c*w;a[o+12]=m.x+c*f;a[o+13]=m.y+.008;a[o+14]=m.z+s*f;a[o+15]=1}S.blob.count=n;S.blob.instanceMatrix.needsUpdate=true}

function tubeHose(col){const N=14,R=5,g=new THREE.BufferGeometry(),p=new Float32Array((N+1)*R*3),n=new Float32Array((N+1)*R*3),ix=[];for(let i=0;i<N;i++)for(let j=0;j<R;j++){const a=i*R+j,b=i*R+(j+1)%R;ix.push(a,a+R,b,b,a+R,b+R)}
  g.setAttribute('position',new THREE.BufferAttribute(p,3));g.setAttribute('normal',new THREE.BufferAttribute(n,3));g.setIndex(ix);const m=new THREE.Mesh(g,new THREE.MeshStandardMaterial({color:col,roughness:.5}));m.frustumCulled=false;m.castShadow=true;m.userData.shadowSet=true;
  m.userData.set=(A,B,sag)=>{for(let i=0;i<=N;i++){const t=i/N,x=mix(A[0],B[0],t),z=mix(A[2],B[2],t),y=mix(A[1],B[1],1-(1-t)*(1-t))-sag*4*t*(1-t)*.5,dx=B[0]-A[0],dz=B[2]-A[2],L=Math.hypot(dx,dz)||1;for(let j=0;j<R;j++){const a=j/R*6.2832,c=Math.cos(a),s=Math.sin(a),k=(i*R+j)*3,nx=-dz/L*c+dx/L*s*.7,nz=dx/L*c+dz/L*s*.7,ny=s*.7;n[k]=nx;n[k+1]=ny;n[k+2]=nz;p[k]=x+nx*.014;p[k+1]=y+ny*.014;p[k+2]=z+nz*.014}}g.attributes.position.needsUpdate=g.attributes.normal.needsUpdate=true};return m}

function build(T,scene){
  root=new THREE.Group();root.name='pit-crew';scene.add(root);teams=[];const I=T.info.pit,ids=TEAMS.map(t=>t.id);gs=pitSide(T);S.people.length=0;
  const mid=frame(T,(I.box.from+I.box.to)/2,I.box.lat);S.ox=mid.x;S.oy=mid.y;S.oz=mid.z;S.root.position.set(mid.x,mid.y,mid.z);root.add(S.root);if(!S.blob)S.blob=blobs();root.add(S.blob);
  if(I.garages!==false)clearBays(T,scene,I,I.box.from,I.box.to);if(T.info.id==='monza')clearWall(T,scene,I,I.box.from,I.box.to);
  TEAMS.forEach((tm,k)=>{const u=boxOf(T,{team:tm.id}),F=frame(T,u,I.box.lat),a=frame(T,u-6/T.step,I.box.lat),b=frame(T,u+6/T.step,I.box.lat),bp=boxPose(T,u);F.h=bp.h;F.slope=(b.y-a.y)/12;F.y=(a.y+b.y)/2;const Fc=gs<0?{...F}:F;if(gs<0){F.h+=PI;F.slope=-F.slope}   // Fc: the car's own frame; F: the garage's, z towards the garage
    
    S.kit.swap=T.info.adSwap;const G=buildGarage(tm.id,F,S.kit,gs<0);root.add(G.g);
    const rn=i=>{const v=Math.sin((k*37+i)*12.9898)*43758.5453;return v-Math.floor(v)},crew={},eng=[];
    const make=(h,i,e)=>{const m=new Person(S,{team:k,eng:e,tone:rn(i+3),scale:.955+rn(i)*.075});m.home=h;m.goal(wx(F,h[0],h[1]),wz(F,h[0],h[1]),F.h+h[2]);m.y=wy(F,h[0])+.072;m.jump();m.set(pose(h[3]));return m};
    ROLES.forEach((r,i)=>crew[r]=make(HOME[i],i,0));ENG.forEach((h,i)=>eng.push(make(h,30+i,1)));
    let W=null;if(T.info.id==='monza'||I.stands){W={...frame(T,u,I.stands||WLAT),h:F.h,slope:F.slope};W.y=T.elev[T.M(Math.round(u))]+.11;const g=buildStand(tm.id,W,S.kit);root.add(g);
      W.g=g;W.p=WALL.map((h,i)=>{const m=new Person(S,{team:k,eng:1,tone:rn(i+53),scale:.955+rn(i+60)*.075,look:.3});m.goal(wx(W,h[0],h[1]),wz(W,h[0],h[1]),W.h+h[2]);m.y=wy(W,h[0])+.35;m.jump();m.set(pose(h[3]));m.wall=true;return m})}
    teams.push({id:tm.id,k,F:Fc,F0:F,Fc,G,W,crew,eng:W?[...eng,...W.p]:eng,state:'home',since:0,car:null,until:0,gear:null});
    // nobody walks through walls, benches or parked cars: round them, by the floor plan of the garage
    const t=teams[teams.length-1],c=Math.cos(F.h),n=Math.sin(F.h),nav=(m,now)=>{const dx=m.x-F.x,dz=m.z-F.z,gx=m.tx-F.x,gz=m.tz-F.z,q=nextStep(m.way||(m.way={}),t.inSess?planS():planR(),1|(t.parked||0),c*dx+n*dz,-n*dx+c*dz,c*gx+n*gz,-n*gx+c*gz,now);return q&&[wx(F,q[0],q[1]),wz(F,q[0],q[1])]};for(const m of[...Object.values(crew),...eng])m.nav=nav});
  planR();   // the walking map of the garages: now, not when the first man sets off
  sinkGround(scene);if(T.info.id==='monza')cutFloor(scene,teams.map(t=>t.G.g));
}
// the terrain under the pit building must stay below the garage floors (Spa's slope came up through them as grass, Mara's city ground
// as bare earth, up to 1 m high: a circuit in a city has its ground in two pieces)
function sinkGround(scene){for(const n of['ground','town'])sinkMesh(scene.getObjectByName(n))}
function sinkMesh(g){if(!g||!g.geometry||!g.geometry.index)return;g.updateMatrixWorld(true);const P=g.geometry.attributes.position,a=g.geometry.index.array,L=new Float32Array(P.count*3),v=new THREE.Vector3(),low=new Set();
  for(const t of teams){t.G.g.updateMatrixWorld(true);const M=t.G.g.matrixWorld.clone().invert().multiply(g.matrixWorld),back=M.clone().invert();low.clear();
    for(let i=0;i<P.count;i++){v.fromBufferAttribute(P,i).applyMatrix4(M);L[i*3]=v.x;L[i*3+1]=v.y;L[i*3+2]=v.z}
    for(let k=0;k<a.length;k+=3){const i=a[k]*3,j=a[k+1]*3,q=a[k+2]*3,hi=Math.max(L[i+1],L[j+1],L[q+1]);if(hi<.05||hi>4)continue;
      if(Math.max(L[i],L[j],L[q])<-7.4||Math.min(L[i],L[j],L[q])>7.4||Math.max(L[i+2],L[j+2],L[q+2])<4.7||Math.min(L[i+2],L[j+2],L[q+2])>14.7)continue;for(const x of[i,j,q])if(L[x+2]>4&&L[x+1]>-.25)low.add(x/3)}
    for(const i of low){v.set(L[i*3],-.25,L[i*3+2]).applyMatrix4(back);P.setXYZ(i,v.x,v.y,v.z);P.needsUpdate=true}}}

// what a wheel hides: the carbon brake drum, its hot slots, the axle with the drive pins
let DRUM=null;
function hubDrum(sd){if(!DRUM){const cy=(r0,r1,h,n=28)=>new THREE.CylinderGeometry(r0,r1,h,n).rotateX(HP),carb=new THREE.MeshStandardMaterial({color:0x17181b,roughness:.55,metalness:.1}),met=new THREE.MeshStandardMaterial({color:0xb9bcc2,roughness:.28,metalness:.9});DRUM={drum:cy(.175,.185,.16),lip:cy(.19,.19,.02),axle:cy(.030,.036,.15,16),flange:cy(.085,.085,.02),pin:cy(.010,.010,.05,8),slot:new THREE.BoxGeometry(.012,.05,.012),carb,met}}
  const d=new THREE.Group(),add=(g,m,x,y,z)=>{const o=new THREE.Mesh(g,m);o.position.set(x,y,z);o.castShadow=true;o.userData.shadowSet=true;d.add(o);return o},hot=new THREE.MeshBasicMaterial({color:0xff5010});
  add(DRUM.drum,DRUM.carb,0,0,0);add(DRUM.lip,DRUM.carb,0,0,sd*.075);add(DRUM.flange,DRUM.met,0,0,sd*.09);add(DRUM.axle,DRUM.met,0,0,sd*.15);for(let i=0;i<6;i++){const a=i/6*6.283;add(DRUM.pin,DRUM.met,Math.cos(a)*.062,Math.sin(a)*.062,sd*.115)}
  for(let i=0;i<14;i++){const a=i/14*6.283,o=add(DRUM.slot,hot,Math.cos(a)*.132,Math.sin(a)*.132,sd*.078);o.rotation.z=a-HP;o.castShadow=false}
  d.userData.hot=hot;d.visible=false;return d}
// the tools and wheels of one team's stop, made when it first needs them
function gearOf(t){if(t.gear)return t.gear;const m=gearMaterial(t.id),g=new THREE.Group(),add=(geo)=>{const o=new THREE.Mesh(geo,m);o.castShadow=o.receiveShadow=true;o.userData.shadowSet=true;g.add(o);return o};root.add(g);
  t.gear={g,guns:WHEELS.map(()=>add(S.kit.geo.gun)),jf:add(S.kit.geo.jack),jr:add(S.kit.geo.jack),hoses:WHEELS.map((w,i)=>{const h=tubeHose(i%2?0x1a4fc0:0xb01818);g.add(h);return h}),drum:WHEELS.map((w,i)=>{const d=hubDrum(w[2]);g.add(d);return d}),old:[],fresh:[],mesh:null,uOld:wheelUniforms(),uNew:wheelUniforms()};return t.gear}
function wheelCopies(t,mesh){const R=t.gear;if(R.mesh===mesh)return;for(const o of[...R.old,...R.fresh])R.g.remove(o);for(const w of[R.oldWing,R.newWing])if(w)R.g.remove(w);R.old=[];R.fresh=[];R.mesh=mesh;R.oldWing=R.newWing=null;const u=mesh.userData,N=u.hiNodes||u.lo||u.nodes;mesh.updateMatrixWorld(true);
  const p=new THREE.Vector3(),q=new THREE.Quaternion(),s=new THREE.Vector3(),mq=new THREE.Quaternion();mesh.getWorldQuaternion(mq).invert();
  const copy=n=>{const c=n.clone(true);c.visible=true;c.traverse(o=>{o.visible=true;if(o.isMesh){o.castShadow=true;o.userData.shadowSet=true}});n.parent.matrixWorld.decompose(p,q,s);
      const h=new THREE.Group();c.position.set(0,0,0);c.rotation.set(0,0,0);c.quaternion.premultiply(q.premultiply(mq));c.scale.multiply(s);h.add(c);h.rotation.order='YXZ';R.g.add(h);h.visible=false;return h};
  R.hub=WHEELS.map(([name,x,sd])=>{const n=N&&N[name];if(!n)return[x,RW,sd*.8];n.getWorldPosition(p);mesh.worldToLocal(p);return[p.x,p.y,p.z]});
  WHEELS.forEach(([name],i)=>{const n=N&&N[name];if(n){R.old[i]=copy(n);R.fresh[i]=copy(n);ownTyre(R.old[i],R.uOld);ownTyre(R.fresh[i],R.uNew)}});
  // the wheel's middle (its node may sit off centre)
  const bx=new THREE.Box3();R.old.forEach((o,i)=>{if(!o)return;o.updateMatrixWorld(true);bx.setFromObject(o).getCenter(p);const inv=o.worldToLocal(p.clone());for(const h of[o,R.fresh[i]])h.children[0].position.sub(inv);const a=R.hub[i];a[0]+=inv.x;a[1]+=inv.y;a[2]+=inv.z});
  const w=N&&N.wing_front;if(w){R.oldWing=copy(w);R.newWing=copy(w);w.getWorldPosition(p);mesh.worldToLocal(p);R.wingAt=[p.x,p.y,p.z]}}
// the wheel of the model that is showing (render.js keeps the other detail levels hidden)
const wheelNodes=(m,name)=>{const u=m&&m.userData,n=u&&u.nodes&&u.nodes[name];return n&&!(u.lod===2&&u.lo&&u.lo.lod2)?[n]:[]};

// ---- one team's stop ----
// The same stop as before in time (pit.js decides it), with weight in it: the car dives, is thrown up by the jacks, rocks and drops on its tyres;
// guns kick and turn, the wheels are heaved off and swung on, everyone follows the car with his eyes and celebrates when it was quick
const _a=[0,0,0],_b=[0,0,0],lim=(a,b,v)=>Math.max(a,Math.min(b,v)),wrapA=a=>a-PI*2*Math.round(a/(PI*2)),bump=(a,b,c,d,t)=>ez(a,b,t)*(1-ez(c,d,t));
function runStop(t,now,dt,camd){
  const c=t.car,P=c&&c.pit,ph=P?P.phase:'gone',C=t.crew,R=gearOf(t);wheelCopies(t,t.mesh);R.g.visible=true;
  // stopped: work where the car really is
  if((ph==='box'||ph==='park')&&t.stopFor!==P){t.stopFor=P;t.oldC=c.comp;t.F=t.Fc;t.done=false;t.wing=c.dmg&&c.dmg.fw>=.25;t.t0=0;t.fxd=0;t.J=[0,0,0,0];if(t.wing&&t.gear)crewWings(t.mesh,t.gear.oldWing,t.gear.newWing);for(const r of ROLES)C[r].stepped=false}
  if(ph==='in'){t.F=t.Fc;t.wing=c.dmg&&c.dmg.fw>=.25;t.done=false}
  if(ph==='box'&&P.t<.1)t.F={x:c.x,y:t.Fc.y,z:c.y,h:c.h,slope:t.Fc.slope};
  const F=t.F,rem=ph==='park'?P.C.len-P.d:ph==='box'?0:99,D=ph==='box'?P.dur:2.3,st=ph==='box'?Math.min(P.t,D):ph==='pull'||ph==='out'||ph==='gone'?99:-1,q=Math.min(1.12,(t.wing?2.3:D)/2.3),out=st>=99;
  if(out&&!t.done){t.done=true;t.doneAt=now;t.quick=D<2.5&&!t.wing}
  const af=out?(now-t.doneAt)/1000:0,T0=now/1000;
  if(t.oldC)setTyre(R.uOld,t.oldC);if(c&&!out)setTyre(R.uNew,c.nextComp||c.comp);   // old set away in its colour, new set in its own
  const go=(r,x,z,yaw,max)=>{const m=C[r];m.goal(wx(F,x,z),wz(F,x,z),F.h+yaw,max);m.y+=((wy(F,x))-m.y)*Math.min(1,dt*8);return m},W=(x,y,z)=>[wx(F,x,z),wy(F,x)+y,wz(F,x,z)],placed=(o,x,y,z,yaw=0,roll=0)=>{o.position.set(wx(F,x,z),wy(F,x)+y,wz(F,x,z));o.rotation.set(roll,-(F.h+yaw),0)};
  const there=m=>(m.tx-m.x)**2+(m.tz-m.z)**2<.12;
  const fx=(k,x,y,z,sd)=>{if(camd<60)pitFx(k,...W(x,y,z),-Math.sin(F.h)*sd,Math.cos(F.h)*sd,wy(F,x))},once=(bit,f)=>{if(!(t.fxd&1<<bit)){t.fxd|=1<<bit;f()}};
  // jacks: front first, rear a moment later; both drop just before the release. The car hangs on springs: it overshoots, rocks, and bounces once on its tyres
  const up=st>=0&&!out,dF=D-.44,dR=D-.50,fUp=up?ez(.08,.24,st)*(1-ez(dF,dF+.07,st)):0,rUp=up?ez(.26,.42,st)*(1-ez(dR,dR+.07,st)):0,J=t.J||(t.J=[0,0,0,0]);
  for(let n=Math.max(1,Math.ceil(dt/.006)),h=dt/n;n-->0;)for(const[i,to]of[[0,fUp*.105],[2,rUp*.105]]){const on=to>.01;J[i+1]+=((to-J[i])*(on?620:1500)-J[i+1]*(on?15:22))*h;J[i]+=J[i+1]*h;if(J[i]<-.014){J[i]=-.014;J[i+1]*=-.35}}
  if(c&&(ph==='box'||ph==='pull'||ph==='out')){c.jackF=J[0]+(ph==='box'?0:.018*bump(.02,.2,.5,1,af));c.jackR=J[2]-(ph==='box'?0:.014*bump(.02,.2,.5,1,af))}   // and squats as it goes
  else if(c)c.jackF=c.jackR=0;
  if(c&&ph==='park')c.dp=-.012*ez(5,1.5,rem);   // nose down on the brakes
  if(ph==='box'){if(st>.02)once(20,()=>{J[1]+=.16});for(const[b,a]of[[21,dF+.06],[22,dR+.06]])if(st>a)once(b,()=>{if(c)c.pitJolt=(c.pitJolt||0)+.5})}
  const lift=(x)=>mix(J[2],J[0],lim(0,1,(x+2.5)/5)),carX=c?((c.x-F.x)*Math.cos(F.h)+(c.y-F.z)*Math.sin(F.h)):40,carZ=c?(-(c.x-F.x)*Math.sin(F.h)+(c.y-F.z)*Math.cos(F.h)):0;
  // front jack: braced as the nose comes in, his weight on the lever, then he drops it, swings the jack out and is gone before the car is
  {const off=out||st>dF+.09,oa=out?af+.35:Math.max(0,st-dF-.09),m=go('jf',off?4.5:4.30,off?2.75*gs:0,off?-HP*gs-.35*gs:PI,off?6.4:4),K=R.jf,h=mix(.10,-.27,fUp);m.k=off?11:20;m.side=off?1:0;
    if(off){const k=ez(0,.42,oa);placed(K,mix(2.62,3.75,k),0,gs*mix(0,2.25,k*k),PI+gs*mix(0,1.15,k));K.rotation.z=0;if(oa<.75){m.set(pose('ready',{hy:.84,ln:.34}));m.hands(W(mix(3.86,4.25,k),.78,gs*mix(0,1.75,k*k)+.2*(1-k)),W(mix(3.86,4.25,k),.78,gs*mix(0,1.75,k*k)-.2*(1-k)))}else m.set(pose('stand'))}
    else{const wait=ph!=='box',nr=wait?ez(7,1,rem):1;placed(K,2.62+.10*(1-nr),0,0,PI);K.rotation.z=-h*.5;const lean=fUp+.35*bump(.04,.10,.18,.4,st);m.set(pose('ready',{hy:mix(.93,.74,lim(0,1,lean)),ln:mix(.22+.16*nr,.72,lim(0,1.1,lean)),hp:-.2,fx:-.30,gx:.20,kn:.35}));if(there(m)){const y=mix(.99,.56,fUp);m.hands(W(3.88,y,.2),W(3.88,y,-.2))}}}
  // rear jack: he runs in behind the car as it passes, throws himself on the lever, and pulls it out backwards
  {const m=C.jr,K=R.jr,inn=ph==='box'||rem<.7,off=out||st>dR+.09,oa=out?af+.4:Math.max(0,st-dR-.09);go('jr',off?-5.35:inn?-4.33:-4.6,gs*(off?1.1:inn?0:2.0),off?.25*gs:0,off?4.6:6.2);m.k=off?11:20;m.side=off?1:0;
    if(off){const k=ez(0,.5,oa);placed(K,mix(-2.62,-3.75,k),0,gs*mix(0,.95,k),.28*k*gs);K.rotation.z=0;if(oa<.8){m.set(pose('ready',{hy:.88,ln:.12}));m.hands(W(mix(-3.88,-5.0,k),.84,gs*k-.2),W(mix(-3.88,-5.0,k),.84,gs*k+.2))}else m.set(pose('stand'))}
    else{const k=inn&&there(m)?1:0;t.jrK=(t.jrK||0)+(k-(t.jrK||0))*Math.min(1,dt*20);const g=t.jrK,h=mix(.10,-.27,rUp),z=gs*1.95*(1-ez(0,.8,inn?g+.25:0));placed(K,mix(-3.0,-2.62,g),0,z,0);K.rotation.z=-h*.5;const lean=rUp+.3*bump(.22,.28,.36,.56,st);m.set(pose('ready',{hy:mix(.93,.74,lim(0,1,lean)),ln:mix(.34,.72,lim(0,1.1,lean)),hp:-.2,fx:-.3,gx:.2,kn:.35}));
      if(there(m)&&inn){const y=mix(.99,.56,rUp);m.hands(W(-3.88,y,-.2),W(-3.88,y,.2))}}}
  // the four corners, no two exactly together
  for(let i=0;i<4;i++){const[name,hx0,sd]=WHEELS[i],hub=R.hub[i],hx=hub[0],hy=hub[1],hz=hub[2],v=(C['g'+i].seed*13)%1,late=(i>1?.13:.02)+v*.045,T1=(.34+late)*q,T2=(.72+late)*q,T3=(1.08+late)*q,T4=(1.40+late)*q,gun=C['g'+i],off=C['f'+i],on=C['n'+i],oldW=R.old[i],newW=R.fresh[i],drum=R.drum[i],face=sd>0?-HP:HP,ly=lift(hx);
    const shown=out?true:st<T1||st>=T3;for(const n of wheelNodes(t.mesh,name))n.visible=shown;
    drum.visible=!shown;if(!shown){placed(drum,hx,hy+ly,hz-sd*.06,0);const g=mix(1,.45,ez(T1,T3,st));drum.userData.hot.color.setRGB(1.5*g,.26*g*g,.03*g)}
    // gun: held up as the car comes, lunges onto the nut, kicks while it turns, leans clear for the wheels, back on, then a hand up: done
    {const back=out||st>T4+.08,wait=ph!=='box',nr=wait?ez(4.5,.8,rem):1;go('g'+i,hx+(back&&!out?-.05:0),sd*(out?2.65:back?2.12:mix(2.02,1.88,nr)),face,out?2.4:4.4);gun.k=st>-1&&!out?26:10;
      const eng=out?0:wait?0:st<T1?ez(-.02,.10,st):st<T3?1-ez(T1-.02,T1+.10,st)+ez(T3-.16,T3-.03,st):1-ez(T4,T4+.10,st),run=eng>.9&&(st>.10&&st<T1||st>T3-.02&&st<T4),kick=run?Math.sin(now*.19+i)*.009:0,tq=run?Math.sin(now*.11+i*2)*.07+.10:0,at_=run&&!gun.snd?W(hx,hy,hz):null,clear=st>T1&&st<T3-.05?bump(T1,T1+.14,T3-.2,T3-.05,st):0;
      if(at_)gunSound(at_[0],at_[2],(st<T1?T1:T4)-st,i);gun.snd=run;
      const gz=mix(wait?mix(1.62,1.44,nr):1.52+.10*clear,Math.abs(hz)+.16+.39,eng)+Math.abs(kick),gx=hx-.10*clear+(1-eng)*.04,gy=hy-.09+ly*eng+(wait?mix(.42,.10,nr):.05*clear*(1-eng))+(1-eng)*(back?.12:0)+kick;
      if(out)gun.set(pose('stand',{hy:.95}));else gun.set(pose('kneel',{hy:.52-.03*eng,hp:-.10,ln:wait?mix(.10,.32,nr):mix(.30-.22*clear,.50,eng)+kick*2,tw:sd*(.10*clear)+tq*.35,ro:tq*.3}));
      const G=R.guns[i];if(there(gun)&&!out){const a=W(gx,gy-.02,sd*gz),b=W(gx+.02*sd,gy+.09,sd*(gz-.10));gun.hands(back?W(hx-.28*sd,1.62+.03*Math.sin(now*.012+i),sd*1.92):b,a);placed(G,gx,gy,sd*gz,face,0);G.rotation.x=tq*1.4;G.rotation.z=wait?mix(.5,.05,nr):-.18*clear}
      else gun.set({ax:.34,ay:1.0,az:-.06,bx:.26,by:.98,bz:.14});G.userData.held=!there(gun)||out;
      if(run&&st>.12&&Math.random()<dt*(st<T1?34:26))fx('nut',hx,hy+ly,sd*(Math.abs(hz)+.20),sd);if(st>T1+.03&&st<T1+.4)once(i,()=>fx('dust',hx,hy+ly,sd*(Math.abs(hz)+.05),sd));if(st>T4)once(4+i,()=>fx('nut',hx,hy+ly,sd*(Math.abs(hz)+.20),sd))}
    // old wheel off: both hands on it, he throws his weight back, swings it round behind him and lets it down
    {const a=ez(T1-.01,T1+.15,st),b=ez(T1+.10,T1+.50,st),dn=ez(T1+.34,T1+.58,st),bo=st>T1+.58?Math.abs(Math.sin((st-T1-.58)*15))*.05*Math.max(0,1-(st-T1-.58)*3.4):0,x=hx-.04*a-1.12*b,z=sd*(Math.abs(hz)+.40*a+.78*b),y=mix(mix(hy+ly,hy+.16,a),RW,dn)+bo,yaw=-sd*(.62*b),rl=out?0:0;off.k=24;
      if(out||st>=T1+.74){const k=ez(T1+.74,T1+1.0,out?9:st);go('f'+i,hx-1.80,sd*2.62,out?face:sd*-.35,2.2);off.set(pose(out?'stand':'ready',out?{}:{ln:.42,hy:.80,hp:-.35}));if(oldW){oldW.visible=true;placed(oldW,mix(hx-1.16,hx-1.24,k),RW,sd*mix(Math.abs(hz)+1.18,2.42,k),-sd*mix(.62,.35,k))}if(!out||af<.9)off.hands(W(hx-1.36,.74,sd*2.42-.17),W(hx-1.36,.74,sd*2.42+.17))}
      else{const w=st<T1?[hx,hy+ly,hz]:[x,y,z],nr=ph==='box'?1:ez(5,1,rem),lx=ph==='box'?0:.55*(1-nr);go('f'+i,w[0]-.60-.10*b-lx,st<T1?sd*(1.34+.35*(1-nr)):w[2]+sd*.14,sd*(st<T1?-.42:-.1-.5*b),st<T1?4.6:4.4);if(st>T1)off.side=1;
        off.set(pose('ready',{hy:mix(.74,.86,a*(1-dn)),ln:mix(mix(.34,.55,nr),.20+.36*dn,a),tw:sd*-.35*bump(T1+.08,T1+.25,T1+.42,T1+.6,st),hp:-.3,fx:-.22,gx:.20}));if(st>-1||rem<4)if(there(off)||st>0)off.hands(W(w[0]-.27,w[1]+.13,w[2]-.17),W(w[0]-.27,w[1]+.13,w[2]+.17));
        if(oldW){oldW.visible=st>=T1;if(st>=T1)placed(oldW,x,y,z,yaw)}}}
    // new wheel on: held ready against his hip, stepped in behind the old one, squared up and shoved home, hands away
    {const a=ez(T2-.30*q,T3-.12,st),b=ez(T3-.20,T3-.02,st),wait=[hx+1.06,.70,sd*1.72],bob=ph==='park'?Math.sin(now*.009+i)*.014:0;on.k=24;
      if(out||st>=T3+.10){const u=out?9:st-T3-.10;go('n'+i,hx+1.12,sd*(out?2.6:2.05),out?face:sd*-2.0,3.6);on.set(pose('ready',{hy:.90,ln:.06}));if(!out)on.hands(W(hx+.78,mix(1.0,1.42,ez(0,.18,u)),sd*1.86-.22),W(hx+.78,mix(1.0,1.42,ez(0,.18,u)),sd*1.86+.22));if(newW)newW.visible=false}
      else if(st<0&&!there(on)){go('n'+i,wait[0]+.50,wait[2],PI,4.4);on.set(pose('stand'));on.set({ax:.36,ay:1.0,az:-.2,bx:.36,by:1.0,bz:.2});if(newW){newW.visible=true;newW.userData.carry=on}}
      else{const w=[mix(wait[0],hx,a),mix(wait[1]+bob,hy+ly+.05*(1-b),a),mix(wait[2],hz,mix(a*.42,1,b))],yaw=sd*.42*(1-a);go('n'+i,w[0]+.52,w[2]+sd*.16*a,PI+sd*.30*a,4.6);on.side=1;on.set(pose('ready',{hy:mix(.90,.72,a),ln:mix(.12,.55,a)+.14*b,tw:sd*.28*(1-a),hp:-.25*a,fx:-.24,gx:.24}));on.hands(W(w[0]+.25,w[1]+.1,w[2]+.17),W(w[0]+.25,w[1]+.1,w[2]-.17));
        if(newW){newW.userData.carry=null;newW.visible=st<T3;placed(newW,...w,yaw)}}}}
  // steady men: a hand on the car each side while it is in the air, away with both hands up before it drops
  for(const[r,s]of[['sl',-1],['sr',1]]){const hold=!out&&st>.02&&st<dR-.02,aw=!out&&st>=dR-.02,m=go(r,.02,s*(out?2.75:aw?1.95:ph==='box'?1.34:1.95),s>0?-HP:HP,out?3:5);m.k=18;m.side=aw?1:0;m.set(pose(hold||aw?'ready':'stand',hold?{hy:.90,ln:.40}:{hy:.94,ln:.05}));if(hold&&there(m))m.hands(W(-.16*s,.86+lift(0),s*.70),W(.22*s,.86+lift(0),s*.70));else if(aw)m.hands(W(-.28*s,1.34,s*1.62),W(.28*s,1.34,s*1.62));else if(!out)m.set(pose('ready',{hy:.88,ln:.22}))}
  // front wing: flap tweak in a normal stop, a new wing when it is broken
  {const wa=R.wingAt||[2.3,.2,0],wv=t.wing&&!out,a=ez(.9,1.7,st),b=ez(D-2.6,D-1.4,st),nodes=wheelNodes(t.mesh,'wing_front');
    if(t.wing&&ph==='box')for(const n of nodes)n.visible=st>=D-1.2||(st<.9&&!(c.dmg.fw>=.85));
    if(R.oldWing){const vis=wv&&st>=.9&&st<D&&!(c.dmg&&c.dmg.fw>=.85);R.oldWing.visible=!!vis||(out&&t.wing&&!t.lostWing);if(vis||out)placed(R.oldWing,wa[0]+1.0*a,wa[1]+lift(2)+.25*a*(1-a)*2,wa[2]-2.3*a*gs)}
    if(ph==='box')t.lostWing=c.dmg&&c.dmg.fw>=.85;
    const NW=R.newWing,nx=wa[0]+1.2*(1-b),ny=mix(.62,lift(2),b),nz=3.1*gs*(1-ez(D-2.7,D-1.8,st));if(NW){NW.visible=wv&&ph!=='gone'&&st<D-1.2;if(NW.visible)placed(NW,nx,wa[1]+ny,wa[2]+nz)}
    // the new wing is brought by the release man and the man with the extinguisher
    if(wv&&st<D-1.1)for(const[r,s]of[['rel',1],['ext',-1]]){const m=go(r,nx+.42,nz+s*.80,PI+s*.35,3.6);m.side=1;m.k=14;m.set(pose('ready',{hy:mix(.93,.72,b),ln:mix(.2,.6,b)}));if(there(m))m.hands(W(nx+.02,wa[1]+ny+.02,nz+s*.62),W(nx+.02,wa[1]+ny+.02,nz+s*.92))}
    for(const[r,s]of[['wl',-1],['wr',1]]){let x=2.72,z=s*1.62,yaw=s>0?-HP-.35:HP+.35,p='kneel';const m=C[r];m.k=14;
      if(out)go(r,3.1,s*2.6,s>0?-HP:HP,4).set(pose('stand'));
      else if(!t.wing){go(r,x,z,yaw,4.2);const w=st>.25&&st<1.35*q;m.set(pose('kneel',{hp:-.1}));if(there(m)&&ph==='box')m.hands(W(2.42,.30+(w?Math.sin(now*.02+s)*.012:0),s*.98),W(2.50,.34,s*1.06))}
      else{const on=!(c.dmg&&c.dmg.fw>=.85),old=on&&st>.5&&st<1.9,far=on&&st>.5,q0=old?[wa[0]+a,wa[2]-2.3*a*gs]:far?[wa[0]+1,wa[2]-2.3*gs]:[2.5,0];go(r,q0[0]+(far?.5:.3),q0[1]+s*(far?.72:1.62),far?PI:yaw,3.6);m.side=1;m.set(pose(old?'ready':far?'stand':'kneel',old?{ln:.45,hy:.82}:{}));if(old){const y=wa[1]+.05+.5*a*(1-a);m.hands(W(q0[0]+.05,y,q0[1]+s*.62),W(q0[0]+.05,y,q0[1]+s*.86))}}}}
  // release man: eyes on the lane, arm up as the car drops, then he throws it forward: go. The man with the extinguisher stands by
  if(!t.wing||out||st>=D-1.1){const m=go('rel',4.75,2.45*gs,PI+.42*gs,3.6),r=out?1-ez(.7,1.1,af):ez(D-.55,D-.40,st),g=out?ez(0,.14,af):0;m.k=20;m.set(pose('hold',{hp:0,ax:.34,ay:1.22,az:-.06}));if(r>.01)m.set({bx:mix(mix(.33,.10,r),-.30,g),by:mix(1.2,mix(1.86,1.42,g),r),bz:mix(.07,mix(.24,.62,g),r),ln:.03-.10*g,tw:.30*g*r});
    go('ext',t.wing?3.5:-3.4,(t.wing?-2.6:3.15)*gs,(t.wing?HP:-HP+.35)*gs,3).set(pose('hips'))}
  // the car has gone: after a good stop they let it out, fists, a clap, a slap of hands between two of them; then they look after it
  if(out)for(const r of ROLES){const m=C[r],v=m.seed%1,f=(m.seed*7)%1,o=.12+f*.35,E=af-o;if(r[0]==='f'&&af<.9||r==='rel'&&af<1.1||(r==='jf'||r==='jr')&&af<.45)continue;m.k=11;m.set(pose(v<.35?'hips':v<.6?'stand':v<.72?'fold':'stand',{fx:f*.12-.06,gx:.06-f*.12,ln:.02+f*.06}));
      if(t.quick&&af<3.6&&E>0){const i=+r[1],pair=(r[0]==='g'||r[0]==='n')&&(i+t.k)%2===0,e=ez(0,.12,E)*(1-ez(2.4,2.9,E));
        if(pair){const w=WHEELS[i],s=w[2],hx=R.hub[i][0],k=bump(.95,1.35,1.75,2.1,af),hit=Math.abs(af-1.5)<.06?.02:0;go(r,hx+(r[0]==='g'?.16:.98),s*2.62,r[0]==='g'?0:PI,2.4);m.side=1;m.k=16;if(k>.02)m.set({hy:.95,ln:.10*k});if(k>.02)m.hands(null,W(hx+.57+(r[0]==='g'?-.03:.03)+hit,mix(1.0,1.66,k),s*2.62));continue}
        if(v<.55){const u=1.80+.20*Math.abs(Math.sin(E*7.5));m.set({bx:mix(.06,.14,e),by:mix(.82,u,e),bz:mix(.27,.30,e),ln:-.07*e,hp:-.12*e,hy:.95+.025*e*Math.abs(Math.sin(E*7.5))});if(v<.26)m.set({ax:mix(.06,.14,e),ay:mix(.82,u-.03,e),az:mix(-.27,-.32,e)})}   // fist in the air
        else if(v<.9){const k=Math.abs(Math.sin(E*11))*.10+.015;m.set({ax:mix(.06,.34,e),ay:mix(.82,1.18,e),az:mix(-.27,-k,e),bx:mix(.06,.34,e),by:mix(.82,1.18,e),bz:mix(.27,k,e)})}}   // clapping
      m.th+=(f-.5)*.6}
  // eyes: on the car while it comes, on the work, and after it when it goes
  for(const r of ROLES){const m=C[r];if(ph==='box')m.look=.03;else{m.look=.05;const a=Math.atan2((c?c.y:F.z)-m.z,(c?c.x:F.x)-m.x);if(c&&(c.x-m.x)**2+(c.y-m.z)**2<14400)m.set({hw:lim(-1.05,1.05,wrapA(a-m.h))})}}
  // lamps
  const red=(ph==='box'&&st<=D-.10)||ph==='park',grn=ph==='pull'||(ph==='box'&&st>D-.10)||(out&&now-(t.doneAt||0)<1600);for(const m of t.G.lm)m.color.setHex(red?0xff1208:grn?0x18ff40:0x140404).multiplyScalar(red||grn?1.6:1);
}
// things that ride with a person, after everyone has moved
function carry(t){const R=t.gear;if(!R)return;const b=t.G.g;
  R.fresh.forEach(w=>{const m=w&&w.userData.carry;if(!m||!w.visible)return;const c=Math.cos(m.h),s=Math.sin(m.h);w.position.set(m.x+c*.46,m.y+.96+Math.abs(Math.cos(m.ph))*.03,m.z+s*.46);w.rotation.set(0,-(m.h-PI),0);m.hands([w.position.x-c*.2+s*.18,w.position.y-.05,w.position.z-s*.2-c*.18],[w.position.x-c*.2-s*.18,w.position.y-.05,w.position.z-s*.2+c*.18])});
  R.old.forEach(w=>{const m=w&&w.userData.carry;if(!m||!w.visible)return;const c=Math.cos(m.h),s=Math.sin(m.h);w.position.set(m.x+c*.46,m.y+.92,m.z+s*.46);w.rotation.set(0,-m.h,0);m.hands([w.position.x-c*.2+s*.18,w.position.y-.05,w.position.z-s*.2-c*.18],[w.position.x-c*.2-s*.18,w.position.y-.05,w.position.z-s*.2+c*.18])});
  R.guns.forEach((g,i)=>{const m=t.crew['g'+i];if(g.userData.held){g.position.set(m.hand[1][0],m.hand[1][1]-.02,m.hand[1][2]);g.rotation.set(0,-m.h,-.35)}
    const F=t.F0,x=WHEELS[i][1]*gs>0?1.76:-1.76,A=[wx(F,x,.05),wy(F,x)+2.60,wz(F,x,.05)],h=g.rotation.y,B=[g.position.x-Math.cos(h)*.02,g.position.y-.1,g.position.z+Math.sin(h)*.02];const d=Math.hypot(A[0]-B[0],A[2]-B[2]);R.hoses[i].visible=d<5&&g.visible;if(d<5&&g.visible)R.hoses[i].userData.set(B,A,.35)})}

function goHome(t,first){for(const r of ROLES){const m=t.crew[r],h=m.home;m.side=0;m.goal(wx(t.F0,h[0],h[1]),wz(t.F0,h[0],h[1]),t.F0.h+h[2],1.5+(m.seed%1)*.35);m.k=7}}
function atHome(t,dt,now){let all=true;for(const r of ROLES){const m=t.crew[r],d=(m.tx-m.x)**2+(m.tz-m.z)**2,near=d<.3;m.y+=(wy(t.F0,m.home[0])+.072-m.y)*Math.min(1,dt*4);m.set(pose(near?m.home[3]:'stand'));if(!near)all=false}return all}

// for the loading screen: the crew files, and everything that is switched on by distance
export const crewLoading=()=>loading;
export const crewNodes=()=>S?[root,S.root,...teams.flatMap(t=>[t.G.g,t.G.inside,t.W&&t.W.g])].filter(Boolean):[];
export function updatePitCrew(race,cars,meshes,camera,scene,now){
  const T=race.track;if(!T||!T.info||!T.info.pit||!race.pits){if(root)root.visible=false;return}
  const grid=TEAMS.map(t=>t.id).join();if(S&&S.grid!==grid){S=null;loading=null}   // Kiraxo swapped in or out
  if(!S){if(!loading&&failed<3)loading=Promise.all([loadCrew(TEAMS.map(t=>KIT[t.id]),TEAMS.map(t=>palette(t.id)),TEAMS.map(t=>t.id)),garageKit()]).then(([s,k])=>{s.kit=k;s.grid=grid;S=s}).catch(e=>{console.warn('pit crew',e);failed++;loading=null});return}
  if(forTrack!==T){if(root)scene.remove(root);build(T,scene);forTrack=T;last=now}
  root.visible=true;const cam=camera.position,dt=Math.min(.1,Math.max(0,(now-last)/1000));last=now;
  const q=T.info.pit,N=T.N,dx=cam.x-S.ox,dz=cam.z-S.oz;if(dx*dx+dz*dz>420*420){S.root.visible=false;for(const t of teams)t.G.g.visible=false;}else S.root.visible=true;
  let any=false;
  for(const t of teams){const d=Math.hypot(cam.x-t.F0.x,cam.z-t.F0.z);
    if(race.sess||t.inSess){   // practice and qualifying: the cars rest in the garages
      if(!!race.sess!==!!t.inSess){t.inSess=!!race.sess;t.G.inside.geometry=race.sess?clearGarage():S.kit.geo.garage;for(const q of baysOf(t)){q.patch.visible=q.shade.visible=!!race.sess;q.ph='';q.jack=0}
        if(t.gear){resetCar(t);t.gear.g.visible=false}t.car=null;t.mesh=null;t.state='home';if(race.sess)for(const m of Object.values(t.crew))m.fresh=true;else{for(const m of[...Object.values(t.crew),...t.eng]){m.off=m.tab=false;delete m.look}for(const r of ROLES)t.crew[r].eng=0;   // race: helmets and gloves on
          goHome(t);for(const r of ROLES)t.crew[r].jump();ENG.forEach((h,i)=>{t.eng[i].goal(wx(t.F0,h[0],h[1]),wz(t.F0,h[0],h[1]),t.F0.h+h[2]);t.eng[i].jump()})}}
      if(race.sess){const vis=d<330;t.G.g.visible=vis;if(t.W)t.W.g.visible=d<700;t.G.inside.visible=d<260;const ppl=[...Object.values(t.crew),...t.eng];
        if(t.gen!==race.gen){t.gen=race.gen;t.fresh=2;for(const q of baysOf(t)){q.ph='';q.comp=q.fitted=null}}
        if(!vis){for(const m of ppl)m.vis=false;if(t.gear)t.gear.g.visible=false;for(const c of cars)if(c.team===t.id)c.crewBusy=false;continue}
        if(S.kit.gen!==race.gen){S.kit.gen=race.gen;liveScreens(S.kit,race)}any=true;const every=d<70?1:d<140?2:5;t.tick=(t.tick||0)+1;t.acc=(t.acc||0)+dt;if(t.tick%every&&!t.fresh)continue;
        sessionTeam(t,race,cars,meshes,now,t.acc,d<60);if(t.fresh){t.fresh--;for(const m of ppl)m.jump()}
        for(const r of ROLES)t.crew[r].eng=.3;for(const m of ppl)stepPerson(m,t.acc,now);if(t.gear&&t.gear.g.visible)carry(t);for(const m of ppl){m.vis=d<230&&!m.off;if(m.vis){solve(S,m,now);m.done=true}}t.acc=0;continue}}
    // the team's car: in its stop, or on its way in with the box in reach
    let ci=-1;for(let i=0;i<cars.length;i++){const c=cars[i],P=c.pit;if(c.team!==t.id||!P)continue;const u=c.idx+(c.t||0),uu=u<q.path[0][0]-N/2?u+N:u;if(P.phase==='box'||P.phase==='park'||P.phase==='pull'){ci=i;break}if(P.phase==='in'&&(P.boxU-uu)*T.step<150&&ci<0)ci=i}
    if(ci>=0){if(t.car&&t.car!==cars[ci]&&t.gear)resetCar(t);t.car=cars[ci];t.mesh=meshes[ci];t.until=now+3400}
    const vis=d<330,active=!!t.car&&now<t.until&&!!t.mesh;t.G.g.visible=vis;if(t.W)t.W.g.visible=d<700;t.G.inside.visible=d<260;
    if(!vis){if(t.car&&!active){resetCar(t);t.car=null;t.state='home'}for(const m of[...Object.values(t.crew),...t.eng])m.vis=false;if(t.gear)t.gear.g.visible=false;if(active)for(const[n]of WHEELS)for(const o of wheelNodes(t.mesh,n))o.visible=true;if(t.car)t.car.jackF=t.car.jackR=0;t.away=true;continue}
    any=true;const ppl=[...Object.values(t.crew),...t.eng];
    if(t.away){t.away=false;if(!active){goHome(t);for(const r of ROLES)t.crew[r].jump()}}
    if(active){t.state='stop';if(t.gear)for(const w of t.gear.old)if(w)w.userData.carry=null;runStop(t,now,dt,d)}
    else{if(t.state==='stop'){t.state='back';goHome(t);const R=t.gear;resetCar(t,true);R.old.forEach((w,i)=>{if(w&&w.visible)w.userData.carry=t.crew['f'+i]});R.jf.visible=R.jr.visible=true;t.car=null;for(const m of t.G.lm)m.color.setHex(0x140404)}
      const all=atHome(t,dt,now);if(t.gear&&t.state==='back'){t.gear.guns.forEach(g=>g.userData.held=true);
        // jacks are wheeled home by their men
        for(const[r,J]of[['jf',t.gear.jf],['jr',t.gear.jr]]){const m=t.crew[r],c=Math.cos(m.h),s=Math.sin(m.h);J.position.set(m.x-c*1.75,m.y,m.z-s*1.75);J.rotation.set(0,-(m.h+PI),0)}
        if(all){t.state='home';t.gear.g.visible=false;for(const w of t.gear.old)if(w){w.visible=false;w.userData.carry=null}}}}
    // move, then solve: people far away only now and then
    const every=d<70||active?1:d<140?2:5;t.tick=(t.tick||0)+1;t.acc=(t.acc||0)+dt;const run=t.tick%every===0;
    if(run||active)for(const m of ppl){stepPerson(m,active?dt:t.acc,now)}
    if(t.gear&&t.gear.g.visible)carry(t);
    for(const m of ppl){m.vis=d<230;if((run||active||!m.done)&&m.vis){solve(S,m,now);m.done=true}}if(run||active)t.acc=0}
  if(any){if(race.sess)drawTabs();else if(TAB)for(const m of TAB)m.visible=false;{const P=race.player&&race.player.pit,go=!race.sess&&!(P&&/box|park|pull/.test(P.phase));drawCrew(S,cam,go?10:16)}drawBlobs(cam)}S.blob.visible=any;
}
// the car leaves with everything on it
function resetCar(t,keep){if(t.gear)for(const d of t.gear.drum)d.visible=false;if(t.car)t.car.jackF=t.car.jackR=0;if(t.mesh){for(const[n]of WHEELS)for(const o of wheelNodes(t.mesh,n))o.visible=!(t.car&&t.car.lost&&t.car.lost[WHEELS.findIndex(w=>w[0]===n)])}if(t.gear){for(const w of t.gear.fresh)if(w){w.visible=false;w.userData.carry=null}for(const w of[t.gear.oldWing,t.gear.newWing])if(w)w.visible=false;if(!keep)for(const w of t.gear.old)if(w){w.visible=false;w.userData.carry=null}}}

// ---- practice and qualifying: the cars live in the garages (pit.js garageStep moves them) ----
// Round the player's car a full crew works: it goes up on its jacks, the wheels come off, are carried to the back and come back with the
// chosen tyres, one man sets the front wing, one polishes, one talks to the driver. The other cars have a smaller crew. Coming in, four
// men push the car back into its bay; going out, one shows the way. Everyone else sits, stands and works as always.
// the baked garages have jacks, a trolley and a spare nose where the cars go: a copy without them, and the floor made good
let clearG=null,floorT=null,PS=null,PR=null;
const planS=()=>PS||(PS=parkedCars(floorPlan(clearGarage()))),planR=()=>PR||(PR=floorPlan(S.kit.geo.garage));
function clearGarage(){if(clearG)return clearG;const g=S.kit.geo.garage,P=g.attributes.position,a=g.index.array,out=[];
  for(let t=0;t<g.index.count;t+=3){let ok=true,hi=0;for(let k=0;k<3;k++){const v=a[t+k],x=Math.abs(P.getX(v)),y=P.getY(v),z=P.getZ(v);hi=Math.max(hi,y);if(!(x>.9&&x<5.5&&z>4.95&&z<12.35&&y<2.2)){ok=false;break}}if(!(ok&&hi>.018))out.push(a[t],a[t+1],a[t+2])}
  clearG=new THREE.BufferGeometry();for(const k in g.attributes)clearG.setAttribute(k,g.attributes[k]);clearG.setIndex(out);clearG.boundingSphere=g.boundingSphere;clearG.boundingBox=g.boundingBox;return clearG}
function floorKit(){if(floorT)return floorT;
  const pic=(w,h,draw)=>{const c=document.createElement('canvas');c.width=w;c.height=h;draw(c.getContext('2d'),w,h);const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;return t},
    mt=(t,o)=>new THREE.MeshBasicMaterial({map:t,transparent:true,depthWrite:false,side:THREE.DoubleSide,polygonOffset:true,polygonOffsetFactor:-8,polygonOffsetUnits:-8,...o});
  const geo=(w,h)=>new THREE.PlaneGeometry(w,h).rotateX(-Math.PI/2);
  return floorT={patch:[geo(3.4,2.6),mt(pic(192,144,(q,w,h)=>{q.filter='blur(12px)';q.fillStyle='rgb(150,157,163)';q.fillRect(30,30,w-60,h-60)}))],
    shade:[geo(3,7),mt(pic(192,448,(q,w,h)=>{q.filter='blur(12px)';q.fillStyle='rgba(0,0,0,.8)';q.fillRect(50,60,w-100,h-120);q.filter='blur(5px)';q.fillStyle='rgba(0,0,0,.9)';for(const x of[w/2-51,w/2+51])for(const z of[1.72,-1.8])q.fillRect(x-14,h/2+z*64-20,28,40)}))]}}
function baysOf(t){if(t.bays)return t.bays;const K=floorKit(),add=([g,m],x,z,y,o)=>{const q=new THREE.Mesh(g,m);q.position.set(x,y,z);q.renderOrder=o;q.userData.shadowSet=true;t.G.g.add(q);return q};
  return t.bays=[1,-1].map(b=>({b,patch:add(K.patch,b*2.9,6.1,.084,4),shade:add(K.shade,b*3.55,8.7,.09,5),since:0,jack:0,wh:[0,1,2,3].map(()=>({st:0,t:0}))}))}
// places when cars are in the bays: nobody in the doors
const SHOME={7:[5.72,8.38,PI,'sit'],6:[-5.72,7.7,0,'sit'],12:[-1.0,9.4,.25,'fold'],13:[.35,13.2,-HP+.2,'hips'],14:[-.75,11.2,-.3,'back'],15:[-.2,12.6,-HP,'stand'],16:[-1.25,13.1,-HP+.4,'hips'],17:[1.15,13.35,-HP-.3,'fold'],18:[-6.4,11.6,.2,'stand'],19:[6.4,11.8,PI,'back']};
const SENG={4:[-1.15,8.1,.3,'radio'],5:[.55,11.9,-HP+.35,'hold']};
const CORN=[['g0','n0'],['g1','n1'],['g2','n2'],['g3','n3']],LITE=['jf','jr','sl','sr'];
function sessionTeam(t,race,cars,meshes,now,dt,near){
  const B=baysOf(t),F=t.F0,C=t.crew,used=new Set(),me=race.player,at=(r,x,z,yaw,max=1.7)=>{const m=C[r];used.add(r);m.goal(wx(F,x,z),wz(F,x,z),F.h+yaw,max);const yy=z>3.9?wy(F,x)+.072:wy(F,x);m.y+=(yy-m.y)*Math.min(1,dt*6);return m};
  const zc_=8.7,W=(x,y,z)=>[wx(F,x,z),wy(F,x)+.072+y,wz(F,x,z)],there=m=>(m.tx-m.x)**2+(m.tz-m.z)**2<.09;let green=false,mine=null;
  for(const b of B){const i=cars.findIndex(c=>c.team===t.id&&(c.bay||1)===b.b),c=cars[i],P=c&&c.pit,ph=P?P.phase:'',in_=ph==='garage';b.shade.visible=in_;
    const own=c===me,bx=b.b*3.55,zc=8.7,s=b.b;   // the car stands with its nose to the lane: its right is +x
    t.parked=(t.parked||0)&~(b.b>0?4:2)|(in_?b.b>0?4:2:0);
    if(!c)continue;if(ph!==b.ph){b.ph=ph;b.since=now;if(in_){b.comp=null;b.wh.forEach((w,k)=>{w.st=0;w.t=now+2600+k*700})}}
    const tr=(now-b.since)/1000;
    // up on the jacks a few centimetres while they work, down again before it goes
    const up=in_&&near&&!c.go&&tr>1.5?.055:0;b.jack+=(up-b.jack)*(1-Math.exp(-dt*3));if(in_||b.jack>.002){c.jackF=c.jackR=b.jack}else if(c.jackF&&!P)c.jackF=c.jackR=0;
    if(ph==='stop'||ph==='back'){   // four men push it home
      const R=own||b.b>0?['g0','g1','n2','n3']:LITE,f=Math.cos(c.h),n=Math.sin(c.h),w=(x,z)=>[c.x+f*x-n*z,c.y+n*x+f*z],y0=c.z;
      [[2.35,-.92,PI,1.74,-.80,.66],[2.35,.92,PI,1.74,.80,.66],[-1.15,-1.28,PI,-1.0,-.72,.72],[-1.15,1.28,PI,-1.0,.72,.72]].forEach(([x,z,yaw,hx,hz,hy],k)=>{const m=C[R[k]],q=w(x,z);used.add(R[k]);m.k=12;m.goal(q[0],q[1],c.h+yaw,ph==='stop'?3.6:3);m.y+=(y0-m.y)*Math.min(1,dt*8);
        m.set(pose('ready',{hy:.9,ln:.42}));if((q[0]-m.x)**2+(q[1]-m.z)**2<.3){const a=w(hx,hz-.13),d=w(hx,hz+.13);m.hands([a[0],y0+hy,a[1]],[d[0],y0+hy,d[1]])}});
      continue}
    if(ph==='leave'||c.go){green=green||ph==='leave';const m=at('rel',bx-s*2.35,3.1,-s*.1+(s>0?-HP+.9:-HP-.9),3);m.set(pose('stand',ph==='leave'?{ax:.62,ay:1.32,az:-.1}:{ax:.3,ay:1.75,az:-.16}))}
    if(!in_)continue;
    if(own&&near){mine=b;cornerWork(t,b,c,meshes[i],at,W,there,now,dt)}
    // the man at the front wing: a turn of the flap on one side, then the other
    if(own||near){const rl=own?'wl':b.b>0?'jf':'sl',k=((now*.00011+t.k*.37+(own?0:.5))%1),sd=k<.5?1:-1,m=own?at(rl,bx-(b.b>0?1:-1)*1.32,zc-2.5+sd*.12,b.b>0?0:PI,1.1):at(rl,bx+sd*.62,zc-3.42,HP,1.1),busy=c.wingT&&now-c.wingT<2600;
      m.look=.05;m.set(pose('kneel',own?{hp:.28,ln:.52}:{hp:-.1}));if(there(m)){const q=Math.sin(now*(busy?.02:.006))*(busy?.035:.014);const e=b.b>0?-1:1;own?m.hands(W(bx+e*.84,.36+q,zc-2.72-e*.16),W(bx+e*.84,.36-q*.5,zc-2.72+e*.16)):m.hands(W(bx+sd*.86,.34+q,zc-2.72),W(bx+sd*.46,.33-q*.5,zc-2.74))}}
    // polishing the bodywork by hand, moving along the car
    if(near){const rl=own?'wr':b.b>0?'jr':'sr',k=.5+.5*Math.sin(now*.00019+t.k),z=own?zc+.75+k*1.2:zc-.5+k*1.5,m=at(rl,bx-s*1.12,z,s>0?0:PI,.8);if(c.go)m.goal(wx(F,bx-s*1.9,z),wz(F,bx-s*1.9,z),F.h+(s>0?0:PI),2);m.set(pose('ready',{hy:.93,ln:.34}));
      if(there(m)&&!c.go){const a=now*.0052,u=Math.sin(a)*.16,v=Math.cos(a)*.07;m.hands(W(bx-s*.62,.80+v,z-.14+u),W(bx-s*.74,.62,z+.24))}}
    // the race engineer: at the cockpit with a tablet, now and then bent down to the driver
    if(own){const k=(now*.00005)%1,talk=k<.42,m=at('ext',bx-s*(talk?1.12:1.6),zc-.72,s>0?0:PI,1.2);if(talk&&there(m)){const v=Math.sin(now*.0031),u=Math.sin(now*.0019+1);m.set(pose('ready',{hy:.80,ln:.42,hp:-.05+.05*v,hw:(s>0?1:-1)*.35,fx:-.1,gx:.12}));m.hands(W(bx-s*.62,.86,zc-.42),W(bx-s*.72,1.06+.06*u,zc-.86+.08*v))}else{m.set(pose(k<.75?'hold':'radio'));m.tabN=k<.75}}
  }
  // jobs away from the wheels, for the men of the player's car
  for(const m of[...Object.values(C),...t.eng])m.tab=false;
  if(mine&&near){const s=mine.b,bx=s*3.55,out=s>0?0:PI,inn=s>0?PI:0,job=(r,x,z,yaw,ps,o,act)=>{if(used.has(r))return;const m=at(r,x,z,yaw,1.5);m.side=0;m.k=7;m.off=false;if(!there(m))m.set(pose('stand'));else{m.set(pose(ps,o));act&&act(m)}},w=(a,f=1)=>Math.sin(now*.001*f+a);
    job('g0',s*6.32,10.45,out,'desk',{ln:.3,hp:.35},m=>m.set({ax:.42+.06*w(0,2.1),ay:.99+.02*w(1,3),bx:.40+.07*w(2,1.7),bz:.16+.08*w(4,1.3),hw:.25*w(0,.35)}));
    job('n0',s*5.95,11.55,out-s*.5,'hold',{},m=>{m.tab=true;m.set({hw:-.2+.3*w(1,.4)})});
    job('g1',bx+s*1.36,zc_+1.95,inn,'kneel',{hp:.1},m=>m.hands(W(bx+s*1.0,.55+.02*w(0,4),zc_+1.70),W(bx+s*1.02,.36+.03*w(1,2.3),zc_+1.98)));
    job('n1',bx-s*.35,zc_+3.35,-HP,'ready',{hy:.93,ln:.34,hp:.05},m=>m.hands(W(bx-s*.62,.93+.012*w(0,5),zc_+2.62),W(bx-s*.12,.93+.012*w(2,4),zc_+2.62)));
    job('g2',s*4.75,11.72,HP,'desk',{ln:.28,hp:.3},m=>m.set({ax:.44+.05*w(3,2.4),bx:.42+.06*w(1,1.9),hw:.2*w(2,.3)}));
    job('n2',s*1.35,13.05,-HP+.25*s,'fold',{},m=>m.set({hw:.35*w(1,.3)}));
  }
  const HIDE=mine&&near?['f0','f1','n3','g3','f2']:[];for(const r of ROLES)C[r].off=!used.has(r)&&HIDE.includes(r);
  // the rest at their places
  ROLES.forEach((r,i)=>{if(used.has(r))return;const m=C[r],h=SHOME[i]||m.home;m.side=0;m.k=7;m.goal(wx(F,h[0],h[1]),wz(F,h[0],h[1]),F.h+h[2],1.5+(m.seed%1)*.3);const d=(m.tx-m.x)**2+(m.tz-m.z)**2;m.y+=(wy(F,h[0])+.072-m.y)*Math.min(1,dt*4);m.set(pose(d<.3?h[3]:'stand'))});
  for(const i in SENG){const m=t.eng[i],h=SENG[i];if(m)m.goal(wx(F,h[0],h[1]),wz(F,h[0],h[1]),F.h+h[2],1.6)}
  {const m=C.ext;if(mine&&m.tabN)m.tab=true;m.tabN=false}engLife(t,now,there,!!(mine&&near));
  for(const m of t.G.lm)m.color.setHex(green?0x18ff40:0x140404).multiplyScalar(green?1.6:1);
  if(t.gear)t.gear.g.visible=!!mine}
// the engineers: typing, looking from screen to screen, pointing at them, two of them talking a number over
function engLife(t,now,there,full){const E=t.eng,w=(a,f)=>Math.sin(now*.001*f+a),typ=(m,a)=>{const on=w(a,.23)>-.35?1:0;m.set(pose('desk',{ln:.24,hp:.05+.12*on}));m.set({ax:.44+.03*on*w(a,7),ay:1.0+.014*on*w(a+1,11),az:-.17+.05*on*w(a+2,2.1),bx:.44+.03*on*w(a+3,8),by:1.0+.014*on*w(a+4,12),bz:.17+.05*on*w(a+5,1.8),hw:.45*w(a+6,.31)})};
  [[0,0],[2,2.2]].forEach(([i,a])=>E[i]&&there(E[i])&&typ(E[i],a+t.k));
  const p=(now*.00009+t.k*.3)%1,A=E[1],B=E[5],D=E[3];
  if(A&&there(A)){if(p<.5){const h=w(0,2.2);A.set(pose('stand',{ln:.1,bx:.56,by:1.44+.05*h,bz:-.02+.10*w(1,1.1),ax:.30,ay:1.0,az:-.18,hw:p<.3?0:.7,hp:-.05}))}else typ(A,4+t.k)}
  if(B&&there(B)){B.tab=true;B.set(pose('hold',{hp:p<.5?-.02:.32,hw:p<.5?-.35:0,ln:.04}));if(p>.3&&p<.5)B.set({bx:.40,by:1.18+.06*w(2,3),bz:.10})}
  if(D&&there(D)){D.tab=true;D.set(pose('hold',{hw:.3*w(2,.4)}))}
  const R=E[4];if(R&&there(R))R.set(pose('radio',{hw:.5*w(1,.28),bx:.28,by:1.08+.05*w(0,2.6),bz:.05}))}
// the tablets in their hands
let TAB=null;
function drawTabs(){if(!TAB){const c=document.createElement('canvas');c.width=128;c.height=96;const g=c.getContext('2d');g.fillStyle='#05080e';g.fillRect(0,0,128,96);g.fillStyle='#e10600';g.fillRect(6,6,60,8);for(let i=0;i<4;i++){g.fillStyle=['#2f9bff','#19d3e6','#2fd05a','#ff8a1f'][i];g.fillRect(6,24+i*17,30+(i*37)%50,9);g.fillStyle='#fff';g.fillRect(100,24+i*17,18,9)}const x=new THREE.CanvasTexture(c);x.colorSpace=THREE.SRGBColorSpace;
    const bg=new THREE.BoxGeometry(.19,.012,.26),sg=new THREE.PlaneGeometry(.23,.165);sg.rotateX(-Math.PI/2);sg.rotateY(-Math.PI/2);sg.translate(0,.0075,0);TAB=[new THREE.InstancedMesh(bg,new THREE.MeshStandardMaterial({color:0x0b0c10,roughness:.4}),24),new THREE.InstancedMesh(sg,new THREE.MeshBasicMaterial({map:x}),24)];for(const m of TAB){m.frustumCulled=false;m.userData.shadowSet=true}}
  if(TAB[0].parent!==root)root.add(...TAB);let n=0;const o=drawTabs.o||(drawTabs.o=new THREE.Object3D());for(const t of teams)for(const m of[...Object.values(t.crew),...t.eng])if(m.tab&&m.vis&&n<24){const a=m.hand[0],b=m.hand[1],c=Math.cos(m.h),s=Math.sin(m.h);o.position.set((a[0]+b[0])/2+c*.10,(a[1]+b[1])/2+.05,(a[2]+b[2])/2+s*.10);o.rotation.set(0,-m.h,.62,'YXZ');o.updateMatrix();TAB[0].setMatrixAt(n,o.matrix);TAB[1].setMatrixAt(n++,o.matrix)}
  for(const m of TAB){m.count=n;m.visible=n>0;m.instanceMatrix.needsUpdate=true}}
// the four corners of the player's car. st: 0 waiting, 1 gun on, 2 wheel off, 3 carried to the back, 4 there, 5 brought back, 6 on, 7 gun on, 8 done
const WT=[0,1500,700,0,900,0,800,1300,0];
function cornerWork(t,b,c,mesh,at,W,there,now,dt){
  const R=gearOf(t);if(!mesh||!mesh.userData.nodes)return;wheelCopies(t,mesh);t.car=c;t.mesh=mesh;R.g.visible=true;R.jf.visible=R.jr.visible=false;for(const w of R.old)if(w)w.visible=false;for(const w of[R.oldWing,R.newWing])if(w)w.visible=false;
  const bx=b.b*3.55,zc=8.7,F=t.F0,ly=b.jack;let busy=false;
  // other tyres chosen while it stands here: once more round
  if(!b.comp)b.comp=c.onCar=c.comp;
  if(b.comp!==c.comp&&b.wh.every(w=>w.st===8||w.st===0)){b.comp=c.comp;b.wh.forEach((w,k)=>{w.st=0;w.t=now+900+k*140})}
  if(c.onCar&&c.onCar!==b.comp&&b.wh.every(w=>w.st>=4))c.onCar=b.comp;
  const racked=b.wh.every(w=>w.st>=4||w.st===3&&w.at||c.go&&w.st===0&&c.onCar===b.comp);
  setTyre(R.uNew,b.wh.some(w=>w.st>=4&&w.st<8)?b.comp:c.onCar||b.comp);
  CORN.forEach(([gr,nr],i)=>{const w=b.wh[i],[name]=WHEELS[i],hub=R.hub[i],hx=hub[0],hy=hub[1],sd=WHEELS[i][2],z=zc-hx,x0=bx+hub[2],o=R.fresh[i],rack=[bx+sd*1.25,13.0],go=c.go;
    const nxt=()=>{w.st++;w.t=now+WT[w.st]*(go?.45:1)};
    if(w.st<3)w.at=false;if(w.st===0&&now>=w.t&&(!go||c.onCar!==b.comp))nxt();
    if((w.st===8||w.st===0&&!(now>w.t-900))&&!go){for(const q of wheelNodes(mesh,name))q.visible=true;if(o){o.visible=false;o.userData.carry=null}R.guns[i].visible=false;R.guns[i].userData.held=true;return}R.guns[i].visible=true;
    const g=at(gr,x0+sd*1.12,z,sd>0?PI:0,w.st&&w.st<8?2.4:1.6),n=C_(t,nr);g.k=16;g.set(pose('kneel',{hp:-.12,ln:.36}));
    const on=w.st===1||w.st===7,G=R.guns[i];G.userData.held=true;if(there(g)){const sh=on?Math.sin(now*.16)*.004:0,gx=x0+sd*(on?.55:.82),y=hy-.09+ly+sh;g.hands(W(gx+sd*.10,y+.09,z-.02),W(gx,y-.02,z));G.userData.held=false;const p=W(gx,y,z);if(on&&w.snd!==w.st){w.snd=w.st;gunSound(p[0],p[2],Math.max(.4,(w.t-now)/1000-.3),i)}if(!on)w.snd=0;G.position.set(p[0],p[1],p[2]);G.rotation.set(0,-(F.h+(sd>0?PI:0)),0)}
    // the wheel man
    if(w.st===3||w.st===4){const m=at(nr,rack[0],rack[1],HP,go?4:1.9);m.k=16;m.set(pose('stand',{hy:.93}));if(w.st===3){if(there(m))w.at=true;if(racked)nxt()}}
    else{const m=at(nr,x0+sd*(w.st===2||w.st===6?.98:1.35),z+.62*(w.st===2||w.st===6||w.st===5?.55:1.25),sd>0?PI:0,w.st===5?(go?4:1.9):1.8);m.k=16;m.set(pose(w.st===2||w.st===6?'ready':w.st===5?'stand':w.st===8||w.st===0?(i%2?'hips':'fold'):'ready',w.st===2||w.st===6?{hy:.74,ln:.5,hp:-.25}:{}));if(w.st===5&&there(m))nxt()}
    if(w.st===1&&!there(g))w.t=now+WT[1];
    if((w.st===1||w.st===2||w.st===4||w.st===6||w.st===7)&&now>=w.t)nxt();
    if(w.st>0&&w.st<8)busy=true;
    const off=w.st>=2&&w.st<=6;for(const q of wheelNodes(mesh,name))q.visible=!off;
    if(o){o.visible=off;o.userData.carry=null;if(off){if(w.st===2||w.st===6){const k=w.st===2?1-(w.t-now)/(WT[2]*(go?.45:1)):(w.t-now)/(WT[6]*(go?.45:1)),e=ez(0,1,k),p=W(x0+sd*.62*e,hy+ly+.10*Math.sin(e*PI)+.12*e,z);o.position.set(p[0],p[1],p[2]);o.rotation.set(0,-c.h,0);const m=n;m.hands(W(x0+sd*(.62*e+.05),hy+ly+.15,z+.30),W(x0+sd*(.62*e+.1),hy+ly-.05,z+.34))}
      else if(w.st===4){const p=W(rack[0],.55,rack[1]+.5);o.position.set(p[0],p[1],p[2]);o.rotation.set(0,-F.h,0)}else o.userData.carry=n}}});
  if(b.wh.every(w=>w.st===8))b.fitted=c.comp;
  c.crewBusy=busy}
const C_=(t,r)=>t.crew[r];
export function clearPitCrew(scene){if(root)scene.remove(root);root=null;forTrack=null;teams=[]}
