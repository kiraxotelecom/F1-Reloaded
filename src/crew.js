// The people of the pit lane: every mechanic and engineer is one instance of a skinned figure (assets/crew/crew_v5.bin, made by
// tools/pit_crew.py from the driver's own race suit). A person is a handful of targets (hips, lean, hands, feet); the limbs are
// solved every frame, all bones go into one texture and each kind of figure is drawn in one call per level of detail.
import * as THREE from 'three';
const DIR='assets/crew/',MAXP=384,NB=20;
const BI={pelvis:0,s1:1,s2:2,s3:3,neck:4,head:5,L:6,R:13};   // per side: clavicle, upperarm, lowerarm, hand, thigh, calf, foot

export async function loadCrew(teamIds,pal,helmIds){
  const pic=n=>new Promise((res,rej)=>{const i=new Image();i.onload=()=>res(i);i.onerror=rej;i.src=DIR+n+'.webp'}),helms=Promise.all(helmIds.map(id=>pic('helmet_'+id)));
  const [buf,...im]=await Promise.all([fetch(DIR+'crew_v5.bin').then(r=>{if(!r.ok)throw Error('crew '+r.status);return r.arrayBuffer()}),...teamIds.map(id=>new Promise((res,rej)=>{const i=new Image();i.onload=()=>res(i);i.onerror=rej;i.src=DIR+`crew_${id}.webp`}))]);
  const hl=new DataView(buf).getUint32(0,true),head=JSON.parse(new TextDecoder().decode(new Uint8Array(buf,4,hl))),base=4+hl,TY={f4:Float32Array,i1:Int8Array,u1:Uint8Array,u2:Uint16Array};
  // suits: one layer per team
  const S=matchMedia('(pointer:coarse)').matches?512:1024,cv=document.createElement('canvas');cv.width=cv.height=S;const g=cv.getContext('2d',{willReadFrequently:true}),data=new Uint8Array(S*S*4*im.length);
  im.forEach((i,k)=>{g.drawImage(i,0,0,S,S);data.set(g.getImageData(0,0,S,S).data,k*S*S*4)});
  const arr=new THREE.DataArrayTexture(data,S,S,im.length);arr.colorSpace=THREE.SRGBColorSpace;arr.generateMipmaps=true;arr.minFilter=THREE.LinearMipmapLinearFilter;arr.magFilter=THREE.LinearFilter;arr.anisotropy=8;arr.needsUpdate=true;arr.onUpdate=()=>{arr.image.data=null;arr.onUpdate=null};
  // helmets: painted by team (1024 x 512 round the head), one shared mask: visor, height of every edge and vent, dark gaps
  const hv=document.createElement('canvas');hv.width=1024;hv.height=512;const hg=hv.getContext('2d',{willReadFrequently:true}),hi=await helms,hd=new Uint8Array(1024*512*4*hi.length);hi.forEach((i,k)=>{hg.drawImage(i,0,0);hd.set(hg.getImageData(0,0,1024,512).data,k*1024*512*4)});
  const ha=new THREE.DataArrayTexture(hd,1024,512,hi.length);ha.colorSpace=THREE.SRGBColorSpace;ha.generateMipmaps=true;ha.minFilter=THREE.LinearMipmapLinearFilter;ha.magFilter=THREE.LinearFilter;ha.wrapS=THREE.RepeatWrapping;ha.anisotropy=8;ha.needsUpdate=true;ha.onUpdate=()=>{ha.image.data=null;ha.onUpdate=null};
  const tl=new THREE.TextureLoader(),hm=tl.load(DIR+'helmet_m.webp'),nm=tl.load(DIR+'crew_n.webp'),skin=tl.load(DIR+'crew_skin.webp');nm.flipY=skin.flipY=hm.flipY=false;hm.wrapS=THREE.RepeatWrapping;hm.anisotropy=8;skin.colorSpace=THREE.SRGBColorSpace;nm.anisotropy=4;
  const bones=new Float32Array(NB*3*4*MAXP),bt=new THREE.DataTexture(bones,NB*3,MAXP,THREE.RGBAFormat,THREE.FloatType);bt.needsUpdate=true;
  const U={bT:{value:bt},suitA:{value:arr},helmA:{value:ha},helmM:{value:hm},skinT:{value:skin},pal:{value:pal.flat().map(c=>new THREE.Color(c))},dim:{value:new THREE.Vector3(1,1,0)},fanC:{value:Array.from({length:8},()=>new THREE.Color(.5,.5,.5))}};
  const vHead=`attribute vec4 joint,weight;attribute float part;attribute vec4 inst;uniform highp sampler2D bT;
    mat4 bn(float j){int x=int(j+.5)*3,y=int(inst.x+.5);vec4 a=texelFetch(bT,ivec2(x,y),0),b=texelFetch(bT,ivec2(x+1,y),0),c=texelFetch(bT,ivec2(x+2,y),0);return transpose(mat4(a,b,c,vec4(0,0,0,1)));}
    mat4 skM(){vec4 w=weight/dot(weight,vec4(1.));return bn(joint.x)*w.x+bn(joint.y)*w.y+bn(joint.z)*w.z+bn(joint.w)*w.w;}\n`;
  const mt=new THREE.MeshStandardMaterial({color:0xffffff,roughness:0.8,normalMap:nm});mt.normalScale.set(0.9,0.9);
  mt.onBeforeCompile=s=>{Object.assign(s.uniforms,U);
    s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\n'+vHead+'varying vec3 vRest;flat varying vec4 vI;flat varying float vPart;varying vec2 vU;')
      .replace('#include <beginnormal_vertex>','mat4 sk=skM();vec3 objectNormal=mat3(sk)*normal;')
      .replace('#include <begin_vertex>','vec3 transformed=(sk*vec4(position,1.)).xyz;vRest=position;vI=inst;vPart=part;vU=uv;');
    s.fragmentShader=s.fragmentShader.replace('#include <common>',`#include <common>
      precision highp sampler2DArray;uniform sampler2DArray suitA,helmA;uniform sampler2D helmM;vec3 hM;uniform sampler2D skinT;uniform vec3 pal[${pal.length*6}],fanC[8],dim;varying vec3 vRest;flat varying vec4 vI;flat varying float vPart;varying vec2 vU;float cR,cM;`)
      .replace('#include <map_fragment>',`{int t=int(vI.y+.5)*6,p=int(vPart+.5);vec3 c=vec3(.02);cR=.8;float h=${head.joints.head[0][1].toFixed(4)};
        vec4 su=texture(suitA,vec3(vU,vI.y)),sk=texture2D(skinT,vU);   // sampled outside the branches: correct mip levels
        vec4 he=texture(helmA,vec3(vU,vI.y));hM=texture2D(helmM,vU).rgb;cM=0.;
        vec3 tone=vI.z<.33?vec3(1.02,.98,.95):vI.z<.66?vec3(.74,.62,.54):vec3(.36,.26,.21);
        if(p==0){c=su.rgb;if(vI.w>.5&&vRest.y<${(head.joints.spine_01[0][1]+0.0).toFixed(3)}&&abs(vRest.z)<.33)c=vec3(.014,.016,.02);}
        else if(p==1){c=pal[t];cR=.7;}else if(p==2){c=pal[t+1];cR=.55;}
        else if(p==3){c=he.rgb*(1.-.94*hM.b);cR=mix(mix(.24,.09,hM.r),.8,hM.b);cM=hM.r*.85;}
        else if(p==13){c=vec3(.32,.33,.35);cR=.3;cM=.85;}
        else if(p==4){if(vI.w>0.&&fract(vI.x*.37)>.2)discard;c=vec3(.012,.014,.02);cR=.07;}
        else if(p==6){vec3 q=vRest-vec3(${head.joints.head[0][0].toFixed(4)},h,0.);vec3 bare=sk.rgb;bare=mix(vec3(.60,.33,.19),bare,max(smoothstep(.035,.055,q.y),smoothstep(.15,.29,dot(sk.rgb,vec3(.3333)))));c=bare*tone;float hair=smoothstep(.005,-.012,q.x+(.06-q.y)*.25)*smoothstep(-.012,.012,q.y);c=mix(c,vec3(.018,.012,.009),hair*.94);cR=mix(.5,.85,hair);}
        else if(p==7){c=pal[t+4];cR=.85;}else if(p==9){c=vI.w>.5?vec3(.56,.31,.21)*tone:vec3(.016,.017,.02);cR=.55;}else if(p==8)cR=.45;
        else if(p==10){vec2 e=vec2(vRest.y-${head.eye[1].toFixed(4)},abs(vRest.z)-${head.eye[2].toFixed(4)});float r=length(e);c=mix(vec3(.62,.60,.58),mix(vec3(.16,.085,.04),vec3(.10,.16,.20),step(.82,fract(vI.x*.61))),1.-smoothstep(.0055,.0062,r));c=mix(c,vec3(.004),1.-smoothstep(.0024,.0030,r));c*=mix(.55,1.,smoothstep(.0085,.002,e.x));cR=.18;}
        else if(p==12){c=pal[t+5]*.72;cR=.9;}else if(p==11){c=vec3(.022,.015,.011);cR=.8;}
        // fans in their own clothes (inst.w = 2): shirt in one of the crowd's colours, some short sleeved, some with a stripe or a cap
        if(vI.w>1.5){float a=fract(vI.x*.618+.53),b=fract(vI.x*.377+.4),e=fract(vI.x*.771+.2);vec3 flesh=vec3(.56,.31,.21)*tone;if(p==8||p==7&&a<.5)discard;
          if(p==0){if(vRest.y<${(head.joints.spine_01[0][1]-.04).toFixed(3)}&&abs(vRest.z)<.33)c=mix(vec3(.022,.032,.06),vec3(.03,.03,.032),step(.5,b));else{c=fanC[int(b*7.99)]*.62;float up=vRest.y-1.33;if(e>.55&&abs(up)<.035&&abs(vRest.z)<.2)c=fanC[int(e*7.99)]*.62+.02;if(a>.35&&abs(vRest.z)>.31)c=flesh;}cR=.85;}
          else if(p==7)c=fanC[int(e*7.99)]*.6;else if(p==12||p==9){c=flesh;cR=.55;}else if(p==2)c=vec3(.5);
          else if(p==6&&a<.5&&vRest.y>h+.095){c=mix(vec3(.018,.012,.009),vec3(.09,.05,.025),step(.6,e));cR=.85;}}
        diffuseColor.rgb=c;}`)
      // dim: how much of the light the near and the far ones keep, and the edge of light round them (a dark crowd below a bright stage)
      .replace('#include <opaque_fragment>','outgoingLight=outgoingLight*mix(dim.x,dim.y,smoothstep(1.2,3.8,vViewPosition.z))+dim.z*pow(1.-saturate(dot(normalize(vNormal),normalize(vViewPosition))),3.)*smoothstep(0.,.18,dot(normalize(vNormal),normalize(vViewPosition)))*vec3(1.,.95,.88);\n#include <opaque_fragment>')
      .replace('#include <roughnessmap_fragment>','float roughnessFactor=cR;').replace('#include <metalnessmap_fragment>','float metalnessFactor=cM;')
      .replace('#include <normal_fragment_maps>',THREE.ShaderChunk.normal_fragment_maps.replace('mapN.xy *= normalScale;','mapN.xy*=normalScale*step(vPart,.5);if(vPart>.5)mapN=vec3(0.,0.,1.);')+`
        if(vPart>2.5&&vPart<3.5){vec2 dx=dFdx(vU),dy=dFdy(vU);vec2 dH=vec2(texture2D(helmM,vU+dx).g-hM.g,texture2D(helmM,vU+dy).g-hM.g)*.0045*step(abs(dx.x)+abs(dy.x),.03)*step(.035,vU.y);vec3 sx=dFdx(-vViewPosition),sy=dFdy(-vViewPosition),r1=cross(sy,normal),r2=cross(normal,sx);float dt=dot(sx,r1);normal=normalize(abs(dt)*normal-sign(dt)*(dH.x*r1+dH.y*r2));}`)};
  mt.customProgramCacheKey=()=>'crew6';
  const dm=new THREE.MeshDepthMaterial({depthPacking:THREE.RGBADepthPacking});dm.onBeforeCompile=s=>{Object.assign(s.uniforms,U);s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\n'+vHead).replace('#include <begin_vertex>','vec3 transformed=(skM()*vec4(position,1.)).xyz;')};dm.customProgramCacheKey=()=>'crew3d';
  const root=new THREE.Group(),L={};root.name='crew-people';
  for(const[n,r]of Object.entries(head.levels)){const G=new THREE.InstancedBufferGeometry(),at=(k)=>{const[o,l,t]=r[k];return new TY[t](buf,base+o,l)};
    G.setAttribute('position',new THREE.BufferAttribute(at('pos'),3));G.setAttribute('normal',new THREE.BufferAttribute(at('nrm'),3,true));G.setAttribute('uv',new THREE.BufferAttribute(at('uv'),2));
    G.setAttribute('joint',new THREE.BufferAttribute(at('joint'),4));G.setAttribute('weight',new THREE.BufferAttribute(at('weight'),4,true));G.setAttribute('part',new THREE.BufferAttribute(at('part'),1));G.setIndex(new THREE.BufferAttribute(at('index'),1));
    const ia=new THREE.InstancedBufferAttribute(new Float32Array(MAXP*4),4);ia.setUsage(THREE.DynamicDrawUsage);G.setAttribute('inst',ia);G.instanceCount=0;
    const m=new THREE.Mesh(G,mt);m.customDepthMaterial=dm;m.frustumCulled=false;m.castShadow=n.endsWith('0');m.receiveShadow=true;m.userData.shadowSet=true;root.add(m);L[n]=m}
  // rest joints
  const J=head.joints,q=(a,b)=>[b[0]-a[0],b[1]-a[1],b[2]-a[2]],len=v=>Math.hypot(...v),R={hip:J.pelvis[0],off:{},side:[]};
  R.s1=q(J.pelvis[0],J.spine_01[0]);R.s2=q(J.spine_01[0],J.spine_02[0]);R.s3=q(J.spine_02[0],J.spine_03[0]);R.nk=q(J.spine_03[0],J.neck_01[0]);R.hd=q(J.neck_01[0],J.head[0]);
  for(const s of'lr'){const a=J['upperarm_'+s][0],e=J['lowerarm_'+s][0],w=J['hand_'+s][0],t=J['thigh_'+s][0],k=J['calf_'+s][0],f=J['foot_'+s][0];
    R.side.push({cl:J['clavicle_'+s][0],clo:q(J.spine_03[0],J['clavicle_'+s][0]),sho:q(J.spine_03[0],a),hipo:q(J.pelvis[0],t),a,e,w,t,k,f,la:len(q(a,e)),lb:len(q(e,w)),lt:len(q(t,k)),lc:len(q(k,f)),
      Bu:basis(q(a,e),[-1,0,0]),Bl:basis(q(e,w),[-1,0,0]),Bh:basis(q(w,J['hand_'+s][1]),[-1,0,0]),Bt:basis(q(t,k),[1,0,0]),Bc:basis(q(k,f),[1,0,0])})}
  R.ankle=J.foot_l[0][1];R.J=J;
  return{root,L,R,bones,bt,U,people:[]}}

function basis(d,h){const l=Math.hypot(d[0],d[1],d[2])||1,a=d[0]/l,b=d[1]/l,c=d[2]/l,k=h[0]*a+h[1]*b+h[2]*c;let x=h[0]-a*k,y=h[1]-b*k,z=h[2]-c*k;const m=Math.hypot(x,y,z)||1;x/=m;y/=m;z/=m;return[a,b,c,x,y,z,b*z-c*y,c*x-a*z,a*y-b*x]}   // rows: direction, hint, side
function turn(B1,B0,o){for(let r=0;r<3;r++)for(let c=0;c<3;c++)o[r*3+c]=B1[r]*B0[c]+B1[3+r]*B0[3+c]+B1[6+r]*B0[6+c];return o}   // rest -> new
const rot=(M,v)=>[M[0]*v[0]+M[1]*v[1]+M[2]*v[2],M[3]*v[0]+M[4]*v[1]+M[5]*v[2],M[6]*v[0]+M[7]*v[1]+M[8]*v[2]],add=(a,b)=>[a[0]+b[0],a[1]+b[1],a[2]+b[2]];
// lean forward (about z), roll to his right (about x), twist to his right (about y)
function tilt(ln,ro,tw){const c=Math.cos(ln),s=Math.sin(ln),a=Math.cos(ro),b=Math.sin(ro),p=Math.cos(tw),q=Math.sin(tw),
    m=[c,s*a,-s*b,-s,c*a,-c*b,0,b,a];return[p*m[0]-q*m[6],p*m[1]-q*m[7],p*m[2]-q*m[8],m[3],m[4],m[5],q*m[0]+p*m[6],q*m[1]+p*m[7],q*m[2]+p*m[8]]}

// ---- pose targets (metres and radians, figure's own frame: x forward, y up, z right) ----
// hx hy hz hips, ln lean, ro roll, tw twist, hp / hw head pitch / turn, a = left hand, b = right hand, f = left ankle, g = right ankle, fp / gp foot pitch, kn = knees apart
const KEYS=['hx','hy','hz','ln','ro','tw','hp','hw','ax','ay','az','bx','by','bz','fx','fy','fz','gx','gy','gz','fp','gp','kn'],KI=Object.fromEntries(KEYS.map((k,i)=>[k,i]));
const base={hx:0,hy:.95,hz:0,ln:.03,ro:0,tw:0,hp:0,hw:0,ax:.06,ay:.82,az:-.27,bx:.06,by:.82,bz:.27,fx:0,fy:0,fz:-.13,gx:0,gy:0,gz:.13,fp:0,gp:0,kn:.12};
export const POSE={stand:{},
  back:{ln:-.02,ax:-.16,ay:.9,az:-.07,bx:-.17,by:.92,bz:.07},                                       // hands behind the back
  fold:{ax:.22,ay:1.16,az:.10,bx:.25,by:1.12,bz:-.10,fz:-.17,gz:.17},                                // arms folded
  hips:{ax:.05,ay:1.0,az:-.21,bx:.05,by:1.0,bz:.21,fz:-.18,gz:.18},
  ready:{hy:.86,ln:.3,ax:.34,ay:.95,az:-.2,bx:.34,by:.95,bz:.2,fx:-.12,fz:-.2,gx:.16,gz:.2,kn:.3},   // knees bent, waiting for the car
  sit:{hx:-.05,hy:.56,ln:.14,ax:.34,ay:.68,az:-.17,bx:.34,by:.68,bz:.17,fx:.42,fz:-.17,gx:.42,gz:.17,kn:.25},
  slump:{hx:-.05,hy:.56,ln:.5,hp:.1,ax:.42,ay:.62,az:-.05,bx:.42,by:.6,bz:.05,fx:.4,fz:-.22,gx:.4,gz:.22,kn:.45},
  kneel:{hy:.52,ln:.3,ax:.5,ay:.45,az:-.12,bx:.5,by:.42,bz:.1,fx:.4,fz:-.2,gx:-.42,gz:.16,gp:1.15,gy:.06,kn:.2},   // right knee on the ground
  type:{hx:-.05,hy:.56,ln:.12,ax:.42,ay:.84,az:-.14,bx:.42,by:.84,bz:.14,fx:.36,fz:-.17,gx:.36,gz:.17,kn:.2},
  watch:{hx:-.03,hy:.56,ln:.26,hp:-.06,ax:.40,ay:.86,az:-.05,bx:.38,by:.86,bz:.08,fx:.30,fz:-.15,gx:.30,gz:.15,kn:.2},   // leaning on the desk, eyes on the track
  call:{hx:-.05,hy:.56,ln:.10,ax:.42,ay:.86,az:-.16,bx:.10,by:1.12,bz:.17,fx:.32,fz:-.17,gx:.32,gz:.17,kn:.2},      // talking to the driver
  desk:{ln:.2,hp:.1,ax:.42,ay:.98,az:-.2,bx:.42,by:.98,bz:.2},
  hold:{ax:.36,ay:1.1,az:-.1,bx:.3,by:1.12,bz:.12,hp:.35},                                           // tablet / clipboard
  radio:{ax:.1,ay:1.52,az:-.13,bx:.2,by:1.0,bz:.2,ln:.05},                                           // a hand on the headset
};
export const pose=(n,o)=>({...base,...POSE[n],...o});

export class Person{
  constructor(sys,o){Object.assign(this,{team:0,tone:0,eng:0,x:0,y:0,z:0,h:0,vx:0,vz:0,ph:Math.random()*6,sp:0,k:9,scale:1,vis:true,ank:sys.R.ankle},o);this.seed=Math.random()*100;this.i=sys.people.length;sys.people.push(this);this.t=Float32Array.from(KEYS,k=>base[k]);this.c=this.t.slice();this.hand=[[0,0,0],[0,0,0]];this.fresh=true;this.tx=this.x;this.tz=this.z;this.th=this.h;this.max=1.5;this.near=0}
  set(p){for(const k in p){const i=KI[k];if(i!==undefined)this.t[i]=p[k]}return this}
  goal(x,z,h,max=1.5){this.tx=x;this.tz=z;this.th=h;this.max=max}
  jump(){this.x=this.tx;this.z=this.tz;this.h=this.th;this.sp=0;this.vx=this.vz=0;this.fresh=true}
  local(x,y,z){const c=Math.cos(this.h),s=Math.sin(this.h),dx=x-this.x,dz=z-this.z,k=1/this.scale;return[(c*dx+s*dz)*k,(y-this.y)*k,(-s*dx+c*dz)*k]}   // world -> own frame
  hands(a,b){const t=this.t;if(a){const p=this.local(...a);t[8]=p[0];t[9]=p[1];t[10]=p[2]}if(b){const p=this.local(...b);t[11]=p[0];t[12]=p[1];t[13]=p[2]}}
}
const wrap=a=>a-Math.PI*2*Math.round(a/(Math.PI*2));

export function stepPerson(m,dt,now){
  // walk or run to the goal; turn into the way he goes when it is far, face the goal heading near it
  // m.nav(m, now): the next corner on his way round what stands between him and his goal (pitcrew.js), or null
  const via=m.nav&&(m.tx-m.x)**2+(m.tz-m.z)**2>.4?m.nav(m,now):null,dx=(via?via[0]:m.tx)-m.x,dz=(via?via[1]:m.tz)-m.z,d=Math.hypot(dx,dz),want=via?m.max:d>.02?Math.min(m.max,d*5):0,a=1-Math.exp(-dt*9);
  m.vx+=((d>.02?dx/d*want:0)-m.vx)*a;m.vz+=((d>.02?dz/d*want:0)-m.vz)*a;m.x+=m.vx*dt;m.z+=m.vz*dt;const sp=m.sp=Math.hypot(m.vx,m.vz);
  const face=via||d>1.3&&!m.side?Math.atan2(dz,dx):m.th;m.h+=wrap(face-m.h)*(1-Math.exp(-dt*(via||d>1.3?9:7)));
  m.ph+=sp*dt*(sp>2.2?3.1:4.2);const k=m.fresh?1:1-Math.exp(-dt*m.k),c=m.c,t=m.t;for(let i=0;i<c.length;i++)c[i]+=(t[i]-c[i])*k;m.fresh=false}

const O=new Float32Array(9);
export function solve(sys,m,now){
  const R=sys.R,c=m.c,B=sys.bones,row=m.i*NB*12,ch=Math.cos(m.h),sh=Math.sin(m.h),S=m.scale,br=Math.sin(now*.0011+m.seed)*.012,sway=Math.sin(now*.0006+m.seed*3)*.02;
  const g=Math.min(1,m.sp/1.0),run=Math.max(0,Math.min(1,(m.sp-1.8)/1.6)),st=(.22+.17*run)*g,sn=Math.sin(m.ph),cs=Math.cos(m.ph),lx=m.sp>.05?(ch*m.vx+sh*m.vz)/m.sp:1,lz=m.sp>.05?(-sh*m.vx+ch*m.vz)/m.sp:0;
  // write bone b: new = D * (rest - r0) + p, then turned and moved into the world
  const put=(b,D,r0,p)=>{const o=row+b*12,tx=(p[0]-(D[0]*r0[0]+D[1]*r0[1]+D[2]*r0[2]))*S,ty=(p[1]-(D[3]*r0[0]+D[4]*r0[1]+D[5]*r0[2]))*S,tz=(p[2]-(D[6]*r0[0]+D[7]*r0[1]+D[8]*r0[2]))*S;
    for(let i=0;i<3;i++){const X=D[i]*S,Y=D[3+i]*S,Z=D[6+i]*S;B[o+i]=ch*X-sh*Z;B[o+4+i]=Y;B[o+8+i]=sh*X+ch*Z}B[o+3]=m.x-sys.ox+ch*tx-sh*tz;B[o+7]=m.y-sys.oy+ty;B[o+11]=m.z-sys.oz+sh*tx+ch*tz};
  const J=R.J,bob=g*(Math.abs(cs)*.035-.03)*(1+run),hip=[c[0]+g*.0,c[1]*R.hip[1]/.95+bob-run*.05*g,c[2]],ln=c[3]+br*.5+g*(.05+.17*run),ro=c[4]+sway*.4,tw=c[5]+sway,D0=tilt(ln*.45,ro*.5,tw*.15+sn*.12*g),D1=tilt(ln*.65,ro*.7,tw*.4),D2=tilt(ln*.85,ro*.9,tw*.7),D3=tilt(ln,ro,tw-sn*.14*g);
  put(0,D0,J.pelvis[0],hip);const p1=add(hip,rot(D0,R.s1));put(1,D1,J.spine_01[0],p1);const p2=add(p1,rot(D1,R.s2));put(2,D2,J.spine_02[0],p2);const p3=add(p2,rot(D2,R.s3));put(3,D3,J.spine_03[0],p3);
  const pn=add(p3,rot(D3,R.nk)),hw=c[7]+Math.sin(now*.00035+m.seed*7)*(m.look??.12),D4=tilt(ln*.5+c[6]*.5,ro*.5,tw+hw*.4),D5=tilt(ln*.2+c[6],ro*.2,tw+hw);put(4,D4,J.neck_01[0],pn);put(5,D5,J.head[0],add(pn,rot(D4,R.hd)));
  for(let s=0;s<2;s++){const q=R.side[s],sd=s?1:-1,b=s?13:6;put(b,D3,q.cl,add(p3,rot(D3,q.clo)));
    // arm: two bones to the hand target, elbow back, down and out
    const A=add(p3,rot(D3,q.sho)),ha=8+s*3,sw=(s?-1:1)*sn*(.17+.16*run)*g*(m.carry?0:1),w=[c[ha]+sw+(m.carry?0:run*g*.12),c[ha+1]+br*.6+(m.carry?0:run*g*.2+Math.abs(sw)*.3),c[ha+2]];limb(A,w,q.la,q.lb,[-.55,-.6,.45*sd]);
    turn(basis([E[0]-A[0],E[1]-A[1],E[2]-A[2]],P),q.Bu,O);put(b+1,O,q.a,A);const f=[W[0]-E[0],W[1]-E[1],W[2]-E[2]],BB=basis(f,P);turn(BB,q.Bl,O);put(b+2,O,q.e,E);turn(BB,q.Bh,O);put(b+3,O,q.w,W);const h=m.hand[s];h[0]=m.x+(ch*W[0]-sh*W[2])*S;h[1]=m.y+W[1]*S;h[2]=m.z+(sh*W[0]+ch*W[2])*S;
    // leg: ankle target, knee forward
    const H=add(hip,rot(D0,q.hipo)),fa=14+s*3,gs=s?-sn:sn,gl=Math.max(0,(s?-cs:cs))*g,an=[c[fa]*(1-g*.8)+lx*st*gs*1.35,c[fa+1]+R.ankle+gl*(.09+.16*run),c[fa+2]*(1-g*.35)+lz*st*gs],kn=c[22]*sd;limb(H,an,q.lt,q.lc,[1,0,kn]);
    turn(basis([E[0]-H[0],E[1]-H[1],E[2]-H[2]],P),q.Bt,O);put(b+4,O,q.t,H);turn(basis([W[0]-E[0],W[1]-E[1],W[2]-E[2]],P),q.Bc,O);put(b+5,O,q.k,E);put(b+6,tilt(c[20+s]+gl*(.35+.5*run)-Math.max(0,gs)*.15*g,0,kn*.5*(1-g)),q.f,W)}
}
const E=[0,0,0],W=[0,0,0],P=[0,0,0];
function limb(A,T,l1,l2,pole){let x=T[0]-A[0],y=T[1]-A[1],z=T[2]-A[2],d=Math.hypot(x,y,z)||1e-3;x/=d;y/=d;z/=d;d=Math.max(Math.abs(l1-l2)+.02,Math.min(d,l1+l2-.004));const k=pole[0]*x+pole[1]*y+pole[2]*z;let a=pole[0]-x*k,b=pole[1]-y*k,c=pole[2]-z*k;const n=Math.hypot(a,b,c)||1;a/=n;b/=n;c/=n;
  const e=(l1*l1-l2*l2+d*d)/(2*d),h=Math.sqrt(Math.max(0,l1*l1-e*e));E[0]=A[0]+x*e+a*h;E[1]=A[1]+y*e+b*h;E[2]=A[2]+z*e+c*h;W[0]=A[0]+x*d;W[1]=A[1]+y*d;W[2]=A[2]+z*d;P[0]=a;P[1]=b;P[2]=c}

// send the visible people to the graphics card: near ones detailed, the rest light
export function drawCrew(sys,cam,near=16){
  const n={crew0:0,crew1:0,eng0:0,eng1:0};for(const m of sys.people){if(!m.vis)continue;const d=(m.x-cam.x)**2+(m.z-cam.z)**2,k=(m.eng?'eng':'crew')+(d<near*near?0:1),a=sys.L[k].geometry.attributes.inst.array,o=n[k]++*4;a[o]=m.i;a[o+1]=m.team;a[o+2]=m.tone;a[o+3]=m.eng}
  for(const k in n){const M=sys.L[k];M.visible=n[k]>0;M.geometry.instanceCount=n[k];M.geometry.attributes.inst.needsUpdate=true}sys.bt.needsUpdate=true}
export const MAX_PEOPLE=MAXP;
