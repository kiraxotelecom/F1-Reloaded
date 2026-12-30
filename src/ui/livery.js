// Driver figures built by tools/blender_menu_driver.py (driver.glb: cap + helmet under the arm; podium.glb: helmet on).
// One material per part; the suit's panels / piping and the helmet's visor / stripe are drawn per pixel from the vertex
// attribute 'livery' (R side factor, G helmet front, B helmet height, A baked AO), so the edges are smooth. Team colours:
// suit base = team colour, side panels / collar / belt = team accent, piping + sponsor text = black or white (whichever reads),
// helmet = driver's colour with an accent stripe; team badge texture on 'TeamLogo'.
import * as THREE from 'three';
import{GLTFLoader}from'../../lib/addons/loaders/GLTFLoader.js';
import{team as teamData}from'../data/teams.js';
import{LOOKS,GLOVES2}from'../data/looks.js';
import{DIR as V3,lookOf,helmetOf,tex as tex3,panels,suitAtlas,decalMaterial,dressHelmet,capBadge,preload}from'../drivers/kit.js';
import{unpackHair}from'../drivers/hairpack.js';

const FRAG={
  suit:`float s=vColor.r;   // side panels, collar ring and belt are all encoded in R by the Blender script
    float panel=smoothstep(0.665,0.69,s),pipe=smoothstep(0.585,0.605,s)*(1.0-smoothstep(0.655,0.675,s));
    vec3 col=mix(uBase,uPanel,panel);col=mix(col,uPipe,pipe);
    diffuseColor.rgb=col*vColor.a;`,
  helmet:`float hb=vColor.b*2.0-1.0-0.02;
    float visor=smoothstep(0.30,0.40,vColor.g)*(1.0-smoothstep(0.21,0.25,abs(hb)));
    float stripe=1.0-smoothstep(0.025,0.045,abs(abs(hb)-0.32));
    vec3 col=mix(uHelmet,uAcc,stripe);col=mix(col,vec3(0.012),visor);gVisor=visor;
    diffuseColor.rgb=col*vColor.a;`,
  ao:`diffuseColor.rgb*=vColor.a;`};
function livery(mt,kind,U){
  mt.vertexColors=true;mt.onBeforeCompile=sh=>{Object.assign(sh.uniforms,U);
    sh.vertexShader=sh.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 vObjPos;').replace('#include <begin_vertex>','#include <begin_vertex>\nvObjPos=position;');
    sh.fragmentShader=sh.fragmentShader.replace('#include <common>','#include <common>\nvarying vec3 vObjPos;uniform vec3 uBase,uPanel,uPipe,uHelmet,uAcc;float gVisor=0.0;')
      .replace('#include <color_fragment>',FRAG[kind])
      .replace('#include <roughnessmap_fragment>','#include <roughnessmap_fragment>\nroughnessFactor=mix(roughnessFactor,0.04,gVisor);')
      .replace('#include <metalnessmap_fragment>','#include <metalnessmap_fragment>\nmetalnessFactor=mix(metalnessFactor,0.7,gVisor);')};
  mt.customProgramCacheKey=()=>'livery_'+kind;
}
const files=new Map();
const loadGLB=url=>files.get(url)||(files.set(url,new GLTFLoader().loadAsync(url).then(g=>g.scene)),files.get(url));
const SRGB=THREE.SRGBColorSpace;

