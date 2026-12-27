// Visible car damage. The car models stay as they are: a damaged car gets its own copies of its materials, and these bend, cut
// and scuff the bodywork while it is drawn, from the damage the physics keeps (c.dmg) and from where the car was hit (c.marks).
// Works on every team's car and on all of its versions (near, baked, distant), as everything is measured on the car itself:
// x forward, y up, z to the right, metres.
import * as THREE from 'three';
import{NO_DMG}from'./physics.js';
import{addLoosePart}from'./fx.js';

const NH=6,clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v)),ramp=(v,a,b)=>clamp((v-a)/(b-a));
const NOISE=`float dh3(vec3 p){p=fract(p*vec3(.1031,.1030,.0973));p+=dot(p,p.yxz+33.33);return fract((p.x+p.y)*p.z);}
float dn3(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(mix(dh3(i),dh3(i+vec3(1,0,0)),f.x),mix(dh3(i+vec3(0,1,0)),dh3(i+vec3(1,1,0)),f.x),f.y),mix(mix(dh3(i+vec3(0,0,1)),dh3(i+vec3(1,0,1)),f.x),mix(dh3(i+vec3(0,1,1)),dh3(i+vec3(1,1,1)),f.x),f.y),f.z);}`;
const UNI=`uniform mat4 uL,uLi;uniform vec4 uHit[${NH}],uFw,uRw,uFl,uDim;uniform vec3 uMisc;uniform vec2 uScr;uniform float uPart,uOnly,uDbl;varying vec3 vCp;varying vec2 vCd;`;
// uFw / uRw: span lost left, right, bend left, right. uFl: floor edge lost left, right, and where along the car (x)
// uDim: half width of the front wing, of the rear wing, x of the nose tip, height of the rear wing. uMisc: front wing hanging (roll), nose broken back (m), rear wing leaning
const VERT=`
{vec3 p=(uL*vec4(transformed,1.)).xyz;vCp=p;vCd=vec2(0.);float a=abs(p.z),s=p.z<0.?-1.:1.;
 if(uPart>.5&&uPart<1.5){float b=s<0.?uFw.z:uFw.w,d=max(0.,a-uDim.x*.36);
   p.x-=d*sin(b)+d*d*b*.35;p.z-=s*d*(1.-cos(b));p.y+=d*b*.30*(dn3(vec3(p.x*3.,0.,s*7.))*1.6-.5);p.y+=(p.z*uMisc.x)-abs(uMisc.x)*.14;vCd.x=max(vCd.x,step(.001,d)*min(1.,b*2.)*.5);}
 if(uPart>1.5){float b=s<0.?uRw.z:uRw.w,d=max(0.,a-.10),t=max(0.,p.y-uDim.w*.55);p.y-=d*b*.55;p.x-=d*b*.35+t*uMisc.z;p.z+=t*uMisc.z*.35;vCd.x=max(vCd.x,step(.001,d)*min(1.,b*2.)*.5);}
 for(int i=0;i<${NH};i++){vec4 h=uHit[i];if(h.w<=0.)continue;float R=.22+.55*h.w,k=1.-smoothstep(.0,1.,distance(p*vec3(1.,1.15,1.),h.xyz*vec3(1.,1.15,1.))/R);
   if(k>0.){vec3 dir=normalize(vec3(-h.x*.30,-.12,-h.z*1.6));vec3 q=vec3(dn3(p*9.+3.),dn3(p*9.+17.),dn3(p*9.+41.))-.5;p+=(dir*.13+q*.17)*k*h.w;vCd.x=max(vCd.x,k*h.w);}}
 p.y=max(p.y,.012);transformed=(uLi*vec4(p,1.)).xyz;}`;
