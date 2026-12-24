// Race effects (PLAN Phase M stage 6): tyre smoke (launch wheelspin, heavy braking / lock-ups), dust and gravel spray
// off the track, a little grit on the kerbs, sparks from the floor at top speed. Two instanced, camera-facing particle
// pools updated on the CPU (no allocation per frame); cars far from the camera emit nothing.
import * as THREE from 'three';

const MAXP=1200,MAXS=400;
const puffTex=(()=>{const c=document.createElement('canvas');c.width=c.height=128;const g=c.getContext('2d');
  for(let k=0;k<14;k++){const x=64+(Math.random()-0.5)*44,y=64+(Math.random()-0.5)*44,r=22+Math.random()*26,gr=g.createRadialGradient(x,y,0,x,y,r);
    gr.addColorStop(0,'rgba(255,255,255,0.32)');gr.addColorStop(1,'rgba(255,255,255,0)');g.fillStyle=gr;g.fillRect(0,0,128,128)}
  const t=new THREE.CanvasTexture(c);return t})();

function pool(n,attrs){const g=new THREE.InstancedBufferGeometry();const q=new THREE.PlaneGeometry(1,1);g.index=q.index;g.setAttribute('position',q.attributes.position);g.setAttribute('uv',q.attributes.uv);
  const A={};for(const[k,sz]of attrs){A[k]=new THREE.InstancedBufferAttribute(new Float32Array(n*sz),sz);A[k].setUsage(THREE.DynamicDrawUsage);g.setAttribute(k,A[k])}g.instanceCount=0;return{g,A}}

// smoke / dust: soft puffs, lit roughly like the scene (uLit), fading and growing
const S=pool(MAXP,[['iPos',3],['iSz',1],['iCol',4],['iRot',1]]);
const smokeMat=new THREE.ShaderMaterial({uniforms:{map:{value:puffTex},uLit:{value:1}},transparent:true,depthWrite:false,
  vertexShader:`attribute vec3 iPos;attribute float iSz,iRot;attribute vec4 iCol;varying vec2 vUv;varying vec4 vC;
    void main(){vUv=uv;vC=iCol;vec4 mv=modelViewMatrix*vec4(iPos,1.0);float c=cos(iRot),s=sin(iRot);mv.xy+=mat2(c,-s,s,c)*position.xy*iSz;gl_Position=projectionMatrix*mv;}`,
  fragmentShader:`uniform sampler2D map;uniform float uLit;varying vec2 vUv;varying vec4 vC;
    void main(){float a=texture2D(map,vUv).a*vC.a;if(a<0.003)discard;gl_FragColor=vec4(vC.rgb*uLit,a);}`});
const smoke=new THREE.Mesh(S.g,smokeMat);smoke.frustumCulled=false;smoke.renderOrder=3;

// sparks: short streaks along their velocity, additive and bright (bloom on High/Ultra)
const K=pool(MAXS,[['iPos',3],['iVel',3],['iA',1]]);
const sparkMat=new THREE.ShaderMaterial({transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,
  vertexShader:`attribute vec3 iPos,iVel;attribute float iA;varying float vA;varying float vX;
    void main(){vA=iA;vX=position.x;vec4 a=modelViewMatrix*vec4(iPos,1.0),b=modelViewMatrix*vec4(iPos-iVel*0.012,1.0);
      vec2 d=b.xy-a.xy;float L=max(length(d),0.02);vec2 ax=d/L,px=vec2(-ax.y,ax.x);
      vec4 mv=mix(a,b,position.x+0.5);mv.xy+=px*position.y*0.05;gl_Position=projectionMatrix*mv;}`,
  fragmentShader:`varying float vA;varying float vX;void main(){gl_FragColor=vec4(vec3(3.2,0.95,0.12)*vA*(1.0-vX*0.6),1.0);}`});
const sparks=new THREE.Mesh(K.g,sparkMat);sparks.frustumCulled=false;sparks.renderOrder=4;