// A fresh figure (own materials and uniforms), 1.75 m tall, feet at y=0, centred. own: array collecting disposables.
export async function loadFigure(url,own=[]){
  const m=(await loadGLB(url)).clone(true);
  const box=new THREE.Box3().setFromObject(m),sz=box.getSize(new THREE.Vector3()),c=box.getCenter(new THREE.Vector3()),k=1.75/sz.y;
  m.scale.setScalar(k);m.position.set(-c.x*k,-box.min.y*k,-c.z*k);
  const root=new THREE.Group();root.add(m);
  const U={uBase:{value:new THREE.Color()},uPanel:{value:new THREE.Color()},uPipe:{value:new THREE.Color()},uHelmet:{value:new THREE.Color()},uAcc:{value:new THREE.Color()}};
  const mats={};
  m.traverse(o=>{if(!o.isMesh)return;const mt=o.material=o.material.clone();own.push(mt);
    (mats[mt.name]||(mats[mt.name]=[])).push(mt);
    if(mt.name.startsWith('Sponsor')||mt.name==='TeamLogo'){mt.polygonOffset=true;mt.polygonOffsetFactor=-2}
    else if(o.geometry.attributes.color)livery(mt,mt.name==='Suit'?'suit':mt.name==='Helmet'?'helmet':'ao',U)});
  let logoTeam=null;
  const tint=(n,col)=>(mats[n]||[]).forEach(x=>x.color.copy(col));
  const L=c=>{const x=c.clone().convertLinearToSRGB();return 0.2126*x.r+0.7152*x.g+0.0722*x.b};
  function setColours({helmet='#fff',color='#fff',accent='#fff',team=null}){
    const base=new THREE.Color(color),acc=new THREE.Color(accent),light=L(base)>0.55;
    const ink=new THREE.Color(light?'#14161b':'#f4f4f4');                       // reads on the base
    const panel=Math.abs(L(acc)-L(base))<0.12?ink.clone():acc;                    // accent too close to the base -> contrast colour
    const pipe=Math.abs(L(panel)-L(ink))<0.25?new THREE.Color(light?'#f4f4f4':'#14161b'):ink;
    U.uBase.value.copy(base);U.uPanel.value.copy(panel);U.uPipe.value.copy(pipe);U.uHelmet.value.set(helmet);U.uAcc.value.copy(acc);
    ['Cap','Gloves','Boots'].forEach(n=>tint(n,base));tint('SponsorText',ink);
    tint('SponsorAccent',Math.abs(L(acc)-L(base))<0.25?ink:acc);
    if(team&&team!==logoTeam){logoTeam=team;
      new THREE.TextureLoader().load(`assets/ui/teams/${team}.jpg`,t=>{if(logoTeam!==team){t.dispose();return}
        t.colorSpace=SRGB;t.anisotropy=8;own.push(t);(mats.TeamLogo||[]).forEach(x=>{x.map=t;x.color.set('#fff');x.needsUpdate=true})})}
  }
  return{root,setColours,mats};
}

// ---- Driver v2 (tools/driver_v2, assets/drivers/driver_v2.glb + helmet_v2.glb) ----
// Skinned MPFB figure with face morphs; the helmet is a separate GLB attached to a socket (hand or head).
// Livery: the GLB textures carry the default team; masks in assets/drivers/v2_livery (R panel, G piping, B trim)
// recolour suit, gloves, boots and helmet per team. Each figure parses its own copy (skinned meshes can't be clone()d).
const V2='assets/drivers/',bufs=new Map(),texs=new Map();
const buf=url=>bufs.get(url)||(bufs.set(url,fetch(url).then(r=>{if(!r.ok)throw new Error(url+' '+r.status);return r.arrayBuffer()})),bufs.get(url));
const STRANDS=V3+'hair_strands.webp';
const parse=async url=>new GLTFLoader().parseAsync(url.endsWith('.hz')?await unpackHair(...await Promise.all([buf(url),buf(STRANDS)])):(await buf(url)).slice(0),V2);
// the pictures inside a file are the same for every driver: all figures use the first one's, so they go to the graphics card once
const shared=new Map();
function sharePics(g,url){g.scene.traverse(o=>{for(const m of o.isMesh?[].concat(o.material):[])for(const k in m){const t=m[k];if(!t||!t.isTexture)continue;const a=g.parser.associations.get(t);if(!a||a.textures==null)continue;
  const q=[url,a.textures,t.colorSpace,t.channel].join();if(shared.has(q))m[k]=shared.get(q);else shared.set(q,t)}})}
