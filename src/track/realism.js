// Track realism pass (PLAN Phase 4e), switched on per circuit with info.realism (data/tracks.js).
// Model circuits keep their own textures (lines, grid boxes, logos) and get real surface detail on top:
//  - road meshes (T.model.road): CC0 race asphalt (Poly Haven "asphalt_track") mapped in world space, so it stays sharp
//    and never stretches; colour detail multiplies the model's own colour, plus normal and roughness maps, a slow
//    large-scale variation, and a darker rubbered racing line from the game's line data (per-vertex weight).
//  - kerbs (REAL[id].kerb): built in kerbs.js along the model's flat painted strips.
//  - gravel traps (REAL[id].gravel): CC0 sandy gravel (Poly Haven "sandy_gravel") in world space over the sand colour.
//  - other model surfaces: fine grass detail (Poly Haven "leafy_grass") blended in only where the texture is green.
// Textures: assets/tex/*.jpg (1024 px). Everything is shared per circuit and disposed with the track.
import * as THREE from 'three';
import{plantTrees}from'./trees.js';
import{plantForest}from'./forest.js';
import{buildStartGantry,paintGrid,dropPortal,plantFlags,buildPitEntry,buildBrakeBoards}from'./trackside.js';
import{buildPitFence}from'./pitfence.js';
import{buildPitMouth}from'./pitmouth.js';
import{speedProfile}from'../ai.js';
import{buildKerbs}from'./kerbs.js';
import{dressVenue}from'./venue.js';
import{buildHotel}from'./hotel.js';
import{buildYas}from'./yas.js';
import{buildMonza,paintRunoff}from'./monza.js';
import{fineEdge}from'./reshape.js';
import{smoothLines,traceEdges}from'./lines.js';
import{TURF,turfUniforms,patchTurf,buildBlades}from'./grass.js';

const TEX='assets/tex/';
// per-circuit material names in the model (found with tools in scratch: texture contact sheet + cross-section raycasts)
const REAL={monza:{sites:true,asphalt:{day:[.031,.0335,.0365]},kerbs:{tri:true,green:false},road:['logoansa_80'],kerb:['logoansa_85'],gravel:['logoansa_82'],turf:['logoansa'],trees:['logoansa_10','logoansa_20','logoansa_21','logoansa_22','logoansa_23','logoansa_25'],crowd:['logoansa_37','logoansa_38','logoansa_39']},
  yas_marina:{kerb:['kerb'],kerbs:{green:false,saus:false,bank:true},venue:true,crowd:['seats'],flags:'uae',hotel:true,grass:['grass'],lawn:['grass'],laid:true,asphalt:{day:[.076,.078,.081],night:[.046,.046,.0465]}},
  bahrain:{kerb:['kerb'],kerbs:{green:false,saus:false,bank:true},venue:true,crowd:['seats'],flags:'bahrain',grass:['grass'],lawn:['grass'],laid:true,asphalt:{day:[.073,.074,.076],night:[.041,.0415,.042]}},
  marina_bay:{kerb:['kerb'],kerbs:{green:false,saus:false,bank:true},venue:true,crowd:['seats'],flags:'marina_bay',grass:['grass'],lawn:['grass'],laid:true,asphalt:{day:[.075,.076,.078],night:[.034,.0344,.0353],wet:[.5,-.4]}},
  spa:{forest:'spa_trees',patch:.02,under:['grass'],kerb:['kerb'],kerbs:{green:false,saus:false,bank:true,yellow:true,paths:true},venue:true,crowd:['seats','seats_blue','seats_grey'],flags:'spa',grass:['grass','ground'],lawn:['grass'],laid:'model',gravel:['gravel'],asphalt:{day:[.066,.068,.072],night:[.036,.0365,.0375],wet:[.35,-.4]}},
  mara_de_aris:{forest:'mara_trees',patch:.03,under:['grass'],kerb:['kerb'],kerbs:{green:false,saus:false,bank:true,yellow:true,paths:true},venue:true,crowd:['seats'],flags:'mara_de_aris',grass:['grass','ground'],lawn:['grass'],laid:'model',gravel:['gravel'],asphalt:{day:[.068,.0685,.071],wet:[.35,-.4]}},
  interlagos:{forest:'interlagos_trees',patch:.03,under:['grass'],kerb:['kerb'],kerbs:{green:false,saus:false,bank:true,yellow:'brazil',paths:true},venue:true,crowd:['seats','seats_blue','seats_grey','seats_yellow'],flags:'interlagos',grass:['grass','ground'],lawn:['grass'],laid:'model',gravel:['gravel'],asphalt:{day:[.068,.0685,.071],wet:[.35,-.4]}},
  vegas:{kerb:['kerb'],kerbs:{green:false,saus:false,bank:true,yellow:'cards',paths:true},venue:true,crowd:['seats_night'],flags:'vegas',laid:'model',asphalt:{day:[.064,.0645,.067],night:[.046,.0463,.0474],wet:[.5,-.4]}},
  mexico:{forest:'mexico_trees',patch:.03,under:['grass'],kerb:['kerb'],kerbs:{green:false,saus:false,bank:true,paths:true},venue:true,crowd:['seats','seats_blue','seats_grey','seats_yellow'],flags:'mexico',grass:['grass','ground'],lawn:['grass'],laid:'model',gravel:['gravel'],asphalt:{day:[.064,.0645,.067],wet:[.35,-.4]}}};
const WP_V=['#include <common>','#include <common>\nvarying vec3 vWP;'],WP_W=['#include <worldpos_vertex>','#include <worldpos_vertex>\nvWP=(modelMatrix*vec4(transformed,1.0)).xyz;'];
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