const FRAG_CUT=`
float dTear=1.,dRaw=0.;
{float s=vCp.z<0.?0.:1.,a=abs(vCp.z),jag=(dn3(vCp*vec3(11.,13.,9.))-.5)*.20+(dn3(vCp*37.)-.5)*.07,cut=-1.;
 if(uPart>.5&&uPart<1.5){float l=s<.5?uFw.x:uFw.y;if(l>.001)cut=a-uDim.x*(1.-l)+jag*(.35+l);}
 else if(uPart>1.5){float l=s<.5?uRw.x:uRw.y;if(l>.001)cut=a-uDim.y*(1.-l)+jag*(.35+l);}
 else{float l=s<.5?uFl.x:uFl.y,x=s<.5?uFl.z:uFl.w;
   if(l>.001&&vCp.y<.30)cut=min(a-(.86-l*.34)+jag*1.2,l*1.15+.15-abs(vCp.x-x)+jag);
   if(uMisc.y>.001)cut=max(cut,vCp.x-(uDim.z-uMisc.y)+jag*.8);}
 if(uOnly>.5)cut=cut<=-.999?1.:-cut;
 if(cut>0.)discard;
 dTear=cut<=-.999?1.:smoothstep(0.,.030+.03*dn3(vCp*21.),-cut);}`;
const FRAG_BACK=`
if(!gl_FrontFacing&&uDbl<.5&&uOnly<.5&&dTear>.999&&vCd.x<.02&&uMisc.y<.001&&uFl.x+uFl.y<.001)discard;`;
const FRAG_COL=`
{float far=clamp(fwidth(vCp.x)*260.,0.,1.);
 // scratches: long streaks the way the car was sliding, through the paint to the primer and the carbon
 float a=abs(vCp.z),sd=vCp.z<0.?uScr.x:uScr.y,wide=uPart>.5&&uPart<1.5?uDim.x*.80:.60,reach=smoothstep(wide-.10,wide+.12,a);
 float st=dn3(vec3(vCp.x*2.2,vCp.y*120.,vCp.z*60.))*.55+dn3(vec3(vCp.x*7.,vCp.y*300.,vCp.z*140.))*.45;st=mix(st,.5,far*.6);
 float blot=dn3(vCp*vec3(3.5,6.,6.)),am=sd*reach*(.35+.95*blot);
 for(int i=0;i<${NH};i++){vec4 h=uHit[i];if(h.w>0.)am=max(am,(1.2*h.w+.18)*(1.-smoothstep(.15,1.,distance(vCp,h.xyz)/(.40+.75*h.w)))*(.55+.75*blot));}
 float light=smoothstep(1.02-am*.62,1.10-am*.62,st+.12),deep=smoothstep(1.20-am*.62,1.26-am*.62,st+.16*blot+.10);
 // where the shell broke or folded the paint has flaked off the weave
 float fl=dn3(vCp*31.)*.6+dn3(vCp*83.)*.4,flake=smoothstep(.62,.70,vCd.x*1.15+fl*.42)*step(.02,vCd.x);
 vec2 w=floor((abs(normalize(cross(dFdx(vCp),dFdy(vCp))).y)>.6?vCp.xz:vCp.xy)*vec2(330.));float tw=mix(step(2.,mod(w.x+w.y,4.)),.5,far);
 vec3 carbon=mix(vec3(.010,.011,.012),vec3(.036,.038,.041),tw);float lum=dot(diffuseColor.rgb,vec3(.3,.6,.1));
 diffuseColor.rgb=mix(diffuseColor.rgb,mix(vec3(.17,.165,.16),diffuseColor.rgb*.45+.11,.5),light*.75*(lum>.03?1.:.55));
 dRaw=max(max(deep*.9,flake),1.-dTear);if(!gl_FrontFacing)dRaw=1.;
 vec3 fibre=mix(carbon,vec3(.12,.115,.105),(1.-dTear)*smoothstep(.55,.8,dn3(vCp*vec3(160.,420.,160.)))*.7);
 diffuseColor.rgb=mix(diffuseColor.rgb,fibre,dRaw);
 diffuseColor.rgb*=1.-.45*vCd.x*smoothstep(.35,.75,blot);}   // dirt and shade in the folds
`;
const hook=(U,part,L,only,dbl)=>s=>{const Li=L.clone().invert();
  Object.assign(s.uniforms,{uL:{value:L},uLi:{value:Li},uPart:{value:part},uOnly:{value:only?1:0},uDbl:{value:dbl?1:0}},U);
  s.vertexShader=s.vertexShader.replace('#include <common>',`#include <common>\n${NOISE}\n${UNI}`).replace('#include <begin_vertex>','#include <begin_vertex>'+VERT);
  s.fragmentShader=s.fragmentShader.replace('#include <common>',`#include <common>\n${NOISE}\n${UNI}`).replace('#include <map_fragment>',FRAG_CUT+FRAG_BACK+'\n#include <map_fragment>').replace('#include <color_fragment>','#include <color_fragment>'+FRAG_COL)
    .replace('#include <roughnessmap_fragment>','#include <roughnessmap_fragment>\nroughnessFactor=mix(roughnessFactor,.62,dRaw);')
    .replace('#include <normal_fragment_maps>','#include <normal_fragment_maps>\n{vec3 fn=normalize(cross(dFdx(vViewPosition),dFdy(vViewPosition)));if(dot(fn,normal)<0.)fn=-fn;normal=normalize(mix(normal,fn,min(1.,vCd.x*1.6)));}')
    .replace('#include <clearcoat_normal_fragment_maps>','#include <clearcoat_normal_fragment_maps>\n#ifdef USE_CLEARCOAT\nclearcoatNormal=normalize(mix(clearcoatNormal,normal,min(1.,vCd.x*2.)));\n#endif')
    .replace('#include <lights_physical_fragment>','#include <lights_physical_fragment>\n#ifdef USE_CLEARCOAT\nmaterial.clearcoat*=1.-dRaw;\n#endif')};
