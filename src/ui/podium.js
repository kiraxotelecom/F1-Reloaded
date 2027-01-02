// Results scene. Finished: the top three on a real podium (stage, sponsor wall, flags, trophies, light rig) in front of a packed
// grandstand, with fans in the foreground; both crowds are out of focus like a TV long lens. Retired: the player, helmet in hand,
// in the team garage with the car behind. Own renderer, created when the results show and fully disposed when they close.
import * as THREE from 'three';
import{RoomEnvironment}from'../../lib/addons/environments/RoomEnvironment.js';
import{mergeGeometries}from'../../lib/addons/utils/BufferGeometryUtils.js';
import{loadFigure,loadDriver,armRig}from'./livery.js';
import{loadGarage}from'./garage.js';
import{flagSVG}from'./flags.js';
import{PODIUM}from'./podiums.js';
import{sponsorTexture}from'../track/sponsors.js';
import{makeTeamCar}from'../cars.js';
import{KIT,palette}from'../pitcrew.js';
import{loadCrew,Person,pose as stance,stepPerson,solve,drawCrew}from'../crew.js';
import{portraitSheet,drawPortrait,hasPortrait}from'./portraits.js';

const FONT='"Gill Sans","Gill Sans MT",Optima,"Segoe UI",sans-serif';
const V=(x=0,y=0,z=0)=>new THREE.Vector3(x,y,z),rnd=(a,b)=>a+Math.random()*(b-a);
const SKY={monza:'#697284',bahrain:'#4d3a68',yas_marina:'#292a6c',marina_bay:'#04050b',spa:'#54749f',mara_de_aris:'#5b6c9d',interlagos:'#5b6c9d',mexico:'#4a6296',vegas:'#07081a'};   // the sky above the picture behind the podium
const SMILE=[{mouthSmileLeft:0.95,mouthSmileRight:0.95,jawOpen:0.28,cheekSquintLeft:0.5,cheekSquintRight:0.5,eyeSquintLeft:0.3,eyeSquintRight:0.3,browInnerUp:0.2},
  {mouthSmileLeft:0.55,mouthSmileRight:0.55,cheekSquintLeft:0.25,cheekSquintRight:0.25},{mouthSmileLeft:0.5,mouthSmileRight:0.5,cheekSquintLeft:0.2,cheekSquintRight:0.2}];
const DOWN={mouthFrownLeft:0.5,mouthFrownRight:0.5,browDownLeft:0.35,browDownRight:0.35,browInnerUp:0.25,mouthPressLeft:0.3,mouthPressRight:0.3,eyeLookDownLeft:0.25,eyeLookDownRight:0.25};

// ---------- crowd: instanced fans, animated in the shader (jump, arms up, wave) ----------
function fanGeometry(){
  const part=(g,k)=>{g=g.toNonIndexed();g.deleteAttribute('uv');g.setAttribute('part',new THREE.BufferAttribute(new Float32Array(g.attributes.position.count).fill(k),1));return g};
  const torso=new THREE.CapsuleGeometry(0.19,0.5,2,7);torso.scale(1.12,1,0.72);torso.translate(0,1.1,0);
  const head=new THREE.SphereGeometry(0.115,8,6);head.scale(0.92,1.15,1);head.translate(0,1.66,0);
  const hair=new THREE.SphereGeometry(0.125,8,4,0,Math.PI*2,0,1.75);hair.scale(0.95,1.1,1.02);hair.rotateX(-0.42);hair.translate(0,1.68,-0.012);
  const hand=s=>{const o=[],p=(g,x,y,z=0)=>{g.translate(s*.22+x*s,1.98+y,z);o.push(part(g,4))},b=new THREE.SphereGeometry(.05,8,6);b.scale(.86,1.05,.42);p(b,0,.045);for(let i=0;i<4;i++){const f=new THREE.CapsuleGeometry(.0105,.062-.012*Math.abs(i-1.4),2,5);f.rotateZ(-(i-1.5)*.13*s);p(f,(i-1.5)*.025,.13-.007*Math.abs(i-1.4))}const th=new THREE.CapsuleGeometry(.012,.045,2,5);th.rotateZ(.75*s);p(th,-.058,.065);return o};
  const arm=(s,k,y,h,r)=>{const g=new THREE.CapsuleGeometry(r,h,1,5);g.translate(s*0.22,1.38+y,0);return part(g,k)};
  return mergeGeometries([part(torso,0),part(head,1),part(hair,2),arm(-1,3,0.15,0.24,0.055),arm(1,3,0.15,0.24,0.055),arm(-1,4,0.44,0.24,0.037),arm(1,4,0.44,0.24,0.037),...hand(-1),...hand(1)])}
const FAN_VS=`attribute float part;attribute vec4 aI;attribute vec3 aC;attribute vec3 aS;varying vec3 vN,vC;varying float vY;uniform float uT;
void main(){vec3 p=position,n=normal;float ph=aI.x,en=aI.y,up=aI.z;
  if(part>2.5){float s=sign(p.x),a=s*(mix(2.85,0.28,up)+sin(uT*(3.0+en*4.0)+ph)*0.28*up);vec2 o=vec2(s*0.22,1.38),q=p.xy-o;float c=cos(a),d=sin(a);
    p.xy=o+vec2(c*q.x+d*q.y,-d*q.x+c*q.y);n.xy=vec2(c*n.x+d*n.y,-d*n.x+c*n.y);}
  p.y+=abs(sin(uT*(2.2+en*2.4)+ph))*0.17*en;p.x+=sin(uT*1.3+ph*2.0)*0.04;
  vC=part<0.5||(part>2.5&&part<3.5)?aC:(part>1.5&&part<2.5)?aS*0.16:aS;vN=mat3(instanceMatrix)*n;vY=p.y;
  gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(p,1.0);}`;
const FAN_FS=`varying vec3 vN,vC;varying float vY;uniform vec3 uKey,uAmb,uRim,uDir;
void main(){vec3 n=normalize(vN);float k=max(0.0,dot(n,normalize(uDir))),r=pow(max(0.0,n.y*0.75+0.25),2.0);
  gl_FragColor=vec4(vC*(uAmb+uKey*k)+uRim*r*0.35,1.0)*vec4(vec3(smoothstep(0.35,1.25,vY)*0.8+0.2),1.0);}`;
const SHIRT=['#c4161c','#c4161c','#e9e9ea','#1c2f6b','#ff7a14','#18a99b','#1f1f24','#e8c22a','#2f6fd0','#0b6b45','#e9e9ea','#7a1420'],SKIN=['#e2b18f','#c98f68','#9c6644','#6b4329','#f0c8a8'];

// ---------- lens blur (golden-angle disc) ----------
const QUAD_VS='varying vec2 vU;void main(){vU=uv;gl_Position=vec4(position.xy,0.0,1.0);}';
const BLUR_FS=`varying vec2 vU;uniform sampler2D tex;uniform vec2 rad;void main(){vec4 s=vec4(0.0);for(int i=0;i<28;i++){float f=float(i),r=sqrt((f+0.5)/28.0),a=f*2.39996;s+=min(texture2D(tex,vU+vec2(cos(a),sin(a))*r*rad),vec4(24.0));}gl_FragColor=s/28.0;}`;
// drops on the lens: each shows the stand upside down, small and bright, with a dark rim
const LENS_FS=`varying vec2 vU;uniform sampler2D tex;uniform float k,asp,uT;
  vec3 h3(vec2 p){return fract(sin(vec3(dot(p,vec2(127.1,311.7)),dot(p,vec2(269.5,183.3)),dot(p,vec2(419.2,371.9))))*43758.5453);}
  void main(){gl_FragColor=vec4(0.0);for(int l=0;l<2;l++){float n=l==0?3.2:9.0;vec2 u=vec2(vU.x*asp,vU.y)*n+float(l)*3.7;u.y+=l==0?uT*0.05:0.0;vec2 c=floor(u),f=fract(u)-0.5;vec3 r=h3(c+float(l)*9.0);if(r.z>(l==0?0.4:0.28))continue;
    vec2 d=f-(r.xy-0.5)*0.55;float a=atan(d.y,d.x);d.y*=0.82+0.1*step(0.0,d.y);float R=(0.05+r.z*0.3)*k*(1.0+0.1*sin(a*2.0+r.x*6.0)+0.05*sin(a*5.0+r.y*9.0)),q=length(d)/R;if(q>1.0)continue;
    float bend=q*q*q;vec2 e=d/R;vec3 s=texture2D(tex,clamp(vU-e*0.16*vec2(1.0/asp,1.0)*(0.4+bend),0.0,1.0)).rgb;
    float rim=smoothstep(0.55,1.0,q),lit=smoothstep(0.2,0.95,dot(e,normalize(vec2(0.3,-1.0))))*rim,sh=smoothstep(0.1,0.95,dot(e,normalize(vec2(-0.3,1.0))))*rim,sp=smoothstep(0.2,0.05,length(e-vec2(-0.34,0.42)));
    gl_FragColor=vec4(s*(1.0-0.75*sh)+0.5*lit+0.9*sp,max(sp,max(0.5*lit,0.75*sh)+0.22*(1.0-rim))*smoothstep(1.0,0.86,q));}
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  }`;
const COPY_FS=`varying vec2 vU;uniform sampler2D tex;uniform float al;void main(){gl_FragColor=texture2D(tex,vU);
#include <tonemapping_fragment>
#include <colorspace_fragment>
gl_FragColor*=al;
}`;

// entries: [{helmet,color,accent,team,num,nat},...] for P1, P2, P3; {out:true}: just the player, who retired
// the three drivers and the crowd can be put together before there is a podium: results.js asks for it at the chequered flag
let PRE=null;const preKey=L=>L.slice(0,3).map(c=>c.code).join(),crewOf=L=>{const ids=L.slice(0,3).map(e=>e.team),un=[...new Set(ids)];return ids.every(id=>KIT[id])?loadCrew(un.map(id=>KIT[id]),un.map(id=>palette(id)),un):null};
const dropPre=()=>{if(PRE){PRE.dead=true;PRE.own.forEach(o=>o.dispose&&o.dispose());PRE=null}};
export function prepPodium(entries){const k=preKey(entries);if(PRE&&PRE.k===k)return;dropPre();const P=PRE={k,own:[],figs:[],crew:null};let q=Promise.resolve();const then=f=>q=q.then(()=>new Promise(r=>setTimeout(r,60))).then(()=>P.dead?null:f());   // one after the other: the race is still on the screen
  entries.slice(0,3).forEach((c,i)=>{(P.figs[i]=then(()=>loadDriver(P.own,{helmet:'none',code:c.code}))).catch(()=>0)});(P.crew=then(()=>crewOf(entries))).catch(()=>0)}