function tex(url,srgb){if(!texs.has(url))texs.set(url,new THREE.TextureLoader().load(url,t=>{t.needsUpdate=true}));
  const t=texs.get(url);t.flipY=false;t.colorSpace=srgb?SRGB:THREE.NoColorSpace;t.anisotropy=8;return t}   // shared, never disposed
function maskLivery(mt,mask,U,dec){
  mt.onBeforeCompile=sh=>{Object.assign(sh.uniforms,U,{uMask:{value:mask}},dec?{uDec:{value:dec}}:{});
    sh.fragmentShader=sh.fragmentShader.replace('#include <common>','#include <common>\nuniform sampler2D uMask;uniform vec3 uP,uS,uA,uT;'+(dec?'uniform sampler2D uDec;':''))
      .replace('#include <map_fragment>',`vec4 lm=texture2D(uMask,vMapUv);vec3 lc=mix(mix(mix(uP,uS,lm.r),uA,lm.g),uT,lm.b);`+
        (dec?`vec4 dc=texture2D(uDec,vMapUv);lc=mix(lc,dc.rgb,dc.a);`:'')+`diffuseColor.rgb*=lc;`)};
  mt.customProgramCacheKey=()=>'livv2'+(dec?'d':'');mt.needsUpdate=true}
function nameTexture(name,col){const c=document.createElement('canvas');c.width=1024;c.height=512;const g=c.getContext('2d');
  const words=name.toUpperCase().split(' '),top=words[0],rest=words.slice(1).join(' ');
  g.textAlign='center';g.textBaseline='middle';g.fillStyle=col.top;
  let s=230;g.font=`900 ${s}px Arial,sans-serif`;while(g.measureText(top).width>960&&s>60){s-=10;g.font=`900 ${s}px Arial,sans-serif`}
  g.fillText(top,512,rest?190:256);
  if(rest){g.fillStyle=col.rest;let r=120;g.font=`700 ${r}px Arial,sans-serif`;while(g.measureText(rest).width>960&&r>40){r-=8;g.font=`700 ${r}px Arial,sans-serif`}g.fillText(rest,512,375)}
  const t=new THREE.CanvasTexture(c);t.colorSpace=SRGB;t.flipY=false;t.anisotropy=8;return t}

