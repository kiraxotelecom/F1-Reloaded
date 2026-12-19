// Track realism pass (PLAN Phase 4e), switched on per circuit with info.realism (data/tracks.js).
// Model circuits keep their own textures (lines, grid boxes, logos) and get real surface detail on top:
//  - road meshes (T.model.road): CC0 race asphalt (Poly Haven "asphalt_track") mapped in world space, so it stays sharp
//    and never stretches; colour detail multiplies the model's own colour, plus normal and roughness maps, a slow
//    large-scale variation, and a darker rubbered racing line from the game's line data (per-vertex weight).
//  - kerbs (REAL[id].kerb): the model's blurry red/white texture is thresholded into crisp paint, with grain and wear.
//  - gravel traps (REAL[id].gravel): CC0 sandy gravel (Poly Haven "sandy_gravel") in world space over the sand colour.
//  - other model surfaces: fine grass detail (Poly Haven "leafy_grass") blended in only where the texture is green.
// Textures: assets/tex/*.jpg (1024 px). Everything is shared per circuit and disposed with the track.
import * as THREE from 'three';
import{plantTrees}from'./trees.js';

const TEX='assets/tex/';
// per-circuit material names in the model (found with tools in scratch: texture contact sheet + cross-section raycasts)
const REAL={monza:{kerb:['logoansa_85'],gravel:['logoansa_82'],trees:['logoansa_10','logoansa_20','logoansa_21','logoansa_22','logoansa_23','logoansa_25']}};
const WP_V=['#include <common>','#include <common>\nvarying vec3 vWP;'],WP_W=['#include <worldpos_vertex>','#include <worldpos_vertex>\nvWP=(modelMatrix*vec4(transformed,1.0)).xyz;'];
function patchKerb(mt,U){
  mt.onBeforeCompile=sh=>{Object.assign(sh.uniforms,U);
    sh.vertexShader=sh.vertexShader.replace(...WP_V).replace(...WP_W);
    sh.fragmentShader=sh.fragmentShader.replace('#include <common>','#include <common>\nuniform sampler2D aCol,aNrm;uniform float aAvg,aWet;varying vec3 vWP;')
      .replace('#include <map_fragment>',`#include <map_fragment>
  float red=diffuseColor.r-max(diffuseColor.g,diffuseColor.b),w=fwidth(red)*0.75+0.004;
  float paint=smoothstep(0.09-w,0.09+w,red);                                                      // sharp edge between the blurry stripes
  vec3 det=texture2D(aCol,vWP.xz/1.6).rgb/aAvg,grime=texture2D(aCol,vWP.xz/23.0+0.6).rgb/aAvg;
  diffuseColor.rgb=mix(vec3(0.74,0.74,0.72),vec3(0.52,0.025,0.022),paint)*mix(vec3(1.0),det,0.22)*mix(1.0,grime.g,0.35);
  diffuseColor.rgb*=1.0-0.3*aWet;`)
      .replace('#include <roughnessmap_fragment>','#include <roughnessmap_fragment>\n  roughnessFactor=mix(0.5,0.12,aWet);')
      .replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
  {vec3 tn=texture2D(aNrm,vWP.xz/1.6).xyz*2.0-1.0;vec3 wn=normalize(vec3(tn.x,tn.z,-tn.y));normal=normalize(mix(normal,normalize((viewMatrix*vec4(wn,0.0)).xyz),0.35));}`)};
  mt.customProgramCacheKey=()=>'kerb-real';mt.needsUpdate=true;
}
function patchGravel(mt,U){
  mt.onBeforeCompile=sh=>{Object.assign(sh.uniforms,U);
    sh.vertexShader=sh.vertexShader.replace(...WP_V).replace(...WP_W);
    sh.fragmentShader=sh.fragmentShader.replace('#include <common>','#include <common>\nuniform sampler2D sCol,sNrm;uniform float sAvg,aWet;varying vec3 vWP;')
      .replace('#include <map_fragment>',`#include <map_fragment>
  vec3 gv=texture2D(sCol,vWP.xz/1.4).rgb/sAvg,far=texture2D(sCol,vWP.xz/19.0+0.3).rgb/sAvg;
  diffuseColor.rgb*=gv*mix(1.0,far.g,0.3)*0.95;diffuseColor.rgb*=1.0-0.35*aWet;`)
      .replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
  {vec3 tn=texture2D(sNrm,vWP.xz/1.4).xyz*2.0-1.0;vec3 wn=normalize(vec3(tn.x,tn.z,-tn.y));normal=normalize(mix(normal,normalize((viewMatrix*vec4(wn,0.0)).xyz),0.9));}`)};
  mt.customProgramCacheKey=()=>'gravel-real';mt.needsUpdate=true;
}