// per-vertex track data for the road meshes (fragment shader turns them into crisp masks):
//  rub   racing-line weight (1 on the line, fading over ~1.3 m)
//  trk   x: distance along the lap (m), y: lateral offset from the centreline (m), z: braking weight (0..1, peaks
//        where cars brake hardest: rubber and skid marks), w: distance to the nearer road edge (m): dust and grit
// info.fineLine: measured from the smooth curve through the 5 m samples, not from the straight pieces: no saw teeth in the marks of tight bends
function onCurve(T,pr,x,z){
  const P=T.pts,M=T.M,a=P[M(pr.i-1)],b=P[pr.i],c=P[M(pr.i+1)],d=P[M(pr.i+2)],bx=(c[0]-a[0])/2,by=(c[1]-a[1])/2,cx=(d[0]-b[0])/2,cy=(d[1]-b[1])/2;let t=pr.t;
  for(let k=0;k<5;k++){const t2=t*t,t3=t2*t,h0=2*t3-3*t2+1,h1=t3-2*t2+t,h2=3*t2-2*t3,h3=t3-t2,g0=6*t2-6*t,g1=3*t2-4*t+1,g3=3*t2-2*t;
    const px=h0*b[0]+h1*bx+h2*c[0]+h3*cx,py=h0*b[1]+h1*by+h2*c[1]+h3*cy,dx=g0*(b[0]-c[0])+g1*bx+g3*cx,dy=g0*(b[1]-c[1])+g1*by+g3*cy,l=Math.hypot(dx,dy);
    pr.s=(-(x-px)*dy+(z-py)*dx)/l;t=Math.max(0,Math.min(1,t+((x-px)*dx+(z-py)*dy)/(l*l)))}
  pr.t=t}
function trackAttrs(T,mesh){
  const pos=mesh.geometry.attributes.position,n=pos.count,rub=new Float32Array(n).fill(T.info.fineLine?1:0),trk=new Float32Array(n*4),td=new Float32Array(n*2),v=new THREE.Vector3();mesh.updateMatrixWorld(true);
  if(!T.__grid){const g=new Map();T.pts.forEach((p,i)=>{const k=(Math.floor(p[0]/20))+','+(Math.floor(p[1]/20));(g.get(k)||g.set(k,[]).get(k)).push(i)});T.__grid=g}
  if(!T.__cum){const c=new Float32Array(T.N);for(let i=1;i<T.N;i++)c[i]=c[i-1]+T.seg[i-1];T.__cum=c;
    const z=speedProfile(T).zone,b=new Float32Array(T.N);   // braking: strongest in the last ~60 m before the corner
    for(let i=0;i<T.N;i++)if(z[i]===2&&z[T.M(i+1)]!==2)for(let k=0;k<24;k++){const j=T.M(i-k);b[j]=Math.max(b[j],1-k/24)}
    for(let i=0;i<T.N;i++)if(z[i]===1)b[i]=Math.max(b[i],0.35);
    const sm=new Float32Array(T.N);for(let i=0;i<T.N;i++){let a=0;for(let k=-3;k<=3;k++)a+=b[T.M(i+k)];sm[i]=a/7}T.__brk=sm}
  const near=(x,z)=>{let best=-1,bd=1e18;const gx=Math.floor(x/20),gz=Math.floor(z/20);
    for(let a=-1;a<=1;a++)for(let b=-1;b<=1;b++){const L=T.__grid.get((gx+a)+','+(gz+b));if(L)for(const i of L){const p=T.pts[i],d=(p[0]-x)**2+(p[1]-z)**2;if(d<bd){bd=d;best=i}}}return best};
  const off=T.line&&T.line.off;
  // visible road height lookup (racing-line bars sit on the real surface): 4 m buckets of road-mesh vertices
  if(!T.__roadPts){const G=new Map();T.__roadPts=G;T.__roadY=(x,z)=>{const gx=Math.floor(x/4),gz=Math.floor(z/4);let w=0,h=0;
    for(let a=-2;a<=2;a++)for(let b=-2;b<=2;b++)for(const q of G.get((gx+a)+','+(gz+b))||[]){const d=Math.hypot(q[0]-x,q[2]-z),k=1/(d*d+0.05);w+=k;h+=k*q[1]}return w?h/w:null}}
  for(let k=0;k<n;k++){v.fromBufferAttribute(pos,k).applyMatrix4(mesh.matrixWorld);const kk=Math.floor(v.x/4)+','+Math.floor(v.z/4);(T.__roadPts.get(kk)||T.__roadPts.set(kk,[]).get(kk)).push([v.x,v.y,v.z])}
  for(let k=0;k<n;k++){v.fromBufferAttribute(pos,k).applyMatrix4(mesh.matrixWorld);const i=near(v.x,v.z);if(i<0||!off)continue;
    const pr=T.project(v.x,v.z,i);if(T.info.fineLine)onCurve(T,pr,v.x,v.z);const lo=off[pr.i],d=pr.s-(T.info.fineLine?lo+(off[T.M(pr.i+1)]-lo)*pr.t:lo);rub[k]=T.info.fineLine?Math.max(0,Math.min(1,.5+d/16)):Math.exp(-(d*d)/(2*1.3*1.3));
    trk[k*4]=T.__cum[pr.i]+pr.t*T.seg[pr.i];trk[k*4+1]=pr.s;trk[k*4+2]=T.__brk[pr.i];trk[k*4+3]=pr.s<0?pr.wl+pr.s:pr.wr-pr.s;const an=T.ang(pr.i);td[k*2]=Math.cos(an);td[k*2+1]=Math.sin(an)}
  mesh.geometry.setAttribute('rub',new THREE.BufferAttribute(rub,1));mesh.geometry.setAttribute('trk',new THREE.BufferAttribute(trk,4));mesh.geometry.setAttribute('tdir',new THREE.BufferAttribute(td,2));
}

