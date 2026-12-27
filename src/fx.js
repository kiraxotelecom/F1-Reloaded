// Race effects (PLAN Phase M stage 6): tyre smoke (launch wheelspin, heavy braking / lock-ups), dust and gravel spray
// off the track, a little grit on the kerbs, sparks from the floor at top speed. Two instanced, camera-facing particle
// pools updated on the CPU (no allocation per frame); cars far from the camera emit nothing.
import * as THREE from 'three';
import{NO_DMG}from'./physics.js';

const MAXP=1500,MAXS=600;
// four different smoke billows, made once: density in r, the way each bit of it faces in g / b (so the sun shades it)
const puffTex=(()=>{const N=128,W=N*2,D=new Uint8Array(W*W*4),h=(x,y,s)=>{const v=Math.sin(x*127.1+y*311.7+s*74.7)*43758.5453;return v-Math.floor(v)};
  const vn=(x,y,s)=>{const i=Math.floor(x),j=Math.floor(y),a=x-i,b=y-j,u=a*a*(3-2*a),v=b*b*(3-2*b);return(h(i,j,s)*(1-u)+h(i+1,j,s)*u)*(1-v)+(h(i,j+1,s)*(1-u)+h(i+1,j+1,s)*u)*v};
  for(let t=0;t<4;t++){const F=new Float32Array(N*N);
    for(let y=0;y<N;y++)for(let x=0;x<N;x++){const u=x/N*2-1,v=y/N*2-1;let n=0,am=.5,f=2.2;const wx=vn(u*2+9,v*2,t)*.7,wy=vn(u*2,v*2+5,t+7)*.7;
      for(let o=0;o<5;o++){{const q=vn((u+wx)*f+20,(v+wy)*f+20,t*3+o);n+=am*(q*.65+(1-Math.abs(q*2-1))*.35)}am*=.52;f*=2.05}   // billowy, not blobby
      const r=Math.hypot(u,v);const s=Math.max(0,1-r);F[y*N+x]=Math.max(0,Math.min(1,s*(1.1+s)*(n*2.1-.42)))}
    for(let y=0;y<N;y++)for(let x=0;x<N;x++){const at=(a,b)=>F[Math.max(0,Math.min(N-1,b))*N+Math.max(0,Math.min(N-1,a))],u=x/N*2-1,v=y/N*2-1;
      let nx=(at(x-2,y)-at(x+2,y))*2.2+u*.75,ny=(at(x,y-2)-at(x,y+2))*2.2+v*.75;const l=Math.hypot(nx,ny,.6),o=((y+(t>>1)*N)*W+x+(t&1)*N)*4;
      D[o]=F[y*N+x]*255;D[o+1]=(nx/l*.5+.5)*255;D[o+2]=(ny/l*.5+.5)*255;D[o+3]=255}}
  const x=new THREE.DataTexture(D,W,W);x.minFilter=THREE.LinearMipmapLinearFilter;x.magFilter=THREE.LinearFilter;x.generateMipmaps=true;x.needsUpdate=true;return x})();

function pool(n,attrs){const g=new THREE.InstancedBufferGeometry();const q=new THREE.PlaneGeometry(1,1);g.index=q.index;g.setAttribute('position',q.attributes.position);g.setAttribute('uv',q.attributes.uv);
  const A={};for(const[k,sz]of attrs){A[k]=new THREE.InstancedBufferAttribute(new Float32Array(n*sz),sz);A[k].setUsage(THREE.DynamicDrawUsage);g.setAttribute(k,A[k])}g.instanceCount=0;return{g,A}}

// smoke / dust: billows shaded by the sun, melting into the road (no hard edge where they meet it) and breaking up into
// wisps as they thin out, instead of fading as one flat disc
const S=pool(MAXP,[['iPos',3],['iSz',1],['iCol',4],['iRot',1],['iAux',3]]);   // iAux: which billow, how far broken up 0..1, ground height
const smokeMat=new THREE.ShaderMaterial({uniforms:{map:{value:puffTex},uLit:{value:1},uSun:{value:new THREE.Vector3(0,1,0)}},transparent:true,depthWrite:false,
  vertexShader:`attribute vec3 iPos,iAux;attribute float iSz,iRot;attribute vec4 iCol;varying vec2 vUv;varying vec4 vC;varying vec4 vF;varying vec2 vR;
    void main(){vUv=(uv*.94+.03+vec2(mod(iAux.x,2.),floor(iAux.x*.5)))*.5;vC=iCol;vec4 mv=modelViewMatrix*vec4(iPos,1.0);float c=cos(iRot),s=sin(iRot);vR=vec2(c,s);
      vec2 o=mat2(c,-s,s,c)*position.xy*iSz;mv.xy+=o;
      float wy=iPos.y+viewMatrix[1][0]*o.x+viewMatrix[1][1]*o.y;vF=vec4(iAux.y,(wy-iAux.z)/max(.12,iSz*.22),smoothstep(.5,2.6,-mv.z),0.);gl_Position=projectionMatrix*mv;}`,
  fragmentShader:`uniform sampler2D map;uniform float uLit;uniform vec3 uSun;varying vec2 vUv;varying vec4 vC;varying vec4 vF;varying vec2 vR;
    void main(){vec3 t=texture2D(map,vUv).rgb;float e=vF.x*vF.x*.5;float a=smoothstep(e,e+.95,t.r)*vC.a*vF.z*clamp(vF.y,0.,1.);if(a<0.004)discard;
      vec2 n=t.gb*2.-1.;n=mat2(vR.x,-vR.y,vR.y,vR.x)*n;float nz=sqrt(max(0.,1.-dot(n,n)));
      float d=dot(vec3(n,nz),uSun)*.5+.5,thin=1.-t.r;float back=pow(max(0.,-uSun.z),3.)*thin;
      gl_FragColor=vec4(vC.rgb*uLit*(mix(vec3(.50,.54,.62),vec3(1.06,1.03,.97),d*d*.4+d*.6)+back*.5),a);}`});
const smoke=new THREE.Mesh(S.g,smokeMat);smoke.frustumCulled=false;smoke.renderOrder=3;

// sparks: hot metal. Thin streaks as long as they travel in a camera's shutter, white-yellow when struck, cooling through
// orange to dark red; they bounce off the road
const K=pool(MAXS,[['iPos',3],['iVel',3],['iA',2]]);   // iA: heat 1..0, thickness
const sparkMat=new THREE.ShaderMaterial({uniforms:{uCam:{value:new THREE.Vector3()}},transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,
  vertexShader:`attribute vec3 iPos,iVel;attribute vec2 iA;uniform vec3 uCam;varying float vA;varying vec2 vX;
    void main(){vA=iA.x;vX=position.xy;vec4 a=modelViewMatrix*vec4(iPos,1.0),b=modelViewMatrix*vec4(iPos-(iVel-uCam*.75)*0.011,1.0);
      vec2 d=b.xy-a.xy;float L=max(length(d),0.012);vec2 ax=d/L,px=vec2(-ax.y,ax.x);
      vec4 mv=mix(a,b,position.x+0.5);mv.xy+=px*position.y*max(iA.y,-mv.z*.0011);gl_Position=projectionMatrix*mv;}`,
  fragmentShader:`varying float vA;varying vec2 vX;void main(){float w=1.-smoothstep(.1,.5,abs(vX.y)),t=.5-vX.x;
    vec3 c=mix(vec3(.55,.04,.0),vec3(3.2,.85,.1),smoothstep(0.,.45,vA));c=mix(c,vec3(5.,3.6,1.7),smoothstep(.55,1.,vA));
    gl_FragColor=vec4(c*w*t*t*smoothstep(0.,.12,vA),1.0);}`});
