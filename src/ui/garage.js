// Menu garage (tools/blender_garage.py): the room with Cycles-baked lighting, shown unlit, and its 360 panorama as the
// environment, so cars and drivers reflect the garage's light panels. Returns {group, env, dispose}.
import * as THREE from 'three';
import{GLTFLoader}from'../../lib/addons/loaders/GLTFLoader.js';

export async function loadGarage(renderer){
  const own=[];
  const [g,pano]=await Promise.all([new GLTFLoader().loadAsync('assets/garage/garage.glb'),new THREE.TextureLoader().loadAsync('assets/garage/garage_env.jpg')]);
  const group=g.scene;
  group.traverse(o=>{if(!o.isMesh)return;const map=o.material.map;
    if(map){map.colorSpace=THREE.SRGBColorSpace;map.anisotropy=renderer.capabilities.getMaxAnisotropy()}
    o.material=new THREE.MeshBasicMaterial({map,color:0xffffff});own.push(o.geometry,o.material);map&&own.push(map)});
  pano.mapping=THREE.EquirectangularReflectionMapping;pano.colorSpace=THREE.SRGBColorSpace;
  const pm=new THREE.PMREMGenerator(renderer),env=pm.fromEquirectangular(pano).texture;pm.dispose();pano.dispose();
  return{group,env,dispose(){own.forEach(o=>o.dispose());env.dispose()}};
}
