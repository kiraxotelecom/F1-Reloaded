// Pit crew (circuits with a pit lane): figures from assets/drivers/crew.glb (tools/pose_pit_crew.py: the v2 driver posed
// and baked, one static mesh per pose: stand / gun / jack / carry / lolly), suits and helmets in team colours.
//  - waiting: three of each team stand at their garage door (off the working lane and the fast lane)
//  - a car of the team on its way in (pit phase 'in', near the box) or stopped ('box'): the stop crew is out around the
//    box: four wheel-gun men kneeling at the wheels, a front and a rear jack man, a release man, and per wheel a tyre-off
//    and a tyre-on carrier; during the stop each old wheel comes off (the car's wheel is hidden, the carrier walks away
//    with it), the new one goes on (carried in, then the car's wheel shows again); at the release the board goes up
//  - only drawn within ~220 m of the camera
import * as THREE from 'three';
import{loadGLB}from'./cars.js';
import{TEAMS}from'./data/teams.js';
import{boxOf,boxPose}from'./pit.js';

let src=null,loading=null,root=null,forTrack=null,teams=[];
const POSES=['stand','gun','jack','carry','lolly'];
// wheels in the car's frame (x forward, z right): FL FR RL RR
const WHEELS=[['wheel_FL',1.72,-1],['wheel_FR',1.72,1],['wheel_RL',-1.8,-1],['wheel_RR',-1.8,1]];
const T_OFF=0.3;   // seconds into the stop: old wheel off; the new one goes on just before the release (P.dur - 0.35)

// props (shared)
const G={};
function props(){if(G.tyre)return;
  const rub=new THREE.MeshStandardMaterial({color:0x111111,roughness:0.85}),rim=new THREE.MeshStandardMaterial({color:0x2a2c30,metalness:0.6,roughness:0.4}),
    steel=new THREE.MeshStandardMaterial({color:0x3a3d44,metalness:0.7,roughness:0.35}),blk=new THREE.MeshStandardMaterial({color:0x15161a,roughness:0.6});
  // tyre: axis along local x (held facing the carrier / fitted facing out)
  const t=new THREE.Group(),tg=new THREE.CylinderGeometry(0.36,0.36,0.34,28,1,true),side=new THREE.RingGeometry(0.21,0.36,28),hub=new THREE.CylinderGeometry(0.21,0.21,0.3,20);
  const tm=new THREE.Mesh(tg,rub);tm.rotation.z=Math.PI/2;t.add(tm);
  for(const sx of[-1,1]){const r=new THREE.Mesh(side,rub);r.rotation.y=sx*Math.PI/2;r.position.x=sx*0.17;t.add(r)}
  const hm=new THREE.Mesh(hub,rim);hm.rotation.z=Math.PI/2;t.add(hm);G.tyre=t;G.stripe={};
  // wheel gun: body + nozzle, along local x
  const gun=new THREE.Group(),gb=new THREE.Mesh(new THREE.CylinderGeometry(0.055,0.055,0.32,12),blk);gb.rotation.z=Math.PI/2;gun.add(gb);
  const gn=new THREE.Mesh(new THREE.CylinderGeometry(0.035,0.035,0.16,10),steel);gn.rotation.z=Math.PI/2;gn.position.x=0.22;gun.add(gn);
  const gh=new THREE.Mesh(new THREE.BoxGeometry(0.06,0.16,0.05),blk);gh.position.set(-0.05,-0.08,0);gun.add(gh);G.gun=gun;
  // jack: long handle down to a foot at the car
  const jk=new THREE.Group(),bar=new THREE.Mesh(new THREE.CylinderGeometry(0.03,0.03,1,10),steel);bar.name='bar';jk.add(bar);
  const ft=new THREE.Mesh(new THREE.BoxGeometry(0.35,0.12,0.5),blk);ft.name='foot';jk.add(ft);G.jack=jk;
  // release board on a pole
  const lp=new THREE.Group(),pole=new THREE.Mesh(new THREE.CylinderGeometry(0.018,0.018,1.1,8),steel);pole.position.y=0.55;lp.add(pole);
  const bd=new THREE.Mesh(new THREE.CylinderGeometry(0.22,0.22,0.025,24),new THREE.MeshStandardMaterial({color:0xf2f2f2,roughness:0.5}));
  bd.rotation.x=Math.PI/2;bd.position.y=1.15;lp.add(bd);G.lolly=lp}

