// Driver figures built by tools/blender_menu_driver.py (driver.glb: cap + helmet under the arm; podium.glb: helmet on).
// One material per part; the suit's panels / piping and the helmet's visor / stripe are drawn per pixel from the vertex
// attribute 'livery' (R side factor, G helmet front, B helmet height, A baked AO), so the edges are smooth. Team colours:
// suit base = team colour, side panels / collar / belt = team accent, piping + sponsor text = black or white (whichever reads),
// helmet = driver's colour with an accent stripe; team badge texture on 'TeamLogo'.
import * as THREE from 'three';
import{GLTFLoader}from'../../lib/addons/loaders/GLTFLoader.js';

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
