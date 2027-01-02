// Weather look: cloud cover, falling rain, spray behind the cars, rain lights. All driven by two numbers, so it can
// change during a race: rain 0 dry .. 0.5 light .. 1 heavy, wet 0 dry .. 1 soaked road (dry line: 0..1).
import * as THREE from 'three';
const R=Math.random,mix=(a,b,k)=>a+(b-a)*k,_c=new THREE.Color(),_v=new THREE.Vector3(),_d=new THREE.Vector3();
// by Quality: rain streaks, spray puffs per car, how far away cars still throw spray (m)
const LEVEL={low:{n:1300,sp:10,far:80},medium:{n:3200,sp:22,far:150},high:{n:5600,sp:32,far:200},ultra:{n:8000,sp:44,far:280}};

// overcast sky, made once: a cloud layer seen in perspective, bright towards the horizon
function cloudTex(){const W=1024,H=512,D=new Uint8Array(W*H*4),h=(x,y)=>{const s=Math.sin(x*127.1+y*311.7)*43758.5453;return s-Math.floor(s)};
  const vn=(x,y)=>{const i=Math.floor(x),j=Math.floor(y),a=x-i,b=y-j,u=a*a*(3-2*a),v=b*b*(3-2*b);return(h(i,j)*(1-u)+h(i+1,j)*u)*(1-v)+(h(i,j+1)*(1-u)+h(i+1,j+1)*u)*v};
  const fb=(x,y)=>{let s=0,a=.5;for(let o=0;o<5;o++){s+=a*vn(x,y);x=x*2.03+17;y=y*2.03+9;a*=.5}return s/.97};
  for(let y=0;y<H;y++)for(let x=0;x<W;x++){const el=(y/H-.5)*Math.PI,az=x/W*2*Math.PI,o=(y*W+x)*4;let l;
    if(el<=0)l=.30;else{const k=1.5/(Math.sin(el)+.16),X=Math.cos(az)*Math.cos(el)*k,Z=Math.sin(az)*Math.cos(el)*k,w=fb(X*.6+40,Z*.6+40),c=fb(X*1.1+w*1.6+60,Z*1.1+w*1.6+60);
      const t=Math.max(0,Math.min(1,(c-.28)/.45)),hz=Math.exp(-el*5.5);l=mix(.50+.36*t*t*(3-2*t),.80,hz)}
    D[o]=l*247;D[o+1]=l*251;D[o+2]=l*255;D[o+3]=255}
  const t=new THREE.DataTexture(D,W,H);t.colorSpace=THREE.SRGBColorSpace;t.wrapS=THREE.RepeatWrapping;t.magFilter=t.minFilter=THREE.LinearFilter;t.mapping=THREE.EquirectangularReflectionMapping;t.needsUpdate=true;return t}

// falling rain: streaks in a box that travels with the camera, moved by the vertex shader; each one is drawn along its
// path as the camera sees it, so at speed the rain comes at you
function rainMesh(){const N=LEVEL.ultra.n,g=new THREE.InstancedBufferGeometry(),q=new THREE.PlaneGeometry(1,1);g.index=q.index;g.setAttribute('position',q.attributes.position);
  const s=new Float32Array(N*4);for(let i=0;i<N*4;i++)s[i]=R();g.setAttribute('sd',new THREE.InstancedBufferAttribute(s,4));g.instanceCount=0;
  const m=new THREE.ShaderMaterial({transparent:true,depthWrite:false,uniforms:{uT:{value:new THREE.Vector3()},uV:{value:new THREE.Vector3()},uC:{value:new THREE.Vector3()},uA:{value:.3},uL:{value:.03},uW:{value:.007},uCol:{value:new THREE.Color(.72,.77,.83)}},
    vertexShader:`attribute vec4 sd;uniform vec3 uT,uV,uC;uniform float uL,uW;varying vec2 vX;varying float vF;const vec3 B=vec3(34.,16.,34.);
      void main(){vec3 p=mod(sd.xyz*B+uT*(.85+.3*sd.w)-uC,B)-B*.5+uC;vec4 a=viewMatrix*vec4(p,1.),b=viewMatrix*vec4(p-uV*uL,1.);
        vec2 d=b.xy-a.xy;float L=max(length(d),1e-3);vec2 px=vec2(-d.y,d.x)/L;vec4 mv=mix(a,b,position.x+.5);mv.xy+=px*position.y*max(uW,-mv.z*uW*.29);
        vX=position.xy;vF=smoothstep(.7,2.5,-mv.z)*(1.-smoothstep(11.,17.,-mv.z))*(.5+.5*sd.w);gl_Position=projectionMatrix*mv;}`,
    fragmentShader:`uniform vec3 uCol;uniform float uA;varying vec2 vX;varying float vF;void main(){float a=(1.-smoothstep(.1,.5,abs(vX.y)))*(1.-abs(vX.x)*1.8)*vF*uA;if(a<.004)discard;gl_FragColor=vec4(uCol,a);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
      }`});
  const o=new THREE.Mesh(g,m);o.frustumCulled=false;o.renderOrder=6;return o}

