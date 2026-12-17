// Driver figures built by tools/blender_menu_driver.py (driver.glb: cap + helmet under the arm; podium.glb: helmet on).
// One material per part; the suit's panels / piping and the helmet's visor / stripe are drawn per pixel from the vertex
// attribute 'livery' (R side factor, G helmet front, B helmet height, A baked AO), so the edges are smooth. Team colours:
// base = dark team colour, side panels = team colour, piping + helmet stripe = accent; team badge texture on 'TeamLogo'.
import * as THREE from 'three';
import{GLTFLoader}from'../../lib/addons/loaders/GLTFLoader.js';

const FRAG={
  suit:`float s=vColor.r;
    float panel=smoothstep(0.66,0.70,s),pipe=smoothstep(0.60,0.625,s)*(1.0-smoothstep(0.65,0.675,s));
    float belt=step(0.112,vObjPos.y)*step(vObjPos.y,0.152)*step(abs(vObjPos.x),0.2),collar=step(0.585,vObjPos.y)*step(abs(vObjPos.x),0.11);
    vec3 col=mix(uBase,uPanel,max(panel,max(belt,collar)));col=mix(col,uPipe,pipe*(1.0-belt)*(1.0-collar));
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
  function setColours({helmet='#fff',color='#fff',accent='#fff',team=null}){
    const T=new THREE.Color(color),h=T.getHSL({},SRGB),base=new THREE.Color();
    if(h.l>0.72||h.s<0.12)base.setHSL(0.6,0.12,0.11,SRGB);else base.setHSL(h.h,Math.min(1,h.s*0.85),0.12,SRGB);   // dark base; white/silver teams: charcoal
    U.uBase.value.copy(base);U.uPanel.value.copy(T);U.uPipe.value.set(accent);U.uHelmet.value.set(helmet);U.uAcc.value.set(accent);
    ['Cap','Gloves','Boots'].forEach(n=>tint(n,base));tint('SponsorAccent',T);
    if(team&&team!==logoTeam){logoTeam=team;
      new THREE.TextureLoader().load(`assets/ui/teams/${team}.jpg`,t=>{if(logoTeam!==team){t.dispose();return}
        t.colorSpace=SRGB;t.anisotropy=8;own.push(t);(mats.TeamLogo||[]).forEach(x=>{x.map=t;x.color.set('#fff');x.needsUpdate=true})})}
  }
  return{root,setColours,mats};
}
