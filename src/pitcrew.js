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
import{garageKit,buildGarage,buildStand,clearWall,gearMaterial,clearBays,STYLE}from'./garage.js';
import{wheelUniforms,ownTyre,setTyre}from'./wheels.js';

const KIT={red_bull:'redbull',racing_bulls:'vcarb',mercedes:'mercedes',ferrari:'ferrari',mclaren:'mclaren',aston_martin:'aston',alpine:'alpine',williams:'williams',haas:'haas',audi:'audi',cadillac:'cadillac'};
// gloves, boots, helmet, helmet stripe, cap, spare
const HELMET={red_bull:['#16224a','#e0202c'],racing_bulls:['#f2f3f6','#1f46c4'],mercedes:['#0c0e13','#00b8a0'],ferrari:['#b00a18','#f3f1ec'],mclaren:['#f0680c','#101216'],aston_martin:['#02514b','#b4d62a'],alpine:['#ee86b9','#0f6fbe'],williams:['#12284f','#e8ebf0'],haas:['#f0f0ee','#c01020'],audi:['#24262b','#c4190f'],cadillac:['#1a1c21','#dfe2e6']};
const palette=id=>{const K=KITS[KIT[id]],h=HELMET[id];return[K.gloves[0],K.boots[0],h[0],h[1],K.cap[0],K.c[0]]};
const WHEELS=[['wheel_FL',1.72,-1],['wheel_FR',1.72,1],['wheel_RL',-1.8,-1],['wheel_RR',-1.8,1]],RW=.36;   // car frame: x forward, z right
const HP=Math.PI/2,PI=Math.PI,ez=(a,b,t)=>{t=Math.max(0,Math.min(1,(t-a)/(b-a)));return t*t*(3-2*t)},mix=(a,b,k)=>a+(b-a)*k;

let gs=1;   // side of the pit lane: 1 right, -1 left
let S=null,loading=null,root=null,forTrack=null,teams=[],last=0,failed=0;
function frame(T,u,lat){const i0=Math.floor(u),f=u-i0,i=T.M(i0),a=T.pts[i],b=T.pts[T.M(i0+1)],n=T.nrm(i);
  const x=a[0]+(b[0]-a[0])*f+n[0]*lat,z=a[1]+(b[1]-a[1])*f+n[1]*lat,y=(T.__surfY&&T.__surfY(x,z,T.elev[i]))??T.elev[i];return{x,y,z,h:T.ang(i)}}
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
    teams.push({id:tm.id,k,F:Fc,F0:F,Fc,G,W,crew,eng:W?[...eng,...W.p]:eng,state:'home',since:0,car:null,until:0,gear:null})});
}

