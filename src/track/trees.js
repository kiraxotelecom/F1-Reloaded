// Park trees: a model circuit's flat tree cards are replaced by trees grown by tools/grow_tree.py (oak, lime, hornbeam),
// planted where the model's cards stood, at their sizes:
//  - near: branches and ~1,000 leaf sprays; middle distance: fewer, bigger sprays; both instanced, only the trees in the picture
//  - further out: a picture of the same tree from 8 sides, one quad per tree, lit as a rounded crown
// Leaves are lit like leaves: soft round shading from the crown, sun shining through them, no gloss; they move in the wind.
// The switch distance follows the Quality setting (High 170 m, Medium 90 m, Low: pictures only).
import * as THREE from 'three';
import{quality,scene}from'../render.js';

export const DIR='assets/trees/';
// hk: height against the model's card
const SPECIES=[{id:'oak',hk:.98},{id:'lime',hk:1.12},{id:'hornbeam',hk:.62}];
export const RANGE={high:170,medium:90,low:0},NEAR={high:62,medium:34,low:0};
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

// foliage light: wraps round the crown, and glows when the sun is behind the leaves
export const LEAF_LIGHT=THREE.ShaderChunk.lights_lambert_pars_fragment.replace(/void RE_Direct_Lambert[\s\S]*?\n}/,`void RE_Direct_Lambert( const in IncidentLight directLight, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in LambertMaterial material, inout ReflectedLight reflectedLight ) {
  float nl=dot(geometryNormal,directLight.direction),wrap=max(0.,(nl+.35)/1.35);wrap*=wrap;
  float back=pow(clamp(dot(-geometryViewDir,directLight.direction)*.5+.5,0.,1.),3.)*(1.-.6*max(nl,0.));
  reflectedLight.directDiffuse+=directLight.color*(wrap*BRDF_Lambert(material.diffuseColor)+back*.30*BRDF_Lambert(material.diffuseColor*vec3(1.2,1.2,.5)));
}`);
export const FADE=`{vec2 ts=vec2(textureSize(map,0)),dx=dFdx(vMapUv*ts),dy=dFdy(vMapUv*ts);float lod=max(0.,.5*log2(max(dot(dx,dx),dot(dy,dy))));
  float a=diffuseColor.a*(1.+lod*.24);a=clamp((a-.45)/max(fwidth(a),.06)+.5,0.,1.);`;
// light of the sky and of the grass below (this material does not read the scene's sky picture)
export const AMB=`#include <lights_fragment_begin>
  irradiance+=uAmb*mix(vec3(.42,.50,.22),vec3(.80,.95,1.18),dot(normal,(viewMatrix*vec4(0.,1.,0.,0.)).xyz)*.5+.5);`;