// particle state (structure of arrays)
const P={n:0,x:new Float32Array(MAXP*3),v:new Float32Array(MAXP*3),age:new Float32Array(MAXP),life:new Float32Array(MAXP),s0:new Float32Array(MAXP),s1:new Float32Array(MAXP),
  a0:new Float32Array(MAXP),col:new Float32Array(MAXP*3),rot:new Float32Array(MAXP),spin:new Float32Array(MAXP),rise:new Float32Array(MAXP)};
const Q={n:0,x:new Float32Array(MAXS*3),v:new Float32Array(MAXS*3),age:new Float32Array(MAXS),life:new Float32Array(MAXS)};
const R=Math.random;

function puff(x,y,z,vx,vy,vz,life,s0,s1,a0,r,g,b,rise){if(P.n>=MAXP)return;const i=P.n++,k=i*3;
  P.x[k]=x;P.x[k+1]=y;P.x[k+2]=z;P.v[k]=vx;P.v[k+1]=vy;P.v[k+2]=vz;P.age[i]=0;P.life[i]=life;P.s0[i]=s0;P.s1[i]=s1;P.a0[i]=a0;
  P.col[k]=r;P.col[k+1]=g;P.col[k+2]=b;P.rot[i]=R()*6.28;P.spin[i]=(R()-0.5)*1.2;P.rise[i]=rise}
function spark(x,y,z,vx,vy,vz,life){if(Q.n>=MAXS)return;const i=Q.n++,k=i*3;Q.x[k]=x;Q.x[k+1]=y;Q.x[k+2]=z;Q.v[k]=vx;Q.v[k+1]=vy;Q.v[k+2]=vz;Q.age[i]=0;Q.life[i]=life}

// debris: carbon / livery shards thrown off in a crash; tumble, bounce on the road and settle (instanced boxes)
const MAXD=600,debMesh=new THREE.InstancedMesh(new THREE.BoxGeometry(1,1,1),new THREE.MeshStandardMaterial({color:0xffffff,roughness:0.38,metalness:0.25}),MAXD);   // carbon sheen
debMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);debMesh.count=0;debMesh.frustumCulled=false;debMesh.castShadow=true;
const D={n:0,x:new Float32Array(MAXD*3),v:new Float32Array(MAXD*3),ax:new Float32Array(MAXD*3),ang:new Float32Array(MAXD),w:new Float32Array(MAXD),
  sz:new Float32Array(MAXD*3),age:new Float32Array(MAXD),life:new Float32Array(MAXD),g:new Float32Array(MAXD)};
const _m=new THREE.Matrix4(),_q=new THREE.Quaternion(),_ax=new THREE.Vector3(),_p=new THREE.Vector3(),_s=new THREE.Vector3(),_c=new THREE.Color();
function debris(x,y,z,vx,vy,vz,ground,col,big=0){if(D.n>=MAXD)return;const i=D.n++,k=i*3;
  D.x[k]=x;D.x[k+1]=y;D.x[k+2]=z;D.v[k]=vx;D.v[k+1]=vy;D.v[k+2]=vz;_ax.set(R()-0.5,R()-0.5,R()-0.5).normalize();D.ax[k]=_ax.x;D.ax[k+1]=_ax.y;D.ax[k+2]=_ax.z;
  D.ang[i]=R()*6;D.w[i]=(R()-0.5)*26;const l=big||0.05+R()*0.2;D.sz[k]=l;D.sz[k+1]=big?0.012+R()*0.01:0.008+R()*0.02;D.sz[k+2]=l*(0.3+R()*0.7);D.age[i]=0;D.life[i]=big?14+R()*6:5+R()*4;D.g[i]=ground;
  debMesh.setColorAt(i,_c.set(col))}
