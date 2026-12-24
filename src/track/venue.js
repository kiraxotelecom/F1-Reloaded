// Own-built circuits (JSON model.whole: ground, water and buildings are all in the model). Yas Marina so far:
//  - day and night colours of every material (night = as built in the model, day = the table below)
//  - night floodlights without real lights: a map of how much lamp light reaches each spot of ground (made from the masts'
//    places and aims), which scales the one flood light in every material: bright track, dark desert, pools of light between
//  - fine asphalt grain on the painted run-off
//  - palms, yachts and masts drawn as copies, in blocks that are skipped when out of sight
import * as THREE from 'three';

// c colour, gain / add on the picture, glow light given off (0 when not listed), r roughness, a opacity, flat: no picture
const DAY={boards:{gain:[1.5,1.5,1.5]},seats:{gain:[.6,.6,.62]},runoff_blue:{c:[0,.4,.42]},runoff_dark:{c:[.128,.124,.12]},paving:{gain:[1.1,1.08,1.05],add:[.07,.069,.067]},sand:{gain:[.7,.7,.75],add:[.4,.32,.215]},grass:{gain:[1.6,1.1,1.2],add:[.03,.06,.006]},concrete:{c:[.5,.49,.47]},line:{c:[.85,.85,.84]},
  water:{c:[.004,.085,.1],r:.12},canopy:{c:[.86,.82,.74]},roof:{c:[.4,.39,.37]},city:{gain:[1.7,1.7,1.65],add:[.05,.075,.085]},hotel_rooms:{gain:[1.2,1.2,1.2],add:[.02,.085,.1],r:.15},pit_glass:{gain:[1.6,1.6,1.6],add:[.03,.06,.07]},garages:{glow:.25},
  led_panes:{c:[.5,.72,.68],flat:1,a:.9,r:.15},led_nodes:{c:[.7,.74,.74],flat:1},white_shell:{c:[.82,.82,.81]},pod_window:{c:[.03,.06,.07]},violet_mast:{c:[.42,.43,.45]},tower_crown:{c:[.5,.42,.33]},street:{c:[.2,.19,.18]},pier:{c:[.36,.29,.21]},frond:{gain:[3.4,3.5,2.8],add:[.012,.02,.004]},trunk:{c:[.28,.2,.13]}};
// night: only what looks different under the game's lights from the model's own picture
const NIGHT={led_panes:{a:.9},violet_mast:{glow:.3},canopy:{c:[.56,.51,.62]},seats:{gain:[.55,.55,.6]}};
// flat layers a few cm apart, seen from far away: which one wins (higher = on top)
const LAYER={sand:-3,grass:-2,street:1,line:2},GRAIN={runoff_blue:1,runoff_dark:1,paving:1,street:1};
const FL=1.6;   // brightest value the light map can hold

// lamp light on the ground, 1 = the usual level on the track
function floodMap(T){const S=512,pad=220,b=T.bounds,x0=b.minx-pad,z0=b.miny-pad,W=Math.max(b.maxx-b.minx,b.maxy-b.miny)+2*pad,c=W/S,E=new Float32Array(S*S),A=new Float32Array(S*S),R=130,h=26;
  for(const[x,z,ax,az,k]of T.model.masts||[]){const L=Math.hypot(ax-x,az-z,h),dx=(ax-x)/L,dz=(az-z)/L,dy=h/L;
    for(let j=Math.max(0,(z-R-z0)/c|0);j<Math.min(S,(z+R-z0)/c);j++)for(let i=Math.max(0,(x-R-x0)/c|0);i<Math.min(S,(x+R-x0)/c);i++){const px=x0+(i+.5)*c-x,pz=z0+(j+.5)*c-z,d2=px*px+pz*pz+h*h,d=Math.sqrt(d2);if(d2>R*R)continue;
      const cs=(px*dx+pz*dz+h*dy)/d,q=Math.max(0,Math.min(1,(cs-.42)/.4));E[j*S+i]+=k*q*q*(3-2*q)*h/(d2*d)*1e3}}
  const cell=(x,z)=>Math.min(S-1,Math.max(0,(z-z0)/c|0))*S+Math.min(S-1,Math.max(0,(x-x0)/c|0));
  const on=T.pts.map(p=>E[cell(p[0],p[1])]).sort((a,b)=>a-b),mid=on[on.length>>1]||1,r=Math.ceil(46/c);
  T.pts.forEach((p,n)=>{const i0=(p[0]-x0)/c|0,j0=(p[1]-z0)/c|0;for(let j=j0-r;j<=j0+r;j++)for(let i=i0-r;i<=i0+r;i++){if(i<0||j<0||i>=S||j>=S)continue;const d=Math.hypot(x0+(i+.5)*c-p[0],z0+(j+.5)*c-p[1]),v=Math.max(0,Math.min(1,(46-d)/34));if(v>A[j*S+i])A[j*S+i]=v}});
  const D=new Uint8Array(S*S);for(let k=0;k<D.length;k++){const e=E[k]/mid;D[k]=255*Math.min(1,Math.max(e/(1+.35*e)*1.35,.82*A[k])/FL)}
  const t=new THREE.DataTexture(D,S,S,THREE.RedFormat);t.magFilter=t.minFilter=THREE.LinearFilter;t.unpackAlignment=1;t.needsUpdate=true;
  return{t,box:new THREE.Vector3(x0,z0,1/W)}}