// Race asphalt (PLAN Phase M stage 3): the model's own colour is kept only for its paint (white lines, grid boxes);
// everything else becomes light-grey race asphalt in world space (1.6 m tiles of a 2K CC0 scan) with:
//  a darker, smoother rubbered racing line; braking zones with heavy rubber and tyre streaks along the lap;
//  dust and grit near the edges; resurfaced patches with crisp seams; slow large-scale tone variation.
const ASPHALT=[0.074,0.076,0.08];   // linear base colour: mid-dark grey (the midday benchmark light washed the lighter one out)
function patchRoad(mt,U){
  mt.onBeforeCompile=sh=>{Object.assign(sh.uniforms,U);
    sh.vertexShader=sh.vertexShader.replace('#include <common>','#include <common>\nattribute float rub;attribute vec4 trk;varying float vRub;varying vec4 vTrk;varying vec3 vWP;')
      .replace('#include <worldpos_vertex>','#include <worldpos_vertex>\nvWP=(modelMatrix*vec4(transformed,1.0)).xyz;vRub=rub;vTrk=trk;');
    sh.fragmentShader=sh.fragmentShader.replace('#include <common>',`#include <common>
uniform sampler2D aCol,aNrm,aRgh;uniform float aAvg,aWet,aDry;varying float vRub;varying vec4 vTrk;varying vec3 vWP;
${U.uTar?'#define RIM\n':''}${U.tEdge?TURF:''}
float h21(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}`)
      .replace('#include <map_fragment>',`#include <map_fragment>
  float lb=dot(diffuseColor.rgb,vec3(0.2126,0.7152,0.0722)),kRub=${U.fine?'exp(-(vRub-.5)*(vRub-.5)*75.7)':'vRub'};
  ${U.uTar?'float dE=edgeD(vWP.xz);':''}
  float paint=smoothstep(0.17,0.26,lb)+smoothstep(0.05,0.1,diffuseColor.r-diffuseColor.b)*step(0.12,lb);   // the model's white / yellow paint
  ${U.uTar?'paint*=dE<0.?step(dE,-.6)*clamp(step(5535.,vTrk.x)+step(vTrk.x,45.),0.,1.):smoothstep(2.4,2.6,dE);':''}   // the edge lines are drawn anew; old lines across the road go, the grid stays
  vec2 auv=vWP.xz/1.6;vec3 det=(texture2D(aCol,auv).rgb+texture2D(aCol,vWP.xz/4.3+0.53).rgb)*0.5/aAvg;   // two scales: no repeating blotches
  det=mix(vec3(dot(det,vec3(0.2126,0.7152,0.0722))),det,0.35);
  float big=texture2D(aCol,vWP.xz/71.0+0.37).g/aAvg,mid=texture2D(aCol,vWP.xz/13.0+0.71).g/aAvg;
  vec3 asp=vec3(${(U.asphalt?U.asphalt.value:ASPHALT).join(',')})*mix(vec3(1.0),det,0.5)*(0.9+0.1*big)*(0.95+0.05*mid);
  // resurfaced patches: 30-50 m blocks across part of the width, slightly darker and finer, crisp seams
  {float cell=floor(vTrk.x/41.0),r=h21(vec2(cell,3.1));float x0=fract(vTrk.x/41.0);
   float lo=-6.0+h21(vec2(cell,7.7))*6.0,hi=lo+3.5+h21(vec2(cell,9.3))*6.0;
   float inP=step(0.62,r)*step(0.1,x0)*step(x0,0.1+0.25+0.5*h21(vec2(cell,1.9)))*step(lo,vTrk.y)*step(vTrk.y,hi);
   asp*=1.0-${U.patchK?U.patchK.value.toFixed(3):'0.13'}*inP;}
  // rubber: the racing line, much heavier where cars brake, with streaks along the lap (two tyre tracks)
  float sideM=${U.fine?'(vRub-.5)*16.':'vTrk.y'};   // the tyre tracks run along the line
  float streak=texture2D(aCol,vec2(sideM*0.9,vTrk.x*0.011)).g/aAvg;float tyres=smoothstep(0.25,0.95,abs(sin((sideM${U.fine?'+.8':''})*1.96)));
  float rubber=kRub*(0.3+0.36*vTrk.z)+kRub*vTrk.z*tyres*smoothstep(0.85,1.25,streak)*0.35;
  asp*=1.0-clamp(rubber,0.0,0.7);
  // edges: dust, grit and marbles (lighter, warmer)
  float dust=(1.0-smoothstep(0.2,1.8,vTrk.w))*(0.55+0.45*texture2D(aCol,vWP.xz/4.0+0.2).r/aAvg);
  asp=mix(asp,asp*${U.uTar?'vec3(1.10,1.08,1.04)':'vec3(1.22,1.17,1.08)'},clamp(dust,0.0,1.0)*0.7);
  diffuseColor.rgb=mix(asp,diffuseColor.rgb*0.82*mix(vec3(1.0),det,0.3),clamp(paint,0.0,1.0));   // paint is never pure white
  ${U.uTar?'':U.tEdge?`{float out0=edgeD(vWP.xz),olive=smoothstep(.02,.06,diffuseColor.r-diffuseColor.b)*step(-.4,out0);   // past the road edge: tarmac crumbles into soil, then grass
   float cr=max(olive,smoothstep(.75,1.05,out0+(gLum(vWP.xz/2.9)-1.)*.5)*(1.-clamp(paint,0.,1.)));
   vec3 gd=mix(turf(vWP.xz,out0),soil(vWP.xz),worn(vWP.xz,out0));diffuseColor.rgb=mix(diffuseColor.rgb,gd,cr*(1.-smoothstep(1.6,2.,out0)));}`:''}
  // weather: wet asphalt is darker (wetK: a circuit's own [wet, pool] change), the line dries first; water stands in the low spots and towards the edges
  float wet=aWet*(1.0-aDry*kRub),pool=0.0;
  if(aWet>0.0){vec2 w=vWP.xz;float lo=0.5+0.25*(sin(w.x*0.31+sin(w.y*0.23)*1.7)+sin(w.y*0.37+sin(w.x*0.19+1.3)*1.9))+0.12*sin(w.x*0.9+w.y*0.7+sin(w.y*1.3));   // smooth hollows, metres across
    pool=smoothstep(0.60,0.20,lo+0.12*kRub-0.25*(1.0-smoothstep(0.3,2.6,vTrk.w)))*smoothstep(0.2,0.8,wet);}
  diffuseColor.rgb*=${U.wetDay?'mix(1.0-0.45*wet-0.25*pool,1.0+0.45*wet-0.35*pool,smoothstep(.6,1.,aWet))':U.wetK?`1.0+${U.wetK.value.map(k=>k.toFixed(3)).join('*wet+')}*pool`:'1.0-0.45*wet-0.25*pool'};`)
      .replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
  roughnessFactor=clamp(texture2D(aRgh,auv).g*1.02+0.12-0.12*kRub*(0.5+0.5*vTrk.z),0.6,1.0);   // matte: no bright sun sheen on dry tarmac
  roughnessFactor=mix(mix(roughnessFactor,0.30,wet),0.05,pool);                    // wet = glossy, standing water mirrors the sky`)
      .replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
  {vec3 tn=texture2D(aNrm,auv).xyz*2.0-1.0;tn.xy*=(1.0-0.45*kRub)*(1.0-0.55*wet)*(1.0-0.95*pool);vec3 wn=normalize(vec3(tn.x,tn.z,-tn.y));   // tangent space -> world (flat ground); the line is polished
   normal=normalize(mix(normal,normalize((viewMatrix*vec4(wn,0.0)).xyz),0.85));}`)};
  // a film of water reflects like glass, whatever the dry material does
  const wetSpec=sh=>{sh.fragmentShader=sh.fragmentShader.replace('#include <lights_physical_fragment>','#include <lights_physical_fragment>\n  material.specularF90=mix(material.specularF90,1.0,wet);material.specularColor=mix(material.specularColor,vec3(0.04),wet);')};
  const base=mt.onBeforeCompile;mt.onBeforeCompile=sh=>{base(sh);wetSpec(sh)};
  mt.customProgramCacheKey=()=>'road-real4'+(U.uTar?'r':U.tEdge?'n':'')+(U.asphalt?U.asphalt.value.join():'')+(U.wetK?U.wetK.value.join():'')+(U.wetDay?'d':'')+(U.patchK?'p'+U.patchK.value:'')+(U.fine?'f':'');mt.needsUpdate=true;
}
function patchGrass(mt,U){
  mt.onBeforeCompile=sh=>{Object.assign(sh.uniforms,U);
    sh.vertexShader=sh.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 vWP;').replace('#include <worldpos_vertex>','#include <worldpos_vertex>\nvWP=(modelMatrix*vec4(transformed,1.0)).xyz;');
    sh.fragmentShader=sh.fragmentShader.replace('#include <common>','#include <common>\nuniform sampler2D gCol,gNrm;uniform float gAvg;varying vec3 vWP;')
      .replace('#include <map_fragment>',`#include <map_fragment>
  float green=smoothstep(0.015,0.07,diffuseColor.g-max(diffuseColor.r,diffuseColor.b)*0.92);    // only the green parts of the texture
  vec2 guv=vWP.xz/2.5;float gl=dot(texture2D(gCol,guv).rgb,vec3(0.3,0.59,0.11))/gAvg;
  float far=dot(texture2D(gCol,vWP.xz/31.0).rgb,vec3(0.3,0.59,0.11))/gAvg;                       // mowing / patch variation
  diffuseColor.rgb*=mix(vec3(1.0),vec3(mix(gl,1.0,0.25)*(0.8+0.2*far)),green*0.9);
  {float l=dot(diffuseColor.rgb,vec3(0.2126,0.7152,0.0722));vec3 lush=mix(vec3(l),diffuseColor.rgb,1.45)*vec3(0.82,1.08,0.62);   // lush, well-kept trackside grass
   float stripe=0.94+0.06*step(0.5,fract(vWP.x/9.0+vWP.z/23.0));                                                                    // faint mowing stripes
   diffuseColor.rgb=mix(diffuseColor.rgb,max(lush,0.0)*stripe,green);}`)
      .replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
  {vec3 tn=texture2D(gNrm,vWP.xz/2.5).xyz*2.0-1.0;vec3 wn=normalize(vec3(tn.x,tn.z,-tn.y));
   normal=normalize(mix(normal,normalize((viewMatrix*vec4(wn,0.0)).xyz),0.6*green));}`)};
  mt.customProgramCacheKey=()=>'grass-real';mt.needsUpdate=true;
}