// opts.helmet: 'hand' (helmet under the right arm, the default pose), 'head' (worn; cap and hair hidden)
// or 'none' (cap on, arms relaxed: podium).
// look (kit.js helmetOf): a driver with an own helmet but no own figure yet (Kiraxo): the helmet stays on, suit and gloves as in the car.
export async function loadDriverV2(own=[],{helmet='hand',look=null}={}){if(look&&helmet==='none')helmet='head';
  const[d,h]=await Promise.all([parse(V2+'driver_v2.glb'),parse(look?V3+'helmet_v3.glb':V2+'helmet_v2.glb')]);
  const m=d.scene;
  if(helmet!=='hand'){const mx=new THREE.AnimationMixer(m),stand=d.animations.find(a=>a.name==='Stand');if(stand){mx.clipAction(stand).play();mx.update(0)}}
  if(helmet==='head')['DRV_Cap','DRV_HairShells'].forEach(n=>{const o=m.getObjectByName(n);if(o)o.visible=false});
  m.updateMatrixWorld(true);
  const box=new THREE.Box3().setFromObject(m),sz=box.getSize(new THREE.Vector3()),c=box.getCenter(new THREE.Vector3()),k=(look&&look.h||1.75)/sz.y,kw=k*(look&&look.w||1);
  m.scale.set(kw,k,kw);m.position.set(-c.x*kw,-box.min.y*k,-c.z*kw);
  if(helmet!=='none'){const sock=m.getObjectByName(helmet==='head'?'Socket_HelmetHead':'Socket_HelmetHand');(sock||m).add(h.scene)}
  const root=new THREE.Group();root.add(m);
  const C=()=>({value:new THREE.Color()}),kit={uP:C(),uS:C(),uA:C(),uT:C()},glv={uP:C(),uS:C(),uA:C(),uT:C()},boot={uP:kit.uP,uS:kit.uS,uA:kit.uA,uT:{value:new THREE.Color('#d9dadc')}},
    hel={uP:C(),uS:C(),uA:C(),uT:{value:new THREE.Color('#050505')}};
  const MASK={M_Suit:['suit_mask',kit],M_Gloves:['gloves_mask',glv],M_Boots:['boots_mask',boot],M_Helmet:['helmet_mask',hel,'helmet_decals']};
  const mats={},morphs=[];
  root.traverse(o=>{if(!o.isMesh)return;if(o.morphTargetDictionary)morphs.push(o);
    o.material=o.material.clone();own.push(o.material);const mt=o.material;(mats[mt.name]||(mats[mt.name]=[])).push(mt);
    const L=look&&mt.name==='M_Helmet'?null:MASK[mt.name];if(L)maskLivery(mt,tex(`${V2}v2_livery/${L[0]}.png`,false),L[1],L[2]&&tex(`${V2}v2_livery/${L[2]}.png`,true));
    if(mt.name.startsWith('M_Decal_')){mt.polygonOffset=true;mt.polygonOffsetFactor=-2}});
  if(look){await dressHelmet(h.scene,look,own);(mats.M_Skin||[]).forEach(x=>{x.map=null;x.color.set('#14161c');x.roughness=.95;x.needsUpdate=true})}   // a dark balaclava under the helmet
  let logoTeam=null,nameKey='';
  const Lum=c=>{const x=c.clone().convertLinearToSRGB();return 0.2126*x.r+0.7152*x.g+0.0722*x.b};
  function setColours({helmet='#fff',color='#fff',accent='#fff',team=null,name=null,code=null}){
    if(!name&&team)name=teamData(team).name;if(look){color=look.suit;accent=look.panel}
    const base=new THREE.Color(color),acc=new THREE.Color(accent),light=Lum(base)>0.55,ink=new THREE.Color(light?'#14161b':'#f4f4f4');
    const panel=!look&&Math.abs(Lum(acc)-Lum(base))<0.12?ink.clone():acc;
    const pipe=Math.abs(Lum(panel)-Lum(ink))<0.25?new THREE.Color(light?'#f4f4f4':'#14161b'):ink;
    kit.uP.value.copy(base);kit.uS.value.copy(panel);kit.uA.value.copy(pipe);kit.uT.value.set('#14161b');
    const g2=look?look.glove:GLOVES2[code];['uP','uS','uA','uT'].forEach((u,i)=>g2?glv[u].value.set(g2[i]):glv[u].value.copy(kit[u].value));   // second driver: own gloves
    const hc=new THREE.Color(helmet);hel.uP.value.copy(hc);hel.uS.value.copy(Math.abs(Lum(base)-Lum(hc))<0.1?ink:base);
    hel.uA.value.copy(Math.abs(Lum(acc)-Lum(hc))<0.12?pipe:acc);
    (mats.M_Cap||[]).forEach(x=>x.color.copy(base));(mats.M_CapUnder||[]).forEach(x=>x.color.copy(panel));
    if(name&&name!==nameKey){nameKey=name;const t=nameTexture(name,{top:'#'+ink.getHexString(),rest:'#'+(look?ink:panel).getHexString()});own.push(t);
      ['M_Decal_TeamName','M_Decal_TeamNameBack'].forEach(n=>(mats[n]||[]).forEach(x=>{x.map=t;x.needsUpdate=true}))}
    if(team&&team!==logoTeam){logoTeam=team;
      new THREE.TextureLoader().load(`assets/ui/teams/${team}.jpg`,t=>{if(logoTeam!==team){t.dispose();return}
        t.colorSpace=SRGB;t.flipY=false;t.anisotropy=8;own.push(t);
        [...(mats.M_Decal_TeamLogo||[]),...(mats.M_Decal_CapLogo||[])].forEach(x=>{x.map=t;x.transparent=false;x.needsUpdate=true})})}   // chest + cap
  }
  // ARKit face morphs on every mesh that has them (head, lashes, brows, teeth, tongue), e.g. {mouthSmileLeft:0.8}
  function setExpression(e){morphs.forEach(o=>{const D=o.morphTargetDictionary;o.morphTargetInfluences.fill(0);for(const k in e)if(D[k]!==undefined)o.morphTargetInfluences[D[k]]=e[k]})}
  return{root,setColours,setExpression,mats};
}

