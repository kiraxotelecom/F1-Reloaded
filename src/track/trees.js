// Park trees (PLAN Phase 4e): a model circuit's flat tree cards are replaced by real trees baked by
// tools/bake_tree.py from Poly Haven trees (CC0), planted where the model's cards stood, at their sizes:
//  - near the camera: 3D tree (decimated trunk + leaf-cluster cards cut from the real tree), instanced per 120 m tile
//  - further out: an 8-view impostor (renders of the full 2-million-polygon tree), one instanced quad per tree
// The switch distance follows the Quality setting (High 170 m, Medium 90 m, Low: impostors only).
import * as THREE from 'three';
import{GLTFLoader}from'../../lib/addons/loaders/GLTFLoader.js';
import{quality}from'../render.js';

const DIR='assets/trees/';
// species, from bake_tree.py's [meta] line: source tree height / crown radius, world height of one impostor frame
// park_tree: Poly Haven "tree_small_02" (tall, airy crown); bush_tree: "island_tree_02" (low, dense crown). Both CC0.
const SPECIES=[{id:'park_tree',H:4.5567,R:2.7029,frame:5.6221,hk:1},{id:'bush_tree',H:3.4066,R:2.9669,frame:6.1712,hk:0.55}];
const RANGE={high:170,medium:90,low:0},TILE=120;
export const treeOpts={range:null};   // range override (tools: circuit-card stills draw every tree in 3D)

// the model's tree cards: one connected piece per card (bbox centre is the tree's axis), cards within 1.6 m = one tree
function findTrees(root,names){
  const cards=[],v=new THREE.Vector3(),hide=[];
  root.updateMatrixWorld(true);
  root.traverse(o=>{if(!o.isMesh||!names.has(o.material.name))return;hide.push(o);
    const g=o.geometry,pos=g.attributes.position,idx=g.index?g.index.array:null,n=idx?idx.length:pos.count;
    const par=new Int32Array(pos.count).map((_,i)=>i),f=i=>{while(par[i]!==i)i=par[i]=par[par[i]];return i};
    for(let t=0;t<n;t+=3){const a=f(idx?idx[t]:t);for(const k of[1,2]){const b=f(idx?idx[t+k]:t+k);if(a!==b)par[b]=a}}
    const box=new Map();
    for(let i=0;i<pos.count;i++){const r=f(i);v.fromBufferAttribute(pos,i).applyMatrix4(o.matrixWorld);
      let b=box.get(r);if(!b)box.set(r,b=[v.x,v.y,v.z,v.x,v.y,v.z]);
      b[0]=Math.min(b[0],v.x);b[1]=Math.min(b[1],v.y);b[2]=Math.min(b[2],v.z);b[3]=Math.max(b[3],v.x);b[4]=Math.max(b[4],v.y);b[5]=Math.max(b[5],v.z)}
    for(const b of box.values())cards.push([(b[0]+b[3])/2,(b[2]+b[5])/2,b[1],b[4]-b[1],Math.max(b[3]-b[0],b[5]-b[2])])});
  const grid=new Map(),trees=[],K=1.6;
  for(const c of cards){const gx=Math.floor(c[0]/K),gz=Math.floor(c[1]/K);let t=null;
    for(let a=-1;a<=1&&!t;a++)for(let b=-1;b<=1&&!t;b++)for(const u of grid.get((gx+a)+','+(gz+b))||[])if(Math.hypot(u.x-c[0],u.z-c[1])<K){t=u;break}
    if(!t){t={x:c[0],z:c[1],y:c[2],h:c[3],w:c[4]};trees.push(t);const k=gx+','+gz;(grid.get(k)||grid.set(k,[]).get(k)).push(t)}
    else{t.y=Math.min(t.y,c[2]);t.h=Math.max(t.h,c[3]);t.w=Math.max(t.w,c[4])}}
  return{trees,hide};
}

// alpha-tested leaves vanish in the small mip levels (trees thin out with distance): keep their coverage
const KEEP_COVER=`#include <map_fragment>
  {vec2 ts=vec2(textureSize(map,0)),dx=dFdx(vMapUv*ts),dy=dFdy(vMapUv*ts);float lod=max(0.0,0.5*log2(max(dot(dx,dx),dot(dy,dy))));diffuseColor.a*=1.0+lod*0.3;}`;
