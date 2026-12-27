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
import{portraitSheet,drawPortrait,hasPortrait}from'./portraits.js';

const FONT='"Gill Sans","Gill Sans MT",Optima,"Segoe UI",sans-serif';
const V=(x=0,y=0,z=0)=>new THREE.Vector3(x,y,z),rnd=(a,b)=>a+Math.random()*(b-a);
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
const COPY_FS=`varying vec2 vU;uniform sampler2D tex;uniform float al;void main(){gl_FragColor=texture2D(tex,vU);
#include <tonemapping_fragment>
#include <colorspace_fragment>
gl_FragColor*=al;
}`;

// entries: [{helmet,color,accent,team,num,nat},...] for P1, P2, P3; {out:true}: just the player, who retired
export function createPodium(host,entries,{out=false,title='',swap,venue}={}){const K=!out&&PODIUM[venue]||{},ad=(d,...a)=>sponsorTexture(swap&&swap[d]||d,...a);
  const canvas=document.createElement('canvas');canvas.className='podium';host.prepend(canvas);
  const renderer=new THREE.WebGLRenderer({canvas,antialias:true,alpha:true,powerPreference:'high-performance'});
  renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=1;renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;renderer.autoClear=false;renderer.shadowMap.autoUpdate=false;
  const scene=new THREE.Scene(),own=[],pm=new THREE.PMREMGenerator(renderer),env=pm.fromScene(new RoomEnvironment(),0.04).texture;pm.dispose();
  scene.environment=env;scene.environmentIntensity=out?0.6:K.env||0.5;
  const camera=new THREE.PerspectiveCamera(34,1,0.1,80);
  const keep=x=>{own.push(x);return x},M=(c,r=0.5,m=0.2,o={})=>keep(new THREE.MeshStandardMaterial({color:c,roughness:r,metalness:m,...o})),B=o=>keep(new THREE.MeshBasicMaterial(o));
  const add=(geo,mat,x=0,y=0,z=0,to=scene)=>{const m=new THREE.Mesh(keep(geo),mat);m.position.set(x,y,z);to.add(m);return m};
  const cv=(w,h,draw)=>{const c=document.createElement('canvas');c.width=w;c.height=h;draw(c.getContext('2d'),w,h);const t=keep(new THREE.CanvasTexture(c));t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=8;return t};
  let dead=false,raf=0,last=performance.now(),t=0;
  const uT={value:0},ticks=[],figs=[];
  const spot=(p,to,col,i,ang=0.42,shadow=false)=>{const s=new THREE.SpotLight(col,i,26,ang,0.6,1.3);s.position.set(...p);s.target.position.set(...to);
    if(shadow){s.castShadow=true;s.shadow.mapSize.set(1024,1024);s.shadow.bias=-0.0003;s.shadow.normalBias=0.02;s.shadow.radius=9;s.shadow.intensity=0.6}scene.add(s,s.target);return s};
  const STEP=out?[]:[{x:0,h:1.05},{x:-1.36,h:0.72},{x:1.36,h:0.48}].slice(0,Math.max(1,entries.length));
  const SH=K.shirts||SHIRT,ctx={add,M,B,cv,ad,ticks,keep,now:()=>t};   // what podiums.js builds with
  let S0=0;const act=!!K.trophy&&!out,since=()=>Math.max(0,t-S0),ease=x=>{x=Math.max(0,Math.min(1,x));return x*x*(3-2*x)};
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
  function confetti(){const N=520,g=keep(new THREE.InstancedBufferGeometry()),q=new THREE.PlaneGeometry(0.045,0.075);own.push(q);g.index=q.index;g.setAttribute('position',q.attributes.position);
    const a=new Float32Array(N*4),c=new Float32Array(N*3),CF=(K.confetti||['#ffcf4a','#ffffff','#e10600','#ffb52e','#d9dde4']).map(x=>new THREE.Color(x));
    for(let i=0;i<N;i++){a.set([rnd(-4.5,4.5),rnd(0,7),rnd(-1.4,3.6),rnd(0,100)],i*4);CF[i%5].toArray(c,i*3)}
    g.setAttribute('aP',new THREE.InstancedBufferAttribute(a,4));g.setAttribute('aC',new THREE.InstancedBufferAttribute(c,3));g.instanceCount=N;
    const m=keep(new THREE.ShaderMaterial({uniforms:{uT},side:THREE.DoubleSide,vertexShader:`attribute vec4 aP;attribute vec3 aC;varying vec3 vC;uniform float uT;
      void main(){float s=aP.w,y=mod(aP.y-uT*(0.45+fract(s*0.37)*0.6),7.0)-0.4;float a=uT*(2.0+fract(s*0.71)*4.0)+s,b=uT*1.7+s*2.0;vec3 p=position;
      p=vec3(p.x,p.y*cos(a),p.y*sin(a));p=vec3(p.x*cos(b)+p.z*sin(b),p.y,-p.x*sin(b)+p.z*cos(b));
      vC=aC*(0.35+0.9*abs(cos(a+0.6)));gl_Position=projectionMatrix*modelViewMatrix*vec4(p+vec3(aP.x+sin(uT*0.9+s)*0.3,y,aP.z),1.0);}`,
      fragmentShader:'varying vec3 vC;void main(){gl_FragColor=vec4(vC,1.0);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}'}));
    const x=new THREE.Mesh(g,m);x.frustumCulled=false;scene.add(x)}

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
  function plate(){const P=K.plate,tx=keep(new THREE.TextureLoader().load(`assets/ui/podium/${venue}.jpg`,()=>ready=true,undefined,()=>ready=true));tx.colorSpace=THREE.SRGBColorSpace;add(new THREE.PlaneGeometry(64,36),B({map:tx,color:new THREE.Color().setScalar(P.k)}),0,P.y,-30,bg);if(K.back)K.back(ctx,bg);
    const side=()=>(Math.random()<.5?-1:1)*rnd(6,24),[y0,y1]=P.at||[0,1];
    for(let i=0;i<P.n;i++){const pv=new THREE.Group();pv.position.set(side(),rnd(y0,y1),-29);pv.scale.setScalar(rnd(.8,1.15));bg.add(pv);
      if(i%3===0)K.tri.forEach((c,j)=>add(new THREE.PlaneGeometry(.42,.85,1,1),B({color:new THREE.Color(c),side:THREE.DoubleSide}),.21+j*.42,1.1,0,pv));else add(new THREE.PlaneGeometry(1.2,.8),B({color:new THREE.Color(P.flags[i%P.flags.length]),side:THREE.DoubleSide}),.6,1.1,0,pv);
      const ph=rnd(0,6),sp=rnd(1.6,3);ticks.push(()=>{pv.rotation.z=Math.sin(t*sp+ph)*.5;pv.rotation.y=Math.sin(t*sp*1.3+ph)*.6})}
    if(P.flash){const m=B({color:new THREE.Color(16,17,19)}),g=new THREE.CircleGeometry(.07,8);for(let i=0;i<P.flash;i++){const o=add(g,m,side(),rnd(y0,y1+1),-28.8,bg),s=rnd(3,11),q=rnd(0,9);ticks.push(()=>{o.visible=(t+q)%s<.07})}}}

  // ---------- the bottles: the last act, all three spray ----------
  function spray(){const gl=M(0x0c2a16,.12,.1,{envMap:studio}),fo=M(0xe2b550,.3,1,{envMap:studio}),lb=M(0xffffff,.6,0,{map:cv(256,128,(g,w,h)=>{g.fillStyle='#f6f1e2';g.fillRect(0,0,w,h);g.fillStyle='#b98a2e';g.fillRect(0,8,w,5);g.fillRect(0,h-13,w,5);g.fillStyle='#14161b';g.textAlign='center';g.textBaseline='middle';g.font=`700 40px ${FONT}`;for(const x of[64,192])g.fillText('PODIUM',x,h/2,116)})});
    const lt=(g,m,P)=>add(new THREE.LatheGeometry(P.map(p=>new THREE.Vector2(...p)),28),m,0,0,0,g).castShadow=true,N=3200;
    foam=[0,1,2].map(i=>{const g=new THREE.Group();lt(g,gl,[[0,0],[.05,0],[.056,.012],[.056,.2],[.048,.24],[.026,.285],[.02,.32]]);lt(g,fo,[[.027,.28],[.021,.315],[.02,.385],[.023,.388],[.023,.4],[0,.4]]);lt(g,lb,[[.0568,.06],[.0568,.17]]);g.visible=false;scene.add(g);
      const q=keep(new THREE.BufferGeometry()),a=new Float32Array(N*4);for(let k=0;k<N*4;k++)a[k]=Math.random();q.setAttribute('position',new THREE.BufferAttribute(new Float32Array(N*3),3));q.setAttribute('a',new THREE.BufferAttribute(a,4));
      const u={uT,uO:{value:V()},uD:{value:V()},uK:{value:0},uH:{value:600}},m=keep(new THREE.ShaderMaterial({uniforms:u,transparent:true,depthWrite:false,vertexShader:`attribute vec4 a;uniform float uT,uK,uH;uniform vec3 uO,uD;varying float o;
        void main(){float L=0.55+a.x*0.5,q=uT/L+a.y*7.0,s=fract(q)*L,b=floor(q)*L;float pu=0.72+0.28*sin((uT-s)*13.0);vec3 j=(vec3(a.z,a.w,fract(a.z*7.0+a.w*3.0))-0.5);
        vec3 v=uD*(4.6*pu*(0.72+0.4*a.w))+j*(0.5+a.x*0.9);v.x+=sin((uT-s)*9.0)*0.35;v.y+=cos((uT-s)*11.0)*0.3;vec3 p=uO+v*s+vec3(0.0,-4.4*s*s,0.0);
        o=uK*(1.0-s/L)*(0.35+0.65*a.z);vec4 e=modelViewMatrix*vec4(p,1.0);gl_Position=projectionMatrix*e;gl_PointSize=uK<0.02?0.0:uH*(0.009+0.02*a.w*a.w+0.05*s)/-e.z;}`,
        fragmentShader:'varying float o;void main(){float r=length(gl_PointCoord-0.5)*2.0;if(r>1.0)discard;gl_FragColor=vec4(mix(vec3(0.74,0.82,0.92),vec3(1.0),1.0-r),o*(1.0-r*r)*0.8);\n#include <colorspace_fragment>\n}'})),x=new THREE.Points(q,m);x.frustumCulled=false;x.renderOrder=5;scene.add(x);return{g,u}})}

  // ---------- drivers ----------
  entries.slice(0,3).forEach((c,i)=>loads.push(loadDriver(own,{helmet:out?'hand':'none',code:c.code}).catch(e=>{console.warn('podium driver, falling back',e);return loadFigure('assets/drivers/podium.glb',own)}).then(f=>{if(dead)return;f.setColours(c);f.setExpression&&f.setExpression(out?DOWN:SMILE[i]);
    if(out)f.root.rotation.y=0.18;else{f.root.position.set(STEP[i].x,STEP[i].h+0.005,0.05);f.root.rotation.y=[0,0.16,-0.16][i];
      const arm=armRig(f.root);if(arm){let cup;if(K.trophy){const q=K.trophy(ctx,i),sc=[1.08,.8,.7][i];cup=polish(q.g);cup.scale.setScalar(sc);f.own=q;f.sc=sc}else cup=trophy(i,i?0.82:1.05);f.root.add(cup);f.arm=arm;f.cup=cup}}
    f.root.traverse(o=>{if(o.isMesh){o.castShadow=true;o.frustumCulled=false}});scene.add(f.root);figs[i]=f}).catch(e=>console.warn('podium driver',e))));
  // before the podium shows: everything of it is loaded, compiled and sent to the graphics card a piece at a time, so it does not freeze
  if(!out&&K.trophy){warm=false;const next=()=>new Promise(r=>requestAnimationFrame(r)),limit=new Promise(r=>setTimeout(r,9000));
    Promise.race([limit,Promise.allSettled(loads).then(async()=>{if(dead)return;renderer.compile(scene,camera);const ms=new Set;scene.traverse(o=>o.material&&[].concat(o.material).forEach(m=>ms.add(m)));for(let i=0;i<240&&!dead&&[...ms].some(m=>{const p=renderer.properties.get(m).currentProgram;return p&&!p.isReady()});i++)await next();const T=new Set;scene.traverse(o=>{if(o.isMesh)for(const m of[].concat(o.material))for(const k in m)if(m[k]&&m[k].isTexture&&m[k].image)T.add(m[k])});for(const x of T){if(dead)return;renderer.initTexture(x);await next()}
      const rs=figs.filter(Boolean).map(f=>f.root),one=()=>{renderer.shadowMap.needsUpdate=true;renderer.setRenderTarget(null);renderer.setScissorTest(true);renderer.setScissor(0,0,1,1);renderer.render(scene,camera);renderer.setScissorTest(false)};   // first draw of each part, in one corner pixel
      rs.forEach(r=>r.visible=false);one();await next();for(const r of rs){if(dead)return;r.visible=true;one();await next()}})]).catch(e=>console.warn('podium warm-up',e)).finally(()=>warm=true)}
  // the ceremony runs one way: trophies first, champagne last. 0..1: cups down and bottles up, 11 s after the drivers appear, and so it stays;
  // they spray in bursts
  const party=()=>ease((since()-11)/1.5),burst=()=>{const q=since()-12.5,p=q%13;return q<0?0:ease(p/.4)*(1-ease((p-9)/1.2))};
  // the bottle in both hands, pointing along d (in the driver's own space)
  function bottle(i,r,o,d,k){const fm=foam[i];r.updateMatrixWorld();fm.g.visible=k>.55;fm.g.position.copy(r.localToWorld(o.clone()));const w=d.clone().transformDirection(r.matrixWorld);fm.g.quaternion.setFromUnitVectors(V(0,1,0),w);
    fm.u.uO.value.copy(fm.g.position).addScaledVector(w,0.4);fm.u.uD.value.copy(w);fm.u.uK.value=Math.max(0,k-.9)*10*burst();fm.u.uH.value=renderer.domElement.height*1.6}
  function pose(f,i){const r=f.root;
    if(out){r.rotation.y=0.18+Math.sin(t*0.35)*0.07;return}
    if(!f.arm)return;const b=Math.sin(t*2.4)*0.5+0.5,q=f.own;
    if(q){const w=q.hw*f.sc+0.035,ft=q.foot*f.sc;   // hands where this trophy is held
      if(i===0){const k=foam?party():0,k1=ease(k/.55),k2=ease((k-.45)/.55),y=(1.84+b*0.06)*(1-k1)+1.2*k1,x=Math.sin(t*0.9)*0.05,z=0.2+0.14*k1;r.rotation.y=Math.sin(t*0.6)*0.16;   // cup down to the chest, then on to the step, and the bottle comes up
        const A=V(w+x,y,z),C=V(-w+x,y,z),cp=V(x,y-ft+0.05,z+0.03);
        if(k>0){const o=V(0.02,1.24+Math.sin(t*19)*0.018*k,0.36),d=V(Math.sin(t*0.9)*0.75,0.85,0.4).normalize();A.lerp(o.clone().addScaledVector(d,0.03),k2);C.lerp(o.clone().addScaledVector(d,0.25),k2);cp.lerp(V(0.42,0.002,0.36),k2);bottle(0,r,o,d,k)}
        f.arm('l',A,V(0.8,1.4-0.5*k1,0.3-0.4*k1));f.arm('r',C,V(-0.8,1.4-0.4*k1,0.3-0.4*k1));f.cup.position.copy(cp);f.cup.rotation.y=q.still?Math.sin((t-Math.max(0,since()-11.5))*0.5)*0.3:(t-Math.max(0,since()-11.5))*0.25}
      else{const k=party(),s=i===1?1:-1,y=1.06+b*0.015,A=i===1?V(0.13+w,1.08+ft-0.03,0.33):V(w,y+ft-0.03,0.34),C=i===1?V(-0.36+Math.sin(t*4.2)*0.09,1.76,0.14):V(-w,y+ft-0.03,0.34),cp=i===1?V(0.13,1.08,0.4):V(0,y,0.4);
        if(foam){const sh=Math.sin(t*19+i)*0.018*k,o=V(s*0.02,1.2+sh,0.36),d=V(s*0.78,0.72+Math.sin(t*2.3+i)*0.1,0.16+Math.sin(t*1.7)*0.12).normalize(),h=o.clone().addScaledVector(d,0.03),n=o.clone().addScaledVector(d,0.25);
          A.lerp(s>0?h:n,k);C.lerp(s>0?n:h,k);cp.lerp(V(-s*0.44,0.002,0.36),Math.min(1,k*1.25));
          bottle(i,r,o,d,k)}
        f.arm('l',A,V(0.7,0.85,-0.15));f.arm('r',C,V(-0.75,1.05,-0.05));f.cup.position.copy(cp)}return}
    if(i===0){const y=1.8+b*0.07,x=Math.sin(t*0.9)*0.05;r.rotation.y=Math.sin(t*0.6)*0.16;f.arm('l',V(0.17+x,y,0.16),V(0.8,1.5,0.3));f.arm('r',V(-0.17+x,y,0.16),V(-0.8,1.5,0.3));f.cup.position.set(x,y+0.16,0.2)}
    else if(i===1){f.arm('l',V(0.2,1.12,0.33),V(0.6,0.8,-0.2));f.arm('r',V(-0.36+Math.sin(t*4.2)*0.09,1.76,0.14),V(-0.8,1.2,0));f.cup.position.set(0.13,1.36,0.4)}
    else{f.arm('l',V(0.14,1.13+b*0.015,0.34),V(0.7,0.9,-0.1));f.arm('r',V(-0.14,1.13+b*0.015,0.34),V(-0.7,0.9,-0.1));f.cup.position.set(0,1.27+b*0.015,0.4)}}

  // ---------- layers: blurred stand, sharp podium, blurred foreground ----------
  const rt=()=>keep(new THREE.WebGLRenderTarget(4,4,{type:THREE.HalfFloatType})),R1=out?null:rt(),R2=out?null:rt(),R3=out?null:rt();
  const ortho=new THREE.OrthographicCamera(-1,1,1,-1,0,1),qs=new THREE.Scene(),qm=new THREE.Mesh(keep(new THREE.PlaneGeometry(2,2)));qm.frustumCulled=false;qs.add(qm);
  const Q=(fs,o)=>keep(new THREE.ShaderMaterial({uniforms:{tex:{value:null},rad:{value:new THREE.Vector2()}},vertexShader:QUAD_VS,fragmentShader:fs,depthTest:false,depthWrite:false,...o}));
  const blurM=Q(BLUR_FS,{blending:THREE.NoBlending}),copyM=Q(COPY_FS,{uniforms:{tex:{value:null},al:{value:1}},transparent:true,blending:THREE.CustomBlending,blendSrc:THREE.OneFactor,blendDst:THREE.OneMinusSrcAlphaFactor});
  const pass=(m,tex,to)=>{qm.material=m;m.uniforms.tex.value=tex;renderer.setRenderTarget(to);renderer.render(qs,ortho)};
  let W=1,H=1;
  function soft(s,out2,px,alpha){renderer.setRenderTarget(R1);renderer.setClearColor(0,alpha);renderer.clear();renderer.render(s,camera);blurM.uniforms.rad.value.set(px*H/W,px);pass(blurM,R1.texture,out2)}
  let tick=0;
  function draw(){   // the blurred crowds and the shadows take turns: each is redrawn every other frame
    const odd=tick++%2;if(!out){fg.position.y=-(1-wide())*1.7;if(!odd||tick<3)soft(bg,R2,K.plate?0.0042:0.0085,1);if(odd||tick<3)soft(fg,R3,0.011,0)}renderer.shadowMap.needsUpdate=!odd;
    renderer.setRenderTarget(null);renderer.setClearColor(0x07080b,1);renderer.clear();
    if(!out){pass(copyM,R2.texture,null);renderer.clearDepth()}
    if(act){canvas.style.opacity=ease(t/.5+.02);if(!warm)return}   // still loading: the crowd alone, then the podium fades in over it
    renderer.render(scene,camera);const v=act?1-ease(since()/.7):0;if(v>0){copyM.uniforms.al.value=v;pass(copyM,R2.texture,null);copyM.uniforms.al.value=1}if(!out)pass(copyM,R3.texture,null)}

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
  const wide=()=>act?ease((since()-3.4)/2.6):1;   // the winner close up, then back to the whole podium
  function aimCam(){
    const k=out?0.5:1,e=Math.exp(-t*1.1)*0.05;camera.position.set(cam.x+Math.sin(t*0.22)*0.32*k,cam.y+Math.sin(t*0.17)*0.08*k,cam.d*(1+(out?0:e)));const q=wide();if(q<1){const x=.7-since()*.1;camera.position.lerp(V(x,2.25,K.led?5.2:4.3),1-q);camera.lookAt(cam.x*q,cam.ly*q+(K.led?3.02:2.72)*(1-q),0)}else camera.lookAt(cam.x,cam.ly,0)}
  const ro=new ResizeObserver(size);ro.observe(host);size();
  function frame(now){if(dead)return;raf=requestAnimationFrame(frame);const dt=Math.min(0.05,(now-last)/1000);last=now;if(ready)t+=dt;if(!warm)S0=t;uT.value=t;
    ticks.forEach(f=>f());figs.forEach((f,i)=>f&&pose(f,i));aimCam();draw()}
  raf=requestAnimationFrame(frame);
  return{seek(x){S0=t-x},age:()=>figs.length?since():0,dispose(){dead=true;cancelAnimationFrame(raf);ro.disconnect();own.forEach(o=>o.dispose&&o.dispose());env.dispose();
    renderer.dispose();renderer.forceContextLoss();canvas.remove()}};
}
