// Trackside grass: one even, natural turf instead of the model's stained picture. Mown in bands that follow the track, worn to
// soil and dust where cars run over the road edge, with real blades of grass near the camera (none on Low).
import * as THREE from 'three';
import{quality,camera}from'../render.js';
import{fineEdge}from'./reshape.js';

// distance (m) from the road edge over the whole circuit, as a small picture the shaders read (0 on the road .. 60)
// laid (REAL.laid): the circuit's own painted line is the edge, followed as a smooth curve, with the turf right behind it as at Monza
function edgeMap(T,laid){const b=T.pts.reduce((a,p)=>[Math.min(a[0],p[0]),Math.min(a[1],p[1]),Math.max(a[2],p[0]),Math.max(a[3],p[1])],[1e9,1e9,-1e9,-1e9]),pad=70,x0=b[0]-pad,z0=b[1]-pad,w=b[2]-b[0]+2*pad,h=b[3]-b[1]+2*pad;
  const W=T.edge||laid?2048:1024,H=Math.max(64,Math.round(W*h/w)),cx=w/W,cz=h/H,D=new Float32Array(W*H).fill(60),B=new Float32Array(W*H).fill(1e9),R=48;
  const steady=a=>Array.from({length:T.N},(_,i)=>{let m=99;for(let k=-5;k<=5;k++)m=Math.min(m,a[T.M(i+k)]);return m}),wl=steady(T.wl),wr=steady(T.wr);   // short widenings in the road data are not a new edge
  const FE=T.edge?fineEdge(T):laid?fineEdge({N:T.N,M:T.M,pts:T.pts,nrm:T.nrm,edge:T.paint||{l:T.wl,r:T.wr}}):null,NS=FE?FE.length:T.N;
  for(let i=0;i<NS;i++){const A0=FE&&FE[i],B0=FE&&FE[(i+1)%NS],p=FE?A0.p:T.pts[i],q=FE?B0.p:T.pts[T.M(i+1)],n=FE?A0.n:T.nrm(i),dx=q[0]-p[0],dz=q[1]-p[1],L=dx*dx+dz*dz||1;
    for(let a=Math.max(0,Math.floor((p[0]-R-x0)/cx)),a1=Math.min(W-1,(p[0]+R-x0)/cx);a<=a1;a++)for(let c=Math.max(0,Math.floor((p[1]-R-z0)/cz)),c1=Math.min(H-1,(p[1]+R-z0)/cz);c<=c1;c++){
      const x=x0+(a+.5)*cx-p[0],z=z0+(c+.5)*cz-p[1],t=Math.max(0,Math.min(1,(x*dx+z*dz)/L)),d=Math.hypot(x-dx*t,z-dz*t),o=c*W+a;if(d>=B[o])continue;B[o]=d;D[o]=Math.min(60,d-(FE?A0.w+(B0.w-A0.w)*t:x*n[0]+z*n[1]<0?wl[i]:wr[i]))}}
  const F=new Uint16Array(W*H);for(let i=0;i<F.length;i++)F[i]=THREE.DataUtils.toHalfFloat(D[i]);
  const t=new THREE.DataTexture(F,W,H,THREE.RedFormat,THREE.HalfFloatType);t.magFilter=t.minFilter=THREE.LinearFilter;t.needsUpdate=true;
  const at=(x,z)=>{const a=Math.floor((x-x0)/cx),c=Math.floor((z-z0)/cz);return a<0||c<0||a>=W||c>=H?60:D[c*W+a]};
  return{rim:!!T.edge,laid:!T.edge&&!!laid,tex:t,box:new THREE.Vector4(x0,z0,1/w,1/h),at}}