// the tools and wheels of one team's stop, made when it first needs them
function gearOf(t){if(t.gear)return t.gear;const m=gearMaterial(t.id),g=new THREE.Group(),add=(geo)=>{const o=new THREE.Mesh(geo,m);o.castShadow=o.receiveShadow=true;o.userData.shadowSet=true;g.add(o);return o};root.add(g);
  t.gear={g,guns:WHEELS.map(()=>add(S.kit.geo.gun)),jf:add(S.kit.geo.jack),jr:add(S.kit.geo.jack),hoses:WHEELS.map((w,i)=>{const h=tubeHose(i%2?0x1a4fc0:0xb01818);g.add(h);return h}),old:[],fresh:[],mesh:null,uOld:wheelUniforms(),uNew:wheelUniforms()};return t.gear}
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
const _a=[0,0,0],_b=[0,0,0];
function runStop(t,now,dt,camd){
  const c=t.car,P=c&&c.pit,ph=P?P.phase:'gone',C=t.crew,R=gearOf(t);wheelCopies(t,t.mesh);R.g.visible=true;
  // stopped: work where the car really is
  if((ph==='box'||ph==='park')&&t.stopFor!==P){t.stopFor=P;t.oldC=c.comp;t.F=t.Fc;t.done=false;t.wing=c.dmg&&c.dmg.fw>=.25;t.t0=0;for(const r of ROLES)C[r].stepped=false}
  if(ph==='in'){t.F=t.Fc;t.wing=c.dmg&&c.dmg.fw>=.25;t.done=false}
  if(ph==='box'&&P.t<.1)t.F={x:c.x,y:t.Fc.y,z:c.y,h:c.h,slope:t.Fc.slope};
  const F=t.F,rem=ph==='park'?P.C.len-P.d:99,D=ph==='box'?P.dur:2.3,st=ph==='box'?Math.min(P.t,D):ph==='pull'||ph==='out'||ph==='gone'?99:-1,q=Math.min(1.12,(t.wing?2.3:D)/2.3),out=st>=99;
  if(out&&!t.done){t.done=true;t.doneAt=now}
  if(t.oldC)setTyre(R.uOld,t.oldC);if(c&&!out)setTyre(R.uNew,c.nextComp||c.comp);   // old set away in its colour, new set in its own
  const go=(r,x,z,yaw,max)=>{const m=C[r];m.goal(wx(F,x,z),wz(F,x,z),F.h+yaw,max);m.y+=((wy(F,x))-m.y)*Math.min(1,dt*8);return m},W=(x,y,z)=>[wx(F,x,z),wy(F,x)+y,wz(F,x,z)],placed=(o,x,y,z,yaw=0,roll=0)=>{o.position.set(wx(F,x,z),wy(F,x)+y,wz(F,x,z));o.rotation.set(roll,-(F.h+yaw),0)};
  const there=m=>(m.tx-m.x)**2+(m.tz-m.z)**2<.12;
  // jacks: front first, rear a moment later; both drop just before the release
  const up=t.wing?1:1,fUp=out?0:ez(.10,.30,st)*(1-ez(D-.34,D-.22,st))*up,rUp=out?0:ez(.30,.48,st)*(1-ez(D-.40,D-.28,st));
  if(c&&ph==='box'){c.jackF=fUp*.075;c.jackR=rUp*.075}else if(c)c.jackF=c.jackR=0;
  const lift=(x)=>mix(rUp,fUp,Math.max(0,Math.min(1,(x+2.5)/5)))*.075;
  {const m=go('jf',out?4.6:4.32,out?2.5*gs:0,out?-2.4*gs:PI,out?5:4),J=R.jf,h=mix(.10,-.24,fUp);m.k=16;
    if(out){m.set(pose('stand'));placed(J,mix(2.62,4.0,ez(0,.35,(now-t.doneAt)/1000)),0,gs*mix(0,2.75,ez(0,.35,(now-t.doneAt)/1000)),PI+.5*gs);J.rotation.z=0}
    else{placed(J,2.62,0,0,PI);J.rotation.z=-h*.5;m.set(pose('ready',{hy:mix(.93,.80,fUp),ln:mix(.30,.62,fUp),hp:-.15}));if(there(m)){const y=mix(.99,.62,fUp);m.hands(W(3.88,y,.2),W(3.88,y,-.2))}}}
  {const m=C.jr,J=R.jr,inn=ph==='box'||rem<.5;go('jr',out?-4.7:inn?-4.35:-4.5,gs*(out?1.9:inn?0:2.0),out?-.6*gs:0,5);m.k=16;const x=m.x,z=m.z,l=m.local(...W(-2.62,0,0));
    if(out){m.set(pose('stand'));const k=ez(0,.4,(now-t.doneAt)/1000);placed(J,mix(-2.62,-3.2,k),0,gs*mix(0,1.9,k),.3*k*gs);J.rotation.z=0}
    else{const k=inn&&there(m)?1:0;t.jrK=(t.jrK||0)+((k?1:0)-(t.jrK||0))*Math.min(1,dt*14);const g=t.jrK,h=mix(.10,-.24,rUp);placed(J,mix(-3.0,-2.62,g),0,gs*mix(1.95,0,inn?ez(0,.8,g+.25):0),0);J.rotation.z=-h*.5;m.set(pose('ready',{hy:mix(.93,.80,rUp),ln:mix(.30,.62,rUp),hp:-.15}));
      if(there(m)&&inn){const y=mix(.99,.62,rUp);m.hands(W(-3.88,y,-.2),W(-3.88,y,.2))}}}
  // the four corners
  for(let i=0;i<4;i++){const[name,hx0,sd]=WHEELS[i],hub=R.hub[i],hx=hub[0],hy=hub[1],hz=hub[2],late=i>1?.14:.02,T1=(.36+late)*q,T2=(.72+late)*q,T3=(1.08+late)*q,T4=(1.42+late)*q,gun=C['g'+i],off=C['f'+i],on=C['n'+i],oldW=R.old[i],newW=R.fresh[i],face=sd>0?-HP:HP,ly=lift(hx);
    const shown=out?true:st<T1||st>=T3;for(const n of wheelNodes(t.mesh,name))n.visible=shown;
    // gun: on the nut as the car stops, away while the wheels change, back on, then a hand up: done
    {const back=out||st>T4+.12;go('g'+i,hx-(out?.0:0),sd*(out?2.55:1.92),face,out?3:4.4);gun.k=st>-1&&!out?22:12;
      const eng=out?0:st<T1?ez(-.6,-.05,ph==='park'?-rem*.5:st):st<T3?1-ez(T1-.02,T1+.10,st)+ez(T3-.14,T3-.02,st):1-ez(T4,T4+.14,st),shake=eng>.95&&st>0?Math.sin(now*.16)*.004:0,gz=mix(1.66,Math.abs(hz)+.16+.39,eng),gx=hx+(1-eng)*(st>T1&&st<T3?.02:.05),gy=hy-.09+ly*eng+(1-eng)*(back?.25:.02)+shake;
      if(out){gun.set(pose('stand',{hy:.95}));}else gun.set(pose('kneel',{hp:-.12,ln:.34+.10*eng}));
      const G=R.guns[i];if(there(gun)&&!out){const a=W(gx,gy-.02,sd*gz),b=W(gx+.02*sd,gy+.09,sd*(gz-.10));gun.hands(back?W(hx-.3*sd,1.55,sd*1.62):b,a);placed(G,gx,gy,sd*gz,face,0)}
      else gun.set({ax:.34,ay:1.0,az:-.06,bx:.26,by:.98,bz:.14});G.userData.held=!there(gun)||out}
    // old wheel off: he hugs it, pulls it out, turns away and puts it down
    {const a=ez(T1,T1+.16,st),b=ez(T1+.12,T1+.52,st),x=hx-.06*a-1.02*b,z=sd*(Math.abs(hz)+.36*a+.62*b),y=mix(hy+ly,mix(.52,RW,ez(T1+.4,T1+.62,st)),a);off.k=20;
      if(out||st>=T1+.7){go('f'+i,hx-1.62,sd*2.62,out?face:0,2);off.set(pose(out?'stand':'ready',out?{}:{ln:.38,hy:.84}));if(oldW){oldW.visible=true;placed(oldW,hx-1.10,RW,sd*2.62)}if(!out||now-t.doneAt<900)off.hands(W(hx-1.24,.72,sd*2.62-.17),W(hx-1.24,.72,sd*2.62+.17))}
      else{const w=st<T1?[hx,hy+ly,hz]:[x,y,z];go('f'+i,w[0]-.62,st<T1?sd*1.32:w[2]+sd*.10,sd*(st<T1?-.42:-.1),st<T1?4.4:3.6);if(st>T1)off.side=1;off.set(pose('ready',{hy:.76,ln:.52,hp:-.3}));if(st>-1||rem<4)if(there(off)||st>0)off.hands(W(w[0]-.27,w[1]+.13,w[2]-.17),W(w[0]-.27,w[1]+.13,w[2]+.17));
        if(oldW){oldW.visible=st>=T1;if(st>=T1)placed(oldW,x,y,z)}}}
    // new wheel on
    {const a=ez(T2-.30*q,T3-.10,st),b=ez(T3-.22,T3,st),wait=[hx+1.02,.66,sd*1.62];on.k=20;
      if(out||st>=T3+.12){go('n'+i,hx+1.05,sd*(out?2.5:1.95),out?face:sd*-2.2,3);on.set(pose(out?'stand':'ready',{hy:out?.95:.9}));if(newW)newW.visible=false}
      else if(st<0&&!there(on)){go('n'+i,wait[0]+.50,wait[2],PI,4.2);on.set(pose('stand'));on.set({ax:.36,ay:1.0,az:-.2,bx:.36,by:1.0,bz:.2});if(newW){newW.visible=true;newW.userData.carry=on}}
      else{const w=[mix(wait[0],hx,a),mix(wait[1],hy+ly,a),mix(wait[2],hz,mix(a*.45,1,b))];go('n'+i,w[0]+.52,w[2]+sd*.14*a,PI+sd*.25*a,4);on.side=1;on.set(pose('ready',{hy:mix(.90,.76,a),ln:mix(.25,.55,a),hp:-.25*a}));on.hands(W(w[0]+.25,w[1]+.1,w[2]+.17),W(w[0]+.25,w[1]+.1,w[2]-.17));
        if(newW){newW.userData.carry=null;newW.visible=st<T3;placed(newW,...w)}}}}
  // steady men: a hand on the car each side while it is in the air
  for(const[r,s]of[['sl',-1],['sr',1]]){const hold=!out&&st>.02&&st<D-.12,m=go(r,.02,s*(out?2.55:ph==='box'?1.34:1.95),s>0?-HP:HP,out?3:4);m.k=12;m.set(pose(hold?'ready':'stand',hold?{hy:.93,ln:.36}:{}));if(hold&&there(m))m.hands(W(-.16*s,.86+lift(0),s*.70),W(.22*s,.86+lift(0),s*.70));else if(!out)m.set(pose('ready',{hy:.92,ln:.16}))}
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
  // release man with the button, man with the extinguisher
  if(!t.wing||out||st>=D-1.1){go('rel',4.55,2.35*gs,PI+.42*gs,3.6).set(pose('hold',out?{}:{ax:.34,ay:1.22,az:-.06,bx:.33,by:1.2,bz:.07,hp:.0}));go('ext',t.wing?3.5:-3.4,(t.wing?-2.6:3.15)*gs,(t.wing?HP:-HP+.35)*gs,3).set(pose('hips'))}
  // the car has gone: they relax, each in his own way, and look after it
  if(out)for(const r of ROLES){const m=C[r],v=m.seed%1,f=(m.seed*7)%1;if(r[0]==='f'&&now-t.doneAt<900)continue;m.k=6;m.set(pose(v<.3?'hips':v<.5?'back':v<.68?'fold':'stand',{fx:f*.12-.06,gx:.06-f*.12,ln:.02+f*.06}));m.set({hw:Math.max(-.7,Math.min(.7,-Math.sign(Math.sin(m.th-F.h))*.55*f))});m.th+=(f-.5)*.6}
  // lamps
  const red=ph==='box'||ph==='park',grn=ph==='pull'||(out&&now-(t.doneAt||0)<1600);for(const m of t.G.lm)m.color.setHex(red?0xff1208:grn?0x18ff40:0x140404).multiplyScalar(red||grn?1.6:1);
}
// things that ride with a person, after everyone has moved
function carry(t){const R=t.gear;if(!R)return;const b=t.G.g;
  R.fresh.forEach(w=>{const m=w&&w.userData.carry;if(!m||!w.visible)return;const c=Math.cos(m.h),s=Math.sin(m.h);w.position.set(m.x+c*.46,m.y+.96+Math.abs(Math.cos(m.ph))*.03,m.z+s*.46);w.rotation.set(0,-(m.h-PI),0);m.hands([w.position.x-c*.2+s*.18,w.position.y-.05,w.position.z-s*.2-c*.18],[w.position.x-c*.2-s*.18,w.position.y-.05,w.position.z-s*.2+c*.18])});
  R.old.forEach(w=>{const m=w&&w.userData.carry;if(!m||!w.visible)return;const c=Math.cos(m.h),s=Math.sin(m.h);w.position.set(m.x+c*.46,m.y+.92,m.z+s*.46);w.rotation.set(0,-m.h,0);m.hands([w.position.x-c*.2+s*.18,w.position.y-.05,w.position.z-s*.2-c*.18],[w.position.x-c*.2-s*.18,w.position.y-.05,w.position.z-s*.2+c*.18])});
  R.guns.forEach((g,i)=>{const m=t.crew['g'+i];if(g.userData.held){g.position.set(m.hand[1][0],m.hand[1][1]-.02,m.hand[1][2]);g.rotation.set(0,-m.h,-.35)}
    const F=t.F0,x=WHEELS[i][1]*gs>0?1.76:-1.76,A=[wx(F,x,.05),wy(F,x)+2.60,wz(F,x,.05)],h=g.rotation.y,B=[g.position.x-Math.cos(h)*.02,g.position.y-.1,g.position.z+Math.sin(h)*.02];const d=Math.hypot(A[0]-B[0],A[2]-B[2]);R.hoses[i].visible=d<5;if(d<5)R.hoses[i].userData.set(B,A,.35)})}

