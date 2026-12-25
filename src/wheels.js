// Wheels that look driven: the tread is warm, slightly sheeny rubber (dusty after a trip off the road), and from about
// 60 km/h the lettering, rim and nuts smear into rings, as the eye and a camera see a spinning wheel. The rings are baked
// once per wheel from its own picture: the average colour round the wheel at each radius, for each side.
import * as THREE from 'three';

// Tyre compounds, as on the timing screens: soft red, medium yellow, hard white, intermediate green, full wet blue. The
// models all carry one colour on the sidewall; it is swapped for the car's own compound (U.tyre).
export const TYRE_COL={soft:'#ff1a1a',mid:'#ffcc00',hard:'#f2f2f2',inter:'#1fc23f',wet:'#1f7dff'};
export function setTyre(U,comp){if(U.comp!==comp){U.comp=comp;U.tyre.value.set(TYRE_COL[comp]||TYRE_COL.mid)}}
const profs=new Map(),NR=64;
const lin=v=>{v/=255;return v<=.04045?v/12.92:Math.pow((v+.055)/1.055,2.4)},enc=v=>255*(v<=.0031308?v*12.92:1.055*Math.pow(v,1/2.4)-.055);
const pics=new WeakMap();
function pixels(map){const im=map.image;if(!im||!im.width)return null;let p=pics.get(im);if(p)return p;
  const c=document.createElement('canvas');c.width=c.height=256;const g=c.getContext('2d',{willReadFrequently:true});
  try{g.drawImage(im,0,0,256,256);p=g.getImageData(0,0,256,256).data}catch(e){return null}pics.set(im,p);return p}
// 64 radii x 2 sides (outer edge of the texture = tyre radius R)
// cam: lean of the axle (cars.js CAMBER): rings and bands are centred on the axle
function profile(geo,mat,R,cam){const cc=Math.cos(cam),cs=Math.sin(cam),map=mat.map,key=geo.uuid+(map?map.uuid:'')+mat.color.getHexString();if(profs.has(key))return profs.get(key);
  const P=geo.attributes.position,uv=map&&geo.attributes[map.channel?'uv'+map.channel:'uv'],px=uv&&pixels(map);if(map&&!px){profs.set(key,null);return null}
  if(map)map.updateMatrix();
  const S=new Float64Array(NR*2*4),I=geo.index,n=I?I.count:P.count,a=new THREE.Vector3(),b=new THREE.Vector3(),c=new THREE.Vector3(),q=new THREE.Vector3(),t=[0,1,2].map(()=>new THREE.Vector2()),u=new THREE.Vector2();
  for(let i=0;i<n;i+=3){const v=[0,1,2].map(k=>I?I.getX(i+k):i+k);a.fromBufferAttribute(P,v[0]);b.fromBufferAttribute(P,v[1]);c.fromBufferAttribute(P,v[2]);
    const area=q.copy(b).sub(a).cross(u3.copy(c).sub(a)).length()/2/(R*R),m=Math.min(60,Math.max(3,Math.ceil(area*500)));if(uv)v.forEach((w,k)=>t[k].fromBufferAttribute(uv,w));
    for(let s=0;s<m;s++){let e=(s*.61803+.31)%1,f=(s*.75488+.17)%1;if(e+f>1){e=1-e;f=1-f}const g=1-e-f;
      const y0=a.y*g+b.y*e+c.y*f,z=a.z*g+b.z*e+c.z*f,x0=a.x*g+b.x*e+c.x*f,x=x0*cc+y0*cs,y=y0*cc-x0*cs,r=Math.min(NR-1,Math.hypot(y,z)/R*NR|0),o=(r+(x>0?NR:0))*4;let C=[1,1,1];
      if(uv){u.set(t[0].x*g+t[1].x*e+t[2].x*f,t[0].y*g+t[1].y*e+t[2].y*f).applyMatrix3(map.matrix);let uy=u.y-Math.floor(u.y);if(map.flipY)uy=1-uy;const k=((Math.min(255,uy*256|0))*256+Math.min(255,(u.x-Math.floor(u.x))*256|0))*4;C=[lin(px[k]),lin(px[k+1]),lin(px[k+2])]}
      const w=area/m;S[o]+=C[0]*w;S[o+1]+=C[1]*w;S[o+2]+=C[2]*w;S[o+3]+=w}}
  const D=new Uint8Array(NR*2*4);
  for(let side=0;side<2;side++){let last=null;const at=r=>{const o=(r+side*NR)*4;return S[o+3]>0?[S[o]/S[o+3],S[o+1]/S[o+3],S[o+2]/S[o+3]]:null};
    for(let r=0;r<NR;r++)if(last=at(r))break;last=last||[.02,.02,.02];
    for(let r=0;r<NR;r++){last=at(r)||last;const o=(r+side*NR)*4;for(let k=0;k<3;k++)D[o+k]=enc(last[k]);D[o+3]=255}}
  const T=new THREE.DataTexture(D,NR,2);T.colorSpace=THREE.SRGBColorSpace;T.minFilter=T.magFilter=THREE.LinearFilter;T.needsUpdate=true;profs.set(key,T);return T}