function tyreFor(comp){const t=G.tyre.clone(true);
  const col={soft:0xff2d2d,mid:0xffd21f,hard:0xf4f4f4,inter:0x3ecf4a,wet:0x2f8cff}[comp]||0xffd21f;
  if(!G.stripe[col])G.stripe[col]=new THREE.MeshStandardMaterial({color:col,roughness:0.6});
  const ring=new THREE.Mesh(new THREE.RingGeometry(0.3,0.32,28),G.stripe[col]);ring.rotation.y=Math.PI/2;ring.position.x=0.172;t.add(ring);
  const r2=ring.clone();r2.rotation.y=-Math.PI/2;r2.position.x=-0.172;t.add(r2);return t}

// team kit: suit + helmet in team colour, dark gloves and boots
function kit(tm){const own=new Map();
  return m=>{if(own.has(m))return own.get(m);const n=m.clone();n.map=null;
    if(m.name==='Suit')n.color.set(tm.color);else if(m.name==='Helmet')n.color.set(tm.accent||tm.color);
    else if(m.name==='Gloves'||m.name==='Boots')n.color.set(0x18191c);
    n.needsUpdate=true;own.set(m,n);return n}}
function figure(pose,K){const f=src[pose].clone(true);f.traverse(o=>{if(o.isMesh){o.material=Array.isArray(o.material)?o.material.map(K):K(o.material);o.castShadow=true}});return f}
// a crew member: all poses pre-built, one shown
function member(K,extra){const g=new THREE.Group(),P={};for(const p of POSES){P[p]=figure(p,K);P[p].visible=false;g.add(P[p])}
  let cur=null;g.userData.pose=p=>{if(p===cur)return;if(cur)P[cur].visible=false;P[p].visible=true;cur=p};g.userData.pose('stand');
  if(extra)g.add(extra);return g}

function frame(T,u,lat){const i0=Math.floor(u),f=u-i0,i=T.M(i0),a=T.pts[i],b=T.pts[T.M(i0+1)],n=T.nrm(i);
  const x=a[0]+(b[0]-a[0])*f+n[0]*lat,z=a[1]+(b[1]-a[1])*f+n[1]*lat,y=(T.__surfY&&T.__surfY(x,z,T.elev[i]))??T.elev[i];return{x,y,z,h:T.ang(i)}}
// place o at car-frame (lx, lz) of box frame F, facing car-frame direction yaw (0 = car forward, +PI/2 = towards car right)
function put(o,F,lx,lz,yaw){const c=Math.cos(F.h),s=Math.sin(F.h);o.position.set(F.x+c*lx-s*lz,F.y,F.z+s*lx+c*lz);o.rotation.set(0,-(F.h+yaw),0)}