function stepDebris(dt){
  for(let i=0;i<D.n;i++){D.age[i]+=dt;if(D.age[i]>D.life[i]){const j=--D.n;
      for(const a of[D.ang,D.w,D.age,D.life,D.g])a[i]=a[j];for(const a of[D.x,D.v,D.ax,D.sz])for(let k=0;k<3;k++)a[i*3+k]=a[j*3+k];
      if(debMesh.instanceColor){debMesh.getColorAt(j,_c);debMesh.setColorAt(i,_c)}i--;continue}
    const k=i*3;D.v[k+1]-=9.8*dt;D.x[k]+=D.v[k]*dt;D.x[k+1]+=D.v[k+1]*dt;D.x[k+2]+=D.v[k+2]*dt;D.ang[i]+=D.w[i]*dt;
    if(D.x[k+1]<D.g[i]+D.sz[k+1]){D.x[k+1]=D.g[i]+D.sz[k+1];if(D.v[k+1]<0)D.v[k+1]*=-0.3;D.v[k]*=0.82;D.v[k+2]*=0.82;D.w[i]*=0.7}   // bounce, slide, settle
    const fade=Math.min(1,(D.life[i]-D.age[i])/0.6);
    _q.setFromAxisAngle(_ax.set(D.ax[k],D.ax[k+1],D.ax[k+2]),D.ang[i]);_m.compose(_p.set(D.x[k],D.x[k+1],D.x[k+2]),_q,_s.set(D.sz[k]*fade,D.sz[k+1]*fade,D.sz[k+2]*fade));debMesh.setMatrixAt(i,_m)}
  debMesh.count=D.n;debMesh.instanceMatrix.needsUpdate=true;if(debMesh.instanceColor)debMesh.instanceColor.needsUpdate=true;
}
// loose wheels: a torn-off wheel bounces and rolls away down the road
const MAXW=8,whMesh=new THREE.InstancedMesh(new THREE.CylinderGeometry(0.36,0.36,0.38,20).rotateX(Math.PI/2),new THREE.MeshStandardMaterial({color:0x121214,roughness:0.85}),MAXW);
whMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);whMesh.count=0;whMesh.frustumCulled=false;whMesh.castShadow=true;
const WL=[];
function looseWheel(x,y,z,vx,vy,vz,h,g){if(WL.length>=MAXW)WL.shift();WL.push({x,y,z,vx,vy,vz,h,g,roll:0,tilt:(R()-0.5)*0.6,age:0})}
// render.js hands over a copy of the real wheel: it flies, bounces, rolls on and finally topples (axle = its local x)
const OW=[];const _e=new THREE.Euler();
export function addLooseWheel(obj,vx,vy,vz,ground,h){obj.userData.lw={vx,vy,vz,g:ground,h,roll:0,tilt:0,age:0,r:0.36,q0:obj.quaternion.clone()};OW.push(obj);if(OW.length>8){const o=OW.shift();o.parent&&o.parent.remove(o)}}
function stepObjWheels(dt){for(let i=OW.length-1;i>=0;i--){const o=OW[i],w=o.userData.lw;w.age+=dt;if(w.age>16){o.parent&&o.parent.remove(o);OW.splice(i,1);continue}
    w.vy-=9.8*dt;o.position.x+=w.vx*dt;o.position.y+=w.vy*dt;o.position.z+=w.vz*dt;const sp=Math.hypot(w.vx,w.vz);
    if(o.position.y<w.g+w.r){o.position.y=w.g+w.r;if(w.vy<0)w.vy*=-0.45;w.vx*=0.985;w.vz*=0.985;if(sp<2.5){w.vx*=0.92;w.vz*=0.92;w.tilt+=(1.45-w.tilt)*dt*1.6}}
    w.roll+=sp*dt/w.r;_e.set(w.tilt,0,0);o.quaternion.copy(w.q0).multiply(_q.setFromAxisAngle(_ax.set(1,0,0),w.roll));
    if(w.tilt){_q.setFromAxisAngle(_ax.set(Math.cos(w.h),0,Math.sin(w.h)),w.tilt);o.quaternion.premultiply(_q);o.position.y=Math.max(o.position.y,w.g+0.2)}}}