function goHome(t,first){for(const r of ROLES){const m=t.crew[r],h=m.home;m.side=0;m.goal(wx(t.F0,h[0],h[1]),wz(t.F0,h[0],h[1]),t.F0.h+h[2],1.5+(m.seed%1)*.35);m.k=7}}
function atHome(t,dt,now){let all=true;for(const r of ROLES){const m=t.crew[r],d=(m.tx-m.x)**2+(m.tz-m.z)**2,near=d<.3;m.y+=(wy(t.F0,m.home[0])+.072-m.y)*Math.min(1,dt*4);m.set(pose(near?m.home[3]:'stand'));if(!near)all=false}return all}

// for the loading screen: the crew files, and everything that is switched on by distance
export const crewLoading=()=>loading;
export const crewNodes=()=>S?[root,S.root,...teams.flatMap(t=>[t.G.g,t.G.inside,t.W&&t.W.g])].filter(Boolean):[];
export function updatePitCrew(race,cars,meshes,camera,scene,now){
  const T=race.track;if(!T||!T.info||!T.info.pit||!race.pits){if(root)root.visible=false;return}
  if(!S){if(!loading&&failed<3)loading=Promise.all([loadCrew(TEAMS.map(t=>KIT[t.id]),TEAMS.map(t=>palette(t.id))),garageKit()]).then(([s,k])=>{s.kit=k;S=s}).catch(e=>{console.warn('pit crew',e);failed++;loading=null});return}
  if(forTrack!==T){if(root)scene.remove(root);build(T,scene);forTrack=T;last=now}
  root.visible=true;const cam=camera.position,dt=Math.min(.1,Math.max(0,(now-last)/1000));last=now;
  const q=T.info.pit,N=T.N,dx=cam.x-S.ox,dz=cam.z-S.oz;if(dx*dx+dz*dz>420*420){S.root.visible=false;for(const t of teams)t.G.g.visible=false;}else S.root.visible=true;
  let any=false;
  for(const t of teams){const d=Math.hypot(cam.x-t.F0.x,cam.z-t.F0.z);
    // the team's car: in its stop, or on its way in with the box in reach
    let ci=-1;for(let i=0;i<cars.length;i++){const c=cars[i],P=c.pit;if(c.team!==t.id||!P)continue;const u=c.idx+(c.t||0),uu=u<q.path[0][0]-N/2?u+N:u;if(P.phase==='box'||P.phase==='park'||P.phase==='pull'){ci=i;break}if(P.phase==='in'&&(P.boxU-uu)*T.step<150&&ci<0)ci=i}
    if(ci>=0){if(t.car&&t.car!==cars[ci]&&t.gear)resetCar(t);t.car=cars[ci];t.mesh=meshes[ci];t.until=now+2600}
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
  if(any){drawCrew(S,cam);drawBlobs(cam)}S.blob.visible=any;
}
// the car leaves with everything on it
function resetCar(t,keep){if(t.car)t.car.jackF=t.car.jackR=0;if(t.mesh){for(const[n]of WHEELS)for(const o of wheelNodes(t.mesh,n))o.visible=!(t.car&&t.car.lost&&t.car.lost[WHEELS.findIndex(w=>w[0]===n)])}if(t.gear){for(const w of t.gear.fresh)if(w){w.visible=false;w.userData.carry=null}for(const w of[t.gear.oldWing,t.gear.newWing])if(w)w.visible=false;if(!keep)for(const w of t.gear.old)if(w){w.visible=false;w.userData.carry=null}}}
export function clearPitCrew(scene){if(root)scene.remove(root);root=null;forTrack=null;teams=[]}