const lin=v=>Math.pow(v/255,2.2);
const avgOf=t=>new Promise(r=>{const go=()=>{const c=document.createElement('canvas');c.width=c.height=64;const g=c.getContext('2d');g.drawImage(t.image,0,0,64,64);
  const d=g.getImageData(0,0,64,64).data;let s=0;for(let i=0;i<d.length;i+=4)s+=lin(d[i])*0.3+lin(d[i+1])*0.59+lin(d[i+2])*0.11;r(Math.max(1e-3,s/(64*64)))};   // mean of the linear values (what the shader samples)
  t.image?go():t.source&&t.source.data?go():(t.onUpdate=go)});

// exact visible road height: the road meshes' triangles bucketed in a 6 m grid; T.__surfY(x,z,near) = height of the
// road triangle under the point (the one closest to `near` where roads overlap, e.g. bridges); null when off the road
function surfaceSampler(meshes,keep=null){
  const G=new Map(),C=6,v=[new THREE.Vector3(),new THREE.Vector3(),new THREE.Vector3()];
  for(const m of meshes){m.updateMatrixWorld(true);const pos=m.geometry.attributes.position,ix=m.geometry.index,nt=(ix?ix.count:pos.count)/3;
    for(let t=0;t<nt;t++){for(let k=0;k<3;k++)v[k].fromBufferAttribute(pos,ix?ix.getX(t*3+k):t*3+k).applyMatrix4(m.matrixWorld);
      const tri=[v[0].x,v[0].y,v[0].z,v[1].x,v[1].y,v[1].z,v[2].x,v[2].y,v[2].z];
      const x0=Math.floor(Math.min(tri[0],tri[3],tri[6])/C),x1=Math.floor(Math.max(tri[0],tri[3],tri[6])/C),z0=Math.floor(Math.min(tri[2],tri[5],tri[8])/C),z1=Math.floor(Math.max(tri[2],tri[5],tri[8])/C);
      for(let gx=x0;gx<=x1;gx++)for(let gz=z0;gz<=z1;gz++){if(keep&&!keep(gx*C+C/2,gz*C+C/2))continue;const k=gx+','+gz;(G.get(k)||G.set(k,[]).get(k)).push(tri)}}}
  return(x,z,near)=>{const L=G.get(Math.floor(x/C)+','+Math.floor(z/C));if(!L)return null;let best=null,bd=1e9;
    for(const t of L){const ax=t[0],az=t[2],bx=t[3]-ax,bz=t[5]-az,cx=t[6]-ax,cz=t[8]-az,px=x-ax,pz=z-az,den=bx*cz-bz*cx;if(Math.abs(den)<1e-9)continue;
      const u=(px*cz-pz*cx)/den,w=(bx*pz-bz*px)/den;if(u<-1e-4||w<-1e-4||u+w>1+1e-4)continue;
      const y=t[1]+(t[4]-t[1])*u+(t[7]-t[1])*w,d=near==null?-y:Math.abs(y-near);if(d<bd){bd=d;best=y}}
    return best};
}

