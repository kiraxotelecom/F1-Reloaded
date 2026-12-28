// What the setup does, shown on the car in its garage: air pressing on the wings, the balance between front and rear, the heat of the
// brakes. It appears for a few seconds while a slider is moved. Also the numbers behind it, from the same rules the car drives by.
import * as THREE from 'three';
import{handling,driveAccel}from'./physics.js';

// top speed (km/h), and corners, braking, traction and how long the tyres last on kerbs in % against the balanced car
export function effects(s,pw=1){const H=handling(s)||{gv:0,drag:1,brk:1,trail:1,turn:1,off:1,trac:1,on:1,kerb:1,wear:1};let v=40;while(v<110&&driveAccel(v,pw,H.drag)>.12)v+=.1;
  const g=(v,k)=>(1+H.gv*(2*v*v/(v*v+1225)-.2))*k;
  return{top:v*3.6,fast:(g(72,H.on)-1)*100,slow:(g(24,(H.turn+H.off)/2)-1)*100,brake:(g(60,H.brk)-1)*100,trac:(g(20,H.trac)-1)*100,kerb:(1/H.wear-1)*100}}
export const EFFECTS=[['top','Top speed',' km/h',9],['fast','Fast corners','%',6],['slow','Slow corners','%',9],['brake','Braking','%',9],['trac','Out of corners','%',3],['kerb','Tyre life on kerbs','%',100]];

const BLUE=0x2f9bff,ORANGE=0xff7a14,VIOLET=0xa56bff,CYAN=0x19d3e6,GREEN=0x2fd05a;
let G=null;const now=()=>performance.now()/1000;
// view: which part of the garage the camera looks at (pitcam.js): the section open on the garage screen
export const setupFx={view:'car',k:null,at:-99,on(){return now()-this.at<4.6?this.k:null},touch(k){this.k=k;this.at=now()},clear(){this.at=-99;if(G)G.visible=false}};
const glow=(c,o=1)=>new THREE.MeshBasicMaterial({color:new THREE.Color(c).multiplyScalar(1.5),transparent:true,opacity:0,depthWrite:false,blending:THREE.AdditiveBlending,side:THREE.DoubleSide,userData:{o}});
function make(){G=new THREE.Group();G.name='setup-fx';
  // a flat arrow pointing down, with a bright tip; its length is scaled
  const shape=()=>{const g=new THREE.BufferGeometry(),h=1,w=.05,t=.15,k=.26;g.setAttribute('position',new THREE.Float32BufferAttribute([-w,h,0,w,h,0,w,k,0,-w,k,0,-t,k,0,t,k,0,0,0,0],3));g.setAttribute('color',new THREE.Float32BufferAttribute([0,0,0,0,0,0,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1],3));g.setIndex([0,1,2,0,2,3,4,5,6]);return g};
  const arrow=shape(),row=(x,y,zs,c)=>zs.map(z=>{const m=new THREE.Mesh(arrow,glow(c));m.material.vertexColors=true;m.material.depthTest=false;m.position.set(x,y,z);m.userData.y=y;m.renderOrder=9;G.add(m);return m});
  const F=[-.72,-.36,.36,.72],R=[-.36,0,.36];
  G.wf=row(2.55,.42,F,BLUE);G.wr=row(-2.35,1.02,R,CYAN);G.fl=[...row(1.2,.62,[-.5,.5],VIOLET),...row(0,.95,[-.62,.62],VIOLET),...row(-1.2,.9,[-.5,.5],VIOLET)];G.su=[...row(1.72,.78,[-.8,.8],GREEN),...row(-1.8,.78,[-.8,.8],GREEN)];
  // air over the car: thin ribbons that run back, steeper behind a big wing
  G.air=[];for(let i=0;i<9;i++){const n=48,g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(new Float32Array((n+1)*6),3));const s=new Float32Array(n*2+2);for(let k=0;k<=n;k++)s[k*2]=s[k*2+1]=k/n;g.setAttribute('s',new THREE.BufferAttribute(s,1));const ix=[];for(let k=0;k<n;k++){const a=k*2;ix.push(a,a+1,a+2,a+1,a+3,a+2)}g.setIndex(ix);
    const m=new THREE.Mesh(g,new THREE.ShaderMaterial({transparent:true,depthWrite:false,side:THREE.DoubleSide,blending:THREE.AdditiveBlending,uniforms:{t:{value:0},o:{value:0},p:{value:i*.37}},vertexShader:'attribute float s;varying float v;void main(){v=s;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',fragmentShader:'uniform float t,o,p;varying float v;void main(){float d=fract(v*1.6-t*.9+p);float a=smoothstep(0.,.75,d)*smoothstep(1.,.92,d)*smoothstep(0.,.12,v)*smoothstep(1.,.85,v);gl_FragColor=vec4(vec3(.25,.62,1.)*a*o*1.5,1.);}'}));m.frustumCulled=false;m.renderOrder=8;m.userData.i=i;G.add(m);G.air.push(m)}
  // brakes: a hot disc inside each wheel, seen from both sides
  const c=document.createElement('canvas');c.width=c.height=128;const q=c.getContext('2d'),r=q.createRadialGradient(64,64,10,64,64,64);r.addColorStop(0,'rgba(255,255,255,.2)');r.addColorStop(.42,'#fff');r.addColorStop(.62,'rgba(255,255,255,.75)');r.addColorStop(1,'rgba(255,255,255,0)');q.fillStyle=r;q.fillRect(0,0,128,128);const map=new THREE.CanvasTexture(c),disc=new THREE.PlaneGeometry(.98,.98);
  G.br=[[1.72,-1],[1.72,1],[-1.8,-1],[-1.8,1]].map(([x,s])=>{const m=new THREE.Mesh(disc,glow(ORANGE));m.material.map=map;m.position.set(x,.36,s*1.0);m.renderOrder=9;m.userData.front=x>0;G.add(m);return m})}