const sparks=new THREE.Mesh(K.g,sparkMat);sparks.frustumCulled=false;sparks.renderOrder=4;

// particle state (structure of arrays)
const P={n:0,x:new Float32Array(MAXP*3),v:new Float32Array(MAXP*3),age:new Float32Array(MAXP),life:new Float32Array(MAXP),s0:new Float32Array(MAXP),s1:new Float32Array(MAXP),
  a0:new Float32Array(MAXP),col:new Float32Array(MAXP*3),rot:new Float32Array(MAXP),spin:new Float32Array(MAXP),rise:new Float32Array(MAXP),g:new Float32Array(MAXP),drag:new Float32Array(MAXP),tile:new Float32Array(MAXP)};
const Q={n:0,x:new Float32Array(MAXS*3),v:new Float32Array(MAXS*3),age:new Float32Array(MAXS),life:new Float32Array(MAXS),g:new Float32Array(MAXS),w:new Float32Array(MAXS)};
let gy=0;   // ground height under whatever is being thrown up (set per car)
const R=Math.random;

function puff(x,y,z,vx,vy,vz,life,s0,s1,a0,r,g,b,rise,drag=1.8){if(P.n>=MAXP)return;const i=P.n++,k=i*3;P.g[i]=gy;P.drag[i]=drag;P.tile[i]=R()*4|0;
  P.x[k]=x;P.x[k+1]=y;P.x[k+2]=z;P.v[k]=vx;P.v[k+1]=vy;P.v[k+2]=vz;P.age[i]=0;P.life[i]=life;P.s0[i]=s0;P.s1[i]=s1;P.a0[i]=a0;
  P.col[k]=r;P.col[k+1]=g;P.col[k+2]=b;P.rot[i]=R()*6.28;P.spin[i]=(R()-0.5)*1.2;P.rise[i]=rise}
function spark(x,y,z,vx,vy,vz,life){if(Q.n>=MAXS)return;const i=Q.n++,k=i*3;Q.x[k]=x;Q.x[k+1]=y;Q.x[k+2]=z;Q.v[k]=vx;Q.v[k+1]=vy;Q.v[k+2]=vz;Q.age[i]=0;Q.life[i]=life*1.7;Q.g[i]=gy;Q.w[i]=.006+R()*R()*.016}