function patch(mt,o,U,night){
  const own=Object.prototype.hasOwnProperty.call(mt,'customProgramCacheKey'),was=own?mt.customProgramCacheKey:null,prev=own||Object.prototype.hasOwnProperty.call(mt,'onBeforeCompile')?mt.onBeforeCompile:null,grain=GRAIN[mt.name]&&U.aCol;
  const G=o.gain&&mt.map?new THREE.Vector3(...o.gain):null,A=G?new THREE.Vector3(...(o.add||[0,0,0])):null;if(!night&&!G&&!grain)return;
  mt.onBeforeCompile=(sh,r)=>{prev&&prev.call(mt,sh,r);Object.assign(sh.uniforms,U.flood,night?{fWet:U.aWet}:{},grain?{gA:U.aCol,gN:U.aNrm,gV:U.aAvg,gW:U.aWet}:{},G?{vGain:{value:G},vAdd:{value:A}}:{});
    sh.vertexShader=sh.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 vFW;').replace('#include <project_vertex>','#include <project_vertex>\n{vec4 fw=vec4(transformed,1.);\n#ifdef USE_INSTANCING\nfw=instanceMatrix*fw;\n#endif\nvFW=(modelMatrix*fw).xyz;}');
    let f=sh.fragmentShader.replace('#include <common>',`#include <common>\nvarying vec3 vFW;${night?'uniform sampler2D fMap;uniform vec3 fBox,fAmb;uniform float fWet;':''}${grain?'uniform sampler2D gA,gN;uniform float gV,gW;':''}${G?'uniform vec3 vGain,vAdd;':''}`);
    if(G)f=f.replace('#include <map_fragment>','#include <map_fragment>\ndiffuseColor.rgb=diffuseColor.rgb*vGain+vAdd;');
    if(grain)f=f.replace('#include <color_fragment>',`#include <color_fragment>
  {float n=dot(texture2D(gA,vFW.xz/1.6).rgb+texture2D(gA,vFW.xz/4.3+.53).rgb,vec3(.15,.295,.055))/gV,b=texture2D(gA,vFW.xz/37.+.2).g/gV;diffuseColor.rgb*=mix(1.,n,.5)*(.82+.18*b)*(1.-.4*gW);}`)
      .replace('#include <roughnessmap_fragment>','#include <roughnessmap_fragment>\nroughnessFactor=mix(max(roughnessFactor,.8),.25,gW);')
      .replace('#include <normal_fragment_maps>','#include <normal_fragment_maps>\n{vec3 tn=texture2D(gN,vFW.xz/1.6).xyz*2.-1.;normal=normalize(normal+(viewMatrix*vec4(tn.x*.45*(1.-gW),0.,-tn.y*.45*(1.-gW),0.)).xyz);}');
    if(night)f=f.replace('#include <lights_physical_fragment>',`#include <lights_physical_fragment>
  vec2 fq=(vFW.xz-fBox.xy)*fBox.z;float floodK=texture2D(fMap,fq).r*${FL.toFixed(2)}*step(abs(fq.x-.5),.5)*step(abs(fq.y-.5),.5)*(1.-smoothstep(16.,44.,vFW.y)*.9)*smoothstep(-6.,-1.,vFW.y);`)
      .replace('#include <lights_fragment_begin>',THREE.ShaderChunk.lights_fragment_begin.replace('getDirectionalLightInfo( directionalLight, directLight );','getDirectionalLightInfo( directionalLight, directLight );\n\t\tdirectLight.color*=floodK;'))
      // wet ground at night: it mirrors the dark sky and a trace of the lamps; the reflection map's own lamps (for the cars) made white patches
      .replace('#include <lights_fragment_maps>','#include <lights_fragment_maps>\n#if defined( RE_IndirectDiffuse )\nirradiance+=fAmb*floodK;\n#endif\n#if defined( RE_IndirectSpecular )\n{float up=smoothstep(.85,.98,inverseTransformDirection(normal,viewMatrix).y)*smoothstep(.02,.3,fWet);radiance=mix(radiance,radiance*.07+vec3(.012,.017,.034),up);}\n#endif');
    sh.fragmentShader=f};
  const key=(night?'N':'D')+(G?'g':'')+(grain?'a':'');mt.customProgramCacheKey=()=>(was?was.call(mt):prev?prev.toString():'')+'|venue2'+key;mt.needsUpdate=true}