const u3=new THREE.Vector3();

// set: a car's nodes (wheel_FL ...). Gives its wheel materials their own copy that this car's speed and dust drive.
export function dressWheels(set,U,blur){
  for(const k of['wheel_FL','wheel_FR','wheel_RL','wheel_RR']){const w=set[k];if(!w||w.userData.dressed)continue;w.userData.dressed=true;const cam=w.userData.cam||0;
    let R=0;w.traverse(o=>{if(!o.isMesh)return;const g=o.geometry;if(!g.boundingBox)g.computeBoundingBox();R=Math.max(R,g.boundingBox.max.y,g.boundingBox.max.z)});
    w.traverse(o=>{if(!o.isMesh||Array.isArray(o.material))return;const src=o.material;
      const pf=blur?profile(o.geometry,src,R,cam):null,kind=/^baked$/i.test(src.name)?2:/side|tyre|tire|tread|slick/i.test(src.name||'')&&!/hub|disc/i.test(src.name)?1:0;o.material=wheelMat(src,{R,pf,kind,cam},U)})}}
// kind: 1 the model's own printed sidewall (its coloured print is recoloured), 2 baked wheel (a colour band is drawn), 0 rim, disc
const made=new WeakMap();
function wheelMat(src,q,U){const m=src.clone();m.onBeforeCompile=hook(U,q.R,q.pf,q.kind,q.cam||0);m.customProgramCacheKey=()=>'wheel'+(q.pf?1:0)+q.kind;made.set(m,{src,q});return m}
// a loose copy of a car's wheel (pit stops) gets its own compound
export function ownTyre(obj,U){obj.traverse(o=>{const k=o.isMesh&&made.get(o.material);if(k)o.material=wheelMat(k.src,k.q,U)})}
// the merged distant model: one mesh for the whole car, so the bands are drawn round the four wheel centres
export function dressFar(set,U){const far=set&&set.lod2;if(!far||far.userData.dressed)return;const W=['wheel_FL','wheel_FR','wheel_RL','wheel_RR'].map(k=>set[k]);if(W.some(w=>!w))return;far.userData.dressed=true;
  const root=far.parent;root.updateMatrixWorld(true);const inv=root.matrixWorld.clone().invert(),bx=new THREE.Box3(),b1=new THREE.Box3(),mm=new THREE.Matrix4();
  const C=W.map(w=>{bx.makeEmpty();w.traverse(o=>{if(!o.isMesh)return;const g=o.geometry;if(!g.boundingBox)g.computeBoundingBox();bx.union(b1.copy(g.boundingBox).applyMatrix4(mm.multiplyMatrices(inv,o.matrixWorld)))});const c=bx.getCenter(new THREE.Vector3());return new THREE.Vector4(c.x,c.y,c.z,(bx.max.y-bx.min.y)/2)});
  far.traverse(o=>{if(!o.isMesh||Array.isArray(o.material))return;const m=o.material.clone(),L=mm.multiplyMatrices(inv,o.matrixWorld).clone();
    m.onBeforeCompile=s=>{s.uniforms.uTyre=U.tyre;s.uniforms.uW={value:C};s.uniforms.uL={value:L};
      s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nuniform mat4 uL;varying vec3 vLp;').replace('#include <begin_vertex>','#include <begin_vertex>\nvLp=(uL*vec4(position,1.)).xyz;');
      s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>\nuniform vec4 uW[4];uniform vec3 uTyre;varying vec3 vLp;').replace('#include <map_fragment>',`#include <map_fragment>
{vec3 fn=normalize(cross(dFdx(vLp),dFdy(vLp)));for(int i=0;i<4;i++){vec4 w=uW[i];float r=length(vLp.yz-w.yz)/w.w,on=step(abs(vLp.x-w.x),w.w*.75)*step(.45,abs(fn.x))*step(r,1.05);
 float mn=min(diffuseColor.r,min(diffuseColor.g,diffuseColor.b));diffuseColor.rgb=mix(diffuseColor.rgb,vec3(min(mn,.03)),on*smoothstep(.6,.68,r));
 diffuseColor.rgb=mix(diffuseColor.rgb,uTyre*.8,on*smoothstep(.70,.75,r)*smoothstep(.90,.85,r));}}`)};
    m.customProgramCacheKey=()=>'wheel-far';o.material=m})}
const hook=(U,R,pf,kind,cam)=>s=>{s.uniforms.uCam={value:new THREE.Vector2(Math.cos(cam),Math.sin(cam))};s.uniforms.uTyre=U.tyre;s.uniforms.uSpin=U.spin;s.uniforms.uDust=U.dust;s.uniforms.uR={value:R};if(pf)s.uniforms.uProf={value:pf};
  s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nuniform vec2 uCam;varying vec3 vLp,vLn,vRv;vec3 axl(vec3 p){return vec3(p.x*uCam.x+p.y*uCam.y,p.y*uCam.x-p.x*uCam.y,p.z);}').replace('#include <begin_vertex>','#include <begin_vertex>\nvLp=axl(position);vLn=axl(normal);vRv=normalMatrix*vec3(-vLp.y*uCam.y,vLp.y*uCam.x,vLp.z);');
  s.fragmentShader=s.fragmentShader.replace('#include <common>',`#include <common>
varying vec3 vLp,vLn,vRv;uniform float uSpin,uR;uniform vec3 uDust,uTyre;${pf?'uniform sampler2D uProf;':''}
float wh(vec2 p){p=fract(p*vec2(.1031,.1030));p+=dot(p,p.yx+33.33);return fract((p.x+p.y)*p.x);}
float wn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(wh(i),wh(i+vec2(1,0)),f.x),mix(wh(i+vec2(0,1)),wh(i+vec2(1,1)),f.x),f.y);}
float gTread;uniform float uDustA;
vec3 dye(vec3 c){float mn=min(c.r,min(c.g,c.b)),mx=max(c.r,max(c.g,c.b));return vec3(mn)+uTyre*(mx-mn);}`).replace('#include <map_fragment>',`#include <map_fragment>
{float wr=length(vLp.yz)/uR;vec3 fn=normalize(cross(dFdx(vLp),dFdy(vLp)));
 // the models' treads are coarse flat pieces that dip under the round shape: every piece facing outward is tread too, or it showed as a peeling patch
 gTread=max(smoothstep(.865,.90,wr),step(abs(fn.x),.55)*smoothstep(.72,.75,wr));
${kind===1?'diffuseColor.rgb=dye(diffuseColor.rgb);':''}
${pf?`diffuseColor.rgb=mix(diffuseColor.rgb,${kind===1?'dye(texture2D(uProf,vec2(wr,vLp.x>0.?.75:.25)).rgb)':'texture2D(uProf,vec2(wr,vLp.x>0.?.75:.25)).rgb'},uSpin*(1.-gTread));`:''}
 float ang=atan(vLp.z,vLp.y),ax=vLp.x/uR;
${kind===2?`{float sd=(1.-gTread)*step(.5,abs(normalize(vLn).x)),mn=min(diffuseColor.r,min(diffuseColor.g,diffuseColor.b));diffuseColor.rgb=mix(diffuseColor.rgb,vec3(min(mn,.03)),sd*smoothstep(.62,.70,wr));
  float arc=smoothstep(.10,.16,abs(fract(ang/3.14159)-.5));diffuseColor.rgb=mix(diffuseColor.rgb,uTyre*.85,sd*smoothstep(.75,.77,wr)*smoothstep(.87,.85,wr)*mix(arc,.6,uSpin));}`:''}
 float bands=wn(vec2(ax*46.,3.))*.6+wn(vec2(ax*130.,9.))*.4,grain=mix(wn(vec2(ang*26.,ax*34.))*.6+wn(vec2(ang*90.,ax*90.))*.4,.5,uSpin);
 vec3 rub=vec3(.034,.029,.0245)*(.55+.55*bands+.35*grain);
 diffuseColor.rgb=mix(diffuseColor.rgb,rub,gTread);
 float side=(1.-gTread)*smoothstep(.62,.7,wr);
 diffuseColor.rgb=mix(diffuseColor.rgb,uDust*(.7+.5*grain),uDustA*(gTread*.55+side*.3));}`)
   .replace('#include <roughnessmap_fragment>','#include <roughnessmap_fragment>\nroughnessFactor=mix(roughnessFactor,.56,gTread);')
   .replace('#include <normal_fragment_maps>','#include <normal_fragment_maps>\nnormal=normalize(mix(normal,normalize(vRv),gTread*.92));');   // and is lit as one round surface
  s.uniforms.uDustA=U.dustA};
export const wheelUniforms=()=>({comp:'',tyre:{value:new THREE.Color(TYRE_COL.mid)},spin:{value:0},dust:{value:new THREE.Vector3(.3,.25,.17)},dustA:{value:0}});
// the colours a car is really painted in (picked from its own body and front wing pictures), for the pieces it sheds in a crash
export function liveryOf(nodes){const L=[],ms=[];for(const k of['body','wing_front'])nodes[k]&&nodes[k].traverse(o=>{if(o.isMesh&&o.material&&o.material.map&&!/glass|tyre|disc|sidewall|hub|lcd|screen/i.test(o.material.name||''))ms.push(o)});
  for(const o of ms){const mt=o.material,map=mt.map,px=pixels(map),uv=o.geometry.attributes[map.channel?'uv'+map.channel:'uv'];if(!px||!uv)continue;map.updateMatrix();const u=new THREE.Vector2(),n=Math.max(8,Math.round(260/ms.length));
    for(let i=0;i<n;i++){u.fromBufferAttribute(uv,(i*.61803%1)*uv.count|0).applyMatrix3(map.matrix);let y=u.y-Math.floor(u.y);if(map.flipY)y=1-y;const k=(Math.min(255,y*256|0)*256+Math.min(255,(u.x-Math.floor(u.x))*256|0))*4;
      L.push([lin(px[k])*mt.color.r,lin(px[k+1])*mt.color.g,lin(px[k+2])*mt.color.b])}}
  if(!L.length)return null;
  // the picture also holds shaded corners and bare carbon: keep the clean paint (bright or strongly coloured spots), as it looks in the sun
  const m=q=>Math.max(...q),top=L.map(m).sort((a,b)=>a-b)[L.length*.93|0]||.1,C=L.filter(q=>m(q)>top*.42),k=Math.min(2.2,Math.max(1,.55/top));
  return(C.length>3?C:L).map(q=>q.map(v=>Math.min(.85,v*k)))}