// spray: soft puffs thrown up behind the wheels; they hang, spread and drift in the wake
const MAXP=900,puffTex=(()=>{const c=document.createElement('canvas');c.width=c.height=128;const g=c.getContext('2d');
  for(let i=0;i<70;i++){const a=R()*6.28,r=R()*R()*40,x=64+Math.cos(a)*r,y=64+Math.sin(a)*r,s=10+R()*20,q=g.createRadialGradient(x,y,0,x,y,s);q.addColorStop(0,'rgba(255,255,255,.10)');q.addColorStop(1,'rgba(255,255,255,0)');g.fillStyle=q;g.fillRect(0,0,128,128)}
  return new THREE.CanvasTexture(c)});
function sprayMesh(){const g=new THREE.InstancedBufferGeometry(),q=new THREE.PlaneGeometry(1,1);g.index=q.index;g.setAttribute('position',q.attributes.position);g.setAttribute('uv',q.attributes.uv);
  for(const[k,n]of[['iP',3],['iA',3]]){const a=new THREE.InstancedBufferAttribute(new Float32Array(MAXP*n),n);a.setUsage(THREE.DynamicDrawUsage);g.setAttribute(k,a)}g.instanceCount=0;
  const m=new THREE.ShaderMaterial({transparent:true,depthWrite:false,uniforms:{map:{value:puffTex()},uCol:{value:new THREE.Color()}},
    vertexShader:`attribute vec3 iP,iA;varying vec2 vUv;varying float vA;void main(){vUv=uv;vec4 mv=viewMatrix*vec4(iP,1.);float c=cos(iA.z),s=sin(iA.z);mv.xy+=mat2(c,-s,s,c)*position.xy*iA.x;vA=iA.y*smoothstep(2.5,11.,-mv.z);gl_Position=projectionMatrix*mv;}`,
    fragmentShader:`uniform sampler2D map;uniform vec3 uCol;varying vec2 vUv;varying float vA;void main(){float a=texture2D(map,vUv).a*vA;if(a<.004)discard;gl_FragColor=vec4(uCol,a);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
      }`});
  const o=new THREE.Mesh(g,m);o.frustumCulled=false;o.renderOrder=5;return o}

// rear rain light: glow behind the car and its long reflection on the wet road
const glowTex=()=>{const c=document.createElement('canvas');c.width=c.height=64;const g=c.getContext('2d'),q=g.createRadialGradient(32,32,0,32,32,32);q.addColorStop(0,'rgba(255,200,190,1)');q.addColorStop(.18,'rgba(255,40,25,.95)');q.addColorStop(.45,'rgba(255,10,5,.25)');q.addColorStop(1,'rgba(255,0,0,0)');g.fillStyle=q;g.fillRect(0,0,64,64);return new THREE.CanvasTexture(c)};