function build(T,scene){
  root=new THREE.Group();root.name='pit-crew';scene.add(root);props();teams=[];
  const I=T.info.pit;
  TEAMS.forEach(tm=>{const K=kit(tm),u=boxOf(T,{team:tm.id}),F=frame(T,u,I.box.lat),bp=boxPose(T,u),FB={x:bp.x,y:F.y,z:bp.y,h:bp.h},g=new THREE.Group();root.add(g);
    // waiting in front of the garage, facing the lane
    const idle=new THREE.Group();g.add(idle);
    for(const dx of[-2.2,0.1,2.4]){const m=member(K);m.userData.pose(dx>2?'carry':'stand');put(m,F,dx,4.3+Math.random()*0.4,-Math.PI/2+(Math.random()-0.5)*0.4);idle.add(m)}
    // the stop crew
    const stop=new THREE.Group();stop.visible=false;g.add(stop);
    const W=WHEELS.map(([node,wx,sd])=>{
      const gun=G.gun.clone(true),gm=member(K,gun);gm.userData.pose('gun');gun.position.set(0.52,0.47,0);gun.rotation.z=-0.35;
      put(gm,F,wx,sd*1.62,sd>0?-Math.PI/2:Math.PI/2);stop.add(gm);
      const offT=tyreFor('mid');offT.position.set(0.42,1.0,0);offT.rotation.y=Math.PI/2;offT.visible=false;const off=member(K,offT);stop.add(off);
      const onT=tyreFor('mid');onT.position.set(0.42,1.0,0);onT.rotation.y=Math.PI/2;const on=member(K,onT);on.userData.pose('carry');stop.add(on);
      return{node,wx,sd,gm,off,offT,on,onT}});
    const jf=member(K,G.jack.clone(true)),jr=member(K,G.jack.clone(true));jf.userData.pose('jack');jr.userData.pose('jack');stop.add(jf,jr);
    for(const j of[jf,jr]){const k=j.children.find(o=>o.getObjectByName&&o.getObjectByName('bar'));const bar=k.getObjectByName('bar'),ft=k.getObjectByName('foot');
      // handle from the hands (0.54, 0.74) down to the foot under the car's nose / tail (1.3 m ahead, on the floor)
      const a=new THREE.Vector3(0.54,0.74,0),b=new THREE.Vector3(1.25,0.12,0),d=b.clone().sub(a);bar.scale.y=d.length();bar.position.copy(a).add(b).multiplyScalar(0.5);
      bar.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),d.normalize());ft.position.copy(b)}
    put(jf,F,4.05,0,Math.PI);put(jr,F,-4.15,0,0);
    const lb=G.lolly.clone(true),rel=member(K,lb);put(rel,F,3.6,-1.9,Math.PI*0.85);stop.add(rel);
    // garage light panel over the box: red while the car is being worked on, green at the release
    const lights=new THREE.Group(),lm=[];const pb=new THREE.Mesh(new THREE.BoxGeometry(0.12,0.34,1.0),new THREE.MeshStandardMaterial({color:0x111214,roughness:0.6}));lights.add(pb);
    for(const z of[-0.3,0,0.3]){const m=new THREE.MeshStandardMaterial({color:0x220000,emissive:0x000000,roughness:0.4});const b=new THREE.Mesh(new THREE.SphereGeometry(0.1,14,10),m);b.position.set(0.07,0,z);lights.add(b);lm.push(m)}
    put(lights,FB,0,4.2,-Math.PI/2);lights.position.y+=2.4;   // on the garage front, facing the carg.add(lights);
    teams.push({id:tm.id,F:FB,F0:FB,lm,g,idle,stop,W,jf,jr,rel,lb,car:null,until:0})});
}

function wheelNodes(m,name){const u=m&&m.userData;if(!u)return[];return[u.nodes&&u.nodes[name],u.hiNodes&&u.hiNodes[name]].filter(Boolean)}
const lerp=(a,b,k)=>a+(b-a)*Math.max(0,Math.min(1,k));