function nearCut(mt,U,keep){   // 3D trees: drawn only inside the range (instances outside are clipped away)
  mt.onBeforeCompile=sh=>{Object.assign(sh.uniforms,U);
    sh.vertexShader=sh.vertexShader.replace('#include <common>','#include <common>\nuniform vec3 uCam;uniform float uR;')
      .replace('#include <project_vertex>',`#include <project_vertex>
  {vec3 ip=(modelMatrix*instanceMatrix*vec4(0.0,0.0,0.0,1.0)).xyz;if(distance(ip.xz,uCam.xz)>uR)gl_Position=vec4(0.0,0.0,-2.0,1.0);}`);
    if(mt.map&&mt.alphaTest)sh.fragmentShader=sh.fragmentShader.replace('#include <map_fragment>',KEEP_COVER)};
  mt.customProgramCacheKey=()=>'tree-near-'+keep;
}
function farMat(map,U){   // impostor: upright billboard turning to the camera, frame picked from the view angle
  const mt=new THREE.MeshLambertMaterial({map,alphaTest:0.5,side:THREE.DoubleSide});
  mt.onBeforeCompile=sh=>{Object.assign(sh.uniforms,U);
    sh.vertexShader=sh.vertexShader.replace('#include <common>','#include <common>\nuniform vec3 uCam;uniform float uR,uFW,uFH;')
      .replace('#include <beginnormal_vertex>','vec3 objectNormal=vec3(0.0,1.0,0.0);')
      .replace('#include <project_vertex>',`
  vec3 ip=(modelMatrix*instanceMatrix*vec4(0.0,0.0,0.0,1.0)).xyz;
  float sx=length(instanceMatrix[0].xyz),sy=length(instanceMatrix[1].xyz);
  vec2 w=uCam.xz-ip.xz;float dw=max(length(w),1e-3);w/=dw;
  vec3 wp=ip+vec3(w.y,0.0,-w.x)*position.x*uFW*sx+vec3(0.0,position.y*uFH*sy,0.0);
  float cs=instanceMatrix[0].x/sx,sn=-instanceMatrix[0].z/sx;
  float th=atan(-(w.x*sn+w.y*cs),w.x*cs-w.y*sn),fr=mod(floor(th/0.785398+0.5),8.0);
  vMapUv=vec2((uv.x+fr)/8.0,uv.y);
  vec4 mvPosition=viewMatrix*vec4(wp,1.0);gl_Position=projectionMatrix*mvPosition;
  if(dw<uR-3.0)gl_Position=vec4(0.0,0.0,-2.0,1.0);`);
    sh.fragmentShader=sh.fragmentShader.replace('#include <map_fragment>',KEEP_COVER)};
  mt.customProgramCacheKey=()=>'tree-far';
  return mt;
}

// one extra tree beside each of the model's (fuller woods), never on or near the track
function thicken(trees,T,rnd){
  const grid=new Map(),K=5,key=(x,z)=>Math.floor(x/K)+','+Math.floor(z/K),add=t=>{const k=key(t.x,t.z);(grid.get(k)||grid.set(k,[]).get(k)).push(t)};
  trees.forEach(add);const free=(x,z)=>{const gx=Math.floor(x/K),gz=Math.floor(z/K);for(let a=-1;a<=1;a++)for(let b=-1;b<=1;b++)for(const u of grid.get((gx+a)+','+(gz+b))||[])if(Math.hypot(u.x-x,u.z-z)<4.5)return false;return true};
  if(!T.__grid){const g=new Map();T.pts.forEach((p,i)=>{const k=(Math.floor(p[0]/20))+','+(Math.floor(p[1]/20));(g.get(k)||g.set(k,[]).get(k)).push(i)});T.__grid=g}
  const nearI=(x,z)=>{let best=-1,bd=1e18;const gx=Math.floor(x/20),gz=Math.floor(z/20);
    for(let a=-2;a<=2;a++)for(let b=-2;b<=2;b++)for(const i of T.__grid.get((gx+a)+','+(gz+b))||[]){const p=T.pts[i],d=(p[0]-x)**2+(p[1]-z)**2;if(d<bd){bd=d;best=i}}return[best,Math.sqrt(bd)]};
  const out=[];
  for(const t of trees){for(let k=0;k<4;k++){const a=rnd()*Math.PI*2,d=6+rnd()*5,x=t.x+Math.cos(a)*d,z=t.z+Math.sin(a)*d;
    const[i,dd]=nearI(x,z);if(i>=0&&dd<60&&Math.abs(T.project(x,z,i).s)<Math.max(T.wl[i],T.wr[i])+14)continue;
    if(!free(x,z))continue;const n={x,z,y:t.y,h:t.h*(0.78+rnd()*0.3),w:t.w};add(n);out.push(n);break}}
  return trees.concat(out);
}