const WIND='uniform float uT;';
export function nearMat(kind,map,U,lod){   // kind: leaves / trunk; instances outside this level's range are clipped away
  const mt=new THREE.MeshLambertMaterial({map,side:kind==='leaves'?THREE.DoubleSide:THREE.FrontSide,alphaToCoverage:kind==='leaves'});
  mt.onBeforeCompile=sh=>{Object.assign(sh.uniforms,U);
    sh.vertexShader=sh.vertexShader.replace('#include <common>','#include <common>\nattribute float ao;varying float vAo;uniform vec3 uCam;uniform float uR,uN;'+WIND)
      .replace('#include <begin_vertex>',`#include <begin_vertex>
  vAo=ao;vec3 ip=instanceMatrix[3].xyz;float ph=ip.x*.13+ip.z*.17,hh=position.y*.05;
  transformed.xz+=(sin(uT*.9+ph)+.5*sin(uT*2.1+ph*2.3))*.055*hh*hh*vec2(1.,.5);${kind==='leaves'?'transformed+=vec3(sin(uT*2.7+position.x*3.+ph),sin(uT*3.3+position.z*3.),cos(uT*2.3+position.y*3.))*.022;':''}`)
      .replace('#include <project_vertex>',`#include <project_vertex>
  {float d=distance(ip.xz,uCam.xz);if(${lod?'d<=uN||d>uR':'d>uN'})gl_Position=vec4(0.,0.,-2.,1.);}`);
    sh.fragmentShader=sh.fragmentShader.replace('#include <common>','#include <common>\nvarying float vAo;uniform float uAmb;').replace('#include <lights_fragment_begin>',AMB);
    if(kind==='leaves')sh.fragmentShader=sh.fragmentShader.replace('#include <map_fragment>',`#include <map_fragment>
  ${FADE}vec3 fn=normalize(cross(dFdx(vViewPosition),dFdy(vViewPosition)));a*=smoothstep(.10,.32,abs(dot(fn,normalize(vViewPosition))));   // sprays seen edge-on fade out
  if(a<.25)discard;diffuseColor.a=a;}diffuseColor.rgb*=vAo*mix(.75,1.,vAo)*1.05;`)
      .replace('#include <normal_fragment_begin>','#include <normal_fragment_begin>\nnormal=normalize(vNormal);').replace('#include <lights_lambert_pars_fragment>',LEAF_LIGHT);
    else sh.fragmentShader=sh.fragmentShader.replace('#include <map_fragment>','#include <map_fragment>\ndiffuseColor.rgb*=vAo;')};
  mt.customProgramCacheKey=()=>'tree3-'+kind+lod;return mt}
export function depthMat(map,U,lod){const mt=new THREE.MeshDepthMaterial({map,alphaTest:.42,depthPacking:THREE.RGBADepthPacking,side:THREE.DoubleSide});
  mt.onBeforeCompile=sh=>{Object.assign(sh.uniforms,U);sh.vertexShader=sh.vertexShader.replace('#include <common>','#include <common>\nuniform vec3 uCam;uniform float uR,uN;')
    .replace('#include <project_vertex>',`#include <project_vertex>\n{float d=distance(instanceMatrix[3].xz,uCam.xz);if(${lod?'d<=uN||d>uR':'d>uN'})gl_Position=vec4(0.,0.,-2.,1.);}`)};mt.customProgramCacheKey=()=>'tree3-d'+lod;return mt}