const OP=[];
export function addLoosePart(obj,vx,vy,vz,ground){obj.userData.lp={vx,vy,vz,g:ground,age:0,ax:new THREE.Vector3(R()-0.5,R()-0.5,R()-0.5).normalize(),w:(R()-0.5)*14,rest:false};OP.push(obj);if(OP.length>10){const o=OP.shift();o.parent&&o.parent.remove(o)}}
function stepParts(dt){for(let i=OP.length-1;i>=0;i--){const o=OP[i],p=o.userData.lp;p.age+=dt;if(p.age>40){o.parent&&o.parent.remove(o);OP.splice(i,1);continue}if(p.rest)continue;
    p.vy-=9.8*dt;o.position.x+=p.vx*dt;o.position.y+=p.vy*dt;o.position.z+=p.vz*dt;o.quaternion.premultiply(_q.setFromAxisAngle(p.ax,p.w*dt));
    if(o.position.y<p.g+0.05){o.position.y=p.g+0.05;if(p.vy<0)p.vy*=-0.25;p.vx*=0.9;p.vz*=0.9;p.w*=0.6;   // scrapes along, loses spin
      if(Math.hypot(p.vx,p.vz)<0.6&&Math.abs(p.vy)<0.5){p.rest=true;_e.setFromQuaternion(o.quaternion,'YXZ');o.quaternion.setFromEuler(_e.set(0,_e.y,0,'YXZ'))}}}}   // lies flat
function stepWheels(dt){stepObjWheels(dt);stepParts(dt);let n=0;for(let i=WL.length-1;i>=0;i--){const w=WL[i];w.age+=dt;if(w.age>14){WL.splice(i,1);continue}
    w.vy-=9.8*dt;w.x+=w.vx*dt;w.y+=w.vy*dt;w.z+=w.vz*dt;const sp=Math.hypot(w.vx,w.vz);w.roll-=sp*dt/0.36;
    if(w.y<w.g+0.36){w.y=w.g+0.36;if(w.vy<0)w.vy*=-0.45;w.vx*=0.985;w.vz*=0.985;if(sp<2){w.vx*=0.9;w.vz*=0.9;w.tilt+=(Math.sign(w.tilt||1)*1.5-w.tilt)*dt*2}}}
  for(const w of WL){_q.setFromEuler(new THREE.Euler(w.tilt,-w.h,w.roll,'YXZ'));_m.compose(_p.set(w.x,w.y,w.z),_q,_s.set(1,1,1));whMesh.setMatrixAt(n++,_m)}
  whMesh.count=n;whMesh.instanceMatrix.needsUpdate=true}
export function initFx(scene){scene.add(smoke,sparks,debMesh,whMesh)}
export function clearFx(){for(const o of OP)o.parent&&o.parent.remove(o);OP.length=0;P.n=0;Q.n=0;D.n=0;debMesh.count=0;WL.length=0;whMesh.count=0;for(const o of OW)o.parent&&o.parent.remove(o);OW.length=0}

