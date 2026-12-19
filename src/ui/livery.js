// Driver figures built by tools/blender_menu_driver.py (driver.glb: cap + helmet under the arm; podium.glb: helmet on).
// One material per part; the suit's panels / piping and the helmet's visor / stripe are drawn per pixel from the vertex
// attribute 'livery' (R side factor, G helmet front, B helmet height, A baked AO), so the edges are smooth. Team colours:
// suit base = team colour, side panels / collar / belt = team accent, piping + sponsor text = black or white (whichever reads),
// helmet = driver's colour with an accent stripe; team badge texture on 'TeamLogo'.
import * as THREE from 'three';
import{GLTFLoader}from'../../lib/addons/loaders/GLTFLoader.js';
import{team as teamData}from'../data/teams.js';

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
const parse=async url=>new GLTFLoader().parseAsync((await buf(url)).slice(0),V2);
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
export async function loadDriverV2(own=[],{helmet='hand'}={}){
  const[d,h]=await Promise.all([parse(V2+'driver_v2.glb'),parse(V2+'helmet_v2.glb')]);
  const m=d.scene;
  if(helmet!=='hand'){const mx=new THREE.AnimationMixer(m),stand=d.animations.find(a=>a.name==='Stand');if(stand){mx.clipAction(stand).play();mx.update(0)}}
  if(helmet==='head')['DRV_Cap','DRV_HairShells'].forEach(n=>{const o=m.getObjectByName(n);if(o)o.visible=false});
  m.updateMatrixWorld(true);
  const box=new THREE.Box3().setFromObject(m),sz=box.getSize(new THREE.Vector3()),c=box.getCenter(new THREE.Vector3()),k=1.75/sz.y;
  m.scale.setScalar(k);m.position.set(-c.x*k,-box.min.y*k,-c.z*k);
  if(helmet!=='none'){const sock=m.getObjectByName(helmet==='head'?'Socket_HelmetHead':'Socket_HelmetHand');(sock||m).add(h.scene)}
  const root=new THREE.Group();root.add(m);
  const C=()=>({value:new THREE.Color()}),kit={uP:C(),uS:C(),uA:C(),uT:C()},boot={uP:kit.uP,uS:kit.uS,uA:kit.uA,uT:{value:new THREE.Color('#d9dadc')}},
    hel={uP:C(),uS:C(),uA:C(),uT:{value:new THREE.Color('#050505')}};
  const MASK={M_Suit:['suit_mask',kit],M_Gloves:['gloves_mask',kit],M_Boots:['boots_mask',boot],M_Helmet:['helmet_mask',hel,'helmet_decals']};
  const mats={},morphs=[];
  root.traverse(o=>{if(!o.isMesh)return;if(o.morphTargetDictionary)morphs.push(o);
    o.material=o.material.clone();own.push(o.material);const mt=o.material;(mats[mt.name]||(mats[mt.name]=[])).push(mt);
    const L=MASK[mt.name];if(L)maskLivery(mt,tex(`${V2}v2_livery/${L[0]}.png`,false),L[1],L[2]&&tex(`${V2}v2_livery/${L[2]}.png`,true));
    if(mt.name.startsWith('M_Decal_')){mt.polygonOffset=true;mt.polygonOffsetFactor=-2}});
  let logoTeam=null,nameKey='';
  const Lum=c=>{const x=c.clone().convertLinearToSRGB();return 0.2126*x.r+0.7152*x.g+0.0722*x.b};
  function setColours({helmet='#fff',color='#fff',accent='#fff',team=null,name=null}){
    if(!name&&team)name=teamData(team).name;
    const base=new THREE.Color(color),acc=new THREE.Color(accent),light=Lum(base)>0.55,ink=new THREE.Color(light?'#14161b':'#f4f4f4');
    const panel=Math.abs(Lum(acc)-Lum(base))<0.12?ink.clone():acc;
    const pipe=Math.abs(Lum(panel)-Lum(ink))<0.25?new THREE.Color(light?'#f4f4f4':'#14161b'):ink;
    kit.uP.value.copy(base);kit.uS.value.copy(panel);kit.uA.value.copy(pipe);kit.uT.value.set('#14161b');
    const hc=new THREE.Color(helmet);hel.uP.value.copy(hc);hel.uS.value.copy(Math.abs(Lum(base)-Lum(hc))<0.1?ink:base);
    hel.uA.value.copy(Math.abs(Lum(acc)-Lum(hc))<0.12?pipe:acc);
    (mats.M_Cap||[]).forEach(x=>x.color.copy(base));(mats.M_CapUnder||[]).forEach(x=>x.color.copy(panel));
    if(name&&name!==nameKey){nameKey=name;const t=nameTexture(name,{top:'#'+ink.getHexString(),rest:'#'+panel.getHexString()});own.push(t);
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