// ---------- arms: two-bone IK on the driver's skeleton (targets in the figure's own space: +x his left, +z forward) ----------
export function armRig(root){
  const get=n=>root.getObjectByName(n),A={};
  for(const s of['l','r']){const u=get('upperarm_'+s),l=get('lowerarm_'+s),h=get('hand_'+s);if(!u||!l||!h)return null;A[s]={u,l,h}}
  const q1=new THREE.Quaternion(),q2=new THREE.Quaternion(),p1=new THREE.Vector3(),p2=new THREE.Vector3();
  const aim=(bone,child,to)=>{bone.getWorldPosition(p1);child.getWorldPosition(p2);p2.sub(p1).normalize();const d=to.clone().sub(p1).normalize();
    q1.setFromUnitVectors(p2,d);bone.getWorldQuaternion(q2);q1.multiply(q2);bone.parent.getWorldQuaternion(q2).invert();bone.quaternion.copy(q2.multiply(q1));bone.updateMatrixWorld(true)};
  return(side,target,pole)=>{const{u,l,h}=A[side];root.updateWorldMatrix(true,false);
    const S=u.getWorldPosition(new THREE.Vector3()),E=l.getWorldPosition(new THREE.Vector3()),H=h.getWorldPosition(new THREE.Vector3()),a=S.distanceTo(E),b=E.distanceTo(H);
    const T=root.localToWorld(target.clone()),P=root.localToWorld(pole.clone()),d=T.clone().sub(S),L=Math.min(d.length(),(a+b)*0.985);d.normalize();
    const x=(a*a-b*b+L*L)/(2*L),y=Math.sqrt(Math.max(0,a*a-x*x)),n=P.sub(S);n.addScaledVector(d,-n.dot(d)).normalize();
    aim(u,l,S.clone().addScaledVector(d,x).addScaledVector(n,y));aim(l,h,S.clone().addScaledVector(d,L))}}


// ---- Driver v3 (tools/driver_v3, assets/drivers/v3): the individual drivers of data/looks.js on one shared body ----
// Hair is a rigid mesh hung on the head bone; the face is a list of vertex offsets; suit, logos and helmet are painted by drivers/kit.js.
const FACE_BINS=new Map();
const faceBin=code=>{if(!FACE_BINS.has(code)){const q=fetch(`${V3}${code}_face.bin`).then(r=>{if(!r.ok)throw new Error('face '+code);return r.arrayBuffer()});q.catch(()=>FACE_BINS.delete(code));FACE_BINS.set(code,q)}return FACE_BINS.get(code)};
async function applyFace(m,code){
  const b=await faceBin(code),n=new DataView(b).getUint32(0,true),head=JSON.parse(new TextDecoder().decode(new Uint8Array(b,4,n)));let at=4+n;
  for(const[name,prim,count]of head){const o=m.getObjectByName(name),g=(o.isMesh?o:o.children[prim]).geometry,d=new Int16Array(b,at,count*3),q=new Int8Array(b,at+count*6,count*3);at+=count*9;at+=at%2;
    const P=g.attributes.position,N=g.attributes.normal;for(let i=0;i<count*3;i++){P.array[i]+=d[i]*1e-5;N.array[i]+=q[i]/63}P.needsUpdate=N.needsUpdate=true}}