export function createPodium(host,entries,{out=false,title='',swap,venue,cue}={}){const K=!out&&PODIUM[venue]||{},ad=(d,...a)=>sponsorTexture(swap&&swap[d]||d,...a);
  const canvas=document.createElement('canvas');canvas.className='podium';host.prepend(canvas);
  const renderer=new THREE.WebGLRenderer({canvas,antialias:true,alpha:true,powerPreference:'high-performance'});renderer.debug.checkShaderErrors=false;   // asking for errors makes the page wait for every shader (slow on Windows)
  renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=1;renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;renderer.autoClear=false;renderer.shadowMap.autoUpdate=false;
  const scene=new THREE.Scene(),own=[],pm=new THREE.PMREMGenerator(renderer),env=pm.fromScene(new RoomEnvironment(),0.04).texture;pm.dispose();
  scene.environment=env;scene.environmentIntensity=out?0.6:K.env||0.5;
  const camera=new THREE.PerspectiveCamera(34,1,0.1,150);
  const keep=x=>{own.push(x);return x},M=(c,r=0.5,m=0.2,o={})=>keep(new THREE.MeshStandardMaterial({color:c,roughness:r,metalness:m,...o})),B=o=>keep(new THREE.MeshBasicMaterial(o));
  const add=(geo,mat,x=0,y=0,z=0,to=scene)=>{const m=new THREE.Mesh(keep(geo),mat);m.position.set(x,y,z);to.add(m);return m};
  const cv=(w,h,draw)=>{const c=document.createElement('canvas');c.width=w;c.height=h;draw(c.getContext('2d'),w,h);const t=keep(new THREE.CanvasTexture(c));t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=8;return t};
  let dead=false,raf=0,last=performance.now(),t=0,drawn=0;
  const uT={value:0},ticks=[],figs=[];
  const spot=(p,to,col,i,ang=0.42,shadow=false)=>{const s=new THREE.SpotLight(col,i,26,ang,0.6,1.3);s.position.set(...p);s.target.position.set(...to);
    if(shadow){s.castShadow=true;s.shadow.mapSize.set(1024,1024);s.shadow.bias=-0.0003;s.shadow.normalBias=0.02;s.shadow.radius=9;s.shadow.intensity=0.6}scene.add(s,s.target);return s};
  const STEP=out?[]:[{x:0,h:1.05},{x:-1.36,h:0.72},{x:1.36,h:0.48}].slice(0,Math.max(1,entries.length));
  const SH=K.shirts||SHIRT,ctx={add,M,B,cv,ad,ticks,keep,now:()=>t};   // what podiums.js builds with
  let S0=0;const act=!!K.trophy&&!out,since=()=>Math.max(0,t-S0),ease=x=>{x=Math.max(0,Math.min(1,x));return x*x*(3-2*x)};
  // the show, in seconds: lift, second and third raise theirs, trophies down, corks, all three on the top step
  const TL={lift:2.1,p2:6,p3:8,down:10,shake:11.5,pop:12.7,hit:15.2,face:17.6,group:19.4},seg=(a,b)=>ease((since()-a)/(b-a)),mid=(a,b,k=.35)=>seg(a,a+k)*(1-seg(b-k,b));
  const pre=!out&&PRE&&PRE.k===preKey(entries)?PRE:null;if(pre){PRE=null;own.push({dispose(){pre.dead=true;pre.own.forEach(o=>o.dispose&&o.dispose())}})}else dropPre();
  let bg=null,fg=null,layoutFans=null,phones=[],foam=null,ready=!K.plate,warm=true;const loads=[];
  // bright strips in a dark room: what polished metal needs to look like metal
  let studio=null;if(K.trophy){const s=new THREE.Scene(),g=new THREE.BoxGeometry(1,1,1),m=(r,v,b)=>new THREE.MeshBasicMaterial({color:new THREE.Color(r,v,b),side:THREE.DoubleSide}),put=(x,y,z,a,b,c,t)=>{const o=new THREE.Mesh(g,t);o.position.set(x,y,z);o.scale.set(a,b,c);s.add(o)};
    put(0,0,0,12,8,12,m(.1,.105,.12));put(0,-3.9,0,12,.1,12,m(.16,.13,.11));put(-4,1,3,.1,5,1.1,m(15,15,16));put(4.4,.6,2,.1,5,.7,m(13,11.5,9.5));put(0,3.8,1,5,.1,1.4,m(11,11,12));put(-1.6,.4,-5.6,.8,4.5,.1,m(7,7.5,9));put(2.6,.4,5.6,.5,4,.1,m(9,9,9));put(-2.4,-.4,5.7,1.6,1.6,.1,m(2.6,2.6,2.8));
    const q=new THREE.PMREMGenerator(renderer);studio=q.fromScene(s,.012).texture;q.dispose();keep(studio);s.traverse(o=>o.material&&o.material.dispose());g.dispose()}
  const polish=g=>{g.traverse(o=>{if(!o.isMesh)return;o.castShadow=true;const m=o.material;if(m.metalness>.3||m.roughness<.2){m.envMap=studio;m.envMapIntensity=Math.min(m.envMapIntensity,1.25)}});return g};
  out?garageSet():podiumSet();

  // ---------- retired: the garage ----------
  function garageSet(){
    scene.add(new THREE.HemisphereLight(0xcdd8ff,0x1a1210,0.5));
    spot([-2.6,4.2,3.6],[0,1,0],0xeef2ff,24,0.55,true);spot([2.8,3.4,-1.6],[0,1.2,0],0xff7a60,16,0.6);spot([1.5,5.5,1.5],[0.4,0.4,-2.6],0xfff1e0,42,0.55);
    loadGarage(renderer,{dim:0.2,envDim:0.8,wall:[0.42,0.46,0.56],floor:[0.55,0.55,0.6]}).then(g=>{if(dead){g.dispose();return}own.push(g);scene.add(g.group);scene.environment=g.env}).catch(e=>console.warn('garage',e));
    const sh=add(new THREE.PlaneGeometry(12,12),keep(new THREE.ShadowMaterial({opacity:0.5})),0,0.02,0);sh.rotation.x=-Math.PI/2;sh.receiveShadow=true;
    const e=entries[0];
    makeTeamCar(e.team,{hi:true,helmet:e.helmet,suit:e.color,code:e.code}).then(car=>{if(dead)return;car.position.set(0.1,0.03,-2.7);car.rotation.y=-0.2;const d=car.userData.driver;if(d)d.visible=false;
      car.traverse(o=>{if(o.name==='hands')o.visible=false;if(o.isMesh){o.castShadow=true;own.push(o.geometry);(Array.isArray(o.material)?o.material:[o.material]).forEach(m=>{own.push(m);for(const k in m)if(m[k]&&m[k].isTexture)own.push(m[k])})}});scene.add(car)}).catch(e=>console.warn('car',e))}

  // ---------- finished: the podium ----------
  function podiumSet(){
    const[hs,hg,hi]=K.hemi||[0xc9d6ff,0x2a1512,0.7],[kc,ki]=K.key||[0xfff3e4,34],[r1,r2]=K.rims||[[0xb4ccff,30],[0xffb49c,30]];
    scene.add(new THREE.HemisphereLight(hs,hg,hi));
    spot([0,7,6.5],[0,1.6,0],kc,ki,0.5,true);const fill=new THREE.DirectionalLight(0xfff4ea,K.fill||1.15);fill.position.set(0.6,2.4,9);scene.add(fill);   // low front fill: faces under the cap peaks
    spot([-3.4,5,-1.6],[-0.6,1.6,0],...r1,0.7);spot([3.4,5,-1.6],[0.6,1.6,0],...r2,0.7);   // rims
    // stage: dark deck, red carpet, LED sponsor strip along the front
    const W=7.4;if(K.stage)K.stage(ctx);else{const deck=add(new THREE.BoxGeometry(W,0.16,5),M(K.deck??0x15171c,0.28,0.4),0,-0.08,-0.6);deck.receiveShadow=true;
    const carpet=add(new THREE.PlaneGeometry(4.9,2.4),M(K.carpet??0x7a0806,0.95,0),0,0.004,0.35);carpet.rotation.x=-Math.PI/2;carpet.receiveShadow=true;
    add(new THREE.BoxGeometry(W,1.6,0.1),M(0x0d0f13,0.5,0.3),0,-0.96,1.85);
    (K.brands||['kiravault_dark','mindstrike','lamara','shanix']).forEach((d,i)=>add(new THREE.PlaneGeometry(W/4-0.04,0.4),B({map:ad(d,4.5),color:0xd0d0d0}),(i-1.5)*W/4,-0.36,1.91));
    add(new THREE.BoxGeometry(W,0.035,0.04),B({color:new THREE.Color(...K.lip||[4,0.35,0.2])}),0,-0.1,1.9)}
    if(K.name)title=K.name;
    // sponsor wall with a title screen on top, framed by a truss
    const WW=5.7,WZ=-1.75;if(K.wall)K.wall(ctx,WW,WZ);else{add(new THREE.BoxGeometry(WW,4.35,0.12),M(0x0e1118,0.7,0.1),0,2.1,WZ).receiveShadow=true;
    const D=['kiravault_dark','lamara','mindstrike','shanix','kiravault_light'],cell=new THREE.PlaneGeometry(1.06,0.265),mats=D.map(d=>M(0x6a6e78,0.8,0,{map:ad(d,4)}));
    for(let r=0;r<8;r++)for(let c=0;c<5;c++)add(cell,mats[(c+r*2)%5],(c-2)*1.115,0.42+r*0.37,WZ+0.065)}
    if(!K.led){const scr=cv(2048,224,(g,w,h)=>{const q=g.createLinearGradient(0,0,w,0);const C=K.title||['#5c0300','#e10600','#5c0300','#fff'];[0,.5,1].forEach((o,i)=>q.addColorStop(o,C[i]));g.fillStyle=q;g.fillRect(0,0,w,h);
      g.fillStyle='rgba(0,0,0,.18)';for(let y=0;y<h;y+=6)g.fillRect(0,y,w,2);g.fillStyle=C[3];g.textAlign='center';g.textBaseline='middle';let f=126;do g.font=`italic 900 ${f}px "Arial Black",Arial,sans-serif`;while(g.measureText(title).width>w-160&&(f-=4)>20);g.fillText(title,w/2,h/2+4)});
    add(new THREE.PlaneGeometry(WW-0.1,0.6),B({map:scr,color:new THREE.Color(1.15,1.15,1.15)}),0,3.86,WZ+0.07)}
    const steel=M(0x9aa0aa,0.35,0.9),bar=(x1,y1,x2,y2,z,r=0.025)=>{const L=Math.hypot(x2-x1,y2-y1),b=add(new THREE.CylinderGeometry(r,r,L,8),steel,(x1+x2)/2,(y1+y2)/2,z);b.rotation.z=Math.atan2(y2-y1,x2-x1)-Math.PI/2};
    const TX=3.15,TY=K.top||4.22;if(K.frame)K.frame(ctx,TX,TY);else{for(const z of[-1.55,-1.3]){for(const s of[-1,1])for(const o of[0,0.26])bar(s*(TX+o),0,s*(TX+o),TY+0.26,z);for(const o of[0,0.26])bar(-TX-0.26,TY+o,TX+0.26,TY+o,z)}
    for(let i=0;i<24;i++){const x=-TX+i*TX/12;bar(x,TY,x+TX/12,TY+0.26,-1.3,0.012)}for(const s of[-1,1])for(let i=0;i<TY/0.268+0.2;i++)bar(s*TX,i*0.268,s*(TX+0.26),(i+1)*0.268,-1.3,0.012)}
    // moving heads on the truss: lamp + soft beam sweeping over the stage
    const beamT=cv(64,256,(g,w,h)=>{const im=g.createImageData(w,h);for(let y=0;y<h;y++)for(let x=0;x<w;x++){const u=Math.abs(x/(w-1)*2-1),v=y/(h-1),k=(y*w+x)*4;im.data[k]=im.data[k+1]=im.data[k+2]=255;im.data[k+3]=255*Math.pow(1-u,1.6)*Math.pow(1-v,1.4)}g.putImageData(im,0,0)});
    if(!K.nolamps)[-2.7,-1.35,1.35,2.7].forEach((x,i)=>{const h=new THREE.Group();h.position.set(x,TY-0.12,-1.1);scene.add(h);const col=new THREE.Color(i%2?0xffd9b0:0xbcd2ff);
      add(new THREE.CylinderGeometry(0.09,0.12,0.24,12),steel,0,0,0,h);const l=add(new THREE.CircleGeometry(0.1,16),B({color:col.clone().multiplyScalar(6)}),0,-0.125,0,h);l.rotation.x=Math.PI/2;
      const g=new THREE.PlaneGeometry(1.5,5);{const p=g.attributes.position;for(let k=0;k<p.count;k++)if(p.getY(k)>0)p.setX(k,p.getX(k)*0.13)}g.translate(0,-2.6,0);
      add(g,B({map:beamT,color:col,transparent:true,opacity:K.day?0.05:0.2,blending:THREE.AdditiveBlending,depthWrite:false,side:THREE.DoubleSide}),0,0,0,h);
      ticks.push(()=>{h.rotation.z=Math.sin(t*0.55+i*1.7)*0.42;h.rotation.x=-0.1+Math.sin(t*0.4+i)*0.12})});
    // steps: white fronts with big numbers, red lip, brushed dark tops
    const numT=(n,H)=>cv(512,H,(g,w,h)=>{const q=g.createLinearGradient(0,0,0,h);const C=K.step,c=C?C.bg:['#f3f4f6','#b9bdc6'];q.addColorStop(0,c[0]);q.addColorStop(1,c[1]);g.fillStyle=q;g.fillRect(0,0,w,h);if(C)C.draw(g,w,h);else{g.fillStyle='#e10600';g.beginPath();g.moveTo(0,h);g.lineTo(0,h-60);g.lineTo(w,h-22);g.lineTo(w,h);g.fill()}
      g.fillStyle=C?C.num:'#14161b';g.font=`italic 900 ${Math.min(270,h*(C?0.66:0.8))}px "Arial Black",Arial,sans-serif`;g.textAlign='center';g.textBaseline='middle';g.fillText(n,w/2-10,h*(C?0.44:0.5)-4)});
    const side=M(K.side??0x23262e,0.4,0.5),top=M(K.top??0x2c3038,0.35,0.5);
    STEP.forEach((s,i)=>{const b=add(new THREE.BoxGeometry(1.34,s.h,1.25),side,s.x,s.h/2,0);b.castShadow=b.receiveShadow=true;const tp=add(new THREE.BoxGeometry(1.36,0.05,1.28),top,s.x,s.h-0.02,0);tp.castShadow=tp.receiveShadow=true;
      const fh=s.h-0.07,tx=numT(i+1,Math.round(512*fh/1.3));
      add(new THREE.PlaneGeometry(1.3,fh),M(0xffffff,0.35,0.05,{map:tx}),s.x,fh/2+0.01,0.631);add(new THREE.BoxGeometry(1.36,0.03,0.02),B({color:new THREE.Color(...K.lip||[3.2,0.25,0.12])}),s.x,s.h-0.02,0.65)});
    // national flags on poles above each step
    if(K.led)ledRow();else STEP.forEach((s,i)=>{const svg=flagSVG(entries[i].nat);if(!svg)return;const y=i?2.98:3.44,w=i?0.86:0.98,h=w*0.66,g=new THREE.PlaneGeometry(w,h,18,8);g.translate(0,-h/2,0);
      const c=document.createElement('canvas');c.width=480;c.height=320;const tx=keep(new THREE.CanvasTexture(c));tx.colorSpace=THREE.SRGBColorSpace;const im=new Image();im.onload=()=>{c.getContext('2d').drawImage(im,0,0,480,320);tx.needsUpdate=true};
      im.src='data:image/svg+xml;utf8,'+encodeURIComponent(svg.replace('<svg','<svg xmlns="http://www.w3.org/2000/svg" width="480" height="320"'));
      const fl=add(g,M(0xffffff,0.8,0,{map:tx,side:THREE.DoubleSide}),s.x,y,-1.25);fl.castShadow=true;const p0=g.attributes.position.array.slice();
      const rod=add(new THREE.CylinderGeometry(0.014,0.014,w+0.12,8),steel,s.x,y,-1.25);rod.rotation.z=Math.PI/2;for(const k of[-1,1])add(new THREE.CylinderGeometry(0.005,0.005,TY-y,5),steel,s.x+k*w*0.45,(TY+y)/2,-1.25);
      ticks.push(()=>{const p=g.attributes.position;for(let k=0;k<p.count;k++)p.setZ(k,Math.sin(p0[k*3]*7+t*2.1+i)*0.05*(-p0[k*3+1]/h));p.needsUpdate=true;g.computeVertexNormals()})});
    confetti();crowds();if(K.trophy)spray()}

  // the big screen: the three flags waving on it, then the drivers' pictures, in turn. K.led: {y, w, h: of one, at(x): [z, turn]}
  function ledRow(){const L=K.led,cards=new THREE.Group(),MAT=(map,wave)=>keep(new THREE.ShaderMaterial({transparent:true,depthWrite:false,uniforms:{map:{value:map},uT,k:{value:1},wv:{value:wave},ph:{value:0},asp:{value:L.w/L.h}},vertexShader:'varying vec2 u;void main(){u=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}',
      fragmentShader:`varying vec2 u;uniform sampler2D map;uniform float uT,k,wv,ph,asp;void main(){vec2 q=u;float s=1.0,a=1.0;if(wv>0.5){float f=q.x*6.5-uT*2.6+ph;q.y+=(sin(f)*0.028+sin(f*1.7+1.0)*0.012)*(0.35+q.x);q=(q-0.5)*1.12+0.5;s=0.86+0.2*cos(f)+0.06*cos(f*1.7+1.0);vec2 e=smoothstep(vec2(0.0),vec2(0.012,0.012*asp),q)*smoothstep(vec2(0.0),vec2(0.012,0.012*asp),1.0-q);a=e.x*e.y;q=clamp(q,0.0,1.0);}
        vec4 c=texture2D(map,q);float d=0.93+0.07*step(0.35,fract(u.y*64.0));gl_FragColor=vec4(c.rgb*s*d*1.12,c.a*a*k);\n#include <colorspace_fragment>\n}`}));
    STEP.forEach((s,i)=>{const e=entries[i],[z,ry]=L.at?L.at(s.x):[L.z,0],put=(m,o)=>{const q=add(new THREE.PlaneGeometry(L.w,L.h),m,s.x*(L.sp||1),L.y,z+o);q.rotation.y=ry;q.renderOrder=2;return q},sc=document.createElement('canvas');sc.width=480;sc.height=320;const tx=keep(new THREE.CanvasTexture(sc));tx.colorSpace=THREE.SRGBColorSpace;const svg=flagSVG(e.nat),im=new Image();
      if(svg){im.onload=()=>{sc.getContext('2d').drawImage(im,0,0,480,320);tx.needsUpdate=true};im.src='data:image/svg+xml;utf8,'+encodeURIComponent(svg.replace('<svg','<svg xmlns="http://www.w3.org/2000/svg" width="480" height="320"'))}
      const fm=MAT(tx,1),f=put(fm,.004);fm.uniforms.ph.value=i*1.9;let cm=null,cd=null;
      if(hasPortrait(e.code))portraitSheet().then(img=>{if(dead)return;const w=640,h=Math.round(w*L.h/L.w),ct=cv(w,h,g=>{const q=g.createLinearGradient(0,0,w,h);q.addColorStop(0,e.color);q.addColorStop(1,'#0b0c10');g.fillStyle=q;g.fillRect(0,0,w,h);g.fillStyle='rgba(255,255,255,.07)';g.beginPath();g.moveTo(w*.42,0);g.lineTo(w*.62,0);g.lineTo(w*.44,h);g.lineTo(w*.24,h);g.fill();
          drawPortrait(g,img,e.code,-h*.02,-h*.02,h*1.02);const sh=g.createLinearGradient(0,h*.6,0,h);sh.addColorStop(0,'rgba(8,9,12,0)');sh.addColorStop(.45,'rgba(8,9,12,.88)');g.fillStyle=sh;g.fillRect(0,h*.6,w,h*.4);g.textBaseline='alphabetic';g.textAlign='left';const X=h*.92,nm=String(e.name||e.code).split(' ').pop().toUpperCase();g.fillStyle='rgba(255,255,255,.95)';g.font=`italic 900 ${h*.5}px "Arial Black",Arial,sans-serif`;g.fillText(i+1,X+h*.12,h*.58);let z=h*.25;do g.font=`800 ${z}px ${FONT}`;while(g.measureText(nm).width>w-h*.12&&(z-=2)>10);g.textAlign='center';g.fillText(nm,w/2,h*.94)});cm=MAT(ct,0);cd=put(cm,.006)}).catch(()=>{});
      ticks.push(()=>{const q=since()%17,k=cm?ease((q-9)/.5)*(1-ease((q-16.4)/.5)):0;fm.uniforms.k.value=1-k;f.visible=k<1;if(cm){cm.uniforms.k.value=k;cd.visible=k>0}})})}

  function trophy(k,scale){   // turned metal cup with two handles on a dark plinth; origin at the middle of the cup
    const m=M([0xffc53a,0xdfe4ec,0xd8894a][k],0.18,1,{envMapIntensity:2.2}),g=new THREE.Group(),P=[[0,-.2],[.085,-.2],[.09,-.18],[.03,-.15],[.022,-.1],[.03,-.07],[.075,-.03],[.105,.05],[.118,.16],[.125,.2],[.117,.2],[.095,.05],[.0,-.02]];
    add(new THREE.LatheGeometry(P.map(p=>new THREE.Vector2(...p)),40),m,0,0,0,g);add(new THREE.CylinderGeometry(0.09,0.1,0.07,32),M(0x14161a,0.3,0.4),0,-0.235,0,g);
    for(const s of[-1,1]){const h=add(new THREE.TorusGeometry(0.07,0.012,10,24,Math.PI*1.1),m,s*0.105,0.08,0,g);h.rotation.z=s>0?-Math.PI/2-0.15:Math.PI/2-0.02}
    g.scale.setScalar(scale);g.traverse(o=>{if(o.isMesh)o.castShadow=true});return g}

  // flakes tumble in the shader: no per-frame uploads
  function confetti(){const N=1100,NB=620,g=keep(new THREE.InstancedBufferGeometry()),q=new THREE.PlaneGeometry(0.045,0.075);own.push(q);g.index=q.index;g.setAttribute('position',q.attributes.position);
    const a=new Float32Array(N*4),c=new Float32Array(N*3),v=new Float32Array(N*3),CF=(K.confetti||['#ffcf4a','#ffffff','#e10600','#ffb52e','#d9dde4']).map(x=>new THREE.Color(x));
    for(let i=0;i<N;i++){const s=i%2?1:-1,b=i<NB;a.set([b?s*3.3:rnd(-4.5,4.5),rnd(0,7),b?-1.1:rnd(-1.4,3.6),rnd(0,100)],i*4);if(b)v.set([-s*rnd(1.5,8),rnd(5.5,12.5),rnd(-.6,4.2)],i*3);CF[i%5].toArray(c,i*3)}
    g.setAttribute('aP',new THREE.InstancedBufferAttribute(a,4));g.setAttribute('aC',new THREE.InstancedBufferAttribute(c,3));g.setAttribute('aV',new THREE.InstancedBufferAttribute(v,3));g.instanceCount=N;
    const u={uT,uS:{value:-1}},m=keep(new THREE.ShaderMaterial({uniforms:u,side:THREE.DoubleSide,vertexShader:`attribute vec4 aP;attribute vec3 aC,aV;varying vec3 vC;uniform float uT,uS;
      void main(){float s=aP.w,f=0.45+fract(s*0.37)*0.6;vec3 P;float on=1.0;
      if(aV.y>0.0){float e=max(0.0,uS-fract(s*0.13)*0.22),k=1.0-exp(-e*2.6);P=aP.xyz+aV*k/2.6-vec3(0.0,f*max(0.0,e-0.45),0.0);on=step(0.001,e)*step(-0.4,P.y);}
      else{float d=(uS-0.5)*f*1.25-aP.y;on=step(0.0,d);P=vec3(aP.x,6.6-mod(d,7.0),aP.z);}
      float a=uT*(2.0+fract(s*0.71)*4.0)+s,b=uT*1.7+s*2.0;vec3 p=position*on;
      p=vec3(p.x,p.y*cos(a),p.y*sin(a));p=vec3(p.x*cos(b)+p.z*sin(b),p.y,-p.x*sin(b)+p.z*cos(b));
      vC=aC*(0.35+0.9*abs(cos(a+0.6)));vec4 e=modelViewMatrix*vec4(P.x+sin(uT*0.9+s)*0.3*min(1.0,max(uS,0.0)),P.y,P.z,1.0);e.xyz+=(modelViewMatrix*vec4(p,0.0)).xyz*smoothstep(1.3,2.2,-e.z);gl_Position=projectionMatrix*e;}`,
      fragmentShader:'varying vec3 vC;void main(){gl_FragColor=vec4(vC,1.0);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}'}));
    const x=new THREE.Mesh(g,m);x.frustumCulled=false;scene.add(x);ticks.push(()=>u.uS.value=act?since()-TL.lift-.12:9)}

  function fans(N,to,light){const g=keep(fanGeometry()),I=new Float32Array(N*4),C=new Float32Array(N*3),S=new Float32Array(N*3),c=new THREE.Color();
    for(let i=0;i<N;i++){I.set([rnd(0,6.28),rnd(0.15,1),Math.random()<light.up?1:0,0],i*4);c.set(SH[Math.random()*SH.length|0]).multiplyScalar(rnd(0.75,1)).toArray(C,i*3);c.set(SKIN[Math.random()*SKIN.length|0]).toArray(S,i*3)}
    g.setAttribute('aI',new THREE.InstancedBufferAttribute(I,4));g.setAttribute('aC',new THREE.InstancedBufferAttribute(C,3));g.setAttribute('aS',new THREE.InstancedBufferAttribute(S,3));
    const m=keep(new THREE.ShaderMaterial({uniforms:{uT,uKey:{value:light.key},uAmb:{value:light.amb},uRim:{value:light.rim},uDir:{value:light.dir}},vertexShader:FAN_VS,fragmentShader:FAN_FS}));
    const x=keep(new THREE.InstancedMesh(g,m,N));x.frustumCulled=false;to.add(x);return x}

  function crowds(){
    bg=new THREE.Scene();fg=new THREE.Scene();const o=new THREE.Object3D();
    const L=q=>({key:V(...q.key),amb:V(...q.amb),rim:V(...q.rim),dir:V(...q.dir)});
    if(K.plate)plate();else{
    // dusk sky
    const sky=cv(16,512,(g,w,h)=>{const q=g.createLinearGradient(0,0,0,h);for(const[o,c]of K.sky||[[0,'#070b1c'],[.45,'#1b2350'],[.75,'#6a3a58'],[1,'#d9774a']])q.addColorStop(o,c);g.fillStyle=q;g.fillRect(0,0,w,h)});
    add(new THREE.PlaneGeometry(140,44),B({map:sky}),0,14,-42,bg);
    // tiered stand behind the wall: rows of fans, rails, roof with floodlights
    if(K.back)K.back(ctx,bg);const R=K.rows||19,PER=60,Y0=-0.75,conc=B({color:K.conc??0x14161d});for(let r=0;r<R;r++)add(new THREE.BoxGeometry(46,0.5,1),conc,0,Y0-0.02+r*0.52,-6-r*0.95,bg);
    add(new THREE.PlaneGeometry(60,8),conc,0,-4.9,-5.5,bg);   // base of the stand, with trackside boards along it
    for(let i=0;i<10;i++)add(new THREE.PlaneGeometry(4.3,0.85),B({map:ad((K.brands||['kiravault_dark','mindstrike','lamara','shanix'])[i%4],5),color:K.day?0xffffff:0x8a8a8a}),(i-4.5)*4.5,-1.15,-5.4,bg);
    const stand=fans(R*PER,bg,{up:K.up||0.45,...L(K.crowd||{key:[0.62,0.55,0.52],amb:[0.14,0.16,0.27],rim:[0.5,0.6,1],dir:[0.2,0.6,1]})});
    for(let r=0,i=0;r<R;r++)for(let c=0;c<PER;c++,i++){o.position.set((c-PER/2)*0.62+rnd(-0.14,0.14)+(r%2)*0.3,Y0+r*0.52+rnd(-0.07,0.07),-6-r*0.95);o.rotation.y=rnd(-0.3,0.3);o.scale.setScalar(rnd(0.92,1.08));o.updateMatrix();stand.setMatrixAt(i,o.matrix)}
    if(!K.back)add(new THREE.BoxGeometry(50,0.5,8),B({color:0x0b0d14}),0,13.6,-21,bg);
    if(!K.back)for(let i=0;i<13;i++)add(new THREE.CircleGeometry(0.2,16),B({color:new THREE.Color(20,19,17)}),(i-6)*2.9,13.1,-17.2,bg);
    // flags waved in the stand
    const FD=K.day?1:0.55,FC=K.flags||['#009246','#ce2b37','#ffffff','#e10600','#ffcf2e','#1c49a8','#ff7a14'];
    for(let i=0;i<34;i++){const a=rnd(-16,16),r=rnd(0,R-1),pv=new THREE.Group();pv.position.set(a,Y0+1.2+r*0.52,-5.6-r*0.95);bg.add(pv);const k=i%3===0;
      if(k)(K.tri||['#009246','#f4f4f4','#ce2b37']).forEach((c,j)=>add(new THREE.PlaneGeometry(0.42,0.85),B({color:new THREE.Color(c).multiplyScalar(FD),side:THREE.DoubleSide}),0.21+j*0.42,1.1,0,pv));
      else add(new THREE.PlaneGeometry(1.2,0.8),B({color:new THREE.Color(FC[i%FC.length]).multiplyScalar(FD),side:THREE.DoubleSide}),0.6,1.1,0,pv);
      const ph=rnd(0,6),sp=rnd(1.6,3);ticks.push(()=>{pv.rotation.z=Math.sin(t*sp+ph)*0.5;pv.rotation.y=Math.sin(t*sp*1.3+ph)*0.6})}
    // camera flashes
    const N=K.flash||130,fp=new Float32Array(N*3),fs=new Float32Array(N);for(let i=0;i<N;i++){const r=rnd(0,R);fp.set([rnd(-19,19),Y0+1.6+r*0.52,-5.4-r*0.95],i*3);fs[i]=Math.random()}
    const g=keep(new THREE.BufferGeometry());g.setAttribute('position',new THREE.BufferAttribute(fp,3));g.setAttribute('s',new THREE.BufferAttribute(fs,1));
    const pts=new THREE.Points(g,keep(new THREE.ShaderMaterial({uniforms:{uT},transparent:true,blending:THREE.AdditiveBlending,depthWrite:false,
      vertexShader:'attribute float s;varying float k;uniform float uT;void main(){float c=fract(uT*(0.1+s*0.22)+s*17.0);k=smoothstep(0.03,0.0,c);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);gl_PointSize=k>0.01?7.0:0.0;}',
      fragmentShader:'varying float k;void main(){if(length(gl_PointCoord-0.5)>0.5)discard;gl_FragColor=vec4(vec3(20.0,21.0,24.0)*k,k);}'})));pts.frustumCulled=false;bg.add(pts)}
    // fans between the camera and the stage, seen from behind: heads stay just below the steps whatever the framing
    const F=46,near=fans(F,fg,{up:0.42,...L(K.front||{key:[0.16,0.12,0.12],amb:[0.03,0.035,0.055],rim:[0.45,0.26,0.2],dir:[0,0.7,-1]})}),
      seat=Array.from({length:F},(_,i)=>({x:((i%23)/22-0.5)*10+rnd(-0.15,0.15),z:i<23?4.1:5.1,j:rnd(-0.12,0.06),r:rnd(-0.35,0.35)}));
    layoutFans=(cy,D,low)=>{seat.forEach((s,i)=>{const y=cy-(cy-low)*(D-s.z)/D-(K.plate?.17:0);o.position.set(s.x*(D-s.z)/D*1.35,y-1.8+s.j,s.z);o.rotation.y=Math.PI+s.r;o.scale.setScalar(1);o.updateMatrix();near.setMatrixAt(i,o.matrix)});near.instanceMatrix.needsUpdate=true;
      phones.forEach((p,i)=>{const s=seat[p.i],k=(D-s.z)/D;p.m.position.set(s.x*k*1.35,cy-(cy-low)*k+.13+p.y,s.z+.05)})};
    // a few of them film it
    if(K.plate){const scr=cv(128,256,(g,w,h)=>{g.fillStyle='#1a2030';g.fillRect(0,0,w,h);g.fillStyle='#e8ecf2';g.fillRect(8,92,w-16,62);g.fillStyle=K.title[1];g.fillRect(8,84,w-16,12);[[64,100,40],[36,112,34],[92,116,30]].forEach(([x,y,l],i)=>{g.fillStyle=['#c3101d','#c3101d','#15181d'][i];g.fillRect(x-5,y,10,l);g.fillStyle='#d9a887';g.beginPath();g.arc(x,y-4,5,0,7);g.fill()});g.fillStyle='#fff';g.beginPath();g.arc(64,226,12,0,7);g.fill()}),body=new THREE.BoxGeometry(.088,.176,.01),face=new THREE.PlaneGeometry(.08,.166),bm=B({color:0x050608}),fm=B({map:scr,color:new THREE.Color(1.25,1.25,1.3)}),hm=B({color:0x2a1a14}),fgr=new THREE.CapsuleGeometry(.013,.07,2,6);
      phones=[2,8,15,20,27,39].map((i,k)=>{const m=new THREE.Group();add(body,bm,0,0,0,m);add(face,fm,0,0,.0062,m);for(const s of[-1,1])for(let j=0;j<3;j++){const f=add(fgr,hm,s*.05,-.055+j*.03,.006,m);f.rotation.z=Math.PI/2-s*.25}const a=add(new THREE.CapsuleGeometry(.036,.34,3,8),hm,.035,-.29,-.02,m);a.rotation.z=.12;fg.add(m);const p={i,m,y:.02+(k%3)*.05};ticks.push(()=>{m.rotation.z=Math.sin(t*1.1+k)*.05;m.rotation.y=Math.sin(t*.7+k*2)*.08});return p})}}

  // the circuit itself behind the stage: a picture taken there (assets/ui/podium), with flags and camera flashes in its stand
  function plate(){const P=K.plate,tx=keep(new THREE.TextureLoader().load(`assets/ui/podium/${venue}.jpg`,()=>ready=true,undefined,()=>ready=true));tx.colorSpace=THREE.SRGBColorSpace;tx.wrapS=THREE.MirroredRepeatWrapping;const pg=new THREE.PlaneGeometry(64*3.4,36*2.6),pu=pg.attributes.uv;for(let i=0;i<pu.count;i++)pu.setXY(i,(pu.getX(i)-.5)*3.4+.5,(pu.getY(i)-.5)*2.6+.5);add(pg,B({map:tx,color:new THREE.Color().setScalar(P.k)}),0,P.y,-30,bg);const sk=SKY[venue]||'#5a6478';add(new THREE.PlaneGeometry(240,60),keep(new THREE.MeshBasicMaterial({transparent:true,depthWrite:false,color:new THREE.Color().setScalar(P.k),map:cv(4,512,(g,w,h)=>{const q=g.createLinearGradient(0,h,0,0);q.addColorStop(0,sk+'00');q.addColorStop(.055,sk);g.fillStyle=q;g.fillRect(0,0,w,h)})})),0,P.y+12+30,-29.6,bg);if(K.back)K.back(ctx,bg);
    const side=()=>(Math.random()<.5?-1:1)*rnd(6,24),[y0,y1]=P.at||[0,1];
    for(let i=0;i<P.n;i++){const pv=new THREE.Group();pv.position.set(side(),rnd(y0,y1),-29);pv.scale.setScalar(rnd(.8,1.15));bg.add(pv);
      if(i%3===0)K.tri.forEach((c,j)=>add(new THREE.PlaneGeometry(.42,.85,1,1),B({color:new THREE.Color(c),side:THREE.DoubleSide}),.21+j*.42,1.1,0,pv));else add(new THREE.PlaneGeometry(1.2,.8),B({color:new THREE.Color(P.flags[i%P.flags.length]),side:THREE.DoubleSide}),.6,1.1,0,pv);
      const ph=rnd(0,6),sp=rnd(1.6,3);ticks.push(()=>{pv.rotation.z=Math.sin(t*sp+ph)*.5;pv.rotation.y=Math.sin(t*sp*1.3+ph)*.6})}
    if(P.flash){const m=B({color:new THREE.Color(16,17,19)}),g=new THREE.CircleGeometry(.07,8);for(let i=0;i<P.flash;i++){const o=add(g,m,side(),rnd(y0,y1+1),-28.8,bg),s=rnd(3,11),q=rnd(0,9);ticks.push(()=>{o.visible=(t+q)%s<.07})}}}

  // ---------- the bottles: the last act, all three spray ----------
  function spray(){const gl=M(0x0c2a16,.12,.1,{envMap:studio}),fo=M(0xe2b550,.3,1,{envMap:studio}),lb=M(0xffffff,.6,0,{map:cv(256,128,(g,w,h)=>{g.fillStyle='#f6f1e2';g.fillRect(0,0,w,h);g.fillStyle='#b98a2e';g.fillRect(0,8,w,5);g.fillRect(0,h-13,w,5);g.fillStyle='#14161b';g.textAlign='center';g.textBaseline='middle';g.font=`700 40px ${FONT}`;for(const x of[64,192])g.fillText('PODIUM',x,h/2,116)})});
    const lt=(g,m,P)=>add(new THREE.LatheGeometry(P.map(p=>new THREE.Vector2(...p)),28),m,0,0,0,g).castShadow=true,N=5200;
    foam=[0,1,2].map(i=>{const g=new THREE.Group();lt(g,gl,[[0,0],[.05,0],[.056,.012],[.056,.2],[.048,.24],[.026,.285],[.02,.32]]);lt(g,fo,[[.027,.28],[.021,.315],[.02,.385],[.023,.388],[.023,.4],[0,.4]]);lt(g,lb,[[.0568,.06],[.0568,.17]]);g.visible=false;scene.add(g);
      const q=keep(new THREE.BufferGeometry()),a=new Float32Array(N*4);for(let k=0;k<N*4;k++)a[k]=Math.random();q.setAttribute('position',new THREE.BufferAttribute(new Float32Array(N*3),3));q.setAttribute('a',new THREE.BufferAttribute(a,4));
      const u={uT,uO:{value:V()},uD:{value:V()},uK:{value:0},uH:{value:600}},m=keep(new THREE.ShaderMaterial({uniforms:u,transparent:true,depthWrite:false,vertexShader:`attribute vec4 a;uniform float uT,uK,uH;uniform vec3 uO,uD;varying float o;
        void main(){float L=0.55+a.x*0.5,q=uT/L+a.y*7.0,s=fract(q)*L,b=floor(q)*L;float pu=0.72+0.28*sin((uT-s)*13.0);vec3 j=(vec3(a.z,a.w,fract(a.z*7.0+a.w*3.0))-0.5);
        vec3 v=uD*(5.2*pu*(0.72+0.4*a.w))+j*(0.35+a.x*0.8);v.x+=sin((uT-s)*9.0)*0.35;v.y+=cos((uT-s)*11.0)*0.3;vec3 p=uO+v*s+vec3(0.0,-4.4*s*s,0.0);
        o=uK*(1.0-s/L)*(0.35+0.65*a.z);vec4 e=modelViewMatrix*vec4(p,1.0);gl_Position=projectionMatrix*e;gl_PointSize=uK<0.02?0.0:uH*(0.007+0.018*a.w*a.w+0.05*s)/-e.z;}`,
        fragmentShader:'varying float o;void main(){float r=length(gl_PointCoord-0.5)*2.0;if(r>1.0)discard;gl_FragColor=vec4(mix(vec3(0.74,0.82,0.92),vec3(1.0),1.0-r),o*(1.0-r*r)*0.8);\n#include <colorspace_fragment>\n}'})),x=new THREE.Points(q,m);x.frustumCulled=false;x.renderOrder=5;scene.add(x);return{g,u}})}

  // ---------- drivers ----------
  entries.slice(0,3).forEach((c,i)=>loads.push((pre?pre.figs[i]:loadDriver(own,{helmet:out?'hand':'none',code:c.code})).catch(e=>{console.warn('podium driver, falling back',e);return loadFigure('assets/drivers/podium.glb',own)}).then(f=>{if(dead)return;f.setColours(c);f.setExpression&&f.setExpression(out?DOWN:SMILE[i]);
    if(out)f.root.rotation.y=0.18;else{f.root.position.set(STEP[i].x,STEP[i].h+0.005,0.05);f.root.rotation.y=[0,0.16,-0.16][i];
      const arm=armRig(f.root);if(arm){let cup;if(K.trophy){const q=K.trophy(ctx,i),sc=[1.08,.8,.7][i];cup=polish(q.g);cup.scale.setScalar(sc);f.own=q;f.sc=sc}else cup=trophy(i,i?0.82:1.05);f.root.add(cup);f.arm=arm;f.cup=cup}}
    f.root.traverse(o=>{if(o.isMesh){o.castShadow=true;o.frustumCulled=false}});scene.add(f.root);figs[i]=f}).catch(e=>console.warn('podium driver',e))));
  // ---------- the engineers below the podium: the winner's in the middle, the others' at their sides, seen from behind ----------
  let team3=null;const GY=-1.12;
  function engineers(){const ids=entries.slice(0,3).map(e=>e.team);if(!ids.every(id=>KIT[id]))return;const un=[...new Set(ids)];
    loads.push((pre?pre.crew:crewOf(entries)).then(sys=>{if(dead)return;sys.ox=sys.oy=sys.oz=0;scene.add(sys.root);sys.root.visible=false;for(const k in sys.L){own.push(sys.L[k].geometry,sys.L[k].material);sys.L[k].castShadow=false}
      for(const k of['suitA','helmA','helmM','skinT'])own.push(sys.U[k].value);own.push(sys.bt);
      sys.U.dim.value.set(.17,.25,.1);sys.U.fanC.value.forEach((q,i)=>q.set((K.shirts||SHIRT)[i%10]));
      // the front ones by hand: [x, z, whose, what he does, size]; then rows up to the stage. Fans fill the left (whose = -1), the teams the middle and the right, mixed where they meet
      const W=[[-.76,5.75,-1,'fist',1.02],[.74,5.7,0,'film',1],[-1.5,5.5,0,'both',1],[1.5,5.85,2,'fist',1],[-2.2,5.65,-1,'film',.98],[2.25,5.5,1,'clap',1.01]],AC=['fist','both','clap','film','clap'],FA=['scarf','flag','both','film','fist','clap','flag'];let sd=5;const R=()=>(sd=sd*16807%2147483647)/2147483647;
      for(let r=0;r<5;r++)for(let c=0;c<17;c++){const z=5.02-r*.52+(R()-.5)*.16,x=(c-8+(r%2)*.5)*.56+(R()-.5)*.16;if(r===0&&Math.abs(x)<.3||R()<.05)continue;const fan=x<-.75-R()*.75||x>1.6&&R()<.12,mid=Math.abs(x)<1.25,u=R();
        W.push([x,z,fan?-1:x>1.1&&u<.62?(u<.31?1:2):0,mid?(R()<.5?'clap':r>2&&R()<.4?'film':'fist2'):fan?(x>-1.9?FA[2+(R()*4|0)]:FA[R()*7|0]):AC[R()*5|0],.92+R()*.1])}
      const P=W.map(([x,z,w,act,scale],i)=>{const m=new Person(sys,{team:w<0?0:un.indexOf(ids[w]),tone:(i*.37)%1,eng:w<0?2:.3,x,y:GY,z,h:-Math.PI/2+x*.1,scale,k:14});m.act=act;m.tx=x;m.tz=z;m.th=m.h;m.look=.08;m.big=i<6?1:0;return m});
      // scarves and flags of the fans, in the colours of the race
      const TC=K.tri||['#c4161c','#f4f4f4','#c4161c'],cloth=(w,h,V2)=>B({side:THREE.DoubleSide,color:new THREE.Color().setScalar(.13),map:cv(w,h,(x,a,b)=>K.flag?V2?K.flag(x,0,0,a,b):[0,1,2,3,4].forEach(i=>K.flag(x,0,i*b/5,a,b/5)):TC.forEach((c,i)=>{x.fillStyle=c;V2?x.fillRect(i*a/3,0,a/3+1,b):x.fillRect(0,i*b/3,a,b/3+1)}))}),sm=cloth(16,96,false),fm=cloth(96,64,true),pm=M(0x3a3a3c,.5,.2);
      const props=P.filter(m=>m.act==='scarf'||m.act==='flag').map(m=>{const g=new THREE.Group(),s=m.act==='scarf';let o,b;if(s)o=add(new THREE.PlaneGeometry(1,.17,12,1),sm,0,0,0,g);else{add(new THREE.CylinderGeometry(.008,.01,.95,6),pm,0,.4,0,g);o=add(new THREE.PlaneGeometry(.5,.34,10,1).translate(.25,.68,0),fm,0,0,0,g)}b=o.geometry.attributes.position.array.slice();sys.root.add(g);return{m,g,o,b,s}});
      // a phone that really films the podium
      const pr=keep(new THREE.WebGLRenderTarget(384,216,{type:THREE.HalfFloatType,generateMipmaps:true,minFilter:THREE.LinearMipmapLinearFilter})),pc=new THREE.PerspectiveCamera(30,16/9,.1,150),phs=P.filter(m=>m.act==='film').map(m=>{const g=new THREE.Group();add(new THREE.BoxGeometry(.165,.08,.009),M(0x0a0b0d,.35,.6),0,0,0,g);add(new THREE.PlaneGeometry(.154,.0866*.82),B({map:pr.texture}),0,0,.0052,g);sys.root.add(g);return{m,g}});
      let last=0,n=0;team3={root:sys.root,tex:[...['suitA','helmA','helmM','skinT'].map(k=>sys.U[k].value),sys.bt],film(){if(n++%3)return;pc.position.set(.6,.5,5.3);pc.lookAt(0,2.35,0);renderer.setRenderTarget(pr);renderer.setClearColor(0,1);renderer.clear();sys.root.visible=false;renderer.render(bg,pc);renderer.clearDepth();renderer.render(scene,pc);sys.root.visible=true},
        step(){const now=t*1000,dt=Math.min(.1,Math.max(0,t-last)),s=since();last=t;const joy=Math.max(mid(TL.lift-.1,6.4,.3),mid(TL.group+.4,TL.group+5,.4));
          P.forEach((m,i)=>{const q=Math.sin(t*(6.2+i*.23)+i*1.7),p=Math.abs(q),J=joy;let o={hp:-.3,ln:-.03},f2=Math.sin(t*2.6+i);
            if(m.act==='fist')o={...o,bx:.18+.05*p,by:1.2+J*(.62+.2*p),bz:.3,ax:.16,ay:1.02,az:-.22,ln:-.03+.05*q*J,tw:.12*J};
            else if(m.act==='both')o={...o,ax:.12,ay:1.15+J*(.66+.16*p),az:-.3,bx:.12,by:1.15+J*(.66+.16*p),bz:.3,hy:.95-.05*p*J};
            else if(m.act==='clap')o={...o,ax:.34,ay:1.36,az:-.03-.1*p,bx:.34,by:1.36,bz:.03+.1*p};
            else if(m.act==='film')o={...o,ax:.4,ay:1.62,az:-.075,bx:.4,by:1.62,bz:.075,hp:-.12};
            else if(m.act==='fist2')o={...o,bx:.24,by:1.22+J*(.26+.12*p),bz:.27,ax:.16,ay:1.0,az:-.2};
            else if(m.act==='scarf')o={...o,ax:.16,ay:1.2+J*.68,az:-.46-.04*f2,bx:.16,by:1.2+J*.68,bz:.46-.04*f2,ro:.07*f2};
            else if(m.act==='flag')o={...o,bx:.3,by:1.3+J*.4,bz:.26+.07*f2,ax:.1,ay:1.0,az:-.2};
            else o={...stance('fold'),hp:-.25};
            m.y=GY+(/both|fist|scarf|flag/.test(m.act)?Math.max(0,q)*.07*J:0);m.set(stance('stand',o));stepPerson(m,dt,now);solve(sys,m,now)});
          drawCrew(sys,camera.position,3.6);
          for(const{m,g,o,b,s}of props){const a=m.hand[0],h=m.hand[1],A=o.geometry.attributes.position,ph=m.seed;if(s){const L=Math.hypot(h[0]-a[0],h[1]-a[1],h[2]-a[2])*1.12;g.position.set((a[0]+h[0])/2,(a[1]+h[1])/2+.02,(a[2]+h[2])/2);g.rotation.set(0,-Math.atan2(h[2]-a[2],h[0]-a[0]),Math.asin(Math.max(-1,Math.min(1,(h[1]-a[1])/L))),'YXZ');g.scale.set(L,1,1);for(let k=0;k<A.count;k++){const x=b[k*3];A.array[k*3+1]=b[k*3+1]-.09*(1-4*x*x)+.012*Math.sin(x*14+t*5+ph);A.array[k*3+2]=.02*Math.sin(x*11+t*4+ph)}}
            else{g.position.set(h[0],h[1],h[2]);g.rotation.z=Math.sin(t*2.6+ph)*.32;g.rotation.y=Math.sin(t*1.9+ph)*.4;for(let k=0;k<A.count;k++){const x=b[k*3];A.array[k*3+2]=.09*x*Math.sin(x*9-t*9+ph)*1.6;A.array[k*3+1]=b[k*3+1]-.1*x*x}}A.needsUpdate=true}
          for(const{m,g}of phs){const a=m.hand[0],b=m.hand[1];g.position.set((a[0]+b[0])/2,(a[1]+b[1])/2+.07,(a[2]+b[2])/2-.02);g.rotation.set(-.12,-(m.h+Math.PI/2),0,'YXZ')}}}}).catch(e=>console.warn('podium engineers',e)))}
  if(act)engineers();
  // before the podium shows: everything of it is loaded, compiled and sent to the graphics card a piece at a time, so it does not freeze
  // every shader a scene needs, for the screen or for a picture: started together and waited for without holding up the page
  const next=()=>new Promise(r=>requestAnimationFrame(r)),shaders=async(...L)=>{const ms=new Set;for(const[s,to]of L){renderer.setRenderTarget(to);renderer.compile(s,camera);s.traverse(o=>o.material&&[].concat(o.material).forEach(m=>ms.add(m)))}renderer.setRenderTarget(null);
    const t0=performance.now(),busy=m=>{const p=renderer.properties.get(m).programs;return p&&[...p.values()].some(q=>!q.isReady())};while(!dead&&performance.now()-t0<12000&&[...ms].some(busy))await next()};
  if(!out&&K.trophy){warm=false;const limit=new Promise(r=>setTimeout(r,15000));
    Promise.race([limit,Promise.allSettled(loads).then(async()=>{if(dead)return;await shaders([scene,null],...(team3?[[scene,R1],[bg,R1]]:[]));if(dead)return;const T=new Set;scene.traverse(o=>{if(o.isMesh)for(const m of[].concat(o.material))for(const k in m)if(m[k]&&m[k].isTexture&&m[k].image)T.add(m[k])});let f0=performance.now();const pace=async()=>{if(performance.now()-f0>9){await new Promise(r=>setTimeout(r));f0=performance.now()}};// a photo is unpacked beside the page, not in it
      const send=async x=>{const im=x.image;let b=null;if(im instanceof HTMLImageElement&&im.width*im.height>2e5)try{b=await createImageBitmap(im,{premultiplyAlpha:'none',colorSpaceConversion:'none',imageOrientation:x.flipY?'flipY':'none'})}catch(e){}if(dead)return;if(b)x.image=b;renderer.initTexture(x);if(b){x.image=im;b.close()}};
      for(const x of T){if(dead)return;await send(x);await pace()}
      const rs=figs.filter(Boolean).map(f=>f.root),one=()=>{renderer.shadowMap.needsUpdate=true;renderer.setRenderTarget(null);renderer.setScissorTest(true);renderer.setScissor(0,0,1,1);renderer.render(scene,camera);renderer.setScissorTest(false)};   // first draw of each part, in one corner pixel
      rs.forEach(r=>r.visible=false);one();await next();for(const r of rs){if(dead)return;r.visible=true;one();await next()}
      if(team3){const c=team3.root;team3.step();for(const x of team3.tex){if(dead)return;if(x&&x.isTexture)renderer.initTexture(x);await pace()}c.visible=true;const vs=c.children.map(m=>m.visible);c.children.forEach(m=>m.visible=false);for(let i=0;i<c.children.length;i++){c.children[i].visible=vs[i];if(i<4||i%6===5||i===c.children.length-1){one();await next();if(dead)return}}team3.film();c.visible=false}})]).catch(e=>console.warn('podium warm-up',e)).finally(()=>warm=true)}
  // ---------- the show: bodies ----------
  // whole body: hips drop on bent knees with the feet planted, back and head turn, both arms reach (all in the driver's own space, z = forward)
  function bodyRig(root){const g=n=>root.getObjectByName(n),B={};for(const n of['pelvis','spine_01','spine_02','spine_03','neck_01','head','thigh_l','calf_l','foot_l','thigh_r','calf_r','foot_r','clavicle_l','clavicle_r','upperarm_l','lowerarm_l','hand_l','upperarm_r','lowerarm_r','hand_r'])if(!(B[n]=g(n)))return null;
    const F=[];for(const s of['l','r'])for(const f of['index','middle','ring','pinky','thumb'])for(const k of[1,2,3]){const b=g(`${f}_0${k}_${s}`);if(b)F.push({b,s,th:f==='thumb',k})}
    const all=[...Object.values(B),...F.map(f=>f.b)],rest=all.map(b=>b.quaternion.clone()),P0=B.pelvis.position.clone(),q0=new THREE.Quaternion(),q1=new THREE.Quaternion(),q2=new THREE.Quaternion(),e=new THREE.Euler(),a=V(),b=V(),c=V();
    root.updateMatrixWorld(true);const ri=root.getWorldQuaternion(new THREE.Quaternion()).invert(),foot={},fq={};for(const s of['l','r']){foot[s]=root.worldToLocal(B['foot_'+s].getWorldPosition(V()));fq[s]=ri.clone().multiply(B['foot_'+s].getWorldQuaternion(new THREE.Quaternion()))}
    // turn a bone by an angle given in the driver's space
    const turn=(n,x,y,z)=>{const o=B[n];root.getWorldQuaternion(q0);q1.setFromEuler(e.set(x,y,z,'YXZ'));q1.premultiply(q0).multiply(q0.invert());o.parent.getWorldQuaternion(q2);o.quaternion.premultiply(q2.clone().invert().multiply(q1).multiply(q2));o.updateMatrixWorld(true)};
    const aim=(o,ch,to)=>{o.getWorldPosition(a);ch.getWorldPosition(b);b.sub(a).normalize();c.copy(to).sub(a).normalize();q1.setFromUnitVectors(b,c);o.getWorldQuaternion(q2);q1.multiply(q2);o.parent.getWorldQuaternion(q2).invert();o.quaternion.copy(q2.multiply(q1));o.updateMatrixWorld(true)};
    const leg=(s,dy,dz)=>{const u=B['thigh_'+s],l=B['calf_'+s],f=B['foot_'+s],S=u.getWorldPosition(V()),E=l.getWorldPosition(V()),H=f.getWorldPosition(V()),A=S.distanceTo(E),C=E.distanceTo(H),T=root.localToWorld(foot[s].clone().add(V(0,dy,dz))),d=T.sub(S),L=Math.min(d.length(),(A+C)*.9995);d.normalize();
      const x=(A*A-C*C+L*L)/(2*L),y=Math.sqrt(Math.max(0,A*A-x*x)),n=V(s==='l'?.22:-.22,0,1).transformDirection(root.matrixWorld);n.addScaledVector(d,-n.dot(d)).normalize();aim(u,l,S.clone().addScaledVector(d,x).addScaledVector(n,y));aim(l,f,S.clone().addScaledVector(d,L));
      root.getWorldQuaternion(q0).multiply(fq[s]);f.parent.getWorldQuaternion(q2).invert();f.quaternion.copy(q2.multiply(q0));f.updateMatrixWorld(true)};
    return p=>{all.forEach((o,i)=>o.quaternion.copy(rest[i]));B.pelvis.position.copy(P0);root.updateMatrixWorld(true);
      a.copy(root.worldToLocal(B.pelvis.getWorldPosition(V()))).add(b.set(p.sway||0,-(p.down||0),-(p.down||0)*.35+(p.fwd||0)));B.pelvis.position.copy(B.pelvis.parent.worldToLocal(root.localToWorld(a.clone())));B.pelvis.updateMatrixWorld(true);
      leg('l',p.fl||0,p.zl||0);leg('r',p.fr||0,p.zr||0);const L=(p.lean||0)/3,Y=(p.twist||0)/3,R=(p.roll||0)/3;for(const n of['spine_01','spine_02','spine_03'])turn(n,L,Y,R);
      for(const s of['l','r']){const u=p.up&&p.up[s]||0;if(u)turn('clavicle_'+s,0,0,(s==='l'?1:-1)*u*.42)}
      const h=p.head||[0,0,0];turn('neck_01',h[0]*.4,h[1]*.4,(h[2]||0)*.4);turn('head',h[0]*.6,h[1]*.6,(h[2]||0)*.6)}}
  // hands: the palm lies on what it holds, the fingers close round it. h = {k: how much, c: where it touches, n: into the palm's side of it, d: the way the thumb points, r: how thick it is} or
  // {k, n, f: the way the fingers point, r}; fist and open hands the same way with a curl. All in the driver's own space; p = where the wrist would go without it
  function handRig(root,arm){const g=n=>root.getObjectByName(n),H={},q0=new THREE.Quaternion(),q1=new THREE.Quaternion(),m4=new THREE.Matrix4();root.updateMatrixWorld(true);
    for(const s of['l','r']){const h=g('hand_'+s),el=g('lowerarm_'+s),at=n=>h.worldToLocal(g(n+'_'+s).getWorldPosition(V()));if(!h||!g('pinky_01_'+s)||!g('middle_03_'+s))return null;
      const m1=at('middle_01'),f=m1.clone().normalize(),n=at('middle_03').sub(m1);n.addScaledVector(f,-n.dot(f)).normalize();const x=f.clone().cross(n),B=new THREE.Quaternion().setFromRotationMatrix(m4.makeBasis(x,f,n)),J=[];
      for(const k of['index','middle','ring','pinky','thumb'])for(const j of[1,2,3]){const b=g(`${k}_0${j}_${s}`);if(!b)continue;let ax=x;if(k==='thumb'){const a=b.getWorldPosition(V()),c=j<3?g(`thumb_0${j+1}_${s}`).getWorldPosition(V()):a.clone().add(a.clone().sub(b.parent.getWorldPosition(V())));ax=h.worldToLocal(c).sub(h.worldToLocal(a)).normalize().cross(n.clone().multiplyScalar(.8).addScaledVector(x,s==='l'?.6:-.6)).normalize()}
        J.push({b,j,th:k==='thumb',rest:b.quaternion.clone(),ax:ax.clone().applyQuaternion(h.getWorldQuaternion(q0).clone()).applyQuaternion(b.parent.getWorldQuaternion(q1).invert())})}
      H[s]={h,el,B:B.invert(),J}}
    return(s,p,pole,o)=>{const{h,el,B,J}=H[s];arm(s,p,pole);let k=o?o.k:0,cu=.08,ct=.05;
      if(k>.001){const n=o.n.clone().normalize(),fa=root.worldToLocal(h.getWorldPosition(V())).sub(root.worldToLocal(el.getWorldPosition(V()))).normalize();let f;
        if(o.f)f=o.f.clone();else{const d=o.d.clone();f=s==='l'?d.clone().cross(n):n.clone().cross(d);f.addScaledVector(fa,o.fa??.9)}
        f.addScaledVector(n,-f.dot(n)).normalize();
        if(o.c)arm(s,p.clone().lerp(o.c.clone().addScaledVector(n,-.03).addScaledVector(f,-.095),k),pole);
        const nat=h.getWorldQuaternion(new THREE.Quaternion()),R=root.getWorldQuaternion(q0),wa=n.applyQuaternion(R),fw=f.applyQuaternion(R),to=new THREE.Quaternion().setFromRotationMatrix(m4.makeBasis(fw.clone().cross(wa),fw,wa)).multiply(B);
        nat.slerp(to,k);h.parent.getWorldQuaternion(q1).invert();h.quaternion.copy(q1.multiply(nat));h.updateMatrixWorld(true);
        cu+=((o.curl??Math.min(1.1,.034/(o.r+.012)))-cu)*k;ct+=((o.thumb??Math.min(.6,.018/(o.r+.012)))-ct)*k}
      for(const j of J)j.b.quaternion.copy(j.rest).premultiply(q0.setFromAxisAngle(j.ax,j.th?ct*(j.j===1?1:.8):cu*(j.j===1?.8:1)))}}
  const mixV=(a,b,k)=>a.clone().lerp(b,k),sm=x=>ease(x),FI=k=>({k,n:V(0,0,1),f:V(0,1,0),r:0,curl:1.35,thumb:.7}),spring=x=>x<=0?0:1-Math.exp(-7*x)*Math.cos(11*x);
  const FACE={calm:{mouthSmileLeft:.45,mouthSmileRight:.45,cheekSquintLeft:.2,cheekSquintRight:.2},smile:{mouthSmileLeft:.95,mouthSmileRight:.95,jawOpen:.2,cheekSquintLeft:.55,cheekSquintRight:.55,eyeSquintLeft:.3,eyeSquintRight:.3,browInnerUp:.2},
    shout:{mouthSmileLeft:.6,mouthSmileRight:.6,jawOpen:.72,cheekSquintLeft:.7,cheekSquintRight:.7,eyeSquintLeft:.5,eyeSquintRight:.5,browInnerUp:.35},duck:{mouthSmileLeft:.8,mouthSmileRight:.8,jawOpen:.12,cheekSquintLeft:.9,cheekSquintRight:.9,eyeSquintLeft:.9,eyeSquintRight:.9,eyeBlinkLeft:.85,eyeBlinkRight:.85}};
  const look=(f,L)=>{const o={};for(const[k,w]of L)if(w>.001)for(const n in FACE[k])o[n]=(o[n]||0)+FACE[k][n]*w;const b=(t*.31+f.ph)%1;if(b<.035){o.eyeBlinkLeft=o.eyeBlinkRight=1}f.setExpression&&f.setExpression(o)};
  // the bottle: o = its foot, d = where it points (world directions for the jet)
  function bottle(i,r,o,d,on){const fm=foam[i];r.updateMatrixWorld();fm.g.visible=true;fm.g.position.copy(r.localToWorld(o.clone()));const w=d.clone().transformDirection(r.matrixWorld);fm.g.quaternion.setFromUnitVectors(V(0,1,0),w);
    fm.u.uO.value.copy(fm.g.position).addScaledVector(w,0.4);fm.u.uD.value.copy(w);fm.u.uK.value=on;fm.u.uH.value=renderer.domElement.height*1.6*(34/camera.fov)}
  function pose(f,i){const r=f.root;
    if(out){r.rotation.y=0.18+Math.sin(t*0.35)*0.07;return}
    if(!f.arm)return;const s=since(),q=f.own;if(!f.body){f.body=bodyRig(r)||(()=>{});f.ph=i*.37;f.y0=r.rotation.y}
    const w=q?q.hw*f.sc+0.035:.17,ft=q?q.foot*f.sc:.16,S=[0,-1,1][i],br=Math.sin(t*1.9+i*2)*.5+.5,p={head:[0,0,0],up:{l:0,r:0},down:.012+br*.01,sway:Math.sin(t*.7+i*2)*.018},gr=s>=TL.group;
    let gA=0,gC=0,bA=0,bC=0,oA=null,oC=null,A,C,pa=V(.75,.9,-.15),pc=V(-.75,.9,-.15),cp,tilt=0,th=0,hop=0,face=[['calm',1]],bo=null,bd=V(0,1,0),jet=0,bs0=false,ri0=0;
    const up=(k,sway=0)=>{const lo=1-Math.max(0,Math.min(1,k)),sd=i===1?-1:1;tilt=-sd*.34*lo;sway+=sd*.13*lo;const y=.98+k*.86+(k>.9?Math.sin(t*3.1+i)*.022:0),z=.33-.17*k;A=V(w+sway,y,z);C=V(-w+sway,y,z);cp=V(sway,y-ft+.05,z+.03);pa=V(.8,.75+.7*k,.05+.25*k);pc=V(-.8,.75+.7*k,.05+.25*k);p.up.l=p.up.r=k;gA=gC=1};
    const hopAt=(x,T=.36,h=.13)=>{const k=(s-x)/T;return k>0&&k<1?4*h*k*(1-k):0};
    if(gr){   // all three on the top step for the photographers
      r.position.set(S*.47,STEP[0].h+.005,i?-.02:.1);th=-S*.12;const k=seg(TL.group+.5,TL.group+1.1),bob=Math.sin(t*2.6)*.02;
      if(i===0){up(.92+.08*k);p.lean=-.05;p.head=[-.12*k,Math.sin(t*.8)*.18,0];face=[['shout',mid(TL.group+.5,TL.group+2.4)],['smile',1-mid(TL.group+.5,TL.group+2.4)]];hop=hopAt(TL.group+.9,.34,.07)}
      else{const y=1.62+.2*k+bob;   // inner arm round the winner, outer arm lifts the trophy
        const In=V(-S*.4,1.34,-.17),Ou=V(S*.36,y,.16);if(S<0){A=In;C=Ou;pa=V(.5,1,-.6);pc=V(-.9,1.1,.1);p.up.r=.7}else{C=In;A=Ou;pc=V(-.5,1,-.6);pa=V(.9,1.1,.1);p.up.l=.7}
        cp=Ou.clone().add(V(0,-ft*.55+.02,.05));if(S<0)gC=2;else gA=2;p.lean=-.02;p.roll=S*.05;p.head=[-.05,Math.sin(t*.6+i)*.2,0];face=[['smile',1]]}
      bo=null}
    else{
      if(i===0){const wind=mid(1.35,TL.lift+.02,.3),L=s<TL.lift?0:Math.min(1.12,spring(s-TL.lift)),low=seg(6.4,7.2);
        if(s<TL.down){up(L*(1-low)-.12*wind,Math.sin(t*.9)*.05*L*(1-low));p.down+=.17*wind;p.lean=.18*wind-.1*L*(1-low);p.head=[.42*mid(-.5,1.5,.4)+.1*wind-.28*L*(1-low),Math.sin(t*.8)*.25*L,0];hop=hopAt(TL.lift+.06,.4,.17)+hopAt(TL.lift+.75,.32,.08);th=Math.sin(t*.6)*.18*L;
          const sh=mid(TL.lift-.05,4.2);face=[['shout',sh],['smile',(1-sh)*seg(1,1.8)],['calm',(1-sh)*(1-seg(1,1.8))]];
          if(low>0){const wv=V(-.42+Math.sin(t*5.2)*.09,1.86,.16);tilt=-.36*low;A=mixV(A,V(.24+w*.5,.92+ft,.3),low);cp=mixV(cp,V(.22,.92,.33),low);const c1=V(-.62,1.45,.3);C=low<.5?mixV(C,c1,ease(low*2)):mixV(c1,wv,ease(low*2-1));pc=mixV(pc,V(-.85,1.2,0),low);p.up.r=low*.6;p.up.l*=1-low;gC=1-sm(low*4);oC={k:sm(low*3-1),n:V(0,-.1,1),f:V(-.12+Math.sin(t*5.2)*.25,1,.1),r:.1,curl:.1,thumb:0}}}}
      else{const x=i===1?TL.p2:TL.p3,k=s<x?0:Math.min(1.1,spring(s-x-.35))*(1-seg(x+3.1,x+3.7)),wd=mid(x-.1,x+.45,.25),fist=mid(TL.lift+.15,4.9)*(1-seg(x-.6,x-.2));
        if(s<TL.down){up(k-.1*wd,Math.sin(t*.9+i)*.04*k);p.down+=.13*wd;p.lean=.12*wd-.08*k;hop=hopAt(x+.4,.36,.11);th=-S*.45*mid(TL.lift-.3,5.2,.5);p.head=[-.2*k-.12*fist+.2*mid(-1,1.6,.4),-S*.55*mid(TL.lift-.4,5.4,.5)+Math.sin(t*.8+i)*.15,0];
          if(k<=.001){const hold=V(S<0?.17:-.17,.95,.34);tilt=S*.3*(1-0);cp=mixV(cp,hold,1);A=V(hold.x+w,.95+ft-.03,.31);C=V(hold.x-w,.95+ft-.03,.31);
            const pump=Math.abs(Math.sin((s-TL.lift)*4.4)),F=V(-S*0+(S<0?-.4:.4),1.5+.38*pump,.2);if(S<0){C=mixV(C,F,fist);pc=mixV(pc,V(-.9,1.1,-.05),fist);p.up.r=fist*.55;gC=1-sm(fist*4);oC=FI(fist)}else{A=mixV(A,F,fist);pa=mixV(pa,V(.9,1.1,-.05),fist);p.up.l=fist*.55;gA=1-sm(fist*4);oA=FI(fist)}}
          const sh=mid(x+.2,x+1.9);face=[['shout',sh+.35*fist],['smile',Math.max(0,1-sh-.35*fist)]]}}
      // trophies down beside the step's edge, the bottles come up
      const side=S>0?1:-1;bs0=side>0;const bs=V(-side*.4,0,.3),cs=V(side*.42,.002,.3),d0=TL.down+i*.08,dn=seg(d0,d0+.65),ri=seg(d0+.72,TL.shake+i*.05);ri0=ri;
      if(s>=TL.down){const kn=dn*(1-ri);p.down+=.42*kn;p.lean=.95*kn;p.head=[.25*kn,0,0];
        up(0);const A0=A,C0=C,c0=cp,cupG=cs.clone().add(V(-side*.04,ft+.02,.02)),gB=bs.clone().add(V(0,.3,0));
        cp=mixV(c0,cs,Math.min(1,dn*1.02));tilt*=1-dn;const cupHand=mixV(side>0?A0:C0,cupG,dn),botHand=mixV(side>0?C0:A0,gB,dn);
        // shaking: both hands on it, thumb on the cork; then the jet, at each other
        const shk=mid(TL.shake,TL.pop,.2),pop=s>=TL.pop,ph=s-TL.pop,rt=seg(TL.pop+.5,TL.pop+1.1);
        let aimAt=null;if(pop){if(i===0){const sw=Math.sin((s-TL.pop-.6)*1.45);th=sw*.85*rt;aimAt=V(sw>0?STEP[2]?.x:STEP[1]?.x,(sw>0?STEP[2]?.h:STEP[1]?.h)+1.7,.05)}else{th=-S*.95*rt;aimAt=V(0,STEP[0].h+1.45,.05)}}
        const o1=V(Math.sin(t*2)*.01,1.0+.12*rt+Math.sin(t*24+i)*.075*shk,.35),d1=V(-side*.12,1,.12).normalize();let D=d1.clone();
        if(aimAt){const c=Math.cos(th),n=Math.sin(th),W0=aimAt.sub(V(r.position.x,r.position.y+1.3,r.position.z)),l=V(W0.x*c-W0.z*n,W0.y+.42,W0.x*n+W0.z*c).normalize();D=d1.clone().lerp(l,rt).normalize();D.add(V(Math.sin(t*3.1+i)*.09,Math.sin(t*2.3+i*2)*.07,0)).normalize()}
        bo=mixV(bs,o1,ri);bd=V(0,1,0).lerp(D,ri).normalize();const lo=bo.clone().addScaledVector(bd,.05),nk=bo.clone().addScaledVector(bd,.27);
        const cg=1-sm(ri*3),bg=sm(dn*3-2),lg=sm(ri*3-2);if(side>0){gA=cg;gC=1-sm(dn*3);bA=lg;bC=bg}else{gC=cg;gA=1-sm(dn*3);bC=lg;bA=bg}
        const h1=mixV(cupHand,lo,ri),h2=mixV(botHand,nk,ri);if(side>0){A=h1;C=h2}else{C=h1;A=h2}
        p.down+=.05*shk+.02*Math.abs(Math.sin(t*12))*shk;p.sway+=Math.sin(t*6+i)*.02*shk;
        if(pop){jet=Math.min(1,ph/.08)*(1-.55*mid(TL.face,TL.group,.5));hop=hopAt(TL.pop+.02,.4,.08);p.lean+=-.12*(1-rt)+.1*rt;p.down+=.05*rt;p.head=[-.25*(1-rt)+.05,Math.sin(t*2+i)*.12,0];face=[['shout',.75],['smile',.25]];
          // in the crossfire the winner ducks behind a raised arm, then fires back
          if(i===0){const du=mid(TL.hit+.15,TL.hit+1.35,.25)+.8*mid(TL.face-.3,TL.face+.75,.25);p.down+=.13*du;p.lean+=.3*du;p.head=[.3*du-.1*(1-du),.35*du*Math.sign(th||1)*-1+Math.sin(t*2)*.1,0];const g=V(-.06,1.6,.27);C=mixV(C,g,du);pc=mixV(pc,V(-.8,1.35,.4),du);bC*=1-sm(du*3);oC={k:sm(du*2),n:V(.1,-.1,1),f:V(.35,1,.05),r:.1,curl:.18,thumb:.1};face=[['duck',du],['shout',(1-du)*.8],['smile',(1-du)*.2]]}}
        else face=[['smile',1-.5*shk],['shout',.4*shk]]}
      else{bo=bs}}
    r.position.y=(gr?STEP[0].h:STEP[i].h)+.005+hop;if(!gr)r.position.x=STEP[i].x;
    const d=th+(gr?0:0)-(f.th??th);f.th=(f.th??th)+d*Math.min(1,.2);r.rotation.y=f.th;const mv=Math.min(1,Math.abs(d)*3);if(mv>.05){p.fl=Math.max(0,Math.sin(t*11+i))*.07*mv;p.fr=Math.max(0,-Math.sin(t*11+i))*.07*mv}if(hop>0){p.fl=-.015;p.fr=-.03;p.zl=.02;p.zr=-.05}
    f.body(p);
    // what each hand is on: the trophy at its foot, the bottle at its base (left or right) and its neck
    const cd=V(-Math.sin(tilt),Math.cos(tilt),0),hw=q?q.hw*f.sc:.13,on=(sd,k,z,fr)=>{const n=z?V(0,0,1):V(-sd*Math.cos(tilt),-sd*Math.sin(tilt),fr||0);return{k:Math.min(1,k),c:cp.clone().addScaledVector(cd,z?ft*.6:ft-.04).addScaledVector(n,-(z?Math.min(hw,.06):hw)),n,d:cd,r:hw>.1&&!z?.02:Math.min(hw,.07)}};
    const bt=(sd,k)=>{const low=(sd===(bs0?1:-1)),h=ri0<.05?.3:low?.07:.275,r=h<.2?.056:.026,n=V(-sd*.8,.25,.55);n.addScaledVector(bd,-n.dot(bd)).normalize();return{k,c:bo.clone().addScaledVector(bd,h).addScaledVector(n,-r),n,d:bd,r}};
    const hA=bA>.001&&bo?bt(1,bA):gA>.001&&cp?on(1,gA,gA>1):oA,hC=bC>.001&&bo?bt(-1,bC):gC>.001&&cp?on(-1,gC,gC>1):oC;
    if(!f.hand&&f.hand!==0)f.hand=handRig(r,f.arm)||0;const H=f.hand||f.arm;if(A)H('l',A,pa,hA);if(C)H('r',C,pc,hC);if(cp){f.cup.position.copy(cp);f.cup.rotation.z=tilt}if(q&&!q.still&&s<TL.down)f.cup.rotation.y=Math.sin(t*.5)*.3;look(f,face);
    if(foam){if(bo)bottle(i,r,bo,bd,jet);else foam[i].g.visible=false,foam[i].u.uK.value=0}}

  // ---------- layers: blurred stand, sharp podium, blurred foreground ----------
  const rt=()=>keep(new THREE.WebGLRenderTarget(4,4,{type:THREE.HalfFloatType})),R1=out?null:rt(),R2=out?null:rt(),R3=out?null:rt();
  const ortho=new THREE.OrthographicCamera(-1,1,1,-1,0,1),qs=new THREE.Scene(),qm=new THREE.Mesh(keep(new THREE.PlaneGeometry(2,2)));qm.frustumCulled=false;qs.add(qm);
  const Q=(fs,o)=>keep(new THREE.ShaderMaterial({uniforms:{tex:{value:null},rad:{value:new THREE.Vector2()}},vertexShader:QUAD_VS,fragmentShader:fs,depthTest:false,depthWrite:false,...o}));
  const blurM=Q(BLUR_FS,{blending:THREE.NoBlending}),copyM=Q(COPY_FS,{uniforms:{tex:{value:null},al:{value:1}},transparent:true,blending:THREE.CustomBlending,blendSrc:THREE.OneFactor,blendDst:THREE.OneMinusSrcAlphaFactor});
  const pass=(m,tex,to)=>{qm.material=m;m.uniforms.tex.value=tex;renderer.setRenderTarget(to);renderer.render(qs,ortho)};
  const lensM=Q(LENS_FS,{uniforms:{tex:{value:null},k:{value:0},asp:{value:1},uT},transparent:true});
  let W=1,H=1;
  function soft(s,out2,px,alpha){renderer.setRenderTarget(R1);renderer.setClearColor(0,alpha);renderer.clear();renderer.render(s,camera);blurM.uniforms.rad.value.set(px*H/W,px);pass(blurM,R1.texture,out2)}
  let tick=0;
  function draw(){   // the blurred crowds and the shadows take turns: each is redrawn every other frame
    const odd=tick++%2;if(!out){fg.position.y=-(1-wide())*2.6;if(!odd||tick<3)soft(bg,R2,K.plate?0.0042:0.0085,1);if(odd||tick<3)soft(fg,R3,0.011,0)}renderer.shadowMap.needsUpdate=!odd;
    if(team3){const on=live()&&!!shot()[6];team3.root.visible=on;if(on){team3.step();team3.film()}}
    renderer.setRenderTarget(null);renderer.setClearColor(0x07080b,1);renderer.clear();
    if(!out){pass(copyM,R2.texture,null);renderer.clearDepth()}
    if(act){canvas.style.opacity=ease(t/.5+.02);if(!warm)return}   // still loading: the crowd alone, then the podium fades in over it
    renderer.render(scene,camera);const v=act?1-ease(since()/.7):0;if(v>0){copyM.uniforms.al.value=v;pass(copyM,R2.texture,null);copyM.uniforms.al.value=1}if(!out)pass(copyM,R3.texture,null);
    const wet=act?seg(TL.hit+.1,TL.hit+.5)*(1-seg(TL.group-.5,TL.group-.02)):0;if(wet>.01){lensM.uniforms.k.value=wet;lensM.uniforms.asp.value=W/H;pass(lensM,R2.texture,null)}}

  const cam={x:0,y:1,d:10,ly:1};
  function size(){const w=host.clientWidth,h=host.clientHeight;if(!w||!h)return;W=w;H=h;
    renderer.setPixelRatio(w*h>1.2e6?1:Math.min(devicePixelRatio||1,1.5));renderer.setSize(w,h,false);camera.aspect=w/h;
    if(!out)[R1,R2,R3].forEach(r=>r.setSize(Math.round(w/2.5),Math.round(h/2.5)));
    // frame the steps (or the lone driver) in the free space between the two panels, under the title
    const R=q=>{const e=host.querySelector(q);return e?{l:e.offsetLeft,t:e.offsetTop,r:e.offsetLeft+e.offsetWidth,b:e.offsetTop+e.offsetHeight}:null},L=R('.rl'),Q=R('.rr'),T=R('.rhd'),F=R('.rft'),pad=h*0.015;
    const x0=(L?L.r:0)+pad,x1=(Q?Q.l:w)-pad,y0=(T?T.b:0)+pad,y1=(F?F.t:h)-pad;
    const xs=out?[-0.75,0.75]:[Math.min(...STEP.map(s=>s.x))-0.72,Math.max(...STEP.map(s=>s.x))+0.72],lo=out?0:-0.25,hi=out?1.85:K.hi||4.0,cx=(xs[0]+xs[1])/2,cy=(lo+hi)/2;
    const ppm=Math.max(40,Math.min((x1-x0)/(xs[1]-xs[0]),(y1-y0)/(hi-lo))),d=h/(2*Math.tan(camera.fov*Math.PI/360)*ppm)+0.65;
    Object.assign(cam,{x:cx,y:cy+(out?0.15:d*0.05),d,ly:cy});
    camera.setViewOffset(w,h,w/2-(x0+x1)/2,h/2-(y0+y1)/2,w,h);camera.updateProjectionMatrix();aimCam();if(layoutFans)layoutFans(cam.y,d,-0.62)}
  // the director: [from, to, place, looks at, lens, drift, seen from the crowd, whose name shows (0: all three)]. Close shots only while the ceremony has the screen to itself
  const HI=K.led?.25:0,SHOTS=[
    [0,1.75,[-.75,2.3,3.1],[.04,2.44,0],30,[.3,.03,-.25],0,1],                 // the winner and the trophy
    [1.75,3.9,[-1.25,1.25,4.4],[0,2.82+HI*.5,0],36,[.5,-.05,.5],0,1],           // the lift, from low down
    [3.9,TL.p2,[.1,.42,7.15],[-.02,1.8,0],41,[-.16,.05,-.2],1],                 // from behind the engineers, over their shoulders
    [TL.p2,TL.p3,[-2.35,1.75,3.5],[-1.3,2.15,0],33,[.35,.05,0],0,2],
    [TL.p3,TL.down,[2.35,1.5,3.5],[1.3,1.9,0],33,[-.35,.05,0],0,3],
    [TL.down,TL.pop-.5,[1.5,1.35,5.4],[.05,1.72,0],34,[-.6,0,-.2]],         // trophies down, bottles up, shake
    [TL.pop-.5,TL.hit,[.5,1.55,7.4],[0,2.32,0],34,[-.5,.1,-.5]],                                                     // corks
    [TL.hit,TL.face,[-2.9,1.95,3.9],[.1,2.2,0],36,[.35,.08,-.3]],            // in the middle of it
    [TL.face,TL.group,[-.5,2.35,3.0],[0,2.55,0],30,[.4,0,-.1],0,1],             // the winner, soaked
    [TL.group,TL.group+2.6,[-.3,.95,7.9],[0,1.72,0],37,[.3,.08,-.5],1],     // over their heads: all three together
    [TL.group+2.6,1e9,[-.35,1.75,6.3],[0,2.42,0],34,[.2,.04,-.55]]];
  const live=()=>act&&!(host.classList.contains('res')||host.classList.contains('open')),shot=()=>{const s=since();return SHOTS.find(q=>s>=q[0]&&s<q[1])};
  const wide=()=>live()&&shot()[2]?0:1;
  function aimCam(){
    const k=out?0.5:1,e=Math.exp(-t*1.1)*0.05,q=live()?shot():null;
    if(q&&q[2]){const s=since()-q[0],m=q[1]>1e8?ease(s/7)*1.3:s/Math.max(1,q[1]-q[0]),sh=.012*(1+3*mid(TL.lift,TL.lift+1)+2*mid(TL.pop,TL.face));camera.fov=q[4];
      camera.position.set(...q[2].map((v,i)=>v+q[5][i]*m)).add(V(Math.sin(t*1.7)*sh,Math.sin(t*2.3+1)*sh,0));camera.lookAt(q[3][0]+Math.sin(t*1.3)*sh,q[3][1]+Math.sin(t*1.9)*sh,q[3][2]);camera.updateProjectionMatrix();return}
    if(camera.fov!==34){camera.fov=34;camera.updateProjectionMatrix()}
    const g=q&&q[0]===3.9?1.02-.06*seg(3.9,TL.p2):1;   // a slow push in
    camera.position.set(cam.x+Math.sin(t*0.22)*0.32*k,cam.y+Math.sin(t*0.17)*0.08*k,cam.d*(1+(out?0:e))*g);camera.lookAt(cam.x,cam.ly+(1-g)*1.6,0)}
  // what is heard, and when (results.js plays it)
  const CUES=[[0,'start'],[TL.lift,'lift'],[TL.p2+.4,'cheer'],[TL.p3+.4,'cheer'],[TL.pop,'cork'],[TL.pop+.05,'cork'],[TL.pop+.09,'cork'],[TL.pop+.1,'spray'],[TL.group,'dry'],[TL.group+.8,'finale']];let cq=0;
  if(act&&cue)ticks.push(()=>{if(warm&&figs.length)while(cq<CUES.length&&since()>=CUES[cq][0])cue(CUES[cq++][1])});
  const ro=new ResizeObserver(size);ro.observe(host);size();
  function frame(now){if(dead)return;raf=requestAnimationFrame(frame);const dt=Math.min(0.05,(now-last)/1000);last=now;if(ready)t+=dt*(act&&!out?1-.68*mid(TL.pop-.02,TL.pop+1.15,.2):1);if(!warm)S0=t;uT.value=t;
    if(!warm&&t>.6&&now-drawn<200)return;drawn=now;   // still loading: the blurred crowd is drawn 5 times a second, the time goes into getting ready
    ticks.forEach(f=>f());figs.forEach((f,i)=>f&&pose(f,i));aimCam();draw()}
  raf=requestAnimationFrame(frame);
  return{ready:()=>warm&&figs.length>0,seek(x){S0=t-x;cq=CUES.findIndex(q=>q[0]>=x);if(cq<0)cq=CUES.length},over:()=>act&&figs.length>0&&since()>TL.group+5,who:()=>live()&&figs.length?shot()[7]||0:0,age:()=>figs.length?since():0,dispose(){dead=true;cancelAnimationFrame(raf);ro.disconnect();own.forEach(o=>o.dispose&&o.dispose());env.dispose();
    renderer.dispose();renderer.forceContextLoss();canvas.remove()}};
}