function farMat(map,U){   // upright quad turning to the camera, picture picked from the view angle, lit as a round crown
  const mt=new THREE.MeshLambertMaterial({map,side:THREE.DoubleSide,alphaToCoverage:true});
  mt.onBeforeCompile=sh=>{Object.assign(sh.uniforms,U);
    sh.vertexShader=sh.vertexShader.replace('#include <common>','#include <common>\nuniform vec3 uCam;uniform float uR,uFW,uFH;varying vec3 vRt,vTo;varying vec2 vQ;')
      .replace('#include <beginnormal_vertex>','vec3 objectNormal=vec3(0.0,1.0,0.0);')
      .replace('#include <project_vertex>',`
  vec3 ip=(modelMatrix*instanceMatrix*vec4(0.0,0.0,0.0,1.0)).xyz;
  float sx=length(instanceMatrix[0].xyz),sy=length(instanceMatrix[1].xyz);
  vec2 w=uCam.xz-ip.xz;float dw=max(length(w),1e-3);w/=dw;
  vec3 wp=ip+vec3(w.y,0.0,-w.x)*position.x*uFW*sx+vec3(0.0,position.y*uFH*sy,0.0);
  float cs=instanceMatrix[0].x/sx,sn=-instanceMatrix[0].z/sx;
  float th=atan(-(w.x*sn+w.y*cs),w.x*cs-w.y*sn),fr=mod(floor(th/0.785398+0.5),8.0);
  vMapUv=vec2((uv.x+fr)/8.0,uv.y);vQ=uv;vRt=(viewMatrix*vec4(w.y,0.,-w.x,0.)).xyz;vTo=(viewMatrix*vec4(w.x,0.,w.y,0.)).xyz;
  vec4 mvPosition=viewMatrix*vec4(wp,1.0);vViewPosition=-mvPosition.xyz;gl_Position=projectionMatrix*mvPosition;
  if(dw<uR-3.0)gl_Position=vec4(0.0,0.0,-2.0,1.0);`);
    sh.fragmentShader=sh.fragmentShader.replace('#include <common>','#include <common>\nvarying vec3 vRt,vTo;varying vec2 vQ;uniform float uAmb;').replace('#include <lights_fragment_begin>',AMB)
      .replace('#include <map_fragment>',`#include <map_fragment>\n  ${FADE}if(a<.25)discard;diffuseColor.a=a;}`)
      .replace('#include <normal_fragment_begin>',`#include <normal_fragment_begin>
  {vec2 q=vec2(vQ.x*2.-1.,(vQ.y-.52)*2.);float lm=dot(diffuseColor.rgb,vec3(3.,4.,1.));q+=(fract(lm*7.)-.5)*.35;float z=sqrt(max(.12,1.-min(1.,dot(q,q))));
   normal=normalize(vRt*q.x+(viewMatrix*vec4(0.,1.,0.,0.)).xyz*(q.y+.2)+vTo*z);}`)
      .replace('#include <lights_lambert_pars_fragment>',LEAF_LIGHT)};
  mt.customProgramCacheKey=()=>'tree3-far';
  return mt;
}
export async function loadTree(id){
  const buf=await fetch(DIR+id+'.bin').then(r=>{if(!r.ok)throw Error('tree '+r.status);return r.arrayBuffer()}),hl=new DataView(buf).getUint32(0,true),head=JSON.parse(new TextDecoder().decode(new Uint8Array(buf,4,hl))),base=4+hl,TY={f4:Float32Array,i1:Int8Array,u1:Uint8Array,u2:Uint16Array},out={meta:head.meta};
  for(const n of['trunk0','trunk1','leaves0','leaves1']){const r=head[n],G=new THREE.BufferGeometry(),at=k=>{const[o,l,t]=r[k];return new TY[t](buf,base+o,l)};
    G.setAttribute('position',new THREE.BufferAttribute(at('pos'),3));G.setAttribute('normal',new THREE.BufferAttribute(at('nrm'),3,true));G.setAttribute('uv',new THREE.BufferAttribute(at('uv'),2));G.setAttribute('ao',new THREE.BufferAttribute(at('ao'),1,true));G.setIndex(new THREE.BufferAttribute(at('index'),1));out[n]=G}
  return out}

// one extra tree beside each of the model's (fuller woods), never on or near the track
function thicken(trees,T,rnd){
  const grid=new Map(),K=5,key=(x,z)=>Math.floor(x/K)+','+Math.floor(z/K),add=t=>{const k=key(t.x,t.z);(grid.get(k)||grid.set(k,[]).get(k)).push(t)};
  trees.forEach(add);const free=(x,z)=>{const gx=Math.floor(x/K),gz=Math.floor(z/K);for(let a=-1;a<=1;a++)for(let b=-1;b<=1;b++)for(const u of grid.get((gx+a)+','+(gz+b))||[])if(Math.hypot(u.x-x,u.z-z)<4.5)return false;return true};
  if(!T.__grid){const g=new Map();T.pts.forEach((p,i)=>{const k=(Math.floor(p[0]/20))+','+(Math.floor(p[1]/20));(g.get(k)||g.set(k,[]).get(k)).push(i)});T.__grid=g}
  const nearI=(x,z)=>{let best=-1,bd=1e18;const gx=Math.floor(x/20),gz=Math.floor(z/20);
    for(let a=-2;a<=2;a++)for(let b=-2;b<=2;b++)for(const i of T.__grid.get((gx+a)+','+(gz+b))||[]){const p=T.pts[i],d=(p[0]-x)**2+(p[1]-z)**2;if(d<bd){bd=d;best=i}}return[best,Math.sqrt(bd)]};
  const out=[];
  if(T.__noTree)for(let i=trees.length;i--;)if(T.__noTree(trees[i].x,trees[i].z))trees.splice(i,1);
  for(const t of trees){for(let k=0;k<4;k++){const a=rnd()*Math.PI*2,d=6+rnd()*5,x=t.x+Math.cos(a)*d,z=t.z+Math.sin(a)*d;
    const[i,dd]=nearI(x,z);if(i>=0&&dd<60&&Math.abs(T.project(x,z,i).s)<Math.max(T.wl[i],T.wr[i])+14)continue;
    if(!free(x,z)||T.__noTree&&T.__noTree(x,z))continue;const n={x,z,y:t.y,h:t.h*(0.78+rnd()*0.3),w:t.w};add(n);out.push(n);break}}
  return trees.concat(out);
}