// debris: what a carbon car breaks into. Broken panels and flakes (livery on one face, woven carbon on the other, ragged
// edges, a slight curve), needle-like splinters, small chips, plus stones and turf. They fly with the car, flutter, clatter,
// then slide and lie flat; a car driving through sends them up again
const CAP=[170,220,260,420,420],KIND={plate:0,flake:1,splinter:2,chip:3,stone:4},MAXD=CAP.reduce((a,b)=>a+b,0);
function plateGeo(pts,bend,th,rag){   // an irregular sheet in x / z, y up; aP: 1 = painted face, aE: 0 middle .. 1 edge
  const n=pts.length,pos=[],nor=[],uv=[],aP=[],aE=[],rr=[0,.55,1],P3=(k,q)=>{const p=pts[(k+n)%n],r=rr[q]*(q===2?1:1);return[p[0]*r,0,p[1]*r]},Y=(x,z)=>bend*(x*x*1.6+z*x*.5);
  const N=(x,z,s)=>{const dx=bend*(3.2*x+z*.5),dz=bend*x*.5,l=Math.hypot(dx,1,dz);return[-dx/l*s,s/l,-dz/l*s]};
  const put=(p,s,e)=>{const y=Y(p[0],p[2])+s*th/2;pos.push(p[0],y,p[2]);nor.push(...N(p[0],p[2],s));uv.push(p[0],p[2]);aP.push(s>0?1:0);aE.push(e)};
  for(const s of[1,-1])for(let k=0;k<n;k++){const A=P3(k,1),B=P3(k+1,1),C=P3(k,2),D=P3(k+1,2),O=[0,0,0];
    const tri=(a,b,c,ea,eb,ec)=>{put(a,s,ea);if(s>0){put(c,s,ec);put(b,s,eb)}else{put(b,s,eb);put(c,s,ec)}};tri(O,A,B,0,.55,.55);tri(A,C,B,.55,1,.55);tri(B,C,D,.55,1,1)}
  for(let k=0;k<n;k++){const a=P3(k,2),b=P3(k+1,2),l=Math.hypot(b[0]-a[0],b[2]-a[2])||1,m=[(b[2]-a[2])/l,0,-(b[0]-a[0])/l];
    for(const[p,s]of[[a,1],[b,1],[a,-1],[b,1],[b,-1],[a,-1]]){pos.push(p[0],Y(p[0],p[2])+s*th/2,p[2]);nor.push(...m);uv.push(p[0]*1.7+s,p[2]*1.7);aP.push(0);aE.push(1)}}
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setAttribute('normal',new THREE.Float32BufferAttribute(nor,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
  g.setAttribute('aP',new THREE.Float32BufferAttribute(aP,1));g.setAttribute('aE',new THREE.Float32BufferAttribute(aE,1));return g}
const ragged=(n,sx,sz,seed,j=.3)=>Array.from({length:n},(_,k)=>{const h=q=>{const v=Math.sin(k*91.7+seed*37.3+q)*9631.7;return v-Math.floor(v)},a=(k+(h(1)-.5)*.7)/n*6.2832,r=.5*(1-j+j*h(2))*(k%2?.82+.18*h(3):1);return[Math.cos(a)*r*sx,Math.sin(a)*r*sz]});
const DG=[plateGeo(ragged(15,1,.62,3,.34),.34,.022),plateGeo(ragged(9,1,.7,8,.55),.22,.03),plateGeo([[-.5,.01],[-.2,.045],[.12,.03],[.5,.0],[.2,-.03],[-.1,-.05],[-.42,-.03]],.1,.03),plateGeo(ragged(6,1,.75,5,.6),.1,.09),
  (()=>{const g=new THREE.IcosahedronGeometry(.5,0),p=g.attributes.position;for(let i=0;i<p.count;i++){const x=p.getX(i),y=p.getY(i),z=p.getZ(i),q=.72+.5*Math.abs(Math.sin(x*31+y*57+z*83));p.setXYZ(i,x*q,y*q*.7,z*q)}g.computeVertexNormals();
    for(const k of['aP','aE'])g.setAttribute(k,new THREE.Float32BufferAttribute(new Float32Array(p.count).fill(1),1));return g})()];
const debMat=new THREE.MeshStandardMaterial({color:0xffffff,roughness:.4,metalness:0});
debMat.onBeforeCompile=q=>{   // instance colour: r >= 0 paint, -1 bare carbon, -2 rubber
  q.vertexShader=q.vertexShader.replace('#include <common>','#include <common>\nattribute float aP,aE;varying vec3 vD;varying vec2 vW;').replace('#include <begin_vertex>','#include <begin_vertex>\nvD=vec3(aP,aE,float(gl_InstanceID%64));vW=uv*length(instanceMatrix[0].xyz);');
  q.fragmentShader=q.fragmentShader.replace('#include <common>','#include <common>\nvarying vec3 vD;varying vec2 vW;float dPaint,dTw;float dh(vec2 p){return fract(sin(dot(p,vec2(12.98,78.23)))*43758.5);}float dn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(dh(i),dh(i+vec2(1,0)),f.x),mix(dh(i+vec2(0,1)),dh(i+vec2(1,1)),f.x),f.y);}')
    .replace('#include <color_fragment>',`{vec2 g=vW*330.,f=floor(g);dTw=step(2.,mod(f.x+f.y,4.));float far=clamp(fwidth(g.x)*1.2,0.,1.);dTw=mix(dTw,.5,far);
      float n=dn(vW*70.+vD.z)*.7+dn(vW*210.+vD.z)*.3;dPaint=vColor.r>=0.?vD.x*(1.-smoothstep(-.02,.02,vD.y+(n-.5)*.5-.9)):0.;
      vec3 carbon=mix(vec3(.010,.011,.012),vec3(.034,.036,.039),dTw);if(vColor.r<-1.5)carbon=vec3(.016,.015,.014);
      carbon=mix(carbon,vec3(.075,.072,.068),smoothstep(.95,1.,vD.y)*(1.-vD.x)*.55*step(vColor.r,-.5)*step(-1.5,vColor.r));   // torn fibres catch the light
      diffuseColor.rgb=mix(carbon,max(vColor,vec3(0.)),dPaint);}`)
    .replace('#include <roughnessmap_fragment>','float roughnessFactor=mix(vColor.r<-1.5?.85:mix(.30,.52,dTw),.26,dPaint);')};
const stoneMat=new THREE.MeshStandardMaterial({color:0xffffff,roughness:.95});
const deb=DG.map((g,k)=>{const m=new THREE.InstancedMesh(g,k===4?stoneMat:debMat,CAP[k]);m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);m.setColorAt(0,new THREE.Color(1,1,1));m.instanceColor.setUsage(THREE.DynamicDrawUsage);m.count=0;m.frustumCulled=false;m.castShadow=k<3;m.receiveShadow=true;m.visible=false;return m});
const D=CAP.map(()=>[]);   // one list of pieces per shape
const _m=new THREE.Matrix4(),_q=new THREE.Quaternion(),_ax=new THREE.Vector3(),_p=new THREE.Vector3(),_s=new THREE.Vector3(),_c=new THREE.Color(),_n=new THREE.Vector3();
let surf=null;   // the visible road height, where the circuit has it
// col: a css colour = painted, -1 bare carbon, -2 rubber
function debris(kind,x,y,z,vx,vy,vz,size,col,life=0){const k=KIND[kind],L=D[k];let o;
  if(L.length>=CAP[k]){const i=L.findIndex(q=>q.rest);if(i<0)return;o=L.splice(i,1)[0]}else o={q:new THREE.Quaternion(),c:[0,0,0]};
  o.q.set(R()-.5,R()-.5,R()-.5,R()-.5).normalize();const w=kind==='plate'?9:kind==='stone'?20:22;
  Object.assign(o,{x,y,z,vx,vy,vz,wx:(R()-.5)*w,wy:(R()-.5)*w*1.4,wz:(R()-.5)*w,g:gy,sx:size,sz:size*(.75+R()*.5),age:0,life:life||(k===4?2.5+R()*3:k===3?14+R()*10:30+R()*25),rest:false,flap:R()*6.28,new:true,
    air:k===4?.15:kind==='splinter'?.7:kind==='plate'?.55:1.1,k});
  if(Array.isArray(col))o.c=col;else if(typeof col==='number')o.c=[col,0,0];else{_c.set(col);o.c=[_c.r,_c.g,_c.b]}
  L.push(o)}
function stepDebris(dt,cars){
  const fast=[];for(const c of cars)if(!c.gone&&!c.inPit&&c.vx*c.vx+c.vy*c.vy>144)fast.push(c);
  for(let k=0;k<5;k++){const L=D[k],M=deb[k];if(!L.length){if(M.visible){M.visible=false;M.count=0}continue}
    for(let i=0;i<L.length;i++){const o=L[i];o.age+=dt;if(o.age>o.life){L[i]=L[L.length-1];L.pop();i--;continue}
      if(o.rest){for(const c of fast){const dx=o.x-c.x,dz=o.z-c.y;if(dx*dx+dz*dz<4.2){const f=.12+R()*.3;o.rest=false;o.vx=c.vx*f+dx*2.5;o.vz=c.vy*f+dz*2.5;o.vy=.8+R()*2.2;o.wx=(R()-.5)*20;o.wz=(R()-.5)*20;o.wy=(R()-.5)*16;break}}}
      if(!o.rest){
        // light sheets lose their speed to the air fast and flutter as they fall
        const dr=Math.exp(-dt*o.air);o.vx*=dr;o.vz*=dr;o.vy-=9.8*dt;if(o.vy<0)o.vy*=Math.exp(-dt*o.air*1.6);
        o.flap+=dt*9;if(k<2&&o.y>o.g+.3){o.vx+=Math.sin(o.flap)*dt*3;o.vz+=Math.cos(o.flap*.8)*dt*3}
        o.x+=o.vx*dt;o.y+=o.vy*dt;o.z+=o.vz*dt;
        const wl=Math.hypot(o.wx,o.wy,o.wz);if(wl>.01)o.q.premultiply(_q.setFromAxisAngle(_ax.set(o.wx/wl,o.wy/wl,o.wz/wl),wl*dt));
        if(surf&&o.y<o.g+.6){const h=surf(o.x,o.z,o.g);if(h!=null&&Math.abs(h-o.g)<1.2)o.g=h}
        _n.set(0,1,0).applyQuaternion(o.q);const lie=Math.abs(_n.y),lo=k===4?o.sx*.22:o.sx*.42*Math.sqrt(Math.max(0,1-lie*lie))+.006;
        if(o.y<o.g+lo){o.y=o.g+lo;const hit=-o.vy;
          if(hit>0){o.vy=hit>.7?hit*(.18+R()*.24):0;const e=k===2?.8:.62;o.vx*=e+.2;o.vz*=e+.2;o.wx=o.wx*e+(R()-.5)*Math.min(12,hit*4);o.wz=o.wz*e+(R()-.5)*Math.min(12,hit*4);o.wy*=.7}
          // on the ground: drops onto its flat side and scrapes to a stop
          if(k!==4){_ax.set(0,_n.y<0?-1:1,0).cross(_n).negate();const s=_ax.length();if(s>1e-3)o.q.premultiply(_q.setFromAxisAngle(_ax.multiplyScalar(1/s),Math.asin(Math.min(1,s))*(1-Math.exp(-dt*9))))}
          const v=Math.hypot(o.vx,o.vz),f=v>0?Math.max(0,v-7*dt)/v:0;o.vx*=f;o.vz*=f;o.wx*=Math.exp(-dt*7);o.wz*=Math.exp(-dt*7);o.wy*=Math.exp(-dt*3);
          if(v<.25&&Math.abs(o.vy)<.2&&(k===4||lie>.985)){o.rest=true;o.vx=o.vy=o.vz=0}}}
      const fade=Math.min(1,(o.life-o.age)/.8);
      _m.compose(_p.set(o.x,o.y,o.z),o.q,_s.set(o.sx*fade,o.sx*fade,o.sz*fade));M.setMatrixAt(i,_m);M.instanceColor.setXYZ(i,o.c[0],o.c[1],o.c[2])}
    M.count=L.length;M.visible=L.length>0;M.instanceMatrix.needsUpdate=true;M.instanceColor.needsUpdate=true}
}
// rubber laid on the road by locked, spinning or sliding tyres, and ruts through gravel and grass
const MAXT=1600,TK={n:0,used:0,last:new WeakMap()},tkG=new THREE.BufferGeometry(),tkP=new THREE.BufferAttribute(new Float32Array(MAXT*12),3),tkU=new THREE.BufferAttribute(new Float32Array(MAXT*8),2),tkC=new THREE.BufferAttribute(new Float32Array(MAXT*16),4);
{const I=new Uint16Array(MAXT*6);for(let i=0;i<MAXT;i++)I.set([0,1,2,2,1,3].map(k=>k+i*4),i*6);tkG.setIndex(new THREE.BufferAttribute(I,1));for(const[k,a]of[['position',tkP],['uv',tkU],['aC',tkC]]){a.setUsage(THREE.DynamicDrawUsage);tkG.setAttribute(k,a)}tkG.setDrawRange(0,0)}
const tracks=new THREE.Mesh(tkG,new THREE.ShaderMaterial({transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-3,polygonOffsetUnits:-6,side:THREE.DoubleSide,
  vertexShader:`attribute vec4 aC;varying vec4 vC;varying vec2 vU;void main(){vC=aC;vU=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
  fragmentShader:`varying vec4 vC;varying vec2 vU;float h(float p){return fract(sin(p*91.7)*4375.5);}float n(float x){float i=floor(x),f=fract(x);return mix(h(i),h(i+1.),f*f*(3.-2.*f));}
    void main(){float e=smoothstep(0.,.14,vU.x)*smoothstep(1.,.86,vU.x),l=.55+.45*n(vU.x*11.)*(.6+.8*n(vU.y*1.7+floor(vU.x*5.)*7.));gl_FragColor=vec4(vC.rgb,vC.a*e*l);}`}));
tracks.frustumCulled=false;tracks.renderOrder=1;
function track(c,w,on,x,z,wd,col){let A=TK.last.get(c);if(!A)TK.last.set(c,A=[null,null,null,null]);const p=A[w];if(on<.03){if(p&&p.on>0){p.on=0}else A[w]=null;if(!p||!A[w])return;on=0}
  const y=((surf&&surf(x,z,gy))??gy)+.012;if(!p){A[w]={x,y,z,on,u:0};return}
  const dx=x-p.x,dz=z-p.z,d=Math.hypot(dx,dz);if(d<.35&&on>0)return;if(d>6||d<.01){A[w]=on>0?{x,y,z,on,u:0}:null;return}
  const i=TK.n;TK.n=(TK.n+1)%MAXT;TK.used=Math.min(MAXT,TK.used+1);let nx=-dz/d*wd/2,nz=dx/d*wd/2,q=p.nx!=null?[p.nx,p.nz]:[nx,nz];
  tkP.array.set([p.x-q[0],p.y,p.z-q[1],p.x+q[0],p.y,p.z+q[1],x-nx,y,z-nz,x+nx,y,z+nz],i*12);const u=p.u+d;tkU.array.set([0,p.u,1,p.u,0,u,1,u],i*8);
  const a=p.a??0;tkC.array.set([...col,a,...col,a,...col,on,...col,on],i*16);for(const t of[tkP,tkU,tkC])t.needsUpdate=true;tkG.setDrawRange(0,TK.used*6);A[w]=on>0?{x,y,z,on,u,a:on,nx,nz}:null}
// loose wheels: a torn-off wheel bounces and rolls away down the road
const MAXW=8,whMesh=new THREE.InstancedMesh(new THREE.CylinderGeometry(0.36,0.36,0.38,20).rotateX(Math.PI/2),new THREE.MeshStandardMaterial({color:0x121214,roughness:0.85}),MAXW);
whMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);whMesh.count=0;whMesh.frustumCulled=false;whMesh.castShadow=true;
const WL=[];
function looseWheel(x,y,z,vx,vy,vz,h,g){if(WL.length>=MAXW)WL.shift();WL.push({x,y,z,vx,vy,vz,h,g,roll:0,tilt:(R()-0.5)*0.6,age:0})}
// render.js hands over a copy of the real wheel: it flies, bounces, rolls on and finally topples (axle = its local x)
const OW=[];const _e=new THREE.Euler();
export function addLooseWheel(obj,vx,vy,vz,ground,h){obj.userData.lw={vx,vy,vz,g:ground,h,roll:0,tilt:0,age:0,r:0.36,q0:obj.quaternion.clone()};OW.push(obj);if(OW.length>8){const o=OW.shift();o.parent&&o.parent.remove(o)}}
function stepObjWheels(dt){for(let i=OW.length-1;i>=0;i--){const o=OW[i],w=o.userData.lw;w.age+=dt;if(w.age>16){o.parent&&o.parent.remove(o);OW.splice(i,1);continue}
    w.vy-=9.8*dt;o.position.x+=w.vx*dt;o.position.y+=w.vy*dt;o.position.z+=w.vz*dt;const sp=Math.hypot(w.vx,w.vz);if(surf&&o.position.y<w.g+1.2){const h=surf(o.position.x,o.position.z,w.g);if(h!=null&&Math.abs(h-w.g)<1.2)w.g=h}
    if(o.position.y<w.g+w.r){o.position.y=w.g+w.r;if(w.vy<0)w.vy*=-0.45;w.vx*=0.985;w.vz*=0.985;if(sp<2.5){w.vx*=0.92;w.vz*=0.92;w.tilt+=(1.45-w.tilt)*dt*1.6}}
    w.roll+=sp*dt/w.r;_e.set(w.tilt,0,0);o.quaternion.copy(w.q0).multiply(_q.setFromAxisAngle(_ax.set(1,0,0),w.roll));
    if(w.tilt){_q.setFromAxisAngle(_ax.set(Math.cos(w.h),0,Math.sin(w.h)),w.tilt);o.quaternion.premultiply(_q);o.position.y=Math.max(o.position.y,w.g+0.2)}}}
const OP=[];
export function addLoosePart(obj,vx,vy,vz,ground,lift=.05){obj.userData.lp={vx,vy,vz,lift,g:ground,age:0,ax:new THREE.Vector3(R()-0.5,R()-0.5,R()-0.5).normalize(),w:(R()-0.5)*14,rest:false};OP.push(obj);if(OP.length>18){const o=OP.shift();o.parent&&o.parent.remove(o)}}
function stepParts(dt){for(let i=OP.length-1;i>=0;i--){const o=OP[i],p=o.userData.lp;p.age+=dt;if(p.age>40){o.parent&&o.parent.remove(o);OP.splice(i,1);continue}if(p.rest)continue;
    p.vy-=9.8*dt;o.position.x+=p.vx*dt;o.position.y+=p.vy*dt;o.position.z+=p.vz*dt;o.quaternion.premultiply(_q.setFromAxisAngle(p.ax,p.w*dt));
    if(surf&&o.position.y<p.g+.8){const h=surf(o.position.x,o.position.z,p.g);if(h!=null&&Math.abs(h-p.g)<1.2)p.g=h}
    if(o.position.y<p.g+p.lift){o.position.y=p.g+p.lift;if(p.vy<0)p.vy*=-0.25;p.vx*=0.9;p.vz*=0.9;p.w*=0.6;   // scrapes along, loses spin
      if(Math.hypot(p.vx,p.vz)<0.6&&Math.abs(p.vy)<0.5){p.rest=true;_e.setFromQuaternion(o.quaternion,'YXZ');o.quaternion.setFromEuler(_e.set(0,_e.y,0,'YXZ'))}}}}   // lies flat
function stepWheels(dt){stepObjWheels(dt);stepParts(dt);let n=0;for(let i=WL.length-1;i>=0;i--){const w=WL[i];w.age+=dt;if(w.age>14){WL.splice(i,1);continue}
    w.vy-=9.8*dt;w.x+=w.vx*dt;w.y+=w.vy*dt;w.z+=w.vz*dt;const sp=Math.hypot(w.vx,w.vz);w.roll-=sp*dt/0.36;
    if(w.y<w.g+0.36){w.y=w.g+0.36;if(w.vy<0)w.vy*=-0.45;w.vx*=0.985;w.vz*=0.985;if(sp<2){w.vx*=0.9;w.vz*=0.9;w.tilt+=(Math.sign(w.tilt||1)*1.5-w.tilt)*dt*2}}}
  for(const w of WL){_q.setFromEuler(new THREE.Euler(w.tilt,-w.h,w.roll,'YXZ'));_m.compose(_p.set(w.x,w.y,w.z),_q,_s.set(1,1,1));whMesh.setMatrixAt(n++,_m)}
  whMesh.count=n;whMesh.instanceMatrix.needsUpdate=true}
// pit stop (pitcrew.js): sparks thrown off a wheel nut, and the black brake dust that falls out as the wheel comes off. nx, nz: away from the car
export function pitFx(kind,x,y,z,nx,nz,g){gy=g;
  if(kind==='nut'){const n=3+R()*5|0;for(let i=0;i<n;i++){const a=R()*6.283,v=1.2+R()*3.2;spark(x+nx*.03,y,z+nz*.03,nx*(.5+R()*1.6)-nz*Math.cos(a)*v,Math.sin(a)*v+.8,nz*(.5+R()*1.6)+nx*Math.cos(a)*v,.08+R()*.16)}}
  else if(kind==='dust')for(let i=0;i<9;i++){const a=R()*6.283,r=R()*.2;puff(x-nz*Math.cos(a)*r+nx*R()*.25,y+Math.sin(a)*r-.05,z+nx*Math.cos(a)*r+nz*R()*.25,nx*(.3+R()*.5),-.1-R()*.35,nz*(.3+R()*.5),.55+R()*.55,.10,.42+R()*.3,.20,.10,.095,.09,.12,2.4)}}
export function initFx(scene){scene.add(smoke,sparks,...deb,tracks,whMesh)}
export function clearFx(){for(const o of OP)o.parent&&o.parent.remove(o);OP.length=0;P.n=0;Q.n=0;for(const L of D)L.length=0;for(const m of deb){m.count=0;m.visible=false}TK.n=TK.used=0;TK.last=new WeakMap();tkG.setDrawRange(0,0);WL.length=0;whMesh.count=0;for(const o of OW)o.parent&&o.parent.remove(o);OW.length=0}

const acc=new WeakMap();   // per car: last speed, emission accumulators
const pick=L=>()=>L[R()*L.length|0],STONE=pick(['#4a4238','#38322a','#5a5145','#8d8272','#a89b86','#6e6558','#c4b8a2','#7c7468']),TURF=pick(['#2f3f16','#3d4a1c','#3a2c1a','#4a3a24','#26330f']);
const DUST={g:[0.36,0.31,0.22],s:[0.6,0.52,0.39],k:[0.62,0.6,0.58],a:[0.82,0.82,0.84]};
const _sv=new THREE.Vector3(),_cv=new THREE.Vector3(),_cl=new THREE.Vector3();
export function updateFx(dt,cars,race,camera,lit=1,sun=null){
  if(dt<=0)return;const T=race.track;surf=T&&T.__surfY?T.__surfY:null;stepDebris(dt,cars);stepWheels(dt);smokeMat.uniforms.uLit.value=lit;
  if(sun)smokeMat.uniforms.uSun.value.copy(sun).transformDirection(camera.matrixWorldInverse.copy(camera.matrixWorld).invert());
  _cv.copy(camera.position).sub(_cl).divideScalar(dt);if(_cv.lengthSq()>12000)_cv.set(0,0,0);sparkMat.uniforms.uCam.value.lerp(_cv,.5);_cl.copy(camera.position);
  const live=race.state==='race'||race.state==='end',dryK=race.wx?1-.92*Math.min(1,race.wx.line*3):1;   // a wet road: no tyre smoke, dust or rubber marks
  for(const c of cars){if(!live)break;
    const dx=c.x-camera.position.x,dz=c.y-camera.position.z;if(dx*dx+dz*dz>160*160)continue;
    let st=acc.get(c);if(!st){st={v:Math.hypot(c.vx,c.vy),e:{}};acc.set(c,st)}
    const sp=Math.hypot(c.vx,c.vy),a=(sp-st.v)/dt;st.v=sp;
    const fx=Math.cos(c.h),fz=Math.sin(c.h),y=(c.zSurf??c.z)+0.15;gy=c.zSurf??c.z;
    let jb=0;const wheel=(f,l)=>[c.x+fx*f-fz*l-c.vx*jb,c.y+fz*f+fx*l-c.vy*jb];   // jb: somewhere along the way since the last frame, so a trail has no gaps
    const emit=(key,rate,fn)=>{st.e[key]=(st.e[key]||0)+rate*dt;while(st.e[key]>=1){st.e[key]-=1;jb=R()*dt;fn()}jb=0};
    // a hit (physics.js addDamage sets c.hitFx). A knock: sparks and a scuff of dust, nothing comes off. A crash: broken panels,
    // flakes and splinters carried on the way the car was going, a burst of black carbon dust, sparks, then the dust cloud
    if(c.hitFx){const h=c.hitFx;c.hitFx=null;const I=h.imp;
      if(c===race.player&&I>2){c.jolt=Math.max(c.jolt||0,Math.min(1,I/22));c.kick={x:h.lon*fx-h.lat*fz,z:h.lon*fz+h.lat*fx,l:h.lat,t:0,a:Math.min(1,I/24)}}
      if(race.raceT-(st.hitT??-9)>.22||I>(st.hitI||0)*1.35){st.hitT=race.raceT;st.hitI=I;
        if(I>10){st.shed=Math.min(1.3,(I-8)/13);st.shedAt=[Math.max(-2.4,Math.min(2.4,h.lon)),Math.max(-.9,Math.min(.9,h.lat))]}if(I>15&&Math.abs(h.lon)<2)st.vent=2.5+R()*2;
        const lo=Math.max(-2.5,Math.min(2.6,h.lon)),la=Math.max(-.95,Math.min(.95,h.lat)),[hx,hz]=wheel(lo,la),L=c.paint,cl0=c.color||'#cccccc',pc=()=>{if(!L)return cl0;let q;for(let t=0;t<9;t++){q=L[R()*L.length|0];if(Math.max(...q)>.1||R()<.07)break}return q},H=()=>gy+.12+R()*(lo>1.6?.3:.55);
        const ol=Math.hypot(lo/2.6,la)||1,ox=(fx*lo/2.6-fz*la)/ol,oz=(fz*lo/2.6+fx*la)/ol,big=I>9;
        // thrown: with the car, out of the hit, and a random share
        const go=(kind,size,cl,sp0,up)=>{const k=.45+R()*.5,q=(.3+R())*sp0,an=R()*6.283,j=R()*sp0*.7;debris(kind,hx+(R()-.5)*.5,H(),hz+(R()-.5)*.5,c.vx*k+ox*q+Math.cos(an)*j,up*(.3+R()),c.vy*k+oz*q+Math.sin(an)*j,size,cl)};
        const paint=()=>{const r=R();return r<.52?-1:pc()},N=(a,b)=>Math.round(Math.min(b,a)*(.8+R()*.4));
        if(I>NO_DMG){for(let q=N(2+I*1.9,75);q-->0;)go('chip',.012+R()*R()*.04,paint(),1+I*.28,1.2+I*.12);
        for(let q=N((I-2)*1.5,42);q-->0;)go('splinter',.05+R()*R()*.24,-1,1+I*.3,1.4+I*.13);
        for(let q=N((I-3)*1.6,46);q-->0;)go('flake',.05+R()*R()*.17,paint(),1+I*.26,1.4+I*.12);
        for(let q=N((I-6)*.55,15);q-->0;)go('plate',.18+R()*R()*.5,R()<.35?-1:pc(),1+I*.18,1.4+I*.11)}   // a slight contact breaks nothing off
        for(let q=N((I-2)*2.6,60);q-->0;)spark(hx,gy+.06+R()*.2,hz,c.vx*(.3+R()*.5)+ox*3+(R()-.5)*I*.7,.5+R()*(1+I*.16),c.vy*(.3+R()*.5)+oz*3+(R()-.5)*I*.7,.12+R()*.4);
        const loose=c.off||c.surf==='s'||c.surf==='g',dc=loose?(DUST[c.surf]||DUST.g):[.5,.49,.48];
        // carbon dust: black, fast, gone in under a second
        for(let q=N(1+I*.7,16);q-->0;){const an=R()*6.283,v=R()*(1+I*.16);puff(hx,H(),hz,c.vx*.55+ox*v+Math.cos(an)*v,.3+R()*1.2,c.vy*.55+oz*v+Math.sin(an)*v,.35+R()*.6,.12+R()*.2,.7+Math.min(2,I*.09),.5,.045,.045,.05,.2,3)}
        // the cloud: low, rolling outwards, slow to clear
        if(big||loose)for(let q=N(3+I*(c.surf==='s'?.85:loose?.45:.7),c.surf==='s'?30:20);q-->0;){const an=R()*6.283,v=1.5+R()*I*.28,z=.7+R()*.6;puff(hx+(R()-.5)*3.2,gy+.15+R()*.7,hz+(R()-.5)*3.2,c.vx*(.2+R()*.4)+Math.cos(an)*v,.3+R()*1.5,c.vy*(.2+R()*.4)+Math.sin(an)*v,1.8+R()*2.8,.5+R()*.5,Math.min(c.surf==='s'?6.5:4.6,1.9+I*.11)*z,c.surf==='s'?.55:loose?.34:.26,dc[0]*z,dc[1]*z,dc[2]*z,.28,2.4)}
        if(loose)for(let q=N(6+I*2,70);q-->0;)go('stone',c.surf==='s'?.015+R()*.035:.02+R()*.06,c.surf==='s'?STONE():TURF(),2+I*.3,1.5+I*.15)}}
    // rubbing along a barrier: a stream of sparks, paint and carbon dust from that side
    if(c.scrape){const q=c.scrape;c.scrape=null;st.scr=.06;st.sq=q}
    if(st.scr>0&&sp>7){st.scr-=dt;const q=st.sq;emit('sc',20+sp*1.6,()=>{const[x,z]=wheel((q.lon||0)+(R()-.5)*2.4,q.lat*.98);spark(x,gy+.15+R()*.45,z,c.vx*(.45+R()*.4)+fz*q.lat*R()*3,(R()-.2)*2.4,c.vy*(.45+R()*.4)-fx*q.lat*R()*3,.1+R()*.35)});
      emit('sd',5+sp*.16,()=>{const[x,z]=wheel(-1+R()*2.4,q.lat);puff(x,gy+.2+R()*.4,z,c.vx*.4,.3+R()*.5,c.vy*.4,.4+R()*.5,.15,1.1,.3,.3,.3,.31,.2,2.5)});
      emit('sf',sp*.12,()=>{const[x,z]=wheel(-1+R()*2.6,q.lat*.98);debris(R()<.6?'chip':'splinter',x,gy+.2+R()*.3,z,c.vx*(.5+R()*.4),.5+R()*1.6,c.vy*(.5+R()*.4),.02+R()*.07,R()<.6||!c.paint?-1:c.paint[R()*c.paint.length|0])})}
    // a wheel torn off: it flies away (from c.wheelNew, physics.js addDamage); the bare corner scrapes sparks, a flat throws rubber
    c.wheelLostFx=null;   // the wheel itself is thrown by render.js (a copy of the car's own wheel)
    if(c.lost&&sp>3)for(let k=0;k<4;k++)if(c.lost[k])emit('lw'+k,10+sp*1.2,()=>{const[x,z]=wheel(k<2?1.7:-1.8,k%2?0.8:-0.8);spark(x,(c.zSurf??c.z)+0.03,z,c.vx*0.5+(R()-0.5)*5,0.6+R()*2,c.vy*0.5+(R()-0.5)*5,0.15+R()*0.25)});
    if(c.flat&&sp>8)for(let k=0;k<4;k++)if(c.flat[k]&&!c.lost[k])emit('ft'+k,3+sp*0.15,()=>{const[x,z]=wheel(k<2?1.7:-1.8,k%2?0.8:-0.8);debris('splinter',x,y,z,c.vx*0.6+(R()-0.5)*3,1+R()*2,c.vy*0.6+(R()-0.5)*3,.06+R()*.16,-2,8)});
    // after a hard hit bits keep falling from the broken corner for a moment; a holed side lets out a thin breath of steam
    if(st.shed>0){st.shed-=dt;if(sp>4)emit('shd',34*st.shed+6,()=>{const[x,z]=wheel(st.shedAt[0]+(R()-.5)*.7,st.shedAt[1]+(R()-.5)*.5),q=R();debris(q<.5?'chip':q<.8?'splinter':'flake',x,gy+.15+R()*.35,z,c.vx*(.5+R()*.4)+(R()-.5)*2,.4+R()*1.8,c.vy*(.5+R()*.4)+(R()-.5)*2,q<.5?.012+R()*.03:.04+R()*.12,R()<.55||!c.paint?-1:c.paint[R()*c.paint.length|0])})}
    if(st.vent>0){st.vent-=dt;emit('vnt',13,()=>{const[x,z]=wheel(-.4+R()*.5,Math.sign(st.shedAt?st.shedAt[1]:1)*.6);puff(x,y+.35,z,c.vx*.3+(R()-.5),.8+R()*.7,c.vy*.3+(R()-.5),.7+R()*.6,.18,1.3,.13*Math.min(1,st.vent),.8,.81,.83,.6,2)})}
    // what is left of a broken front wing hangs down and scrapes the road
    if(c.dmg&&c.dmg.fw>.42&&c.dmg.fw<.85&&sp>14&&!c.inPit)emit('fws',Math.min(46,sp*.7)*dryK,()=>{const[x,z]=wheel(2.3+R()*.3,(R()-.5)*1.3);spark(x,gy+.03,z,c.vx*(.35+R()*.35)+(R()-.5)*3,.3+R()*1.5,c.vy*(.35+R()*.35)+(R()-.5)*3,.1+R()*.2)});
    // a badly damaged car trails dark smoke; a broken floor scrapes sparks at speed
    const dmg=c.dmg?c.dmg.fw+c.dmg.rw+c.dmg.fl+c.dmg.su:0;
    if(dmg>1.1&&sp>4)emit('dsm',6+dmg*5,()=>{const[x,z]=wheel(-2.3,(R()-0.5)*0.6);puff(x,y+0.35,z,c.vx*0.2,0.6+R()*0.5,c.vy*0.2,1.8,0.4,2.6,0.32,0.22,0.22,0.24,0.8)});
    if(c.dmg&&c.dmg.fl>0.55&&sp>35)emit('fsp',(sp-30)*0.6,()=>{const[x,z]=wheel(-0.5+R()*1.6,(R()-0.5)*1.2);spark(x,(c.zSurf??c.z)+0.03,z,c.vx*0.4+(R()-0.5)*4,0.4+R()*1.6,c.vy*0.4+(R()-0.5)*4,0.12+R()*0.18)});
    // launch wheelspin: thick white smoke from the rear tyres in the first seconds
    if(race.state==='race'&&race.raceT-(race.goT||0)<.8&&a>6&&sp<30)for(const l of[0.8,-0.8])emit('ws'+l,15*dryK,()=>{const[x,z]=wheel(-1.8,l);
      puff(x,y,z,-fx*(2+R()*3)+(R()-0.5)*1.5,0.3+R()*0.6,-fz*(2+R()*3)+(R()-0.5)*1.5,.45+R()*.4,.45,1.7,.27,.9,.9,.92,.5)});
    // away from the pit box: the rear tyres spin, smoke and leave two black lines
    if(c.pit&&c.pit.phase==='pull'&&c.pit.d<9){const k=Math.min(1,1.25-c.pit.d/9);for(const[w,l]of[[3,.8],[2,-.8]]){emit('pl'+w,70*k*dryK,()=>{const[x,z]=wheel(-1.95,l+(R()-.5)*.2);puff(x,y-.02,z,-fx*(1.4+R()*2.6)+(R()-.5)*1.1,.25+R()*.6,-fz*(1.4+R()*2.6)+(R()-.5)*1.1,.6+R()*.7,.35,1.5+R()*.9,.24*k+.04,.88,.88,.9,.5,2)});const[x,z]=wheel(-1.8,l);track(c,w,dryK*.62*k,x,z,.37,[.012,.011,.011])}}
    // heavy braking: light smoke from the fronts (lock-ups at the end of the long straights)
    const brk=c.ai?a<-32:(c.brakeIn||0)>0.85&&a<-25;
    if(brk&&sp>22)for(const l of[0.78,-0.78])emit('lk'+l,dryK*((c.ai?8:16)+sp*(c.ai?.3:1.1)),()=>{const[x,z]=wheel(1.7,l);
      puff(x,y,z,c.vx*0.25+(R()-0.5),0.3+R()*0.5,c.vy*0.25+(R()-0.5),0.8+R()*0.9,0.4,2.7,0.12,0.8,0.8,0.82,0.4,2.6)});
    // off the track: dust (grass) or a spray of gravel dust, kicked back from all four tyres
    if((c.off||c.surf==='s'||c.surf==='g')&&sp>6){const col=DUST[c.surf]||DUST.g,heavy=c.surf==='s';
      for(const[f,l]of[[-1.8,0.8],[-1.8,-0.8],[1.7,0.78],[1.7,-0.78]])emit('d'+f+l,dryK*((heavy?26:14)+sp*0.5),()=>{const[x,z]=wheel(f,l);
        const q=.8+R()*.35;puff(x,y-0.05,z,c.vx*0.35+(R()-0.5)*3,0.4+R()*1.3,c.vy*0.35+(R()-0.5)*3,1.2+R()*1.6,0.5,heavy?3.6:2.8,heavy?0.6:0.42,col[0]*q,col[1]*q,col[2]*q,0.35,2.2)});
      // stones or turf flung up behind the driven tyres
      for(const l of[.8,-.8])emit('st'+l,Math.min(90,sp*(heavy?2:.45)),()=>{const[x,z]=wheel(-1.95,l+(R()-.5)*.3);debris('stone',x,gy+.05,z,c.vx*(.35+R()*.35)-fz*(R()-.5)*3,1+R()*Math.min(4.5,1+sp*.08),c.vy*(.35+R()*.35)+fx*(R()-.5)*3,heavy?.018+R()*R()*.045:.02+R()*R()*.06,heavy?STONE():TURF())})}
    // spinning / sliding sideways on tarmac: white tyre smoke pouring off the tyres
    {const vl=-c.vx*Math.sin(c.h)+c.vy*Math.cos(c.h);if(Math.abs(vl)>5&&sp>7&&!c.off&&c.surf!=='s'&&c.surf!=='g')
      for(const[f,l]of[[-1.8,0.8],[-1.8,-0.8],[1.7,0.78],[1.7,-0.78]])emit('sm'+f+l,Math.abs(vl)*2.2*dryK,()=>{const[x,z]=wheel(f,l);
        puff(x,y,z,c.vx*0.2+(R()-0.5)*1.5,0.3+R()*0.7,c.vy*0.2+(R()-0.5)*1.5,1.6+R()*1.2,0.6,3.4,0.42,0.9,0.9,0.92,0.45)})}
    // marks: black lines from locked, sliding or spinning tyres; ruts off the road
    {const vl=-c.vx*fz+c.vy*fx,soft=c.surf==='s'||c.surf==='g',slide=sp>7?Math.min(1,Math.max(0,(Math.abs(vl)-3.6)/4)):0,ws=race.state==='race'&&race.raceT<1.6&&a>6&&sp<30?.55:0;
      if(!c.air&&!c.inPit)for(let k=0;k<4;k++){const[x,z]=wheel(k<2?1.7:-1.8,k%2?.8:-.8);
        track(c,k,c.lost&&c.lost[k]?0:soft&&sp>2?.5:dryK*Math.max(slide*.75,brk&&sp>12&&k<2?.42:0,k>1?ws:0),x,z,k<2?.29:.37,soft?(c.surf==='s'?[.17,.13,.08]:[.05,.045,.02]):[.012,.011,.011])}}
    // kerbs: a little grit at speed
    if(kerbs(c)&&sp>25)emit('kb',12*dryK,()=>{const[x,z]=wheel(-1.8,R()<0.5?0.8:-0.8);puff(x,y,z,c.vx*0.4,0.4,c.vy*0.4,0.7,0.4,1.4,0.25,0.75,0.74,0.72,0.3)});
    if(c.kerbSaus&&sp>12)emit('ks',30,()=>{const[x,z]=wheel(-0.4+R()*0.8,(R()-0.5)*1.2);for(let k=0;k<3;k++)spark(x,(c.zSurf??c.z)+0.05,z,c.vx*(0.3+R()*0.3)+(R()-0.5)*5,0.6+R()*2,c.vy*(0.3+R()*0.3)+(R()-0.5)*5,0.12+R()*0.18)});
    // sparks from the plank: at top speed, more where the car compresses over bumps and crests
    if(sp>72){const comp=Math.max(0,(c.z-(c.zs??c.z))*120);emit('sp',((sp-72)*0.35+comp*40)*(.35+.65*dryK),()=>{const[x,z]=wheel(-1.0+R()*0.6,(R()-0.5)*0.9);
      for(let k=0;k<6;k++)spark(x,(c.zSurf??c.z)+0.04,z,c.vx*(0.3+R()*0.45)+(R()-0.5)*7,0.8+R()*2.8,c.vy*(0.3+R()*0.25)+(R()-0.5)*7,0.12+R()*0.2)})}
  }
  // simulate smoke/dust: drag, rise, grow, fade; dead particles swap with the last
  for(let i=0;i<P.n;i++){P.age[i]+=dt;if(P.age[i]>=P.life[i]){P.n--;if(i<P.n){const j=P.n;
      for(const a of[P.age,P.life,P.s0,P.s1,P.a0,P.rot,P.spin,P.rise,P.g,P.drag,P.tile])a[i]=a[j];for(let k=0;k<3;k++){P.x[i*3+k]=P.x[j*3+k];P.v[i*3+k]=P.v[j*3+k];P.col[i*3+k]=P.col[j*3+k]}}i--;continue}
    const k=i*3,dr=Math.exp(-dt*P.drag[i]);P.v[k]*=dr;P.v[k+2]*=dr;P.v[k+1]=P.v[k+1]*dr+P.rise[i]*dt;P.x[k]+=P.v[k]*dt;P.x[k+1]+=P.v[k+1]*dt;P.x[k+2]+=P.v[k+2]*dt;P.rot[i]+=P.spin[i]*dt}
  for(let i=0;i<Q.n;i++){Q.age[i]+=dt;if(Q.age[i]>=Q.life[i]){Q.n--;if(i<Q.n){const j=Q.n;Q.age[i]=Q.age[j];Q.life[i]=Q.life[j];Q.g[i]=Q.g[j];Q.w[i]=Q.w[j];for(let k=0;k<3;k++){Q.x[i*3+k]=Q.x[j*3+k];Q.v[i*3+k]=Q.v[j*3+k]}}i--;continue}
    const k=i*3;Q.v[k+1]-=9.8*dt;Q.x[k]+=Q.v[k]*dt;Q.x[k+1]+=Q.v[k+1]*dt;Q.x[k+2]+=Q.v[k+2]*dt;if(Q.x[k+1]<Q.g[i]+.01){Q.x[k+1]=Q.g[i]+.01;Q.v[k+1]*=-.45;Q.v[k]*=.75;Q.v[k+2]*=.75}}
  // upload
  const ip=S.A.iPos.array,is=S.A.iSz.array,ic=S.A.iCol.array,ir=S.A.iRot.array,ix=S.A.iAux.array;
  for(let i=0;i<P.n;i++){const t=P.age[i]/P.life[i],k=i*3;ip[k]=P.x[k];ip[k+1]=P.x[k+1];ip[k+2]=P.x[k+2];is[i]=P.s0[i]+(P.s1[i]-P.s0[i])*Math.sqrt(t);
    ic[i*4]=P.col[k];ic[i*4+1]=P.col[k+1];ic[i*4+2]=P.col[k+2];ic[i*4+3]=Math.min(1,P.a0[i]*1.5)*Math.min(1,t*10)*(1-t*t*t);ir[i]=P.rot[i];ix[k]=P.tile[i];ix[k+1]=t;ix[k+2]=P.g[i]}
  S.g.instanceCount=P.n;for(const k in S.A)S.A[k].needsUpdate=true;
  const kp=K.A.iPos.array,kv=K.A.iVel.array,ka=K.A.iA.array;
  for(let i=0;i<Q.n;i++){const k=i*3;kp[k]=Q.x[k];kp[k+1]=Q.x[k+1];kp[k+2]=Q.x[k+2];kv[k]=Q.v[k];kv[k+1]=Q.v[k+1];kv[k+2]=Q.v[k+2];ka[i*2]=1-Q.age[i]/Q.life[i];ka[i*2+1]=Q.w[i]}
  K.g.instanceCount=Q.n;for(const k in K.A)K.A[k].needsUpdate=true;
}

// on a kerb: any tyre on the built kerb where there is one, else the ground under the car
const kerbs=c=>c.kerbOn!==undefined?c.kerbOn>0:c.surf==='k';
// camera vibration: a fine buzz growing with speed, a rumble on kerbs, a heavier shake off the track
let tt=0;
export function cameraShake(camera,p,dt,mode){
  if(!p)return;tt+=dt;const sp=Math.hypot(p.vx,p.vy);
  let amp=0.0035*Math.min(1,sp/90)+(kerbs(p)&&sp>6?(p.kerbSaus?0.05:0.012+0.012*Math.min(1,sp/60)):0)+((p.off||p.surf==='g'||p.surf==='s')&&sp>8?0.03:0);
  if(mode===3)amp*=0.6;   // cockpit: the head is braced
  if(mode===4)amp*=1.5;   // wheel cam: bolted to the chassis next to the tyre
  // a hit: the whole camera is knocked, then settles
  // a hit throws the head towards it and lets it swing back once
  if(p.kick){const k=p.kick;k.t+=dt;const l=Math.hypot(k.x,k.z)||1,e=k.a*Math.exp(-k.t*8)*Math.sin(Math.min(k.t,.6)*15);if(k.t>.6)p.kick=null;else{camera.position.x+=k.x/l*e*.16;camera.position.z+=k.z/l*e*.16;camera.position.y-=Math.abs(e)*.04;camera.rotateZ(-Math.sign(k.l||0)*e*.03)}}
  if(p.jolt>.01){p.jolt*=Math.exp(-dt*5.5);const j=p.jolt*(mode===3?.7:1);camera.position.y+=Math.sin(tt*61)*j*.07;camera.position.x+=Math.sin(tt*47+1)*j*.06;camera.rotateZ(Math.sin(tt*38)*j*.022);camera.rotateX(Math.sin(tt*53+2)*j*.012)}
  if(amp<=0)return;
  const n=(f,o)=>Math.sin(tt*f+o)*0.6+Math.sin(tt*f*2.31+o*1.7)*0.4;
  camera.position.y+=n(57,0.3)*amp;camera.position.x+=n(43,1.1)*amp*0.5;camera.rotateZ(n(31,2.2)*amp*0.25);
}