function hairMaterial(mt,col,lit){mt.color.set(col).multiplyScalar(1.9);mt.side=THREE.DoubleSide;mt.transparent=false;mt.alphaTest=0.2;mt.alphaToCoverage=true;
  // soft strand edges must not make the (see-through) menu canvas transparent: keep the alpha already there (hair draws last, see renderOrder)
  mt.blending=THREE.CustomBlending;mt.blendSrc=THREE.OneFactor;mt.blendDst=THREE.ZeroFactor;mt.blendSrcAlpha=THREE.OneFactor;mt.blendDstAlpha=THREE.OneFactor;
  mt.envMapIntensity=0.7;mt.roughness=0.5;mt.metalness=0;
  // mip levels thin the strands out: give the alpha back with distance, or the hair goes bald in the wide shots
  mt.onBeforeCompile=sh=>{sh.fragmentShader=sh.fragmentShader.replace('#include <map_fragment>',`#include <map_fragment>
    {vec2 du=dFdx(vMapUv)*vec2(textureSize(map,0)),dv=dFdy(vMapUv)*vec2(textureSize(map,0));diffuseColor.a*=1.0+max(0.0,0.5*log2(max(dot(du,du),dot(dv,dv))))*0.22;}`)
    .replace('#include <alphatest_fragment>','diffuseColor.a=smoothstep(0.2,0.62,diffuseColor.a);if(diffuseColor.a<0.02)discard;')
    .replace('#include <lights_physical_fragment>','#include <lights_physical_fragment>\nmaterial.specularColor*=0.45;material.specularF90=0.08;');
  // light hair: strands seen from behind keep their outward light direction instead of turning black
  if(lit)sh.fragmentShader=sh.fragmentShader.replace('#include <normal_fragment_begin>','#include <normal_fragment_begin>\nnormal*=faceDirection;')};mt.customProgramCacheKey=()=>lit?'hair4l':'hair4'}
// put another file's skinned mesh in the place of one of the body's (same skeleton, joints matched by name)
function swapSkinned(m,name,from,mat){let a=null,b=null;m.traverse(o=>{if(o.isSkinnedMesh&&(o.name===name||o.parent.name===name))a=o});from.traverse(o=>{if(o.isSkinnedMesh)b=o});
  const ix=b.skeleton.bones.map(q=>Math.max(0,a.skeleton.bones.findIndex(p=>p.name===q.name))),J=b.geometry.attributes.skinIndex;for(let i=0;i<J.array.length;i++)J.array[i]=ix[J.array[i]];a.geometry.dispose();a.geometry=b.geometry;if(mat)a.material=b.material}
// slimmer hips and thighs: suit and logos drawn in between waist and knee (rest pose, y = height in m)
const HIP=[[0.50,1],[0.60,0.96],[0.70,0.91],[0.80,0.875],[0.88,0.875],[0.95,0.91],[1.02,0.955],[1.12,1]];
function slimHips(m,a){m.traverse(o=>{if(!o.isSkinnedMesh||!/^M_(Suit|Decals)$/.test(o.material.name))return;const P=o.geometry.attributes.position,A=P.array;
  for(let i=0;i<A.length;i+=3){const y=A[i+1];if(y<=0.5||y>=1.12||Math.abs(A[i])>0.27)continue;let k=1;while(HIP[k][0]<y)k++;const[y0,s0]=HIP[k-1],[y1,s1]=HIP[k],t=ease01((y-y0)/(y1-y0)),s=1-(1-s0-(s1-s0)*t)*a;A[i]*=s;A[i+2]=0.02+(A[i+2]-0.02)*(1-(1-s)*0.6)}
  P.needsUpdate=true})}