// air path over the car at one z: height by position, x from 3.4 (front) to -4.6 (behind)
function flow(m,wing,t){const i=m.userData.i,z=(i%3-1)*.55+(i>2?.12:0),lift=(i/3|0)*.16,P=m.geometry.attributes.position.array,n=48,k=(wing+1)/12;for(let j=0;j<=n;j++){const s=j/n,x=3.5-8.1*s,nose=.42+lift,hump=.62*Math.exp(-((x-.1)**2)/1.6),rear=x<-1.9?k*.95*(1-Math.exp(-(-1.9-x)*.75)):0,y=nose+hump+.22*Math.exp(-((x+2)**2)/.8)+rear+Math.sin(t*2+x+i)*.012;
    P.set([x,y,z-.014,x,y,z+.014],j*6)}m.geometry.attributes.position.needsUpdate=true}
// every frame in the garage. car: its place; s: the setup
export function drawFx(scene,car,s,dt){const k=setupFx.on();if(!k&&(!G||!G.visible))return;if(!G)make();if(G.parent!==scene)scene.add(G);G.visible=true;G.position.set(car.x,(car.zVis??car.z)+.01,car.y);G.rotation.y=-car.h;
  const t=now(),e=1-Math.exp(-dt*7);let any=false;const to=(m,o)=>{const M=m.material;if(M.uniforms){M.uniforms.o.value+=(o-M.uniforms.o.value)*e;M.uniforms.t.value=t;if(M.uniforms.o.value>.01)any=true}else{M.opacity+=(o-M.opacity)*e;if(M.opacity>.01)any=true}},len=(m,L,ph)=>{m.scale.set(1,m.scale.y+(L-m.scale.y)*e,1);m.position.y=m.userData.y+.05*Math.sin(t*5+ph)};
  const wf=(s.fw-1)/10,wr=(s.rw-1)/10,a=(52-s.rh)/32,soft=(11-s.sus)/10,b=(s.bb-50)/20;
  G.wf.forEach((m,i)=>{len(m,.22+.75*wf,i);to(m,k==='fw'?.95:0)});G.wr.forEach((m,i)=>{len(m,.25+1.05*wr,i+2);to(m,k==='rw'?.95:0)});
  G.fl.forEach((m,i)=>{len(m,.16+.9*a,i);to(m,k==='rh'?1:0)});
  G.su.forEach((m,i)=>{len(m,.3+.5*soft*(.5+.5*Math.sin(t*(9-5*soft)+i*1.3)),i);to(m,k==='sus'?1:0)});   // soft springs travel far and slowly, stiff ones hardly move
  for(const m of G.air){flow(m,s.rw,t);to(m,k==='fw'||k==='rw'||k==='rh'?.8:0)}
  G.br.forEach(m=>{const q=m.userData.front?b:1-b;m.scale.setScalar(.45+.3*q);to(m,k==='bb'?(.08+.5*q)*(1+.08*Math.sin(t*9)):0)});
  if(!any&&!k)G.visible=false}