export function damageMat(src,U,part,L,only=false){const m=src.clone();m.side=THREE.DoubleSide;m.shadowSide=src.shadowSide??(src.side===THREE.DoubleSide?null:THREE.BackSide);locals.set(m,L);m.onBeforeCompile=hook(U,part,L,only,src.side===THREE.DoubleSide);m.customProgramCacheKey=()=>'damage';return m}
// the same bends and cuts in the car's sun shadow
function depthMat(U,part,L,only=false){const m=new THREE.MeshDepthMaterial({depthPacking:THREE.RGBADepthPacking});m.onBeforeCompile=s=>{
    Object.assign(s.uniforms,{uL:{value:L},uLi:{value:L.clone().invert()},uPart:{value:part},uOnly:{value:only?1:0},uDbl:{value:1}},U);
    s.vertexShader=s.vertexShader.replace('#include <common>',`#include <common>\n${NOISE}\n${UNI}`).replace('#include <begin_vertex>','#include <begin_vertex>'+VERT);
    s.fragmentShader=s.fragmentShader.replace('#include <common>',`#include <common>\n${NOISE}\n${UNI}`).replace('#include <map_fragment>',FRAG_CUT+'\n#include <map_fragment>')};
  m.customProgramCacheKey=()=>'damageDepth';return m}
export const damageUniforms=()=>({uHit:{value:Array.from({length:NH},()=>new THREE.Vector4())},uFw:{value:new THREE.Vector4()},uRw:{value:new THREE.Vector4()},uFl:{value:new THREE.Vector4()},uDim:{value:new THREE.Vector4(.95,.5,2.6,.95)},uMisc:{value:new THREE.Vector3()},uScr:{value:new THREE.Vector2()}});

const whole=new WeakMap(),pivots=new WeakMap(),locals=new WeakMap();   // kept outside userData: three.js copies that as text when a part is cloned
const PART={body:0,wing_front:1,wing_rear:2},_b=new THREE.Box3();
const SKIP=/glass|lcd|screen|(^|_)sw(_|\.|$)|steer|belt|cintur|foam|head/i,_m=new THREE.Matrix4();
const own=(car,nodes,k,f)=>{const inv=_m.copy(car.matrixWorld).invert().clone();nodes[k]&&nodes[k].traverse(o=>{if(o.isMesh&&!Array.isArray(o.material))f(o,new THREE.Matrix4().multiplyMatrices(inv,o.matrixWorld))})};
// how wide the wings are, where the nose ends and how high the rear wing stands: measured once on each car
const dims=new WeakMap();
function sizeOf(car,nodes){let d=dims.get(car);if(d)return d;car.updateMatrixWorld(true);const box=k=>{const B=new THREE.Box3();own(car,nodes,k,(o,L)=>{const g=o.geometry;if(!g.boundingBox)g.computeBoundingBox();B.union(_b.copy(g.boundingBox).applyMatrix4(L))});return B};
  const f=box('wing_front'),r=box('wing_rear'),b=box('body');d={v:new THREE.Vector4(Math.max(f.max.z,-f.min.z),Math.max(r.max.z,-r.min.z),b.max.x,r.max.y),f:f.getCenter(new THREE.Vector3()),r:r.getCenter(new THREE.Vector3()),fh:f.max.y-f.min.y,rh:r.max.y-r.min.y};dims.set(car,d);return d}