// per-vertex racing-line weight (1 on the line, fading over ~1.3 m) for the road meshes
function rubberAttr(T,mesh){
  const pos=mesh.geometry.attributes.position,n=pos.count,rub=new Float32Array(n),v=new THREE.Vector3();mesh.updateMatrixWorld(true);
  // nearest centreline index via a 20 m bucket grid, then the exact lateral offset from T.project
  if(!T.__grid){const g=new Map();T.pts.forEach((p,i)=>{const k=(Math.floor(p[0]/20))+','+(Math.floor(p[1]/20));(g.get(k)||g.set(k,[]).get(k)).push(i)});T.__grid=g}
  const near=(x,z)=>{let best=-1,bd=1e18;const gx=Math.floor(x/20),gz=Math.floor(z/20);
    for(let a=-1;a<=1;a++)for(let b=-1;b<=1;b++){const L=T.__grid.get((gx+a)+','+(gz+b));if(L)for(const i of L){const p=T.pts[i],d=(p[0]-x)**2+(p[1]-z)**2;if(d<bd){bd=d;best=i}}}return best};
  const off=T.line&&T.line.off;
  for(let k=0;k<n;k++){v.fromBufferAttribute(pos,k).applyMatrix4(mesh.matrixWorld);const i=near(v.x,v.z);if(i<0||!off)continue;
    const pr=T.project(v.x,v.z,i),d=pr.s-off[pr.i];rub[k]=Math.exp(-(d*d)/(2*1.3*1.3))}
  mesh.geometry.setAttribute('rub',new THREE.BufferAttribute(rub,1));
}

// shader patch: world-space planar UVs (x/z), detail colour, normal (horizontal surfaces: tangent = +x, bitangent = +z)
function patchRoad(mt,U){
  mt.onBeforeCompile=sh=>{Object.assign(sh.uniforms,U);
    sh.vertexShader=sh.vertexShader.replace('#include <common>','#include <common>\nattribute float rub;varying float vRub;varying vec3 vWP;')
      .replace('#include <worldpos_vertex>','#include <worldpos_vertex>\nvWP=(modelMatrix*vec4(transformed,1.0)).xyz;vRub=rub;');
    sh.fragmentShader=sh.fragmentShader.replace('#include <common>',`#include <common>
uniform sampler2D aCol,aNrm,aRgh;uniform float aAvg,aWet,aDry;varying float vRub;varying vec3 vWP;`)
      .replace('#include <map_fragment>',`#include <map_fragment>
  vec2 auv=vWP.xz/1.6;vec3 det=texture2D(aCol,auv).rgb/aAvg;                     // 1.6 m tiles: fine race-asphalt grain
  float big=0.85+0.3*texture2D(aCol,vWP.xz/57.0+0.37).r/aAvg*0.5;                 // slow patching / weathering
  diffuseColor.rgb*=mix(vec3(1.0),det,0.5)*big*0.82*(1.0-0.32*vRub);                  // rubbered racing line is darker
  float wet=aWet*(1.0-aDry*vRub);diffuseColor.rgb*=1.0-0.45*wet;                    // weather: wet asphalt is darker; the line dries first`)
      .replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
  roughnessFactor=clamp(texture2D(aRgh,auv).g*1.05-0.12*vRub,0.35,1.0);
  roughnessFactor=mix(roughnessFactor,0.08,wet*0.9);                              // wet = glossy, reflects the sky`)
      .replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
  {vec3 tn=texture2D(aNrm,auv).xyz*2.0-1.0;tn.xy*=0.9;vec3 wn=normalize(vec3(tn.x,tn.z,-tn.y));   // tangent space -> world (flat ground)
   normal=normalize(mix(normal,normalize((viewMatrix*vec4(wn,0.0)).xyz),0.85));}`)};
  mt.customProgramCacheKey=()=>'road-real';mt.needsUpdate=true;
}
function patchGrass(mt,U){
  mt.onBeforeCompile=sh=>{Object.assign(sh.uniforms,U);
    sh.vertexShader=sh.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 vWP;').replace('#include <worldpos_vertex>','#include <worldpos_vertex>\nvWP=(modelMatrix*vec4(transformed,1.0)).xyz;');
    sh.fragmentShader=sh.fragmentShader.replace('#include <common>','#include <common>\nuniform sampler2D gCol,gNrm;uniform float gAvg;varying vec3 vWP;')
      .replace('#include <map_fragment>',`#include <map_fragment>
  float green=smoothstep(0.015,0.07,diffuseColor.g-max(diffuseColor.r,diffuseColor.b)*0.92);    // only the green parts of the texture
  vec2 guv=vWP.xz/2.5;float gl=dot(texture2D(gCol,guv).rgb,vec3(0.3,0.59,0.11))/gAvg;
  float far=dot(texture2D(gCol,vWP.xz/31.0).rgb,vec3(0.3,0.59,0.11))/gAvg;                       // mowing / patch variation
  diffuseColor.rgb*=mix(vec3(1.0),vec3(mix(gl,1.0,0.25)*(0.8+0.2*far)),green*0.9);`)
      .replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
  {vec3 tn=texture2D(gNrm,vWP.xz/2.5).xyz*2.0-1.0;vec3 wn=normalize(vec3(tn.x,tn.z,-tn.y));
   normal=normalize(mix(normal,normalize((viewMatrix*vec4(wn,0.0)).xyz),0.6*green));}`)};
  mt.customProgramCacheKey=()=>'grass-real';mt.needsUpdate=true;
}

