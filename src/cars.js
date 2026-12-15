// Car meshes: GLB loading + livery tint, and a box-built fallback car. Nose points +x.
import * as THREE from 'three';
import{GLTFLoader}from'../lib/addons/loaders/GLTFLoader.js';

export const CAR_LEN=5.4; // metres

export function loadCarModel(url){
  return new Promise((res,rej)=>new GLTFLoader().load(url,g=>{
    const base=g.scene,box=new THREE.Box3().setFromObject(base),c=box.getCenter(new THREE.Vector3());
    const S=CAR_LEN/(box.max.z-box.min.z);
    base.position.set(-c.x*S,-box.min.y*S,-c.z*S);base.scale.setScalar(S);
    res(base)},undefined,rej));
}

export function makeCar(base,tint){
  const w=new THREE.Group(),inner=new THREE.Group(),m=base.clone(true);
  if(tint!=null)m.traverse(o=>{if(o.isMesh&&/paint|color/.test(o.material.name)){o.material=o.material.clone();o.material.color.set(tint)}});
  inner.add(m);inner.rotation.y=Math.PI/2;w.add(inner);return w;
}

export function fallbackCar(color){
  const g=new THREE.Group(),L=c=>new THREE.MeshLambertMaterial({color:c});
  const body=L(color),dark=L(0x15181e),wheel=L(0x0b0b0b),white=L(0xf4f4f4);
  const add=(geo,m,x,y,z)=>{const o=new THREE.Mesh(geo,m);o.position.set(x,y,z);g.add(o);return o};
  // built in decimetres, scaled to metres below
  add(new THREE.BoxGeometry(26,5,9),body,-2,6,0);
  add(new THREE.BoxGeometry(18,3.4,5),body,16,4.6,0).rotation.z=-0.08;
  add(new THREE.BoxGeometry(12,5,8),body,-10,8,0);
  add(new THREE.BoxGeometry(14,4,6),dark,0,5,11).scale.set(1,1,0.5);add(new THREE.BoxGeometry(14,4,4),body,-1,5.5,8.5);add(new THREE.BoxGeometry(14,4,4),body,-1,5.5,-8.5);
  add(new THREE.BoxGeometry(5,1,26),white,27,1.8,0);
  add(new THREE.BoxGeometry(2,1,26),body,-19,12,0);add(new THREE.BoxGeometry(4,9,2),dark,-18,8,0);
  add(new THREE.BoxGeometry(5,1.6,24),dark,-19,3,0);
  const cyl=new THREE.CylinderGeometry(5.8,5.8,6.5,20);
  for(const[x,z]of[[15,-10.5],[15,10.5],[-14,-11],[-14,11]]){const o=add(cyl,wheel,x,5.8,z);o.rotation.x=Math.PI/2;o.add(new THREE.Mesh(new THREE.CylinderGeometry(3,3,6.6,12),body))}
  add(new THREE.SphereGeometry(3.1,12,10),L(0xf2e91a),-2,10,0);
  add(new THREE.TorusGeometry(4.2,0.5,6,14,Math.PI),dark,0,10.5,0).rotation.set(0,Math.PI/2,0);
  g.scale.setScalar(0.1);
  const w=new THREE.Group();w.add(g);return w;
}

// driver for a GLB car (car-local: nose +x, y up): helmet, arms and gloves on the wheel grips
const driverParts=(()=>{let g=null;return()=>g||(g={
  helmet:new THREE.SphereGeometry(0.145,16,12),visor:new THREE.SphereGeometry(0.147,16,6,-0.9,1.8,1.25,0.5),
  arm:new THREE.CylinderGeometry(0.034,0.03,1,8),glove:new THREE.SphereGeometry(0.045,10,8)})})();
export function addDriver(car,helmetColor,suitColor=0xf4f4f4){
  const P=driverParts(),d=new THREE.Group(),L=c=>new THREE.MeshLambertMaterial({color:c});
  const helmet=new THREE.Mesh(P.helmet,new THREE.MeshStandardMaterial({color:helmetColor,roughness:0.35,metalness:0.1}));
  helmet.position.set(-0.13,0.93,0);d.add(helmet);
  const visor=new THREE.Mesh(P.visor,new THREE.MeshStandardMaterial({color:0x111418,roughness:0.1,metalness:0.6}));
  visor.rotation.y=-Math.PI/2;visor.position.copy(helmet.position);d.add(visor);
  const suit=L(suitColor),glove=L(0xffffff),v=new THREE.Vector3(),up=new THREE.Vector3(0,1,0);
  for(const s of[-1,1]){
    const sh=new THREE.Vector3(-0.3,0.66,0.2*s),gp=new THREE.Vector3(0.43,0.63,0.125*s);
    const arm=new THREE.Mesh(P.arm,suit);v.subVectors(gp,sh);arm.scale.y=v.length();
    arm.position.copy(sh).addScaledVector(v,0.5);arm.quaternion.setFromUnitVectors(up,v.normalize());d.add(arm);
    const g=new THREE.Mesh(P.glove,glove);g.scale.set(1.2,1,1.4);g.position.copy(gp);d.add(g)}
  car.add(d);return car;
}
