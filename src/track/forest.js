// A real forest (Spa): tens of thousands of trees from a planting list (src/track/data/<name>.bin), where the laser survey
// of the hills found them, at their heights. The kinds are the grown trees of trees.js plus spruce (tools/grow_spruce.py).
//  - trees at the forest's edge near the camera: real branches, as in trees.js
//  - all others, and everything further out: a picture of the same tree from 8 sides, one quad each, drawn cell by cell of
//    the map with all kinds in one picture sheet (assets/trees/forest_far.webp, one row per kind), so only a few dozen draws
import * as THREE from 'three';
import{quality,scene}from'../render.js';
import{buildMist}from'./mist.js';
import{DIR,LEAF_LIGHT,FADE,AMB,treeOpts,loadTree,nearMat,depthMat}from'./trees.js';

const KINDS=['spruce','spruce_tall','lime','hornbeam'];   // k in the list; the rows of the sheet, top to bottom
const R0={high:110,medium:64,low:0},N0={high:38,medium:22,low:0};
const TINT=[[1,1,1],[1,1,1],[.50,.62,.52],[.54,.64,.50]];   // the leaf trees are darker up here than in a park

function sheetMat(map,U){   // as farMat in trees.js, with the kind of tree per instance; aK: kind, +8 = real branches when near
  const mt=new THREE.MeshLambertMaterial({map,side:THREE.DoubleSide,alphaToCoverage:true});
  mt.onBeforeCompile=sh=>{Object.assign(sh.uniforms,U);
    sh.vertexShader=sh.vertexShader.replace('#include <common>','#include <common>\nattribute vec4 aT;attribute float aK;uniform vec3 uCam;uniform float uR,uFr[4];varying vec3 vRt,vTo;varying vec2 vQ;varying float vLo;')
      .replace('#include <beginnormal_vertex>','vec3 objectNormal=vec3(0.0,1.0,0.0);')
      .replace('#include <project_vertex>',`
  float near_=step(7.5,aK);int kd=int(aK-8.*near_+.5);float FR=uFr[kd]*aT.w;vec3 ip=aT.xyz;
  vec2 w=uCam.xz-ip.xz;float dw=max(length(w),1e-3);w/=dw;float rot=fract(ip.x*.37+ip.z*.61)*6.283;
  vec3 wp=ip+vec3(w.y,0.0,-w.x)*position.x*FR*(.92+.3*fract(ip.x*.73+ip.z*.29))+vec3(0.0,position.y*FR,0.0);
  float fr=mod(floor((atan(w.y,w.x)+rot)/0.785398+0.5),8.0);
  vMapUv=vec2((uv.x+fr)/8.0,1.-(float(kd)+1.-uv.y)/4.);vQ=uv;vLo=position.y;vRt=(viewMatrix*vec4(w.y,0.,-w.x,0.)).xyz;vTo=(viewMatrix*vec4(w.x,0.,w.y,0.)).xyz;
  vec4 mvPosition=viewMatrix*vec4(wp,1.0);vViewPosition=-mvPosition.xyz;gl_Position=projectionMatrix*mvPosition;
  if(near_>.5&&dw<uR-3.0)gl_Position=vec4(0.0,0.0,-2.0,1.0);`);
    sh.fragmentShader=sh.fragmentShader.replace('#include <common>','#include <common>\nvarying vec3 vRt,vTo;varying vec2 vQ;varying float vLo;uniform float uAmb;').replace('#include <lights_fragment_begin>',AMB)
      .replace('#include <map_fragment>',`#include <map_fragment>\n  ${FADE}if(a<.25)discard;diffuseColor.a=a;}diffuseColor.rgb*=mix(.42,1.08,smoothstep(.0,.75,vLo));`)   // the foot of a forest is dark
      .replace('#include <normal_fragment_begin>',`#include <normal_fragment_begin>
  {vec2 q=vec2(vQ.x*3.4-1.7,(vQ.y-.45)*1.5);q.x=clamp(q.x,-1.,1.);float lm=dot(diffuseColor.rgb,vec3(3.,4.,1.));q+=(fract(lm*9.)-.5)*.35;float z=sqrt(max(.12,1.-min(1.,dot(q,q))));
   normal=normalize(vRt*q.x+(viewMatrix*vec4(0.,1.,0.,0.)).xyz*(q.y+.35)+vTo*z);}`)
      .replace('#include <lights_lambert_pars_fragment>',LEAF_LIGHT)};
  mt.customProgramCacheKey=()=>'forest-far';return mt}