const ease01=t=>t*t*(3-2*t);
async function loadDriverV3(code,own=[],{helmet='hand'}={}){
  const L=lookOf(code),K=L.kit;preload(L);faceBin(L.face);const bare=L.hands&&helmet!=='head',[d,h,hr,dc,hd]=await Promise.all([parse(V3+'driver_v3.glb'),helmet==='none'?null:parse(V3+'helmet_v3.glb'),parse(`${V3}hair_${L.hair}.hz`),K.slots?parse(`${V3}decals_${K.slots}.glb`):null,bare?parse(V3+'hands.glb'):null]),m=d.scene;sharePics(d,'driver');if(hd)sharePics(hd,'hands');sharePics(hr,L.hair);
  if(dc)swapSkinned(m,'DRV_Decals',dc.scene);if(hd)swapSkinned(m,'DRV_Gloves',hd.scene,true);
  if(helmet!=='hand'){const mx=new THREE.AnimationMixer(m),st=d.animations.find(a=>a.name==='Stand');if(st){mx.clipAction(st).play();mx.update(0)}}
  const cap=helmet==='none',by=n=>m.getObjectByName(n);['DRV_Cap','DRV_Decal_CapLogo'].forEach(n=>{const o=by(n);if(o)o.visible=cap});
  if(L.hips)slimHips(m,L.hips);await applyFace(m,L.face);m.updateMatrixWorld(true);
  const box=new THREE.Box3().setFromObject(m),c=box.getCenter(new THREE.Vector3()),k=1.75/(box.max.y-box.min.y)*L.h/1.75;
  m.scale.set(k*L.w,k,k*L.w);m.position.set(-c.x*k*L.w,-box.min.y*k,-c.z*k*L.w);
  // helmet held low on the hip, clear of the chest lettering: move the hand, keep its grip
  if(helmet==='hand'){const o=n=>by(n),h0=o('hand_r'),el=o('lowerarm_r'),ik=armRig(m);if(ik){m.updateMatrixWorld(true);const q=h0.getWorldQuaternion(new THREE.Quaternion()),P=m.worldToLocal(h0.getWorldPosition(new THREE.Vector3())),E=m.worldToLocal(el.getWorldPosition(new THREE.Vector3()));
    P.x-=0.055;P.y-=0.095;P.z-=0.03;E.x-=0.12;E.z-=0.12;ik('r',P,E);h0.quaternion.copy(h0.parent.getWorldQuaternion(new THREE.Quaternion()).invert().multiply(q));m.updateMatrixWorld(true)}}
  // hair: modelled in the body's rest space, so the head bone's inverse bind matrix puts it in place
  if(helmet!=='head'){let sk=null;m.traverse(o=>{if(o.isSkinnedMesh&&!sk)sk=o.skeleton});const i=sk.bones.findIndex(b=>b.name==='head'),g=hr.scene;g.matrixAutoUpdate=false;g.matrix.copy(sk.boneInverses[i]);sk.bones[i].add(g);
    g.traverse(o=>{if(o.isMesh)o.renderOrder=1});const top=g.getObjectByName('Hair_top');if(top)top.visible=!cap}
  if(h){const s=by(helmet==='head'?'Socket_HelmetHead':'Socket_HelmetHand');(s||m).add(h.scene)}
  const root=new THREE.Group();root.add(m);const mats={},morphs=[],[atlas,badge]=await Promise.all([suitAtlas(L),capBadge(L)]);own.push(atlas);
  root.traverse(o=>{if(!o.isMesh)return;o.frustumCulled=false;if(o.morphTargetDictionary)morphs.push(o);const mt=o.material=o.material.clone(),n=mt.name;own.push(mt,o.geometry);(mats[n]||(mats[n]=[])).push(mt);
    if(n==='M_Suit')panels(mt,tex3(`${V3}suit_${K.suit}.png`),K.c);
    else if(n==='M_Gloves')panels(mt,tex3(V2+'v2_livery/gloves_mask.png'),K.gloves);
    else if(n==='M_Boots')panels(mt,tex3(`${V3}boots_${K.bootMask}.png`),K.boots);
    else if(n==='M_Hands'){mt.color.set(L.hands).multiplyScalar(1.35);mt.envMapIntensity=0.8}
    else if(n==='M_Decals')decalMaterial(mt,atlas);
    else if(n==='M_Skin'){mt.map=tex3(`${V3}${L.face}_skin.webp`,true);mt.roughnessMap=tex3(`${V3}${L.face}_orm.webp`);mt.roughness=1;mt.metalness=0;mt.envMapIntensity=0.8}
    else if(n==='M_Eyes'){mt.map=tex3(`${V3}eye_${L.eyes}.webp`,true);mt.color.set(L.eyeTint||'#fff')}
    else if(n==='M_Eyebrows'){mt.color.set(L.brow);if(L.lightBrow){mt.onBeforeCompile=sh=>{sh.fragmentShader=sh.fragmentShader.replace('#include <map_fragment>','#include <map_fragment>\ndiffuseColor.rgb=diffuse;')};mt.customProgramCacheKey=()=>'brow2'}if(L.matteBrow){mt.roughness=1;mt.envMapIntensity=0.15;if('specularIntensity'in mt)mt.specularIntensity=0}}
    else if(n==='M_Hair')hairMaterial(mt,L.hairColor,L.hairLit);
    else if(n==='M_Cap')mt.color.set(K.cap[0]);else if(n==='M_CapUnder')mt.color.set(K.cap[1]);
    else if(n==='M_Decal_CapLogo'){own.push(mt.map=badge);mt.color.set('#fff');mt.transparent=false;mt.polygonOffset=true;mt.polygonOffsetFactor=-2}});
  if(h)await dressHelmet(h.scene,L,own);
  const setExpression=e=>morphs.forEach(o=>{const D=o.morphTargetDictionary;o.morphTargetInfluences.fill(0);for(const x in e)if(D[x]!==undefined&&!(L.calm&&/Smile|jawOpen|Squint/.test(x)))o.morphTargetInfluences[D[x]]=e[x]});
  return{root,setColours(){},setExpression,mats}}