// the car's body and wings get their damaged materials; U is shared by all of the car's versions
export function dressDamage(car,nodes,U,ghost=false){car.updateMatrixWorld(true);U.uDim.value.copy(sizeOf(car,car.userData.lo||nodes).v);
  for(const k in PART)own(car,nodes,k,(o,L)=>{if(ghost){o.customDepthMaterial=depthMat(U,PART[k],L);return}
    if(whole.has(o)||SKIP.test(o.material.name||''))return;whole.set(o,o.material);o.material=damageMat(o.material,U,PART[k],L);o.customDepthMaterial=depthMat(U,PART[k],L)})}
export function undress(nodes){for(const k in PART)nodes&&nodes[k]&&nodes[k].traverse(o=>{if(whole.has(o)){o.material=whole.get(o);whole.delete(o)}if(o.customDepthMaterial)o.customDepthMaterial=undefined})}

// from the car's damage to what is seen. marks: where it was hit, {x, y, z, s (0..1)}, newest last; side: how much of the
// blow the left and right took; scr: rubbing along a barrier, left and right
export function setDamage(U,d,{marks=[],side=[1,1],rear=side,floor=side,scr=[0,0],at=[0,0]}={}){
  const f=d.fw,r=d.rw,loss=(v,w)=>v<.06?0:w*(v<.25?.05+.09*ramp(v,.06,.25):.14+.50*ramp(v,.25,.85));
  U.uFw.value.set(loss(f,side[0]),loss(f,side[1]),clamp(f*.95)*side[0]*.55,clamp(f*.95)*side[1]*.55);
  const rl=(v,w)=>v<.2?0:w*(.10+.42*ramp(v,.2,.85));U.uRw.value.set(rl(r,rear[0]),rl(r,rear[1]),clamp(r)*rear[0]*.55,clamp(r)*rear[1]*.55);
  const fl=(v,w)=>v<.1?0:w*(.2+.8*ramp(v,.1,.8));U.uFl.value.set(fl(d.fl,floor[0]),fl(d.fl,floor[1]),at[0],at[1]);
  U.uMisc.value.set(f>.4?(side[1]-side[0])*-.13*ramp(f,.4,.8):0,f>=.85?.16+.30*(f-.85)/.15:0,r>.3?.55*ramp(r,.3,.85):0);
  U.uScr.value.set(scr[0],scr[1]);
  for(let i=0;i<NH;i++){const m=marks[marks.length-1-i],h=U.uHit.value[i];m?h.set(m.x,m.y,m.z,m.s):h.set(0,0,0,0)}
}
// broken suspension: the wheel leans and points the wrong way (its own pivot, so steering and spin go on inside it)
export function bendWheel(w,lean,toe){let q=pivots.get(w);if(!q){q=new THREE.Group();w.parent.add(q);q.add(w);q.c=w.position.clone();pivots.set(w,q)}
  q.rotation.set(0,toe,lean);q.position.copy(q.c).sub(q.c.clone().applyEuler(q.rotation));}
// the piece that came off a wing: the same wing drawn with only what the car has lost (side 0 left, 1 right), or all that was left of it
export function tornPiece(node,U,part,side=-1){node.updateWorldMatrix(true,true);const only=side>=0,V={...U};for(const k of['uFw','uRw','uFl','uMisc'])V[k]={value:U[k].value.clone()};
  if(only){V.uMisc.value.set(0,0,0);const w=(part===1?V.uFw:V.uRw).value;if(side)w.x=w.z=0;else w.y=w.w=0}
  const g=node.clone(true),src=[];node.traverse(o=>src.push(o));let i=0;g.visible=true;
  g.traverse(o=>{const s=src[i++];if(o.isMesh&&whole.has(s)){const L=locals.get(s.material);if(!L)return;o.visible=true;o.material=damageMat(whole.get(s),V,part,L,only);o.customDepthMaterial=depthMat(V,part,L,only);o.castShadow=true}});return g}