// The edge of a measured track (T.edge) as its own strip, so the white line is exact: from the tarmac under the line out over
// the first turf, closing the slits and steps the model has there. Beside a kerb or paved ground only the line itself
function buildRim(T,mat,roadY,turfY,painted,tarMat){const pos=[],idx=[],tar=[],nor=[],dd=[],D=[-.13,-.078,.09,.16,.36,.49,.62],up=[.003,.012,.012,.012,.010,.010,-.025];
  const FE=fineEdge(T),L=FE.length,join=(p,c,sd)=>{for(let m=0;m<D.length-1;m++){const a=p+m,b=c+m,I=m?idx:tar;if(sd>0)I.push(a,a+1,b,a+1,b+1,b);else I.push(a,b,a+1,a+1,b,b+1)}};
  for(const sd of[-1,1]){let prev=-1;
    // where the strip starts: the model's tarmac ends short of the line in places, or the turf sheet lies over it with a step
    let IN=FE.map(({p:A,n,w,i,f})=>{const j=T.M(i+1),e=T.elev[i]+(T.elev[j]-T.elev[i])*f;let ok=false;for(let d=-.95;d<-.09;d+=.06){const x=A[0]+n[0]*(w+d)*sd,z=A[1]+n[1]*(w+d)*sd,r=roadY(x,z,e),g=turfY(x,z,e);if(r==null||g!=null&&g>r+.004&&g<r+.4){if(ok)return Math.min(D[0],d-.07)}else ok=true}return D[0]});
    IN=IN.map((_,q)=>{let m=0;for(let k=-6;k<=6;k++)m=Math.min(m,IN[(q+k+L)%L]);return m});IN=IN.map((_,q)=>{let t=0;for(let k=-5;k<=5;k++)t+=IN[(q+k+L)%L];return t/11});
    // the line lies over whatever comes under it, without bumps: height over the centreline
    let YL=FE.map(({p:A,n,w,i,f})=>{const e=T.elev[i]+(T.elev[T.M(i+1)]-T.elev[i])*f;let b=null;for(const d of[-.2,-.09,-.05,0,.05,.09]){const x=A[0]+n[0]*(w+d)*sd,z=A[1]+n[1]*(w+d)*sd;for(const v of[roadY(x,z,e),turfY(x,z,e)])if(v!=null&&Math.abs(v-e)<.6&&(b==null||v>b)&&(b==null||v<b+.15))b=v}return b==null?-9:b-e});
    YL=YL.map((_,q)=>{let m=-9;for(let k=-2;k<=2;k++)m=Math.max(m,YL[(q+k+L)%L]);return m});YL=YL.map((v,q)=>{let t=0,c=0;for(let k=-4;k<=4;k++){const u=YL[(q+k+L)%L];if(Math.abs(u-v)<.3){t+=u;c++}}return t/c});
    for(let q=0;q<=L;q++){const{p:A,n,w,i,f}=FE[q%L],j=T.M(i+1),at=l=>[A[0]+n[0]*l*sd,A[1]+n[1]*l*sd],e=T.elev[i]+(T.elev[j]-T.elev[i])*f,D0=IN[q%L];
      let y0=null;for(const d of[D0-.02,D0-.1,D0-.25]){const p=at(w+d);y0=roadY(p[0],p[1],e);if(y0!=null)break}
      if(y0==null){prev=-1;continue}
      // where the line leaves the edge of the model's tarmac (at the kerbs) the turf is laid on up to it
      const OW=sd<0?T.edge.ol:T.edge.or,fill=Math.max(0,OW[i]*(1-f)+OW[j]*f-w),pt=painted&&[.2,.6,1.2].some(d=>{const o=at(w+d);return painted(o[0],o[1],e)!=null});let far=0,y1=null,only=true;
      for(let d=fill+.62;d<3.4&&only&&!pt;d+=.35){const o=at(w+d),hard=roadY(o[0],o[1],e);y1=turfY(o[0],o[1],e);far=d;only=y1==null||Math.abs(y1-y0)>.45||hard!=null&&hard>y1-.03&&hard<y1+.6}
      const X=only?[D0,-.078,.09,.10,.103,.106,.11]:[D0,-.078,.09,.16,.36,.36+(far-.36)*.5,far],c=pos.length/3;
      const yl=Math.max(y0,Math.min(y0+.15,YL[q%L]+e));
      X.forEach((d,m)=>{const p=at(w+d),r=roadY(p[0],p[1],e),g=turfY(p[0],p[1],e);let y=only?y0:y0+(y1-y0)*Math.max(0,Math.min(1,(d-.09)/(far-.17)));
        if(m&&(only||m<6))for(const v of[r,g])if(v!=null&&v>y&&v<y+(only?.15:.3))y=v;if(m===1||m===2)y=Math.max(y,yl);
        const kb=m>2&&T.__kerb&&T.__kerb(p[0],p[1]);   // under a kerb it stays out of sight
        pos.push(p[0],y+(kb&&!only?-.012:only?(m<3?up[m]:-.04):up[m]),p[1]);nor.push(0,1,0);dd.push(only||m===2||kb&&m<4?Math.min(d,.06):d)});
      if(prev>=0)join(prev,c,sd);prev=c}}
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setAttribute('normal',new THREE.Float32BufferAttribute(nor,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(new Float32Array(pos.length/3*2),2));g.setAttribute('aD',new THREE.Float32BufferAttribute(dd,1));g.setIndex(idx);
  const m=new THREE.Mesh(g,mat);m.name='track_rim';m.receiveShadow=true;m.userData.shadowSet=true;
  const h=new THREE.BufferGeometry();for(const k of['position','normal','uv'])h.setAttribute(k,g.attributes[k]);h.setIndex(tar);const o=new THREE.Mesh(h,tarMat);o.name='track_rim_tar';o.receiveShadow=true;o.userData.shadowSet=true;trackAttrs(T,o);m.add(o);   // between the model's tarmac and the line: the road's own asphalt
  return{mesh:m,dispose(){g.dispose();h.dispose();mat.dispose();tarMat.dispose()}}}

// REAL.laid: where the model's tarmac runs on past the painted line before the lawn starts, the turf is laid up to the line
// (not beside kerbs, sand or wide paving). turfY, kerbY, roadY (road and paving): surface samplers
function buildLaid(T,mat,turfY,kerbY,roadY){const FE=fineEdge({N:T.N,M:T.M,pts:T.pts,nrm:T.nrm,edge:T.paint}),L=FE.length,pos=[],nor=[],idx=[];
  for(const sd of[-1,1]){
    let G=FE.map(({p:A,n,w,i,f})=>{const e=T.elev[i]+(T.elev[T.M(i+1)]-T.elev[i])*f,b0=roadY(A[0]+n[0]*(w-.3)*sd,A[1]+n[1]*(w-.3)*sd,e);if(b0==null)return 0;for(let d=.06;d<1.7;d+=.08){const x=A[0]+n[0]*(w+d)*sd,z=A[1]+n[1]*(w+d)*sd,h=kerbY(x,z,e);if(h!=null&&Math.abs(h-e)<1)return 0;const g=turfY(x,z,e),r=roadY(x,z,e);if(g!=null&&Math.abs(g-b0)>.12+d*.1)return 0;   // a bank or a wall, not a lawn at road level
      if(g!=null&&(r==null||g>r-.004))return d}return 0});
    let prev=-1;for(let q=0;q<=L;q++){const k=q%L,{p:A,n,w,i,f}=FE[k];let g=G[k];if(!g||g<.1){prev=-1;continue}g=Math.max(g,G[(k+1)%L],G[(k+L-1)%L])+.14;
      const e=T.elev[i]+(T.elev[T.M(i+1)]-T.elev[i])*f,c=pos.length/3;for(let m=0;m<4;m++){const d=-.035+(g+.035)*m/3,x=A[0]+n[0]*(w+d)*sd,z=A[1]+n[1]*(w+d)*sd,a=roadY(x,z,e),b=turfY(x,z,e),y=Math.max(a!=null&&Math.abs(a-e)<1?a:-1e9,b!=null&&Math.abs(b-e)<1?b:-1e9);pos.push(x,(y<-1e8?e:y)+.01,z);nor.push(0,1,0)}
      if(prev>=0)for(let m=0;m<3;m++){const a=prev+m,b=c+m;if(sd>0)idx.push(a,a+1,b,a+1,b+1,b);else idx.push(a,b,a+1,a+1,b,b+1)}prev=c}}
  if(!idx.length)return null;
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setAttribute('normal',new THREE.Float32BufferAttribute(nor,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(new Float32Array(pos.length/3*2),2));g.setIndex(idx);
  const m=new THREE.Mesh(g,mat);m.name='track_laid';m.receiveShadow=true;return{mesh:m,dispose(){g.dispose();mat.dispose()}}}

export async function applyRealism(T,root,maxAniso=8){
  if(!T.info.realism||!T.model)return null;
  const L=new THREE.TextureLoader(),anis=Math.min(8,maxAniso),own=[];
  const ld=(f,s)=>new Promise((res,rej)=>{const t=L.load(TEX+f,()=>res(t),undefined,rej);t.wrapS=t.wrapT=THREE.RepeatWrapping;t.anisotropy=anis;if(s)t.colorSpace=THREE.SRGBColorSpace;own.push(t)});
  const[aCol,aNrm,aRgh,gCol,gNrm,sCol,sNrm]=await Promise.all([ld('asphalt_col.jpg',1),ld('asphalt_nrm.jpg'),ld('asphalt_rgh.jpg'),ld('grass_col.jpg',1),ld('grass_nrm.jpg'),ld('gravel_col.jpg',1),ld('gravel_nrm.jpg')]);
  const UA={aCol:{value:aCol},aNrm:{value:aNrm},aRgh:{value:aRgh},aAvg:{value:await avgOf(aCol)},aWet:{value:0},aDry:{value:0}};
  const UG={gCol:{value:gCol},gNrm:{value:gNrm},gAvg:{value:await avgOf(gCol)}};
  const UK={aCol:UA.aCol,aNrm:UA.aNrm,aAvg:UA.aAvg,aWet:UA.aWet},US={sCol:{value:sCol},sNrm:{value:sNrm},sAvg:{value:await avgOf(sCol)},aWet:UA.aWet};
  const cf=REAL[T.id]||{},kerbN=new Set(cf.kerb||[]),gravN=new Set(cf.gravel||[]),roadM=new Set(cf.road||[]);   // road: extra road meshes by material (Monza: the grid-section overlay)
  const UR=cf.asphalt?{...UA,...(T.info.fineLine?{fine:true}:{}),...(cf.patch!=null?{patchK:{value:cf.patch}}:{}),asphalt:{value:cf.asphalt[T.info.env.night?'night':'day']},...(cf.asphalt.wet?{wetK:{value:cf.asphalt.wet}}:T.info.env.night?{}:{wetDay:{value:1}})}:UA;
  const road=new Set(T.model.road||[]),roadMats=new Map(),grassMats=new Map();
  const kerbSrc=[],roadMeshes=[],turfN=new Set(cf.turf||[]),turfMeshes=[],hardMeshes=[],upd=[];
  let KG=null;let ko=cf.laid===true?{...cf.kerbs,snap:true}:cf.kerbs;const kerbs=()=>{if(KG||!kerbSrc.length)return;const K=buildKerbs(T,kerbSrc,trackAttrs,UK,ko);KG=K.group;root.parent.add(K.group);own.push(K);for(const o of kerbSrc)o.visible=false};
  const UT=turfN.size?turfUniforms(T,{...UG,uTar:{value:new THREE.Vector3(...(cf.asphalt?cf.asphalt.day:ASPHALT))}},UA.aWet):null;
  // measured edges: the white line is one smooth curve and the kerbs are built along it, on the ground that is there
  let smp=null;if(T.edge){const tm=[],hm=[],by=(x,z)=>UT.E.at(x,z)<22;root.traverse(o=>{if(!o.isMesh||!o.material||Array.isArray(o.material))return;const n=o.material.name;if(kerbN.has(n))kerbSrc.push(o);if(turfN.has(n))tm.push(o);else if(/_(7[79]|8[0-68]|9[345])$/.test(n)||road.has(o.name)||(o.parent&&road.has(o.parent.name)))hm.push(o)});
    smp={turfY:surfaceSampler(tm,by),top0:surfaceSampler(hm,by)};ko={...cf.kerbs,along:T.edge.kerbs,...smp};kerbs();
    // corners of the turf sheet that stick up through a kerb go under it
    if(T.__kerb){const v=new THREE.Vector3();for(const m of tm){m.updateMatrixWorld(true);const P=m.geometry.attributes.position,inv=m.matrixWorld.clone().invert();let ch=0;for(let i=0;i<P.count;i++){v.fromBufferAttribute(P,i).applyMatrix4(m.matrixWorld);if(!by(v.x,v.z))continue;const q=T.__kerb(v.x,v.z);if(q&&q.w>.12&&q.w<1.3){v.y-=.13;v.applyMatrix4(inv);P.setXYZ(i,v.x,v.y,v.z);ch++}}if(ch)P.needsUpdate=true}}}
  // lawn: own-built circuits, where only some strips are grass (mown turf with blades; the road's own edge stays as it is)
  const lawnN=new Set(cf.lawn||[]),UL=lawnN.size?turfUniforms(T,UG,UA.aWet,cf.laid):null,lawn=[],paved=[],low=!!(T.info.pit&&T.info.pit.mouth&&T.info.pit.mouth.low);   // low: a circuit without grass whose pit lane lies lower than the track, so its height is measured
  if(cf.hotel){const D=await fetch(new URL('./data/yas_hotel.json',import.meta.url)).then(r=>r.ok?r.json():null).catch(()=>null);if(D)own.push(buildHotel(T,root,D));const Y=await fetch(new URL('./data/yas_sites.json',import.meta.url)).then(r=>r.ok?r.json():null).catch(()=>null);if(Y)own.push(buildYas(T,root,Y))}
  if(cf.sites){const D=await fetch(new URL('./data/monza_sites.json',import.meta.url)).then(r=>r.ok?r.json():null).catch(()=>null);if(D)own.push(buildMonza(T,root,D))}
  root.traverse(o=>{if(!o.isMesh||!o.material||Array.isArray(o.material)||/^(shell|yas_|mz_|tent|white_shell|tower_rim|hotel_(?!slab))/.test(o.material.name))return;
    if(UT&&turfN.has(o.material.name)){turfMeshes.push(o);o.receiveShadow=true;if(!o.material.userData.real){o.material.userData.real=1;patchTurf(o.material,UT)}return}
    if(UT&&/_(7[79]|8[0-68]|9[345])$/.test(o.material.name))hardMeshes.push(o);
    if(UL&&lawnN.has(o.material.name)){lawn.push(o);o.receiveShadow=true;if(!o.material.userData.real){o.material.userData.real=1;patchTurf(o.material,UL)}return}
    if((UL||low)&&/^(paving|runoff|service|art_|street|concrete|kerb|sand)/.test(o.material.name))paved.push(o);
    const isRoad=road.has(o.name)||(o.parent&&road.has(o.parent.name))||roadM.has(o.material.name);o.receiveShadow=true;
    o.castShadow=!isRoad&&!kerbN.has(o.material.name)&&!gravN.has(o.material.name);   // barriers, stands, gantries, buildings throw sun shadows
    if(kerbN.has(o.material.name)){if(!KG)kerbSrc.push(o)}   // paint sits a touch proud
    else if(gravN.has(o.material.name)){if(!o.material.userData.real){o.material.userData.real=1;patchGravel(o.material,US)}}
    else if(isRoad){roadMeshes.push(o);trackAttrs(T,o);let m=roadMats.get(o.material);if(!m){m=o.material.clone();patchRoad(m,UT?{...UR,...(UT.uTar?{uTar:UT.uTar}:{}),gCol:UT.gCol,gNrm:UT.gNrm,gAvg:UT.gAvg,tEdge:UT.tEdge,uEdge:UT.uEdge}:UR);if(cf.venue){m.map=null;m.color.setScalar(0)}roadMats.set(o.material,m);own.push(m)}o.material=m}
    else if(!o.material.transparent&&o.material.map&&!o.material.userData.sign&&(!cf.grass||cf.grass.includes(o.material.name))){let m=grassMats.get(o.material);if(!m){m=o.material;patchGrass(m,UG);grassMats.set(o.material,m)}}});
  T.__surfY=surfaceSampler(roadMeshes);
  if(cf.laid===true&&T.paint)traceEdges(T,roadMeshes);
  kerbs();
  let rimOf=null;if(UT){const by=E=>(x,z)=>E.at(x,z)<22,turfY=smp?smp.turfY:surfaceSampler(turfMeshes,by(UT.E)),top0=smp?smp.top0:surfaceSampler(hardMeshes.concat(roadMeshes),by(UT.E));let topY=top0,painted=null;
    const ro=cf.sites&&paintRunoff(T,(x,z,e)=>{const a=turfY(x,z,e),b=top0(x,z,e);return a==null?b:b==null||Math.abs(b-a)>.6?a:Math.max(a,b)});if(ro){root.parent.add(ro.mesh);own.push(ro);const r0=painted=surfaceSampler([ro.mesh]);topY=(x,z,y)=>r0(x,z,y)??r0(x+.09,z+.07,y)??r0(x-.09,z-.07,y)??r0(x+.07,z-.09,y)??top0(x,z,y)}
    if(T.edge&&turfMeshes[0])rimOf=()=>{const mt=turfMeshes[0].material.clone();mt.name='track_rim';mt.polygonOffset=true;mt.polygonOffsetFactor=-2;mt.polygonOffsetUnits=-6;patchTurf(mt,UT,false,true);const tm=roadMeshes[0].material.clone();tm.map=null;tm.color.setScalar(0);tm.polygonOffset=true;tm.polygonOffsetFactor=-2;tm.polygonOffsetUnits=-6;patchRoad(tm,{...UR,uTar:UT.uTar,gCol:UT.gCol,gNrm:UT.gNrm,gAvg:UT.gAvg,tEdge:UT.tEdge,uEdge:UT.uEdge});return buildRim(T,mt,topY,turfY,painted,tm)};
    // grass height at a point, null where asphalt, gravel or a kerb lies on top
    const blades=buildBlades(T,UT,(x,z,near)=>{if(T.edge&&T.__kerb&&(T.__kerb(x,z)||T.__kerb(x+.12,z)||T.__kerb(x-.12,z)||T.__kerb(x,z+.12)||T.__kerb(x,z-.12)))return null;const y=turfY(x,z,near);if(y==null)return null;const h=topY(x,z,y);return h!=null&&h>y-0.03&&h<y+0.6?null:y});root.parent.add(blades.group);own.push(blades);upd.push(blades)}
  let BL=null;if(UL&&lawn.length){const by=(x,z)=>UL.E.at(x,z)<22,y0=surfaceSampler(lawn,by),y1=surfaceSampler(paved.filter(o=>o.material.name!=='sand').concat(roadMeshes),by);
    BL=buildBlades(T,UL,(x,z,near)=>{const y=y0(x,z,near);if(y==null)return null;const h=y1(x,z,y);return h!=null&&h>y-.02&&h<y+.6?null:y});BL.group.traverse(o=>{if(o.isMesh)o.material.name='blades'});root.parent.add(BL.group);own.push(BL);upd.push(BL)}
  if(cf.laid&&cf.laid!=='model'&&UL&&lawn.length&&T.paint){const by=(x,z)=>UL.E.at(x,z)<10,mt=lawn[0].material.clone();mt.name='track_laid';mt.polygonOffset=true;mt.polygonOffsetFactor=-2;mt.polygonOffsetUnits=-4;patchTurf(mt,UL);
    const ld=buildLaid(T,mt,surfaceSampler(lawn,by),surfaceSampler(paved.filter(o=>o.material.name==='kerb').concat(kerbSrc),by),surfaceSampler(roadMeshes.concat(paved.filter(o=>!/^(kerb|sand)/.test(o.material.name))),by));if(ld){root.parent.add(ld.mesh);own.push(ld)}else mt.dispose()}
  if(cf.laid===true&&T.paint&&UL){const by=(x,z)=>Math.abs(UL.E.at(x,z))<8,ln=smoothLines(T,root,surfaceSampler(roadMeshes,by));if(ln){root.add(ln.mesh);root.updateMatrixWorld(true);ln.mesh.applyMatrix4(root.matrixWorld.clone().invert());own.push(ln)}}
  if(rimOf){const rim=rimOf();root.parent.add(rim.mesh);own.push(rim)}
  const trees=cf.trees||cf.forest?await(cf.forest?plantForest(cf.forest,T):plantTrees(root,cf.trees,T)).catch(e=>{console.warn('trees',e);return null}):null;
  if(trees){root.parent.add(trees.group);own.push(trees)}
  const gantry=buildStartGantry(T);root.parent.add(gantry.group);own.push(gantry);
  if(T.info.grid&&T.info.grid.portal!=null)dropPortal(root,T,T.info.grid.portal);
  let paint=null;{const old=T.info.grid&&T.info.grid.line&&root.getObjectByName('start_grid');if(old){old.visible=false;paint=paintGrid(T,old.material);root.parent.add(paint.group);own.push(paint)}}
  const boards=buildBrakeBoards(T);root.parent.add(boards.group);own.push(boards);
  const fence=buildPitFence(T);if(fence){root.parent.add(fence.group);own.push(fence)}
  const pit=buildPitEntry(T);if(pit){root.parent.add(pit.group);own.push(pit)}
  const mouth=T.info.pit&&T.info.pit.mouth?buildPitMouth(T,root,surfaceSampler(roadMeshes.concat(paved.filter(o=>/^(service|runoff|paving|concrete)/.test(o.material.name)&&o.material.name!=='concrete')))):null;if(mouth){root.parent.add(mouth.group);own.push(mouth)}
  // the drawn tarmac of the pit lane (T.__surfY knows the race track only): the topmost of road, lane and run-off, near the lane
  if((UL||low)&&T.info.pit&&paved.length){const P=T.info.pit.path,S=new Set(),C=6;for(let u=P[0][0]-6;u<=P[P.length-1][0]+30;u+=.5){const i=T.M(Math.round(u)),p=T.pts[i],n=T.nrm(i),sd=Math.sign(T.info.pit.box.lat);for(let l=-6;l<=34;l+=3)S.add(Math.floor((p[0]+n[0]*l*sd)/C)+','+Math.floor((p[1]+n[1]*l*sd)/C))}
    const own=[];if(mouth)mouth.group.traverse(o=>{if(o.isMesh&&/pave/.test(o.name))own.push(o)});
    const f=surfaceSampler(roadMeshes.concat(paved.filter(o=>/^(service|runoff|paving|street)/.test(o.material.name)),own),(x,z)=>S.has(Math.floor(x/C)+','+Math.floor(z/C)));T.__pitY=(x,z,near)=>f(x,z,near+.4)}
  const flags=cf.crowd?plantFlags(root,cf.crowd,T,cf.flags):null;
  // a plain dark layer 10 cm under the grass: hairline gaps between its pieces show this instead of the pale sky below, and anything real always covers it
  for(const n of cf.under||[]){const m=root.getObjectByName(n);if(!m)continue;const mt=new THREE.MeshLambertMaterial({color:new THREE.Color(.075,.17,.03)}),u=new THREE.Mesh(m.geometry,mt);
    mt.onBeforeCompile=sh=>{sh.vertexShader=sh.vertexShader.replace('#include <project_vertex>','#include <project_vertex>\n{vec4 q=projectionMatrix*vec4(mvPosition.xyz*1.04,1.);gl_Position.z=q.z/q.w*gl_Position.w;}')};   // its depth: 4 % further away
    m.updateWorldMatrix(true,false);m.matrixWorld.decompose(u.position,u.quaternion,u.scale);u.position.y-=.1;u.receiveShadow=true;u.userData.shadowSet=true;u.name='under_'+n;root.parent.add(u);own.push(mt,{dispose(){u.removeFromParent()}})}
  if(cf.venue)own.push(dressVenue(T,root,UA,[KG,mouth&&mouth.group,fence&&fence.group,boards.group,gantry.group,paint&&paint.group,flags&&flags.group,BL&&BL.group],US));if(flags){root.parent.add(flags.group);own.push(flags)}
  // weather hook (Phase 7 rain): wet 0 dry .. 1 soaked, dry 0..1 how far the racing line has dried
  return{ground(mt){if(UT)patchTurf(mt,UT,true)},update(R){gantry.update(R);for(const u of upd)u.update(R)},setWetness(wet,dry=0){UA.aWet.value=wet;UA.aDry.value=dry},dispose(){own.forEach(x=>x.dispose())}};
}