export async function plantTrees(root,names,T){
  const found=findTrees(root,new Set(names)),hide=found.hide;if(!found.trees.length)return null;
  const U={uCam:{value:new THREE.Vector3(1e9,0,1e9)},uR:{value:RANGE[quality.level]??90}};const TREE_TONE=0.72;
  const sp=await Promise.all(SPECIES.map(async S=>{
    const[gl,far]=await Promise.all([new GLTFLoader().loadAsync(DIR+S.id+'.glb'),new THREE.TextureLoader().loadAsync(DIR+S.id+'_far.png')]);
    far.colorSpace=THREE.SRGBColorSpace;far.anisotropy=4;
    let trunk,leaves;gl.scene.traverse(o=>{if(o.isMesh)(o.name.includes('leaves')?leaves=o:trunk=o)});
    Object.assign(leaves.material,{transparent:false,alphaTest:0.45,side:THREE.DoubleSide,depthWrite:true});
    nearCut(trunk.material,U,'t');nearCut(leaves.material,U,'l');
    // deeper, less washed-out foliage under the bright midday sun (near trees and their far billboards alike)
    leaves.material.color.multiplyScalar(TREE_TONE);trunk.material.color.multiplyScalar(TREE_TONE*0.9);
    const UF={uCam:U.uCam,uR:U.uR,uFW:{value:S.frame/2},uFH:{value:S.frame}};
    const fm=farMat(far,UF);fm.color.multiplyScalar(TREE_TONE);
    return{S,far,trunk,leaves,farMat:fm,depth:new THREE.MeshDepthMaterial({map:leaves.material.map,alphaTest:0.45,depthPacking:THREE.RGBADepthPacking}),list:[]}}));
  const g=new THREE.Group();g.name='trees';
  // instance transforms: base on the model's ground, height from the card, crown width near the card's (kept in the
  // tree's own proportions within limits); the bushy species goes more often to the smaller cards
  const m4=new THREE.Matrix4(),q=new THREE.Quaternion(),sc=new THREE.Vector3(),p=new THREE.Vector3(),up=new THREE.Vector3(0,1,0),col=new THREE.Color();
  let seed=12345;const rnd=()=>(seed=(seed*16807)%2147483647)/2147483647;
  const trees=T?thicken(found.trees,T,rnd):found.trees;
  const hMed=[...trees].map(t=>t.h).sort((a,b)=>a-b)[trees.length>>1];
  for(const t of trees){const k=rnd()<(t.h<hMed?0.55:0.4)?1:0,X=sp[k],S=X.S;
    const s=t.h*S.hk*(0.85+rnd()*0.3)/S.H,sw=s*Math.min(1.15,Math.max(0.8,(t.w*S.hk/(2*S.R))/s));   // bushy species: lower, an understory
    q.setFromAxisAngle(up,rnd()*Math.PI*2);m4.compose(p.set(t.x,t.y-0.3,t.z),q,sc.set(sw,s,sw));
    X.list.push({m:m4.clone(),c:col.setRGB(0.9+rnd()*0.16,0.93+rnd()*0.12,0.82+rnd()*0.2).clone(),x:t.x,z:t.z})}
  const near=[];let imp0=null;
  for(const X of sp){const xf=X.list;if(!xf.length)continue;
    const imp=new THREE.InstancedMesh(new THREE.PlaneGeometry(1,1).translate(0,0.5,0),X.farMat,xf.length);
    xf.forEach((t,i)=>{imp.setMatrixAt(i,t.m);imp.setColorAt(i,t.c)});imp.frustumCulled=false;g.add(imp);imp0=imp0||imp;
    const tiles=new Map();
    for(const t of xf){const k=Math.floor(t.x/TILE)+','+Math.floor(t.z/TILE);(tiles.get(k)||tiles.set(k,[]).get(k)).push(t)}
    for(const L of tiles.values()){const cx=L.reduce((a,t)=>a+t.x,0)/L.length,cz=L.reduce((a,t)=>a+t.z,0)/L.length;
      const rad=Math.max(...L.map(t=>Math.hypot(t.x-cx,t.z-cz)))+15;
      const tr=new THREE.InstancedMesh(X.trunk.geometry,X.trunk.material,L.length),lv=new THREE.InstancedMesh(X.leaves.geometry,X.leaves.material,L.length);
      L.forEach((t,i)=>{tr.setMatrixAt(i,t.m);lv.setMatrixAt(i,t.m);lv.setColorAt(i,t.c)});
      for(const o of[tr,lv]){o.computeBoundingSphere();o.castShadow=true;o.visible=false;g.add(o)}
      lv.customDepthMaterial=X.depth;near.push({cx,cz,rad,o:[tr,lv]})}}
  const cam=new THREE.Vector3();
  imp0.onBeforeRender=(r,s,camera)=>{cam.setFromMatrixPosition(camera.matrixWorld);U.uCam.value.copy(cam);
    const R=treeOpts.range??RANGE[quality.level]??90;U.uR.value=R;
    for(const t of near){const on=R>0&&Math.hypot(t.cx-cam.x,t.cz-cam.z)-t.rad<R;t.o[0].visible=t.o[1].visible=on}};   // next frame's draw list
  for(const o of hide)o.visible=false;
  return{group:g,count:trees.length,dispose(){for(const X of sp){X.far.dispose();X.depth.dispose();X.farMat.dispose();
    for(const o of[X.trunk,X.leaves]){o.geometry.dispose();o.material.map&&o.material.map.dispose();o.material.dispose()}}}};
}