// thrown clear of the car, tumbling round its own middle (fx.js lays it on the road)
const _p=new THREE.Vector3(),rnd=k=>(Math.random()-.5)*k;
function throwPiece(c,m,v,part,side){const u=m.userData,nm=part===1?'wing_front':'wing_rear',n=u.nodes&&u.nodes[nm],S=sizeOf(m,u.lo||u.nodes);if(!n||!m.parent)return;
  const g=tornPiece(n,v.U,part,side),G=new THREE.Group(),C=part===1?S.f:S.r,w=(part===1?S.v.x:S.v.y),l=side<0?0:(part===1?v.U.uFw:v.U.uRw).value.getComponent(side);
  G.position.copy(m.localToWorld(_p.set(C.x,C.y,side<0?0:(side?1:-1)*w*(1-l/2))));g.userData={};n.matrixWorld.decompose(g.position,g.quaternion,g.scale);G.updateMatrixWorld(true);G.attach(g);m.parent.add(G);
  const fx=Math.cos(c.h),fz=Math.sin(c.h),out=side<0?rnd(3):(side?1:-1)*(1.5+Math.random()*3),d=part===1?1:-1,k=.55+Math.random()*.3;
  addLoosePart(G,c.vx*k+fx*d*2-fz*out+rnd(2),1.6+Math.random()*2.6,c.vy*k+fz*d*2+fx*out+rnd(2),c.zSurf??c.z,Math.min(.3,(part===1?S.fh:S.rh)*.5))}

// ---- every frame, for every car (render.js) ----
// c.blows: the real hits (physics.js), where on the car and how hard; c.rub: metres rubbed along a barrier, left and right
const TOP={fw:'f',rw:'r',fl:'b'};
function hitPoint(h){   // the outline of the car in the direction the hit came from
  const r=[h.dx,h.dz],l=Math.hypot(...r)||1,dx=r[0]/l,dz=r[1]/l,x0=h.lon,z0=h.lat,tx=dx>0?(2.55-x0)/dx:dx<0?(-2.45-x0)/dx:1e9,tz=dz>0?(.92-z0)/dz:dz<0?(-.92-z0)/dz:1e9,t=Math.max(0,Math.min(tx,tz)),x=clamp(x0+dx*t,-2.45,2.55),z=clamp(z0+dz*t,-.92,.92);
  return x>1.7?{x,z,y:.24}:x<-1.9?{x,z,y:.5}:{x,z:z*.86,y:.40+Math.random()*.14}}   // the flank stands a little inside the wheels