export async function plantForest(name,T){
  const buf=await fetch(new URL('./data/'+name+'.bin',import.meta.url)).then(r=>{if(!r.ok)throw Error('forest '+r.status);return r.arrayBuffer()});
  const A=new Int16Array(buf),n=A.length/5;   // x,z (1/8 m), ground height (1/32 m), tree height (1/64 m), kind + 8 when at the edge
  const U={uCam:{value:new THREE.Vector3(1e9,0,1e9)},uR:{value:0},uN:{value:0},uT:{value:0},uAmb:{value:2.4},uFr:{value:[1,1,1,1]}};
  const tl=new THREE.TextureLoader(),tex=async f=>{const t=await tl.loadAsync(DIR+f);t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=4;return t},bark=await tex('bark.webp');bark.wrapS=bark.wrapT=THREE.RepeatWrapping;
  const[sheet,...sp]=await Promise.all([tex('forest_far.webp'),...KINDS.map(async id=>{const[G,leaf]=await Promise.all([loadTree(id),tex(id+'_leaf.webp')]);
    return{id,G,leaf,H:G.meta.H,trunk:[0,1].map(l=>nearMat('trunk',bark,U,l)),leaves:[0,1].map(l=>nearMat('leaves',leaf,U,l)),depth:[0,1].map(l=>depthMat(leaf,U,l)),tdepth:[0,1].map(l=>depthMat(null,U,l)),list:[]}})]);
  U.uFr.value=sp.map(X=>X.G.meta.frame);
  const g=new THREE.Group();g.name='trees';const own=[sheet,bark],mt=sheetMat(sheet,U),cells=new Map(),lap=T.pts,m4=new THREE.Matrix4(),q=new THREE.Quaternion(),sc=new THREE.Vector3(),p=new THREE.Vector3(),up=new THREE.Vector3(0,1,0),col=new THREE.Color();own.push(mt);
  let seed=12345;const rnd=()=>(seed=(seed*16807)%2147483647)/2147483647;let cx=0,cz=0;for(const a of lap){cx+=a[0]/lap.length;cz+=a[1]/lap.length}
  for(let i=0;i<n;i++){const x=A[i*5]/8,z=A[i*5+1]/8,y=A[i*5+2]/32,h=A[i*5+3]/64,kk=A[i*5+4],e=kk>7,k=kk&7,X=sp[k],s=h/X.H,far=Math.hypot(x-cx,z-cz)>1500,K=far?900:260;
    const v=rnd(),w=rnd(),t=TINT[k];col.setRGB((.72+v*.42)*(1+w*.16)*t[0],(.78+v*.34)*t[1],(.88+v*.30-w*.16)*t[2]);
    const id=(far?'f':'n')+Math.floor(x/K)+','+Math.floor(z/K);let c=cells.get(id);if(!c)cells.set(id,c={t:[],k:[],c:[],lo:[1e9,1e9,1e9],hi:[-1e9,-1e9,-1e9]});
    c.t.push(x,y-.25,z,s);c.k.push(kk);c.c.push(col.r,col.g,col.b);const r=h*.6;[x,y,z].forEach((a,j)=>{c.lo[j]=Math.min(c.lo[j],a-(j===1?1:r));c.hi[j]=Math.max(c.hi[j],a+(j===1?h*1.1:r))});
    if(e){const sw=s*(.92+rnd()*.24);q.setFromAxisAngle(up,rnd()*6.283);m4.compose(p.set(x,y-.2,z),q,sc.set(sw,s,sw));X.list.push({m:m4.clone(),c:col.clone(),x,z})}}
  const base=new THREE.PlaneGeometry(1,1).translate(0,.5,0);
  for(const c of cells.values()){const G=new THREE.InstancedBufferGeometry();G.index=base.index;for(const a of['position','normal','uv'])G.setAttribute(a,base.attributes[a]);
    G.instanceCount=c.k.length;G.setAttribute('aT',new THREE.InstancedBufferAttribute(new Float32Array(c.t),4));G.setAttribute('aK',new THREE.InstancedBufferAttribute(new Float32Array(c.k),1));G.setAttribute('color',new THREE.InstancedBufferAttribute(new Float32Array(c.c),3));
    const b=new THREE.Box3(new THREE.Vector3(...c.lo),new THREE.Vector3(...c.hi));G.boundingBox=b;G.boundingSphere=b.getBoundingSphere(new THREE.Sphere());
    const m=new THREE.Mesh(G,mt);m.userData.shadowSet=true;m.userData.mid=G.boundingSphere.center;g.add(m);own.push(G)}
  mt.vertexColors=true;
  const near=[];
  for(const X of sp){const xf=X.list;if(!xf.length)continue;
    for(const l of[0,1]){const N=Math.min(xf.length,1400),tr=new THREE.InstancedMesh(X.G['trunk'+l],X.trunk[l],N),lv=new THREE.InstancedMesh(X.G['leaves'+l],X.leaves[l],N);lv.instanceMatrix=tr.instanceMatrix;
      lv.instanceColor=new THREE.InstancedBufferAttribute(new Float32Array(N*3),3);for(const a of[tr.instanceMatrix,lv.instanceColor])a.setUsage(THREE.DynamicDrawUsage);
      for(const m of[tr,lv]){m.frustumCulled=false;m.castShadow=m.receiveShadow=true;m.userData.shadowSet=true;m.count=0;g.add(m)}
      lv.customDepthMaterial=X.depth[l];tr.customDepthMaterial=X.tdepth[l];near.push({xf,l,tr,lv,N})}}
  if(T.info.env.mist){const M=buildMist(A,T,T.info.env.mist);g.add(M.mesh);own.push(M)}
  const cam=new THREE.Vector3(),fw=new THREE.Vector3();
  const before=(r,s,camera)=>{if(!g.parent||!camera.isPerspectiveCamera)return;const small=camera.far<=700;   // small: the mirror, pictures only
    cam.setFromMatrixPosition(camera.matrixWorld);U.uCam.value.copy(cam);U.uT.value=performance.now()/1000%3600;
    const R=small?0:treeOpts.range??R0[quality.level]??64,N=Math.min(R,treeOpts.range??N0[quality.level]??22);U.uR.value=R;U.uN.value=N;
    camera.getWorldDirection(fw);const fl=Math.hypot(fw.x,fw.z),cull=fl>.8,fx=fw.x/(fl||1),fz=fw.z/(fl||1),tn=Math.tan(camera.fov*Math.PI/360)*Math.max(1,camera.aspect)*1.15;
    for(const q of near){const A=q.tr.instanceMatrix,M=A.array,C=q.lv.instanceColor.array,r0=q.l?N*N:-1,r1=q.l?R*R:N*N;let n=0;
      if(r1>r0&&R>0)for(const t of q.xf){const dx=t.x-cam.x,dz=t.z-cam.z,d=dx*dx+dz*dz;if(d<=r0||d>r1||n>=q.N)continue;
        if(cull&&d>1600){const al=dx*fx+dz*fz;if(al<-12||Math.abs(dz*fx-dx*fz)>(al+12)*tn+12)continue}
        t.m.toArray(M,n*16);C[n*3]=t.c.r;C[n*3+1]=t.c.g;C[n*3+2]=t.c.b;n++}
      q.tr.count=q.lv.count=n;q.tr.visible=q.lv.visible=n>0;
      if(n)for(const[b,k]of[[A,16],[q.lv.instanceColor,3]]){b.clearUpdateRanges();b.addUpdateRange(0,n*k);b.needsUpdate=true}}};
  scene.onBeforeRender=before;
  return{group:g,count:n,dispose(){if(scene.onBeforeRender===before)scene.onBeforeRender=()=>{};for(const o of own)o.dispose();base.dispose();for(const X of sp)for(const o of[X.leaf,...X.trunk,...X.leaves,...X.depth,...X.tdepth,...['trunk0','trunk1','leaves0','leaves1'].map(k=>X.G[k])])o.dispose()}}}