export async function plantTrees(root,names,T){
  const found=findTrees(root,new Set(names)),hide=found.hide;if(!found.trees.length)return null;
  const U={uCam:{value:new THREE.Vector3(1e9,0,1e9)},uR:{value:RANGE[quality.level]??90},uN:{value:NEAR[quality.level]??34},uT:{value:0},uAmb:{value:2.7}};
  const tl=new THREE.TextureLoader(),tex=async(f,an=4)=>{const t=await tl.loadAsync(DIR+f);t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=an;return t},bark=await tex('bark.webp');bark.wrapS=bark.wrapT=THREE.RepeatWrapping;
  const sp=await Promise.all(SPECIES.map(async S=>{const[G,far,leaf]=await Promise.all([loadTree(S.id),tex(S.id+'_far.webp'),tex(S.id+'_leaf.webp')]);
    Object.assign(S,G.meta);const fm=farMat(far,{uCam:U.uCam,uAmb:U.uAmb,uR:U.uR,uFW:{value:S.frame/2},uFH:{value:S.frame}});
    return{S,G,far,leaf,farMat:fm,trunk:[0,1].map(l=>nearMat('trunk',bark,U,l)),leaves:[0,1].map(l=>nearMat('leaves',leaf,U,l)),depth:[0,1].map(l=>depthMat(leaf,U,l)),tdepth:[0,1].map(l=>depthMat(null,U,l)),list:[]}}));
  const g=new THREE.Group();g.name='trees';
  // instance transforms: base on the model's ground, height from the card; hornbeams are the lower trees at the edge
  const m4=new THREE.Matrix4(),q=new THREE.Quaternion(),sc=new THREE.Vector3(),p=new THREE.Vector3(),up=new THREE.Vector3(0,1,0),col=new THREE.Color();
  let seed=12345;const rnd=()=>(seed=(seed*16807)%2147483647)/2147483647;
  const trees=(T?thicken(found.trees,T,rnd):found.trees).concat(T&&T.__addTrees||[]);
  const hMed=[...trees].map(t=>t.h).sort((a,b)=>a-b)[trees.length>>1];
  for(const t of trees){const r=rnd(),k=r<(t.h<hMed?.42:.26)?2:r<.76?0:1,X=sp[k],S=X.S;
    const s=t.h*S.hk*(0.82+rnd()*0.36)/S.H,sw=s*(.88+rnd()*.26)*(k===1?1.22:1);
    q.setFromAxisAngle(up,rnd()*Math.PI*2);m4.compose(p.set(t.x,t.y-0.15,t.z),q,sc.set(sw,s,sw));
    const v=rnd(),y=rnd();X.list.push({m:m4.clone(),c:col.setRGB((.80+v*.30)*(1+y*.14),.80+v*.24,.92+v*.26-y*.12).clone(),x:t.x,z:t.z})}
  // near and middle distance: one instanced pair per kind of tree and level, refilled for every picture with the trees it can see
  const near=[];
  for(const X of sp){const xf=X.list;if(!xf.length)continue;
    const imp=new THREE.InstancedMesh(new THREE.PlaneGeometry(1,1).translate(0,0.5,0),X.farMat,xf.length);
    xf.forEach((t,i)=>{imp.setMatrixAt(i,t.m);imp.setColorAt(i,t.c)});imp.frustumCulled=false;imp.userData.shadowSet=true;g.add(imp);
    for(const l of[0,1]){const n=xf.length,tr=new THREE.InstancedMesh(X.G['trunk'+l],X.trunk[l],n),lv=new THREE.InstancedMesh(X.G['leaves'+l],X.leaves[l],n);lv.instanceMatrix=tr.instanceMatrix;
      lv.instanceColor=new THREE.InstancedBufferAttribute(new Float32Array(n*3),3);
      for(const q of[tr.instanceMatrix,lv.instanceColor])q.setUsage(THREE.DynamicDrawUsage);
      for(const m of[tr,lv]){m.frustumCulled=false;m.castShadow=m.receiveShadow=true;m.userData.shadowSet=true;m.count=0;g.add(m)}
      lv.customDepthMaterial=X.depth[l];tr.customDepthMaterial=X.tdepth[l];near.push({xf,l,tr,lv})}}
  const cam=new THREE.Vector3(),fw=new THREE.Vector3();
  const before=(r,s,camera)=>{if(!g.parent||!camera.isPerspectiveCamera)return;const small=camera.far<=700;   // small: the mirror
    cam.setFromMatrixPosition(camera.matrixWorld);U.uCam.value.copy(cam);U.uT.value=performance.now()/1000%3600;
    const R=treeOpts.range??RANGE[quality.level]??90,N=Math.min(R,(treeOpts.range??NEAR[quality.level]??34)*(small?.4:1));U.uR.value=R;U.uN.value=N;
    camera.getWorldDirection(fw);const fl=Math.hypot(fw.x,fw.z),cull=fl>.8,fx=fw.x/(fl||1),fz=fw.z/(fl||1),tn=Math.tan(camera.fov*Math.PI/360)*Math.max(1,camera.aspect)*1.15;
    for(const q of near){const A=q.tr.instanceMatrix,M=A.array,C=q.lv.instanceColor.array,r0=q.l?N*N:-1,r1=q.l?R*R:N*N;let n=0;
      if(r1>r0)for(const t of q.xf){const dx=t.x-cam.x,dz=t.z-cam.z,d=dx*dx+dz*dz;if(d<=r0||d>r1)continue;
        if(cull&&d>(small?0:3000)){const al=dx*fx+dz*fz;if(al<-14||Math.abs(dz*fx-dx*fz)>(al+14)*tn+14)continue}   // out of the picture; close ones stay for their shadows
        t.m.toArray(M,n*16);C[n*3]=t.c.r;C[n*3+1]=t.c.g;C[n*3+2]=t.c.b;n++}
      q.tr.count=q.lv.count=n;q.tr.visible=q.lv.visible=n>0;
      if(n)for(const[b,k]of[[A,16],[q.lv.instanceColor,3]]){b.clearUpdateRanges();b.addUpdateRange(0,n*k);b.needsUpdate=true}}};
  // before the draw list is made, so a cut to another camera shows the right trees at once
  scene.onBeforeRender=before;
  for(const o of hide)o.visible=false;
  return{group:g,count:trees.length,dispose(){if(scene.onBeforeRender===before)scene.onBeforeRender=()=>{};bark.dispose();for(const X of sp){for(const o of[X.far,X.leaf,X.farMat,...X.trunk,...X.leaves,...X.depth,...X.tdepth,...['trunk0','trunk1','leaves0','leaves1'].map(k=>X.G[k])])o.dispose()}}};
}