function clean(m){const v=m.userData.dv;if(!v)return;for(const n of[m.userData.lo||m.userData.nodes,m.userData.hiNodes])if(n){undress(n);for(const k of WHEEL)if(n[k])bendWheel(n[k],0,0)}undress(m.userData.ghost);m.userData.dv=null}
const WHEEL=['wheel_FL','wheel_FR','wheel_RL','wheel_RR'];
export function stepDamage(c,m){const u=m.userData;let v=u.dv;const d=c.dmg;if(!d)return;
  if(v&&(v.c!==c||v.d!==d)){if(v.c===c)c.rub=null;clean(m);v=null}   // a new race, or a rebuilt car
  const hits=c.blows;if(!v&&!(hits&&hits.length)&&!(c.rub&&Math.max(...c.rub)>RUB))return;
  if(c.fade>0)return;   // dissolving: it has its own copies of the materials
  if(!v){v=u.dv={c,d,U:damageUniforms(),marks:[],f:[0,0],r:[0,0],b:[0,0],at:[0,0],bend:[0,0,0,0],was:{fw:0,rw:0,fl:0,su:0},off:{f:[0,0],r:[0,0]},gone:{fw:false,rw:false},pit:c.pitDone,key:''};
    dressDamage(m,u.lo||u.nodes,v.U)}
  if(u.hiNodes&&v.hi!==u.hiNodes){v.hi=u.hiNodes;dressDamage(m,u.hiNodes,v.U);if(u.ghost)dressDamage(m,u.ghost,v.U,true)}
  // where the new hits landed
  let P=null;if(hits&&hits.length){for(const h of hits){P=hitPoint(h);const s=.16+.74*ramp(h.imp,NO_DMG,P.x>1.7||P.x<-1.9?30:21),o=v.marks.find(q=>Math.hypot(q.x-P.x,q.z-P.z)<.45);
      if(o)o.s=Math.min(1,Math.max(o.s,s)+.06);else{v.marks.push({...P,s});if(v.marks.length>NH)v.marks.sort((a,b)=>a.s-b.s).shift()}}hits.length=0;v.key=''}
  // each side takes its share of the blow
  for(const k in TOP){const a=v[TOP[k]],up=d[k]-v.was[k];if(up>1e-4){const z=P?P.z:0,q=rnd(.3),w=[clamp(.62-z*.8+q),clamp(.62+z*.8-q)];a[0]+=up*w[0];a[1]+=up*w[1];if(k==='fl'&&P)v.at=v.at.map((x,i)=>w[i]>.3?P.x:x)}else if(up<0&&d[k]<.02)a[0]=a[1]=0}
  if(d.su-v.was.su>1e-4&&P){const i=(P.x>0?0:2)+(P.z>0?1:0);v.bend[i]=Math.max(v.bend[i],d.su)}
  // the crew's work: a new front wing takes the scars of the nose with it; what is not repaired stays to be seen
  const fixed=c.pit&&c.pit.phase==='box'&&c.pit.t>.9&&d.fw>=.25;   // the old wing is off, the new one comes on
  if(v.was.fw>=.25&&d.fw<.02||fixed)v.marks=v.marks.filter(q=>q.x<1.5);
  if(c.pitDone!==v.pit){v.pit=c.pitDone;c.rub=null;v.marks=v.marks.filter(q=>q.x<-1.5?d.rw>.1:q.x<1.5&&d.su+d.fl>.1)}
  if(!v.marks.length&&!c.rub&&d.fw+d.rw+d.fl+d.su<.03){clean(m);return}
  Object.assign(v.was,d);
  const N=a=>{const t=Math.max(a[0],a[1],1e-6);return[a[0]/t,a[1]/t]},rub=c.rub||[0,0],scr=rub.map(x=>.62*ramp(x,RUB,260)),key=[d.fw,d.rw,d.fl,d.su,fixed,...scr].map(x=>(+x).toFixed(2)).join();
  if(key!==v.key){v.key=key;setDamage(v.U,fixed?{...d,fw:0}:d,{marks:v.marks,side:N(v.f),rear:N(v.r),floor:N(v.b),scr,at:v.at});
    for(const n of[u.lo||u.nodes,u.hiNodes])if(n)for(let i=0;i<4;i++){const w=n[WHEEL[i]],k=ramp(v.bend[i],.22,.8),s=i%2?-1:1;if(w&&k>0)bendWheel(w,s*(.03+.20*k),s*(i<2?.10:.05)*k)}
    // what broke off since the last blow flies away, then the whole wing when nothing holds it any more
    for(const[nm,part,q,un]of[['fw',1,'f','uFw'],['rw',2,'r','uRw']]){if(fixed&&part===1)continue;const L=[v.U[un].value.x,v.U[un].value.y];
      for(const i of[0,1]){if(L[i]<v.off[q][i])v.off[q][i]=L[i];if(L[i]-v.off[q][i]>.12){v.off[q][i]=L[i];if(P)throwPiece(c,m,v,part,i)}}
      const g=d[nm]>=.85;if(g&&!v.gone[nm]&&P)throwPiece(c,m,v,part,-1);v.gone[nm]=g}}
}
const RUB=25;   // metres along a barrier before the paint shows it
// a stop with a new front wing (pitcrew.js): the men carry the broken one away and bring a clean one
export function crewWings(m,old,fresh){const u=m&&m.userData,v=u&&u.dv,n=u&&(u.hiNodes||u.lo||u.nodes),w=n&&n.wing_front;if(!w)return;const src=[];w.traverse(o=>src.push(o));
  const V=v&&{...v.U};if(V)for(const k of['uFw','uMisc','uHit'])V[k]={value:Array.isArray(v.U[k].value)?v.U[k].value.map(x=>x.clone()):v.U[k].value.clone()};
  for(const[h,broken]of[[old,1],[fresh,0]]){if(!h)continue;let i=0;h.children[0].traverse(o=>{const s=src[i++];if(!o.isMesh||!s||!whole.has(s))return;o.material=broken&&V?damageMat(whole.get(s),V,1,locals.get(s.material)):whole.get(s)})}}