// The driver figure for a screen: shows driver c.code (setColours), on the individual model if there is one, else on the shared v2 figure.
// Resolves once the first driver (opts.code) is ready; later drivers load in the background and swap in.
// everything loadDriver needs for this driver, fetched ahead of time, one file after the other
export async function fetchDriver(code){if(!LOOKS[code])return;const L=lookOf(code),K=L.kit;preload(L);faceBin(L.face);
  for(const f of['driver_v3',K.slots&&`decals_${K.slots}`,L.hands&&'hands'])if(f)await buf(`${V3}${f}.glb`);await buf(`${V3}hair_${L.hair}.hz`);await buf(STRANDS)}
export async function loadDriver(own=[],{code=null,...opts}={}){
  const root=new THREE.Group(),figs=new Map(),key=c=>LOOKS[c]?c:helmetOf(c)?'v2:'+c:'v2';let cur=null,want=null,ex=null;
  const get=k=>{if(!figs.has(k))figs.set(k,(k.startsWith('v2')?loadDriverV2(own,{...opts,look:helmetOf(k.slice(3))}):loadDriverV3(k,own,opts).catch(e=>{console.warn('driver v3, falling back',k,e);return loadDriverV2(own,opts)})).then(f=>{f.root.traverse(o=>{o.frustumCulled=false});return f}));return figs.get(k)};
  const show=(f,c)=>{if(cur&&cur!==f)root.remove(cur.root);cur=f;root.add(f.root);if(c)f.setColours(c);if(ex)f.setExpression(ex)};
  want=key(code);show(await get(want),null);
  return{root,get mats(){return cur.mats},setExpression(e){ex=e;cur.setExpression(e)},
    setColours(c){const k=want=key(c.code);get(k).then(f=>{if(want===k)show(f,c)}).catch(e=>console.warn('driver',e))}}}