// night: the clouds stay dark and the floodlights keep lighting the track
export function createWeather(scene,renderer,sun,hemi,grade,night=false,haze=null,own=null){   // haze: a circuit's own night rain haze {c:[r,g,b],far:[light,downpour]}
  // own: a circuit's own daylight in the rain, each [light rain, downpour]: sky, sun, hemi, sat, far (fog), fog (colours)
  const O={sky:[.95,.76],sun:[.8,.45],hemi:[.42,.62],sat:[1.02,.98],far:[1300,700],env:1,fog:[[.52,.56,.60],[.38,.41,.44]],...own};
  // light rain keeps a bright, open sky and a long view; a downpour is dark and the far end of the straight disappears in it
  O.sky=[O.sky[0]*1.12,O.sky[1]*.60];O.sun=[O.sun[0]*1.75,O.sun[1]*.45];O.hemi=[O.hemi[0]*1.12,O.hemi[1]*.80];O.sat=[O.sat[0]*1.06,O.sat[1]*.86];O.far=[O.far[0]*2.2,O.far[1]*.52];O.fog=[O.fog[0].map(v=>v*1.10),O.fog[1].map(v=>v*.68)];
  const tex=cloudTex();
  const dm=new THREE.MeshBasicMaterial({map:tex,side:THREE.BackSide,transparent:true,depthWrite:false,fog:false});
  dm.onBeforeCompile=s=>{s.vertexShader=s.vertexShader.replace('#include <project_vertex>','#include <project_vertex>\ngl_Position.z=gl_Position.w*.99999;')};   // always behind everything, never cut off by the far plane
  const dome=new THREE.Mesh(new THREE.SphereGeometry(500,48,24),dm);dome.frustumCulled=false;dome.renderOrder=-10;
  // reflections and ambient light from the same clouds, at four brightness steps (light rain .. downpour)
  const envs=(()=>{const pm=new THREE.PMREMGenerator(renderer),s=new THREE.Scene();s.add(dome);const L=[.95,.8,.65,.5].map(k=>{dm.color.setScalar(k);dm.opacity=1;return pm.fromScene(s,0,.1,1000).texture});s.remove(dome);pm.dispose();return L})();
  const rainM=rainMesh(),spray=sprayMesh(),lights=new THREE.Group(),gt=glowTex();scene.add(dome,rainM,spray,lights);
  const base={sun:sun.intensity,sunC:sun.color.clone(),hemi:hemi.intensity,hemiC:hemi.color.clone(),fog:scene.fog.color.clone(),near:scene.fog.near,far:scene.fog.far,env:null,exp:renderer.toneMappingExposure,g:Object.fromEntries(['sat','con','warm'].map(k=>[k,grade.uniforms[k].value]))};
  const P=[],off=new THREE.Vector3(),pc=new THREE.Vector3(),cv=new THREE.Vector3();let first=true,em=new WeakMap();
  function look(rain,k){const h=Math.max(0,(rain-.4)/.6);   // k: cloud cover 0..1, h: how far towards a downpour
    dm.opacity=k;dome.visible=k>0;dm.color.setScalar(mix(...O.sky,h)*(night?.045:1));scene.userData.wx=k*(.45+.55*h);
    sun.intensity=mix(base.sun,night?base.sun*mix(1,.72,h):mix(...O.sun,h),k);sun.color.copy(base.sunC).lerp(_c.set(0xdfe6ee),k);
    hemi.intensity=mix(base.hemi,night?base.hemi:mix(...O.hemi,h),k);hemi.color.copy(base.hemiC).lerp(_c.set(0xe4eaf0),k);
    if(!envs.includes(scene.environment))base.env=scene.environment;scene.environment=k>.5&&!night?envs[Math.round(h*O.env)]:base.env;
    scene.fog.color.copy(base.fog).lerp(night?_c.setRGB(...(haze?haze.c:[.045,.05,.062]).map((v,i)=>mix(v*.8,v*.4+(haze&&haze.lift||[.085,.090,.102])[i],h))):_c.setRGB(...[0,1,2].map(i=>mix(O.fog[0][i],O.fog[1][i],h))),k);scene.fog.near=mix(base.near,mix(120,4,h),k);scene.fog.far=mix(base.far,haze?mix(haze.far[0],520,h):mix(...O.far,h),k);
    grade.uniforms.sat.value=mix(base.g.sat,mix(...O.sat,h),k);grade.uniforms.con.value=mix(base.g.con,1.06,k);grade.uniforms.warm.value=mix(base.g.warm,-.015,k);
    spray.material.uniforms.uCol.value.setScalar(mix(.56,.42,h)*(night?.45:1))}
  function emit(c,wet,L,dt,cam){const v=Math.hypot(c.vx,c.vy);if(c.gone||c.inPit||v<14)return;const dd=Math.hypot(c.x-cam.x,c.y-cam.z);if(dd>L.far)return;
    const life=1.15,rate=L.sp/life*Math.min(1,(v-10)/50)*wet;let n=(em.get(c)||R())+rate*dt;const fx=Math.cos(c.h),fy=Math.sin(c.h),y=c.zSurf??c.z;
    while(n>=1){n--;if(P.length>=MAXP)break;const back=R()<.75,a=back?-2.3:1.2,b=(R()<.5?-1:1)*(back?.72:.85)*(.6+R()*.6),k=.6+R()*.28;
      P.push({x:c.x+fx*a-fy*b-c.vx*R()*dt,y:y+.25,z:c.y+fy*a+fx*b-c.vy*R()*dt,vx:c.vx*k-fy*b*1.2,vy:1.6+R()*2.4*(v/80),vz:c.vy*k+fx*b*1.2,t:0,life:life*(.7+R()*.6),s:1.1+R()*.7,g:(back?7.5:3.6)*(.7+.6*R())*Math.min(1,v/60),a:(back?.85:.35)*wet*Math.min(1,v/45),r:R()*6.28})}
    em.set(c,n)}
  // w: {rain, cloud, wet}; cars: race.cars; camera: this frame's camera; level: quality name
  function update(dt,w,cars,camera,level){const L=LEVEL[level]||LEVEL.high;look(w.rain,w.cloud);dome.position.copy(camera.position);
    // rain
    rainM.visible=w.rain>.02&&!cars.some(c=>!c.ai&&c.floor!=null);   // the player stands in the garage: no rain indoors
    if(first){pc.copy(camera.position);first=false}cv.copy(camera.position).sub(pc).divideScalar(Math.max(dt,1e-3));pc.copy(camera.position);if(cv.length()>140)cv.set(0,0,0);
    _v.set(1.5,-mix(8,11,w.rain),.8);off.addScaledVector(_v,dt);const U=rainM.material.uniforms;U.uT.value.copy(off);U.uC.value.copy(camera.position);U.uV.value.copy(_v).addScaledVector(cv,-.55);const H=Math.max(0,(w.rain-.4)/.6);U.uL.value=mix(.016,.035,H);U.uW.value=mix(.0055,.009,H);U.uA.value=mix(.30,.85,H);
    U.uCol.value.setScalar(mix(.68,.72,w.rain));rainM.geometry.instanceCount=Math.round(L.n*Math.min(1,w.rain*.45+.82*Math.max(0,(w.rain-.4)/.6)));
    // spray
    for(const c of cars)emit(c,w.wet*(.55+.75*Math.max(0,(w.rain-.4)/.6)),L,dt,camera.position);
    let n=0;const A=spray.geometry.attributes,dr=Math.exp(-dt*1.5);for(let i=P.length-1;i>=0;i--){const p=P[i];p.t+=dt;if(p.t>p.life){P[i]=P[P.length-1];P.pop();continue}p.x+=p.vx*dt;p.y+=p.vy*dt;p.z+=p.vz*dt;p.vx*=dr;p.vz*=dr;p.vy*=Math.exp(-dt*1.2)}
    P.sort((a,b)=>(b.x-camera.position.x)**2+(b.z-camera.position.z)**2-(a.x-camera.position.x)**2-(a.z-camera.position.z)**2);
    for(const p of P){const q=p.t/p.life,s=p.s+p.g*Math.sqrt(q);A.iP.setXYZ(n,p.x,p.y+s*.18,p.z);A.iA.setXYZ(n,s,p.a*Math.min(1,p.t*14)*(1-q)*(1-q*.4),p.r+q*.6);n++}
    spray.geometry.instanceCount=n;spray.visible=n>0;A.iP.needsUpdate=A.iA.needsUpdate=true;
    // rain lights (on in the wet, ~4 flashes a second)
    const on=w.wet>.2;lights.visible=on;if(on){const fl=(performance.now()/125|0)%2?1:.35;
      cars.forEach((c,i)=>{let l=lights.children[i];if(!l){l=new THREE.Group();const s=new THREE.Sprite(new THREE.SpriteMaterial({map:gt,blending:THREE.AdditiveBlending,depthWrite:false,transparent:true}));s.scale.setScalar(.5);
          const r=new THREE.Mesh(new THREE.PlaneGeometry(3.6,.42).rotateX(-Math.PI/2),new THREE.MeshBasicMaterial({map:gt,blending:THREE.AdditiveBlending,depthWrite:false,transparent:true,polygonOffset:true,polygonOffsetFactor:-6,polygonOffsetUnits:-6}));l.add(s,r);lights.add(l)}
        l.visible=!c.gone;const fx=Math.cos(c.h),fy=Math.sin(c.h),y=c.zVis??c.z,g=c.zSurf??c.z;l.children[0].position.set(c.x-fx*2.72,y+.36,c.y-fy*2.72);l.children[1].position.set(c.x-fx*4.4,g+.035,c.y-fy*4.4);l.children[1].rotation.y=-c.h;
        l.children[0].material.opacity=fl;l.children[1].material.opacity=.55*fl*w.wet})}
  }
  return{update,dispose(){look(0,0);for(const o of[dome,rainM,spray,lights])scene.remove(o);envs.forEach(e=>e.dispose());tex.dispose()}};
}