export function turfUniforms(T,U,wet,laid){const E=edgeMap(T,laid);return{gCol:U.gCol,gNrm:U.gNrm,gAvg:U.gAvg,...(T.edge?{uTar:U.uTar}:{}),tEdge:{value:E.tex},uEdge:{value:E.box},aWet:wet,uNight:{value:T.info.env.night?1:0},E}}
export const TURF=`uniform sampler2D gCol,gNrm,tEdge;uniform vec4 uEdge;uniform float gAvg;
float gLum(vec2 p){return dot(texture2D(gCol,p).rgb,vec3(.3,.59,.11))/gAvg;}
float edgeD(vec2 p){return texture2D(tEdge,(p-uEdge.xy)*uEdge.zw).r;}
// colour of the turf at p (world x, z), d metres from the road edge
vec3 turf(vec2 p,float d){float a=gLum(p/2.3),b=gLum(p/7.9+.37),c=gLum(p/41.+.11),e=gLum(p.yx/97.+.61);
  vec3 g=mix(vec3(.046,.112,.014),vec3(.078,.136,.022),clamp(.45+(c-1.)*1.0+(e-1.)*.8,0.,1.));
  float band=smoothstep(-.35,.35,sin(d*1.02+.6))*smoothstep(.5,2.,d)*(1.-smoothstep(26.,40.,d));   // the mower goes along the track, there and back: ~3 m bands
  g*=mix(.80,1.20,band);return g*mix(.62,1.38,clamp((a*.65+b*.35-.55)/.9,0.,1.));}
// bare ground at the edge: 1 = soil and dust, 0 = grass
#ifdef LAID
float worn(vec2 p,float d){return 0.;}   // turf right up to the painted line
#endif
#ifdef RIM
// a laid edge (Monza): the painted white line, turf right behind it. The line itself is on its
// own strip of geometry (buildRim), which carries the exact distance from the line's middle
float worn(vec2 p,float d){return 0.;}   // turf right up to the line
#endif
#ifdef RIM
uniform vec3 uTar;
float rimLine(float d){float e=max(fwidth(d),.004);return 1.-smoothstep(.075-e*.5,.075+e*.5,abs(d));}
vec3 rimWhite(vec2 p){return vec3(.66,.66,.64)*mix(.80,1.06,clamp(gLum(p/.9)*.6+gLum(p/6.1)*.4-.3,0.,1.));}
vec4 rim(vec2 p,float d){vec3 c=uTar*vec3(1.82,1.70,1.66)*mix(.85,1.15,clamp(gLum(p/.5)-.4,0.,1.));return vec4(c,(1.-smoothstep(.0,.03,d))*step(-1.5,d));}
#endif
#if !defined(RIM)&&!defined(LAID)
float worn(vec2 p,float d){float n=(gLum(p/3.7+.2)-1.)*.9+(gLum(p/17.+.5)-1.)*1.3;return 1.-smoothstep(.15,.75,d-.25+n*.55);}
#endif
vec3 soil(vec2 p){return mix(vec3(.120,.096,.066),vec3(.185,.158,.118),clamp(gLum(p/1.1)*.6+gLum(p/5.3)*.4-.45,0.,1.))*mix(.75,1.15,clamp(gLum(p/.7)-.4,0.,1.));}
`;
const WP=sh=>{sh.vertexShader=sh.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 vWP;').replace('#include <worldpos_vertex>','#include <worldpos_vertex>\nvWP=(modelMatrix*vec4(transformed,1.0)).xyz;')};
export function patchTurf(mt,U,under=false,strip=false){   // under: the plain ground below, seen through the narrow seam between road and turf
  mt.onBeforeCompile=sh=>{const{E,...u}=U;Object.assign(sh.uniforms,u);WP(sh);if(strip)sh.vertexShader=sh.vertexShader.replace('#include <common>','#include <common>\nattribute float aD;varying float vD;').replace('#include <begin_vertex>','#include <begin_vertex>\nvD=aD;');
    sh.fragmentShader=sh.fragmentShader.replace('#include <common>','#include <common>\nvarying vec3 vWP;uniform float aWet,uNight;'+(E.rim?'\n#define RIM\n':E.laid?'\n#define LAID\n':'')+(strip?'varying float vD;\n':'')+TURF)
      .replace('#include <map_fragment>',`float eD=${strip?'vD':'edgeD(vWP.xz)'},wn0=${under&&!E.rim&&!E.laid?'max(worn(vWP.xz,eD),1.-smoothstep(1.7,2.7,eD+(gLum(vWP.xz/5.3)-1.)*1.2))':'worn(vWP.xz,eD)'};diffuseColor.rgb=mix(turf(vWP.xz,eD),soil(vWP.xz),wn0)*(1.-.32*aWet);${E.rim?'{vec4 rm=rim(vWP.xz,eD);diffuseColor.rgb=mix(diffuseColor.rgb,rm.rgb*(1.-.32*aWet),rm.a);}'+(strip?'diffuseColor.rgb=mix(diffuseColor.rgb,rimWhite(vWP.xz)*(1.-.32*aWet),rimLine(eD));':''):''}`)
      .replace('#include <roughnessmap_fragment>','#include <roughnessmap_fragment>\nroughnessFactor=mix(.95,.62,aWet);')
      .replace('#include <lights_physical_fragment>','#include <lights_physical_fragment>\nmaterial.specularColor*=mix(.25,uNight>.5?.3:.9,aWet);material.specularF90=mix(.12,uNight>.5?.14:.7,aWet);')
      .replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
  {vec3 tn=texture2D(gNrm,vWP.xz/2.3).xyz*2.-1.;vec3 wn=normalize(vec3(tn.x,tn.z,-tn.y));normal=normalize(mix(normal,normalize((viewMatrix*vec4(wn,0.)).xyz),.55));}`)};
  mt.customProgramCacheKey=()=>(under?'turf1u':'turf1')+(U.E.rim?'r':U.E.laid?'l':'')+(strip?'s':'');mt.needsUpdate=true}

// blades: tufts in 15 m slices of the lap, planted as the camera comes near and drawn from a small pool
const SLICE=3,LV={low:null,medium:{k:.55,far:38},high:{k:1,far:55},ultra:{k:1.5,far:75}};
function tuft(){const P=[],N=[],H=[],r=(s=>()=>(s=(s*16807)%2147483647)/2147483647)(11);
  for(let b=0;b<13;b++){const a=r()*6.283,q=r()*.075,x=Math.cos(a)*q,z=Math.sin(a)*q,h=.6+r()*.5,l=.25+r()*.45,w=.007+r()*.005,d=r()*6.283,wx=Math.cos(d)*w,wz=Math.sin(d)*w,lx=Math.cos(a)*l*.09,lz=Math.sin(a)*l*.09;
    P.push(x-wx,0,z-wz,x+wx,0,z+wz,x+lx,h*.1,z+lz);H.push(0,0,1);for(let k=0;k<3;k++)N.push(0,1,0)}
  const g=new THREE.InstancedBufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(P,3));g.setAttribute('normal',new THREE.Float32BufferAttribute(N,3));g.setAttribute('tip',new THREE.Float32BufferAttribute(H,1));return g}
// each tuft its own green: olive, fresh or deep, some dry at the tips; none of them stands alone on bare earth
const RIMBLADE='\n{float d0=edgeD(vB),q=fract(sin(dot(floor(vB*9.),vec2(12.9898,78.233)))*43758.5453),q2=fract(q*57.31);if(worn(vB,d0)>.35)discard;'
  +'vec3 hue=mix(vec3(1.30,1.02,.80),vec3(.84,.97,1.05),q);diffuseColor.rgb*=mix(vec3(1.),hue,.8)*mix(.85,1.18,q2);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.235,.185,.085),smoothstep(.35,1.,vTip)*step(.72,q2)*.75);}\n';
export function buildBlades(T,U,onTurf){
  const cap=3600,base=tuft(),uF={value:40},group=new THREE.Group(),free=[],live=new Map(),{E,...u}=U;
  const mt=new THREE.MeshStandardMaterial({side:THREE.DoubleSide,roughness:.9});
  mt.onBeforeCompile=sh=>{Object.assign(sh.uniforms,u,{uFar:uF});
    sh.vertexShader=sh.vertexShader.replace('#include <common>','#include <common>\nattribute vec4 ip;attribute vec2 is;attribute float tip;uniform float uFar;varying float vTip;varying vec2 vB;')
      .replace('#include <begin_vertex>',`float bd=distance(ip.xyz,cameraPosition),bk=is.x*(1.-smoothstep(uFar*.55,uFar,bd));float c0=cos(ip.w),s0=sin(ip.w);
        vec3 transformed=vec3(position.x*c0-position.z*s0,position.y,position.x*s0+position.z*c0)*vec3(1.+.02*bd)*vec3(1.+is.x*.35,1.,1.+is.x*.35);transformed.y=position.y*bk/(1.+0.*bd);transformed+=ip.xyz;vTip=tip;vB=ip.xz;`)
      .replace('#include <beginnormal_vertex>','vec3 objectNormal=vec3(0.,1.,0.);');
    sh.fragmentShader=sh.fragmentShader.replace('#include <common>','#include <common>\nvarying float vTip;varying vec2 vB;uniform float aWet,uNight;'+(E.rim?'\n#define RIM\n':E.laid?'\n#define LAID\n':'')+TURF)
      .replace('#include <map_fragment>','diffuseColor.rgb=turf(vB,edgeD(vB))*mix(.50,1.12,vTip)*mix(vec3(1.),vec3(1.06,1.03,.85),vTip)*(1.-.30*aWet);'+(E.rim||E.laid?RIMBLADE:''))
      .replace('#include <roughnessmap_fragment>','#include <roughnessmap_fragment>\nroughnessFactor=mix(.9,.45,aWet);')
      .replace('#include <lights_physical_fragment>','#include <lights_physical_fragment>\nmaterial.specularColor*=mix(.25,uNight>.5?.3:.9,aWet);material.specularF90=mix(.12,uNight>.5?.14:.7,aWet);')
      .replace('#include <normal_fragment_begin>','vec3 normal=normalize(vNormal);vec3 nonPerturbedNormal=normal;')};
  const slot=()=>{const g=base.clone();g.setAttribute('ip',new THREE.InstancedBufferAttribute(new Float32Array(cap*4),4));g.setAttribute('is',new THREE.InstancedBufferAttribute(new Float32Array(cap*2),2));g.instanceCount=0;
    const m=new THREE.Mesh(g,mt);m.frustumCulled=false;m.receiveShadow=true;m.layers.set(1);group.add(m);return m};
  function*plant(m,j,k){const A=m.geometry.attributes,ip=A.ip.array,is=A.is.array;let n=0,s=(j+1)*7919;const r=()=>(s=(s*16807)%2147483647)/2147483647;
    for(let q=0;q<SLICE;q++){const i=T.M(j*SLICE+q),p=T.pts[i],b=T.pts[T.M(i+1)],nr=T.nrm(i),nb=T.nrm(T.M(i+1)),L=T.seg?T.seg[i]:T.step;
      for(const sd of[-1,1]){const PE=T.edge||E.laid&&T.paint,half=PE?(sd<0?PE.l:PE.r)[i]+.1:sd<0?T.wl[i]:T.wr[i],wall=T.ground?Math.abs(sd<0?T.ground.wallL[i]:T.ground.wallR[i])-half:12,c=L*(1.9*46+9*11)*k|0;
        for(let e=0;e<c&&n<cap;e++){if((e&31)===31)yield;const near=e<c*.47,d=near?.25+1.9*r():2.1+9*Math.pow(r(),1.3);if(d>wall+.2)continue;const t=r(),off=sd*(half+d);
          const x=p[0]+(b[0]-p[0])*t+(nr[0]+(nb[0]-nr[0])*t)*off,z=p[1]+(b[1]-p[1])*t+(nr[1]+(nb[1]-nr[1])*t)*off;if(E.at(x,z)<-.5)continue;
          const y=onTurf(x,z,T.elev[i]);if(y==null)continue;const byWall=wall-d<.8,h=(byWall?1.5+r()*1.4:.5+r()*.5)*(d<.7?.55+.6*r():1);
          ip[n*4]=x;ip[n*4+1]=y-.004;ip[n*4+2]=z;ip[n*4+3]=r()*6.283;is[n*2]=h;is[n*2+1]=0;n++}}}
    m.geometry.instanceCount=n;A.ip.needsUpdate=A.is.needsUpdate=true}
  let lv=null,job=null,seen=0;camera.layers.enable(1);   // job: the slice being planted, a few milliseconds a frame
  return{group,update(R){const p=R.player,L=LV[quality.level];if(lv!==quality.level){lv=quality.level;if(job){free.push(job.m);job=null}for(const m of live.values()){m.visible=false;free.push(m)}live.clear()}
      if(!p||!L){group.visible=false;return}group.visible=true;uF.value=L.far;const S=Math.ceil(T.N/SLICE),here=p.idx/SLICE,len=T.step*SLICE,want=new Set(),F=R.form,show=F?new Set():want,
        add=(h,back,to)=>{for(let a=Math.floor(h-back/len),z=Math.floor(h+(L.far-2)/len);a<=z;a++){want.add(((a%S)+S)%S);to&&to.add(((a%S)+S)%S)}};
      // formation lap: round the TV camera; the next camera's and the grid's grass is made ready meanwhile (not drawn)
      if(F){if(F.camIdx==null)add(here,14,show);else add(F.camIdx/SLICE,L.far,show);add(F.nextIdx/SLICE,L.far);add(F.home/SLICE,14)}else add(here,14);
      for(const[j,m]of live)if(!want.has(j)){m.visible=false;free.push(m);live.delete(j)}
      if(job&&!want.has(job.j)){free.push(job.m);job=null}
      const t0=performance.now(),all=t0-seen<2;   // all: behind the loading screen, asked again and again
      for(;;){if(!job){let j=null;for(const w of want)if(!live.has(w)){j=w;break}if(j==null)break;const m=free.pop()||slot();m.visible=false;job={j,m,g:plant(m,j,L.k)}}
        let end=false;while(!(end=job.g.next().done)&&(all||performance.now()-t0<2.5));if(!end)break;live.set(job.j,job.m);job=null;if(!all||performance.now()-t0>40)break}
      seen=performance.now();
      for(const[j,m]of live)m.visible=show.has(j)},
    dispose(){for(const m of group.children)m.geometry.dispose();base.dispose();mt.dispose();E.tex.dispose()}}}