// Made ready in the background, in the garage and on the formation lap (render.js warmLater), so that no shader is built in the middle of a
// crash: a stand-in for every kind of damaged material the cars can need, and for every kind that fades when a retired car dissolves
const kept=[],fadeOf=t=>{const y=t.clone();y.onBeforeCompile=t.onBeforeCompile;y.customProgramCacheKey=t.customProgramCacheKey;y.transparent=true;y.depthWrite=false;return y};
export function warmDamage(meshes,pic){const L=[],seen=new Set(),U=damageUniforms(),I=new THREE.Matrix4();kept.length=0;
  // one triangle of the real part, far under the ground
  const tri=o=>{const g=new THREE.BufferGeometry(),q=o.geometry;for(const k in q.attributes)g.setAttribute(k,q.attributes[k]);g.setIndex(q.index);if(q.morphAttributes.position)g.morphAttributes=q.morphAttributes;g.setDrawRange(0,3);return g};
  const put=(o,m,depth)=>{kept.push(m);const g=tri(o),x=o.isSkinnedMesh?new THREE.SkinnedMesh(g,m):new THREE.Mesh(g,m);if(o.isSkinnedMesh)x.skeleton=o.skeleton;if(o.morphTargetInfluences)x.morphTargetInfluences=o.morphTargetInfluences;
    if(depth){x.material=new THREE.MeshBasicMaterial({map:m.map,colorWrite:false,depthWrite:false});x.material.shadowSide=m.side;x.customDepthMaterial=m;x.castShadow=true}
    x.receiveShadow=o.receiveShadow;x.frustumCulled=false;x.position.y=-500;x.userData.depth=!!depth;L.push(x)};
  const kind=(o,t)=>[t.type,Object.keys(t).filter(q=>t[q]&&t[q].isTexture).map(q=>q+t[q].channel+t[q].colorSpace),t.clearcoat>0,t.transmission>0,t.sheen>0,t.iridescence>0,t.vertexColors,t.flatShading,t.alphaTest>0,t.transparent,t.side,o.receiveShadow,!!o.isSkinnedMesh,Object.keys(o.geometry.attributes),t.customProgramCacheKey()].join('|');
  let any=null,any1=null;   // any1: a part painted through its second set of coordinates
  for(const m of meshes){const u=m&&m.userData;if(!u||!u.nodes)continue;sizeOf(m,u.lo||u.nodes);
    for(const n of[u.lo||u.nodes,u.hiNodes])if(n)for(const k in PART)n[k]&&n[k].traverse(o=>{const t=o.material;if(!o.isMesh||Array.isArray(t)||whole.has(o)||SKIP.test(t.name||''))return;any=any||o;if(t.map&&t.map.channel===1&&o.geometry.attributes.uv1)any1=any1||o;
      const key='d'+kind(o,t);if(seen.has(key))return;seen.add(key);const q=damageMat(t,U,0,I);put(o,q);put(o,fadeOf(q))});
    if(u.fadeMats)continue;m.traverse(o=>{if(o.isMesh&&o.geometry)for(const t of[].concat(o.material)){if(!t||t.isShaderMaterial||t.colorWrite===false||t.transparent||whole.has(o))continue;const key=kind(o,t);if(seen.has(key))continue;seen.add(key);put(o,fadeOf(t))}})}
  if(any&&pic)for(const side of[THREE.FrontSide,THREE.BackSide,THREE.DoubleSide])for(const[o,map]of[[any,null],[any,pic],[any1,any1&&any1.material.map]])if(o){const d=depthMat(U,0,I);d.side=side;d.map=map;put(o,d,true)}
  return L}