const avgOf=t=>new Promise(r=>{const go=()=>{const c=document.createElement('canvas');c.width=c.height=16;const g=c.getContext('2d');g.drawImage(t.image,0,0,16,16);
  const d=g.getImageData(0,0,16,16).data;let s=0;for(let i=0;i<d.length;i+=4)s+=(d[i]*0.3+d[i+1]*0.59+d[i+2]*0.11)/255;r(Math.pow(s/256,2.2))};   // linear-space mean
  t.image?go():t.source&&t.source.data?go():(t.onUpdate=go)});

export async function applyRealism(T,root,maxAniso=8){
  if(!T.info.realism||!T.model)return null;
  const L=new THREE.TextureLoader(),anis=Math.min(8,maxAniso),own=[];
  const ld=(f,s)=>new Promise((res,rej)=>{const t=L.load(TEX+f,()=>res(t),undefined,rej);t.wrapS=t.wrapT=THREE.RepeatWrapping;t.anisotropy=anis;if(s)t.colorSpace=THREE.SRGBColorSpace;own.push(t)});
  const[aCol,aNrm,aRgh,gCol,gNrm,sCol,sNrm]=await Promise.all([ld('asphalt_col.jpg',1),ld('asphalt_nrm.jpg'),ld('asphalt_rgh.jpg'),ld('grass_col.jpg',1),ld('grass_nrm.jpg'),ld('gravel_col.jpg',1),ld('gravel_nrm.jpg')]);
  const UA={aCol:{value:aCol},aNrm:{value:aNrm},aRgh:{value:aRgh},aAvg:{value:await avgOf(aCol)},aWet:{value:0},aDry:{value:0}};
  const UG={gCol:{value:gCol},gNrm:{value:gNrm},gAvg:{value:await avgOf(gCol)}};
  const UK={aCol:UA.aCol,aNrm:UA.aNrm,aAvg:UA.aAvg,aWet:UA.aWet},US={sCol:{value:sCol},sNrm:{value:sNrm},sAvg:{value:await avgOf(sCol)},aWet:UA.aWet};
  const cf=REAL[T.id]||{},kerbN=new Set(cf.kerb||[]),gravN=new Set(cf.gravel||[]);
  const road=new Set(T.model.road||[]),roadMats=new Map(),grassMats=new Map();
  root.traverse(o=>{if(!o.isMesh||!o.material||Array.isArray(o.material))return;
    const isRoad=road.has(o.name)||(o.parent&&road.has(o.parent.name));o.receiveShadow=true;
    o.castShadow=!isRoad&&!kerbN.has(o.material.name)&&!gravN.has(o.material.name);   // barriers, stands, gantries, buildings throw sun shadows
    if(kerbN.has(o.material.name)){if(!o.material.userData.real){o.material.userData.real=1;patchKerb(o.material,UK)}o.position.y+=0.012}   // paint sits a touch proud
    else if(gravN.has(o.material.name)){if(!o.material.userData.real){o.material.userData.real=1;patchGravel(o.material,US)}}
    else if(isRoad){rubberAttr(T,o);let m=roadMats.get(o.material);if(!m){m=o.material.clone();patchRoad(m,UA);roadMats.set(o.material,m);own.push(m)}o.material=m}
    else if(!o.material.transparent&&o.material.map){let m=grassMats.get(o.material);if(!m){m=o.material;patchGrass(m,UG);grassMats.set(o.material,m)}}});
  const trees=cf.trees?await plantTrees(root,cf.trees,T).catch(e=>{console.warn('trees',e);return null}):null;
  if(trees){root.parent.add(trees.group);own.push(trees)}
  // weather hook (Phase 7 rain): wet 0 dry .. 1 soaked, dry 0..1 how far the racing line has dried
  return{setWetness(wet,dry=0){UA.aWet.value=wet;UA.aDry.value=dry},dispose(){own.forEach(x=>x.dispose())}};
}
