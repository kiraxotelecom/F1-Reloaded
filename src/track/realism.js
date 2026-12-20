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
import{buildStartGantry,plantFlags,buildPitEntry}from'./trackside.js';
import{speedProfile}from'../ai.js';

const TEX='assets/tex/';
// per-circuit material names in the model (found with tools in scratch: texture contact sheet + cross-section raycasts)
const REAL={monza:{road:['logoansa_80'],kerb:['logoansa_85'],gravel:['logoansa_82'],trees:['logoansa_10','logoansa_20','logoansa_21','logoansa_22','logoansa_23','logoansa_25'],crowd:['logoansa_37','logoansa_38','logoansa_39']}};
const WP_V=['#include <common>','#include <common>\nvarying vec3 vWP;'],WP_W=['#include <worldpos_vertex>','#include <worldpos_vertex>\nvWP=(modelMatrix*vec4(transformed,1.0)).xyz;'];
// new 3D kerbs (PLAN Phase M stage 3): wherever the model has a kerb strip, a real one is built at F1 size: 1.25 m wide
// from the road edge, flush at the track side, ramping to 5 cm with a rounded outer lip; the model's thin strips are hidden
function buildKerbs(T,srcMeshes){
  const B=new Map(),v=new THREE.Vector3();   // (side, metre along) -> inner lateral offset and surface height
  for(const m of srcMeshes){trackAttrs(T,m);const pos=m.geometry.attributes.position,trk=m.geometry.attributes.trk.array;m.updateMatrixWorld(true);
    for(let k=0;k<pos.count;k++){const a=Math.round(trk[k*4]),lat=trk[k*4+1],sd=lat<0?-1:1,key=sd+':'+a;v.fromBufferAttribute(pos,k).applyMatrix4(m.matrixWorld);
      const b=B.get(key);if(!b)B.set(key,{a,sd,inner:Math.abs(lat),y:v.y,n:1});else{b.inner=Math.min(b.inner,Math.abs(lat));b.y+=v.y;b.n++}}}
  const runs=[];for(const sd of[-1,1]){const L=[...B.values()].filter(b=>b.sd===sd).sort((x,y)=>x.a-y.a);let run=[];
    for(const b of L){b.y/=b.n;if(run.length&&b.a-run[run.length-1].a>14){runs.push(run);run=[]}run.push(b)}if(run.length)runs.push(run)}
  const PROF=[[0,0],[0.15,0.022],[1.05,0.05],[1.25,0.0]],cum=T.__cum,pos=[],trk=[],td=[],kw=[],idx=[];
  const at=a=>{let lo=0,hi=T.N-1;while(lo<hi){const m=(lo+hi+1)>>1;if(cum[m]<=a)lo=m;else hi=m-1}return lo};
  for(const run of runs){const a0=run[0].a,a1=run[run.length-1].a;if(a1-a0<5)continue;
    const look=a=>{let k=0;while(k<run.length-1&&run[k+1].a<=a)k++;const b0=run[k],b1=run[Math.min(k+1,run.length-1)],f=b1.a>b0.a?Math.min(1,Math.max(0,(a-b0.a)/(b1.a-b0.a))):0;
      return{sd:b0.sd,inner:b0.inner+(b1.inner-b0.inner)*f,y:b0.y+(b1.y-b0.y)*f}};   // between the model's sample points
    const base=pos.length/3;let rows=0;
    for(let a=a0;a<=a1+1e-6;a+=0.8){const i=at(a),t=Math.min(1,(a-cum[i])/T.seg[i]),j=T.M(i+1),p=T.pts[i],q=T.pts[j],x0=p[0]+(q[0]-p[0])*t,z0=p[1]+(q[1]-p[1])*t;
      const n=T.nrm(i),b=look(a),taper=Math.min(1,(a-a0)/1.2,(a1-a)/1.2),an=T.ang(i);
      for(const[w,h]of PROF){const lat=b.sd*(b.inner-0.25+w);   // starts 25 cm inside the old strip: meets the asphalt, no grass gap
        pos.push(x0+n[0]*lat,b.y+0.012+h*taper,z0+n[1]*lat);trk.push(a,lat,0,0);td.push(Math.cos(an),Math.sin(an));kw.push(1.25)}
      rows++}
    for(let r=0;r<rows-1;r++)for(let c=0;c<PROF.length-1;c++){const A=base+r*4+c,Bq=A+4;
      if(run[0].sd>0)idx.push(A,A+1,Bq,A+1,Bq+1,Bq);else idx.push(A,Bq,A+1,A+1,Bq,Bq+1)}}
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setAttribute('trk',new THREE.Float32BufferAttribute(trk,4));
  g.setAttribute('tdir',new THREE.Float32BufferAttribute(td,2));g.setAttribute('kw',new THREE.Float32BufferAttribute(kw,1));g.setIndex(idx);g.computeVertexNormals();
  // faces should point up whatever the winding: flip any that ended upside down
  const nr=g.attributes.normal;let down=0;for(let k=0;k<nr.count;k++)if(nr.getY(k)<0)down++;
  if(down>nr.count/2){const ix=g.index.array;for(let k=0;k<ix.length;k+=3){const t=ix[k+1];ix[k+1]=ix[k+2];ix[k+2]=t}g.computeVertexNormals()}
  return g;
}
function patchKerb(mt,U){
  mt.onBeforeCompile=sh=>{Object.assign(sh.uniforms,U);
    sh.vertexShader=sh.vertexShader.replace('#include <common>','#include <common>\nattribute vec4 trk;attribute vec2 tdir;attribute float kw;varying vec4 vTrk;varying vec2 vTd;varying vec3 vWP;varying float vKw;')
      .replace('#include <worldpos_vertex>','#include <worldpos_vertex>\nvWP=(modelMatrix*vec4(transformed,1.0)).xyz;vTrk=trk;vTd=tdir;vKw=kw;');
    sh.fragmentShader=sh.fragmentShader.replace('#include <common>','#include <common>\nuniform sampler2D aCol,aNrm;uniform float aAvg,aWet;varying vec4 vTrk;varying vec2 vTd;varying vec3 vWP;varying float vKw;')
      .replace('#include <map_fragment>',`#include <map_fragment>
  float red=diffuseColor.r-max(diffuseColor.g,diffuseColor.b),w=fwidth(red)*0.75+0.004;
  float paint=smoothstep(0.09-w,0.09+w,red);                                                      // run-off: the model's stripes, sharpened
  float isKerb=step(vKw,2.6);float ph=fract(vTrk.x/2.2),fw=fwidth(vTrk.x/2.2)*1.5+0.002;
  paint=mix(paint,smoothstep(0.5-fw,0.5+fw,ph)*(1.0-smoothstep(1.0-fw,1.0,ph)),isKerb);           // kerbs: 1.1 m red / 1.1 m white blocks
  vec3 det=texture2D(aCol,vWP.xz/1.6).rgb/aAvg,grime=texture2D(aCol,vWP.xz/23.0+0.6).rgb/aAvg;
  float rib=0.5+0.5*sin(vTrk.x*6.2832/0.45);                                                      // ribs across the kerb every 45 cm
  diffuseColor.rgb=mix(vec3(0.6,0.6,0.58)*mix(0.8,1.0,isKerb),vec3(0.5,0.018,0.016),paint)*mix(vec3(1.0),det,0.2)*mix(1.0,grime.g,0.3)*mix(1.0,0.86+0.14*rib,isKerb);
  diffuseColor.rgb*=1.0-0.3*aWet;`)
      .replace('#include <roughnessmap_fragment>','#include <roughnessmap_fragment>\n  roughnessFactor=mix(0.45,0.12,aWet);')
      .replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
  {float sl=cos(vTrk.x*6.2832/0.45)*0.45*step(vKw,2.6);vec3 wn=normalize(vec3(-vTd.x*sl,1.0,-vTd.y*sl));
   normal=normalize(mix(normal,normalize((viewMatrix*vec4(wn,0.0)).xyz),0.7));}`)};
  mt.customProgramCacheKey=()=>'kerb-real2';mt.needsUpdate=true;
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

// per-vertex track data for the road meshes (fragment shader turns them into crisp masks):
//  rub   racing-line weight (1 on the line, fading over ~1.3 m)
//  trk   x: distance along the lap (m), y: lateral offset from the centreline (m), z: braking weight (0..1, peaks
//        where cars brake hardest: rubber and skid marks), w: distance to the nearer road edge (m): dust and grit
function trackAttrs(T,mesh){
  const pos=mesh.geometry.attributes.position,n=pos.count,rub=new Float32Array(n),trk=new Float32Array(n*4),td=new Float32Array(n*2),v=new THREE.Vector3();mesh.updateMatrixWorld(true);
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
    const pr=T.project(v.x,v.z,i),d=pr.s-off[pr.i];rub[k]=Math.exp(-(d*d)/(2*1.3*1.3));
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
float h21(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}`)
      .replace('#include <map_fragment>',`#include <map_fragment>
  float lb=dot(diffuseColor.rgb,vec3(0.2126,0.7152,0.0722));
  float paint=smoothstep(0.17,0.26,lb)+smoothstep(0.05,0.1,diffuseColor.r-diffuseColor.b)*step(0.12,lb);   // the model's white / yellow paint
  vec2 auv=vWP.xz/1.6;vec3 det=(texture2D(aCol,auv).rgb+texture2D(aCol,vWP.xz/4.3+0.53).rgb)*0.5/aAvg;   // two scales: no repeating blotches
  det=mix(vec3(dot(det,vec3(0.2126,0.7152,0.0722))),det,0.35);
  float big=texture2D(aCol,vWP.xz/71.0+0.37).g/aAvg,mid=texture2D(aCol,vWP.xz/13.0+0.71).g/aAvg;
  vec3 asp=vec3(${ASPHALT.join(',')})*mix(vec3(1.0),det,0.5)*(0.9+0.1*big)*(0.95+0.05*mid);
  // resurfaced patches: 30-50 m blocks across part of the width, slightly darker and finer, crisp seams
  {float cell=floor(vTrk.x/41.0),r=h21(vec2(cell,3.1));float x0=fract(vTrk.x/41.0);
   float lo=-6.0+h21(vec2(cell,7.7))*6.0,hi=lo+3.5+h21(vec2(cell,9.3))*6.0;
   float inP=step(0.62,r)*step(0.1,x0)*step(x0,0.1+0.25+0.5*h21(vec2(cell,1.9)))*step(lo,vTrk.y)*step(vTrk.y,hi);
   asp*=1.0-0.13*inP;}
  // rubber: the racing line, much heavier where cars brake, with streaks along the lap (two tyre tracks)
  float streak=texture2D(aCol,vec2(vTrk.y*0.9,vTrk.x*0.011)).g/aAvg;float tyres=smoothstep(0.25,0.95,abs(sin((vTrk.y)*1.96)));
  float rubber=vRub*(0.3+0.36*vTrk.z)+vRub*vTrk.z*tyres*smoothstep(0.85,1.25,streak)*0.35;
  asp*=1.0-clamp(rubber,0.0,0.7);
  // edges: dust, grit and marbles (lighter, warmer)
  float dust=(1.0-smoothstep(0.2,1.8,vTrk.w))*(0.55+0.45*texture2D(aCol,vWP.xz/4.0+0.2).r/aAvg);
  asp=mix(asp,asp*vec3(1.22,1.17,1.08),clamp(dust,0.0,1.0)*0.7);
  diffuseColor.rgb=mix(asp,diffuseColor.rgb*0.82*mix(vec3(1.0),det,0.3),clamp(paint,0.0,1.0));   // paint is never pure white
  float wet=aWet*(1.0-aDry*vRub);diffuseColor.rgb*=1.0-0.45*wet;                    // weather: wet asphalt is darker; the line dries first`)
      .replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
  roughnessFactor=clamp(texture2D(aRgh,auv).g*1.02+0.12-0.12*vRub*(0.5+0.5*vTrk.z),0.6,1.0);   // matte: no bright sun sheen on dry tarmac
  roughnessFactor=mix(roughnessFactor,0.08,wet*0.9);                              // wet = glossy, reflects the sky`)
      .replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
  {vec3 tn=texture2D(aNrm,auv).xyz*2.0-1.0;tn.xy*=1.0-0.45*vRub;vec3 wn=normalize(vec3(tn.x,tn.z,-tn.y));   // tangent space -> world (flat ground); the line is polished
   normal=normalize(mix(normal,normalize((viewMatrix*vec4(wn,0.0)).xyz),0.85));}`)};
  mt.customProgramCacheKey=()=>'road-real2';mt.needsUpdate=true;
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
function surfaceSampler(T,meshes){
  const G=new Map(),C=6,v=[new THREE.Vector3(),new THREE.Vector3(),new THREE.Vector3()];
  for(const m of meshes){m.updateMatrixWorld(true);const pos=m.geometry.attributes.position,ix=m.geometry.index,nt=(ix?ix.count:pos.count)/3;
    for(let t=0;t<nt;t++){for(let k=0;k<3;k++)v[k].fromBufferAttribute(pos,ix?ix.getX(t*3+k):t*3+k).applyMatrix4(m.matrixWorld);
      const tri=[v[0].x,v[0].y,v[0].z,v[1].x,v[1].y,v[1].z,v[2].x,v[2].y,v[2].z];
      const x0=Math.floor(Math.min(tri[0],tri[3],tri[6])/C),x1=Math.floor(Math.max(tri[0],tri[3],tri[6])/C),z0=Math.floor(Math.min(tri[2],tri[5],tri[8])/C),z1=Math.floor(Math.max(tri[2],tri[5],tri[8])/C);
      for(let gx=x0;gx<=x1;gx++)for(let gz=z0;gz<=z1;gz++){const k=gx+','+gz;(G.get(k)||G.set(k,[]).get(k)).push(tri)}}}
  T.__surfY=(x,z,near)=>{const L=G.get(Math.floor(x/C)+','+Math.floor(z/C));if(!L)return null;let best=null,bd=1e9;
    for(const t of L){const ax=t[0],az=t[2],bx=t[3]-ax,bz=t[5]-az,cx=t[6]-ax,cz=t[8]-az,px=x-ax,pz=z-az,den=bx*cz-bz*cx;if(Math.abs(den)<1e-9)continue;
      const u=(px*cz-pz*cx)/den,w=(bx*pz-bz*px)/den;if(u<-1e-4||w<-1e-4||u+w>1+1e-4)continue;
      const y=t[1]+(t[4]-t[1])*u+(t[7]-t[1])*w,d=near==null?-y:Math.abs(y-near);if(d<bd){bd=d;best=y}}
    return best};
}

export async function applyRealism(T,root,maxAniso=8){
  if(!T.info.realism||!T.model)return null;
  const L=new THREE.TextureLoader(),anis=Math.min(8,maxAniso),own=[];
  const ld=(f,s)=>new Promise((res,rej)=>{const t=L.load(TEX+f,()=>res(t),undefined,rej);t.wrapS=t.wrapT=THREE.RepeatWrapping;t.anisotropy=anis;if(s)t.colorSpace=THREE.SRGBColorSpace;own.push(t)});
  const[aCol,aNrm,aRgh,gCol,gNrm,sCol,sNrm]=await Promise.all([ld('asphalt_col.jpg',1),ld('asphalt_nrm.jpg'),ld('asphalt_rgh.jpg'),ld('grass_col.jpg',1),ld('grass_nrm.jpg'),ld('gravel_col.jpg',1),ld('gravel_nrm.jpg')]);
  const UA={aCol:{value:aCol},aNrm:{value:aNrm},aRgh:{value:aRgh},aAvg:{value:await avgOf(aCol)},aWet:{value:0},aDry:{value:0}};
  const UG={gCol:{value:gCol},gNrm:{value:gNrm},gAvg:{value:await avgOf(gCol)}};
  const UK={aCol:UA.aCol,aNrm:UA.aNrm,aAvg:UA.aAvg,aWet:UA.aWet},US={sCol:{value:sCol},sNrm:{value:sNrm},sAvg:{value:await avgOf(sCol)},aWet:UA.aWet};
  const cf=REAL[T.id]||{},kerbN=new Set(cf.kerb||[]),gravN=new Set(cf.gravel||[]),roadM=new Set(cf.road||[]);   // road: extra road meshes by material (Monza: the grid-section overlay)
  const road=new Set(T.model.road||[]),roadMats=new Map(),grassMats=new Map();
  const kerbSrc=[],roadMeshes=[];
  root.traverse(o=>{if(!o.isMesh||!o.material||Array.isArray(o.material))return;
    const isRoad=road.has(o.name)||(o.parent&&road.has(o.parent.name))||roadM.has(o.material.name);o.receiveShadow=true;
    o.castShadow=!isRoad&&!kerbN.has(o.material.name)&&!gravN.has(o.material.name);   // barriers, stands, gantries, buildings throw sun shadows
    if(kerbN.has(o.material.name)){kerbSrc.push(o)}   // paint sits a touch proud
    else if(gravN.has(o.material.name)){if(!o.material.userData.real){o.material.userData.real=1;patchGravel(o.material,US)}}
    else if(isRoad){roadMeshes.push(o);trackAttrs(T,o);let m=roadMats.get(o.material);if(!m){m=o.material.clone();patchRoad(m,UA);roadMats.set(o.material,m);own.push(m)}o.material=m}
    else if(!o.material.transparent&&o.material.map){let m=grassMats.get(o.material);if(!m){m=o.material;patchGrass(m,UG);grassMats.set(o.material,m)}}});
  surfaceSampler(T,roadMeshes);
  if(kerbSrc.length){const g=buildKerbs(T,kerbSrc),km=new THREE.MeshStandardMaterial({roughness:0.5,metalness:0});patchKerb(km,UK);
    const kerb=new THREE.Mesh(g,km);kerb.receiveShadow=true;kerb.name='kerbs';root.parent.add(kerb);own.push(g,km);for(const o of kerbSrc)o.visible=false}
  const trees=cf.trees?await plantTrees(root,cf.trees,T).catch(e=>{console.warn('trees',e);return null}):null;
  if(trees){root.parent.add(trees.group);own.push(trees)}
  const gantry=buildStartGantry(T);root.parent.add(gantry.group);own.push(gantry);
  const pit=buildPitEntry(T);if(pit){root.parent.add(pit.group);own.push(pit)}
  const flags=cf.crowd?plantFlags(root,cf.crowd,T):null;if(flags){root.parent.add(flags.group);own.push(flags)}
  // weather hook (Phase 7 rain): wet 0 dry .. 1 soaked, dry 0..1 how far the racing line has dried
  return{update(R){gantry.update(R)},setWetness(wet,dry=0){UA.aWet.value=wet;UA.aDry.value=dry},dispose(){own.forEach(x=>x.dispose())}};
}