export function updatePitCrew(race,cars,meshes,camera,scene,now){
  const T=race.track;if(!T||!T.info||!T.info.pit||!race.pits){if(root)root.visible=false;return}
  if(!src){if(!loading)loading=loadGLB('assets/drivers/crew.glb').then(g=>{src={};for(const p of POSES)src[p]=g.getObjectByName('crew_'+p)}).catch(()=>{loading=null});return}
  if(forTrack!==T){if(root){scene.remove(root)}build(T,scene);forTrack=T}
  root.visible=true;const cam=camera.position;
  for(const t of teams){
    const d=Math.hypot(cam.x-t.F.x,cam.z-t.F.z);t.g.visible=d<220;if(!t.g.visible)continue;
    // the team's car being served (in its stop, or on its way in within ~60 m of the box)
    let ci=-1;for(let i=0;i<cars.length;i++){const c=cars[i];if(c.team!==t.id||!c.pit)continue;
      if(c.pit.phase==='box'||c.pit.phase==='park'||c.pit.phase==='pull'||(c.pit.phase==='in'&&Math.abs(c.pit.boxU-((c.idx+(c.t||0))-(c.idx<T.info.pit.path[0][0]-T.N/2?-T.N:0)))*T.step<70)||c.pit.phase==='out'){ci=i;break}}
    if(ci>=0){t.car=cars[ci];t.mesh=meshes[ci];t.until=now+2500}
    const c=t.car,active=c&&now<t.until;
    t.idle.visible=!active;t.stop.visible=!!active;
    if(!active){t.F=t.F0;for(const m of t.lm){m.color.setHex(0x1a1a1a);m.emissive.setHex(0);m.emissiveIntensity=0}if(t.car){for(const w of t.W)for(const n of wheelNodes(t.mesh,w.node))n.visible=true;t.car=null}continue}
    const P=c.pit,T_ON=Math.max(0.9,((P&&P.dur)||2.3)-0.35),ph0=P?P.phase:'gone',ph=ph0==='park'?'in':ph0==='pull'?'out':ph0,st=ph==='box'?P.t:ph==='in'?-1:99,comp=c.nextComp||c.comp;
    {const red=ph==='box',grn=ph==='out'&&ph0==='pull'||ph==='out'&&P&&P.phase==='out'&&now<t.until;for(const m of t.lm){m.color.setHex(red?0x550000:grn?0x003300:0x1a1a1a);m.emissive.setHex(red?0xff1a1a:grn?0x22ff44:0x000000);m.emissiveIntensity=red||grn?2.2:0}}
    // stopped: the crew works where the car actually is (it can stop a little off the marks)
    if(ph0==='box'&&t.stopFor!==P){t.stopFor=P;const y=t.F0.y;t.F={x:c.x,y,z:c.y,h:c.h}}
    if(ph==='in'){t.stopFor=null;t.F=t.F0}
    for(const w of t.W){
      // gun man: kneels at the wheel, stands and steps back at the release
      w.gm.userData.pose(st>=99?'stand':'gun');w.gm.children[w.gm.children.length-1].visible=st<99;
      put(w.gm,t.F,w.wx,w.sd*(st>=99?2.1:1.62),w.sd>0?-Math.PI/2:Math.PI/2);
      // tyre-off carrier: beside the gun man; takes the old wheel and walks away with it
      const offGo=st>=T_OFF,k1=(st-T_OFF)/0.6;
      w.off.userData.pose(offGo&&st<99?'carry':'stand');w.offT.visible=offGo&&st<99;
      put(w.off,t.F,w.wx-0.75,w.sd*lerp(1.95,3.4,offGo?k1:0),w.sd>0?-Math.PI/2:Math.PI/2);
      // tyre-on carrier: waits with the new wheel, brings it in, then steps back
      const k2=(st+0.25)/(T_ON+0.25),fitted=st>=T_ON;
      w.on.userData.pose(fitted?'stand':'carry');w.onT.visible=!fitted;
      if(w.onT.userData.comp!==comp){w.onT.userData.comp=comp;const nt=tyreFor(comp);w.onT.children.slice(4).forEach((o,j)=>{if(nt.children[4+j])o.material=nt.children[4+j].material})}
      const lz=fitted?2.6:lerp(2.5,1.45,st<0?0:k2);put(w.on,t.F,w.wx+0.72,w.sd*lz,w.sd>0?-Math.PI/2:Math.PI/2);
      // the car's own wheel is off between the two
      const off=st>=T_OFF&&st<T_ON;for(const n of wheelNodes(t.mesh,w.node))n.visible=!off}
    // release: board up, jacks away
    t.rel.userData.pose(ph==='out'?'lolly':'stand');if(ph==='out'){t.lb.position.set(0.34,1.25,0.26);t.lb.rotation.set(0,0,0)}else{t.lb.position.set(0.08,0.95,0.24);t.lb.rotation.set(0,0,-1.25)}
    t.jf.userData.pose(ph==='out'?'stand':'jack');
    put(t.jf,t.F,ph==='out'?5.2:4.05,ph==='out'?-1.2:0,Math.PI);put(t.jr,t.F,ph==='in'?-4.4:-4.15,ph==='in'?-1.7:0,ph==='in'?0.5:0);   // rear jack: in behind the car once it has stopped
    t.jr.userData.pose(ph==='box'?'jack':'stand');put(t.rel,t.F,3.6,-1.9,Math.PI*0.85);
  }
}
export function clearPitCrew(scene){if(root)scene.remove(root);root=null;forTrack=null;teams=[]}