const acc=new WeakMap();   // per car: last speed, emission accumulators
const DUST={g:[0.6,0.54,0.42],s:[0.72,0.64,0.5],k:[0.62,0.6,0.58],a:[0.82,0.82,0.84]};
export function updateFx(dt,cars,race,camera,lit=1){
  if(dt<=0)return;stepDebris(dt);stepWheels(dt);smokeMat.uniforms.uLit.value=lit;
  const live=race.state==='race'||race.state==='end';
  for(const c of cars){if(!live)break;
    const dx=c.x-camera.position.x,dz=c.y-camera.position.z;if(dx*dx+dz*dz>160*160)continue;
    let st=acc.get(c);if(!st){st={v:Math.hypot(c.vx,c.vy),e:{}};acc.set(c,st)}
    const sp=Math.hypot(c.vx,c.vy),a=(sp-st.v)/dt;st.v=sp;
    const fx=Math.cos(c.h),fz=Math.sin(c.h),y=(c.zSurf??c.z)+0.15;
    const wheel=(f,l)=>[c.x+fx*f-fz*l,c.y+fz*f+fx*l];
    const emit=(key,rate,fn)=>{st.e[key]=(st.e[key]||0)+rate*dt;while(st.e[key]>=1){st.e[key]-=1;fn()}};
    // crash: shards (carbon + livery), a burst of sparks and dust where the car was hit (physics.js addDamage sets c.hitFx)
    if(c.hitFx){const h=c.hitFx;c.hitFx=null;const g=(c.zSurf??c.z)+0.01,[hx,hz]=wheel(Math.max(-2.4,Math.min(2.4,h.lon)),Math.max(-0.9,Math.min(0.9,h.lat))),n=Math.min(110,4+h.imp*3);
      for(let q=0;q<n;q++){const sp2=2+R()*h.imp*0.5;debris(hx,y+0.2,hz,c.vx*(0.35+R()*0.4)+(R()-0.5)*sp2,1+R()*3.5,c.vy*(0.35+R()*0.4)+(R()-0.5)*sp2,g,R()<0.65?0x15161a:(c.color||'#cccccc'))}
      // a few big pieces: bodywork panels, endplates, bargeboard bits (carbon or in the livery)
      for(let q=0;q<Math.min(7,Math.floor(h.imp/5));q++){const sp2=2+R()*h.imp*0.3;debris(hx,y+0.3,hz,c.vx*(0.4+R()*0.3)+(R()-0.5)*sp2,1.5+R()*3,c.vy*(0.4+R()*0.3)+(R()-0.5)*sp2,g,R()<0.5?0x111215:(c.color||'#cccccc'),0.25+R()*0.45)}
      for(let q=0;q<Math.min(40,h.imp*3);q++)spark(hx,y,hz,c.vx*0.4+(R()-0.5)*9,0.5+R()*3,c.vy*0.4+(R()-0.5)*9,0.15+R()*0.3);
      // the crash cloud: dust (gravel / grass) or grey tyre smoke on tarmac, billowing out from the impact
      const col=c.off||c.surf==='s'||c.surf==='g'?(DUST[c.surf]||DUST.g):[0.78,0.78,0.8],nc=Math.min(30,4+h.imp*0.8),big=Math.min(9,3.2+h.imp*0.14);
      for(let q=0;q<nc;q++){const an=R()*6.283,v=1.5+R()*4.5;puff(hx+(R()-0.5)*1.5,y+R()*0.4,hz+(R()-0.5)*1.5,c.vx*0.3+Math.cos(an)*v,0.5+R()*1.6,c.vy*0.3+Math.sin(an)*v,2.2+R()*2.2,1.0,big*(0.7+R()*0.6),0.55,col[0],col[1],col[2],0.35)}}
    // a wheel torn off: it flies away (from c.wheelNew, physics.js addDamage); the bare corner scrapes sparks, a flat throws rubber
    c.wheelLostFx=null;   // the wheel itself is thrown by render.js (a copy of the car's own wheel)
    if(c.lost&&sp>3)for(let k=0;k<4;k++)if(c.lost[k])emit('lw'+k,10+sp*1.2,()=>{const[x,z]=wheel(k<2?1.7:-1.8,k%2?0.8:-0.8);spark(x,(c.zSurf??c.z)+0.03,z,c.vx*0.5+(R()-0.5)*5,0.6+R()*2,c.vy*0.5+(R()-0.5)*5,0.15+R()*0.25)});
    if(c.flat&&sp>8)for(let k=0;k<4;k++)if(c.flat[k]&&!c.lost[k])emit('ft'+k,3+sp*0.15,()=>{const[x,z]=wheel(k<2?1.7:-1.8,k%2?0.8:-0.8);debris(x,y,z,c.vx*0.6+(R()-0.5)*3,1+R()*2,c.vy*0.6+(R()-0.5)*3,(c.zSurf??c.z),0x0d0d0f)});
    // a badly damaged car trails dark smoke; a broken floor scrapes sparks at speed
    const dmg=c.dmg?c.dmg.fw+c.dmg.rw+c.dmg.fl+c.dmg.su:0;
    if(dmg>1.1&&sp>4)emit('dsm',6+dmg*5,()=>{const[x,z]=wheel(-2.3,(R()-0.5)*0.6);puff(x,y+0.35,z,c.vx*0.2,0.6+R()*0.5,c.vy*0.2,1.8,0.4,2.6,0.32,0.22,0.22,0.24,0.8)});
    if(c.dmg&&c.dmg.fl>0.55&&sp>35)emit('fsp',(sp-30)*0.6,()=>{const[x,z]=wheel(-0.5+R()*1.6,(R()-0.5)*1.2);spark(x,(c.zSurf??c.z)+0.03,z,c.vx*0.4+(R()-0.5)*4,0.4+R()*1.6,c.vy*0.4+(R()-0.5)*4,0.12+R()*0.18)});
    // launch wheelspin: thick white smoke from the rear tyres in the first seconds
    if(race.state==='race'&&race.raceT<1.6&&a>6&&sp<30)for(const l of[0.8,-0.8])emit('ws'+l,14,()=>{const[x,z]=wheel(-1.8,l);
      puff(x,y,z,-fx*(2+R()*3)+(R()-0.5)*1.5,0.3+R()*0.6,-fz*(2+R()*3)+(R()-0.5)*1.5,1.0+R()*0.9,0.5,2.4,0.3,0.9,0.9,0.92,0.5)});
    // heavy braking: light smoke from the fronts (lock-ups at the end of the long straights)
    const brk=c.ai?a<-32:(c.brakeIn||0)>0.85&&a<-25;
    if(brk&&sp>22)for(const l of[0.78,-0.78])emit('lk'+l,c.ai?10:22,()=>{const[x,z]=wheel(1.7,l);
      puff(x,y,z,c.vx*0.25+(R()-0.5),0.3+R()*0.5,c.vy*0.25+(R()-0.5),1.1+R()*0.8,0.5,2.6,0.32,0.88,0.88,0.9,0.5)});
    // off the track: dust (grass) or a spray of gravel dust, kicked back from all four tyres
    if((c.off||c.surf==='s'||c.surf==='g')&&sp>6){const col=DUST[c.surf]||DUST.g,heavy=c.surf==='s';
      for(const[f,l]of[[-1.8,0.8],[-1.8,-0.8],[1.7,0.78],[1.7,-0.78]])emit('d'+f+l,(heavy?26:14)+sp*0.5,()=>{const[x,z]=wheel(f,l);
        puff(x,y-0.05,z,c.vx*0.35+(R()-0.5)*3,0.6+R()*1.6,c.vy*0.35+(R()-0.5)*3,1.3+R()*1.4,0.8,heavy?4.2:3.4,heavy?0.75:0.62,col[0],col[1],col[2],0.5)})}
    // spinning / sliding sideways on tarmac: white tyre smoke pouring off the tyres
    {const vl=-c.vx*Math.sin(c.h)+c.vy*Math.cos(c.h);if(Math.abs(vl)>5&&sp>7&&!c.off&&c.surf!=='s'&&c.surf!=='g')
      for(const[f,l]of[[-1.8,0.8],[-1.8,-0.8],[1.7,0.78],[1.7,-0.78]])emit('sm'+f+l,Math.abs(vl)*2.2,()=>{const[x,z]=wheel(f,l);
        puff(x,y,z,c.vx*0.2+(R()-0.5)*1.5,0.3+R()*0.7,c.vy*0.2+(R()-0.5)*1.5,1.6+R()*1.2,0.6,3.4,0.42,0.9,0.9,0.92,0.45)})}
    // kerbs: a little grit at speed
    if(kerbs(c)&&sp>25)emit('kb',12,()=>{const[x,z]=wheel(-1.8,R()<0.5?0.8:-0.8);puff(x,y,z,c.vx*0.4,0.4,c.vy*0.4,0.7,0.4,1.4,0.25,0.75,0.74,0.72,0.3)});
    if(c.kerbSaus&&sp>12)emit('ks',30,()=>{const[x,z]=wheel(-0.4+R()*0.8,(R()-0.5)*1.2);for(let k=0;k<3;k++)spark(x,(c.zSurf??c.z)+0.05,z,c.vx*(0.3+R()*0.3)+(R()-0.5)*5,0.6+R()*2,c.vy*(0.3+R()*0.3)+(R()-0.5)*5,0.12+R()*0.18)});
    // sparks from the plank: at top speed, more where the car compresses over bumps and crests
    if(sp>72){const comp=Math.max(0,(c.z-(c.zs??c.z))*120);emit('sp',(sp-72)*0.35+comp*40,()=>{const[x,z]=wheel(-1.0+R()*0.6,(R()-0.5)*0.9);
      for(let k=0;k<4;k++)spark(x,(c.zSurf??c.z)+0.04,z,c.vx*(0.3+R()*0.25)+(R()-0.5)*7,0.8+R()*2.8,c.vy*(0.3+R()*0.25)+(R()-0.5)*7,0.12+R()*0.2)})}
  }
  // simulate smoke/dust: drag, rise, grow, fade; dead particles swap with the last
  for(let i=0;i<P.n;i++){P.age[i]+=dt;if(P.age[i]>=P.life[i]){P.n--;if(i<P.n){const j=P.n;
      for(const a of[P.age,P.life,P.s0,P.s1,P.a0,P.rot,P.spin,P.rise])a[i]=a[j];for(let k=0;k<3;k++){P.x[i*3+k]=P.x[j*3+k];P.v[i*3+k]=P.v[j*3+k];P.col[i*3+k]=P.col[j*3+k]}}i--;continue}
    const k=i*3,dr=Math.exp(-dt*1.8);P.v[k]*=dr;P.v[k+2]*=dr;P.v[k+1]=P.v[k+1]*dr+P.rise[i]*dt;P.x[k]+=P.v[k]*dt;P.x[k+1]+=P.v[k+1]*dt;P.x[k+2]+=P.v[k+2]*dt;P.rot[i]+=P.spin[i]*dt}
  for(let i=0;i<Q.n;i++){Q.age[i]+=dt;if(Q.age[i]>=Q.life[i]){Q.n--;if(i<Q.n){const j=Q.n;Q.age[i]=Q.age[j];Q.life[i]=Q.life[j];for(let k=0;k<3;k++){Q.x[i*3+k]=Q.x[j*3+k];Q.v[i*3+k]=Q.v[j*3+k]}}i--;continue}
    const k=i*3;Q.v[k+1]-=9.8*dt;Q.x[k]+=Q.v[k]*dt;Q.x[k+1]+=Q.v[k+1]*dt;Q.x[k+2]+=Q.v[k+2]*dt;}
  // upload
  const ip=S.A.iPos.array,is=S.A.iSz.array,ic=S.A.iCol.array,ir=S.A.iRot.array;
  for(let i=0;i<P.n;i++){const t=P.age[i]/P.life[i],k=i*3;ip[k]=P.x[k];ip[k+1]=P.x[k+1];ip[k+2]=P.x[k+2];is[i]=P.s0[i]+(P.s1[i]-P.s0[i])*Math.sqrt(t);
    ic[i*4]=P.col[k];ic[i*4+1]=P.col[k+1];ic[i*4+2]=P.col[k+2];ic[i*4+3]=P.a0[i]*Math.min(1,t*8)*(1-t)*(1-t);ir[i]=P.rot[i]}
  S.g.instanceCount=P.n;for(const k in S.A)S.A[k].needsUpdate=true;
  const kp=K.A.iPos.array,kv=K.A.iVel.array,ka=K.A.iA.array;
  for(let i=0;i<Q.n;i++){const k=i*3;kp[k]=Q.x[k];kp[k+1]=Q.x[k+1];kp[k+2]=Q.x[k+2];kv[k]=Q.v[k];kv[k+1]=Q.v[k+1];kv[k+2]=Q.v[k+2];ka[i]=1-Q.age[i]/Q.life[i]}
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
  if(amp<=0)return;
  const n=(f,o)=>Math.sin(tt*f+o)*0.6+Math.sin(tt*f*2.31+o*1.7)*0.4;
  camera.position.y+=n(57,0.3)*amp;camera.position.x+=n(43,1.1)*amp*0.5;camera.rotateZ(n(31,2.2)*amp*0.25);
}
