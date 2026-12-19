// Menu garage (tools/blender_garage.py): the room with Cycles-baked lighting, shown unlit, and its 360 panorama as the
// environment, so cars and drivers reflect the garage's light panels. Returns {group, env, dispose}.
// dim (0..1) darkens the baked room, envDim its reflections (keep envDim high so cars stay glossy and bright): the bake is a white studio, the menus want a dark, moody garage.
import * as THREE from 'three';
import{GLTFLoader}from'../../lib/addons/loaders/GLTFLoader.js';

export async function loadGarage(renderer,{dim=1,envDim=1,wall=[1,1,1],floor=[1,1,1]}={}){
  const own=[];
  const [g,pano]=await Promise.all([new GLTFLoader().loadAsync('assets/garage/garage.glb'),new THREE.TextureLoader().loadAsync('assets/garage/garage_env.jpg')]);
  const group=g.scene;
  group.traverse(o=>{if(!o.isMesh)return;const map=o.material.map;
    if(map){map.colorSpace=THREE.SRGBColorSpace;map.anisotropy=renderer.capabilities.getMaxAnisotropy()}
    o.material=new THREE.MeshBasicMaterial({map,color:new THREE.Color(dim,dim,dim*1.04)});own.push(o.geometry,o.material);map&&own.push(map);
    // grade walls and floor separately (one baked mesh): tint by world height, walls above ~0.2 m, floor below
    o.material.onBeforeCompile=sh=>{sh.uniforms.uWall={value:new THREE.Vector3(...wall)};sh.uniforms.uFloor={value:new THREE.Vector3(...floor)};
      sh.vertexShader=sh.vertexShader.replace('#include <common>','#include <common>\nvarying float vWY;').replace('#include <begin_vertex>','#include <begin_vertex>\nvWY=(modelMatrix*vec4(transformed,1.0)).y;');
      sh.fragmentShader=sh.fragmentShader.replace('#include <common>','#include <common>\nvarying float vWY;uniform vec3 uWall,uFloor;')
        .replace('#include <tonemapping_fragment>','gl_FragColor.rgb*=mix(uFloor,uWall,smoothstep(0.03,0.25,vWY));\n#include <tonemapping_fragment>')}});
  let src=pano;
  if(envDim<1){const c=document.createElement('canvas'),im=pano.image;c.width=im.width;c.height=im.height;const g=c.getContext('2d');
    g.drawImage(im,0,0);g.globalCompositeOperation='multiply';const k=Math.round(255*Math.sqrt(envDim));g.fillStyle=`rgb(${k},${k},${k})`;g.fillRect(0,0,c.width,c.height);
    src=new THREE.CanvasTexture(c);pano.dispose()}
  src.mapping=THREE.EquirectangularReflectionMapping;src.colorSpace=THREE.SRGBColorSpace;
  const pm=new THREE.PMREMGenerator(renderer),env=pm.fromEquirectangular(src).texture;pm.dispose();src.dispose();
  return{group,env,dispose(){own.forEach(o=>o.dispose());env.dispose()}};
}