// copies of one thing, in blocks of ground so far ones are skipped
function copies(root,T){const g=new THREE.Group();g.name='copies';const q=new THREE.Quaternion(),up=new THREE.Vector3(0,1,0),M=new THREE.Matrix4(),B=280;root.updateMatrixWorld(true);
  for(const[name,L]of Object.entries(T.model.inst||{})){const node=root.children.find(o=>new RegExp('^'+name+'\\d*$').test(o.name));if(!node){console.warn('no',name);continue}
    const parts=[];node.traverse(o=>{if(o.isMesh)parts.push(o)});node.parent.remove(node);const by=new Map();for(const p of L){const k=Math.floor(p[0]/B)+','+Math.floor(p[2]/B);(by.get(k)||by.set(k,[]).get(k)).push(p)}
    for(const P of by.values())for(const m of parts){const I=new THREE.InstancedMesh(m.geometry,m.material,P.length);P.forEach((p,i)=>{q.setFromAxisAngle(up,p[3]);I.setMatrixAt(i,M.compose(new THREE.Vector3(p[0],p[1],p[2]),q,new THREE.Vector3(p[4],p[4],p[4])))});I.computeBoundingSphere();I.computeBoundingBox&&I.computeBoundingBox();g.add(I)}}
  return g}

// group: the circuit's root; UA: the asphalt pictures (realism.js); extra: other groups whose materials take the lamp light
export function dressVenue(T,root,UA,extra=[]){
  const night=!!T.info.env.night,own=[],fm=night?floodMap(T):null,U={aCol:UA.aCol,aNrm:UA.aNrm,aAvg:UA.aAvg,aWet:UA.aWet,flood:night?{fMap:{value:fm.t},fBox:{value:fm.box},fAmb:{value:new THREE.Color(...(T.info.env.floodAmb||[.5,.52,.56]))}}:{}};if(fm)own.push(fm.t);
  root.add(copies(root,T));const done=new Set();
  const dress=o=>{if(!o.isMesh)return;const m=o.material;if(!m.isMeshStandardMaterial)return;const n=m.name,L=LAYER[n];
    o.receiveShadow=true;if(night||L!=null||/^(fence|led_panes|water)$/.test(n))o.castShadow=false;else if(!T.model.road.includes(o.name))o.castShadow=o.castShadow!==false;
    if(done.has(m))return;done.add(m);const d=(night?NIGHT:DAY)[n]||{};
    if(!night||d.glow!=null)m.emissiveIntensity=d.glow||0;{if(d.flat){m.map=null;m.emissiveMap=null}if(d.c)m.color.setRGB(...d.c);if(d.r!=null)m.roughness=d.r;if(d.a!=null)m.opacity=d.a}
    if(L!=null){m.polygonOffset=true;m.polygonOffsetFactor=-L;m.polygonOffsetUnits=-4*L}
    if(night&&n==='water'){m.envMapIntensity=.01;m.emissive.setRGB(.003,.010,.019);m.emissiveIntensity=1}   // the reflection map's lamps are for the cars: on flat water they were white squares
    if(n==='frond'){m.transparent=false;m.depthWrite=true;m.alphaTest=.4;m.polygonOffset=false;m.side=THREE.DoubleSide}
    if(n==='fence'||n==='led_panes')m.polygonOffset=false;
    if(m.map)m.map.anisotropy=8;
    patch(m,d,U,night)};
  root.traverse(dress);for(const g of extra)g&&g.traverse(dress);
  return{dispose(){own.forEach(o=>o.dispose())}}}
