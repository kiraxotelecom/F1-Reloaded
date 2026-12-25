// Night sky for the circuits raced after dark (env.stars, env.fireworks in data/tracks.js):
//  - small stars, dimmer near the horizon and gone under rain clouds
//  - fireworks from the moment the race is won: shells rise from the ground ahead of the camera and burst. The graphics card
//    moves every spark from its launch data, so a whole show is one draw call.
import * as THREE from 'three';

const STARS=1500,SPARKS=16000,TRAIL=6;
const COL=[[1,.72,.28],[1,.16,.12],[.12,.95,.62],[.2,.75,1],[1,.95,.85],[.85,.3,1],[1,.4,.08]];

export function createNightSky(scene,e){
  const g=new THREE.Group();g.name='night-sky';scene.add(g);const own=[];let S=null,F=null,W=0;
  if(e.stars){const P=new Float32Array(STARS*3),A=new Float32Array(STARS*4);let seed=41;const rnd=()=>(seed=seed*16807%2147483647)/2147483647;
    for(let i=0;i<STARS;i++){const y=.05+.95*rnd(),a=rnd()*6.2832,r=Math.sqrt(1-y*y),m=Math.pow(rnd(),4),w=rnd();
      P.set([Math.cos(a)*r*1500,y*1500,Math.sin(a)*r*1500],i*3);A.set([w<.2?1:.8,.86,w>.4?1:.78,(.18+.82*m)*Math.min(1,y*2.6)],i*4)}
    const geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.BufferAttribute(P,3));geo.setAttribute('sc',new THREE.BufferAttribute(A,4));
    const mat=new THREE.ShaderMaterial({transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,fog:false,uniforms:{k:{value:e.stars},px:{value:1}},
      vertexShader:'attribute vec4 sc;varying vec4 c;uniform float px;void main(){c=sc;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);gl_PointSize=px*(1.3+1.1*sc.a);}',
      fragmentShader:'varying vec4 c;uniform float k;void main(){float d=length(gl_PointCoord-.5)*2.;gl_FragColor=vec4(c.rgb*c.a*k*(1.-d*d)*1.15,1.);}'});
    S=new THREE.Points(geo,mat);S.frustumCulled=false;S.renderOrder=-5;g.add(S);own.push(geo,mat)}
  if(e.fireworks){const N=SPARKS,geo=new THREE.BufferGeometry();
    const mk=k=>{const a=new THREE.BufferAttribute(new Float32Array(N*k),k);a.setUsage(THREE.DynamicDrawUsage);return a};
    const a={position:mk(3),vel:mk(3),col:mk(3),tm:mk(4)};for(const n in a)geo.setAttribute(n,a[n]);for(let i=0;i<N;i++)a.tm.setXYZW(i,-1e6,1,0,1);   // tm: start, life, trail lag, size (m)
    const mat=new THREE.ShaderMaterial({transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,fog:false,uniforms:{t:{value:0},ph:{value:800}},
      vertexShader:`attribute vec3 vel,col;attribute vec4 tm;varying vec3 c;uniform float t,ph;
  void main(){float a=t-tm.x-tm.z,k=a/tm.y;if(a<0.||k>=1.){gl_Position=vec4(2.,2.,2.,1.);gl_PointSize=0.;c=vec3(0.);return;}
   bool big=tm.w>8.;float D=big?0.:1.15,s=big?0.:(1.-exp(-D*a))/D;vec3 p=position+vel*s;if(!big&&tm.y>1.42)p.y-=2.6*a*a;   // sparks fall, the rising shell does not
   vec4 mv=modelViewMatrix*vec4(p,1.);gl_Position=projectionMatrix*mv;
   float tw=k>.55?.55+.45*sin(t*38.+position.x+vel.x*9.+vel.z*5.):1.;
   c=col*(big?pow(1.-k,3.)*.5:pow(1.-k,1.3)*tw*(1.-tm.z*2.6)*5.5);gl_PointSize=clamp(ph*tm.w/-mv.z,big?1.:1.8,big?420.:14.);}`,
      fragmentShader:'varying vec3 c;void main(){float d=length(gl_PointCoord-.5)*2.;float f=max(0.,1.-d);gl_FragColor=vec4(c*f*f*1.6,1.);}'});
    const P=new THREE.Points(geo,mat);P.frustumCulled=false;g.add(P);own.push(geo,mat);F={a,mat,P,i:0,t:0,next:0,q:[],on:false,gen:-1,n:0}}
  const put=(p,v,c,t,life,lag,size)=>{const i=F.i;F.i=(i+1)%SPARKS;F.a.position.setXYZ(i,...p);F.a.vel.setXYZ(i,...v);F.a.col.setXYZ(i,...c);F.a.tm.setXYZW(i,t,life,lag,size);F.dirty=true};
  const R=Math.random,pick=()=>COL[Math.floor(R()*COL.length)];
  function burst(b){const kind=b.kind,n=kind===2?80:kind===1?96:170,c1=pick(),c2=R()<.4?pick():c1,v0=(kind===2?60:88)*b.k;
    put(b.p,[0,0,0],c1,F.t,.35,0,190*b.k);
    const tilt=R()*3;for(let i=0;i<n;i++){let y=1-2*(i+.5)/n,a=i*2.39996,r=Math.sqrt(1-y*y),d=[Math.cos(a)*r,y,Math.sin(a)*r];
      if(kind===1){const s=i/n*6.2832;d=[Math.cos(s),Math.sin(s)*Math.sin(tilt)*.5,Math.sin(s)*Math.cos(tilt)]}   // a ring
      const v=v0*(kind===1?1:.86+.28*R())*(i%3===0&&kind===0?.55:1),c=kind===2?COL[0]:i%3===0?c2:c1,life=(kind===2?3.1:2)*(.8+.4*R());
      for(let q=0;q<TRAIL;q++)put(b.p,[d[0]*v,d[1]*v,d[2]*v],c,F.t,life,q*(kind===2?.06:.03),2.3-q*.2)}}
  function shell(cam){cam.getWorldDirection(_d);const h=Math.atan2(_d.z,_d.x)+(R()-.5)*1.05,d=210+R()*200,x=cam.position.x+Math.cos(h)*d,z=cam.position.z+Math.sin(h)*d,H=105+R()*85,up=1+R()*.35;
    const D=1.15,vy=H*D/(1-Math.exp(-D*up)),vv=vy;for(let q=0;q<7;q++)put([x,0,z],[0,vv,0],[1,.75,.4],F.t,up,q*.035,1.3);
    F.q.push({at:F.t+up,p:[x,vv*(1-Math.exp(-D*up))/D,z],kind:R()<.22?1:R()<.35?2:0,k:.8+R()*.6,d})}
  const _d=new THREE.Vector3();
  return{
    // the player has finished: after a moment a low TV camera behind the car, the sky and the fireworks filling the picture
    winner(race,dt){const p=race.player;if(!F||race.state!=='end'||!p||!p.done||p.dnf){W=0;return false}W+=dt;return W>1.2},
    winShot(p,cam){const c=Math.cos(p.h),n=Math.sin(p.h),y=p.zVis??p.z??0;cam.position.set(p.x-c*8.2-n*2.4,y+.95,p.y-n*8.2+c*2.4);cam.lookAt(p.x+c*22,y+10.5,p.y+n*22);cam.fov=64},
    // sound: told about each burst (distance in metres)
    onBurst:null,
    update(dt,race,cam,cloud,H){
      if(S){S.position.copy(cam.position);const k=e.stars*(1-Math.min(1,cloud*1.6));S.visible=k>.02;S.material.uniforms.k.value=k;S.material.uniforms.px.value=Math.max(1,H/900)}
      if(!F)return;F.t+=dt;if(F.gen!==race.gen){F.gen=race.gen;F.on=false;F.q=[];F.n=0;for(let i=0;i<SPARKS;i++)F.a.tm.setX(i,-1e6);F.dirty=true}
      if(!F.on&&(race.state==='race'||race.state==='end')&&race.player&&(race.player.done&&!race.player.dnf||race.state==='end'&&race.cars.some(c=>c.done&&!c.dnf)))   // never before the player is home: it would give the winner away
        {F.on=true;F.next=F.t}
      F.P.visible=F.on;if(!F.on)return;
      if(F.t>=F.next){const n=F.n++<3?2:1;for(let i=0;i<n;i++)shell(cam);F.next=F.t+(F.n%9===0?.9:.2+R()*.32)}   // a volley, a breath, a volley
      for(let i=F.q.length-1;i>=0;i--)if(F.t>=F.q[i].at){const b=F.q.splice(i,1)[0];burst(b);this.onBurst&&this.onBurst(b.d)}
      F.mat.uniforms.t.value=F.t;F.mat.uniforms.ph.value=H/(2*Math.tan(cam.fov*Math.PI/360));
      if(F.dirty){F.dirty=false;for(const n in F.a)F.a[n].needsUpdate=true}},
    dispose(){scene.remove(g);own.forEach(o=>o.dispose())}}}
